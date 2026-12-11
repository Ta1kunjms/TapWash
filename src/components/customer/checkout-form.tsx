"use client";

import { AddressAutocomplete } from "@/components/customer/address-autocomplete";
import { CheckoutMapPreviewSection } from "@/components/customer/checkout-map-preview-section";
import { CheckoutPaymentSection } from "@/components/customer/checkout-payment-section";
import { Button } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import {
  calculateServiceEstimate,
  getDefaultSelectedOptionIds,
  getEstimatedLoadCount,
  getServiceLoadCapacityKg,
  resolveSelectedServiceOptions,
  type PricingOptionGroup,
  type PricingService,
} from "@/lib/pricing";
import { Input } from "@/components/ui/input";
import type { CustomerPaymentPreference } from "@/types/domain";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type PaymentMethod = "cod" | "gcash" | "card";
type VoucherStatus = "idle" | "applied" | "invalid" | "error";
type RoutePoint = { lat: number; lng: number };

type ShopService = PricingService & {
  service_option_groups?: PricingOptionGroup[];
};

type ShopItem = {
  id: string;
  shop_name: string;
  location: string;
  starting_price: number;
  load_capacity_kg: number;
  services: ShopService[];
};

export type CheckoutFormProps = {
  shops: ShopItem[];
  initialShopId?: string;
  initialServiceId?: string;
  initialWeight?: number;
  initialBucket?: CheckoutBucketSelection[];
  initialPromoCode?: string;
  initialSelectedAddress?: {
    addressLine: string;
    lat: number;
    lng: number;
  } | null;
  initialSavedAddresses?: string[];
  initialContactPhone?: string;
  initialPaymentMethod?: PaymentMethod;
  initialPaymentPreferences?: CustomerPaymentPreference[];
};

type CheckoutBucketSelection = {
  serviceId: string;
  loads: number;
  selectedOptionIds?: string[];
};

type CheckoutBucketEstimate = {
  serviceId: string;
  service: ShopService;
  loads: number;
  weightKg: number;
  loadCapacityKg: number;
  selectedOptionIds: string[];
  estimate: ReturnType<typeof calculateServiceEstimate>;
};

const SAVED_ADDRESSES_KEY = "tapwash.savedAddresses";

export function CheckoutForm({
  shops,
  initialShopId,
  initialServiceId,
  initialWeight,
  initialBucket,
  initialPromoCode,
  initialSelectedAddress,
  initialSavedAddresses,
  initialContactPhone,
  initialPaymentMethod,
  initialPaymentPreferences = [],
}: CheckoutFormProps) {
  const router = useRouter();
  const selectedShop = useMemo(
    () => shops.find((shop) => shop.id === initialShopId) ?? shops[0],
    [initialShopId, shops],
  );
  const initialBucketSelections = useMemo(
    () => normalizeBucketSelections(selectedShop?.services ?? [], initialBucket, initialServiceId, initialWeight, selectedShop?.load_capacity_kg),
    [initialBucket, initialServiceId, initialWeight, selectedShop?.load_capacity_kg, selectedShop?.services],
  );
  const fallbackServiceId = initialBucketSelections[0]?.serviceId ?? "";
  const defaultActiveServiceId = initialBucketSelections.some((selection) => selection.serviceId === initialServiceId)
    ? (initialServiceId ?? "")
    : fallbackServiceId;
  const initialDraft = readCheckoutDraft(initialShopId ?? "", defaultActiveServiceId);
  const [activeServiceId] = useState<string>(() => initialDraft?.activeServiceId ?? defaultActiveServiceId);
  const selectedService = useMemo(() => {
    const services = selectedShop?.services ?? [];
    if (services.some((service) => service.id === activeServiceId)) {
      return services.find((service) => service.id === activeServiceId) ?? null;
    }

    return services.find((service) => service.id === fallbackServiceId) ?? null;
  }, [activeServiceId, fallbackServiceId, selectedShop]);
  const [selectedOptionIdsByService] = useState<Record<string, string[]>>(() =>
    buildInitialSelectedOptionIdsByService(initialBucketSelections, selectedShop?.services ?? [], initialDraft),
  );

  const [pickupAddress, setPickupAddress] = useState(() => initialDraft?.pickupAddress ?? initialSelectedAddress?.addressLine ?? "");
  const [pickupAddressValid, setPickupAddressValid] = useState<boolean>(
    () => Boolean(initialSelectedAddress?.lat && initialSelectedAddress?.lng)
  );
  const [dropoffAddress, setDropoffAddress] = useState(() => initialDraft?.dropoffAddress ?? initialSelectedAddress?.addressLine ?? "");
  const [dropoffAddressValid, setDropoffAddressValid] = useState<boolean>(
    () => Boolean(initialSelectedAddress?.lat && initialSelectedAddress?.lng)
  );
  const [pickupDate, setPickupDate] = useState(() => initialDraft?.pickupDate ?? getDefaultPickupDateTime());
  const [deliveryDate, setDeliveryDate] = useState(() => initialDraft?.deliveryDate ?? getDefaultDeliveryDateTime());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => initialDraft?.paymentMethod ?? initialPaymentMethod ?? "cod");
  const [promoCode, setPromoCode] = useState(() => initialDraft?.promoCode ?? initialPromoCode ?? "");
  const [contactPhone, setContactPhone] = useState(() => initialDraft?.contactPhone ?? initialContactPhone ?? "");
  const [deliveryInstructions, setDeliveryInstructions] = useState(() => initialDraft?.deliveryInstructions ?? "");
  const [riderNotes, setRiderNotes] = useState(() => initialDraft?.riderNotes ?? "");
  const [deliveryFee, setDeliveryFee] = useState<number>(49);
  const [tipAmount, setTipAmount] = useState<number>(() => initialDraft?.tipAmount ?? 0);
  const [customTip, setCustomTip] = useState(() => initialDraft?.customTip ?? "");
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [etaMin, setEtaMin] = useState<number | null>(null);
  const [etaMax, setEtaMax] = useState<number | null>(null);
  const [quotedSignature, setQuotedSignature] = useState<string | null>(null);
  const [quoteErrorSignature, setQuoteErrorSignature] = useState<string | null>(null);
  const [quoteErrorMessage, setQuoteErrorMessage] = useState<string | null>(null);
  const [pickupLat, setPickupLat] = useState<number | null>(initialSelectedAddress?.lat ?? null);
  const [pickupLng, setPickupLng] = useState<number | null>(initialSelectedAddress?.lng ?? null);
  const [dropoffLat, setDropoffLat] = useState<number | null>(initialSelectedAddress?.lat ?? null);
  const [dropoffLng, setDropoffLng] = useState<number | null>(initialSelectedAddress?.lng ?? null);
  const [shopLat, setShopLat] = useState<number | null>(null);
  const [shopLng, setShopLng] = useState<number | null>(null);
  const [, setRoutePath] = useState<RoutePoint[]>([]);
  const [shopToPickupPath, setShopToPickupPath] = useState<RoutePoint[]>([]);
  const [shopToPickupDistanceKm, setShopToPickupDistanceKm] = useState<number | null>(null);
  const [quoteRetryToken, setQuoteRetryToken] = useState(0);
  const [savedAddresses] = useState<string[]>(() =>
    uniqueAddresses([...(initialSavedAddresses ?? []), ...loadSavedAddressesFromStorage()]),
  );
  const [addressMenuOpen, setAddressMenuOpen] = useState(false);
  const [showManualAddressFields, setShowManualAddressFields] = useState(
    () => !initialSelectedAddress && (initialSavedAddresses?.length ?? 0) === 0,
  );
  const [useSameDropoff, setUseSameDropoff] = useState<boolean>(
    () => initialDraft?.useSameDropoff ?? true,
  );
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<"pickup" | "delivery" | null>(null);
  const [promoDiscount, setPromoDiscount] = useState<number>(0);
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(() => {
    const fromDraft = initialDraft?.promoCode?.trim().toUpperCase();
    return fromDraft ? fromDraft : null;
  });
  const [resolvedPromoCode, setResolvedPromoCode] = useState<string | null>(null);
  const [isApplyingVoucher, setIsApplyingVoucher] = useState(false);
  const [voucherStatus, setVoucherStatus] = useState<VoucherStatus>("idle");
  const [voucherMessage, setVoucherMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const selectableAddresses = useMemo(
    () => uniqueAddresses([pickupAddress, dropoffAddress, ...savedAddresses]),
    [dropoffAddress, pickupAddress, savedAddresses],
  );
  const normalizedContactPhone = useMemo(() => normalizePhilippinePhone(contactPhone), [contactPhone]);
  const customerShopDistanceKm = useMemo(() => {
    if (pickupLat === null || pickupLng === null || shopLat === null || shopLng === null) {
      return null;
    }

    return haversineDistanceKm({ lat: pickupLat, lng: pickupLng }, { lat: shopLat, lng: shopLng });
  }, [pickupLat, pickupLng, shopLat, shopLng]);

  const bucketEstimates = useMemo(
    () =>
      initialBucketSelections
        .map((selection) => {
          const service = (selectedShop?.services ?? []).find((entry) => entry.id === selection.serviceId);
          if (!service) {
            return null;
          }

          const loadCapacityKg = getServiceLoadCapacityKg(service, selectedShop?.load_capacity_kg);
          const weightKg = estimateWeightFromLoads(selection.loads, loadCapacityKg);
          const requestedOptionIds = selectedOptionIdsByService[service.id] ?? getDefaultSelectedOptionIds(service);
          const normalizedOptionIds = resolveSelectedServiceOptions(service, requestedOptionIds).map((option) => option.id);

          return {
            serviceId: service.id,
            service,
            loads: selection.loads,
            weightKg,
            loadCapacityKg,
            selectedOptionIds: normalizedOptionIds,
            estimate: calculateServiceEstimate({
              service,
              weightKg,
              selectedOptionIds: normalizedOptionIds,
              shopLoadCapacityKg: selectedShop?.load_capacity_kg,
            }),
          } satisfies CheckoutBucketEstimate;
        })
        .filter((entry): entry is CheckoutBucketEstimate => entry !== null),
    [initialBucketSelections, selectedOptionIdsByService, selectedShop?.load_capacity_kg, selectedShop?.services],
  );
  const bookingParams = new URLSearchParams();
  if (selectedShop?.id) {
    bookingParams.set("shopId", selectedShop.id);
  }
  if (selectedService?.id) {
    bookingParams.set("serviceId", selectedService.id);
  }
  if (initialBucketSelections.length > 0) {
    bookingParams.set("bucket", JSON.stringify(initialBucketSelections));
  }
  const bookingHref = `/customer/orders/new?${bookingParams.toString()}`;

  const canRequestQuote = Boolean(
    pickupAddress.trim().length >= 5 &&
    dropoffAddress.trim().length >= 5 &&
    pickupAddressValid &&
    dropoffAddressValid &&
    selectedShop?.location?.trim().length
  );
  const quoteSignature = `${selectedShop?.location ?? ""}|${pickupAddress.trim()}|${dropoffAddress.trim()}|${pickupLat ?? ""},${pickupLng ?? ""}|${dropoffLat ?? ""},${dropoffLng ?? ""}`;
  const hasRouteQuote = Boolean(
    canRequestQuote && quotedSignature === quoteSignature && distanceKm !== null && etaMin !== null && etaMax !== null,
  );
  const hasQuoteError = Boolean(canRequestQuote && quoteErrorSignature === quoteSignature && !hasRouteQuote);
  const isQuoteLoading = Boolean(canRequestQuote && !hasRouteQuote && !hasQuoteError);

  const subtotal = Number(bucketEstimates.reduce((sum, entry) => sum + entry.estimate.subtotal, 0).toFixed(2));
  const totalWeight = Number(bucketEstimates.reduce((sum, entry) => sum + entry.weightKg, 0).toFixed(1));
  const totalBeforeDiscount = Number((subtotal + deliveryFee + tipAmount).toFixed(2));
  const total = Number(Math.max(0, totalBeforeDiscount - promoDiscount).toFixed(2));
  const effectiveScheduleMode = scheduleMode ?? "pickup";
  const scheduleDateTime = effectiveScheduleMode === "pickup" ? pickupDate : deliveryDate;
  const scheduleDateValue = extractDatePart(scheduleDateTime) || getTodayDate();
  const scheduleTimeValue = extractTimePart(scheduleDateTime) || (effectiveScheduleMode === "pickup" ? "08:00" : "09:00");
  const scheduleMinimumDateTime =
    effectiveScheduleMode === "pickup" ? toLocalDateTimeInputValue(new Date()) : pickupDate;
  const isCheckoutReady = Boolean(
    selectedShop?.id &&
      bucketEstimates.length > 0 &&
      normalizedContactPhone &&
      pickupAddress.trim() &&
      dropoffAddress.trim() &&
      pickupDate &&
      deliveryDate &&
      hasRouteQuote,
  );

  const checkoutBlocker = !pickupAddress.trim() || !pickupAddressValid
    ? "Add your pickup address"
    : !useSameDropoff && (!dropoffAddress.trim() || !dropoffAddressValid)
      ? "Add the return address"
      : !normalizedContactPhone
        ? "Add your mobile number"
        : isQuoteLoading
          ? "Calculating delivery fee…"
          : hasQuoteError
            ? "Delivery fee unavailable — retry above"
            : null;

  const handleSubmit = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isCheckoutReady || isSubmitting) {
      return;
    }

    setIsSubmitting(true);

    try {
      const formData = new FormData(event.currentTarget);
      const response = await fetch("/api/orders/checkout", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json() as { redirectTo?: string };

      if (payload.redirectTo) {
        router.push(payload.redirectTo);
        router.refresh();
        return;
      }

      router.push("/customer/orders/checkout?error=Unable+to+create+booking.+Please+review+your+details+and+try+again.");
      router.refresh();
    } catch {
      router.push("/customer/orders/checkout?error=Unable+to+create+booking.+Please+review+your+details+and+try+again.");
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }, [isCheckoutReady, isSubmitting, router]);

  const handleScheduleDateChange = useCallback((nextDate: string) => {
    const mode = scheduleMode ?? "pickup";

    if (mode === "pickup") {
      const fallbackTime = extractTimePart(pickupDate) || "08:00";
      const nextPickupDate = composeDateTime(nextDate, fallbackTime);
      setPickupDate(nextPickupDate);
      setDeliveryDate((currentDelivery) => ensureDeliveryAfterPickup(nextPickupDate, currentDelivery));
      return;
    }

    const fallbackTime = extractTimePart(deliveryDate) || "09:00";
    setDeliveryDate(ensureDeliveryAfterPickup(pickupDate, composeDateTime(nextDate, fallbackTime)));
  }, [deliveryDate, pickupDate, scheduleMode]);

  const handleScheduleTimeChange = useCallback((nextTime: string) => {
    const mode = scheduleMode ?? "pickup";

    if (mode === "pickup") {
      const fallbackDate = extractDatePart(pickupDate) || getTodayDate();
      const nextPickupDate = composeDateTime(fallbackDate, nextTime);
      setPickupDate(nextPickupDate);
      setDeliveryDate((currentDelivery) => ensureDeliveryAfterPickup(nextPickupDate, currentDelivery));
      return;
    }

    const fallbackDate = extractDatePart(deliveryDate) || getTodayDate();
    setDeliveryDate(ensureDeliveryAfterPickup(pickupDate, composeDateTime(fallbackDate, nextTime)));
  }, [deliveryDate, pickupDate, scheduleMode]);

  const estimateVoucher = useCallback(async (code: string) => {
    const response = await fetch("/api/vouchers/estimate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code,
        subtotal,
      }),
    });

    if (!response.ok) {
      throw new Error("Voucher estimate failed");
    }

    const result = (await response.json()) as { promoCode: string | null; discount: number };
    return {
      promoCode: result.promoCode,
      discount: Number((result.discount ?? 0).toFixed(2)),
    };
  }, [subtotal]);

  async function handleApplyVoucher() {
    const normalizedPromoCode = promoCode.trim().toUpperCase();

    if (!normalizedPromoCode) {
      setPromoDiscount(0);
      setResolvedPromoCode(null);
      setAppliedPromoCode(null);
      setVoucherStatus("idle");
      setVoucherMessage(null);
      return;
    }

    setIsApplyingVoucher(true);
    setVoucherStatus("idle");
    setVoucherMessage("Applying voucher...");

    try {
      const result = await estimateVoucher(normalizedPromoCode);

      if (!result.promoCode || result.discount <= 0) {
        setPromoDiscount(0);
        setResolvedPromoCode(null);
        setAppliedPromoCode(null);
        setVoucherStatus("invalid");
        setVoucherMessage("Voucher is not eligible for this order.");
        return;
      }

      setPromoCode(result.promoCode);
      setPromoDiscount(result.discount);
      setResolvedPromoCode(result.promoCode);
      setAppliedPromoCode(result.promoCode);
      setVoucherStatus("applied");
      setVoucherMessage(`${result.promoCode} applied: -${formatCurrency(result.discount)}`);
    } catch {
      setPromoDiscount(0);
      setResolvedPromoCode(null);
      setAppliedPromoCode(null);
      setVoucherStatus("error");
      setVoucherMessage("Could not apply voucher right now. Please try again.");
    } finally {
      setIsApplyingVoucher(false);
    }
  }

  useEffect(() => {
    if (!appliedPromoCode) {
      return;
    }

    let isActive = true;

    void (async () => {
      try {
        const result = await estimateVoucher(appliedPromoCode);
        if (!isActive) return;

        if (!result.promoCode || result.discount <= 0) {
          setPromoDiscount(0);
          setResolvedPromoCode(null);
          setAppliedPromoCode(null);
          setVoucherStatus("invalid");
          setVoucherMessage("Applied voucher is no longer eligible for this total.");
          return;
        }

        setPromoDiscount(result.discount);
        setResolvedPromoCode(result.promoCode);
        setVoucherStatus("applied");
        setVoucherMessage(`${result.promoCode} applied: -${formatCurrency(result.discount)}`);
      } catch {
        if (!isActive) return;
        setVoucherStatus("error");
        setVoucherMessage("Could not refresh voucher discount.");
      }
    })();

    return () => {
      isActive = false;
    };
  }, [appliedPromoCode, estimateVoucher]);

  useEffect(() => {
    if (!canRequestQuote) {
      setQuoteErrorSignature(null);
      setQuoteErrorMessage(null);
      setShopLat(null);
      setShopLng(null);
      setRoutePath([]);
      setShopToPickupPath([]);
      setShopToPickupDistanceKm(null);
    }
  }, [canRequestQuote]);

  useEffect(() => {
    if (!canRequestQuote) return;

    let isActive = true;
    const currentSignature = quoteSignature;

    const timeoutId = setTimeout(async () => {
      try {
        const maxAttempts = 3;
        let attempt = 0;
        let result: {
          fee: number;
          etaMin: number;
          etaMax: number;
          distanceKm: number;
          pickup: { lat: number; lng: number };
          dropoff: { lat: number; lng: number };
          shop: { lat: number; lng: number };
          routePath: RoutePoint[];
          shopToPickupPath: RoutePoint[];
          shopToPickupDistanceKm: number | null;
        } | null = null;

        while (attempt < maxAttempts && isActive) {
          attempt += 1;

          try {
            const response = await fetch("/api/maps/quote", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                pickupAddress,
                dropoffAddress,
                shopLocation: selectedShop?.location,
                shopId: selectedShop?.id,
                pickupLat,
                pickupLng,
                dropoffLat,
                dropoffLng,
                pickupDate,
                deliveryDate,
              }),
            });

            if (response.ok) {
              result = (await response.json()) as {
                fee: number;
                etaMin: number;
                etaMax: number;
                distanceKm: number;
                pickup: { lat: number; lng: number };
                dropoff: { lat: number; lng: number };
                shop: { lat: number; lng: number };
                routePath: RoutePoint[];
                shopToPickupPath: RoutePoint[];
                shopToPickupDistanceKm: number | null;
              };
              break;
            }

            // Avoid retrying deterministic client-side errors except rate limits.
            if (response.status >= 400 && response.status < 500 && response.status !== 429) {
              const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
              if (isActive) {
                setQuoteErrorMessage(errorBody?.error ?? "Please verify the selected addresses and try again.");
              }
              break;
            }

            if (response.status >= 500 && response.status !== 429) {
              const errorBody = (await response.json().catch(() => null)) as { error?: string } | null;
              if (isActive) {
                setQuoteErrorMessage(errorBody?.error ?? "Quote service is temporarily unavailable. Please try again.");
              }
            }
          } catch {
            // Retry transient network failures below.
          }

          if (attempt < maxAttempts && isActive) {
            await sleep(attempt * 400);
          }
        }

        if (!isActive || !result) {
          if (isActive) {
            setQuoteErrorSignature(currentSignature);
            setQuotedSignature(null);
            setDistanceKm(null);
            setEtaMin(null);
            setEtaMax(null);
            setShopLat(null);
            setShopLng(null);
            setRoutePath([]);
            setShopToPickupPath([]);
            setShopToPickupDistanceKm(null);
            setQuoteErrorMessage((current) => current ?? "Unable to calculate delivery fee. Please refine your addresses.");
          }
          return;
        }

        setDeliveryFee(result.fee);
        setEtaMin(result.etaMin);
        setEtaMax(result.etaMax);
        setDistanceKm(result.distanceKm);
        setPickupLat(result.pickup.lat);
        setPickupLng(result.pickup.lng);
        setDropoffLat(result.dropoff.lat);
        setDropoffLng(result.dropoff.lng);
        setShopLat(result.shop.lat);
        setShopLng(result.shop.lng);
        setRoutePath(Array.isArray(result.routePath) ? result.routePath : []);
        setShopToPickupPath(Array.isArray(result.shopToPickupPath) ? result.shopToPickupPath : []);
        setShopToPickupDistanceKm(
          typeof result.shopToPickupDistanceKm === "number" ? result.shopToPickupDistanceKm : null,
        );
        setQuotedSignature(currentSignature);
        setQuoteErrorSignature(null);
        setQuoteErrorMessage(null);
      } catch {
        if (isActive) {
          setQuoteErrorSignature(currentSignature);
          setQuotedSignature(null);
          setDistanceKm(null);
          setEtaMin(null);
          setEtaMax(null);
          setShopLat(null);
          setShopLng(null);
          setRoutePath([]);
          setShopToPickupPath([]);
          setShopToPickupDistanceKm(null);
          setQuoteErrorMessage("Unable to calculate delivery fee. Please refine your addresses.");
        }
      }
    }, 450);

    return () => {
      isActive = false;
      clearTimeout(timeoutId);
    };
  }, [
    canRequestQuote,
    deliveryDate,
    dropoffAddress,
    dropoffLat,
    dropoffLng,
    pickupAddress,
    pickupDate,
    pickupLat,
    pickupLng,
    quoteRetryToken,
    quoteSignature,
    selectedShop?.id,
    selectedShop?.location,
  ]);

  useEffect(() => {
    if (!useSameDropoff) return;

    setDropoffAddress(pickupAddress);
    setDropoffLat(pickupLat);
    setDropoffLng(pickupLng);
    setDropoffAddressValid(pickupAddressValid);
  }, [pickupAddress, pickupAddressValid, pickupLat, pickupLng, useSameDropoff]);

  useEffect(() => {
    if (!selectedShop?.id || !selectedService?.id || typeof window === "undefined") return;

    window.localStorage.setItem(
      getCheckoutDraftKey(selectedShop.id, selectedService.id),
      JSON.stringify({
        activeServiceId: selectedService.id,
        pickupAddress,
        dropoffAddress,
        pickupDate,
        deliveryDate,
        paymentMethod,
        promoCode,
        selectedOptionIdsByService,
        contactPhone,
        deliveryInstructions,
        riderNotes,
        tipAmount,
        customTip,
        useSameDropoff,
      }),
    );
  }, [
    contactPhone,
    customTip,
    deliveryDate,
    deliveryInstructions,
    dropoffAddress,
    paymentMethod,
    pickupAddress,
    pickupDate,
    promoCode,
    riderNotes,
    selectedOptionIdsByService,
    selectedService?.id,
    selectedShop?.id,
    tipAmount,
    useSameDropoff,
  ]);

  useEffect(() => {
    const onLocationUpdated = (event: Event) => {
      const custom = event as CustomEvent<{
        addressLine?: string;
        label?: string;
        lat?: number;
        lng?: number;
        cleared?: boolean;
      }>;

      if (custom.detail?.cleared) {
        setPickupAddress("");
        if (useSameDropoff) {
          setDropoffAddress("");
        }
        setPickupLat(null);
        setPickupLng(null);
        if (useSameDropoff) {
          setDropoffLat(null);
          setDropoffLng(null);
        }
        return;
      }

      const nextAddress = custom.detail?.addressLine?.trim() || custom.detail?.label?.trim() || "";
      if (!nextAddress) return;

      setPickupAddress(nextAddress);
      if (useSameDropoff) {
        setDropoffAddress(nextAddress);
      }
      setPickupAddressValid(nextAddress.length >= 5);
      if (useSameDropoff) {
        setDropoffAddressValid(nextAddress.length >= 5);
      }

      if (typeof custom.detail?.lat === "number" && typeof custom.detail?.lng === "number") {
        setPickupLat(custom.detail.lat);
        setPickupLng(custom.detail.lng);
        if (useSameDropoff) {
          setDropoffLat(custom.detail.lat);
          setDropoffLng(custom.detail.lng);
        }
        setPickupAddressValid(true);
        if (useSameDropoff) {
          setDropoffAddressValid(true);
        }
      }
    };

    window.addEventListener("tapwash:location-updated", onLocationUpdated as EventListener);
    return () => window.removeEventListener("tapwash:location-updated", onLocationUpdated as EventListener);
  }, [useSameDropoff]);

  if (!selectedShop || bucketEstimates.length === 0 || !selectedService) {
    return (
      <section className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-6 text-center shadow-soft">
        <p className="font-display text-lg font-bold text-ink-900">Your basket is empty</p>
        <p className="mt-1 text-sm text-ink-500">Pick a laundromat and add a service to continue.</p>
        <Link href={bookingHref} className="mt-4 inline-flex rounded-full bg-primary-500 px-5 py-2.5 text-sm font-bold text-white">
          Browse laundromats
        </Link>
      </section>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 pb-44">
      <header className="flex items-center gap-3 pt-1">
        <Link
          href={bookingHref}
          className="tw-focus inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm"
          aria-label="Back to the menu"
        >
          <FlaticonIcon name="angle-small-left" className="rtl-flip text-xl" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold text-ink-900">Checkout</h1>
          <p className="truncate text-sm text-ink-500">{selectedShop.shop_name}</p>
        </div>
      </header>

      <CheckoutCard
        step={1}
        title="Your order"
        action={
          <Link href={bookingHref} className="tw-focus rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700">
            Edit
          </Link>
        }
      >
        <ul className="divide-y divide-ink-100">
          {bucketEstimates.map((entry) => {
            return (
              <li key={entry.serviceId} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">
                    {entry.loads}× {entry.service.name}
                  </p>
                  <p className="truncate text-xs text-ink-500">
                    {entry.estimate.selectedOptions.map((option) => option.name).join(" · ") || "Standard care"}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold text-ink-900">{formatCurrency(entry.estimate.subtotal)}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-primary-50 px-3 py-2 text-xs text-primary-800">
          <FlaticonIcon name="scale" className="mt-0.5" />
          About {totalWeight.toFixed(0)} kg. The shop weighs your laundry at pickup and you approve the final price before washing.
        </p>
      </CheckoutCard>

      <CheckoutCard step={2} title="Pickup address">
        {pickupAddress && !showManualAddressFields ? (
          <div className="flex items-start gap-3 rounded-2xl border border-ink-200 bg-ink-50 p-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm">
              <FlaticonIcon name="marker" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink-900">{pickupAddress}</p>
              <p className="text-xs text-ink-500">{useSameDropoff ? "We’ll pick up and return here" : "Pickup only"}</p>
            </div>
            <button
              type="button"
              onClick={() => setAddressMenuOpen((current) => !current)}
              className="tw-focus shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-primary-700 shadow-sm"
            >
              {addressMenuOpen ? "Close" : "Change"}
            </button>
          </div>
        ) : null}

        {addressMenuOpen ? (
          <div className="mt-2 space-y-1.5">
            {selectableAddresses.map((address) => (
              <button
                key={address}
                type="button"
                onClick={() => {
                  setPickupAddress(address);
                  setPickupLat(null);
                  setPickupLng(null);
                  setPickupAddressValid(true);
                  if (useSameDropoff) {
                    setDropoffAddress(address);
                    setDropoffLat(null);
                    setDropoffLng(null);
                    setDropoffAddressValid(true);
                  }
                  setAddressMenuOpen(false);
                  setShowManualAddressFields(false);
                }}
                className={cn(
                  "tw-focus flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                  address === pickupAddress ? "border-primary-400 bg-primary-50 font-semibold text-primary-800" : "border-ink-200 bg-white text-ink-700 hover:border-primary-200",
                )}
              >
                <FlaticonIcon name="marker" className="text-ink-400" />
                <span className="truncate">{address}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setShowManualAddressFields(true);
                setAddressMenuOpen(false);
              }}
              className="tw-focus flex w-full items-center gap-2 rounded-xl border border-dashed border-primary-300 px-3 py-2.5 text-sm font-semibold text-primary-700"
            >
              <FlaticonIcon name="plus" className="text-xs" /> Use a new address
            </button>
          </div>
        ) : null}

        {showManualAddressFields || !pickupAddress ? (
          <div className="space-y-1.5">
            <AddressAutocomplete
              label="Where should the rider pick up?"
              name="pickupAddress"
              placeholder="House no., street, barangay"
              value={pickupAddress}
              onValueChange={(val) => {
                setPickupAddress(val);
                setPickupLat(null);
                setPickupLng(null);
                setPickupAddressValid(false);
              }}
              onCoordinateSelect={(coordinates) => {
                setPickupLat(coordinates?.lat ?? null);
                setPickupLng(coordinates?.lng ?? null);
                setPickupAddressValid(!!coordinates && typeof coordinates.lat === "number" && typeof coordinates.lng === "number");
                if (coordinates) setShowManualAddressFields(false);
              }}
            />
            <p className={cn("text-xs", pickupAddress && !pickupAddressValid ? "text-danger-700" : "text-ink-500")}>
              {pickupAddress && !pickupAddressValid
                ? "Pick one of the suggestions so we can work out the delivery fee."
                : "Start typing, then pick your address from the list."}
            </p>
          </div>
        ) : null}

        <label className="mt-3 flex items-center gap-2 text-sm font-medium text-ink-700">
          <input
            type="checkbox"
            checked={!useSameDropoff}
            onChange={(event) => {
              if (event.target.checked) {
                setUseSameDropoff(false);
                if (dropoffAddress.trim().length === 0 || dropoffAddress === pickupAddress) {
                  setDropoffAddress("");
                  setDropoffLat(null);
                  setDropoffLng(null);
                  setDropoffAddressValid(false);
                }
              } else {
                setUseSameDropoff(true);
                setDropoffAddress(pickupAddress);
                setDropoffLat(pickupLat);
                setDropoffLng(pickupLng);
                setDropoffAddressValid(pickupAddressValid);
              }
            }}
            className="h-4 w-4 accent-primary-500"
          />
          Return my laundry to a different address
        </label>

        {!useSameDropoff ? (
          <div className="mt-2 space-y-1.5">
            <AddressAutocomplete
              label="Return address"
              name="dropoffAddress"
              placeholder="Where should we deliver it back?"
              value={dropoffAddress}
              onValueChange={(val) => {
                setDropoffAddress(val);
                setDropoffLat(null);
                setDropoffLng(null);
                setDropoffAddressValid(false);
              }}
              onCoordinateSelect={(coordinates) => {
                setDropoffLat(coordinates?.lat ?? null);
                setDropoffLng(coordinates?.lng ?? null);
                setDropoffAddressValid(!!coordinates && typeof coordinates.lat === "number" && typeof coordinates.lng === "number");
              }}
            />
            {dropoffAddress && !dropoffAddressValid ? (
              <p className="text-xs text-danger-700">Pick one of the suggestions for the return address.</p>
            ) : null}
          </div>
        ) : null}

        <label className="mt-3 block">
          <span className="text-xs font-semibold text-ink-700">Mobile number for the rider</span>
          <Input
            value={contactPhone}
            onChange={(event) => setContactPhone(sanitizePhoneInput(event.target.value))}
            placeholder="09XX XXX XXXX"
            inputMode="tel"
            autoComplete="tel"
            aria-invalid={Boolean(contactPhone && !normalizedContactPhone)}
            className="mt-1.5"
          />
          {contactPhone && !normalizedContactPhone ? (
            <span className="mt-1 block text-xs text-danger-700">Enter a valid PH mobile number, like 0917 123 4567.</span>
          ) : null}
        </label>

        <div className="mt-3 rounded-2xl border border-ink-200 bg-white p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FlaticonIcon name="motorcycle" className="text-primary-600" />
              <div>
                <p className="text-sm font-semibold text-ink-900">Pickup & delivery fee</p>
                <p className="text-xs text-ink-500">
                  {isQuoteLoading
                    ? "Calculating…"
                    : distanceKm !== null
                      ? `${distanceKm.toFixed(1)} km round trip${etaMin !== null && etaMax !== null ? ` · rider ${etaMin}–${etaMax} min` : ""}`
                      : "Shown once your address is set"}
                </p>
              </div>
            </div>
            <span className="text-sm font-bold text-ink-900">{canRequestQuote ? formatCurrency(deliveryFee) : "—"}</span>
          </div>
          {hasQuoteError ? (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-danger-50 px-3 py-2">
              <p className="text-xs text-danger-700">{quoteErrorMessage ?? "We couldn't work out the fee. Check your address."}</p>
              <button
                type="button"
                onClick={() => setQuoteRetryToken((current) => current + 1)}
                className="tw-focus shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-danger-700"
              >
                Retry
              </button>
            </div>
          ) : null}
          {pickupLat !== null && pickupLng !== null && shopLat !== null && shopLng !== null ? (
            <div className="mt-3">
              <CheckoutMapPreviewSection
                shopName={selectedShop.shop_name}
                roadDistanceKm={shopToPickupDistanceKm ?? customerShopDistanceKm}
                pickupLat={pickupLat}
                pickupLng={pickupLng}
                shopLat={shopLat}
                shopLng={shopLng}
                routePath={shopToPickupPath}
              />
            </div>
          ) : null}
        </div>
      </CheckoutCard>

      <CheckoutCard step={3} title="When?">
        {(["pickup", "delivery"] as const).map((mode) => {
          const isOpen = scheduleMode === mode;
          const value = mode === "pickup" ? pickupDate : deliveryDate;
          return (
            <div key={mode} className="border-b border-ink-100 py-2 last:border-b-0">
              <button
                type="button"
                onClick={() => setScheduleMode((current) => (current === mode ? null : mode))}
                aria-expanded={isOpen}
                className="tw-focus flex w-full items-center gap-3 rounded-xl py-1 text-left"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                  <FlaticonIcon name={mode === "pickup" ? "box-alt" : "home"} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-ink-500">{mode === "pickup" ? "Pickup" : "Delivery back to you"}</span>
                  <span className="block text-sm font-semibold text-ink-900">{formatScheduleDateTime(value)}</span>
                </span>
                <span className="text-xs font-bold text-primary-700">{isOpen ? "Done" : "Change"}</span>
              </button>
              {isOpen ? (
                <div className="mt-2 space-y-3 pb-1">
                  <ScheduleDayStrip value={scheduleDateValue} minimumDateTime={scheduleMinimumDateTime} onChange={handleScheduleDateChange} />
                  <ScheduleTimePanel
                    dateValue={scheduleDateValue}
                    value={scheduleTimeValue}
                    minimumDateTime={scheduleMinimumDateTime}
                    onChange={handleScheduleTimeChange}
                  />
                </div>
              ) : null}
            </div>
          );
        })}
      </CheckoutCard>

      <CheckoutPaymentSection
        paymentMethod={paymentMethod}
        normalizedContactPhone={normalizedContactPhone}
        onPaymentMethodChange={setPaymentMethod}
        formatPaymentMethodLabel={formatPaymentMethodLabel}
        formatPaymentMethodHint={formatPaymentMethodHint}
        savedPaymentPreferences={initialPaymentPreferences.map((preference) => ({
          id: preference.id,
          method: preference.method,
          displayLabel: preference.display_label,
          maskedReference: preference.masked_reference,
          isDefault: preference.is_default,
        }))}
      />

      <CheckoutCard title="Notes for the rider (optional)">
        <textarea
          name="deliveryInstructions"
          rows={2}
          value={deliveryInstructions || riderNotes}
          onChange={(event) => {
            const value = event.target.value;
            setDeliveryInstructions(value);
            setRiderNotes(value);
          }}
          placeholder="Gate code, landmark, best time to call…"
          className="w-full resize-none rounded-2xl border border-ink-200 bg-white px-3 py-2.5 text-sm text-ink-900 outline-none placeholder:text-ink-400 focus:border-primary-400 focus:ring-4 focus:ring-primary-500/15"
        />
      </CheckoutCard>

      <CheckoutCard title="Voucher & tip">
        <div className="flex items-center gap-2">
          <Input
            value={promoCode}
            onChange={(event) => {
              setPromoCode(event.target.value.toUpperCase());
              if (!event.target.value.trim()) {
                setPromoDiscount(0);
                setResolvedPromoCode(null);
                setAppliedPromoCode(null);
                setVoucherStatus("idle");
                setVoucherMessage(null);
              }
            }}
            placeholder="Voucher code"
            aria-label="Voucher code"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              void handleApplyVoucher();
            }}
            loading={isApplyingVoucher}
            disabled={isApplyingVoucher || promoCode.trim().length === 0}
          >
            Apply
          </Button>
        </div>
        {voucherMessage ? (
          <p
            className={cn(
              "mt-2 text-xs font-semibold",
              voucherStatus === "applied" && "text-success-700",
              voucherStatus === "invalid" && "text-warning-700",
              voucherStatus === "error" && "text-danger-700",
            )}
          >
            {voucherMessage}
            {promoDiscount > 0 && resolvedPromoCode ? (
              <button
                type="button"
                onClick={() => {
                  setPromoCode("");
                  setPromoDiscount(0);
                  setResolvedPromoCode(null);
                  setAppliedPromoCode(null);
                  setVoucherStatus("idle");
                  setVoucherMessage(null);
                }}
                className="ml-2 underline"
              >
                Remove
              </button>
            ) : null}
          </p>
        ) : null}

        <p className="mb-2 mt-4 text-xs font-semibold text-ink-700">Tip your rider (100% goes to them)</p>
        <div className="flex flex-wrap gap-2">
          {[0, 20, 40, 80].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setTipAmount(option);
                setCustomTip("");
              }}
              aria-pressed={tipAmount === option && customTip === ""}
              className={cn(
                "tw-focus h-10 rounded-full border px-4 text-sm font-semibold transition",
                tipAmount === option && customTip === ""
                  ? "border-primary-500 bg-primary-500 text-white"
                  : "border-ink-200 bg-white text-ink-700 hover:border-primary-200",
              )}
            >
              {option === 0 ? "No tip" : `₱${option}`}
            </button>
          ))}
          <Input
            value={customTip}
            onChange={(event) => {
              const nextValue = event.target.value.replace(/[^0-9.]/g, "");
              setCustomTip(nextValue);
              setTipAmount(Number(nextValue || 0));
            }}
            placeholder="Other"
            inputMode="decimal"
            aria-label="Custom tip amount"
            className="h-10 w-24 rounded-full"
          />
        </div>
      </CheckoutCard>

      <CheckoutCard title="Price breakdown">
        <div className="space-y-1.5 text-sm">
          <SummaryRow label="Laundry (estimate)" value={formatCurrency(subtotal)} />
          <SummaryRow label="Pickup & delivery" value={hasRouteQuote ? formatCurrency(deliveryFee) : `from ${formatCurrency(deliveryFee)}`} />
          {tipAmount > 0 ? <SummaryRow label="Rider tip" value={formatCurrency(tipAmount)} /> : null}
          {promoDiscount > 0 ? <SummaryRow label="Voucher" value={`-${formatCurrency(promoDiscount)}`} /> : null}
          <div className="h-px bg-ink-200" />
          <SummaryRow label="Estimated total" value={formatCurrency(total)} strong />
        </div>
        <p className="mt-2 text-xs text-ink-500">
          Pay {formatPaymentMethodLabel(paymentMethod)}. If the weighed laundry differs from the estimate, you approve the new price in the app first.
        </p>
      </CheckoutCard>

      {isSummaryOpen ? (
        <div className="fixed inset-0 z-40 bg-ink-900/40" onClick={() => setIsSummaryOpen(false)} role="presentation">
          <div
            className="absolute inset-x-0 bottom-0 mx-auto max-w-md rounded-t-[1.5rem] bg-white p-5 shadow-lift"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Order summary"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-bold text-ink-900">Order summary</h3>
              <button type="button" onClick={() => setIsSummaryOpen(false)} className="tw-focus rounded-full bg-ink-100 px-3 py-1 text-xs font-bold text-ink-700">
                Close
              </button>
            </div>
            <div className="space-y-1.5 text-sm">
              {bucketEstimates.map((entry) => (
                <SummaryRow key={entry.serviceId} label={`${entry.loads}× ${entry.service.name}`} value={formatCurrency(entry.estimate.subtotal)} />
              ))}
              <SummaryRow label="Pickup & delivery" value={hasRouteQuote ? formatCurrency(deliveryFee) : `from ${formatCurrency(deliveryFee)}`} />
              {tipAmount > 0 ? <SummaryRow label="Rider tip" value={formatCurrency(tipAmount)} /> : null}
              {promoDiscount > 0 ? <SummaryRow label="Voucher" value={`-${formatCurrency(promoDiscount)}`} /> : null}
              <div className="h-px bg-ink-200" />
              <SummaryRow label="Estimated total" value={formatCurrency(total)} strong />
            </div>
          </div>
        </div>
      ) : null}

      <input type="hidden" name="bucket" value={JSON.stringify(initialBucketSelections)} />
      <input type="hidden" name="shopId" value={selectedShop.id} />
      <input type="hidden" name="serviceId" value={selectedService.id} />
      <input type="hidden" name="contactPhone" value={normalizedContactPhone ?? contactPhone.trim()} />
      <input type="hidden" name="pickupAddress" value={pickupAddress.trim()} />
      <input type="hidden" name="dropoffAddress" value={dropoffAddress.trim()} />
      <input type="hidden" name="paymentMethod" value={paymentMethod} />
      <input type="hidden" name="promoCode" value={resolvedPromoCode ?? ""} />
      <input type="hidden" name="pickupDate" value={pickupDate} />
      <input type="hidden" name="deliveryDate" value={deliveryDate} />
      <input type="hidden" name="weightEstimate" value={totalWeight} />
      <input type="hidden" name="selectedOptionIds" value={JSON.stringify(bucketEstimates.flatMap((entry) => entry.selectedOptionIds))} />
      <input
        type="hidden"
        name="serviceSelections"
        value={JSON.stringify(
          bucketEstimates.map((entry) => ({
            serviceId: entry.serviceId,
            loads: entry.loads,
            selectedOptionIds: entry.selectedOptionIds,
          })),
        )}
      />
      <input type="hidden" name="deliveryFee" value={deliveryFee ?? 0} />
      <input type="hidden" name="tipAmount" value={tipAmount ?? 0} />
      <input type="hidden" name="deliveryInstructions" value={deliveryInstructions ?? ''} />
      <input type="hidden" name="riderNotes" value={riderNotes ?? ''} />
      <input type="hidden" name="pickupLat" value={pickupLat ?? ""} />
      <input type="hidden" name="pickupLng" value={pickupLng ?? ""} />
      <input type="hidden" name="dropoffLat" value={dropoffLat ?? ""} />
      <input type="hidden" name="dropoffLng" value={dropoffLng ?? ""} />
      <input type="hidden" name="distanceKm" value={distanceKm ?? ""} />
      <input type="hidden" name="etaMinutes" value={etaMax ?? ""} />

      <CheckoutSubmitButton
        disabled={!isCheckoutReady}
        isSubmitting={isSubmitting}
        total={total}
        onSeeSummary={() => setIsSummaryOpen(true)}
        blocker={isCheckoutReady ? null : checkoutBlocker}
      />
    </form>
  );
}

function CheckoutCard({
  step,
  title,
  action,
  children,
}: {
  step?: number;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink-900">
          {step ? (
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary-500 text-xs font-bold text-white">{step}</span>
          ) : null}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ScheduleDayStrip({
  value,
  minimumDateTime,
  onChange,
}: {
  value: string;
  minimumDateTime: string;
  onChange: (value: string) => void;
}) {
  const minDate = startOfDay(new Date(minimumDateTime));
  const today = startOfDay(new Date());
  const days = Array.from({ length: 14 }, (_, index) => addDays(minDate, index));

  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="listbox" aria-label="Choose a day">
      {days.map((date) => {
        const key = toInputDate(date);
        const selected = key === value;
        const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000);
        const top = diff === 0 ? "Today" : diff === 1 ? "Tmrw" : date.toLocaleDateString("en-PH", { weekday: "short" });
        return (
          <button
            key={key}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => onChange(key)}
            className={cn(
              "tw-focus flex w-14 shrink-0 flex-col items-center rounded-2xl border py-2 transition",
              selected ? "border-primary-500 bg-primary-500 text-white" : "border-ink-200 bg-white text-ink-700 hover:border-primary-200",
            )}
          >
            <span className={cn("text-[11px] font-semibold", selected ? "text-white/85" : "text-ink-500")}>{top}</span>
            <span className="text-lg font-bold leading-tight">{date.getDate()}</span>
            <span className={cn("text-[10px]", selected ? "text-white/80" : "text-ink-400")}>
              {date.toLocaleDateString("en-PH", { month: "short" })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function CheckoutSubmitButton({
  disabled,
  isSubmitting,
  total,
  onSeeSummary,
  blocker,
}: {
  disabled: boolean;
  isSubmitting: boolean;
  total: number;
  onSeeSummary: () => void;
  blocker: string | null;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30">
      <div className="mx-auto max-w-md border-t border-ink-200 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-bar backdrop-blur">
        <div className="mb-2 flex items-center justify-between">
          <button type="button" onClick={onSeeSummary} className="tw-focus rounded text-left">
            <span className="block text-xs text-ink-500">Estimated total</span>
            <span className="block text-xs font-semibold text-primary-700 underline-offset-2 hover:underline">See breakdown</span>
          </button>
          <span className="font-display text-xl font-bold text-ink-900">{formatCurrency(total)}</span>
        </div>
        <Button type="submit" size="lg" block loading={isSubmitting} disabled={disabled || isSubmitting}>
          {isSubmitting ? "Placing order…" : disabled && blocker ? blocker : "Place order"}
        </Button>
      </div>
    </div>
  );
}

function SummaryRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={cn("text-ink-500", strong && "font-black text-ink-600")}>{label}</span>
      <span className={cn("font-bold text-primary-400", strong && "text-base")}>{value}</span>
    </div>
  );
}

function haversineDistanceKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const earthRadiusKm = 6371;
  const toRad = (value: number) => (value * Math.PI) / 180;

  const deltaLat = toRad(to.lat - from.lat);
  const deltaLng = toRad(to.lng - from.lng);

  const a =
    Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
}

function clampWeight(value: number) {
  return Number(Math.min(250, Math.max(0, value)).toFixed(1));
}

function formatCurrency(value: number | null | undefined) {
  const safeValue = typeof value === "number" && isFinite(value) ? value : 0;
  return `₱${safeValue.toFixed(2)}`;
}

function formatPaymentMethodLabel(method: "cod" | "gcash" | "card") {
  switch (method) {
    case "cod":
      return "Cash on Delivery";
    case "gcash":
      return "GCash";
    case "card":
      return "Card";
    default:
      return "Cash on Delivery";
  }
}

function formatPaymentMethodHint(method: "cod" | "gcash" | "card", normalizedContactPhone: string | null) {
  if (method === "gcash") {
    return normalizedContactPhone ?? "63-9***-****";
  }

  if (method === "card") {
    return "**** **** **** 4242";
  }

  return "Pay when rider arrives";
}

const TIME_SLOTS = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00"];

function ScheduleTimePanel({
  dateValue,
  value,
  minimumDateTime,
  onChange,
}: {
  dateValue: string;
  value: string;
  minimumDateTime: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {TIME_SLOTS.map((slot) => {
        const isActive = slot === value;
        const isDisabled = isSlotUnavailable(dateValue, slot, minimumDateTime);

        return (
          <button
            key={slot}
            type="button"
            onClick={() => {
              if (isDisabled) return;
              onChange(slot);
            }}
            disabled={isDisabled}
            className={cn(
              "tw-focus rounded-xl border px-2 py-2.5 text-center transition",
              isDisabled && "cursor-not-allowed border-ink-100 bg-ink-50 text-ink-300 line-through",
              !isDisabled && isActive && "border-primary-500 bg-primary-500 text-white",
              !isDisabled && !isActive && "border-ink-200 bg-white text-ink-700 hover:border-primary-200",
            )}
          >
            <p className="text-sm font-semibold">{formatSlotTime(slot)}</p>
          </button>
        );
      })}
    </div>
  );
}

function getTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toLocalDateTimeInputValue(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  const hours = String(value.getHours()).padStart(2, "0");
  const minutes = String(value.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getDefaultPickupDateTime() {
  const now = new Date();
  const rounded = new Date(now.getTime());
  rounded.setMinutes(0, 0, 0);
  rounded.setHours(Math.max(8, rounded.getHours() + 1));
  return toLocalDateTimeInputValue(rounded);
}

function getDefaultDeliveryDateTime() {
  const pickup = new Date(getDefaultPickupDateTime());
  pickup.setHours(pickup.getHours() + 4);
  return toLocalDateTimeInputValue(pickup);
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  return startOfDay(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

function toInputDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatScheduleDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "Not set";
  }

  return parsed.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function isSlotUnavailable(dateValue: string, slot: string, minimumDateTime: string) {
  const selectedTime = Date.parse(composeDateTime(dateValue, slot));
  const minTime = Date.parse(minimumDateTime);

  if (Number.isNaN(selectedTime)) {
    return true;
  }

  if (Number.isNaN(minTime)) {
    return false;
  }

  return selectedTime < minTime;
}

function extractDatePart(value: string) {
  return value?.includes("T") ? value.split("T")[0] : "";
}

function extractTimePart(value: string) {
  return value?.includes("T") ? value.split("T")[1]?.slice(0, 5) ?? "" : "";
}

function composeDateTime(date: string, time: string) {
  if (!date || !time) {
    return "";
  }

  return `${date}T${time}`;
}

function ensureDeliveryAfterPickup(pickup: string, delivery: string) {
  const pickupTime = Date.parse(pickup);
  const deliveryTime = Date.parse(delivery);

  if (Number.isNaN(pickupTime)) {
    return delivery;
  }

  if (Number.isNaN(deliveryTime) || deliveryTime < pickupTime) {
    return toLocalDateTimeInputValue(new Date(pickupTime + 60 * 60 * 1000));
  }

  return delivery;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizePhoneInput(value: string) {
  const cleaned = value.replace(/[^\d+]/g, "");
  if (!cleaned) {
    return "";
  }

  if (cleaned.startsWith("+")) {
    return `+${cleaned.slice(1).replace(/\+/g, "")}`;
  }

  return cleaned;
}

function normalizePhilippinePhone(value: string): string | null {
  const digits = value.replace(/\D/g, "");

  if (/^09\d{9}$/.test(digits)) {
    return `+63${digits.slice(1)}`;
  }

  if (/^9\d{9}$/.test(digits)) {
    return `+63${digits}`;
  }

  if (/^63\d{10}$/.test(digits)) {
    return `+${digits}`;
  }

  return null;
}

function formatSlotTime(value: string) {
  const [hourRaw, minuteRaw] = value.split(":");
  const hour = Number(hourRaw);
  const minute = minuteRaw ?? "00";
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${suffix}`;
}

function estimateWeightFromLoads(loads: number, loadCapacityKg: number) {
  return clampWeight(loads * loadCapacityKg);
}

function getCheckoutDraftKey(shopId: string, serviceId: string) {
  return `tapwash.checkoutDraft.${shopId}.${serviceId}`;
}

function sanitizeOptionIds(value: string[] | undefined) {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function uniqueAddresses(values: string[]) {
  const normalized = values
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  return Array.from(new Set(normalized));
}

function loadSavedAddressesFromStorage() {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(SAVED_ADDRESSES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((entry): entry is string => typeof entry === "string")
      : [];
  } catch {
    return [];
  }
}

function buildInitialSelectedOptionIdsByService(
  bucketSelections: CheckoutBucketSelection[],
  services: ShopService[],
  draft:
    | {
        activeServiceId?: string;
        selectedOptionIdsByService?: Record<string, string[]>;
      }
    | null,
) {
  return bucketSelections.reduce<Record<string, string[]>>((result, selection) => {
    const service = services.find((entry) => entry.id === selection.serviceId);
    if (!service) {
      return result;
    }

    const requestedFromDraft = sanitizeOptionIds(draft?.selectedOptionIdsByService?.[service.id]);
    const requestedFromBucket = sanitizeOptionIds(selection.selectedOptionIds);
    const requested = requestedFromDraft.length > 0 ? requestedFromDraft : requestedFromBucket;
    result[service.id] = resolveSelectedServiceOptions(
      service,
      requested.length > 0 ? requested : getDefaultSelectedOptionIds(service),
    ).map((option) => option.id);
    return result;
  }, {});
}

function normalizeBucketSelections(
  services: ShopService[],
  bucket: CheckoutBucketSelection[] | undefined,
  initialServiceId: string | undefined,
  initialWeight: number | undefined,
  shopLoadCapacityKg: number | undefined,
) {
  const bucketSelections = Array.isArray(bucket)
    ? bucket
        .filter((selection) => selection.loads > 0 && services.some((service) => service.id === selection.serviceId))
        .map((selection) => ({
          serviceId: selection.serviceId,
          loads: Math.min(20, Math.max(1, Math.round(selection.loads))),
          selectedOptionIds: sanitizeOptionIds(selection.selectedOptionIds),
        }))
    : [];

  if (bucketSelections.length > 0) {
    return bucketSelections;
  }

  const fallbackService = services.find((service) => service.id === initialServiceId) ?? services[0];
  if (!fallbackService) {
    return [];
  }

  const loadCapacityKg = getServiceLoadCapacityKg(fallbackService, shopLoadCapacityKg);
  const fallbackLoads = initialWeight && initialWeight > 0 ? getEstimatedLoadCount(initialWeight, loadCapacityKg) : 1;

  return [{
    serviceId: fallbackService.id,
    loads: Math.min(20, Math.max(1, fallbackLoads)),
    selectedOptionIds: [],
  }];
}

function readCheckoutDraft(
  shopId: string,
  serviceId: string,
): {
  activeServiceId?: string;
  pickupAddress?: string;
  dropoffAddress?: string;
  pickupDate?: string;
  deliveryDate?: string;
  paymentMethod?: "cod" | "gcash" | "card";
  promoCode?: string;
  contactPhone?: string;
  deliveryInstructions?: string;
  riderNotes?: string;
  selectedOptionIdsByService?: Record<string, string[]>;
  tipAmount?: number;
  customTip?: string;
  useSameDropoff?: boolean;
} | null {
  if (!shopId || !serviceId || typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(getCheckoutDraftKey(shopId, serviceId));
    if (!raw) return null;
    return JSON.parse(raw) as {
      activeServiceId?: string;
      pickupAddress?: string;
      dropoffAddress?: string;
      pickupDate?: string;
      deliveryDate?: string;
      paymentMethod?: "cod" | "gcash" | "card";
      promoCode?: string;
      contactPhone?: string;
      deliveryInstructions?: string;
      riderNotes?: string;
      selectedOptionIdsByService?: Record<string, string[]>;
      tipAmount?: number;
      customTip?: string;
      useSameDropoff?: boolean;
    };
  } catch {
    return null;
  }
}

