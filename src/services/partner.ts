import { createClient } from "@/lib/supabase/server";

export const PARTNER_SHOP_COLUMNS =
  "id, shop_name, description, location, cover_image_url, starting_price, load_capacity_kg, is_verified, rating_avg, total_reviews, promo_badge, eta_min, eta_max, lat, lng, opening_time, closing_time, is_accepting_orders, contact_phone, commission_percentage" as const;

export type PartnerShop = {
  id: string;
  shop_name: string;
  description: string | null;
  location: string;
  cover_image_url: string | null;
  starting_price: number;
  load_capacity_kg: number;
  is_verified: boolean;
  rating_avg: number | null;
  total_reviews: number | null;
  promo_badge: string | null;
  eta_min: number | null;
  eta_max: number | null;
  lat: number | null;
  lng: number | null;
  opening_time: string | null;
  closing_time: string | null;
  is_accepting_orders: boolean;
  contact_phone: string | null;
  commission_percentage: number;
};

export type PartnerOrder = {
  id: string;
  status: string;
  created_at: string;
  pickup_date: string;
  delivery_date: string | null;
  total_price: number;
  final_price: number | null;
  weight_estimate: number;
  final_weight_kg: number | null;
  weight_confirmed_at: string | null;
  weight_approved_at: string | null;
  payment_method: string;
  payment_status: string;
  pickup_address: string | null;
  dropoff_address: string | null;
  contact_phone: string | null;
  delivery_instructions: string | null;
  rider_notes: string | null;
  cancel_reason: string | null;
  service_snapshot: {
    customerName?: string;
    items?: Array<{ name?: string; loads?: number; weightKg?: number; subtotal?: number; selectedOptions?: Array<{ name?: string }> }>;
  } | null;
};

const ORDER_COLUMNS =
  "id, status, created_at, pickup_date, delivery_date, total_price, final_price, weight_estimate, final_weight_kg, weight_confirmed_at, weight_approved_at, payment_method, payment_status, pickup_address, dropoff_address, contact_phone, delivery_instructions, rider_notes, cancel_reason, service_snapshot" as const;

export async function getPartnerContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null, shops: [] as PartnerShop[] };

  const [{ data: profile }, { data: shops }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, first_name, phone").eq("id", user.id).maybeSingle(),
    supabase.from("laundry_shops").select(PARTNER_SHOP_COLUMNS).eq("owner_id", user.id).order("created_at"),
  ]);

  return { user, profile, shops: (shops ?? []) as PartnerShop[] };
}

/** The shop the owner is managing. Owners with several shops pick one with ?shop=<id>. */
export async function getActivePartnerShop(requestedShopId?: string | null) {
  const context = await getPartnerContext();
  const shop = context.shops.find((entry) => entry.id === requestedShopId) ?? context.shops[0] ?? null;
  return { ...context, shop };
}

export async function listPartnerOrders(shopId: string, options: { statuses?: string[]; limit?: number } = {}) {
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("shop_id", shopId)
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 100);
  if (options.statuses && options.statuses.length > 0) query = query.in("status", options.statuses);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as PartnerOrder[];
}

function manilaDayStart(offsetDays = 0) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const start = new Date(`${today}T00:00:00+08:00`);
  start.setDate(start.getDate() - offsetDays);
  return start;
}

export async function getPartnerStats(shopId: string) {
  const supabase = await createClient();
  const weekStart = manilaDayStart(6);
  const todayStart = manilaDayStart(0);

  const [{ data: recent }, { count: openCount }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, status, created_at, total_price, final_price")
      .eq("shop_id", shopId)
      .gte("created_at", weekStart.toISOString())
      .limit(1000),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("shop_id", shopId)
      .in("status", ["pending", "accepted", "picked_up", "washing", "drying", "ready", "out_for_delivery"]),
  ]);

  const rows = recent ?? [];
  const amount = (row: (typeof rows)[number]) => Number(row.final_price ?? row.total_price ?? 0);
  const completed = rows.filter((row) => row.status === "completed");
  const today = rows.filter((row) => new Date(row.created_at) >= todayStart);

  const byDay = Array.from({ length: 7 }).map((_, index) => {
    const start = manilaDayStart(6 - index);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const dayRows = completed.filter((row) => {
      const created = new Date(row.created_at);
      return created >= start && created < end;
    });
    return {
      label: start.toLocaleDateString("en-PH", { weekday: "short", timeZone: "Asia/Manila" }),
      revenue: dayRows.reduce((sum, row) => sum + amount(row), 0),
      orders: dayRows.length,
    };
  });

  return {
    newToday: today.length,
    openOrders: openCount ?? 0,
    revenueToday: completed.filter((row) => new Date(row.created_at) >= todayStart).reduce((sum, row) => sum + amount(row), 0),
    revenueWeek: completed.reduce((sum, row) => sum + amount(row), 0),
    completedWeek: completed.length,
    cancelledWeek: rows.filter((row) => row.status === "cancelled").length,
    byDay,
  };
}

export async function listPartnerServices(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select(
      "id, name, description, pricing_model, unit_price, load_capacity_kg, service_option_groups(id, name, option_type, selection_type, is_required, sort_order, service_options(id, name, description, price_delta, price_type, is_default, sort_order))",
    )
    .eq("shop_id", shopId)
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function listDispatchRiders() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_dispatch_riders");
  if (error) return [] as Array<{ id: string; rider_name: string; phone: string | null; is_available: boolean }>;
  return (data ?? []) as Array<{ id: string; rider_name: string; phone: string | null; is_available: boolean }>;
}

export async function listPartnerDispatchOrders(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, status, pickup_date, dropoff_address, dropoff_lat, dropoff_lng, service_snapshot, deliveries(status, rider_id)")
    .eq("shop_id", shopId)
    .in("status", ["ready", "out_for_delivery"])
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return data ?? [];
}
