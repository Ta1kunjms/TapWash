"use client";

import { FavoriteToggleButton } from "@/components/customer/favorite-toggle-button";
import { ServiceAreaMap } from "@/components/customer/service-area-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { EmptyState } from "@/components/ui/kit";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecentViews } from "@/hooks/use-recent-views";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type FeedItem = {
  id: string;
  shop_name: string;
  description: string | null;
  location: string;
  cover_image_url: string | null;
  starting_price: number;
  rating_avg: number | null;
  total_reviews: number | null;
  promo_badge: string | null;
  eta_min: number | null;
  eta_max: number | null;
  lat: number | null;
  lng: number | null;
  distance_km: number | null;
  service_names: string[];
  status: "open" | "paused" | "closing_soon" | "closed";
  status_label: string;
  social_proof: string;
  trust_badges: string[];
};

type Props = {
  userLat: number | null;
  userLng: number | null;
  favoriteShopIds: string[];
};

const SORTS = [
  { value: "nearest", label: "Nearest" },
  { value: "rating_desc", label: "Top rated" },
  { value: "price_asc", label: "Lowest price" },
  { value: "eta_asc", label: "Fastest" },
  { value: "open_now", label: "Open first" },
  { value: "alphabetical_asc", label: "A–Z" },
] as const;

const TOGGLE_FILTERS = [
  { key: "openNow", label: "Open now", icon: "clock" },
  { key: "topRated", label: "4.5★ & up", icon: "star" },
  { key: "promo", label: "Promos", icon: "ticket" },
  { key: "express", label: "Express", icon: "bolt" },
  { key: "near", label: "Within 3 km", icon: "marker" },
] as const;

const SERVICE_FILTERS = [
  { key: "wash_fold", label: "Wash & fold" },
  { key: "dry_cleaning", label: "Dry clean" },
  { key: "ironing", label: "Ironing" },
  { key: "premium", label: "Delicates" },
] as const;

const PAGE_SIZE = 10;

export function ShopExplorer({ userLat, userLng, favoriteShopIds }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { addRecentView } = useRecentViews();
  const favoriteSet = useMemo(() => new Set(favoriteShopIds), [favoriteShopIds]);

  const hasLocation = typeof userLat === "number" && typeof userLng === "number";
  const q = searchParams.get("q") ?? "";
  const view = searchParams.get("view") === "map" ? "map" : "list";
  const sort = searchParams.get("sort") ?? (hasLocation ? "nearest" : "rating_desc");
  const services = (searchParams.get("services") ?? "").split(",").filter(Boolean);
  const activeToggles = TOGGLE_FILTERS.filter((filter) => searchParams.get(filter.key) === "1").map((filter) => filter.key);

  const [items, setItems] = useState<FeedItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState(q);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const setParams = useCallback(
    (next: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(next).forEach(([key, value]) => (value ? params.set(key, value) : params.delete(key)));
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const buildApiParams = useCallback(
    (pageValue: number) => {
      const params = new URLSearchParams({ page: String(pageValue), limit: String(PAGE_SIZE), sort, verified: "1" });
      if (q.trim()) params.set("q", q.trim());
      if (hasLocation) {
        params.set("userLat", String(userLat));
        params.set("userLng", String(userLng));
      }
      if (activeToggles.includes("openNow")) params.set("openNow", "1");
      if (activeToggles.includes("topRated")) params.set("minRating", "4.5");
      if (activeToggles.includes("promo")) params.set("promo", "1");
      if (activeToggles.includes("express")) params.set("express", "1");
      if (activeToggles.includes("near") && hasLocation) params.set("maxDistance", "3");
      if (services.length > 0) params.set("services", services.join(","));
      return params;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [q, sort, hasLocation, userLat, userLng, activeToggles.join(","), services.join(",")],
  );

  const load = useCallback(
    async (pageValue: number) => {
      const response = await fetch(`/api/customer/shops-feed?${buildApiParams(pageValue).toString()}`, { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body?.error ?? "Could not load laundromats.");
      return body as { items: FeedItem[]; total: number; hasMore: boolean };
    },
    [buildApiParams],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    load(1)
      .then((result) => {
        if (!active) return;
        setItems(result.items);
        setTotal(result.total);
        setHasMore(result.hasMore);
        setPage(1);
      })
      .catch((caught: Error) => active && setError(caught.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [load]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const result = await load(page + 1);
      setItems((current) => [...current, ...result.items.filter((item) => !current.some((existing) => existing.id === item.id))]);
      setHasMore(result.hasMore);
      setPage((current) => current + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load more.");
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, load, loadingMore, page]);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || view !== "list") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) loadMore();
    }, { rootMargin: "300px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadMore, view]);

  const toggleFilter = (key: string) => setParams({ [key]: searchParams.get(key) === "1" ? null : "1" });
  const toggleService = (key: string) => {
    const next = services.includes(key) ? services.filter((value) => value !== key) : [...services, key];
    setParams({ services: next.length > 0 ? next.join(",") : null });
  };
  const activeFilterCount = activeToggles.length + services.length;

  const mapShops = items
    .filter((item) => typeof item.lat === "number" && typeof item.lng === "number")
    .map((item) => ({ id: item.id, shop_name: item.shop_name, lat: item.lat as number, lng: item.lng as number }));

  return (
    <div className="space-y-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setParams({ q: searchText.trim() || null });
        }}
        className="flex items-center gap-2 rounded-2xl border border-ink-200 bg-white px-3 shadow-soft"
        role="search"
      >
        <FlaticonIcon name="search" className="text-primary-500" />
        <input
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search by shop name or area"
          className="h-12 flex-1 bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400"
          aria-label="Search laundromats"
        />
        {searchText ? (
          <button
            type="button"
            onClick={() => {
              setSearchText("");
              setParams({ q: null });
            }}
            className="tw-focus inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink-100 text-ink-500"
            aria-label="Clear search"
          >
            <FlaticonIcon name="cross-small" />
          </button>
        ) : null}
      </form>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Filters">
        {TOGGLE_FILTERS.filter((filter) => filter.key !== "near" || hasLocation).map((filter) => (
          <Chip key={filter.key} active={activeToggles.includes(filter.key)} onClick={() => toggleFilter(filter.key)} icon={filter.icon}>
            {filter.label}
          </Chip>
        ))}
        {SERVICE_FILTERS.map((filter) => (
          <Chip key={filter.key} active={services.includes(filter.key)} onClick={() => toggleService(filter.key)}>
            {filter.label}
          </Chip>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink-500" aria-live="polite">
          {loading ? "Searching…" : `${total} laundromat${total === 1 ? "" : "s"}`}
          {activeFilterCount > 0 ? (
            <button
              type="button"
              className="ml-2 font-bold text-primary-600"
              onClick={() => setParams({ openNow: null, topRated: null, promo: null, express: null, near: null, services: null })}
            >
              Clear filters
            </button>
          ) : null}
        </p>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="explore-sort">
            Sort by
          </label>
          <select
            id="explore-sort"
            value={sort}
            onChange={(event) => setParams({ sort: event.target.value })}
            className="h-9 rounded-xl border border-ink-200 bg-white px-2 text-xs font-semibold text-ink-700"
          >
            {SORTS.filter((option) => option.value !== "nearest" || hasLocation).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="flex rounded-xl border border-ink-200 bg-white p-0.5" role="group" aria-label="View">
            {(["list", "map"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view === mode}
                onClick={() => setParams({ view: mode === "map" ? "map" : null })}
                className={cn(
                  "tw-focus inline-flex h-8 w-9 items-center justify-center rounded-lg text-sm",
                  view === mode ? "bg-primary-500 text-white" : "text-ink-500",
                )}
                aria-label={mode === "map" ? "Map view" : "List view"}
              >
                <FlaticonIcon name={mode === "map" ? "map-marker" : "list"} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl bg-danger-50 p-4 text-sm text-danger-700" role="alert">
          {error}{" "}
          <button type="button" className="font-bold underline" onClick={() => router.refresh()}>
            Retry
          </button>
        </div>
      ) : null}

      {view === "map" ? (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-white p-1 shadow-soft">
          {mapShops.length > 0 ? (
            <ServiceAreaMap
              shops={mapShops}
              userLocation={hasLocation ? { lat: userLat as number, lng: userLng as number } : undefined}
              heightClassName="h-[60vh]"
            />
          ) : (
            <p className="p-6 text-center text-sm text-ink-500">{loading ? "Loading map…" : "No shops with a map location match these filters."}</p>
          )}
          <p className="px-3 py-2 text-[11px] text-ink-500">Tap a logo on the map to open that shop.</p>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-28 w-full rounded-[var(--radius-card)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="search"
          title="No laundromats match"
          body={activeFilterCount > 0 || q ? "Try removing a filter or searching a nearby area." : "No verified shops yet. Check back soon."}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((shop) => (
            <li key={shop.id}>
              <ShopRow shop={shop} isFavorite={favoriteSet.has(shop.id)} onOpen={() => addRecentView({ id: shop.id, name: shop.shop_name })} />
            </li>
          ))}
        </ul>
      )}

      {view === "list" && hasMore ? (
        <div ref={sentinelRef} className="flex justify-center py-2">
          <Button variant="secondary" size="sm" loading={loadingMore} onClick={loadMore}>
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function Chip({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "tw-focus inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition",
        active ? "border-primary-500 bg-primary-500 text-white" : "border-ink-200 bg-white text-ink-700 hover:border-primary-300",
      )}
    >
      {icon ? <FlaticonIcon name={icon} className="text-[11px]" /> : null}
      {children}
    </button>
  );
}

function ShopRow({ shop, isFavorite, onOpen }: { shop: FeedItem; isFavorite: boolean; onOpen: () => void }) {
  const statusTone = shop.status === "open" ? "success" : shop.status === "closing_soon" ? "warning" : "neutral";
  return (
    <article className="relative flex gap-3 rounded-[var(--radius-card)] border border-ink-200 bg-white p-3 shadow-soft">
      <Link href={`/customer/shops/${shop.id}`} onClick={onOpen} className="tw-focus absolute inset-0 rounded-[var(--radius-card)]" aria-label={`Open ${shop.shop_name}`} />
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-primary-50">
        <Image
          src={shop.cover_image_url?.trim() || "/tapwash-logo.png"}
          alt=""
          fill
          sizes="96px"
          className={shop.cover_image_url ? "object-cover" : "object-contain p-4"}
        />
        {shop.promo_badge ? (
          <span className="absolute left-1 top-1">
            <Badge tone="dark">{shop.promo_badge}</Badge>
          </span>
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display truncate text-base font-bold text-ink-900">{shop.shop_name}</h3>
          <div className="relative z-10 -mr-1 -mt-1">
            <FavoriteToggleButton shopId={shop.id} initialIsFavorite={isFavorite} variant="icon" />
          </div>
        </div>
        <p className="truncate text-xs text-ink-500">
          {shop.location}
          {shop.distance_km !== null ? ` · ${shop.distance_km} km` : ""}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge tone={statusTone}>{shop.status_label}</Badge>
          {shop.total_reviews ? (
            <Badge tone="warning">★ {(shop.rating_avg ?? 0).toFixed(1)} ({shop.total_reviews})</Badge>
          ) : (
            <Badge tone="brand">New</Badge>
          )}
          {shop.eta_min && shop.eta_max ? <Badge>{shop.eta_min}–{shop.eta_max} min</Badge> : null}
        </div>
        <p className="mt-2 text-xs text-ink-500">
          From <span className="font-display text-sm font-bold text-primary-600">₱{shop.starting_price.toFixed(0)}</span>
        </p>
      </div>
    </article>
  );
}
