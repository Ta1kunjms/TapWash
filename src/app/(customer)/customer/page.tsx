import { FeaturedLaundromatCarousel } from "@/components/customer/featured-laundromats-carousel";
import { HomeGreetingMascotRotator } from "@/components/customer/home-greeting-mascot-rotator";
import { HomeLaundromatFeed } from "@/components/customer/home-laundromat-feed";
import { HomeOfferCard } from "@/components/customer/home-offer-card";
import { MobileTopBar } from "@/components/customer/mobile-chrome";
import { ServiceAreaMap } from "@/components/customer/service-area-map";
import { buttonStyles } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { Notice, OrderStatusPill } from "@/components/ui/kit";
import { haversineDistanceKm } from "@/lib/delivery-quote";
import { getHomeGreeting } from "@/lib/home-greetings";
import { formatOrderCode } from "@/lib/order-status";
import { getSelectedCustomerAddress } from "@/services/addresses";
import { getCustomerProfile, getInitials } from "@/services/customer";
import { getCustomerOrderInsights, getWashMilestone } from "@/services/customer-insights";
import { listFavoriteShopIds } from "@/services/favorites";
import { getActiveHomeOffers } from "@/services/home-offers";
import { getUnreadNotificationCount } from "@/services/notifications";
import { getShopRecentReviewerAvatars, getVerifiedShopsWithServices } from "@/services/shops";
import Link from "next/link";

export default async function CustomerHomePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; favorites?: string }>;
}) {
  const { q, favorites } = await searchParams;
  const favoritesOnly = favorites === "1";
  const [profile, selectedAddress, favoriteShopIds, notificationCount, homeOffers, insights] = await Promise.all([
    getCustomerProfile(),
    getSelectedCustomerAddress(),
    listFavoriteShopIds(),
    getUnreadNotificationCount(),
    getActiveHomeOffers(4),
    getCustomerOrderInsights(),
  ]);

  const firstName = profile?.first_name?.trim() || "there";
  const profileInitials = getInitials(profile?.first_name ?? null, profile?.surname ?? null) || "TW";
  const locationLabel = selectedAddress?.address_line?.trim() || profile?.address?.trim() || "Set location";
  const userLat = selectedAddress?.lat ?? profile?.preferred_lat;
  const userLng = selectedAddress?.lng ?? profile?.preferred_lng;
  const hasUserLocation = typeof userLat === "number" && typeof userLng === "number";
  const favoriteSet = new Set(favoriteShopIds);

  const shops = await getVerifiedShopsWithServices(q, { limit: 60 });
  const nearest = shops
    .map((shop) => ({
      ...shop,
      distance_km:
        hasUserLocation && typeof shop.lat === "number" && typeof shop.lng === "number"
          ? Number(haversineDistanceKm({ lat: userLat, lng: userLng }, { lat: shop.lat, lng: shop.lng }).toFixed(1))
          : null,
    }))
    .filter((shop) => (favoritesOnly ? favoriteSet.has(shop.id) : true))
    .sort((a, b) => {
      if (a.distance_km === null && b.distance_km === null) return (b.rating_avg ?? 0) - (a.rating_avg ?? 0);
      if (a.distance_km === null) return 1;
      if (b.distance_km === null) return -1;
      return a.distance_km - b.distance_km;
    })
    .slice(0, 5);

  const featured = await Promise.all(
    nearest.map(async (shop) => ({
      ...shop,
      cover_image_url: shop.cover_image_url ?? undefined,
      recentReviewerAvatars: await getShopRecentReviewerAvatars(shop.id, 3),
    })),
  );

  const greetingMessage = getHomeGreeting(firstName);
  const hasPhoneOnProfile = Boolean(profile?.phone?.trim());
  const milestone = getWashMilestone(insights.completedCount);
  const mapShops = featured
    .filter((shop) => typeof shop.lat === "number" && typeof shop.lng === "number")
    .map((shop) => ({ id: shop.id, shop_name: shop.shop_name, lat: shop.lat as number, lng: shop.lng as number }));

  return (
    <main className="space-y-6">
      <MobileTopBar
        searchPlaceholder="Find laundromats..."
        searchValue={q}
        searchAction="/customer/shops"
        locationLabel={locationLabel}
        profileInitials={profileInitials}
        profileAvatarKey={profile?.avatar_key}
        notificationCount={notificationCount}
      />

      <section className="flex items-center gap-1">
        <HomeGreetingMascotRotator />
        <div className="min-w-0 space-y-1">
          <h1 className="font-display text-2xl font-bold leading-tight text-primary-600">Hello, {firstName}!</h1>
          <p className="text-sm text-ink-500">{greetingMessage}</p>
        </div>
      </section>

      {insights.activeOrders.length > 0 ? (
        <section className="space-y-2" aria-label="Active orders">
          {insights.activeOrders.map((order) => (
            <Link
              key={order.id}
              href={`/customer/requests/${order.id}`}
              className="tw-focus flex items-center gap-3 rounded-[var(--radius-card)] bg-primary-600 p-4 text-white shadow-lift transition hover:bg-primary-700"
            >
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <FlaticonIcon name="truck-side" className="text-xl" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-white/75">{formatOrderCode(order.id)} · {order.shopName}</span>
                <span className="mt-1 block">
                  <OrderStatusPill status={order.status} audience="customer" />
                </span>
              </span>
              <span className="text-sm font-bold">Track</span>
              <FlaticonIcon name="angle-small-right" className="rtl-flip text-lg" />
            </Link>
          ))}
        </section>
      ) : null}

      {!hasPhoneOnProfile ? (
        <Notice
          tone="warning"
          title="Add your contact number before checkout"
          action={
            <Link href="/customer/settings/profile" className={buttonStyles({ size: "sm", variant: "primary" })}>
              Add number
            </Link>
          }
        >
          You can browse shops now. The rider needs a phone number to reach you at pickup.
        </Notice>
      ) : null}

      <section className="grid grid-cols-4 gap-2" aria-label="Quick actions">
        <QuickAction href="/customer/shops" icon="search" label="Book a wash" primary />
        <QuickAction
          href={insights.reorder?.href ?? "/customer/shops"}
          icon="refresh"
          label={insights.reorder ? "Reorder" : "Explore"}
        />
        <QuickAction href="/customer/favorites" icon="heart" label="Saved" />
        <QuickAction href="/customer/requests" icon="receipt" label="Orders" />
      </section>

      {insights.pendingReviewOrderId ? (
        <Notice
          tone="brand"
          title="How was your last wash?"
          action={
            <Link href={`/customer/requests/${insights.pendingReviewOrderId}#review`} className={buttonStyles({ size: "sm" })}>
              Rate it
            </Link>
          }
        >
          Your rating helps neighbors pick a good laundromat.
        </Notice>
      ) : null}

      {insights.completedCount > 0 ? (
        <section className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-ink-500">Your laundry journey</p>
              <p className="font-display text-lg font-bold text-ink-900">
                {insights.completedCount} wash{insights.completedCount === 1 ? "" : "es"} done
                {milestone.reached ? <span className="text-primary-600"> · {milestone.reached.label}</span> : null}
              </p>
            </div>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-warning-50 text-warning-500">
              <FlaticonIcon name="trophy" className="text-xl" />
            </span>
          </div>
          {milestone.next ? (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                <div
                  className="h-full rounded-full bg-primary-500"
                  style={{ width: `${Math.min(100, (insights.completedCount / milestone.next.count) * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-ink-500">
                {milestone.next.count - insights.completedCount} more to reach <strong>{milestone.next.label}</strong>
              </p>
            </div>
          ) : null}
        </section>
      ) : null}

      {homeOffers.length > 0 ? (
        <section className="space-y-3">
          <SectionTitle title="Special offers" />
          <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1 scrollbar-hidden">
            {homeOffers.map((offer) => (
              <HomeOfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <SectionTitle title={hasUserLocation ? "Nearest to you" : "Featured laundromats"} href="/customer/shops" />
        <FeaturedLaundromatCarousel featured={featured} favoriteSet={favoriteSet} />
      </section>

      <section className="space-y-3">
        <SectionTitle title="Service map" href="/customer/shops?view=map" linkLabel="Open map" />
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-ink-200 bg-white shadow-soft">
          {mapShops.length > 0 ? (
            <ServiceAreaMap shops={mapShops} userLocation={hasUserLocation ? { lat: userLat, lng: userLng } : undefined} />
          ) : (
            <div className="flex h-40 items-end justify-between bg-[linear-gradient(135deg,rgba(30,136,229,0.14)_0%,rgba(30,136,229,0.06)_55%,rgba(255,255,255,0.95)_100%)] p-4">
              <div>
                <p className="text-sm font-semibold text-ink-800">Nearby coverage area</p>
                <p className="text-xs text-ink-500">No mappable laundromats available yet.</p>
              </div>
              <Link href="/customer/shops" className={buttonStyles({ size: "sm" })}>
                Explore shops
              </Link>
            </div>
          )}
        </div>
      </section>

      <HomeLaundromatFeed
        initialQuery={q}
        userLat={hasUserLocation ? userLat : null}
        userLng={hasUserLocation ? userLng : null}
        favoriteShopIds={favoriteShopIds}
      />
    </main>
  );
}

function SectionTitle({ title, href, linkLabel = "See all" }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-display text-lg font-bold text-ink-900">{title}</h2>
      {href ? (
        <Link href={href} className="tw-focus rounded text-xs font-bold text-primary-600">
          {linkLabel}
        </Link>
      ) : null}
    </div>
  );
}

function QuickAction({ href, icon, label, primary }: { href: string; icon: string; label: string; primary?: boolean }) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "tw-focus flex flex-col items-center gap-1.5 rounded-2xl bg-primary-500 px-1 py-3 text-white shadow-lift"
          : "tw-focus flex flex-col items-center gap-1.5 rounded-2xl border border-ink-200 bg-white px-1 py-3 text-primary-600 shadow-soft"
      }
    >
      <FlaticonIcon name={icon} className="text-lg" />
      <span className={primary ? "text-[11px] font-bold" : "text-[11px] font-bold text-ink-700"}>{label}</span>
    </Link>
  );
}
