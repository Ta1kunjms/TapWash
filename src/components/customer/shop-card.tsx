import { FavoriteToggleButton } from "@/components/customer/favorite-toggle-button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";

export type ShopCardData = {
  id: string;
  shop_name: string;
  location: string;
  cover_image_url: string | null;
  starting_price: number;
  rating_avg: number | null;
  total_reviews: number | null;
  promo_badge?: string | null;
  eta_min?: number | null;
  eta_max?: number | null;
  distance_km?: number | null;
  status?: "open" | "paused" | "closing_soon" | "closed";
  status_label?: string;
};

const STATUS_CLASS: Record<NonNullable<ShopCardData["status"]>, string> = {
  open: "text-success-700",
  closing_soon: "text-warning-700",
  closed: "text-ink-500",
  paused: "text-ink-500",
};

/** The one shop card used on Home, Explore and Saved. */
export function ShopCard({
  shop,
  isFavorite,
  onOpen,
}: {
  shop: ShopCardData;
  isFavorite: boolean;
  onOpen?: () => void;
}) {
  const hasCover = Boolean(shop.cover_image_url?.trim());
  const reviews = shop.total_reviews ?? 0;
  const meta = [
    shop.distance_km !== null && shop.distance_km !== undefined ? `${shop.distance_km} km` : null,
    shop.eta_min && shop.eta_max ? `${shop.eta_min}–${shop.eta_max} min` : null,
  ].filter(Boolean);
  const dimmed = shop.status === "paused" || shop.status === "closed";

  return (
    <article
      className={cn(
        "relative flex gap-3 rounded-[var(--radius-card)] border border-ink-200 bg-white p-3 shadow-soft transition hover:border-primary-200 hover:shadow-lift",
        dimmed && "opacity-80",
      )}
    >
      <Link
        href={`/customer/shops/${shop.id}`}
        onClick={onOpen}
        className="tw-focus absolute inset-0 rounded-[var(--radius-card)]"
        aria-label={`Open ${shop.shop_name}`}
      />
      <div className="relative h-[5.5rem] w-[5.5rem] shrink-0 overflow-hidden rounded-2xl bg-[linear-gradient(135deg,var(--color-primary-100),var(--color-primary-300))]">
        {hasCover ? (
          <Image src={shop.cover_image_url!.trim()} alt="" fill sizes="88px" className="object-cover" />
        ) : (
          <Image src="/tapwash-logo.png" alt="" fill sizes="88px" className="object-contain p-3" />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <h3 className="font-display line-clamp-2 flex-1 text-[0.98rem] font-bold leading-snug text-ink-900">{shop.shop_name}</h3>
          <div className="relative z-10 -mr-1 -mt-1 shrink-0">
            <FavoriteToggleButton shopId={shop.id} initialIsFavorite={isFavorite} variant="icon" />
          </div>
        </div>

        <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-600">
          {reviews > 0 ? (
            <>
              <span className="text-warning-500" aria-hidden>★</span>
              <span className="font-semibold text-ink-900">{(shop.rating_avg ?? 0).toFixed(1)}</span>
              <span className="text-ink-400">({reviews})</span>
            </>
          ) : (
            <span className="font-semibold text-primary-700">New on TapWash</span>
          )}
          {meta.length > 0 ? <span className="truncate text-ink-500">· {meta.join(" · ")}</span> : null}
        </p>

        {shop.status_label ? (
          <p className={cn("mt-0.5 text-xs font-semibold", shop.status ? STATUS_CLASS[shop.status] : "text-ink-500")}>{shop.status_label}</p>
        ) : null}

        <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
          {shop.promo_badge ? (
            <span className="inline-flex min-w-0 items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-bold text-primary-700">
              <FlaticonIcon name="badge-percent" className="shrink-0 text-[10px]" />
              <span className="truncate">{shop.promo_badge}</span>
            </span>
          ) : (
            <span className="truncate text-[11px] text-ink-400">{shop.location}</span>
          )}
          <p className="shrink-0 text-xs text-ink-500">
            from <span className="font-display text-base font-bold text-ink-900">₱{Number(shop.starting_price).toFixed(0)}</span>
          </p>
        </div>
      </div>
    </article>
  );
}

export function ShopCardSkeleton() {
  return (
    <div className="flex gap-3 rounded-[var(--radius-card)] border border-ink-200 bg-white p-3 shadow-soft" aria-hidden>
      <div className="h-[5.5rem] w-[5.5rem] shrink-0 animate-pulse rounded-2xl bg-ink-100" />
      <div className="flex-1 space-y-2 py-1">
        <div className="h-4 w-2/3 animate-pulse rounded bg-ink-100" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-ink-100" />
        <div className="h-3 w-1/3 animate-pulse rounded bg-ink-100" />
      </div>
    </div>
  );
}
