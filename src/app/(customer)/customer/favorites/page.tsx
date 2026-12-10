import { FavoriteToggleButton } from "@/components/customer/favorite-toggle-button";
import { MobileTopBar } from "@/components/customer/mobile-chrome";
import { getSelectedCustomerAddress } from "@/services/addresses";
import { getFavoriteShops } from "@/services/favorites";
import { getCustomerProfile, getInitials } from "@/services/customer";
import { getUnreadNotificationCount } from "@/services/notifications";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/kit";
import Link from "next/link";

export default async function CustomerFavoritesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const [profile, selectedAddress] = await Promise.all([
    getCustomerProfile(),
    getSelectedCustomerAddress(),
  ]);
  const notificationCount = await getUnreadNotificationCount();
  const profileInitials = getInitials(profile?.first_name ?? null, profile?.surname ?? null) || "TW";
  const locationLabel = selectedAddress?.address_line?.trim() || profile?.address?.trim() || "Set location";
  const favorites = await getFavoriteShops({
    search: q,
    preferredLat: selectedAddress?.lat ?? profile?.preferred_lat,
    preferredLng: selectedAddress?.lng ?? profile?.preferred_lng,
  });

  return (
    <main className="space-y-4">
      <MobileTopBar
        searchPlaceholder="Find favorites..."
        searchAction="/customer/favorites"
        searchValue={q}
        locationLabel={locationLabel}
        profileInitials={profileInitials}
        profileAvatarKey={profile?.avatar_key}
        notificationCount={notificationCount}
      />

      <h1 className="font-display text-2xl font-bold text-ink-900">Saved laundromats</h1>

      {favorites.length === 0 ? (
        <EmptyState
          icon="heart"
          title={q ? "No saved shops match" : "No saved shops yet"}
          body="Tap the heart on any laundromat to keep it here for quick booking."
          actionHref="/customer/shops"
          actionLabel="Explore laundromats"
        />
      ) : (
        <ul className="space-y-3 pb-2">
          {favorites.map((shop) => (
            <li key={shop.id} className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display truncate text-base font-bold text-ink-900">{shop.shop_name}</h2>
                  <p className="truncate text-xs text-ink-500">
                    {shop.location}
                    {shop.distance_km !== null ? ` · ${shop.distance_km} km` : ""}
                  </p>
                </div>
                <FavoriteToggleButton shopId={shop.id} initialIsFavorite variant="icon" />
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs">
                {shop.total_reviews ? (
                  <span className="font-bold text-warning-700">★ {Number(shop.rating_avg ?? 0).toFixed(1)} ({shop.total_reviews})</span>
                ) : (
                  <span className="font-bold text-primary-600">New</span>
                )}
                <span className="text-ink-400">·</span>
                <span className="text-ink-600">From ₱{Number(shop.starting_price ?? 0).toFixed(0)}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link className={buttonStyles({ variant: "secondary", size: "sm" })} href={`/customer/shops/${shop.id}`}>
                  View shop
                </Link>
                <Link className={buttonStyles({ size: "sm" })} href={`/customer/orders/new?shopId=${shop.id}`}>
                  Book now
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
