"use client";

import { assignRiderAction, updateDeliveryStatusAction, type DispatchResult } from "@/app/actions/dispatch";
import { DispatchSimulator } from "@/components/shop/dispatch-simulator";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { EmptyState, OrderStatusPill } from "@/components/ui/kit";
import { notify } from "@/lib/notify";
import { formatOrderCode } from "@/lib/order-status";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Rider = { id: string; rider_name: string; phone: string | null; is_available: boolean };
type DispatchOrder = {
  id: string;
  status: string;
  dropoff_address: string | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  service_snapshot: { customerName?: string } | null;
  deliveries: { status: string; rider_id: string | null } | Array<{ status: string; rider_id: string | null }> | null;
};

const DELIVERY_LABEL: Record<string, string> = {
  assigned: "Rider assigned",
  picked_up: "Rider has the laundry",
  in_transit: "On the way",
  delivered: "Delivered",
  failed: "Delivery failed",
};

export function DispatchBoard({ orders, riders }: { orders: DispatchOrder[]; riders: Rider[] }) {
  if (orders.length === 0) {
    return <EmptyState icon="motorcycle" title="Nothing to dispatch" body="Orders marked “Ready” appear here so you can assign a rider." />;
  }
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {orders.map((order) => (
        <DispatchCard key={order.id} order={order} riders={riders} />
      ))}
    </div>
  );
}

function DispatchCard({ order, riders }: { order: DispatchOrder; riders: Rider[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const delivery = Array.isArray(order.deliveries) ? order.deliveries[0] : order.deliveries;
  const [riderId, setRiderId] = useState(delivery?.rider_id ?? "");
  const assignedRider = riders.find((rider) => rider.id === delivery?.rider_id);

  const run = (task: () => Promise<DispatchResult>, success: string) =>
    startTransition(async () => {
      const result = await task();
      if (!result.ok) {
        notify.error(result.message);
        return;
      }
      notify.success(success);
      router.refresh();
    });

  return (
    <article className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-base font-bold text-ink-900">{order.service_snapshot?.customerName ?? "Customer"}</p>
          <p className="text-xs text-ink-500">{formatOrderCode(order.id)}</p>
        </div>
        <OrderStatusPill status={order.status} />
      </header>
      <p className="mt-2 text-xs text-ink-600">
        <strong>Deliver to:</strong> {order.dropoff_address ?? "—"}
      </p>

      {delivery ? (
        <p className="mt-2 text-xs font-semibold text-primary-700">
          {DELIVERY_LABEL[delivery.status] ?? delivery.status}
          {assignedRider ? ` · ${assignedRider.rider_name}` : ""}
        </p>
      ) : null}

      {!delivery ? (
        <div className="mt-3 flex gap-2">
          <Select value={riderId} onChange={(event) => setRiderId(event.target.value)} aria-label="Choose rider" className="h-10">
            <option value="">{riders.length === 0 ? "No riders yet" : "Choose a rider"}</option>
            {riders.map((rider) => (
              <option key={rider.id} value={rider.id} disabled={!rider.is_available}>
                {rider.rider_name}
                {rider.is_available ? "" : " (busy)"}
              </option>
            ))}
          </Select>
          <Button size="sm" className="h-10" disabled={!riderId} loading={pending} onClick={() => run(() => assignRiderAction(order.id, riderId), "Rider assigned")}>
            Assign
          </Button>
        </div>
      ) : delivery.status !== "delivered" ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {delivery.status === "assigned" ? (
            <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => updateDeliveryStatusAction(order.id, "picked_up"), "Updated")}>
              Rider picked up
            </Button>
          ) : null}
          {delivery.status !== "in_transit" ? (
            <Button size="sm" variant="secondary" loading={pending} onClick={() => run(() => updateDeliveryStatusAction(order.id, "in_transit"), "Updated")}>
              On the way
            </Button>
          ) : null}
          <Button size="sm" loading={pending} onClick={() => run(() => updateDeliveryStatusAction(order.id, "delivered"), "Delivered")}>
            Delivered
          </Button>
          <Button size="sm" variant="ghost" className="text-danger-700" loading={pending} onClick={() => run(() => updateDeliveryStatusAction(order.id, "failed"), "Marked failed")}>
            Failed
          </Button>
        </div>
      ) : null}

      {delivery?.rider_id && delivery.status !== "delivered" ? (
        <details className="mt-3 rounded-xl bg-ink-50 p-2">
          <summary className="cursor-pointer text-xs font-semibold text-ink-600">Test tool: simulate rider movement</summary>
          <DispatchSimulator
            orderId={order.id}
            riderId={delivery.rider_id}
            defaultTargetLat={order.dropoff_lat}
            defaultTargetLng={order.dropoff_lng}
          />
        </details>
      ) : null}
    </article>
  );
}
