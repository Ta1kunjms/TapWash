import { ACTIVE_ORDER_STATUSES } from "@/lib/order-status";
import { createClient } from "@/lib/supabase/server";

type SnapshotItem = { serviceId?: string; loads?: number; selectedOptions?: Array<{ id?: string }> };

export type CustomerOrderInsights = {
  activeOrders: Array<{ id: string; status: string; shopName: string; pickupDate: string; totalPrice: number }>;
  reorder: { shopId: string; shopName: string; href: string } | null;
  completedCount: number;
  pendingReviewOrderId: string | null;
};

export const WASH_MILESTONES = [
  { count: 1, label: "First wash" },
  { count: 5, label: "Regular" },
  { count: 15, label: "Fresh Pro" },
  { count: 30, label: "Laundry Legend" },
];

export function getWashMilestone(completedCount: number) {
  const reached = [...WASH_MILESTONES].reverse().find((milestone) => completedCount >= milestone.count) ?? null;
  const next = WASH_MILESTONES.find((milestone) => completedCount < milestone.count) ?? null;
  return { reached, next };
}

/** Link that refills the booking bucket with the same services as a past order. */
export function buildReorderHref(shopId: string, snapshot: unknown) {
  const items = (snapshot as { items?: SnapshotItem[] } | null)?.items ?? [];
  const bucket = items
    .filter((item) => typeof item.serviceId === "string")
    .map((item) => ({
      serviceId: item.serviceId as string,
      loads: Math.max(1, Math.round(Number(item.loads ?? 1))),
      selectedOptionIds: (item.selectedOptions ?? []).map((option) => option.id).filter((id): id is string => typeof id === "string"),
    }));

  const params = new URLSearchParams({ shopId });
  if (bucket.length > 0) params.set("bucket", JSON.stringify(bucket));
  return `/customer/orders/new?${params.toString()}`;
}

export async function getCustomerOrderInsights(): Promise<CustomerOrderInsights> {
  const empty: CustomerOrderInsights = { activeOrders: [], reorder: null, completedCount: 0, pendingReviewOrderId: null };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return empty;

  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, status, shop_id, pickup_date, total_price, service_snapshot, laundry_shops(shop_name), reviews(id)")
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(60);

  if (error || !orders) return empty;

  const shopNameOf = (order: (typeof orders)[number]) => {
    const shop = Array.isArray(order.laundry_shops) ? order.laundry_shops[0] : order.laundry_shops;
    return shop?.shop_name ?? "Laundry shop";
  };

  const activeOrders = orders
    .filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status))
    .slice(0, 3)
    .map((order) => ({
      id: order.id,
      status: order.status,
      shopName: shopNameOf(order),
      pickupDate: order.pickup_date,
      totalPrice: Number(order.total_price),
    }));

  const completed = orders.filter((order) => order.status === "completed");
  const lastOrder = completed[0] ?? orders.find((order) => order.status !== "cancelled") ?? null;
  const unreviewed = completed.find((order) => !Array.isArray(order.reviews) || order.reviews.length === 0);

  return {
    activeOrders,
    reorder: lastOrder
      ? { shopId: lastOrder.shop_id, shopName: shopNameOf(lastOrder), href: buildReorderHref(lastOrder.shop_id, lastOrder.service_snapshot) }
      : null,
    completedCount: completed.length,
    pendingReviewOrderId: unreviewed?.id ?? null,
  };
}
