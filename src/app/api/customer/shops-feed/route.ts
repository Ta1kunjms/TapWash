import { haversineDistanceKm } from "@/lib/delivery-quote";
import { getShopOpenStatus, type ShopOpenStatus } from "@/lib/shop-hours";
import { getVerifiedShopsFeedSource } from "@/services/shops";
import { NextResponse } from "next/server";

type SortMode =
  | "alphabetical_asc"
  | "alphabetical_desc"
  | "rating_desc"
  | "reviews_desc"
  | "nearest"
  | "eta_asc"
  | "price_asc"
  | "discount_desc"
  | "open_now";

export type FeedShop = {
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
  distance_km: number | null;
  service_names: string[];
  status: ShopOpenStatus;
  status_label: string;
  social_proof: string;
  trust_badges: string[];
};

type FeedResponse = {
  items: FeedShop[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

const ALLOWED_SORTS = new Set<SortMode>([
  "alphabetical_asc",
  "alphabetical_desc",
  "rating_desc",
  "reviews_desc",
  "nearest",
  "eta_asc",
  "price_asc",
  "discount_desc",
  "open_now",
]);

function parseNumber(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Positive integer from a query string value, or the fallback. */
export function parsePositiveInt(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Slices an already filtered and sorted list into one page. */
export function paginateFeedItems<T>(items: T[], page: number, limit: number) {
  const start = (page - 1) * limit;
  const pageItems = items.slice(start, start + limit);
  return {
    items: pageItems,
    total: items.length,
    hasMore: start + pageItems.length < items.length,
  };
}

function parseSort(value: string | null): SortMode {
  if (!value) return "rating_desc";
  return ALLOWED_SORTS.has(value as SortMode) ? (value as SortMode) : "rating_desc";
}

function includesService(serviceNames: string[], selected: string[]): boolean {
  if (selected.length === 0) return true;
  const lowered = serviceNames.join(" ").toLowerCase();

  return selected.every((service) => {
    if (service === "wash_fold") return lowered.includes("wash") || lowered.includes("fold");
    if (service === "dry_cleaning") return lowered.includes("dry");
    if (service === "ironing") return lowered.includes("iron") || lowered.includes("press");
    if (service === "premium") return lowered.includes("premium") || lowered.includes("delicate");
    return false;
  });
}

function isOpen(status: ShopOpenStatus) {
  return status === "open" || status === "closing_soon";
}

function compareBy(sort: SortMode, a: FeedShop, b: FeedShop): number {
  if (sort === "alphabetical_asc") return a.shop_name.localeCompare(b.shop_name);
  if (sort === "alphabetical_desc") return b.shop_name.localeCompare(a.shop_name);
  if (sort === "rating_desc") return (b.rating_avg ?? 0) - (a.rating_avg ?? 0) || (b.total_reviews ?? 0) - (a.total_reviews ?? 0);
  if (sort === "reviews_desc") return (b.total_reviews ?? 0) - (a.total_reviews ?? 0);
  if (sort === "eta_asc") return (a.eta_max ?? Number.POSITIVE_INFINITY) - (b.eta_max ?? Number.POSITIVE_INFINITY);
  if (sort === "price_asc") return a.starting_price - b.starting_price;
  if (sort === "discount_desc") return Number(Boolean(b.promo_badge)) - Number(Boolean(a.promo_badge));
  if (sort === "open_now") {
    const diff = Number(isOpen(b.status)) - Number(isOpen(a.status));
    return diff !== 0 ? diff : (b.rating_avg ?? 0) - (a.rating_avg ?? 0);
  }

  if (a.distance_km === null && b.distance_km === null) return 0;
  if (a.distance_km === null) return 1;
  if (b.distance_km === null) return -1;
  return a.distance_km - b.distance_km;
}

function socialProof(rating: number | null, reviews: number | null) {
  if (!reviews) return "New on TapWash";
  return `★ ${(rating ?? 0).toFixed(1)} from ${reviews} review${reviews === 1 ? "" : "s"}`;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const q = url.searchParams.get("q")?.trim() ?? "";
    const page = parsePositiveInt(url.searchParams.get("page"), 1);
    const limit = Math.min(20, Math.max(6, parsePositiveInt(url.searchParams.get("limit"), 8)));
    const sort = parseSort(url.searchParams.get("sort"));
    const userLat = parseNumber(url.searchParams.get("userLat"));
    const userLng = parseNumber(url.searchParams.get("userLng"));

    const minRating = parseNumber(url.searchParams.get("minRating"));
    const minPrice = parseNumber(url.searchParams.get("minPrice"));
    const maxPrice = parseNumber(url.searchParams.get("maxPrice"));
    const maxDistance = parseNumber(url.searchParams.get("maxDistance"));

    const openNowOnly = url.searchParams.get("openNow") === "1";
    const freePickupOnly = url.searchParams.get("freePickup") === "1";
    const sameDayOnly = url.searchParams.get("sameDay") === "1";
    const expressOnly = url.searchParams.get("express") === "1";
    const promoOnly = url.searchParams.get("promo") === "1";

    const serviceFilterValues = (url.searchParams.get("services") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    const shops = await getVerifiedShopsFeedSource(q || undefined);

    const normalized: FeedShop[] = shops.map((shop) => {
      const distance =
        userLat !== null && userLng !== null && typeof shop.lat === "number" && typeof shop.lng === "number"
          ? Number(haversineDistanceKm({ lat: userLat, lng: userLng }, { lat: shop.lat, lng: shop.lng }).toFixed(1))
          : null;

      const serviceNames = Array.isArray(shop.services)
        ? shop.services.map((service) => service?.name).filter((name): name is string => typeof name === "string")
        : [];

      const openStatus = getShopOpenStatus(shop);

      const trustBadges = [
        shop.rating_avg !== null && shop.rating_avg >= 4.7 && (shop.total_reviews ?? 0) >= 5 ? "Top Rated" : null,
        (shop.eta_max ?? 120) <= 60 ? "Fast Turnaround" : null,
        "Verified",
      ].filter((value): value is string => Boolean(value));

      return {
        id: shop.id,
        shop_name: shop.shop_name,
        description: shop.description,
        location: shop.location,
        cover_image_url: shop.cover_image_url,
        starting_price: Number(shop.starting_price ?? 0),
        load_capacity_kg: Number(shop.load_capacity_kg ?? 0),
        rating_avg: shop.rating_avg,
        total_reviews: shop.total_reviews,
        promo_badge: shop.promo_badge,
        eta_min: shop.eta_min,
        eta_max: shop.eta_max,
        lat: shop.lat,
        lng: shop.lng,
        distance_km: distance,
        service_names: serviceNames,
        status: openStatus.status,
        status_label: openStatus.label,
        social_proof: socialProof(shop.rating_avg, shop.total_reviews),
        trust_badges: trustBadges,
      };
    });

    const filtered = normalized.filter((shop) => {
      if (openNowOnly && !isOpen(shop.status)) return false;
      if (minRating !== null && (shop.rating_avg ?? 0) < minRating) return false;
      if (minPrice !== null && shop.starting_price < minPrice) return false;
      if (maxPrice !== null && shop.starting_price > maxPrice) return false;
      if (maxDistance !== null && (shop.distance_km === null || shop.distance_km > maxDistance)) return false;
      if (promoOnly && !shop.promo_badge) return false;

      if (freePickupOnly) {
        const freePickupSignals = `${shop.promo_badge ?? ""} ${shop.description ?? ""}`.toLowerCase();
        if (!freePickupSignals.includes("free pickup")) return false;
      }

      if (sameDayOnly && (shop.eta_max ?? 24 * 60) > 8 * 60) return false;
      if (expressOnly && (shop.eta_max ?? Number.POSITIVE_INFINITY) > 180) return false;
      if (!includesService(shop.service_names, serviceFilterValues)) return false;

      return true;
    });

    const sorted = filtered.sort((a, b) => compareBy(sort, a, b));
    const pageResult = paginateFeedItems(sorted, page, limit);

    const payload: FeedResponse = {
      items: pageResult.items,
      page,
      limit,
      total: pageResult.total,
      hasMore: pageResult.hasMore,
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("Error loading customer shops feed:", error);
    return NextResponse.json({ error: "Could not load laundromats right now." }, { status: 500 });
  }
}
