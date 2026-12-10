import { setOrderPaymentStatusAction } from "@/app/actions/admin";
import { AdminCancelOrderButton } from "@/components/admin/admin-order-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { EmptyState, LinkTabs, OrderStatusPill, PageHeader } from "@/components/ui/kit";
import { formatDateTimePH, formatOrderCode, formatPeso } from "@/lib/order-status";
import { listAdminOrders } from "@/services/admin";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "active", label: "Active" },
  { key: "pending", label: "New" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const PAYMENT_TONE = {
  unpaid: "warning",
  partially_paid: "warning",
  paid: "success",
  refunded: "neutral",
} as const;

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const params = await searchParams;
  const status = params.status ?? "active";
  const query = (params.q ?? "").trim().toLowerCase();
  const orders = await listAdminOrders({ status });

  const filtered = query
    ? orders.filter((order) =>
        [formatOrderCode(order.id), order.id, order.customerName, order.shopName].some((value) =>
          value.toLowerCase().includes(query),
        ),
      )
    : orders;

  const activeTab = TABS.some((tab) => tab.key === status) ? status : "all";

  return (
    <div className="space-y-4">
      <PageHeader title="Orders" subtitle="Every order on the platform. Showing the latest 200 for each view." />

      <LinkTabs
        active={activeTab}
        tabs={TABS.map((tab) => ({ ...tab, href: `/admin/orders?status=${tab.key}` }))}
      />

      <form className="flex gap-2" action="/admin/orders">
        <input type="hidden" name="status" value={status} />
        <input
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="Search by order code, customer or shop"
          className="h-11 flex-1 rounded-2xl border border-ink-200 bg-white px-3 text-sm outline-none focus:border-primary-400 focus:ring-4 focus:ring-primary-500/15"
        />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {filtered.length === 0 ? (
        <EmptyState icon="list-check" title="No orders here" body={query ? "Try a different search." : "Orders in this view will show up here."} />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((order) => {
            const canCancel = order.status === "pending" || order.status === "accepted";
            return (
              <Card key={order.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-base font-bold text-ink-900">{formatOrderCode(order.id)}</p>
                      <OrderStatusPill status={order.status} />
                      <Badge tone={PAYMENT_TONE[order.paymentStatus as keyof typeof PAYMENT_TONE] ?? "neutral"}>
                        {order.paymentStatus.replace("_", " ")}
                        {order.paymentMethod ? ` · ${order.paymentMethod.toUpperCase()}` : ""}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-600">
                      {order.customerName} → {order.shopName}
                    </p>
                    <p className="text-xs text-ink-500">{formatDateTimePH(order.createdAt)}</p>
                    {order.cancelReason ? <p className="mt-1 text-xs text-danger-700">Reason: {order.cancelReason}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-bold text-ink-900">{formatPeso(order.total)}</p>
                    {order.finalWeightKg ? (
                      <p className="text-xs text-ink-500">
                        Weighed {order.finalWeightKg} kg · est. {formatPeso(order.estimatedTotal)}
                      </p>
                    ) : (
                      <p className="text-xs text-ink-500">Estimate</p>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                  <form action={setOrderPaymentStatusAction} className="flex items-center gap-2">
                    <input type="hidden" name="orderId" value={order.id} />
                    <Select name="paymentStatus" defaultValue={order.paymentStatus} className="h-9 w-40 text-xs" aria-label="Payment status">
                      <option value="unpaid">Unpaid</option>
                      <option value="partially_paid">Partially paid</option>
                      <option value="paid">Paid</option>
                      <option value="refunded">Refunded</option>
                    </Select>
                    <Button type="submit" size="sm" variant="secondary">Update payment</Button>
                  </form>
                  {canCancel ? <AdminCancelOrderButton orderId={order.id} /> : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
