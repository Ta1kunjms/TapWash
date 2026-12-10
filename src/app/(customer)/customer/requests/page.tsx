import { MobileTopBar } from "@/components/customer/mobile-chrome";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { EmptyState, LinkTabs, Notice, OrderStatusPill } from "@/components/ui/kit";
import { getCustomerDictionary } from "@/lib/i18n";
import { ACTIVE_ORDER_STATUSES, formatDateTimePH, formatOrderCode, formatPeso } from "@/lib/order-status";
import { getSelectedCustomerAddress } from "@/services/addresses";
import { getCustomerProfile, getInitials } from "@/services/customer";
import { getUnreadNotificationCount } from "@/services/notifications";
import { getMyOrders } from "@/services/orders";
import type { OrderStatus } from "@/types/domain";
import Link from "next/link";

type TabKey = "active" | "completed" | "cancelled";

export default async function CustomerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; booked?: string; orderId?: string; q?: string }>;
}) {
  const { tab, booked, orderId, q } = await searchParams;
  const selectedTab: TabKey = tab === "completed" || tab === "cancelled" ? tab : "active";

  const [orders, profile, selectedAddress, notificationCount] = await Promise.all([
    getMyOrders(),
    getCustomerProfile(),
    getSelectedCustomerAddress(),
    getUnreadNotificationCount(),
  ]);
  const dictionary = getCustomerDictionary(profile?.preferred_language ?? "en");
  const shopNameOf = (order: (typeof orders)[number]) =>
    (Array.isArray(order.laundry_shops) ? order.laundry_shops[0]?.shop_name : (order.laundry_shops as { shop_name?: string } | null)?.shop_name) ??
    dictionary.requests.laundryShopFallback;

  const search = q?.trim().toLowerCase() ?? "";
  const matchesSearch = (order: (typeof orders)[number]) =>
    !search || shopNameOf(order).toLowerCase().includes(search) || order.id.toLowerCase().startsWith(search.replace(/^tw-/, ""));

  const byTab = {
    active: orders.filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status as OrderStatus)),
    completed: orders.filter((order) => order.status === "completed"),
    cancelled: orders.filter((order) => order.status === "cancelled"),
  };
  const visible = byTab[selectedTab].filter(matchesSearch).sort((a, b) => (a.id === orderId ? -1 : b.id === orderId ? 1 : 0));

  return (
    <main className="space-y-4">
      <MobileTopBar
        searchPlaceholder={dictionary.requests.searchPlaceholder}
        searchValue={q}
        searchAction="/customer/requests"
        searchHiddenFields={{ tab: selectedTab }}
        locationLabel={selectedAddress?.address_line?.trim() || profile?.address?.trim() || dictionary.home.setLocationLabel}
        profileInitials={getInitials(profile?.first_name ?? null, profile?.surname ?? null) || "TW"}
        profileAvatarKey={profile?.avatar_key}
        notificationCount={notificationCount}
      />

      <h1 className="font-display text-2xl font-bold text-ink-900">My orders</h1>

      {booked === "1" ? <Notice tone="success" title={dictionary.requests.bookingConfirmed} /> : null}

      <LinkTabs
        active={selectedTab}
        tabs={(["active", "completed", "cancelled"] as const).map((key) => ({
          key,
          label: dictionary.requests[key],
          href: `/customer/requests?tab=${key}`,
          count: byTab[key].length,
        }))}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={selectedTab === "active" ? "shopping-basket" : "receipt"}
          title={search ? "No orders match your search" : selectedTab === "active" ? "No active orders" : `No ${selectedTab} orders yet`}
          body={selectedTab === "active" ? dictionary.requests.emptyStateBody : undefined}
          actionHref={selectedTab === "active" ? "/customer/shops" : undefined}
          actionLabel={selectedTab === "active" ? dictionary.requests.bookLaundry : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((order) => {
            const total = order.final_price ?? order.total_price;
            return (
              <li key={order.id}>
                <Link
                  href={`/customer/requests/${encodeURIComponent(order.id)}`}
                  className={`tw-focus block rounded-[var(--radius-card)] border bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift ${
                    orderId === order.id ? "border-success-500 ring-2 ring-success-100" : "border-ink-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display truncate text-base font-bold text-ink-900">{shopNameOf(order)}</p>
                      <p className="text-xs text-ink-500">{formatOrderCode(order.id)}</p>
                    </div>
                    <OrderStatusPill status={order.status} audience="customer" />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3">
                    <p className="flex items-center gap-1.5 text-xs text-ink-600">
                      <FlaticonIcon name="calendar" className="text-primary-500" />
                      Pickup {formatDateTimePH(order.pickup_date)}
                    </p>
                    <p className="font-display text-base font-bold text-primary-600">{formatPeso(total)}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
