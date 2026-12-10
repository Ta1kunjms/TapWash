import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, Notice, OrderStatusPill, PageHeader, StatTile } from "@/components/ui/kit";
import { formatDateTimePH, formatOrderCode, formatPeso, getStatusMeta } from "@/lib/order-status";
import { getAdminDashboard } from "@/services/admin";
import Link from "next/link";

export const dynamic = "force-dynamic";

function formatDayLabel(day: string) {
  return new Date(`${day}T00:00:00+08:00`).toLocaleDateString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
  });
}

export default async function AdminOverviewPage() {
  const data = await getAdminDashboard();
  const maxDayOrders = Math.max(1, ...data.dailyOrders.map((day) => day.orders));
  const maxStatus = Math.max(1, ...data.statusCounts.map((item) => item.count));
  const cancelRate = data.last30.orders ? Math.round((data.last30.cancelled / data.last30.orders) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader title="Overview" subtitle="How the marketplace is doing. Money figures count completed orders only." />

      {data.totals.unverifiedShops > 0 || data.totals.openTickets > 0 ? (
        <div className="grid gap-2 md:grid-cols-2">
          {data.totals.unverifiedShops > 0 ? (
            <Notice tone="warning" title={`${data.totals.unverifiedShops} shop${data.totals.unverifiedShops === 1 ? "" : "s"} waiting for verification`}>
              Customers can’t see a shop until it is verified. <Link className="font-semibold underline" href="/admin/shops?filter=pending">Review shops</Link>
            </Notice>
          ) : null}
          {data.totals.openTickets > 0 ? (
            <Notice tone="brand" title={`${data.totals.openTickets} open support ticket${data.totals.openTickets === 1 ? "" : "s"}`}>
              <Link className="font-semibold underline" href="/admin/support">Open the support queue</Link>
            </Notice>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="GMV · last 30 days" value={formatPeso(data.last30.gmv)} hint={`${data.last30.completed} completed orders`} icon="sack-dollar" tone="success" />
        <StatTile label="Platform commission" value={formatPeso(data.last30.commission)} hint="Estimated from each shop’s rate" icon="chart-histogram" />
        <StatTile label="Today" value={`${data.today.orders} orders`} hint={`${formatPeso(data.today.gmv)} completed today`} icon="calendar" tone="neutral" />
        <StatTile label="Active right now" value={data.activeOrders} hint="Orders not yet completed or cancelled" icon="time-past" tone="warning" />
        <StatTile label="Average order" value={formatPeso(data.last30.averageOrder)} hint="Completed, last 30 days" icon="receipt" tone="neutral" />
        <StatTile label="Cancellation rate" value={`${cancelRate}%`} hint={`${data.last30.cancelled} of ${data.last30.orders} orders`} icon="cross-circle" tone={cancelRate > 20 ? "danger" : "neutral"} />
        <StatTile label="Customers" value={data.totals.customers} hint={`${data.totals.users} accounts in total`} icon="users" tone="neutral" />
        <StatTile label="Shops" value={`${data.totals.verifiedShops} / ${data.totals.shops}`} hint="Verified / all" icon="shop" tone="neutral" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Orders per day" subtitle="Last 14 days, Manila time" />
          <div className="mt-4 flex h-44 items-end gap-1.5" role="img" aria-label="Bar chart of orders per day over the last 14 days">
            {data.dailyOrders.map((day) => (
              <div key={day.day} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-semibold text-ink-500 opacity-0 transition group-hover:opacity-100">{day.orders}</span>
                <div
                  className="w-full rounded-t-md bg-primary-500/80 transition group-hover:bg-primary-600"
                  style={{ height: `${Math.max(2, (day.orders / maxDayOrders) * 100)}%` }}
                  title={`${formatDayLabel(day.day)}: ${day.orders} orders, ${formatPeso(day.gmv)} completed`}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-ink-400">
            <span>{formatDayLabel(data.dailyOrders[0]?.day ?? "")}</span>
            <span>Today</span>
          </div>
        </Card>

        <Card>
          <CardHeader title="Orders by status" subtitle="Last 30 days" />
          {data.statusCounts.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">No orders yet.</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {data.statusCounts.map((item) => (
                <li key={item.status} className="grid grid-cols-[110px_1fr_36px] items-center gap-2 text-sm">
                  <Link href={`/admin/orders?status=${item.status}`} className="truncate font-medium text-ink-700 hover:text-primary-600">
                    {getStatusMeta(item.status).label}
                  </Link>
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                    <div className="h-full rounded-full bg-primary-500" style={{ width: `${(item.count / maxStatus) * 100}%` }} />
                  </div>
                  <span className="text-right font-semibold text-ink-900">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Top shops" subtitle="By completed sales, last 30 days" />
          {data.topShops.length === 0 ? (
            <p className="mt-4 text-sm text-ink-500">No completed orders in the last 30 days.</p>
          ) : (
            <ol className="mt-3 divide-y divide-ink-100">
              {data.topShops.map((shop, index) => (
                <li key={shop.shopId} className="flex items-center gap-3 py-2.5">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">{shop.shopName}</p>
                    <p className="text-xs text-ink-500">{shop.orders} completed</p>
                  </div>
                  <span className="text-sm font-bold text-ink-900">{formatPeso(shop.gmv)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card>
          <CardHeader title="Latest orders" action={<Link href="/admin/orders" className="text-sm font-semibold text-primary-600">See all</Link>} />
          {data.recentOrders.length === 0 ? (
            <EmptyState className="mt-3" icon="box-open" title="No orders yet" body="Orders placed in the last 30 days show up here." />
          ) : (
            <ul className="mt-3 divide-y divide-ink-100">
              {data.recentOrders.map((order) => (
                <li key={order.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink-900">
                      {formatOrderCode(order.id)} · {order.customerName}
                    </p>
                    <p className="truncate text-xs text-ink-500">
                      {order.shopName} · {formatDateTimePH(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-sm font-bold text-ink-900">{formatPeso(order.total)}</span>
                    <OrderStatusPill status={order.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
