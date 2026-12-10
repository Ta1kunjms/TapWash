import { createClient } from "@/lib/supabase/server";

export interface AdminUserRow {
  id: string;
  first_name: string | null;
  surname: string | null;
  role: "customer" | "shop_owner" | "admin";
  is_suspended: boolean;
  created_at: string;
  displayName: string;
}

export interface AdminOwnerOption {
  id: string;
  displayName: string;
}

export interface AdminShopRow {
  id: string;
  owner_id: string;
  shop_name: string;
  description: string | null;
  location: string;
  cover_image_url: string | null;
  starting_price: number;
  load_capacity_kg: number;
  commission_percentage: number;
  is_verified: boolean;
  is_accepting_orders: boolean;
  lat: number | null;
  lng: number | null;
  opening_time: string | null;
  closing_time: string | null;
  contact_phone: string | null;
  rating: number | null;
  total_reviews: number | null;
  created_at: string;
}

export interface AdminVoucherRow {
  id: string;
  code: string;
  description: string | null;
  discount_type: "fixed" | "percent";
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
}

export interface AdminHomeOfferRow {
  id: string;
  badge_label: string;
  title: string;
  subtitle: string | null;
  cta_label: string;
  cta_href: string;
  accent_from: string;
  accent_to: string;
  audience: "all" | "new" | "returning" | "favorites";
  priority: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
}

export async function verifyShop(shopId: string, isVerified: boolean): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("laundry_shops")
    .update({ is_verified: isVerified })
    .eq("id", shopId);

  if (error) throw error;
}

export async function listUsers(): Promise<AdminUserRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, first_name, surname, role, is_suspended, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []).map((user) => ({
    ...user,
    displayName: [user.first_name, user.surname].filter(Boolean).join(" ").trim() || "Unnamed User",
  }));
}

export async function setUserSuspended(userId: string, isSuspended: boolean): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ is_suspended: isSuspended })
    .eq("id", userId);

  if (error) throw error;
}

export async function updateUserProfile(input: {
  userId: string;
  firstName: string;
  surname: string;
  role: "customer" | "shop_owner" | "admin";
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      first_name: input.firstName,
      surname: input.surname,
      role: input.role,
    })
    .eq("id", input.userId);

  if (error) throw error;
}

export async function listShopOwners(): Promise<AdminOwnerOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, first_name, surname")
    .eq("role", "shop_owner")
    .eq("is_suspended", false)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((owner) => ({
    id: owner.id,
    displayName: [owner.first_name, owner.surname].filter(Boolean).join(" ").trim() || owner.id,
  }));
}

export async function listShops(): Promise<AdminShopRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("laundry_shops")
    .select("id, owner_id, shop_name, description, location, cover_image_url, starting_price, load_capacity_kg, commission_percentage, is_verified, is_accepting_orders, lat, lng, opening_time, closing_time, contact_phone, rating, total_reviews, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createShop(input: {
  ownerId: string;
  shopName: string;
  location: string;
  description?: string;
  coverImageUrl?: string;
  startingPrice: number;
  loadCapacityKg: number;
  commissionPercentage: number;
  lat?: number | null;
  lng?: number | null;
  openingTime?: string;
  closingTime?: string;
  contactPhone?: string;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("laundry_shops").insert({
    lat: input.lat ?? null,
    lng: input.lng ?? null,
    opening_time: input.openingTime || "07:00",
    closing_time: input.closingTime || "21:00",
    contact_phone: input.contactPhone?.trim() || null,
    owner_id: input.ownerId,
    shop_name: input.shopName,
    location: input.location,
    description: input.description?.trim() || null,
    cover_image_url: input.coverImageUrl?.trim() || null,
    starting_price: input.startingPrice,
    load_capacity_kg: input.loadCapacityKg,
    price_per_kg: input.startingPrice,
    commission_percentage: input.commissionPercentage,
    is_verified: false,
  });

  if (error) throw error;
}

export async function updateShop(input: {
  shopId: string;
  ownerId: string;
  shopName: string;
  location: string;
  description?: string;
  coverImageUrl?: string;
  startingPrice: number;
  loadCapacityKg: number;
  commissionPercentage: number;
  lat?: number | null;
  lng?: number | null;
  openingTime?: string;
  closingTime?: string;
  contactPhone?: string;
  isAcceptingOrders?: boolean;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("laundry_shops")
    .update({
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      opening_time: input.openingTime || "07:00",
      closing_time: input.closingTime || "21:00",
      contact_phone: input.contactPhone?.trim() || null,
      is_accepting_orders: input.isAcceptingOrders ?? true,
      owner_id: input.ownerId,
      shop_name: input.shopName,
      location: input.location,
      description: input.description?.trim() || null,
      cover_image_url: input.coverImageUrl?.trim() || null,
      starting_price: input.startingPrice,
      load_capacity_kg: input.loadCapacityKg,
      price_per_kg: input.startingPrice,
      commission_percentage: input.commissionPercentage,
    })
    .eq("id", input.shopId);

  if (error) throw error;
}

export async function deleteShop(shopId: string): Promise<void> {
  const supabase = await createClient();
  const { count } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("shop_id", shopId);
  if ((count ?? 0) > 0) {
    // Orders cascade from shops, so deleting would erase order history. Unverify the shop instead.
    throw new Error("This shop has orders and can't be deleted. Unverify it instead.");
  }
  const { error } = await supabase.from("laundry_shops").delete().eq("id", shopId);

  if (error) throw error;
}

export async function listVouchers(): Promise<AdminVoucherRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vouchers")
    .select(
      "id, code, description, discount_type, discount_value, min_order_amount, max_discount_amount, is_active, starts_at, ends_at, created_at",
    )
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createAdminVoucher(input: {
  code: string;
  description?: string;
  discountType: "fixed" | "percent";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("vouchers").insert({
    code: input.code.toUpperCase(),
    description: input.description?.trim() || null,
    discount_type: input.discountType,
    discount_value: input.discountValue,
    min_order_amount: input.minOrderAmount,
    max_discount_amount: input.maxDiscountAmount ?? null,
    is_active: true,
  });

  if (error) throw error;
}

export async function updateVoucher(input: {
  voucherId: string;
  code: string;
  description?: string;
  discountType: "fixed" | "percent";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  isActive: boolean;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("vouchers")
    .update({
      code: input.code.toUpperCase(),
      description: input.description?.trim() || null,
      discount_type: input.discountType,
      discount_value: input.discountValue,
      min_order_amount: input.minOrderAmount,
      max_discount_amount: input.maxDiscountAmount ?? null,
      is_active: input.isActive,
    })
    .eq("id", input.voucherId);

  if (error) throw error;
}

export async function deleteVoucher(voucherId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("vouchers").delete().eq("id", voucherId);

  if (error) throw error;
}

export async function toggleVoucher(voucherId: string, isActive: boolean): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("vouchers")
    .update({ is_active: isActive })
    .eq("id", voucherId);

  if (error) throw error;
}

export async function listHomeOffers(): Promise<AdminHomeOfferRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("home_offers")
    .select(
      "id, badge_label, title, subtitle, cta_label, cta_href, accent_from, accent_to, audience, priority, starts_at, ends_at, is_active, created_at",
    )
    .order("priority", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data ?? []) as AdminHomeOfferRow[];
}

export async function createHomeOffer(input: {
  badgeLabel: string;
  title: string;
  subtitle?: string;
  ctaLabel: string;
  ctaHref: string;
  accentFrom: string;
  accentTo: string;
  audience: "all" | "new" | "returning" | "favorites";
  priority: number;
  startsAt?: string;
  endsAt?: string;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("home_offers").insert({
    badge_label: input.badgeLabel.trim() || "LIMITED PROMO",
    title: input.title.trim(),
    subtitle: input.subtitle?.trim() || null,
    cta_label: input.ctaLabel.trim() || "Claim Offer",
    cta_href: input.ctaHref.trim() || "/customer/vouchers",
    accent_from: input.accentFrom.trim() || "#1e88e5",
    accent_to: input.accentTo.trim() || "#5bb8ff",
    audience: input.audience,
    priority: input.priority,
    starts_at: input.startsAt?.trim() || null,
    ends_at: input.endsAt?.trim() || null,
    is_active: true,
  });

  if (error) throw error;
}

export async function updateHomeOffer(input: {
  offerId: string;
  badgeLabel: string;
  title: string;
  subtitle?: string;
  ctaLabel: string;
  ctaHref: string;
  accentFrom: string;
  accentTo: string;
  audience: "all" | "new" | "returning" | "favorites";
  priority: number;
  startsAt?: string;
  endsAt?: string;
  isActive: boolean;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("home_offers")
    .update({
      badge_label: input.badgeLabel.trim() || "LIMITED PROMO",
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || null,
      cta_label: input.ctaLabel.trim() || "Claim Offer",
      cta_href: input.ctaHref.trim() || "/customer/vouchers",
      accent_from: input.accentFrom.trim() || "#1e88e5",
      accent_to: input.accentTo.trim() || "#5bb8ff",
      audience: input.audience,
      priority: input.priority,
      starts_at: input.startsAt?.trim() || null,
      ends_at: input.endsAt?.trim() || null,
      is_active: input.isActive,
    })
    .eq("id", input.offerId);

  if (error) throw error;
}

export async function toggleHomeOffer(offerId: string, isActive: boolean): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("home_offers")
    .update({ is_active: isActive })
    .eq("id", offerId);

  if (error) throw error;
}

export async function deleteHomeOffer(offerId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("home_offers").delete().eq("id", offerId);

  if (error) throw error;
}

// ---------------------------------------------------------------------------
// v3 admin console
// ---------------------------------------------------------------------------

function displayName(profile: { first_name: string | null; surname: string | null } | null | undefined, fallback: string) {
  return [profile?.first_name, profile?.surname].filter(Boolean).join(" ").trim() || fallback;
}

function orderValue(order: { final_price: number | null; total_price: number }) {
  return Number(order.final_price ?? order.total_price ?? 0);
}

export interface AdminDashboard {
  totals: {
    users: number;
    customers: number;
    shops: number;
    verifiedShops: number;
    unverifiedShops: number;
    openTickets: number;
  };
  last30: {
    orders: number;
    completed: number;
    cancelled: number;
    gmv: number;
    commission: number;
    averageOrder: number;
  };
  today: { orders: number; gmv: number };
  activeOrders: number;
  statusCounts: Array<{ status: string; count: number }>;
  dailyOrders: Array<{ day: string; orders: number; gmv: number }>;
  topShops: Array<{ shopId: string; shopName: string; orders: number; gmv: number }>;
  recentOrders: Array<{ id: string; status: string; total: number; createdAt: string; shopName: string; customerName: string }>;
}

function manilaDayKey(value: string | Date) {
  return new Date(value).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
}

export async function getAdminDashboard(): Promise<AdminDashboard> {
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const [usersRes, customersRes, shopsRes, verifiedRes, ticketsRes, ordersRes, activeRes, shopsListRes] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    supabase.from("laundry_shops").select("id", { count: "exact", head: true }),
    supabase.from("laundry_shops").select("id", { count: "exact", head: true }).eq("is_verified", true),
    supabase.from("support_tickets").select("id", { count: "exact", head: true }).in("status", ["open", "in_progress"]),
    supabase
      .from("orders")
      .select("id, status, total_price, final_price, shop_id, customer_id, created_at")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(5000),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "accepted", "picked_up", "washing", "drying", "ready", "out_for_delivery"]),
    supabase.from("laundry_shops").select("id, shop_name, commission_percentage"),
  ]);

  const orders = ordersRes.data ?? [];
  const shopMeta = new Map((shopsListRes.data ?? []).map((shop) => [shop.id, shop]));

  const statusMap = new Map<string, number>();
  const shopTotals = new Map<string, { orders: number; gmv: number }>();
  const dayTotals = new Map<string, { orders: number; gmv: number }>();
  const todayKey = manilaDayKey(new Date());

  let gmv = 0;
  let commission = 0;
  let completed = 0;
  let cancelled = 0;
  let todayOrders = 0;
  let todayGmv = 0;

  for (let offset = 13; offset >= 0; offset -= 1) {
    dayTotals.set(manilaDayKey(new Date(Date.now() - offset * 24 * 60 * 60 * 1000)), { orders: 0, gmv: 0 });
  }

  for (const order of orders) {
    statusMap.set(order.status, (statusMap.get(order.status) ?? 0) + 1);
    const day = manilaDayKey(order.created_at);
    const isCompleted = order.status === "completed";
    const value = isCompleted ? orderValue(order) : 0;

    if (day === todayKey) {
      todayOrders += 1;
      todayGmv += value;
    }

    const dayBucket = dayTotals.get(day);
    if (dayBucket) {
      dayBucket.orders += 1;
      dayBucket.gmv += value;
    }

    if (order.status === "cancelled") cancelled += 1;
    if (!isCompleted) continue;

    completed += 1;
    gmv += value;
    commission += value * (Number(shopMeta.get(order.shop_id)?.commission_percentage ?? 0) / 100);

    const bucket = shopTotals.get(order.shop_id) ?? { orders: 0, gmv: 0 };
    bucket.orders += 1;
    bucket.gmv += value;
    shopTotals.set(order.shop_id, bucket);
  }

  const recent = orders.slice(0, 8);
  const recentCustomerIds = [...new Set(recent.map((order) => order.customer_id))];
  const { data: recentProfiles } = recentCustomerIds.length
    ? await supabase.from("profiles").select("id, first_name, surname").in("id", recentCustomerIds)
    : { data: [] as Array<{ id: string; first_name: string | null; surname: string | null }> };
  const profileMap = new Map((recentProfiles ?? []).map((profile) => [profile.id, profile]));

  const totalShops = shopsRes.count ?? 0;
  const verifiedShops = verifiedRes.count ?? 0;

  return {
    totals: {
      users: usersRes.count ?? 0,
      customers: customersRes.count ?? 0,
      shops: totalShops,
      verifiedShops,
      unverifiedShops: Math.max(0, totalShops - verifiedShops),
      openTickets: ticketsRes.count ?? 0,
    },
    last30: {
      orders: orders.length,
      completed,
      cancelled,
      gmv,
      commission,
      averageOrder: completed ? gmv / completed : 0,
    },
    today: { orders: todayOrders, gmv: todayGmv },
    activeOrders: activeRes.count ?? 0,
    statusCounts: [...statusMap.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count),
    dailyOrders: [...dayTotals.entries()].map(([day, value]) => ({ day, ...value })),
    topShops: [...shopTotals.entries()]
      .map(([shopId, value]) => ({ shopId, shopName: shopMeta.get(shopId)?.shop_name ?? "Unknown shop", ...value }))
      .sort((a, b) => b.gmv - a.gmv)
      .slice(0, 5),
    recentOrders: recent.map((order) => ({
      id: order.id,
      status: order.status,
      total: orderValue(order),
      createdAt: order.created_at,
      shopName: shopMeta.get(order.shop_id)?.shop_name ?? "Unknown shop",
      customerName: displayName(profileMap.get(order.customer_id), "Customer"),
    })),
  };
}

export interface AdminOrderRow {
  id: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  total: number;
  estimatedTotal: number;
  finalWeightKg: number | null;
  createdAt: string;
  shopName: string;
  customerName: string;
  cancelReason: string | null;
}

export async function listAdminOrders(filter: { status?: string; limit?: number } = {}): Promise<AdminOrderRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("orders")
    .select("id, customer_id, shop_id, status, total_price, final_price, final_weight_kg, payment_status, payment_method, cancel_reason, created_at")
    .order("created_at", { ascending: false })
    .limit(filter.limit ?? 200);

  if (filter.status === "active") {
    query = query.in("status", ["pending", "accepted", "picked_up", "washing", "drying", "ready", "out_for_delivery"]);
  } else if (filter.status && filter.status !== "all") {
    query = query.eq("status", filter.status);
  }

  const { data, error } = await query;
  if (error) throw error;
  const orders = data ?? [];

  const customerIds = [...new Set(orders.map((order) => order.customer_id))];
  const shopIds = [...new Set(orders.map((order) => order.shop_id))];
  const [{ data: profiles }, { data: shops }] = await Promise.all([
    customerIds.length
      ? supabase.from("profiles").select("id, first_name, surname").in("id", customerIds)
      : Promise.resolve({ data: [] as Array<{ id: string; first_name: string | null; surname: string | null }> }),
    shopIds.length
      ? supabase.from("laundry_shops").select("id, shop_name").in("id", shopIds)
      : Promise.resolve({ data: [] as Array<{ id: string; shop_name: string }> }),
  ]);

  const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const shopMap = new Map((shops ?? []).map((shop) => [shop.id, shop.shop_name]));

  return orders.map((order) => ({
    id: order.id,
    status: order.status,
    paymentStatus: order.payment_status,
    paymentMethod: order.payment_method ?? null,
    total: orderValue(order),
    estimatedTotal: Number(order.total_price ?? 0),
    finalWeightKg: order.final_weight_kg,
    createdAt: order.created_at,
    shopName: shopMap.get(order.shop_id) ?? "Unknown shop",
    customerName: displayName(profileMap.get(order.customer_id), "Customer"),
    cancelReason: order.cancel_reason ?? null,
  }));
}

export interface AdminReviewRow {
  id: string;
  orderId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  shopName: string;
  customerName: string;
}

export async function listAdminReviews(filter: { maxRating?: number } = {}): Promise<AdminReviewRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("reviews")
    .select("id, order_id, rating, comment, created_at, orders(customer_id, shop_id)")
    .order("created_at", { ascending: false })
    .limit(200);

  if (filter.maxRating) query = query.lte("rating", filter.maxRating);

  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []).map((row) => {
    const order = Array.isArray(row.orders) ? row.orders[0] : row.orders;
    return { ...row, customerId: order?.customer_id as string | undefined, shopId: order?.shop_id as string | undefined };
  });

  const customerIds = [...new Set(rows.map((row) => row.customerId).filter((id): id is string => Boolean(id)))];
  const shopIds = [...new Set(rows.map((row) => row.shopId).filter((id): id is string => Boolean(id)))];
  const [{ data: profiles }, { data: shops }] = await Promise.all([
    customerIds.length
      ? supabase.from("profiles").select("id, first_name, surname").in("id", customerIds)
      : Promise.resolve({ data: [] as Array<{ id: string; first_name: string | null; surname: string | null }> }),
    shopIds.length
      ? supabase.from("laundry_shops").select("id, shop_name").in("id", shopIds)
      : Promise.resolve({ data: [] as Array<{ id: string; shop_name: string }> }),
  ]);
  const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  const shopMap = new Map((shops ?? []).map((shop) => [shop.id, shop.shop_name]));

  return rows.map((row) => ({
    id: row.id,
    orderId: row.order_id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at,
    shopName: (row.shopId && shopMap.get(row.shopId)) || "Unknown shop",
    customerName: displayName(row.customerId ? profileMap.get(row.customerId) : null, "Customer"),
  }));
}

export async function deleteReview(reviewId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("reviews").delete().eq("id", reviewId);
  if (error) throw error;
}
