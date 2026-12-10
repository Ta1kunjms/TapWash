import { AcceptingOrdersToggle } from "@/components/partner/accepting-toggle";
import { NoShopYet } from "@/components/partner/no-shop";
import { PartnerOrderCard, PartnerOrdersLive } from "@/components/partner/partner-order-card";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, Notice, PageHeader, StarRating, StatTile } from "@/components/ui/kit";
import { formatPeso } from "@/lib/order-status";
import { formatShopHours, getShopOpenStatus } from "@/lib/shop-hours";
import { getActivePartnerShop, getPartnerStats, listPartnerOrders } from "@/services/partner";
import Link from "next/link";

export default async function PartnerTodayPage() {
  const { shop, profile } = await getActivePartnerShop();
  const greetingName = profile?.first_name || profile?.full_name?.split(" ")[0] || "partner";

  if (!shop) {
    return (
      <div className="space-y-4">
        <PageHeader title={`Welcome, ${greetingName}`} subtitle="Let's get your laundry shop on TapWash." />
        <NoShopYet />
      </div>
    );
  }

  const [stats, needsAction] = await Promise.all([
    getPartnerStats(shop.id),
    listPartnerOrders(shop.id, { statuses: ["pending", "accepted", "ready"], limit: 12 }),
  ]);
  const openStatus = getShopOpenStatus(shop);
  const maxRevenue = Math.max(1, ...stats.byDay.map((day) => day.revenue));

  return (
    <div className="space-y-5">
      <PartnerOrdersLive shopId={shop.id} />
      <PageHeader
        title={shop.shop_name}
        subtitle={`Hi ${greetingName} · ${formatShopHours(shop.opening_time, shop.closing_time)}`}
        action={<Badge tone={openStatus.status === "open" ? "success" : "neutral"}>{openStatus.label}</Badge>}
      />

      {!shop.is_verified ? (
        <Notice tone="warning" title="Waiting for verification">
          An admin is reviewing your shop. Finish your services and details so you&apos;re ready when it goes live.
        </Notice>
      ) : null}

      <AcceptingOrdersToggle shopId={shop.id} initial={shop.is_accepting_orders} />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="New today" value={stats.newToday} icon="bell" />
        <StatTile label="Open orders" value={stats.openOrders} icon="list-check" tone="warning" />
        <StatTile label="Earned today" value={formatPeso(stats.revenueToday)} icon="coins" tone="success" hint="Completed orders" />
        <StatTile label="This week" value={formatPeso(stats.revenueWeek)} icon="chart-histogram" tone="success" hint={`${stats.completedWeek} completed · ${stats.cancelledWeek} cancelled`} />
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink-900">Needs your action</h2>
            <Link href="/shop/orders" className="text-xs font-bold text-primary-600">
              All orders
            </Link>
          </div>
          {needsAction.length === 0 ? (
            <EmptyState icon="check" title="All caught up" body="New bookings will show up here with a chime." />
          ) : (
            needsAction.map((order) => <PartnerOrderCard key={order.id} order={order} compact />)
          )}
        </section>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Last 7 days" subtitle="Earnings from completed orders" />
            <div className="flex h-36 items-end gap-2" role="img" aria-label="Earnings per day for the last 7 days">
              {stats.byDay.map((day) => (
                <div key={day.label} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t-lg bg-primary-400"
                      style={{ height: `${Math.max(4, (day.revenue / maxRevenue) * 100)}%` }}
                      title={`${day.label}: ${formatPeso(day.revenue)} · ${day.orders} orders`}
                    />
                  </div>
                  <span className="text-[10px] font-semibold text-ink-500">{day.label}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader title="Your rating" />
            {shop.total_reviews ? (
              <div className="flex items-center gap-2">
                <StarRating value={Number(shop.rating_avg ?? 0)} size="md" />
                <span className="text-xs text-ink-500">from {shop.total_reviews} reviews</span>
              </div>
            ) : (
              <p className="text-sm text-ink-500">No reviews yet. Customers can rate you after each completed order.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
