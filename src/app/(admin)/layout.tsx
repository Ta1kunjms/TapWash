import { AdminSidebar, AdminTopNav } from "@/components/admin/admin-nav";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-screen max-w-7xl gap-5 p-4 md:grid-cols-[230px_1fr]">
      <AdminSidebar />
      <main className="min-w-0 space-y-4">
        <AdminTopNav />
        {children}
      </main>
    </div>
  );
}
