import { suspendUserAction, updateUserProfileAction } from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, LinkTabs, PageHeader } from "@/components/ui/kit";
import { listUsers } from "@/services/admin";

export const dynamic = "force-dynamic";

const ROLE_LABEL = { customer: "Customer", shop_owner: "Shop owner", admin: "Admin" } as const;
const ROLE_TONE = { customer: "neutral", shop_owner: "brand", admin: "dark" } as const;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ role?: string; q?: string }> }) {
  const params = await searchParams;
  const role = params.role ?? "all";
  const query = (params.q ?? "").trim().toLowerCase();
  const users = await listUsers();

  const count = (value: string) => users.filter((user) => user.role === value).length;
  const visible = users.filter((user) => {
    if (role === "suspended" ? !user.is_suspended : role !== "all" && user.role !== role) return false;
    return !query || user.displayName.toLowerCase().includes(query);
  });

  const tabHref = (key: string) => `/admin/users?role=${key}${params.q ? `&q=${encodeURIComponent(params.q)}` : ""}`;

  return (
    <div className="space-y-4">
      <PageHeader title="Users" subtitle="Change names and roles, or suspend accounts. Only admins can change roles." />

      <LinkTabs
        active={role}
        tabs={[
          { key: "all", label: "All", href: tabHref("all"), count: users.length },
          { key: "customer", label: "Customers", href: tabHref("customer"), count: count("customer") },
          { key: "shop_owner", label: "Shop owners", href: tabHref("shop_owner"), count: count("shop_owner") },
          { key: "admin", label: "Admins", href: tabHref("admin"), count: count("admin") },
          { key: "suspended", label: "Suspended", href: tabHref("suspended"), count: users.filter((user) => user.is_suspended).length },
        ]}
      />

      <form className="flex gap-2" action="/admin/users">
        <input type="hidden" name="role" value={role} />
        <Input name="q" defaultValue={params.q ?? ""} placeholder="Search by name" className="flex-1" />
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {visible.length === 0 ? (
        <EmptyState icon="users" title="No users found" />
      ) : (
        <div className="space-y-2.5">
          {visible.map((user) => (
            <Card key={user.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate font-semibold text-ink-900">{user.displayName}</p>
                  <Badge tone={ROLE_TONE[user.role]}>{ROLE_LABEL[user.role]}</Badge>
                  {user.is_suspended ? <Badge tone="danger">Suspended</Badge> : null}
                </div>
                <p className="text-xs text-ink-500">Joined {new Date(user.created_at).toLocaleDateString("en-PH")}</p>
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <form action={updateUserProfileAction} className="flex flex-1 flex-wrap items-end gap-2">
                  <input type="hidden" name="userId" value={user.id} />
                  <Input name="firstName" defaultValue={user.first_name ?? ""} placeholder="First name" className="h-9 w-36" aria-label="First name" />
                  <Input name="surname" defaultValue={user.surname ?? ""} placeholder="Last name" className="h-9 w-36" aria-label="Last name" />
                  <Select name="role" defaultValue={user.role} className="h-9 w-36 text-xs" aria-label="Role">
                    <option value="customer">Customer</option>
                    <option value="shop_owner">Shop owner</option>
                    <option value="admin">Admin</option>
                  </Select>
                  <Button type="submit" size="sm" variant="secondary">Save</Button>
                </form>
                <form action={suspendUserAction}>
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="isSuspended" value={user.is_suspended ? "false" : "true"} />
                  <Button type="submit" size="sm" variant={user.is_suspended ? "success" : "ghost"} className={user.is_suspended ? undefined : "text-danger-700 hover:bg-danger-50"}>
                    {user.is_suspended ? "Reactivate" : "Suspend"}
                  </Button>
                </form>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
