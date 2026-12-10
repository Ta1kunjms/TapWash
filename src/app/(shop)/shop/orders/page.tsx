import { NoShopYet } from "@/components/partner/no-shop";
import { PartnerOrderCard, PartnerOrdersLive } from "@/components/partner/partner-order-card";
import { EmptyState, LinkTabs, PageHeader } from "@/components/ui/kit";
import { BOARD_COLUMNS } from "@/lib/order-status";
import { getActivePartnerShop, listPartnerOrders } from "@/services/partner";

export default async function PartnerOrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { shop } = await getActivePartnerShop();
  if (!shop) return <NoShopYet />;

  const orders = await listPartnerOrders(shop.id, { limit: 200 });
  const active = BOARD_COLUMNS.find((column) => column.key === tab) ?? BOARD_COLUMNS[0];
  const visible = orders.filter((order) => active.statuses.includes(order.status as never));

  return (
    <div className="space-y-4">
      <PartnerOrdersLive shopId={shop.id} />
      <PageHeader title="Orders" subtitle="Move each order forward as you work on it. Customers are notified at every step." />
      <LinkTabs
        active={active.key}
        tabs={BOARD_COLUMNS.map((column) => ({
          key: column.key,
          label: column.label,
          href: `/shop/orders?tab=${column.key}`,
          count: orders.filter((order) => column.statuses.includes(order.status as never)).length,
        }))}
      />
      {visible.length === 0 ? (
        <EmptyState icon="list-check" title={`Nothing in “${active.label}”`} body="Orders move here automatically when their status changes." />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {visible.map((order) => (
            <PartnerOrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  );
}
