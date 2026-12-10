import { deleteReviewAction } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, LinkTabs, PageHeader, StarRating } from "@/components/ui/kit";
import { formatDateTimePH, formatOrderCode } from "@/lib/order-status";
import { listAdminReviews } from "@/services/admin";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter = "all" } = await searchParams;
  const reviews = await listAdminReviews({ maxRating: filter === "low" ? 2 : undefined });

  return (
    <div className="space-y-4">
      <PageHeader title="Reviews" subtitle="Remove reviews that are abusive, spam, or not about a real order. Shop ratings update automatically." />

      <LinkTabs
        active={filter}
        tabs={[
          { key: "all", label: "All", href: "/admin/reviews" },
          { key: "low", label: "1–2 stars", href: "/admin/reviews?filter=low" },
        ]}
      />

      {reviews.length === 0 ? (
        <EmptyState icon="star" title="No reviews yet" body="Customers can review an order once it is delivered." />
      ) : (
        <div className="space-y-2.5">
          {reviews.map((review) => (
            <Card key={review.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <StarRating value={review.rating} />
                    <span className="text-xs text-ink-500">{formatDateTimePH(review.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-ink-900">
                    {review.customerName} → {review.shopName}
                  </p>
                  <p className="text-xs text-ink-500">Order {formatOrderCode(review.orderId)}</p>
                </div>
                <form action={deleteReviewAction}>
                  <input type="hidden" name="reviewId" value={review.id} />
                  <Button type="submit" size="sm" variant="ghost" className="text-danger-700 hover:bg-danger-50">
                    Remove
                  </Button>
                </form>
              </div>
              {review.comment ? (
                <p className="mt-2 rounded-xl bg-ink-50 p-3 text-sm text-ink-700">“{review.comment}”</p>
              ) : (
                <p className="mt-2 text-xs italic text-ink-400">No comment</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
