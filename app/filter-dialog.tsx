"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { numericFields, rangeFields, type Filters, type RangeField } from "@/domain/readings";

const categories = [["Service", "Service"], ["Region", "Region"], ["Date range", "Date range"]] as const;
const emptyRange = { from: "", through: "" };

export default function FilterDialog({ filters, defaults, services, regions, onApply }: {
  filters: Filters;
  defaults: Filters;
  services: string[];
  regions: string[];
  onApply: (filters: Filters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<(typeof categories)[number][0] | RangeField>("Service");
  const [draft, setDraft] = useState(filters);
  const active = Number(filters.services.length > 0) + Number(!!filters.region) +
    Number(filters.from !== defaults.from || filters.through !== defaults.through) +
    numericFields.filter((field) => filters.ranges[field]?.from || filters.ranges[field]?.through).length;
  const invalidDates = !draft.from || !draft.through || draft.from < defaults.from ||
    draft.through > defaults.through || draft.from > draft.through;
  const invalidNumbers = numericFields.some((field) => {
    const { from, through } = draft.ranges[field] ?? emptyRange;
    return !Number.isFinite(Number(from)) || !Number.isFinite(Number(through)) ||
      Number(from) < 0 || Number(through) < 0 ||
      (!!from && !!through && Number(from) > Number(through));
  });
  const invalid = invalidDates || invalidNumbers;
  const numberField = category === "Service" || category === "Region" || category === "Date range" ? null : category;

  function setBound(field: RangeField, bound: "from" | "through", value: string) {
    setDraft((current) => ({
      ...current,
      ranges: { ...current.ranges, [field]: { ...emptyRange, ...current.ranges[field], [bound]: value } },
    }));
  }

  function toggleService(service: string, checked: boolean) {
    setDraft((current) => ({
      ...current,
      services: checked ? [...current.services, service] : current.services.filter((name) => name !== service),
    }));
  }

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => {
      if (nextOpen) {
        setDraft(filters);
        setCategory("Service");
      }
      setOpen(nextOpen);
    }}>
      <Dialog.Trigger render={<Button variant="outline" size="lg" />}>
        Filters{active ? ` (${active})` : ""}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-black/45" />
        <Dialog.Popup className="filter-dialog fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-xl bg-white shadow-xl">
          <div className="border-b px-5 py-4">
            <Dialog.Title className="text-lg font-semibold">Filters</Dialog.Title>
            <Dialog.Description className="muted text-sm">Choose which readings to include.</Dialog.Description>
          </div>
          <form onSubmit={(event) => {
            event.preventDefault();
            if (invalid) return;
            onApply(draft);
            setOpen(false);
          }}>
            <div className="grid min-h-44 grid-cols-[7rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)]">
              <div role="group" aria-label="Filter categories" className="space-y-1 border-r bg-[#f1f5f2] p-2 sm:p-3">
                {[...categories, ...numericFields.map((field) => [field, rangeFields[field]] as const)].map(([key, label]) => (
                  <Button key={key} type="button" variant="ghost" aria-pressed={key === category}
                    className="h-auto min-h-8 w-full justify-start whitespace-normal text-left aria-pressed:bg-white aria-pressed:font-semibold"
                    onClick={() => setCategory(key)}>{label}</Button>
                ))}
              </div>
              <div role="group" aria-label={numberField ? rangeFields[numberField] : category} className="p-3 sm:p-5">
                {category === "Service" && (
                  <div className="space-y-1">
                    <p className="muted mb-2 text-xs">Leave all unchecked to include every service.</p>
                    {services.map((service) => (
                      <label key={service} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[#f1f5f2]">
                        <input type="checkbox" className="size-4 shrink-0 accent-[#145c3f]"
                          checked={draft.services.includes(service)}
                          onChange={(event) => toggleService(service, event.target.checked)} />
                        {service}
                      </label>
                    ))}
                  </div>
                )}
                {category === "Region" && (
                  <label className="control">Region
                    <select value={draft.region} onChange={(event) => setDraft({ ...draft, region: event.target.value })}>
                      <option value="">All regions</option>
                      {regions.map((region) => <option key={region}>{region}</option>)}
                    </select>
                  </label>
                )}
                {category === "Date range" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="control">From
                      <Input type="date" min={defaults.from} max={defaults.through} value={draft.from}
                        onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
                    </label>
                    <label className="control">To
                      <Input type="date" min={defaults.from} max={defaults.through} value={draft.through}
                        onChange={(event) => setDraft({ ...draft, through: event.target.value })} />
                    </label>
                  </div>
                )}
                {numberField && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="control">From
                      <Input type="number" min={0} step="any" placeholder="No minimum"
                        value={draft.ranges[numberField]?.from ?? ""}
                        onChange={(event) => setBound(numberField, "from", event.target.value)} />
                    </label>
                    <label className="control">To
                      <Input type="number" min={0} step="any" placeholder="No maximum"
                        value={draft.ranges[numberField]?.through ?? ""}
                        onChange={(event) => setBound(numberField, "through", event.target.value)} />
                    </label>
                  </div>
                )}
                {invalidDates && <p className="mt-3 text-sm text-red-700" role="alert">Choose dates within the available range and put From on or before To.</p>}
                {invalidNumbers && <p className="mt-3 text-sm text-red-700" role="alert">Use nonnegative values and put From at or below To.</p>}
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t px-3 py-3 sm:px-5">
              <Button type="button" variant="ghost" onClick={() => setDraft(defaults)}>Clear all</Button>
              <div className="flex gap-2">
                <Dialog.Close render={<Button type="button" variant="outline" />}>Cancel</Dialog.Close>
                <Button type="submit" disabled={invalid}>Apply filters</Button>
              </div>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
