"use client";

import { saveShopProfileAction } from "@/app/actions/partner";
import { AddressAutocomplete } from "@/components/customer/address-autocomplete";
import { InteractiveLocationMap } from "@/components/customer/interactive-location-map";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/input";
import { notify } from "@/lib/notify";
import { createClient } from "@/lib/supabase/client";
import type { PartnerShop } from "@/services/partner";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

const DEFAULT_CENTER = { lat: 6.1164, lng: 125.1716 }; // General Santos City

export function ShopProfileForm({ shop }: { shop: PartnerShop | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [location, setLocation] = useState(shop?.location ?? "");
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(
    typeof shop?.lat === "number" && typeof shop?.lng === "number" ? { lat: shop.lat, lng: shop.lng } : null,
  );
  const [coverUrl, setCoverUrl] = useState(shop?.cover_image_url ?? "");
  const [uploading, setUploading] = useState(false);

  async function uploadCover(file: File) {
    if (!file.type.startsWith("image/")) {
      notify.error("Choose an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify.error("Image must be under 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const supabase = createClient();
      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${shop?.id ?? "new"}/${Date.now()}.${extension}`;
      const { error } = await supabase.storage.from("shop-covers").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      const { data } = supabase.storage.from("shop-covers").getPublicUrl(path);
      setCoverUrl(data.publicUrl);
      notify.success("Photo uploaded. Save to apply it.");
    } catch (error) {
      notify.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        formData.set("location", location);
        formData.set("lat", pin ? String(pin.lat) : "");
        formData.set("lng", pin ? String(pin.lng) : "");
        formData.set("coverImageUrl", coverUrl);
        startTransition(async () => {
          const result = await saveShopProfileAction(formData);
          if (!result.ok) {
            notify.error(result.message);
            return;
          }
          notify.success(shop ? "Shop details saved" : "Shop created. An admin will verify it soon.");
          router.refresh();
        });
      }}
    >
      {shop ? <input type="hidden" name="shopId" value={shop.id} /> : null}

      <Card>
        <CardHeader title="Shop details" subtitle="This is what customers see on your shop page." />
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Shop name">
            <Input name="shopName" required defaultValue={shop?.shop_name ?? ""} placeholder="e.g. FreshSpin Laundry" />
          </Field>
          <Field label="Contact number" hint="Customers and riders can call this number.">
            <Input name="contactPhone" type="tel" defaultValue={shop?.contact_phone ?? ""} placeholder="09XX XXX XXXX" />
          </Field>
          <Field label="About your shop" className="md:col-span-2">
            <Textarea name="description" defaultValue={shop?.description ?? ""} maxLength={500} placeholder="Machines, detergents you use, what you're good at…" />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title="Cover photo" subtitle="A bright photo of your shop front works best." />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative h-28 w-full overflow-hidden rounded-2xl bg-primary-50 sm:w-48">
            {coverUrl ? <Image src={coverUrl} alt="Shop cover" fill sizes="192px" className="object-cover" /> : (
              <p className="flex h-full items-center justify-center text-xs text-ink-500">No photo yet</p>
            )}
          </div>
          <div className="space-y-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-ink-200 bg-white px-4 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50">
              {uploading ? "Uploading…" : "Upload photo"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                disabled={uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) uploadCover(file);
                }}
              />
            </label>
            {coverUrl ? (
              <button type="button" className="block text-xs font-semibold text-danger-700" onClick={() => setCoverUrl("")}>
                Remove photo
              </button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Location" subtitle="Search your address, then tap the map to place the pin exactly." />
        <AddressAutocomplete
          label="Shop address"
          name="locationSearch"
          placeholder="Street, barangay, city"
          value={location}
          proximity={pin}
          onValueChange={setLocation}
          onCoordinateSelect={(coordinates) => coordinates && setPin(coordinates)}
        />
        <div className="mt-3">
          <InteractiveLocationMap center={pin ?? DEFAULT_CENTER} pin={pin ?? DEFAULT_CENTER} onSelect={setPin} />
          <p className="mt-2 text-xs text-ink-500">
            {pin ? `Pin: ${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : "No pin yet. Delivery fees and distance need a pin."}
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader title="Hours, pricing & turnaround" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Field label="Opens">
            <Input name="openingTime" type="time" required defaultValue={(shop?.opening_time ?? "07:00").slice(0, 5)} />
          </Field>
          <Field label="Closes">
            <Input name="closingTime" type="time" required defaultValue={(shop?.closing_time ?? "21:00").slice(0, 5)} />
          </Field>
          <Field label="Load size (kg)" hint="How much one machine load holds.">
            <Input name="loadCapacityKg" type="number" min={1} max={50} step="0.5" required defaultValue={shop?.load_capacity_kg ?? 8} />
          </Field>
          <Field label="Starting price (₱)" hint="Updates automatically from your services.">
            <Input name="startingPrice" type="number" min={0} step="1" required defaultValue={shop?.starting_price ?? 0} />
          </Field>
          <Field label="Fastest turnaround (min)">
            <Input name="etaMin" type="number" min={10} required defaultValue={shop?.eta_min ?? 45} />
          </Field>
          <Field label="Usual turnaround (min)">
            <Input name="etaMax" type="number" min={10} required defaultValue={shop?.eta_max ?? 90} />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-24 z-10 md:bottom-4">
        <Button type="submit" size="lg" block loading={pending}>
          {shop ? "Save changes" : "Create my shop"}
        </Button>
      </div>
    </form>
  );
}
