import { TableHead } from "@/components/ui/table";
import type { Sort } from "@/domain/readings";

export default function SortHeading<Key extends string>({ field, label, sort, onSort, alignRight }: {
  field: Key;
  label: string;
  sort: Sort<Key>;
  onSort: (sort: Sort<Key>) => void;
  alignRight?: boolean;
}) {
  const active = sort.key === field ? sort.direction : undefined;
  return (
    <TableHead scope="col" aria-sort={active}>
      <div className={`flex items-center gap-1.5 ${alignRight ? "justify-end" : ""}`}>
        {label}
        <span className="inline-flex gap-0.5">
          {(["ascending", "descending"] as const).map((direction) => (
            <button key={direction} type="button" className="sort-arrow"
              aria-label={`Sort ${label} ${direction}`} aria-pressed={active === direction}
              onClick={() => onSort({ key: field, direction })}>
              <span aria-hidden="true">{direction === "ascending" ? "▴" : "▾"}</span>
            </button>
          ))}
        </span>
      </div>
    </TableHead>
  );
}
