"use client";

import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { getCustomerDictionary, normalizeLocale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

function readLocaleCookie() {
  if (typeof document === "undefined") return normalizeLocale(undefined);
  const value = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("tapwash.locale="))
    ?.split("=")[1];
  return normalizeLocale(value);
}

export function BottomNav() {
  const pathname = usePathname();
  const [locale] = useState(readLocaleCookie);
  const nav = getCustomerDictionary(locale).navigation;

  const items = [
    { href: "/customer", label: nav.home, icon: "home", match: (path: string) => path === "/customer" },
    { href: "/customer/shops", label: nav.explore ?? "Explore", icon: "search", match: (path: string) => path.startsWith("/customer/shops") },
    {
      href: "/customer/requests",
      label: nav.requests,
      icon: "receipt",
      match: (path: string) => path.startsWith("/customer/requests") || path.startsWith("/customer/orders"),
    },
    { href: "/customer/favorites", label: nav.favorites, icon: "heart", match: (path: string) => path.startsWith("/customer/favorites") },
    {
      href: "/customer/settings",
      label: nav.settings,
      icon: "user",
      match: (path: string) => path.startsWith("/customer/settings") || path.startsWith("/customer/notifications"),
    },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40" aria-label="Main">
      <div className="mx-auto w-full max-w-md px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        <ul className="grid grid-cols-5 rounded-[1.6rem] border border-white/80 bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(16,24,40,0.16)] backdrop-blur">
          {items.map((item) => {
            const active = item.match(pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "tw-focus flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-bold transition",
                    active ? "bg-primary-50 text-primary-600" : "text-ink-400 hover:text-ink-600",
                  )}
                >
                  <FlaticonIcon name={item.icon} className={cn("text-lg transition", active && "scale-110")} />
                  <span className="max-w-full truncate px-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
