import { ShopCard } from "@/components/customer/shop-card";
import { getShopOpenStatus } from "@/lib/shop-hours";
import { MobileTopBar } from "@/components/customer/mobile-chrome";
import { getSelectedCustomerAddress } from "@/services/addresses";
import { getFavoriteShops } from "@/services/favorites";
import { getCustomerProfile, getInitials } from "@/services/customer";
import { getUnreadNotificationCount } from "@/services/notifications";
import { EmptyState } from "@/components/ui/kit";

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
          {favorites.map((shop) => {
            const open = getShopOpenStatus(shop);
            return (
              <li key={shop.id}>
                <ShopCard shop={{ ...shop, status: open.status, status_label: open.label }} isFavorite />
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
