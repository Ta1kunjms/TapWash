"use client";

import { changeOrderStatus, confirmOrderWeightAction } from "@/app/actions/orders";
import { markOrderPaidAction } from "@/app/actions/partner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { Input } from "@/components/ui/input";
import { OrderStatusPill } from "@/components/ui/kit";
import { getAllowedNextStatuses } from "@/lib/constants";
import { notify } from "@/lib/notify";
import { NEXT_STATUS_ACTION, formatDateTimePH, formatOrderCode, formatPeso } from "@/lib/order-status";
import { createClient } from "@/lib/supabase/client";
import type { PartnerOrder } from "@/services/partner";
import type { OrderStatus } from "@/types/domain";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const WEIGH_STATUSES = ["accepted", "picked_up", "washing", "drying", "ready"];

export function PartnerOrderCard({ order, compact = false }: { order: PartnerOrder; compact?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [weight, setWeight] = useState(order.final_weight_kg ? String(order.final_weight_kg) : "");
  const [expanded, setExpanded] = useState(!compact);

  const status = order.status as OrderStatus;
  const nextStatuses = getAllowedNextStatuses(status);
  const forward = nextStatuses.filter((next) => next !== "cancelled");
  const canDecline = nextStatuses.includes("cancelled");
  const items = order.service_snapshot?.items ?? [];
  const customerName = order.service_snapshot?.customerName ?? "Customer";
  const total = order.final_price ?? order.total_price;
  const waitingApproval = Boolean(order.weight_confirmed_at && !order.weight_approved_at);

  const run = (task: () => Promise<{ ok: boolean; message?: string }>, success: string) =>
    startTransition(async () => {
      const result = await task();
      if (!result.ok) {
        notify.error(result.message ?? "Something went wrong");
        return;
      }
      notify.success(success);
      router.refresh();
    });

  return (
    <article className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-bold text-ink-900">{customerName}</p>
          <p className="text-xs text-ink-500">
            {formatOrderCode(order.id)} · {formatDateTimePH(order.created_at)}
          </p>
        </div>
        <OrderStatusPill status={status} />
      </header>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <Badge tone="brand" icon={<FlaticonIcon name="calendar" className="text-[10px]" />}>
          Pickup {formatDateTimePH(order.pickup_date)}
        </Badge>
        <Badge tone={order.payment_status === "paid" ? "success" : "neutral"}>
          {order.payment_method.toUpperCase()} · {order.payment_status === "paid" ? "Paid" : "Unpaid"}
        </Badge>
        {waitingApproval ? <Badge tone="warning">Waiting for customer to approve weight</Badge> : null}
        {order.weight_approved_at ? <Badge tone="success">Weight approved</Badge> : null}
      </div>

      {expanded ? (
        <>
          <ul className="mt-3 space-y-1 text-sm">
            {items.map((item, index) => (
              <li key={index} className="flex justify-between gap-3">
                <span className="text-ink-700">
                  {item.name} · {item.loads ?? 1} load{(item.loads ?? 1) === 1 ? "" : "s"}
                  {item.selectedOptions?.length ? (
                    <span className="block text-xs text-ink-500">{item.selectedOptions.map((option) => option.name).join(", ")}</span>
                  ) : null}
                </span>
                <span className="font-semibold text-ink-900">{formatPeso(item.subtotal)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 space-y-1.5 rounded-2xl bg-ink-50 p-3 text-xs text-ink-700">
            <p className="flex gap-2">
              <FlaticonIcon name="navigation" className="mt-0.5 text-primary-500" />
              <span>
                <strong>Pickup:</strong> {order.pickup_address ?? "—"}
              </span>
            </p>
            <p className="flex gap-2">
              <FlaticonIcon name="marker" className="mt-0.5 text-primary-500" />
              <span>
                <strong>Deliver to:</strong> {order.dropoff_address ?? "—"}
              </span>
            </p>
            {order.delivery_instructions ? <p><strong>Instructions:</strong> {order.delivery_instructions}</p> : null}
            {order.rider_notes ? <p><strong>Rider notes:</strong> {order.rider_notes}</p> : null}
            {order.cancel_reason ? <p className="text-danger-700"><strong>Cancel reason:</strong> {order.cancel_reason}</p> : null}
          </div>
        </>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-ink-500">
            {order.final_weight_kg ? `${order.final_weight_kg} kg (est. ${order.weight_estimate} kg)` : `Est. ${order.weight_estimate} kg`}
          </p>
          <p className="font-display text-lg font-bold text-ink-900">{formatPeso(total)}</p>
        </div>
        <div className="flex items-center gap-2">
          {order.contact_phone ? (
            <a href={`tel:${order.contact_phone}`} className={buttonStyles({ variant: "soft", size: "sm" })} aria-label={`Call ${customerName}`}>
              <FlaticonIcon name="phone-call" />
            </a>
          ) : null}
          {compact ? (
            <Button variant="ghost" size="sm" onClick={() => setExpanded((value) => !value)}>
              {expanded ? "Less" : "Details"}
            </Button>
          ) : null}
        </div>
      </div>

      {WEIGH_STATUSES.includes(status) ? (
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            const value = Number(weight);
            run(() => confirmOrderWeightAction(order.id, value), "Weight saved. The customer will be asked to approve.");
          }}
        >
          <label className="flex-1">
            <span className="text-[11px] font-semibold text-ink-600">Actual weight (kg)</span>
            <Input type="number" min={0.1} max={250} step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder={String(order.weight_estimate)} className="h-10" />
          </label>
          <Button type="submit" variant="secondary" size="sm" className="h-10" disabled={!weight} loading={pending}>
            {order.final_weight_kg ? "Update" : "Save weight"}
          </Button>
        </form>
      ) : null}

      {forward.length > 0 || canDecline || (status === "completed" && order.payment_status !== "paid") ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {forward.map((next) => (
            <Button key={next} size="sm" className="flex-1" loading={pending} onClick={() => run(() => changeOrderStatus(order.id, next), "Order updated")}>
              {NEXT_STATUS_ACTION[next] ?? next}
            </Button>
          ))}
          {canDecline ? (
            <Button
              size="sm"
              variant="secondary"
              loading={pending}
              onClick={() => run(() => changeOrderStatus(order.id, "cancelled", status === "pending" ? "Declined by shop" : "Cancelled by shop"), "Order cancelled")}
            >
              {status === "pending" ? "Decline" : "Cancel"}
            </Button>
          ) : null}
          {order.payment_status !== "paid" && ["out_for_delivery", "completed"].includes(status) ? (
            <Button size="sm" variant="success" loading={pending} onClick={() => run(() => markOrderPaidAction(order.id), "Marked as paid")}>
              Mark paid
            </Button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

/** Keeps partner screens current and chimes when a new order comes in. */
export function PartnerOrdersLive({ shopId }: { shopId: string }) {
  const router = useRouter();
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    const chime = () => {
      try {
        audioContext.current ??= new AudioContext();
        const context = audioContext.current;
        [880, 1320].forEach((frequency, index) => {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, context.currentTime + index * 0.18);
          gain.gain.exponentialRampToValueAtTime(0.25, context.currentTime + index * 0.18 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + index * 0.18 + 0.3);
          oscillator.connect(gain).connect(context.destination);
          oscillator.start(context.currentTime + index * 0.18);
          oscillator.stop(context.currentTime + index * 0.18 + 0.32);
        });
      } catch {
        // Browsers block audio until the user interacts with the page.
      }
    };

    const supabase = createClient();
    const channel = supabase
      .channel(`partner-orders-${shopId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter: `shop_id=eq.${shopId}` }, () => {
        chime();
        notify.success("New order received");
        router.refresh();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `shop_id=eq.${shopId}` }, () => router.refresh())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router, shopId]);

  return null;
}
