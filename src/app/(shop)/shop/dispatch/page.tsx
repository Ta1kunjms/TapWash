import { DispatchBoard } from "@/components/partner/dispatch-board";
import { NoShopYet } from "@/components/partner/no-shop";
import { PartnerOrdersLive } from "@/components/partner/partner-order-card";
import { PageHeader } from "@/components/ui/kit";
import { getActivePartnerShop, listDispatchRiders, listPartnerDispatchOrders } from "@/services/partner";

export default async function PartnerDispatchPage() {
  const { shop } = await getActivePartnerShop();
  if (!shop) return <NoShopYet />;

  const [orders, riders] = await Promise.all([listPartnerDispatchOrders(shop.id), listDispatchRiders()]);

  return (
    <div className="space-y-4">
      <PartnerOrdersLive shopId={shop.id} />
      <PageHeader title="Dispatch" subtitle="Assign riders to ready orders and track delivery." />
      <DispatchBoard orders={orders as never} riders={riders} />
    </div>
  );
}
