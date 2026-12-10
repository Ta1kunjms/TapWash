import { CancelOrderButton, OrderLiveRefresher, ReviewForm, WeightApprovalCard } from "@/components/customer/order-actions";
import { DeliveryTrackingPanel } from "@/components/customer/delivery-tracking-panel";
import { TrackingStatusTimeline } from "@/components/customer/tracking-status-timeline";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { EmptyState, OrderStatusPill, PageHeader } from "@/components/ui/kit";
import { formatDateTimePH, formatOrderCode, formatPeso } from "@/lib/order-status";
import { buildReorderHref } from "@/services/customer-insights";
import { getMyOrderTrackingDetails, getOrderReview } from "@/services/orders";
import type { OrderStatus } from "@/types/domain";
import Link from "next/link";

const PAYMENT_LABEL: Record<string, string> = { cod: "Cash on delivery", gcash: "GCash", card: "Card" };

export default async function RequestTrackPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const tracking = await getMyOrderTrackingDetails(orderId);

  if (!tracking) {
    return (
      <main className="space-y-4">
        <PageHeader title="Order" backHref="/customer/requests" />
        <EmptyState
          icon="receipt"
          title="Order not found"
          body="It may have been removed, or it belongs to a different account."
          actionHref="/customer/requests"
          actionLabel="Back to my orders"
        />
      </main>
    );
  }

  const { order, delivery } = tracking;
  const review = order.status === "completed" ? await getOrderReview(order.id) : null;
  const status = order.status as OrderStatus;
  const isActive = !["completed", "cancelled"].includes(status);
  const canCancel = status === "pending" || status === "accepted";
  const items = order.serviceSnapshot?.items ?? [];
  const breakdown = order.pricingBreakdown ?? {};
  const hasWeightUpdate = order.finalWeightKg !== null && order.finalPrice !== null;
  const payableTotal = hasWeightUpdate ? Number(order.finalPrice) : Number(order.totalPrice);
  const riderPhone = delivery.riderPhone;

  return (
    <main className="space-y-4 pb-4">
      <OrderLiveRefresher orderId={order.id} />

      <PageHeader
        title={order.shopName}
        subtitle={`${formatOrderCode(order.id)} · placed ${formatDateTimePH(order.createdAt)}`}
        backHref="/customer/requests"
        action={<OrderStatusPill status={status} audience="customer" />}
      />

      {status === "cancelled" ? (
        <Card className="border-danger-100 bg-danger-50">
          <p className="text-sm font-bold text-danger-700">This order was cancelled.</p>
          {order.cancelReason ? <p className="mt-1 text-xs text-danger-700">Reason: {order.cancelReason}</p> : null}
        </Card>
      ) : null}

      {hasWeightUpdate ? (
        <WeightApprovalCard
          orderId={order.id}
          estimatedKg={order.weightEstimate}
          finalKg={Number(order.finalWeightKg)}
          estimatedTotal={Number(order.totalPrice)}
          finalTotal={Number(order.finalPrice)}
          approved={Boolean(order.weightApprovedAt)}
        />
      ) : null}

      {isActive && (status === "out_for_delivery" || delivery.status) ? (
        <DeliveryTrackingPanel
          orderId={order.id}
          coordinates={{
            pickupLat: order.pickupLat,
            pickupLng: order.pickupLng,
            dropoffLat: order.dropoffLat,
            dropoffLng: order.dropoffLng,
          }}
        />
      ) : null}

      {delivery.riderName ? (
        <Card className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-600">
              <FlaticonIcon name="motorcycle" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink-900">{delivery.riderName}</p>
              <p className="text-xs text-ink-500">Your TapWash rider</p>
            </div>
          </div>
          {riderPhone ? (
            <a href={`tel:${riderPhone}`} className={buttonStyles({ variant: "soft", size: "sm" })} aria-label="Call rider">
              <FlaticonIcon name="phone-call" /> Call
            </a>
          ) : null}
        </Card>
      ) : null}

      {status !== "cancelled" ? <TrackingStatusTimeline orderId={order.id} initialStatus={status} /> : null}

      <Card>
        <h2 className="font-display text-base font-bold text-ink-900">Schedule & address</h2>
        <dl className="mt-3 space-y-2.5 text-sm">
          <Row icon="calendar" label="Pickup" value={formatDateTimePH(order.pickupDate)} />
          <Row icon="calendar-check" label="Delivery" value={order.deliveryDate ? formatDateTimePH(order.deliveryDate) : "To be scheduled"} />
          <Row icon="navigation" label="Pickup at" value={order.pickupAddress ?? "—"} />
          <Row icon="marker" label="Deliver to" value={order.dropoffAddress ?? "—"} />
        </dl>
        {order.shopPhone ? (
          <a href={`tel:${order.shopPhone}`} className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-4" })}>
            <FlaticonIcon name="phone-call" /> Call {order.shopName}
          </a>
        ) : null}
      </Card>

      <Card>
        <h2 className="font-display text-base font-bold text-ink-900">Order summary</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {items.length > 0 ? (
            items.map((item, index) => (
              <li key={`${item.serviceId ?? index}`} className="flex justify-between gap-3">
                <span className="min-w-0 text-ink-700">
                  {item.name ?? order.serviceName} · {item.loads ?? 1} load{(item.loads ?? 1) === 1 ? "" : "s"}
                  {item.selectedOptions && item.selectedOptions.length > 0 ? (
                    <span className="block text-xs text-ink-500">{item.selectedOptions.map((option) => option.name).filter(Boolean).join(", ")}</span>
                  ) : null}
                </span>
                <span className="font-semibold text-ink-900">{formatPeso(item.subtotal)}</span>
              </li>
            ))
          ) : (
            <li className="text-ink-700">{order.serviceName}</li>
          )}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-ink-100 pt-3 text-sm">
          <Money label="Delivery fee" value={breakdown.deliveryFee ?? order.deliveryFee} />
          {Number(order.tipAmount) > 0 ? <Money label="Rider tip" value={order.tipAmount} /> : null}
          {Number(order.discountAmount) > 0 ? <Money label={`Discount${order.promoCode ? ` (${order.promoCode})` : ""}`} value={-Number(order.discountAmount)} /> : null}
          {hasWeightUpdate ? <Money label="Estimated total" value={order.totalPrice} muted /> : null}
          <div className="flex justify-between pt-1 text-base font-bold text-ink-900">
            <dt>{hasWeightUpdate ? "Final total" : "Total"}</dt>
            <dd>{formatPeso(payableTotal)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-ink-500">
          {PAYMENT_LABEL[order.paymentMethod] ?? order.paymentMethod} · {order.paymentStatus === "paid" ? "Paid" : "Pay on delivery"}
        </p>
      </Card>

      {status === "completed" ? <ReviewForm orderId={order.id} initialRating={review?.rating} initialComment={review?.comment} /> : null}

      <div className="space-y-2">
        {canCancel ? <CancelOrderButton orderId={order.id} /> : null}
        {!isActive ? (
          <Link href={buildReorderHref(order.shopId, order.serviceSnapshot)} className={buttonStyles({ block: true })}>
            <FlaticonIcon name="refresh" /> Book the same again
          </Link>
        ) : null}
        <Link href="/customer/settings/help" className={buttonStyles({ variant: "ghost", block: true })}>
          Need help with this order?
        </Link>
      </div>
    </main>
  );
}

function Row({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <FlaticonIcon name={icon} className="mt-0.5 text-primary-500" />
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">{label}</dt>
        <dd className="text-ink-800">{value}</dd>
      </div>
    </div>
  );
}

function Money({ label, value, muted }: { label: string; value: number | string | null | undefined; muted?: boolean }) {
  const amount = Number(value ?? 0);
  return (
    <div className={muted ? "flex justify-between text-ink-400 line-through" : "flex justify-between text-ink-600"}>
      <dt>{label}</dt>
      <dd>{amount < 0 ? `−${formatPeso(Math.abs(amount))}` : formatPeso(amount)}</dd>
    </div>
  );
}
