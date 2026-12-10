import { createClient } from "@/lib/supabase/server";
import { sendOrderPush } from "@/services/push";

const STATUS_MESSAGES: Record<string, string> = {
  accepted: "Your laundry shop accepted the order.",
  picked_up: "Your laundry has been picked up.",
  washing: "Your laundry is now being washed.",
  drying: "Your laundry is drying.",
  ready: "Your laundry is clean and ready.",
  out_for_delivery: "Your laundry is on its way.",
  completed: "Delivered! Tap to rate your experience.",
  cancelled: "Your order was cancelled.",
};

export function describeOrderEvent(eventType: string, payload: Record<string, unknown> | null | undefined): string {
  const data = payload ?? {};
  if (eventType === "order_created") return "Order placed. Waiting for the shop to accept.";
  if (eventType === "order_status_updated") {
    return STATUS_MESSAGES[String(data.to ?? "")] ?? "Your order status changed.";
  }
  if (eventType === "weight_confirmed") {
    const weight = Number(data.finalWeightKg);
    const price = Number(data.finalPrice);
    return Number.isFinite(weight) && Number.isFinite(price)
      ? `The shop weighed your laundry: ${weight} kg. New total ₱${price.toFixed(2)}. Please review.`
      : "The shop confirmed your laundry weight. Please review the new total.";
  }
  if (eventType === "weight_approved") return "You approved the final weight.";
  if (eventType === "rider_assigned") return "A rider has been assigned to your order.";
  if (eventType === "delivery_status_updated") {
    const status = String(data.status ?? "");
    if (status === "picked_up") return "The rider picked up your laundry.";
    if (status === "in_transit") return "The rider is on the way.";
    if (status === "delivered") return "Your laundry was delivered.";
    return "Delivery status updated.";
  }
  if (eventType === "review_submitted") return "Thanks for your review!";
  return eventType.replaceAll("_", " ");
}

// Events that are too frequent or internal to push to phones.
const SILENT_EVENTS = new Set(["rider_location_updated", "simulated_rider_location", "weight_approved", "review_submitted"]);

export async function logOrderEvent(
  orderId: string,
  eventType: string,
  payload: Record<string, unknown>,
  options: { notify?: boolean; target?: "customer" | "shop" } = {},
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("order_events").insert({
    order_id: orderId,
    actor_id: user?.id ?? null,
    event_type: eventType,
    payload,
  });

  if (error) throw error;

  if (options.notify === false || SILENT_EVENTS.has(eventType)) return;

  await sendOrderPush(orderId, options.target ?? "customer", {
    title: "TapWash",
    body: describeOrderEvent(eventType, payload),
  });
}

export async function getOrderEvents(orderId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("order_events")
    .select("id, event_type, payload, created_at")
    .eq("order_id", orderId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw error;
  return data;
}

export async function getMyNotificationFeed(limit = 30) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("order_events")
    .select("id, event_type, payload, created_at, actor_id, orders(id, status, laundry_shops(shop_name))")
    .not("event_type", "in", "(rider_location_updated,simulated_rider_location)")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data;
}

export async function getUnreadNotificationCount() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return 0;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("notification_last_read_at")
    .eq("id", user.id)
    .maybeSingle<{ notification_last_read_at: string | null }>();

  if (profileError) throw profileError;

  const lastReadAt = profile?.notification_last_read_at;
  if (!lastReadAt) return 0;

  const { count, error } = await supabase
    .from("order_events")
    .select("id", { count: "exact", head: true })
    .gt("created_at", lastReadAt)
    .or(`actor_id.is.null,actor_id.neq.${user.id}`)
    .not("event_type", "in", "(rider_location_updated,simulated_rider_location)");

  if (error) throw error;
  return count ?? 0;
}

export async function markNotificationsReadNow() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return;

  const { error } = await supabase
    .from("profiles")
    .update({ notification_last_read_at: new Date().toISOString() })
    .eq("id", user.id);

  if (error) throw error;
}
