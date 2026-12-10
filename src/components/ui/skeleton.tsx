import { cn } from "@/lib/utils";

export function Skeleton({ className = "h-5 w-full" }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-ink-200/70", className)} aria-hidden />;
}
