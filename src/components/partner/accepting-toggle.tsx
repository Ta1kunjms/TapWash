"use client";

import { setAcceptingOrdersAction } from "@/app/actions/partner";
import { Switch } from "@/components/ui/switch";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export function AcceptingOrdersToggle({ shopId, initial }: { shopId: string; initial: boolean }) {
  const router = useRouter();
  const [accepting, setAccepting] = useState(initial);
  const [pending, startTransition] = useTransition();

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-[var(--radius-card)] border p-4",
        accepting ? "border-success-100 bg-success-50" : "border-warning-100 bg-warning-50",
      )}
    >
      <div>
        <p className={cn("font-display text-base font-bold", accepting ? "text-success-700" : "text-warning-700")}>
          {accepting ? "Taking orders" : "Orders paused"}
        </p>
        <p className="text-xs text-ink-600">
          {accepting ? "Customers can book you right now." : "Customers see your shop but can't book until you resume."}
        </p>
      </div>
      <Switch
        checked={accepting}
        disabled={pending}
        label="Accept new orders"
        onChange={(next) => {
          setAccepting(next);
          startTransition(async () => {
            const result = await setAcceptingOrdersAction(shopId, next);
            if (!result.ok) {
              setAccepting(!next);
              notify.error(result.message);
              return;
            }
            router.refresh();
          });
        }}
      />
    </div>
  );
}
