"use server";

import {
  approveOrderWeight,
  confirmOrderWeight,
  submitOrderReview,
  updateOrderStatus,
} from "@/services/orders";
import { revalidatePath } from "next/cache";

export type ActionResult = { ok: true } | { ok: false; message: string };

function toMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message) {
    // Database trigger messages are written for people; pass them through.
    return error.message.replace(/^.*?exception:\s*/i, "");
  }
  return fallback;
}

function revalidateOrderViews(orderId?: string) {
  revalidatePath("/shop");
  revalidatePath("/shop/orders");
  revalidatePath("/customer/requests");
  if (orderId) revalidatePath(`/customer/requests/${orderId}`);
  revalidatePath("/admin/orders");
}

/** Used by shop and admin screens (form action). */
export async function updateOrderStatusAction(formData: FormData) {
  const orderId = String(formData.get("orderId"));
  await updateOrderStatus(
    { orderId, nextStatus: String(formData.get("nextStatus")) },
    { cancelReason: String(formData.get("cancelReason") ?? "") },
  );
  revalidateOrderViews(orderId);
}

export async function changeOrderStatus(orderId: string, nextStatus: string, cancelReason?: string): Promise<ActionResult> {
  try {
    await updateOrderStatus({ orderId, nextStatus }, { cancelReason });
    revalidateOrderViews(orderId);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toMessage(error, "Could not update this order. Please try again.") };
  }
}

export async function cancelOrderDuringConfirmationAction(orderId: string, reason?: string): Promise<ActionResult> {
  try {
    await updateOrderStatus({ orderId, nextStatus: "cancelled" }, { cancelReason: reason });
    revalidateOrderViews(orderId);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toMessage(error, "Unable to cancel this request now.") };
  }
}

export async function confirmOrderWeightAction(orderId: string, finalWeightKg: number): Promise<ActionResult> {
  try {
    await confirmOrderWeight(orderId, finalWeightKg);
    revalidateOrderViews(orderId);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toMessage(error, "Could not save the weight.") };
  }
}

export async function approveOrderWeightAction(orderId: string): Promise<ActionResult> {
  try {
    await approveOrderWeight(orderId);
    revalidateOrderViews(orderId);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toMessage(error, "Could not approve the weight.") };
  }
}

export async function submitOrderReviewAction(orderId: string, rating: number, comment: string): Promise<ActionResult> {
  try {
    await submitOrderReview(orderId, rating, comment);
    revalidateOrderViews(orderId);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: toMessage(error, "Could not save your review.") };
  }
}
