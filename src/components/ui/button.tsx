import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "soft" | "danger" | "success";
export type ButtonSize = "sm" | "md" | "lg";

/** Shared button look, also usable on <Link> and <a>. */
export function buttonStyles({
  variant = "primary",
  size = "md",
  block = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
} = {}) {
  return cn(
    "tw-focus inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
    size === "sm" && "h-9 px-3 text-xs",
    size === "md" && "h-11 px-4 text-sm",
    size === "lg" && "h-13 px-6 text-base",
    variant === "primary" && "bg-primary-500 text-white shadow-[0_8px_18px_rgba(30,136,229,0.28)] hover:bg-primary-600",
    variant === "secondary" && "border border-ink-200 bg-white text-ink-800 hover:bg-ink-50",
    variant === "ghost" && "text-ink-600 hover:bg-ink-100",
    variant === "soft" && "bg-primary-50 text-primary-700 hover:bg-primary-100",
    variant === "danger" && "bg-danger-500 text-white hover:bg-danger-700",
    variant === "success" && "bg-success-500 text-white hover:bg-success-700",
    block && "w-full",
    className,
  );
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
};

export function Button({ className, variant = "primary", size = "md", block, loading, disabled, children, ...props }: Props) {
  return (
    <button
      className={buttonStyles({ variant, size, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden /> : null}
      {children}
    </button>
  );
}
