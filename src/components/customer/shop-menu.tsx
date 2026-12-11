"use client";

import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { formatPeso } from "@/lib/order-status";
import {
  calculateServiceEstimate,
  formatOptionPriceDelta,
  formatServiceRateLabel,
  getDefaultSelectedOptionIds,
  getServiceLoadCapacityKg,
  resolveSelectedServiceOptions,
  type PricingOptionGroup,
  type PricingService,
} from "@/lib/pricing";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export type MenuService = PricingService & {
  description: string | null;
  service_option_groups?: PricingOptionGroup[];
};

export type BasketEntry = { serviceId: string; loads: number; selectedOptionIds: string[] };

const MAX_LOADS = 20;

type Category = { key: string; label: string; icon: string };

const CATEGORIES: Array<Category & { match: RegExp }> = [
  { key: "wash", label: "Wash & fold", icon: "raindrops", match: /wash|fold|self[- ]service|dry(?!\s*clean)/i },
  { key: "dryclean", label: "Dry clean", icon: "sparkles", match: /dry\s*clean/i },
  { key: "iron", label: "Ironing", icon: "clothes-hanger", match: /iron|press|steam/i },
  { key: "special", label: "Special care", icon: "blanket", match: /./ },
];

function categorize(service: MenuService): Category {
  // Ironing and dry clean win over the generic "wash" match.
  const ordered = [CATEGORIES[2], CATEGORIES[1], CATEGORIES[0]];
  const special = /stain|linen|blanket|comforter|uniform|shoe|curtain|gown|leather/i.test(service.name);
  if (special) return CATEGORIES[3];
  return ordered.find((category) => category.match.test(service.name)) ?? CATEGORIES[3];
}

function serviceIcon(service: MenuService) {
  const name = service.name.toLowerCase();
  if (/blanket|comforter/.test(name)) return "blanket";
  if (/linen|bed/.test(name)) return "bed";
  if (/uniform/.test(name)) return "shirt-long-sleeve";
  if (/stain/.test(name)) return "soap";
  if (/iron|press/.test(name)) return "clothes-hanger";
  if (/dry\s*clean/.test(name)) return "sparkles";
  if (/dry/.test(name)) return "wind";
  return categorize(service).icon === "raindrops" ? "tshirt" : categorize(service).icon;
}

/** Rough, friendly sizing so customers don't have to know kilos. */
export function describeLoadSize(capacityKg: number) {
  const kg = Math.max(1, Math.round(capacityKg));
  return {
    kg,
    shirts: kg * 4,
    jeans: Math.max(1, Math.round(kg * 1.2)),
    towels: Math.max(1, Math.round(kg * 1.5)),
  };
}

function estimateFor(service: MenuService, loads: number, optionIds: string[], shopCapacity: number) {
  const capacity = getServiceLoadCapacityKg(service, shopCapacity);
  return calculateServiceEstimate({
    service,
    weightKg: loads * capacity,
    selectedOptionIds: optionIds,
    shopLoadCapacityKg: shopCapacity,
  });
}

function toggleOption(current: string[], group: PricingOptionGroup, optionId: string) {
  const groupIds = new Set((group.service_options ?? []).map((option) => option.id));
  if (group.selection_type === "single") {
    return [...current.filter((id) => !groupIds.has(id)), optionId];
  }
  if (current.includes(optionId)) {
    const next = current.filter((id) => id !== optionId);
    return group.is_required && next.every((id) => !groupIds.has(id)) ? current : next;
  }
  return [...current, optionId];
}

export function ShopMenu({
  shopId,
  shopName,
  shopCapacityKg,
  services,
  initialBasket,
  isPaused,
}: {
  shopId: string;
  shopName: string;
  shopCapacityKg: number;
  services: MenuService[];
  initialBasket: BasketEntry[];
  isPaused: boolean;
}) {
  const [basket, setBasket] = useState<BasketEntry[]>(() =>
    initialBasket.filter((entry) => services.some((service) => service.id === entry.serviceId)),
  );
  const [sheetServiceId, setSheetServiceId] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<string, { category: Category; services: MenuService[] }>();
    for (const service of services) {
      const category = categorize(service);
      const bucket = map.get(category.key) ?? { category, services: [] };
      bucket.services.push(service);
      map.set(category.key, bucket);
    }
    return CATEGORIES.map((category) => map.get(category.key)).filter(
      (entry): entry is { category: Category; services: MenuService[] } => Boolean(entry),
    );
  }, [services]);

  const basketLines = basket
    .map((entry) => {
      const service = services.find((item) => item.id === entry.serviceId);
      if (!service || entry.loads <= 0) return null;
      return { entry, service, estimate: estimateFor(service, entry.loads, entry.selectedOptionIds, shopCapacityKg) };
    })
    .filter((line): line is NonNullable<typeof line> => line !== null);

  const totalLoads = basketLines.reduce((sum, line) => sum + line.entry.loads, 0);
  const subtotal = basketLines.reduce((sum, line) => sum + line.estimate.subtotal, 0);

  const checkoutHref = (() => {
    const params = new URLSearchParams();
    params.set("shopId", shopId);
    const first = basketLines[0];
    if (first) {
      params.set("serviceId", first.service.id);
      params.set("weight", (first.entry.loads * first.estimate.loadCapacityKg).toFixed(1));
    }
    params.set(
      "bucket",
      JSON.stringify(basketLines.map((line) => ({
        serviceId: line.service.id,
        loads: line.entry.loads,
        selectedOptionIds: line.entry.selectedOptionIds,
      }))),
    );
    return `/customer/orders/checkout?${params.toString()}`;
  })();

  const sheetService = services.find((service) => service.id === sheetServiceId) ?? null;

  function quickAdd(service: MenuService) {
    const hasChoices = (service.service_option_groups ?? []).some((group) => (group.service_options ?? []).length > 1);
    if (hasChoices && !basket.some((entry) => entry.serviceId === service.id)) {
      setSheetServiceId(service.id);
      return;
    }
    setBasket((current) => {
      const existing = current.find((entry) => entry.serviceId === service.id);
      if (existing) {
        return current.map((entry) =>
          entry.serviceId === service.id ? { ...entry, loads: Math.min(MAX_LOADS, entry.loads + 1) } : entry,
        );
      }
      return [...current, { serviceId: service.id, loads: 1, selectedOptionIds: getDefaultSelectedOptionIds(service) }];
    });
  }

  function changeLoads(serviceId: string, delta: number) {
    setBasket((current) =>
      current
        .map((entry) => (entry.serviceId === serviceId ? { ...entry, loads: Math.max(0, Math.min(MAX_LOADS, entry.loads + delta)) } : entry))
        .filter((entry) => entry.loads > 0),
    );
  }

  if (services.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-ink-300 bg-white/70 p-5 text-center text-sm text-ink-500">
        This shop hasn&apos;t listed any services yet.
      </p>
    );
  }

  const size = describeLoadSize(shopCapacityKg);

  return (
    <section id="menu" aria-label="Services" className="scroll-mt-4">
      <div className="mb-3 flex items-center gap-2 rounded-2xl bg-primary-50 px-3 py-2.5 text-xs text-primary-800">
        <FlaticonIcon name="scale" className="text-base text-primary-600" />
        <p>
          <span className="font-bold">1 load ≈ {size.kg} kg</span> — about {size.shirts} shirts, {size.jeans} jeans or{" "}
          {size.towels} towels. The shop weighs it at pickup and you approve the final price.
        </p>
      </div>

      {grouped.length > 1 ? (
        <nav className="no-scrollbar sticky top-0 z-20 -mx-4 mb-3 flex gap-2 overflow-x-auto bg-background-app/95 px-4 py-2 backdrop-blur" aria-label="Service categories">
          {grouped.map(({ category, services: items }) => (
            <a
              key={category.key}
              href={`#cat-${category.key}`}
              className="tw-focus inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3.5 py-2 text-xs font-bold text-ink-700 shadow-sm"
            >
              <FlaticonIcon name={category.icon} className="text-primary-500" />
              {category.label}
              <span className="text-ink-400">{items.length}</span>
            </a>
          ))}
        </nav>
      ) : null}

      <div className="space-y-5">
        {grouped.map(({ category, services: items }) => (
          <div key={category.key} id={`cat-${category.key}`} className="scroll-mt-16">
            <h2 className="font-display mb-2 text-lg font-bold text-ink-900">{category.label}</h2>
            <ul className="space-y-2.5">
              {items.map((service) => {
                const entry = basket.find((item) => item.serviceId === service.id);
                const loads = entry?.loads ?? 0;
                const optionCount = (service.service_option_groups ?? []).reduce(
                  (sum, group) => sum + (group.service_options ?? []).length,
                  0,
                );
                return (
                  <li key={service.id}>
                    <div
                      className={cn(
                        "flex gap-3 rounded-[var(--radius-card)] border bg-white p-3 shadow-soft transition",
                        loads > 0 ? "border-primary-300 ring-2 ring-primary-100" : "border-ink-200",
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setSheetServiceId(service.id)}
                        className="tw-focus flex min-w-0 flex-1 items-start gap-3 rounded-xl text-left"
                        aria-label={`${service.name}, ${formatServiceRateLabel(service)}. Customize`}
                      >
                        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-xl text-primary-600">
                          <FlaticonIcon name={serviceIcon(service)} />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold leading-snug text-ink-900">{service.name}</span>
                          {service.description ? (
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink-500">{service.description}</span>
                          ) : null}
                          <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span className="font-bold text-primary-700">{formatServiceRateLabel(service)}</span>
                            {optionCount > 0 ? (
                              <span className="text-ink-400">· {optionCount} care options</span>
                            ) : null}
                          </span>
                        </span>
                      </button>
                      <div className="flex shrink-0 flex-col items-end justify-center">
                        {isPaused ? null : loads > 0 ? (
                          <LoadStepper
                            value={loads}
                            label={service.name}
                            onDecrease={() => changeLoads(service.id, -1)}
                            onIncrease={() => changeLoads(service.id, 1)}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => quickAdd(service)}
                            className="tw-focus inline-flex h-10 items-center gap-1 rounded-full bg-primary-500 px-4 text-sm font-bold text-white shadow-sm transition hover:bg-primary-600 active:scale-95"
                            aria-label={`Add ${service.name}`}
                          >
                            <FlaticonIcon name="plus" className="text-xs" />
                            Add
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {sheetService ? (
        <ServiceSheet
          key={sheetService.id}
          service={sheetService}
          shopCapacityKg={shopCapacityKg}
          isPaused={isPaused}
          existing={basket.find((entry) => entry.serviceId === sheetService.id) ?? null}
          onClose={() => setSheetServiceId(null)}
          onSave={(entry) => {
            setBasket((current) => {
              const without = current.filter((item) => item.serviceId !== entry.serviceId);
              return entry.loads > 0 ? [...without, entry] : without;
            });
            setSheetServiceId(null);
          }}
        />
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30">
        <div className="mx-auto max-w-md px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 bg-gradient-to-t from-background-app via-background-app/90 to-transparent">
          {isPaused ? (
            <p className="flex h-14 items-center justify-center rounded-2xl bg-ink-200 px-6 text-sm font-bold text-ink-600">
              {shopName} isn&apos;t taking orders right now
            </p>
          ) : totalLoads > 0 ? (
            <Link
              href={checkoutHref}
              className="tw-focus flex h-14 items-center justify-between gap-3 rounded-2xl bg-primary-600 px-4 text-white shadow-lift transition hover:bg-primary-700 active:scale-[0.99]"
            >
              <span className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg bg-white/20 px-2 text-sm font-bold">
                {totalLoads}
              </span>
              <span className="flex-1 text-left text-base font-bold">Continue to checkout</span>
              <span className="text-base font-bold">~{formatPeso(subtotal)}</span>
            </Link>
          ) : (
            <p className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-ink-200 bg-white px-4 text-sm font-semibold text-ink-500 shadow-soft">
              <FlaticonIcon name="basket-shopping-simple" className="text-primary-500" />
              Add a service to start your order
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function LoadStepper({
  value,
  label,
  onDecrease,
  onIncrease,
  size = "md",
}: {
  value: number;
  label: string;
  onDecrease: () => void;
  onIncrease: () => void;
  size?: "md" | "lg";
}) {
  const button = size === "lg" ? "h-11 w-11 text-sm" : "h-9 w-9 text-xs";
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-primary-50 p-0.5" role="group" aria-label={`${label} loads`}>
      <button type="button" onClick={onDecrease} className={cn("tw-focus inline-flex items-center justify-center rounded-full bg-white text-primary-700 shadow-sm active:scale-95", button)} aria-label={`One less load of ${label}`}>
        <FlaticonIcon name="minus" />
      </button>
      <span className={cn("min-w-7 text-center font-bold text-ink-900", size === "lg" ? "text-lg" : "text-sm")} aria-live="polite">
        {value}
      </span>
      <button type="button" onClick={onIncrease} disabled={value >= MAX_LOADS} className={cn("tw-focus inline-flex items-center justify-center rounded-full bg-primary-500 text-white shadow-sm active:scale-95 disabled:opacity-50", button)} aria-label={`One more load of ${label}`}>
        <FlaticonIcon name="plus" />
      </button>
    </div>
  );
}

function ServiceSheet({
  service,
  shopCapacityKg,
  existing,
  isPaused,
  onClose,
  onSave,
}: {
  service: MenuService;
  shopCapacityKg: number;
  existing: BasketEntry | null;
  isPaused: boolean;
  onClose: () => void;
  onSave: (entry: BasketEntry) => void;
}) {
  const [loads, setLoads] = useState(existing?.loads ?? 1);
  const [optionIds, setOptionIds] = useState<string[]>(() =>
    resolveSelectedServiceOptions(service, existing?.selectedOptionIds ?? getDefaultSelectedOptionIds(service)).map((option) => option.id),
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const estimate = estimateFor(service, Math.max(1, loads), optionIds, shopCapacityKg);
  const size = describeLoadSize(estimate.loadCapacityKg);
  const groups = service.service_option_groups ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="service-sheet-title">
      <button type="button" className="absolute inset-0 bg-ink-900/45 backdrop-blur-[2px]" aria-label="Close" onClick={onClose} />
      <div className="relative flex max-h-[88vh] w-full max-w-md flex-col rounded-t-[1.75rem] bg-white shadow-lift">
        <div className="flex items-start gap-3 border-b border-ink-100 px-5 pb-4 pt-3">
          <div className="min-w-0 flex-1">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-ink-200" />
            <h2 id="service-sheet-title" className="font-display text-xl font-bold text-ink-900">{service.name}</h2>
            <p className="mt-0.5 text-sm font-semibold text-primary-700">{formatServiceRateLabel(service)}</p>
            {service.description ? <p className="mt-1 text-sm text-ink-500">{service.description}</p> : null}
          </div>
          <button type="button" onClick={onClose} className="tw-focus mt-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-ink-100 text-ink-600" aria-label="Close">
            <FlaticonIcon name="cross-small" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-ink-900">How many loads?</p>
                <p className="text-xs text-ink-500">
                  {loads} load{loads === 1 ? "" : "s"} ≈ {(loads * size.kg).toFixed(0)} kg · about {loads * size.shirts} shirts
                </p>
              </div>
              <LoadStepper size="lg" value={loads} label={service.name} onDecrease={() => setLoads((v) => Math.max(1, v - 1))} onIncrease={() => setLoads((v) => Math.min(MAX_LOADS, v + 1))} />
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[1, 2, 3].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setLoads(count)}
                  aria-pressed={loads === count}
                  className={cn(
                    "tw-focus rounded-xl border px-2 py-2 text-left text-xs transition",
                    loads === count ? "border-primary-500 bg-primary-50 text-primary-800" : "border-ink-200 text-ink-600 hover:border-primary-200",
                  )}
                >
                  <span className="block font-bold">{count === 1 ? "Small" : count === 2 ? "Regular" : "Big"}</span>
                  <span className="block text-[11px] opacity-80">{count} load{count === 1 ? "" : "s"} · ~{count * size.kg} kg</span>
                </button>
              ))}
            </div>
          </div>

          {groups.map((group) => {
            const options = group.service_options ?? [];
            if (options.length === 0) return null;
            return (
              <fieldset key={group.id}>
                <legend className="mb-2 flex w-full items-center justify-between">
                  <span className="font-semibold text-ink-900">{group.name}</span>
                  <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[11px] font-bold text-ink-600">
                    {group.selection_type === "single" ? (group.is_required ? "Pick 1 · required" : "Pick 1") : "Optional · pick any"}
                  </span>
                </legend>
                <div className="space-y-1.5">
                  {options.map((option) => {
                    const selected = optionIds.includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role={group.selection_type === "single" ? "radio" : "checkbox"}
                        aria-checked={selected}
                        onClick={() => setOptionIds((current) => toggleOption(current, group, option.id))}
                        className={cn(
                          "tw-focus flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition",
                          selected ? "border-primary-500 bg-primary-50" : "border-ink-200 hover:border-primary-200",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex h-5 w-5 shrink-0 items-center justify-center border-2 text-[10px] text-white",
                            group.selection_type === "single" ? "rounded-full" : "rounded-md",
                            selected ? "border-primary-500 bg-primary-500" : "border-ink-300 bg-white",
                          )}
                        >
                          {selected ? <FlaticonIcon name="check" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink-900">{option.name}</span>
                          {option.description ? <span className="block text-xs text-ink-500">{option.description}</span> : null}
                        </span>
                        <span className={cn("shrink-0 text-xs font-bold", option.price_delta ? "text-ink-700" : "text-success-700")}>
                          {formatOptionPriceDelta(option)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="border-t border-ink-100 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
          {isPaused ? (
            <p className="text-center text-sm font-semibold text-ink-500">This shop isn&apos;t taking orders right now.</p>
          ) : (
            <div className="flex gap-2">
              {existing ? (
                <button
                  type="button"
                  onClick={() => onSave({ serviceId: service.id, loads: 0, selectedOptionIds: optionIds })}
                  className="tw-focus h-13 rounded-2xl border border-ink-200 px-4 text-sm font-bold text-danger-700"
                >
                  Remove
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => onSave({ serviceId: service.id, loads, selectedOptionIds: optionIds })}
                className="tw-focus flex h-13 flex-1 items-center justify-between rounded-2xl bg-primary-600 px-4 text-white shadow-lift transition hover:bg-primary-700 active:scale-[0.99]"
              >
                <span className="font-bold">{existing ? "Update basket" : "Add to basket"}</span>
                <span className="font-bold">~{formatPeso(estimate.subtotal)}</span>
              </button>
            </div>
          )}
          <p className="mt-2 text-center text-[11px] text-ink-400">Estimate. The final price follows the weight the shop records.</p>
        </div>
      </div>
    </div>
  );
}
