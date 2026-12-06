import type { Usage } from "./usage";

export const pageSize = 100;

export const rangeFields = {
  requests: "Requests",
  errors: "Errors",
  p95_ms: "p95 latency (ms)",
  cost_usd: "Spend (USD)",
};

export type RangeField = keyof typeof rangeFields;
export const numericFields = Object.keys(rangeFields) as RangeField[];
export type Range = { from: string; through: string };
export type Filters = {
  services: string[];
  region: string;
  from: string;
  through: string;
  ranges: Partial<Record<RangeField, Range>>;
};
export type Sort<Key> = { key: Key; direction: "ascending" | "descending" };

export function filterReadings(rows: Usage[], filters: Filters) {
  return rows.filter((row) => {
    if ((filters.services.length && !filters.services.includes(row.service)) ||
        (filters.region && row.region !== filters.region) ||
        row.date < filters.from || row.date > filters.through) return false;
    return numericFields.every((field) => {
      const range = filters.ranges[field];
      if (!range || (!range.from && !range.through)) return true;
      const value = row[field];
      return value !== null &&
        (!range.from || value >= Number(range.from)) &&
        (!range.through || value <= Number(range.through));
    });
  });
}

export function sortRows<Row, Key extends keyof Row>(rows: Row[], { key, direction }: Sort<Key>) {
  return [...rows].sort((a, b) => {
    const left = a[key];
    const right = b[key];
    if (left === right) return 0;
    if (left == null) return 1;
    if (right == null) return -1;
    const comparison = typeof left === "number" && typeof right === "number"
      ? left - right : String(left).localeCompare(String(right));
    return direction === "ascending" ? comparison : -comparison;
  });
}

export function paginateReadings(rows: Usage[], requestedPage: number | null) {
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(requestedPage ?? pageCount, pageCount);
  const offset = (page - 1) * pageSize;
  return {
    rows: rows.slice(offset, offset + pageSize),
    page, pageCount,
    lower: rows.length ? offset + 1 : 0,
    upper: Math.min(offset + pageSize, rows.length),
    total: rows.length,
  };
}
