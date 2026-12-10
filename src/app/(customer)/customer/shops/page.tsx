import { ShopExplorer } from "@/components/customer/shop-explorer";
import { PageHeader } from "@/components/ui/kit";
import { getSelectedCustomerAddress } from "@/services/addresses";
import { getCustomerProfile } from "@/services/customer";
import { listFavoriteShopIds } from "@/services/favorites";
import { Suspense } from "react";

export default async function ExploreShopsPage() {
  const [profile, selectedAddress, favoriteShopIds] = await Promise.all([
    getCustomerProfile(),
    getSelectedCustomerAddress(),
    listFavoriteShopIds(),
  ]);
  const userLat = selectedAddress?.lat ?? profile?.preferred_lat ?? null;
  const userLng = selectedAddress?.lng ?? profile?.preferred_lng ?? null;

  return (
    <main className="space-y-4">
      <PageHeader
        title="Explore laundromats"
        subtitle={selectedAddress?.address_line ? `Near ${selectedAddress.address_line}` : "Set your location to sort by distance"}
        backHref="/customer"
      />
      <Suspense>
        <ShopExplorer
          userLat={typeof userLat === "number" ? userLat : null}
          userLng={typeof userLng === "number" ? userLng : null}
          favoriteShopIds={favoriteShopIds}
        />
      </Suspense>
    </main>
  );
}
