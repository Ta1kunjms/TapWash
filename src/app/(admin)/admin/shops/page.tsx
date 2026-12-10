import { createShopAction, deleteShopAction, updateShopAction, verifyShopAction } from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState, LinkTabs, PageHeader, StarRating } from "@/components/ui/kit";
import { formatPeso } from "@/lib/order-status";
import { formatShopHours } from "@/lib/shop-hours";
import { listShopOwners, listShops, type AdminOwnerOption, type AdminShopRow } from "@/services/admin";
import Image from "next/image";

export const dynamic = "force-dynamic";

function toTimeValue(value: string | null | undefined, fallback: string) {
  return value ? value.slice(0, 5) : fallback;
}

function ShopFields({ shop, owners }: { shop?: AdminShopRow; owners: AdminOwnerOption[] }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Field label="Shop name">
        <Input name="shopName" defaultValue={shop?.shop_name} required placeholder="Sunrise Laundry Hub" />
      </Field>
      <Field label="Owner" hint={owners.length === 0 ? "Set a user’s role to shop owner first (Users page)." : undefined}>
        <Select name="ownerId" defaultValue={shop?.owner_id} required>
          {shop ? null : <option value="">Select owner</option>}
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.displayName}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Address" className="md:col-span-2">
        <Input name="location" defaultValue={shop?.location} required placeholder="Street, barangay, city" />
      </Field>
      <Field label="Latitude" hint="Needed for distance, delivery fee and the map.">
        <Input name="lat" type="number" step="any" min={-90} max={90} defaultValue={shop?.lat ?? ""} placeholder="10.3157" />
      </Field>
      <Field label="Longitude">
        <Input name="lng" type="number" step="any" min={-180} max={180} defaultValue={shop?.lng ?? ""} placeholder="123.8854" />
      </Field>
      <Field label="Opens">
        <Input name="openingTime" type="time" defaultValue={toTimeValue(shop?.opening_time, "07:00")} />
      </Field>
      <Field label="Closes">
        <Input name="closingTime" type="time" defaultValue={toTimeValue(shop?.closing_time, "21:00")} />
      </Field>
      <Field label="Contact phone">
        <Input name="contactPhone" type="tel" defaultValue={shop?.contact_phone ?? ""} placeholder="0917 123 4567" />
      </Field>
      <Field label="Cover image URL">
        <Input name="coverImageUrl" type="url" defaultValue={shop?.cover_image_url ?? ""} placeholder="https://…" />
      </Field>
      <Field label="Starting price (₱)">
        <Input name="startingPrice" type="number" min={0} step="0.01" defaultValue={shop?.starting_price ?? ""} required />
      </Field>
      <Field label="Kg per load">
        <Input name="loadCapacityKg" type="number" min={1} step="0.1" defaultValue={shop?.load_capacity_kg ?? 8} required />
      </Field>
      <Field label="Commission %">
        <Input name="commissionPercentage" type="number" min={0} max={100} step="0.01" defaultValue={shop?.commission_percentage ?? 10} required />
      </Field>
      {shop ? (
        <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold text-ink-700">
          <input type="checkbox" name="isAcceptingOrders" defaultChecked={shop.is_accepting_orders} className="h-4 w-4 accent-primary-500" />
          Accepting orders
        </label>
      ) : null}
      <Field label="Description" className="md:col-span-2">
        <Textarea name="description" defaultValue={shop?.description ?? ""} placeholder="What makes this shop great?" />
      </Field>
    </div>
  );
}

export default async function AdminShopsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter = "all" } = await searchParams;
  const [shops, owners] = await Promise.all([listShops(), listShopOwners()]);
  const ownerName = new Map(owners.map((owner) => [owner.id, owner.displayName]));

  const pendingCount = shops.filter((shop) => !shop.is_verified).length;
  const visible = shops.filter((shop) =>
    filter === "pending" ? !shop.is_verified : filter === "verified" ? shop.is_verified : true,
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Shops" subtitle="Verify partners and keep their details accurate. Customers only see verified shops." />

      <LinkTabs
        active={filter}
        tabs={[
          { key: "all", label: "All", href: "/admin/shops", count: shops.length },
          { key: "pending", label: "Needs verification", href: "/admin/shops?filter=pending", count: pendingCount },
          { key: "verified", label: "Verified", href: "/admin/shops?filter=verified", count: shops.length - pendingCount },
        ]}
      />

      <details className="group rounded-[var(--radius-card)] border border-ink-200 bg-white shadow-soft">
        <summary className="tw-focus flex cursor-pointer list-none items-center justify-between rounded-[var(--radius-card)] p-4 font-display font-bold text-ink-900">
          Add a shop
          <span className="text-sm font-semibold text-primary-600 group-open:hidden">Open form</span>
        </summary>
        <form action={createShopAction} className="space-y-3 border-t border-ink-100 p-4">
          <ShopFields owners={owners} />
          <Button type="submit">Create shop</Button>
          <p className="text-xs text-ink-500">New shops start unverified, so you can check them before they go live.</p>
        </form>
      </details>

      {visible.length === 0 ? (
        <EmptyState icon="shop" title="No shops here" body={filter === "pending" ? "Every shop is verified." : "Add a shop to get started."} />
      ) : (
        <div className="space-y-3">
          {visible.map((shop) => {
            const missingLocation = shop.lat === null || shop.lng === null;
            return (
              <Card key={shop.id} className="p-0">
                <div className="flex flex-wrap items-start gap-4 p-4">
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-primary-50">
                    {shop.cover_image_url ? (
                      <Image src={shop.cover_image_url} alt="" fill sizes="64px" className="object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-ink-900">{shop.shop_name}</h2>
                      <Badge tone={shop.is_verified ? "success" : "warning"}>{shop.is_verified ? "Verified" : "Needs verification"}</Badge>
                      {!shop.is_accepting_orders ? <Badge tone="neutral">Paused</Badge> : null}
                      {missingLocation ? <Badge tone="danger">No map pin</Badge> : null}
                    </div>
                    <p className="mt-0.5 truncate text-sm text-ink-600">{shop.location}</p>
                    <p className="text-xs text-ink-500">
                      Owner: {ownerName.get(shop.owner_id) ?? "Unknown"} · {formatShopHours(shop.opening_time, shop.closing_time)} · from {formatPeso(shop.starting_price)} · {shop.commission_percentage}% commission
                    </p>
                    {shop.total_reviews ? (
                      <div className="mt-1 flex items-center gap-1 text-xs text-ink-500">
                        <StarRating value={Number(shop.rating ?? 0)} /> ({shop.total_reviews})
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <form action={verifyShopAction}>
                      <input type="hidden" name="shopId" value={shop.id} />
                      <input type="hidden" name="isVerified" value={shop.is_verified ? "false" : "true"} />
                      <Button type="submit" size="sm" variant={shop.is_verified ? "secondary" : "success"}>
                        {shop.is_verified ? "Unverify" : "Verify"}
                      </Button>
                    </form>
                  </div>
                </div>

                <details className="border-t border-ink-100">
                  <summary className="tw-focus cursor-pointer list-none px-4 py-3 text-sm font-semibold text-primary-600">Edit details</summary>
                  <form action={updateShopAction} className="space-y-3 px-4 pb-4">
                    <input type="hidden" name="shopId" value={shop.id} />
                    <ShopFields shop={shop} owners={owners} />
                    <Button type="submit">Save changes</Button>
                  </form>
                  <form action={deleteShopAction} className="flex items-center justify-between gap-3 border-t border-ink-100 bg-danger-50/40 px-4 py-3">
                    <input type="hidden" name="shopId" value={shop.id} />
                    <p className="text-xs text-ink-600">Deleting removes the shop and its services. Shops with orders can’t be deleted — unverify instead.</p>
                    <Button type="submit" size="sm" variant="danger">Delete shop</Button>
                  </form>
                </details>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
