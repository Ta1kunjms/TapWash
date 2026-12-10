"use client";

import { SignOutButton } from "@/components/sign-out-button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { cn } from "@/lib/utils";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/shop", label: "Today", icon: "apps", exact: true },
  { href: "/shop/orders", label: "Orders", icon: "list-check" },
  { href: "/shop/services", label: "Services", icon: "shopping-bag" },
  { href: "/shop/dispatch", label: "Dispatch", icon: "motorcycle" },
  { href: "/shop/settings", label: "My shop", icon: "shop" },
];

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function PartnerSidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] flex-col rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft md:flex">
      <div className="mb-6 flex items-center gap-2 px-1">
        <Image src="/tapwash-logo.png" alt="" width={32} height={32} className="h-8 w-8 rounded-full" />
        <div>
          <p className="font-display text-base font-bold text-ink-900">TapWash</p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-600">Partner</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1" aria-label="Partner">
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

export function PartnerBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Partner">
      <ul className="mx-2 mb-[calc(0.5rem+env(safe-area-inset-bottom))] grid grid-cols-5 rounded-[1.6rem] border border-white bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(16,24,40,0.16)] backdrop-blur">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href, item.exact);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "tw-focus flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-bold",
                  active ? "bg-primary-50 text-primary-600" : "text-ink-400",
                )}
              >
                <FlaticonIcon name={item.icon} className="text-lg" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
