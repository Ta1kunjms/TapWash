"use client";

import { ORDER_STATUS_STEPS } from "@/lib/constants";
import { useOrderRealtime } from "@/hooks/use-order-realtime";
import type { OrderStatus } from "@/types/domain";
import { useMemo, useState } from "react";

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  picked_up: "Picked Up",
  washing: "Washing",
  drying: "Drying",
  ready: "Ready",
  out_for_delivery: "Out for Delivery",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function TrackingStatusTimeline({ orderId, initialStatus }: { orderId: string; initialStatus: OrderStatus }) {
  const [status, setStatus] = useState<OrderStatus>(initialStatus);
  useOrderRealtime(orderId, (nextStatus) => setStatus(nextStatus as OrderStatus));

  const currentIndex = useMemo(() => ORDER_STATUS_STEPS.indexOf(status), [status]);

  return (
    <section className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-display text-base font-bold text-ink-900">Progress</h2>
        {status !== "completed" && status !== "cancelled" ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2.5 py-1 text-[0.68rem] font-black uppercase tracking-[0.08em] text-success-700">
            <span className="h-1.5 w-1.5 rounded-full bg-success-500" />
            Live
          </span>
        ) : null}
      </div>

      <div className="space-y-2">
        {ORDER_STATUS_STEPS.map((step, index) => {
          const complete = status !== "cancelled" && index < currentIndex;
          const active = status !== "cancelled" && index === currentIndex;
          const pending = !complete && !active;

          return (
            <div key={step} className="flex items-center gap-2.5">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[0.6rem] font-black ${
                  complete
                    ? "border-primary-500 bg-primary-500 text-white"
                    : active
                      ? "border-primary-500 bg-primary-50 text-primary-600 ring-4 ring-primary-100"
                      : "border-ink-300 bg-white text-ink-400"
                }`}
                aria-hidden="true"
              >
                {complete ? "\u2713" : index + 1}
              </span>
              <p
                className={`text-[0.8rem] font-semibold ${
                  active ? "font-bold text-primary-600" : pending ? "text-ink-400" : "text-ink-500"
                }`}
              >
                {STATUS_LABELS[step]}
              </p>
            </div>
          );
        })}
        {status === "cancelled" ? <p className="text-[0.8rem] font-semibold text-danger-700">This request was cancelled.</p> : null}
      </div>
    </section>
  );
}