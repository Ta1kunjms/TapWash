import { shopSearchFilter } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

const SHOP_CARD_COLUMNS =
  "id, shop_name, description, location, cover_image_url, starting_price, load_capacity_kg, city_id, rating_avg, total_reviews, promo_badge, eta_min, eta_max, lat, lng, opening_time, closing_time, is_accepting_orders, contact_phone" as const;

const SERVICE_FULL_COLUMNS =
  "id, name, description, pricing_model, unit_price, load_capacity_kg, service_option_groups(id, name, option_type, selection_type, is_required, sort_order, service_options(id, name, description, price_delta, price_type, is_default, sort_order))" as const;

const SERVICE_LIGHT_COLUMNS = "id, name, description, pricing_model, unit_price, load_capacity_kg" as const;

const SHOPS_WITH_FULL_SERVICES = `${SHOP_CARD_COLUMNS}, services(${SERVICE_FULL_COLUMNS})` as const;
const SHOPS_WITH_LIGHT_SERVICES = `${SHOP_CARD_COLUMNS}, services(${SERVICE_LIGHT_COLUMNS})` as const;
const SHOP_DETAIL_FULL = `${SHOP_CARD_COLUMNS}, is_verified, services(${SERVICE_FULL_COLUMNS})` as const;
const SHOP_DETAIL_LIGHT = `${SHOP_CARD_COLUMNS}, is_verified, services(${SERVICE_LIGHT_COLUMNS})` as const;
const SHOP_FEED_SOURCE = `${SHOP_CARD_COLUMNS}, services(name)` as const;

export type FeedSourceShop = {
  id: string;
  shop_name: string;
  description: string | null;
  location: string;
  cover_image_url: string | null;
  starting_price: number;
  load_capacity_kg: number;
  rating_avg: number | null;
  total_reviews: number | null;
  promo_badge: string | null;
  eta_min: number | null;
  eta_max: number | null;
  lat: number | null;
  lng: number | null;
  opening_time: string | null;
  closing_time: string | null;
  is_accepting_orders: boolean | null;
  services?: Array<{ name: string | null }> | null;
};

function isStatementTimeout(error: unknown) {
  return (error as { code?: string } | null)?.code === "57014";
}

export async function getShopRecentReviewerAvatars(shopId: string, limit: number = 3): Promise<Array<{ avatar_key: string; reviewed_at: string }>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_shop_recent_reviewer_avatars", {
    p_shop_id: shopId,
    p_limit: limit,
  });

  if (error) return [];
  return (data as Array<{ avatar_key: string; reviewed_at: string }>) ?? [];
}

export type ShopReview = {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_name: string;
  avatar_key: string | null;
};

export async function getShopReviews(shopId: string, limit = 10): Promise<ShopReview[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_shop_reviews", { p_shop_id: shopId, p_limit: limit });
  if (error) return [];
  return (data as ShopReview[]) ?? [];
}

/** Verified shops with their services (and option groups unless the query times out). */
export async function getVerifiedShopsWithServices(
  search?: string,
  options?: { shopId?: string; limit?: number },
) {
  const supabase = await createClient();
  const limit = Math.min(200, Math.max(1, options?.limit ?? 40));
  const filter = shopSearchFilter(search);

  const fullQuery = supabase
    .from("laundry_shops")
    .select(SHOPS_WITH_FULL_SERVICES)
    .eq("is_verified", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  const scopedFull = options?.shopId ? fullQuery.eq("id", options.shopId) : fullQuery;
  const { data, error } = await (filter ? scopedFull.or(filter) : scopedFull);
  if (!error) return data;
  if (!isStatementTimeout(error)) throw error;

  // Nested options can time out on big catalogs; retry without them.
  const lightQuery = supabase
    .from("laundry_shops")
    .select(SHOPS_WITH_LIGHT_SERVICES)
    .eq("is_verified", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  const scopedLight = options?.shopId ? lightQuery.eq("id", options.shopId) : lightQuery;
  const { data: lightData, error: lightError } = await (filter ? scopedLight.or(filter) : scopedLight);
  if (lightError) throw lightError;
  return lightData.map((shop) => ({
    ...shop,
    services: shop.services.map((service) => ({ ...service, service_option_groups: [] })),
  }));
}

/** Everything the explore feed needs; filtering, sorting and paging happen after this. */
export async function getVerifiedShopsFeedSource(search?: string, options?: { limit?: number }) {
  const supabase = await createClient();
  const limit = Math.min(500, Math.max(50, options?.limit ?? 300));
  const filter = shopSearchFilter(search);

  let query = supabase
    .from("laundry_shops")
    .select(SHOP_FEED_SOURCE)
    .eq("is_verified", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (filter) query = query.or(filter);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as FeedSourceShop[];
}

export async function getShopServices(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select(SERVICE_FULL_COLUMNS)
    .eq("shop_id", shopId)
    .order("name");

  if (error) throw error;
  return data;
}

export async function getVerifiedShopByIdWithServices(shopId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("laundry_shops")
    .select(SHOP_DETAIL_FULL)
    .eq("is_verified", true)
    .eq("id", shopId)
    .maybeSingle();
  if (!error) return data;
  if (!isStatementTimeout(error)) throw error;

  const { data: lightData, error: lightError } = await supabase
    .from("laundry_shops")
    .select(SHOP_DETAIL_LIGHT)
    .eq("is_verified", true)
    .eq("id", shopId)
    .maybeSingle();
  if (lightError) throw lightError;
  return lightData
    ? { ...lightData, services: lightData.services.map((service) => ({ ...service, service_option_groups: [] })) }
    : null;
}
