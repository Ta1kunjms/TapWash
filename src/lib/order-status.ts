import type { BadgeTone } from "@/components/ui/badge";
import type { OrderStatus } from "@/types/domain";

export const ORDER_STATUS_META: Record<OrderStatus, { label: string; customerLabel: string; tone: BadgeTone; icon: string }> = {
  pending: { label: "New", customerLabel: "Waiting for shop", tone: "warning", icon: "hourglass-end" },
  accepted: { label: "Accepted", customerLabel: "Accepted", tone: "brand", icon: "check" },
  picked_up: { label: "Picked up", customerLabel: "Picked up", tone: "brand", icon: "box-alt" },
  washing: { label: "Washing", customerLabel: "Washing", tone: "brand", icon: "raindrops" },
  drying: { label: "Drying", customerLabel: "Drying", tone: "brand", icon: "wind" },
  ready: { label: "Ready", customerLabel: "Ready", tone: "success", icon: "shirt" },
  out_for_delivery: { label: "Out for delivery", customerLabel: "On the way", tone: "brand", icon: "motorcycle" },
  completed: { label: "Completed", customerLabel: "Delivered", tone: "success", icon: "badge-check" },
  cancelled: { label: "Cancelled", customerLabel: "Cancelled", tone: "danger", icon: "cross-circle" },
};

/** Button text a shop sees for moving an order to the next status. */
export const NEXT_STATUS_ACTION: Partial<Record<OrderStatus, string>> = {
  accepted: "Accept order",
  picked_up: "Mark picked up",
  washing: "Start washing",
  drying: "Start drying",
  ready: "Mark ready",
  out_for_delivery: "Send out for delivery",
  completed: "Mark delivered",
  cancelled: "Decline",
};

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "accepted",
  "picked_up",
  "washing",
  "drying",
  "ready",
  "out_for_delivery",
];

/** Groups used by the partner order board. */
export const BOARD_COLUMNS: Array<{ key: string; label: string; statuses: OrderStatus[] }> = [
  { key: "new", label: "New", statuses: ["pending"] },
  { key: "pickup", label: "To pick up", statuses: ["accepted"] },
  { key: "processing", label: "In process", statuses: ["picked_up", "washing", "drying"] },
  { key: "delivery", label: "Ready & delivery", statuses: ["ready", "out_for_delivery"] },
  { key: "done", label: "Done", statuses: ["completed", "cancelled"] },
];

export function getStatusMeta(status: string) {
  return ORDER_STATUS_META[status as OrderStatus] ?? ORDER_STATUS_META.pending;
}

export function formatPeso(value: number | string | null | undefined) {
  const amount = Number(value ?? 0);
  return `₱${amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatOrderCode(orderId: string) {
  return `TW-${orderId.slice(0, 6).toUpperCase()}`;
}

export function formatDateTimePH(value: string | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
