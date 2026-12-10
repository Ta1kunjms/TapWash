import { NoShopYet } from "@/components/partner/no-shop";
import { ServicesEditor } from "@/components/partner/services-editor";
import { PageHeader } from "@/components/ui/kit";
import { getActivePartnerShop, listPartnerServices } from "@/services/partner";

export default async function PartnerServicesPage() {
  const { shop } = await getActivePartnerShop();
  if (!shop) return <NoShopYet />;

  const services = await listPartnerServices(shop.id);

  return (
    <div className="space-y-4">
      <PageHeader title="Services & prices" subtitle="What customers can book, and what each choice costs." />
      <ServicesEditor shopId={shop.id} services={services as never} />
    </div>
  );
}
