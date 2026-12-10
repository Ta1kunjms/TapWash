"use client";

import {
  approveOrderWeightAction,
  cancelOrderDuringConfirmationAction,
  submitOrderReviewAction,
} from "@/app/actions/orders";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { notify } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

/** Re-renders the server page whenever this order changes in the database. */
export function OrderLiveRefresher({ orderId }: { orderId: string }) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`order-page-${orderId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter: `id=eq.${orderId}` }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "deliveries", filter: `order_id=eq.${orderId}` }, () => router.refresh())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId, router]);

  return null;
}

export function WeightApprovalCard({
  orderId,
  estimatedKg,
  finalKg,
  estimatedTotal,
  finalTotal,
  approved,
}: {
  orderId: string;
  estimatedKg: number;
  finalKg: number;
  estimatedTotal: number;
  finalTotal: number;
  approved: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const difference = finalTotal - estimatedTotal;

  return (
    <section className={cn("rounded-2xl border p-4", approved ? "border-success-100 bg-success-50" : "border-warning-100 bg-warning-50")}>
      <p className={cn("text-sm font-bold", approved ? "text-success-700" : "text-warning-700")}>
        {approved ? "Final weight approved" : "The shop weighed your laundry"}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-white/80 p-3">
          <p className="text-[11px] font-semibold text-ink-500">Estimated</p>
          <p className="font-bold text-ink-900">{estimatedKg.toFixed(1)} kg</p>
          <p className="text-xs text-ink-500">₱{estimatedTotal.toFixed(2)}</p>
        </div>
        <div className="rounded-xl bg-white p-3 ring-2 ring-primary-200">
          <p className="text-[11px] font-semibold text-ink-500">Actual</p>
          <p className="font-bold text-ink-900">{finalKg.toFixed(1)} kg</p>
          <p className="text-xs font-bold text-primary-700">₱{finalTotal.toFixed(2)}</p>
        </div>
      </div>
      {!approved ? (
        <>
          <p className="mt-3 text-xs text-ink-600">
            {difference === 0
              ? "No change to your total."
              : `Your total ${difference > 0 ? "goes up" : "goes down"} by ₱${Math.abs(difference).toFixed(2)}.`}{" "}
            Questions? Call the shop before approving.
          </p>
          <Button
            className="mt-3"
            block
            loading={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await approveOrderWeightAction(orderId);
                if (!result.ok) {
                  notify.error(result.message);
                  return;
                }
                notify.success("Thanks! The shop will continue with your order.");
                router.refresh();
              })
            }
          >
            Approve ₱{finalTotal.toFixed(2)}
          </Button>
        </>
      ) : null}
    </section>
  );
}

const CANCEL_REASONS = ["Changed my mind", "Wrong schedule", "Wrong address", "Found another shop", "Other"];

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <Button variant="secondary" block onClick={() => setOpen(true)}>
        Cancel order
      </Button>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-danger-100 bg-danger-50 p-4">
      <p className="text-sm font-bold text-danger-700">Why are you cancelling?</p>
      <div className="flex flex-wrap gap-2">
        {CANCEL_REASONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={reason === option}
            onClick={() => setReason(option)}
            className={cn(
              "tw-focus rounded-full border px-3 py-1.5 text-xs font-bold",
              reason === option ? "border-danger-500 bg-danger-500 text-white" : "border-danger-100 bg-white text-danger-700",
            )}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="ghost" className="flex-1" onClick={() => setOpen(false)}>
          Keep order
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          loading={pending}
          onClick={() =>
            startTransition(async () => {
              const result = await cancelOrderDuringConfirmationAction(orderId, reason);
              if (!result.ok) {
                notify.error(result.message);
                return;
              }
              notify.success("Order cancelled");
              router.refresh();
            })
          }
        >
          Cancel order
        </Button>
      </div>
    </div>
  );
}

export function ReviewForm({
  orderId,
  initialRating,
  initialComment,
}: {
  orderId: string;
  initialRating?: number | null;
  initialComment?: string | null;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(initialRating ?? 0);
  const [comment, setComment] = useState(initialComment ?? "");
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(!initialRating);

  if (!editing && initialRating) {
    return (
      <div className="rounded-2xl border border-success-100 bg-success-50 p-4">
        <p className="text-sm font-bold text-success-700">You rated this order {"★".repeat(initialRating)}</p>
        {initialComment ? <p className="mt-1 text-sm text-ink-700">“{initialComment}”</p> : null}
        <button type="button" className="mt-2 text-xs font-bold text-primary-600" onClick={() => setEditing(true)}>
          Edit review
        </button>
      </div>
    );
  }

  return (
    <form
      id="review"
      className="space-y-3 rounded-2xl border border-ink-200 bg-white p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (rating < 1) {
          notify.error("Tap a star to rate");
          return;
        }
        startTransition(async () => {
          const result = await submitOrderReviewAction(orderId, rating, comment);
          if (!result.ok) {
            notify.error(result.message);
            return;
          }
          notify.success("Thanks for your review!");
          setEditing(false);
          router.refresh();
        });
      }}
    >
      <p className="font-display text-base font-bold text-ink-900">Rate your laundry</p>
      <div className="flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={`${star} star${star === 1 ? "" : "s"}`}
            onClick={() => setRating(star)}
            className={cn("tw-focus rounded-lg px-1 text-3xl leading-none transition", star <= rating ? "text-warning-500" : "text-ink-300")}
          >
            ★
          </button>
        ))}
      </div>
      <Textarea
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={600}
        placeholder="What went well? Anything to improve? (optional)"
      />
      <Button type="submit" block loading={pending}>
        Submit review
      </Button>
    </form>
  );
}
