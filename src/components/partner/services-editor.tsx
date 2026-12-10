"use client";

import {
  addOptionAction,
  deleteOptionAction,
  deleteOptionGroupAction,
  deleteServiceAction,
  saveOptionGroupAction,
  saveServiceAction,
  type PartnerActionResult,
} from "@/app/actions/partner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FlaticonIcon } from "@/components/ui/flaticon-icon";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/kit";
import { notify } from "@/lib/notify";
import { formatOptionPriceDelta, formatServiceRateLabel } from "@/lib/pricing";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Option = { id: string; name: string; price_delta: number; price_type: string; is_default: boolean };
type Group = {
  id: string;
  name: string;
  option_type: string;
  selection_type: string;
  is_required: boolean;
  service_options: Option[];
};
type Service = {
  id: string;
  name: string;
  description: string | null;
  pricing_model: string;
  unit_price: number;
  load_capacity_kg: number | null;
  service_option_groups: Group[];
};

const GROUP_TYPE_LABEL: Record<string, string> = { detergent: "Detergent", fabcon: "Fabric conditioner", addon: "Add-on" };

function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const run = (task: () => Promise<PartnerActionResult>, success: string, after?: () => void) =>
    startTransition(async () => {
      const result = await task();
      if (!result.ok) {
        notify.error(result.message);
        return;
      }
      notify.success(success);
      after?.();
      router.refresh();
    });
  return { pending, run };
}

export function ServicesEditor({ shopId, services }: { shopId: string; services: Service[] }) {
  const [adding, setAdding] = useState(services.length === 0);

  return (
    <div className="space-y-4">
      {services.length === 0 && !adding ? (
        <EmptyState icon="shopping-bag" title="No services yet" body="Add at least one service so customers can book you." />
      ) : null}

      {services.map((service) => (
        <ServiceCard key={service.id} shopId={shopId} service={service} />
      ))}

      {adding ? (
        <ServiceForm shopId={shopId} onDone={() => setAdding(false)} />
      ) : (
        <Button variant="secondary" block onClick={() => setAdding(true)}>
          <FlaticonIcon name="plus" /> Add a service
        </Button>
      )}
    </div>
  );
}

function ServiceForm({ shopId, service, onDone }: { shopId: string; service?: Service; onDone: () => void }) {
  const { pending, run } = useAction();
  const [model, setModel] = useState(service?.pricing_model ?? "per_kg");

  return (
    <form
      className="space-y-3 rounded-[var(--radius-card)] border border-primary-200 bg-primary-50/50 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        run(() => saveServiceAction(formData), service ? "Service updated" : "Service added", onDone);
      }}
    >
      <input type="hidden" name="shopId" value={shopId} />
      {service ? <input type="hidden" name="serviceId" value={service.id} /> : null}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Service name">
          <Input name="name" required defaultValue={service?.name ?? ""} placeholder="e.g. Wash, Dry & Fold" />
        </Field>
        <Field label="Charge by">
          <Select name="pricingModel" value={model} onChange={(event) => setModel(event.target.value)}>
            <option value="per_kg">Per kilo</option>
            <option value="per_load">Per load</option>
          </Select>
        </Field>
        <Field label={model === "per_kg" ? "Price per kg (₱)" : "Price per load (₱)"}>
          <Input name="unitPrice" type="number" min={0} step="0.5" required defaultValue={service?.unit_price ?? ""} />
        </Field>
        <Field label="Load size (kg)" hint="Leave blank to use your shop's default.">
          <Input name="loadCapacityKg" type="number" min={1} step="0.5" defaultValue={service?.load_capacity_kg ?? ""} />
        </Field>
        <Field label="Description" className="md:col-span-2">
          <Textarea name="description" defaultValue={service?.description ?? ""} maxLength={300} className="min-h-16" />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" className="flex-1" loading={pending}>
          {service ? "Save service" : "Add service"}
        </Button>
      </div>
    </form>
  );
}

function ServiceCard({ shopId, service }: { shopId: string; service: Service }) {
  const { pending, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [addingGroup, setAddingGroup] = useState(false);

  if (editing) return <ServiceForm shopId={shopId} service={service} onDone={() => setEditing(false)} />;

  return (
    <article className="rounded-[var(--radius-card)] border border-ink-200 bg-white p-4 shadow-soft">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-ink-900">{service.name}</h2>
          {service.description ? <p className="mt-0.5 text-xs text-ink-500">{service.description}</p> : null}
        </div>
        <Badge tone="brand">{formatServiceRateLabel({ id: service.id, name: service.name, unit_price: service.unit_price, pricing_model: service.pricing_model as "per_kg" | "per_load" })}</Badge>
      </header>

      <div className="mt-3 space-y-3">
        {service.service_option_groups.map((group) => (
          <OptionGroup key={group.id} group={group} />
        ))}
      </div>

      {addingGroup ? (
        <form
          className="mt-3 grid gap-2 rounded-2xl bg-ink-50 p-3 md:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            run(() => saveOptionGroupAction(formData), "Option group added", () => setAddingGroup(false));
          }}
        >
          <input type="hidden" name="serviceId" value={service.id} />
          <Input name="name" required placeholder="Group name, e.g. Detergent" className="md:col-span-2" />
          <Select name="optionType" defaultValue="addon">
            <option value="detergent">Detergent</option>
            <option value="fabcon">Fabric conditioner</option>
            <option value="addon">Add-on</option>
          </Select>
          <Select name="selectionType" defaultValue="single">
            <option value="single">Pick one</option>
            <option value="multiple">Pick any</option>
          </Select>
          <label className="flex items-center gap-2 text-xs font-semibold text-ink-700 md:col-span-2">
            <input type="checkbox" name="isRequired" className="h-4 w-4 accent-primary-500" /> Customer must choose
          </label>
          <div className="flex gap-2 md:col-span-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setAddingGroup(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" className="flex-1" loading={pending}>
              Add group
            </Button>
          </div>
        </form>
      ) : null}

      <footer className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-3">
        <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
          <FlaticonIcon name="edit" /> Edit
        </Button>
        {!addingGroup ? (
          <Button size="sm" variant="secondary" onClick={() => setAddingGroup(true)}>
            <FlaticonIcon name="plus" /> Option group
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-danger-700"
          loading={pending}
          onClick={() => {
            if (window.confirm(`Delete “${service.name}”? Customers won't be able to book it.`)) {
              run(() => deleteServiceAction(service.id), "Service deleted");
            }
          }}
        >
          <FlaticonIcon name="trash" /> Delete
        </Button>
      </footer>
    </article>
  );
}

function OptionGroup({ group }: { group: Group }) {
  const { pending, run } = useAction();
  const [adding, setAdding] = useState(false);

  return (
    <div className="rounded-2xl border border-ink-100 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink-800">
          {group.name}{" "}
          <span className="text-[11px] font-semibold text-ink-500">
            · {GROUP_TYPE_LABEL[group.option_type] ?? group.option_type} · {group.selection_type === "single" ? "pick one" : "pick any"}
            {group.is_required ? " · required" : ""}
          </span>
        </p>
        <button
          type="button"
          className="tw-focus rounded-lg p-1 text-ink-400 hover:text-danger-700"
          aria-label={`Delete ${group.name}`}
          onClick={() => window.confirm(`Delete the “${group.name}” group?`) && run(() => deleteOptionGroupAction(group.id), "Group deleted")}
        >
          <FlaticonIcon name="trash" />
        </button>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {group.service_options.map((option) => (
          <span key={option.id} className="inline-flex items-center gap-1 rounded-full bg-primary-50 py-1 pl-2.5 pr-1 text-xs font-semibold text-primary-700">
            {option.name} · {formatOptionPriceDelta({ price_delta: option.price_delta, price_type: option.price_type as "per_order" | "per_load" })}
            {option.is_default ? " · default" : ""}
            <button
              type="button"
              className="tw-focus inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-primary-100"
              aria-label={`Remove ${option.name}`}
              onClick={() => run(() => deleteOptionAction(option.id), "Option removed")}
            >
              <FlaticonIcon name="cross-small" className="text-[10px]" />
            </button>
          </span>
        ))}
        {!adding ? (
          <button type="button" onClick={() => setAdding(true)} className="rounded-full border border-dashed border-ink-300 px-2.5 py-1 text-xs font-semibold text-ink-600">
            + Option
          </button>
        ) : null}
      </div>
      {adding ? (
        <form
          className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-5"
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            run(() => addOptionAction(formData), "Option added", () => setAdding(false));
          }}
        >
          <input type="hidden" name="groupId" value={group.id} />
          <Input name="name" required placeholder="Name" className="col-span-2 h-9" />
          <Input name="priceDelta" type="number" min={0} step="0.5" placeholder="+₱" className="h-9" />
          <Select name="priceType" defaultValue="per_order" className="h-9">
            <option value="per_order">per order</option>
            <option value="per_load">per load</option>
          </Select>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-700">
            <input type="checkbox" name="isDefault" className="h-4 w-4 accent-primary-500" /> Default
          </label>
          <div className="col-span-2 flex gap-2 md:col-span-5">
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={pending}>
              Add option
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
