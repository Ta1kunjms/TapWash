/** Shop hours are stored as local Philippine time ("07:00:00"). */
export const SHOP_TIME_ZONE = "Asia/Manila";

export type ShopOpenStatus = "open" | "closing_soon" | "closed" | "paused";

function toMinutes(value: string | null | undefined, fallback: number) {
  if (!value) return fallback;
  const [hours, minutes] = value.split(":").map((part) => Number(part));
  if (!Number.isFinite(hours)) return fallback;
  return hours * 60 + (Number.isFinite(minutes) ? minutes : 0);
}

/** Minutes since midnight in the Philippines, regardless of server timezone. */
export function getManilaMinutesNow(now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: SHOP_TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? 0) % 24;
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? 0);
  return hour * 60 + minute;
}

export function getManilaHour(now: Date = new Date()) {
  return Math.floor(getManilaMinutesNow(now) / 60);
}

export function getShopOpenStatus(
  shop: { opening_time?: string | null; closing_time?: string | null; is_accepting_orders?: boolean | null },
  now: Date = new Date(),
): { status: ShopOpenStatus; label: string } {
  if (shop.is_accepting_orders === false) return { status: "paused", label: "Not taking orders" };

  const open = toMinutes(shop.opening_time, 7 * 60);
  const close = toMinutes(shop.closing_time, 21 * 60);
  const current = getManilaMinutesNow(now);
  const isOpen = close > open ? current >= open && current < close : current >= open || current < close;

  if (!isOpen) return { status: "closed", label: `Opens ${formatShopTime(shop.opening_time ?? "07:00")}` };
  const minutesToClose = (close - current + 24 * 60) % (24 * 60);
  if (minutesToClose <= 60) return { status: "closing_soon", label: `Closes ${formatShopTime(shop.closing_time ?? "21:00")}` };
  return { status: "open", label: "Open now" };
}

export function formatShopTime(value: string) {
  const minutes = toMinutes(value, 0);
  const hours24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const suffix = hours24 >= 12 ? "PM" : "AM";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return mins === 0 ? `${hours12} ${suffix}` : `${hours12}:${String(mins).padStart(2, "0")} ${suffix}`;
}

export function formatShopHours(opening?: string | null, closing?: string | null) {
  return `${formatShopTime(opening ?? "07:00")} – ${formatShopTime(closing ?? "21:00")}`;
}

export function getTimeOfDay(now: Date = new Date()): "morning" | "afternoon" | "evening" {
  const hour = getManilaHour(now);
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}
