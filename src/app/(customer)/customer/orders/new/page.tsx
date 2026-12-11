import { redirect } from "next/navigation";

/**
 * The separate "Bucket" step was merged into the shop menu in v3.1.
 * Old links (favorites, reorder, "edit basket" from checkout) land here and are forwarded.
 */
export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<{ shopId?: string; bucket?: string; q?: string }>;
}) {
  const { shopId, bucket, q } = await searchParams;

  if (!shopId) {
    redirect(q ? `/customer/shops?q=${encodeURIComponent(q)}` : "/customer/shops");
  }

  const params = new URLSearchParams();
  if (bucket) params.set("bucket", bucket);
  const query = params.toString();
  redirect(`/customer/shops/${encodeURIComponent(shopId)}${query ? `?${query}` : ""}#menu`);
}
