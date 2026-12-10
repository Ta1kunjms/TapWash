import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { getStatusMeta } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";

export function OrderStatusPill({ status, audience = "shop" }: { status: string; audience?: "shop" | "customer" }) {
  const meta = getStatusMeta(status);
  return (
    <Badge tone={meta.tone} icon={<FlaticonIcon name={meta.icon} className="text-[10px]" />}>
      {audience === "customer" ? meta.customerLabel : meta.label}
    </Badge>
  );
}

export function PageHeader({
  title,
  subtitle,
  backHref,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  backHref?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex items-center gap-3", className)}>
      {backHref ? (
        <Link
          href={backHref}
          className="tw-focus inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm"
          aria-label="Go back"
        >
          <FlaticonIcon name="angle-small-left" className="rtl-flip text-xl" />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="font-display truncate text-2xl font-bold text-ink-900">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function EmptyState({
  icon = "box-open",
  title,
  body,
  actionHref,
  actionLabel,
  className,
}: {
  icon?: string;
  title: string;
  body?: string;
  actionHref?: string;
  actionLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-ink-300 bg-white/70 px-6 py-10 text-center", className)}>
      <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-500">
        <FlaticonIcon name={icon} className="text-xl" />
      </span>
      <p className="font-display text-base font-bold text-ink-900">{title}</p>
      {body ? <p className="mt-1 max-w-xs text-sm text-ink-500">{body}</p> : null}
      {actionHref && actionLabel ? (
        <Link href={actionHref} className={buttonStyles({ size: "sm", className: "mt-4" })}>
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: string;
  tone?: "brand" | "success" | "warning" | "danger" | "neutral";
}) {
  const toneClass = {
    brand: "bg-primary-50 text-primary-600",
    success: "bg-success-50 text-success-700",
    warning: "bg-warning-50 text-warning-700",
    danger: "bg-danger-50 text-danger-700",
    neutral: "bg-ink-100 text-ink-600",
  }[tone];

  return (
    <div className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink-500">{label}</p>
        {icon ? (
          <span className={cn("inline-flex h-8 w-8 items-center justify-center rounded-xl", toneClass)}>
            <FlaticonIcon name={icon} className="text-sm" />
          </span>
        ) : null}
      </div>
      <p className="font-display mt-2 text-2xl font-bold text-ink-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-500">{hint}</p> : null}
    </div>
  );
}

export function LinkTabs({
  tabs,
  active,
  className,
}: {
  tabs: Array<{ key: string; label: string; href: string; count?: number }>;
  active: string;
  className?: string;
}) {
  return (
    <nav className={cn("no-scrollbar flex gap-1 overflow-x-auto rounded-2xl bg-white/80 p-1 shadow-sm", className)} aria-label="Sections">
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "tw-focus inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition",
              isActive ? "bg-primary-500 text-white shadow-sm" : "text-ink-600 hover:bg-ink-100",
            )}
          >
            {tab.label}
            {typeof tab.count === "number" ? (
              <span className={cn("rounded-full px-1.5 text-[11px]", isActive ? "bg-white/25" : "bg-ink-100 text-ink-600")}>
                {tab.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function StarRating({ value, size = "sm", showValue = true }: { value: number; size?: "sm" | "md"; showValue?: boolean }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <span className={cn("inline-flex items-center gap-0.5", size === "md" ? "text-base" : "text-xs")} aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} className={star <= rounded ? "text-warning-500" : star - 0.5 === rounded ? "text-warning-500/60" : "text-ink-300"} aria-hidden>
          ★
        </span>
      ))}
      {showValue ? <span className="ml-1 font-bold text-ink-800">{value.toFixed(1)}</span> : null}
    </span>
  );
}

export function Notice({
  tone = "brand",
  title,
  children,
  action,
}: {
  tone?: "brand" | "success" | "warning" | "danger";
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const toneClass = {
    brand: "border-primary-200 bg-primary-50 text-primary-800",
    success: "border-success-100 bg-success-50 text-success-700",
    warning: "border-warning-100 bg-warning-50 text-warning-700",
    danger: "border-danger-100 bg-danger-50 text-danger-700",
  }[tone];
  return (
    <div className={cn("flex items-start justify-between gap-3 rounded-2xl border p-4", toneClass)} role={tone === "danger" ? "alert" : "status"}>
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-bold">{title}</p>
        {children ? <div className="text-xs leading-relaxed opacity-90">{children}</div> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
