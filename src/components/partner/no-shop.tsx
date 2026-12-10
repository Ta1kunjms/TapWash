import { EmptyState } from "@/components/ui/kit";

export function NoShopYet() {
  return (
    <EmptyState
      icon="shop"
      title="Set up your shop first"
      body="Add your shop's details and location. An admin verifies new shops before customers can book them."
      actionHref="/shop/settings"
      actionLabel="Set up my shop"
    />
  );
}
