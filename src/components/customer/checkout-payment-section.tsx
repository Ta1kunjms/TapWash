"use client";

import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { cn } from "@/lib/utils";
import Link from "next/link";

type PaymentMethod = "cod" | "gcash" | "card";

type PaymentPreference = {
  id: string;
  method: PaymentMethod;
  displayLabel: string | null;
  maskedReference: string | null;
  isDefault: boolean;
};

// TapWash doesn't take online payments yet: every method is settled with the rider or shop.
const PAYMENT_METHOD_OPTIONS: Array<{ value: PaymentMethod; label: string; icon: string; description: string }> = [
  { value: "cod", label: "Cash", icon: "money-bill-wave", description: "Pay the rider in cash when your laundry comes back." },
  { value: "gcash", label: "GCash", icon: "mobile-notch", description: "Send to the shop's GCash when your laundry comes back." },
  { value: "card", label: "Card", icon: "credit-card", description: "Pay by card at the shop or with the rider, if they have a terminal." },
];

type Props = {
  paymentMethod: PaymentMethod;
  normalizedContactPhone: string | null;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  formatPaymentMethodLabel: (method: PaymentMethod) => string;
  formatPaymentMethodHint: (method: PaymentMethod, normalizedContactPhone: string | null) => string;
  savedPaymentPreferences: PaymentPreference[];
};

export function CheckoutPaymentSection({ paymentMethod, onPaymentMethodChange, savedPaymentPreferences }: Props) {
  return (
    <section className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink-900">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-500 text-xs font-bold text-white">4</span>
          How will you pay?
        </h2>
        <Link href="/customer/settings/payment" className="tw-focus rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700">
          Saved
        </Link>
      </div>

      <div className="space-y-2" role="radiogroup" aria-label="Payment method">
        {PAYMENT_METHOD_OPTIONS.map((option) => {
          const selected = paymentMethod === option.value;
          const saved =
            savedPaymentPreferences.find((item) => item.method === option.value && item.isDefault) ??
            savedPaymentPreferences.find((item) => item.method === option.value);
          const savedLabel = saved ? [saved.displayLabel?.trim(), saved.maskedReference?.trim()].filter(Boolean).join(" · ") : "";

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onPaymentMethodChange(option.value)}
              className={cn(
                "tw-focus flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition",
                selected ? "border-primary-500 bg-primary-50" : "border-ink-200 bg-white hover:border-primary-200",
              )}
            >
              <span className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg", selected ? "bg-white text-primary-600" : "bg-ink-50 text-ink-500")}>
                <FlaticonIcon name={option.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink-900">
                  {option.label}
                  {savedLabel ? <span className="font-normal text-ink-500"> · {savedLabel}</span> : null}
                </span>
                <span className="block text-xs text-ink-500">{option.description}</span>
              </span>
              <span
                className={cn(
                  "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                  selected ? "border-primary-500 bg-primary-500" : "border-ink-300 bg-white",
                )}
              >
                {selected ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-ink-500">You only pay once the final weight and price are confirmed.</p>
    </section>
  );
}
