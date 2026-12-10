"use client";

import { changeOrderStatus } from "@/app/actions/orders";
import { Button } from "@/components/ui/button";
import { notify } from "@/lib/notify";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

/** Admins can cancel an order while the database still allows it (pending or accepted). */
export function AdminCancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      className="text-danger-700 hover:bg-danger-50"
      loading={pending}
      onClick={() => {
        const reason = window.prompt("Why is this order being cancelled? The customer and shop will see this.", "Cancelled by TapWash support");
        if (reason === null) return;
        startTransition(async () => {
          const result = await changeOrderStatus(orderId, "cancelled", reason);
          if (!result.ok) {
            notify.error(result.message);
            return;
          }
          notify.success("Order cancelled");
          router.refresh();
        });
      }}
    >
      Cancel order
    </Button>
  );
}
