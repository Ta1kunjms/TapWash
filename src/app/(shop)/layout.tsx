import { PartnerBottomNav, PartnerSidebar } from "@/components/partner/partner-nav";
import { PushSubscribe } from "@/components/pwa/push-subscribe";

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-screen max-w-6xl gap-5 p-4 pb-28 md:grid-cols-[230px_1fr] md:pb-6">
      <PartnerSidebar />
      <main className="min-w-0">{children}</main>
      <PartnerBottomNav />
      <PushSubscribe />
    </div>
  );
}
