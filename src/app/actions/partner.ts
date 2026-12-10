"use server";

import { createClient } from "@/lib/supabase/server";
import { logOrderEvent } from "@/services/notifications";
import { revalidatePath } from "next/cache";
import { z } from "zod";

export type PartnerActionResult = { ok: true; id?: string } | { ok: false; message: string };

function fail(error: unknown, fallback: string): PartnerActionResult {
  const message = error instanceof Error ? error.message : (error as { message?: string } | null)?.message;
  return { ok: false, message: message || fallback };
}

function refreshPartner() {
  revalidatePath("/shop", "layout");
  revalidatePath("/customer/shops");
}

const timeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Use HH:MM");
const optionalNumber = z.preprocess((value) => (value === "" || value === null || value === undefined ? null : Number(value)), z.number().nullable());

const shopProfileSchema = z.object({
  shopId: z.uuid().optional(),
  shopName: z.string().trim().min(2, "Shop name is too short").max(80),
  description: z.string().trim().max(500).optional().default(""),
  location: z.string().trim().min(3, "Add the shop address").max(200),
  contactPhone: z.string().trim().max(20).optional().default(""),
  openingTime: timeSchema,
  closingTime: timeSchema,
  startingPrice: z.coerce.number().min(0).max(100000),
  loadCapacityKg: z.coerce.number().min(1).max(50),
  etaMin: z.coerce.number().int().min(10).max(4320),
  etaMax: z.coerce.number().int().min(10).max(4320),
  lat: optionalNumber,
  lng: optionalNumber,
  coverImageUrl: z.string().trim().max(500).optional().default(""),
});

function readShopForm(formData: FormData) {
  return shopProfileSchema.parse({
    shopId: formData.get("shopId") || undefined,
    shopName: formData.get("shopName"),
    description: formData.get("description") ?? "",
    location: formData.get("location"),
    contactPhone: formData.get("contactPhone") ?? "",
    openingTime: formData.get("openingTime"),
    closingTime: formData.get("closingTime"),
    startingPrice: formData.get("startingPrice"),
    loadCapacityKg: formData.get("loadCapacityKg"),
    etaMin: formData.get("etaMin"),
    etaMax: formData.get("etaMax"),
    lat: formData.get("lat"),
    lng: formData.get("lng"),
    coverImageUrl: formData.get("coverImageUrl") ?? "",
  });
}

function shopColumns(input: z.infer<typeof shopProfileSchema>) {
  return {
    shop_name: input.shopName,
    description: input.description || null,
    location: input.location,
    contact_phone: input.contactPhone || null,
    opening_time: input.openingTime,
    closing_time: input.closingTime,
    starting_price: input.startingPrice,
    price_per_kg: input.startingPrice,
    load_capacity_kg: input.loadCapacityKg,
    eta_min: Math.min(input.etaMin, input.etaMax),
    eta_max: Math.max(input.etaMin, input.etaMax),
    lat: input.lat,
    lng: input.lng,
    cover_image_url: input.coverImageUrl || null,
  };
}

export async function saveShopProfileAction(formData: FormData): Promise<PartnerActionResult> {
  try {
    const input = readShopForm(formData);
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, message: "Please sign in again." };

    if (input.shopId) {
      const { error } = await supabase.from("laundry_shops").update(shopColumns(input)).eq("id", input.shopId).eq("owner_id", user.id);
      if (error) throw error;
      refreshPartner();
      return { ok: true, id: input.shopId };
    }

    const { data, error } = await supabase
      .from("laundry_shops")
      .insert({ ...shopColumns(input), owner_id: user.id, is_verified: false })
      .select("id")
      .single();
    if (error) throw error;
    refreshPartner();
    return { ok: true, id: data.id };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, message: error.issues[0]?.message ?? "Check the form" };
    return fail(error, "Could not save your shop.");
  }
}

export async function setAcceptingOrdersAction(shopId: string, accepting: boolean): Promise<PartnerActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("laundry_shops").update({ is_accepting_orders: accepting }).eq("id", shopId);
    if (error) throw error;
    refreshPartner();
    return { ok: true };
  } catch (error) {
    return fail(error, "Could not update your shop.");
  }
}

const serviceSchema = z.object({
  serviceId: z.uuid().optional(),
  shopId: z.uuid(),
  name: z.string().trim().min(2, "Name the service").max(60),
  description: z.string().trim().max(300).optional().default(""),
  pricingModel: z.enum(["per_kg", "per_load"]),
  unitPrice: z.coerce.number().min(0).max(100000),
  loadCapacityKg: optionalNumber,
});

export async function saveServiceAction(formData: FormData): Promise<PartnerActionResult> {
  try {
    const input = serviceSchema.parse({
      serviceId: formData.get("serviceId") || undefined,
      shopId: formData.get("shopId"),
      name: formData.get("name"),
      description: formData.get("description") ?? "",
      pricingModel: formData.get("pricingModel"),
      unitPrice: formData.get("unitPrice"),
      loadCapacityKg: formData.get("loadCapacityKg"),
    });
    const supabase = await createClient();
    const row = {
      shop_id: input.shopId,
      name: input.name,
      description: input.description || null,
      pricing_model: input.pricingModel,
      unit_price: input.unitPrice,
      price_per_kg: input.unitPrice,
      load_capacity_kg: input.loadCapacityKg && input.loadCapacityKg > 0 ? input.loadCapacityKg : null,
    };

    if (input.serviceId) {
      const { error } = await supabase.from("services").update(row).eq("id", input.serviceId);
      if (error) throw error;
    } else {
      const { error } = await supabase.from("services").insert(row);
      if (error) throw error;
    }

    // Keep the shop's "from ₱" price in line with its cheapest service.
    const { data: prices } = await supabase.from("services").select("unit_price").eq("shop_id", input.shopId);
    const cheapest = Math.min(...(prices ?? []).map((entry) => Number(entry.unit_price)).filter((value) => value > 0));
    if (Number.isFinite(cheapest)) {
      await supabase.from("laundry_shops").update({ starting_price: cheapest }).eq("id", input.shopId);
    }

    refreshPartner();
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, message: error.issues[0]?.message ?? "Check the form" };
    return fail(error, "Could not save the service.");
  }
}

export async function deleteServiceAction(serviceId: string): Promise<PartnerActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("services").delete().eq("id", serviceId);
    if (error) {
      if (error.code === "23503") return { ok: false, message: "This service has past orders, so it can't be deleted. Rename it or raise its price instead." };
      throw error;
    }
    refreshPartner();
    return { ok: true };
  } catch (error) {
    return fail(error, "Could not delete the service.");
  }
}

const groupSchema = z.object({
  groupId: z.uuid().optional(),
  serviceId: z.uuid(),
  name: z.string().trim().min(2).max(40),
  optionType: z.enum(["detergent", "fabcon", "addon"]),
  selectionType: z.enum(["single", "multiple"]),
  isRequired: z.boolean(),
});

export async function saveOptionGroupAction(formData: FormData): Promise<PartnerActionResult> {
  try {
    const input = groupSchema.parse({
      groupId: formData.get("groupId") || undefined,
      serviceId: formData.get("serviceId"),
      name: formData.get("name"),
      optionType: formData.get("optionType"),
      selectionType: formData.get("selectionType"),
      isRequired: formData.get("isRequired") === "on",
    });
    const supabase = await createClient();
    const row = {
      service_id: input.serviceId,
      name: input.name,
      option_type: input.optionType,
      selection_type: input.selectionType,
      is_required: input.isRequired,
    };
    const { error } = input.groupId
      ? await supabase.from("service_option_groups").update(row).eq("id", input.groupId)
      : await supabase.from("service_option_groups").insert(row);
    if (error) throw error;
    refreshPartner();
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, message: error.issues[0]?.message ?? "Check the form" };
    return fail(error, "Could not save the option group.");
  }
}

export async function deleteOptionGroupAction(groupId: string): Promise<PartnerActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("service_option_groups").delete().eq("id", groupId);
    if (error) throw error;
    refreshPartner();
    return { ok: true };
  } catch (error) {
    return fail(error, "Could not delete the option group.");
  }
}

const optionSchema = z.object({
  groupId: z.uuid(),
  name: z.string().trim().min(1).max(40),
  priceDelta: z.coerce.number().min(0).max(10000),
  priceType: z.enum(["per_order", "per_load"]),
  isDefault: z.boolean(),
});

export async function addOptionAction(formData: FormData): Promise<PartnerActionResult> {
  try {
    const input = optionSchema.parse({
      groupId: formData.get("groupId"),
      name: formData.get("name"),
      priceDelta: formData.get("priceDelta") || 0,
      priceType: formData.get("priceType"),
      isDefault: formData.get("isDefault") === "on",
    });
    const supabase = await createClient();
    const { error } = await supabase.from("service_options").insert({
      group_id: input.groupId,
      name: input.name,
      price_delta: input.priceDelta,
      price_type: input.priceType,
      is_default: input.isDefault,
    });
    if (error) throw error;
    refreshPartner();
    return { ok: true };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, message: error.issues[0]?.message ?? "Check the form" };
    return fail(error, "Could not add the option.");
  }
}

export async function deleteOptionAction(optionId: string): Promise<PartnerActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("service_options").delete().eq("id", optionId);
    if (error) throw error;
    refreshPartner();
    return { ok: true };
  } catch (error) {
    return fail(error, "Could not delete the option.");
  }
}

export async function markOrderPaidAction(orderId: string): Promise<PartnerActionResult> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("orders").update({ payment_status: "paid" }).eq("id", orderId);
    if (error) throw error;
    await logOrderEvent(orderId, "payment_received", {}, { notify: false });
    refreshPartner();
    return { ok: true };
  } catch (error) {
    return fail(error, "Could not mark the order as paid.");
  }
}
