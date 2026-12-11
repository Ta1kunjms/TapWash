import { FavoriteToggleButton } from "@/components/customer/favorite-toggle-button";
import { ShopShareButton } from "@/components/customer/shop-share-button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { getCustomerAvatarByKey } from "@/lib/avatar-catalog";
import { getCustomerDictionary } from "@/lib/i18n";
import { type PricingOptionGroup, type PricingService } from "@/lib/pricing";
import { ShopMenu, type BasketEntry } from "@/components/customer/shop-menu";
import { cn } from "@/lib/utils";
import { roleToPath } from "@/lib/roles";
import { getCurrentUserRole } from "@/services/auth";
import { getCustomerProfile } from "@/services/customer";
import { listFavoriteShopIds } from "@/services/favorites";
import { getShopReviews, getVerifiedShopByIdWithServices } from "@/services/shops";
import { Badge } from "@/components/ui/badge";
import { StarRating } from "@/components/ui/kit";
import { formatShopHours, getShopOpenStatus } from "@/lib/shop-hours";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

type ShopService = Omit<PricingService, "description"> & {
  description: string | null;
  load_capacity_kg: number | null;
  service_option_groups?: PricingOptionGroup[];
};

function parseBasket(value?: string): BasketEntry[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry): entry is { serviceId: string; loads: number; selectedOptionIds?: unknown } =>
        Boolean(entry) && typeof entry === "object" && typeof entry.serviceId === "string" && typeof entry.loads === "number",
      )
      .map((entry) => ({
        serviceId: entry.serviceId,
        loads: Math.max(0, Math.min(20, Math.round(entry.loads))),
        selectedOptionIds: Array.isArray(entry.selectedOptionIds)
          ? entry.selectedOptionIds.filter((id): id is string => typeof id === "string")
          : [],
      }))
      .filter((entry) => entry.loads > 0);
  } catch {
    return [];
  }
}

export default async function CustomerShopDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ shopId: string }>;
  searchParams: Promise<{ bucket?: string }>;
}) {
  const role = await getCurrentUserRole();
  if (!role) redirect("/login");
  if (role !== "customer") redirect(roleToPath(role));

  const { shopId } = await params;
  const { bucket } = await searchParams;
  const initialBasket = parseBasket(bucket);
  const [shop, favoriteShopIds, profile, reviews] = await Promise.all([
    getVerifiedShopByIdWithServices(shopId),
    listFavoriteShopIds(),
    getCustomerProfile(),
    getShopReviews(shopId, 8),
  ]);
  const dictionary = getCustomerDictionary(profile?.preferred_language ?? "en");

  if (!shop) {
    notFound();
  }

  const isFavorite = favoriteShopIds.includes(shop.id);
  const heroImage = shop.cover_image_url?.trim() || "/tapwash-logo.png";
  const openStatus = getShopOpenStatus(shop);
  const isPaused = openStatus.status === "paused";
  const shopLoadCapacityKg = typeof shop.load_capacity_kg === "number" ? shop.load_capacity_kg : null;

  const services: ShopService[] = Array.isArray(shop.services)
    ? shop.services
        .filter(
          (service) =>
            typeof service?.id === "string" &&
            typeof service?.name === "string" &&
            typeof service?.unit_price === "number",
        )
        .map((service) => {
          const optionGroups = (service as { service_option_groups?: unknown }).service_option_groups;

          return {
            ...service,
            description: service.description ?? null,
            load_capacity_kg:
              typeof service.load_capacity_kg === "number" ? service.load_capacity_kg : null,
            service_option_groups: Array.isArray(optionGroups) ? optionGroups : [],
          };
        })
        .sort((a, b) => a.unit_price - b.unit_price)
    : [];

  const hasCover = Boolean(shop.cover_image_url?.trim());
  const capacityKg = shopLoadCapacityKg ?? 8;

  return (
    <main className="min-h-screen bg-background-app pb-32">
      <div className="relative -mx-4 -mt-3">
        <div className="relative h-56 overflow-hidden bg-[linear-gradient(135deg,var(--color-primary-400),var(--color-primary-700))]">
          {hasCover ? (
            <Image src={heroImage} alt="" fill priority sizes="(max-width: 448px) 100vw, 448px" className="object-cover" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Image src="/tapwash-logo.png" alt="" width={112} height={112} className="h-28 w-28 rounded-full opacity-90 shadow-lift" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-ink-900/50 via-transparent to-ink-900/30" />
        </div>

        <div className="absolute inset-x-4 top-4 flex items-center justify-between">
          <Link
            href="/customer/shops"
            className="tw-focus inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-primary-600 shadow-sm backdrop-blur-sm"
            aria-label={dictionary.shop.goBack}
          >
            <FlaticonIcon name="angle-small-left" className="rtl-flip text-xl" />
          </Link>
          <div className="flex items-center gap-2">
            <FavoriteToggleButton shopId={shop.id} initialIsFavorite={isFavorite} variant="icon" />
            <ShopShareButton
              shopName={shop.shop_name}
              label={dictionary.shop.share}
              copiedMessage={dictionary.shop.shareCopied}
              failedMessage={dictionary.shop.shareFailed}
            />
          </div>
        </div>
      </div>

      <div className="relative z-10 -mt-6 rounded-t-[1.75rem] bg-background-app pt-5">
        <header className="mb-4">
          <h1 className="font-display text-[1.75rem] font-bold leading-tight text-ink-900">{shop.shop_name}</h1>
          <p className="mt-1 flex items-center gap-1 text-sm text-ink-500">
            <FlaticonIcon name="marker" className="text-xs" />
            <span className="truncate">{shop.location}</span>
          </p>

          <div className="mt-3 grid grid-cols-3 divide-x divide-ink-200 rounded-2xl border border-ink-200 bg-white py-2.5 text-center shadow-soft">
            <div className="px-2">
              <p className="flex items-center justify-center gap-1 text-sm font-bold text-ink-900">
                <span className="text-warning-500" aria-hidden>★</span>
                {(shop.total_reviews ?? 0) > 0 ? (shop.rating_avg ?? 0).toFixed(1) : "New"}
              </p>
              <p className="text-[11px] text-ink-500">{shop.total_reviews ?? 0} reviews</p>
            </div>
            <div className="px-2">
              <p className={cn("text-sm font-bold", openStatus.status === "open" ? "text-success-700" : openStatus.status === "closing_soon" ? "text-warning-700" : "text-ink-700")}>
                {openStatus.label}
              </p>
              <p className="text-[11px] text-ink-500">{formatShopHours(shop.opening_time, shop.closing_time)}</p>
            </div>
            <div className="px-2">
              <p className="text-sm font-bold text-ink-900">from ₱{shop.starting_price.toFixed(0)}</p>
              <p className="text-[11px] text-ink-500">
                {shop.eta_min && shop.eta_max ? `${shop.eta_min}–${shop.eta_max} min` : `${capacityKg.toFixed(0)} kg / load`}
              </p>
            </div>
          </div>
        </header>

        {isPaused ? (
          <div className="mb-4">
            <Badge tone="neutral">Not taking orders right now</Badge>
          </div>
        ) : null}

        <ShopMenu
          shopId={shop.id}
          shopName={shop.shop_name}
          shopCapacityKg={capacityKg}
          services={services}
          initialBasket={initialBasket}
          isPaused={isPaused}
        />

        <section className="mt-6 rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
          <h2 className="font-display mb-1.5 text-lg font-bold text-ink-900">{dictionary.shop.about}</h2>
          <p className="text-sm leading-relaxed text-ink-600">{shop.description || dictionary.shop.aboutFallback}</p>
          {shop.contact_phone ? (
            <a href={`tel:${shop.contact_phone}`} className="tw-focus mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-700">
              <FlaticonIcon name="phone-call" /> Call {shop.contact_phone}
            </a>
          ) : null}
        </section>

        <section className="mt-4 rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink-900">{dictionary.shop.recentReviews}</h2>
            {reviews.length > 0 ? <StarRating value={Number(shop.rating_avg ?? 0)} size="md" /> : null}
          </div>
          {reviews.length > 0 ? (
            <ul className="divide-y divide-ink-100">
              {reviews.map((review) => {
                const avatar = getCustomerAvatarByKey(review.avatar_key);
                return (
                  <li key={review.id} className="flex gap-3 py-3">
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-primary-50">
                      <Image src={avatar.src} alt="" fill sizes="36px" className="object-cover" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-ink-900">{review.reviewer_name}</p>
                        <StarRating value={review.rating} showValue={false} />
                      </div>
                      {review.comment ? <p className="mt-1 text-sm leading-relaxed text-ink-700">{review.comment}</p> : null}
                      <p className="mt-1 text-[11px] text-ink-400">
                        {new Date(review.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-ink-500">{dictionary.shop.recentReviewsEmpty}</p>
          )}
        </section>

        <section className="mt-4">
          <h2 className="font-display mb-2 text-lg font-bold text-ink-900">{dictionary.shop.faq}</h2>
          <div className="space-y-2">
            <FaqItem question={dictionary.shop.faqTurnaroundQ} answer={dictionary.shop.faqTurnaroundA} />
            <FaqItem question={dictionary.shop.faqDelicatesQ} answer={dictionary.shop.faqDelicatesA} />
            <FaqItem question={dictionary.shop.faqPaymentQ} answer={dictionary.shop.faqPaymentA} />
          </div>
        </section>
      </div>
    </main>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group rounded-2xl border border-border-muted bg-surface-card px-4 py-3 shadow-soft">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 marker:hidden">
        <p className="text-sm font-semibold text-text-primary">{question}</p>
        <FlaticonIcon
          name="angle-small-down"
          className="text-base text-text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary">{answer}</p>
    </details>
  );
}
