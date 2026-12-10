"use client";

import { SignOutButton } from "@/components/sign-out-button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: "apps", exact: true },
  { href: "/admin/orders", label: "Orders", icon: "list-check" },
  { href: "/admin/shops", label: "Shops", icon: "shop" },
  { href: "/admin/users", label: "Users", icon: "users" },
  { href: "/admin/reviews", label: "Reviews", icon: "star" },
  { href: "/admin/vouchers", label: "Vouchers", icon: "ticket" },
  { href: "/admin/offers", label: "Home offers", icon: "megaphone" },
  { href: "/admin/support", label: "Support", icon: "headset" },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft md:flex">
      <div className="mb-6 flex items-center gap-2 px-1">
        <Image src="/tapwash-logo.png" alt="" width={32} height={32} className="h-8 w-8 rounded-full" />
        <div>
          <p className="font-display text-base font-bold text-ink-900">TapWash</p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600">Admin console</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto" aria-label="Admin">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "tw-focus flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
                active ? "bg-primary-50 text-primary-700" : "text-ink-600 hover:bg-ink-50",
              )}
            >
              <FlaticonIcon name={item.icon} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <SignOutButton />
    </aside>
  );
}

export function AdminTopNav() {
  const pathname = usePathname();
  return (
    <div className="space-y-2 md:hidden">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-bold text-ink-900">TapWash Admin</p>
        <SignOutButton compact />
      </div>
      <nav
        className="no-scrollbar flex gap-1.5 overflow-x-auto rounded-2xl border border-ink-200 bg-white p-1.5 shadow-soft"
        aria-label="Admin"
      >
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "tw-focus flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap",
                active ? "bg-primary-50 text-primary-700" : "text-ink-500",
              )}
            >
              <FlaticonIcon name={item.icon} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
