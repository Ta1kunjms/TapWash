"use server";

import { assignRider, updateDeliveryStatus } from "@/services/riders";
import { revalidatePath } from "next/cache";

export type DispatchResult = { ok: true } | { ok: false; message: string };

function refresh() {
  revalidatePath("/shop/dispatch");
  revalidatePath("/shop/orders");
  revalidatePath("/customer/requests");
}

export async function assignRiderAction(orderId: string, riderId: string): Promise<DispatchResult> {
  try {
    await assignRider(orderId, riderId);
    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not assign the rider." };
  }
}

export async function updateDeliveryStatusAction(
  orderId: string,
  status: "picked_up" | "in_transit" | "delivered" | "failed",
): Promise<DispatchResult> {
  try {
    await updateDeliveryStatus(orderId, status);
    refresh();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "Could not update the delivery." };
  }
}
