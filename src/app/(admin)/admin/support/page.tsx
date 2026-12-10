import { updateSupportTicketStatusAction } from "@/app/actions/admin";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, LinkTabs, PageHeader } from "@/components/ui/kit";
import { formatDateTimePH } from "@/lib/order-status";
import { listAdminSupportTickets } from "@/services/support";

export const dynamic = "force-dynamic";

const STATUS_TONE = { open: "warning", in_progress: "brand", resolved: "success", closed: "neutral" } as const;

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter = "open" } = await searchParams;
  const tickets = await listAdminSupportTickets();
  const openTickets = tickets.filter((ticket) => ticket.status === "open" || ticket.status === "in_progress");
  const visible = filter === "open" ? openTickets : tickets;

  return (
    <div className="space-y-4">
      <PageHeader title="Support" subtitle="Customer help requests. Notes are internal and not shown to the customer." />

      <LinkTabs
        active={filter}
        tabs={[
          { key: "open", label: "Needs attention", href: "/admin/support", count: openTickets.length },
          { key: "all", label: "All", href: "/admin/support?filter=all", count: tickets.length },
        ]}
      />

      {visible.length === 0 ? (
        <EmptyState icon="headset" title="Nothing waiting" body="New help requests from customers will show up here." />
      ) : (
        <div className="space-y-2.5">
          {visible.map((ticket) => (
            <Card key={ticket.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-ink-900">{ticket.subject}</h2>
                  <p className="text-xs text-ink-500">
                    {ticket.customer_name} · {ticket.topic.replace("-", " ")} · {formatDateTimePH(ticket.created_at)}
                  </p>
                </div>
                <Badge tone={STATUS_TONE[ticket.status as keyof typeof STATUS_TONE] ?? "neutral"}>{ticket.status.replace("_", " ")}</Badge>
              </div>
              <p className="mt-2 whitespace-pre-line rounded-xl bg-ink-50 p-3 text-sm text-ink-700">{ticket.message}</p>

              <form action={updateSupportTicketStatusAction} className="mt-3 grid gap-2 md:grid-cols-[170px_1fr_auto]">
                <input type="hidden" name="ticketId" value={ticket.id} />
                <Select name="status" defaultValue={ticket.status} className="h-10" aria-label="Ticket status">
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </Select>
                <Input name="adminNote" defaultValue={ticket.admin_note ?? ""} placeholder="Internal note" className="h-10" aria-label="Internal note" />
                <Button type="submit" size="sm" className="h-10">Save</Button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
