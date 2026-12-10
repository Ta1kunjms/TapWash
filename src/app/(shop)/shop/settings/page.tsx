import { ShopProfileForm } from "@/components/partner/shop-profile-form";
import { NotificationToggle } from "@/components/pwa/notification-toggle";
import { SignOutButton } from "@/components/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/kit";
import { getActivePartnerShop } from "@/services/partner";

export default async function PartnerShopSettingsPage() {
  const { shop } = await getActivePartnerShop();

  return (
    <div className="space-y-4">
      <PageHeader
        title={shop ? "My shop" : "Set up your shop"}
        subtitle={shop ? "Keep your details, hours and location up to date." : "Customers can book you once an admin verifies your shop."}
        action={shop ? <Badge tone={shop.is_verified ? "success" : "warning"}>{shop.is_verified ? "Verified" : "Pending verification"}</Badge> : undefined}
      />
      <ShopProfileForm shop={shop} />
      <NotificationToggle description="New orders and approvals on this device" />
      <div className="md:hidden">
        <SignOutButton className="w-full justify-center border border-ink-200 bg-white py-3" />
      </div>
    </div>
  );
}
