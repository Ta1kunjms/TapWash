import { ORDER_TRANSITIONS } from "@/lib/constants";
import {
  calculateServiceEstimate,
  getServiceLoadCapacityKg,
  normalizePricingService,
  type PricingOptionGroup,
} from "@/lib/pricing";
import { estimateFeeAndEta, estimateRouteDistanceKm } from "@/lib/delivery-quote";
import { createClient } from "@/lib/supabase/server";
import { bookOrderSchema, updateOrderStatusSchema } from "@/lib/validators/order";
import { applyVoucher, createMockPaymentIntent } from "@/services/checkout";
import { logOrderEvent } from "@/services/notifications";
import { sendOrderPush } from "@/services/push";
import type { OrderStatus, UserRole } from "@/types/domain";

type SelectedServiceRecord = {
  id: string;
  shop_id: string;
  name: string;
  description: string | null;
  pricing_model: "per_kg" | "per_load";
  unit_price: number;
  load_capacity_kg: number | null;
  service_option_groups?: PricingOptionGroup[] | null;
};

export async function createOrder(input: unknown) {
  const parsed = bookOrderSchema.parse(input);
  const pickupTimestamp = Date.parse(parsed.pickupDate);
  const deliveryTimestamp = parsed.deliveryDate ? Date.parse(parsed.deliveryDate) : null;

  if (parsed.deliveryDate && (Number.isNaN(pickupTimestamp) || Number.isNaN(deliveryTimestamp ?? Number.NaN) || (deliveryTimestamp ?? 0) < pickupTimestamp)) {
    throw new Error("Invalid delivery schedule");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) throw new Error("Unauthorized");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, first_name, surname, full_name")
    .eq("id", user.id)
    .single<{ role: UserRole; first_name: string | null; surname: string | null; full_name: string | null }>();

  if (profile?.role !== "customer") throw new Error("Unauthorized");

  if (pickupTimestamp < Date.now() - 15 * 60 * 1000) {
    throw new Error("Pickup time cannot be in the past");
  }

  const customerName =
    [profile.first_name, profile.surname].filter((part) => part && part.trim()).join(" ").trim() ||
    profile.full_name?.trim() ||
    "Customer";

  const requestedSelections = parsed.serviceSelections.length > 0
    ? parsed.serviceSelections
    : [{ serviceId: parsed.serviceId, loads: 1, selectedOptionIds: parsed.selectedOptionIds }];
  const requestedServiceIds = requestedSelections.map((selection) => selection.serviceId);

  const { data: services, error: servicesError } = await supabase
    .from("services")
    .select(
      "id, shop_id, name, description, pricing_model, unit_price, load_capacity_kg, service_option_groups(id, name, option_type, selection_type, is_required, sort_order, service_options(id, name, description, price_delta, price_type, is_default, sort_order))",
    )
    .in("id", requestedServiceIds);

  if (servicesError || !services || services.length !== requestedServiceIds.length) {
    throw new Error("Invalid service selected");
  }

  const servicesById = new Map(
    services.map((service) => [service.id, service as SelectedServiceRecord]),
  );

  const { data: shop, error: shopError } = await supabase
    .from("laundry_shops")
    .select("shop_name, load_capacity_kg, lat, lng, is_accepting_orders")
    .eq("id", parsed.shopId)
    .single();

  if (shopError || !shop) {
    throw new Error("Laundry shop not found");
  }

  if (shop.is_accepting_orders === false) {
    throw new Error("This shop is not accepting orders right now");
  }

  const estimatedServices = requestedSelections.map((selection) => {
    const service = servicesById.get(selection.serviceId);

    if (!service || service.shop_id !== parsed.shopId) {
      throw new Error("Invalid service selected");
    }

    const normalizedService = normalizePricingService(service);
    const loadCapacityKg = getServiceLoadCapacityKg(normalizedService, shop.load_capacity_kg);
    const weightKg = Number((selection.loads * loadCapacityKg).toFixed(1));
    const estimate = calculateServiceEstimate({
      service: normalizedService,
      weightKg,
      selectedOptionIds: selection.selectedOptionIds,
      shopLoadCapacityKg: shop.load_capacity_kg,
    });

    return {
      serviceId: service.id,
      service: normalizedService,
      loads: selection.loads,
      weightKg,
      estimate,
    };
  });

  const primarySelection = estimatedServices.find((entry) => entry.serviceId === parsed.serviceId) ?? estimatedServices[0];
  const subtotal = Number(estimatedServices.reduce((sum, entry) => sum + entry.estimate.subtotal, 0).toFixed(2));
  const totalWeight = Number(estimatedServices.reduce((sum, entry) => sum + entry.weightKg, 0).toFixed(1));
  const totalBasePrice = Number(estimatedServices.reduce((sum, entry) => sum + entry.estimate.basePrice, 0).toFixed(2));
  const totalOptionsPrice = Number(estimatedServices.reduce((sum, entry) => sum + entry.estimate.optionsTotal, 0).toFixed(2));
  const totalLoads = estimatedServices.reduce((sum, entry) => sum + entry.loads, 0);
  const allSelectedOptionIds = estimatedServices.flatMap((entry) => entry.estimate.selectedOptions.map((option) => option.id));
  const { promoCode, discount } = await applyVoucher(parsed.promoCode, subtotal);
  // The delivery fee is computed here, never taken from the browser.
  // The database recomputes it again (public.enforce_order_pricing) as a second guard.
  const canRoute =
    typeof shop.lat === "number" &&
    typeof shop.lng === "number" &&
    typeof parsed.pickupLat === "number" &&
    typeof parsed.pickupLng === "number" &&
    typeof parsed.dropoffLat === "number" &&
    typeof parsed.dropoffLng === "number";
  const distanceKm = canRoute
    ? estimateRouteDistanceKm(
        { lat: shop.lat as number, lng: shop.lng as number },
        { lat: parsed.pickupLat as number, lng: parsed.pickupLng as number },
        { lat: parsed.dropoffLat as number, lng: parsed.dropoffLng as number },
      )
    : null;
  const feeQuote = estimateFeeAndEta(distanceKm ?? 1);
  const deliveryFee = feeQuote.fee;
  const tipAmount = Math.min(1000, Math.max(0, parsed.tipAmount));
  const total = Number((subtotal + deliveryFee + tipAmount - discount).toFixed(2));
  const paymentIntent = await createMockPaymentIntent(total, parsed.paymentMethod);

  const { data, error } = await supabase
    .from("orders")
    .insert({
      customer_id: user.id,
      shop_id: parsed.shopId,
      service_id: primarySelection.serviceId,
      weight_estimate: totalWeight,
      selected_option_ids: allSelectedOptionIds,
      service_snapshot: {
        name: primarySelection.service.name,
        description: primarySelection.service.description,
        pricingModel: primarySelection.service.pricing_model,
        unitPrice: primarySelection.service.unit_price,
        loadCapacityKg: primarySelection.estimate.loadCapacityKg,
        shopName: shop.shop_name,
        customerName,
        selectedOptions: primarySelection.estimate.selectedOptions.map((option) => ({
          id: option.id,
          name: option.name,
          optionType: option.option_type,
          groupName: option.group_name,
          priceDelta: option.price_delta,
          priceType: option.price_type,
        })),
        items: estimatedServices.map((entry) => ({
          serviceId: entry.serviceId,
          name: entry.service.name,
          description: entry.service.description,
          pricingModel: entry.service.pricing_model,
          unitPrice: entry.service.unit_price,
          loadCapacityKg: entry.estimate.loadCapacityKg,
          loads: entry.loads,
          weightKg: entry.weightKg,
          selectedOptions: entry.estimate.selectedOptions.map((option) => ({
            id: option.id,
            name: option.name,
            optionType: option.option_type,
            groupName: option.group_name,
            priceDelta: option.price_delta,
            priceType: option.price_type,
          })),
          subtotal: entry.estimate.subtotal,
        })),
      },
      pricing_breakdown: {
        basePrice: totalBasePrice,
        optionsTotal: totalOptionsPrice,
        loadCount: totalLoads,
        loadCapacityKg: primarySelection.estimate.loadCapacityKg,
        subtotal,
        deliveryFee,
        tipAmount,
        discountAmount: discount,
        total,
        items: estimatedServices.map((entry) => ({
          serviceId: entry.serviceId,
          basePrice: entry.estimate.basePrice,
          optionsTotal: entry.estimate.optionsTotal,
          loadCount: entry.estimate.loadCount,
          loadCapacityKg: entry.estimate.loadCapacityKg,
          subtotal: entry.estimate.subtotal,
          selectedOptionIds: entry.estimate.selectedOptions.map((option) => option.id),
        })),
      },
      total_price: total,
      delivery_fee: deliveryFee,
      discount_amount: discount,
      status: "pending",
      pickup_date: parsed.pickupDate,
      delivery_date: parsed.deliveryDate ?? null,
      pickup_address: parsed.pickupAddress,
      dropoff_address: parsed.dropoffAddress,
      contact_phone: parsed.contactPhone,
      delivery_instructions: parsed.deliveryInstructions || null,
      rider_notes: parsed.riderNotes || null,
      pickup_lat: parsed.pickupLat ?? null,
      pickup_lng: parsed.pickupLng ?? null,
      dropoff_lat: parsed.dropoffLat ?? null,
      dropoff_lng: parsed.dropoffLng ?? null,
      distance_km: distanceKm,
      eta_minutes: feeQuote.etaMax,
      promo_code: promoCode,
      tip_amount: tipAmount,
      payment_status: "unpaid",
      payment_method: parsed.paymentMethod,
      payment_reference: paymentIntent?.reference ?? null,
    })
    .select("id")
    .single();

  if (error) throw error;
  await logOrderEvent(data.id, "order_created", {
    promoCode,
    discount,
    loadCount: totalLoads,
    serviceSubtotal: subtotal,
    optionsTotal: totalOptionsPrice,
    selectedOptions: estimatedServices.flatMap((entry) => entry.estimate.selectedOptions.map((option) => option.name)),
    selectedServices: estimatedServices.map((entry) => ({
      name: entry.service.name,
      loads: entry.loads,
      subtotal: entry.estimate.subtotal,
    })),
    tipAmount,
    contactPhone: parsed.contactPhone,
    paymentMethod: parsed.paymentMethod,
    paymentReference: paymentIntent?.reference ?? null,
  }, { notify: false });
  await sendOrderPush(data.id, "shop", {
    title: "New TapWash order",
    body: `${customerName} booked ${totalLoads} load${totalLoads === 1 ? "" : "s"} · ₱${total.toFixed(2)}`,
  });
  return data;
}

async function getOrderActor(orderId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const { data: order, error } = await supabase
    .from("orders")
    .select("id, status, customer_id, shop_id, total_price, weight_estimate, final_price, weight_confirmed_at, weight_approved_at, laundry_shops(owner_id)")
    .eq("id", orderId)
    .maybeSingle();

  if (error || !order) throw new Error("Order not found");

  const shop = Array.isArray(order.laundry_shops) ? order.laundry_shops[0] : order.laundry_shops;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle<{ role: UserRole }>();

  return {
    supabase,
    user,
    order,
    isAdmin: profile?.role === "admin",
    isShopOwner: shop?.owner_id === user.id,
    isCustomer: order.customer_id === user.id,
  };
}

export async function updateOrderStatus(input: unknown, options: { cancelReason?: string } = {}) {
  const parsed = updateOrderStatusSchema.parse(input);
  const { supabase, order, isAdmin, isShopOwner, isCustomer } = await getOrderActor(parsed.orderId);

  const allowed = ORDER_TRANSITIONS[order.status as OrderStatus] ?? [];
  if (!allowed.includes(parsed.nextStatus as OrderStatus)) {
    throw new Error("Invalid order transition");
  }

  const customerCancelling = isCustomer && parsed.nextStatus === "cancelled";
  if (!isAdmin && !isShopOwner && !customerCancelling) {
    throw new Error("You are not allowed to change this order");
  }

  const patch: { status: string; cancel_reason?: string | null } = { status: parsed.nextStatus };
  if (parsed.nextStatus === "cancelled") {
    patch.cancel_reason = options.cancelReason?.trim().slice(0, 200) || null;
  }

  const { error } = await supabase.from("orders").update(patch).eq("id", parsed.orderId);
  if (error) throw error;

  await logOrderEvent(
    parsed.orderId,
    "order_status_updated",
    { from: order.status, to: parsed.nextStatus, reason: patch.cancel_reason ?? null },
    { target: customerCancelling && !isShopOwner ? "shop" : "customer" },
  );
}

/** Shop records the real weight after pickup. The database computes the final price. */
export async function confirmOrderWeight(orderId: string, finalWeightKg: number) {
  if (!Number.isFinite(finalWeightKg) || finalWeightKg <= 0 || finalWeightKg > 250) {
    throw new Error("Enter a weight between 0.1 and 250 kg");
  }

  const { supabase, order, isAdmin, isShopOwner } = await getOrderActor(orderId);
  if (!isAdmin && !isShopOwner) throw new Error("Only the shop can confirm the weight");
  if (["pending", "completed", "cancelled"].includes(order.status)) {
    throw new Error("Weight can be confirmed after the order is accepted");
  }

  const { data, error } = await supabase
    .from("orders")
    .update({ final_weight_kg: Number(finalWeightKg.toFixed(2)) })
    .eq("id", orderId)
    .select("final_weight_kg, final_price")
    .single();

  if (error) throw error;

  await logOrderEvent(orderId, "weight_confirmed", {
    finalWeightKg: data.final_weight_kg,
    finalPrice: data.final_price,
    estimatedWeightKg: order.weight_estimate,
  });
}

export async function approveOrderWeight(orderId: string) {
  const { supabase, order, isCustomer } = await getOrderActor(orderId);
  if (!isCustomer) throw new Error("Only the customer can approve the weight");
  if (!order.weight_confirmed_at || order.weight_approved_at) throw new Error("There is nothing to approve");

  const { error } = await supabase
    .from("orders")
    .update({ weight_approved_at: new Date().toISOString() })
    .eq("id", orderId);
  if (error) throw error;

  await logOrderEvent(orderId, "weight_approved", { finalPrice: order.final_price }, { target: "shop" });
}

export async function submitOrderReview(orderId: string, rating: number, comment: string) {
  const safeRating = Math.round(rating);
  if (safeRating < 1 || safeRating > 5) throw new Error("Choose 1 to 5 stars");

  const { supabase, order, isCustomer } = await getOrderActor(orderId);
  if (!isCustomer) throw new Error("Only the customer can review this order");
  if (order.status !== "completed") throw new Error("You can review an order once it is completed");

  const { error } = await supabase.from("reviews").upsert(
    { order_id: orderId, rating: safeRating, comment: comment.trim().slice(0, 600) || null },
    { onConflict: "order_id" },
  );
  if (error) throw error;

  await logOrderEvent(orderId, "review_submitted", { rating: safeRating }, { notify: false });
}

export async function getOrderReview(orderId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("reviews").select("rating, comment, created_at").eq("order_id", orderId).maybeSingle();
  return data;
}

export async function getMyOrders() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) throw new Error("Unauthorized");

  const { data, error } = await supabase
    .from("orders")
    .select("id, status, total_price, final_price, pickup_date, created_at, payment_method, payment_reference, promo_code, discount_amount, distance_km, eta_minutes, laundry_shops(shop_name)")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getMyOrderTrackingDetails(orderId: string) {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Unauthorized");
  }

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select(
      "id, customer_id, shop_id, service_id, status, pickup_date, delivery_date, total_price, payment_method, payment_status, payment_reference, promo_code, discount_amount, tip_amount, delivery_fee, distance_km, eta_minutes, dropoff_address, pickup_address, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, created_at, weight_estimate, final_weight_kg, final_price, weight_confirmed_at, weight_approved_at, cancel_reason, service_snapshot, pricing_breakdown, laundry_shops(shop_name, location, contact_phone), services(name)",
    )
    .eq("id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (orderError) {
    throw orderError;
  }

  if (!order) {
    return null;
  }

  const { data: delivery } = await supabase
    .from("deliveries")
    .select("status, eta_minutes, rider_id, assigned_at")
    .eq("order_id", order.id)
    .maybeSingle();

  const { data: riderLocation } = await supabase
    .from("rider_locations")
    .select("lat, lng, updated_at")
    .eq("order_id", order.id)
    .maybeSingle();

  let riderName: string | null = null;
  let riderPhone: string | null = null;

  if (delivery?.rider_id) {
    const { data: rider } = await supabase
      .from("riders")
      .select("profile_id")
      .eq("id", delivery.rider_id)
      .maybeSingle();

    if (rider?.profile_id) {
      const { data: riderProfile } = await supabase
        .from("profiles")
        .select("full_name, phone")
        .eq("id", rider.profile_id)
        .maybeSingle();

      riderName = riderProfile?.full_name ?? null;
      riderPhone = riderProfile?.phone ?? null;
    }
  }

  const shop = Array.isArray(order.laundry_shops) ? order.laundry_shops[0] : order.laundry_shops;
  const service = Array.isArray(order.services) ? order.services[0] : order.services;

  return {
    order: {
      id: order.id,
      shopId: order.shop_id,
      serviceId: order.service_id,
      status: order.status,
      pickupDate: order.pickup_date,
      deliveryDate: order.delivery_date,
      totalPrice: order.total_price,
      paymentMethod: order.payment_method,
      paymentReference: order.payment_reference,
      promoCode: order.promo_code,
      discountAmount: order.discount_amount,
      tipAmount: order.tip_amount,
      deliveryFee: order.delivery_fee,
      distanceKm: order.distance_km,
      etaMinutes: order.eta_minutes,
      pickupAddress: order.pickup_address,
      dropoffAddress: order.dropoff_address,
      pickupLat: order.pickup_lat,
      pickupLng: order.pickup_lng,
      dropoffLat: order.dropoff_lat,
      dropoffLng: order.dropoff_lng,
      createdAt: order.created_at,
      paymentStatus: order.payment_status,
      weightEstimate: Number(order.weight_estimate ?? 0),
      finalWeightKg: order.final_weight_kg === null ? null : Number(order.final_weight_kg),
      finalPrice: order.final_price === null ? null : Number(order.final_price),
      weightConfirmedAt: order.weight_confirmed_at,
      weightApprovedAt: order.weight_approved_at,
      cancelReason: order.cancel_reason,
      serviceSnapshot: order.service_snapshot as {
        items?: Array<{ serviceId?: string; name?: string; loads?: number; weightKg?: number; subtotal?: number; selectedOptions?: Array<{ id?: string; name?: string }> }>;
      } | null,
      pricingBreakdown: order.pricing_breakdown as { subtotal?: number; deliveryFee?: number; tipAmount?: number; discountAmount?: number; total?: number } | null,
      shopPhone: shop?.contact_phone ?? null,
      shopName: shop?.shop_name ?? "Laundry Shop",
      shopLocation: shop?.location ?? "",
      serviceName: service?.name ?? "Wash",
    },
    delivery: {
      status: delivery?.status ?? null,
      etaMinutes: delivery?.eta_minutes ?? null,
      assignedAt: delivery?.assigned_at ?? null,
      riderName,
      riderPhone,
    },
    riderLocation: riderLocation
      ? {
          lat: riderLocation.lat,
          lng: riderLocation.lng,
          updatedAt: riderLocation.updated_at,
        }
      : null,
  };
}
