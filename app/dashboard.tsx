"use client";

import { useState } from "react";
import { ChartColumnBig } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { filterReadings, paginateReadings, sortRows, type Filters, type Sort } from "@/domain/readings";
import { shiftDate, summarize, worseningService, type Dataset } from "@/domain/usage";
import FilterDialog from "./filter-dialog";
import SortHeading from "./sort-heading";
import TrendCharts from "./trend-charts";

const integer = new Intl.NumberFormat("en-US");
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const rate = (value: number | null) => value === null ? "—" : (value * 100).toFixed(2) + "%";
const dateLabel = (date: string) => shortDate.format(new Date(date + "T00:00:00Z"));

const summaryColumns = [
  ["name", "Service", false], ["region", "Region", false], ["requests", "Requests", true],
  ["errorRate", "Error rate", true], ["spend", "Recorded spend", true],
] as const;
const readingColumns = [
  ["date", "Date"], ["service", "Service"], ["requests", "Requests"],
  ["errors", "Errors"], ["p95_ms", "P95 latency"], ["cost_usd", "Spend"],
] as const;
type SummaryKey = (typeof summaryColumns)[number][0];
type ReadingKey = (typeof readingColumns)[number][0];

export default function Dashboard({ dataset }: { dataset: Dataset }) {
  const { rows } = dataset;
  const earliest = rows[0].date;
  const latest = rows[rows.length - 1].date;
  const serviceNames = [...new Set(rows.map((row) => row.service))].sort();
  const regions = [...new Set(rows.map((row) => row.region))].sort();
  const defaults: Filters = { services: [], region: "", from: earliest, through: latest, ranges: {} };
  const [filters, setFilters] = useState<Filters>(defaults);
  const [summarySort, setSummarySort] = useState<Sort<SummaryKey>>({ key: "errorRate", direction: "descending" });
  const [readingSort, setReadingSort] = useState<Sort<ReadingKey>>({ key: "date", direction: "ascending" });
  const [page, setPage] = useState<number | null>(null);

  const summaryStart = shiftDate(latest, -29);
  const summaryRows = rows.filter((row) => row.date >= summaryStart);
  const services = [...new Set(summaryRows.map((row) => row.service))];
  const alert = worseningService(summaryRows, services, latest);
  const summaries = sortRows(services.map((name) => {
    const history = summaryRows.filter((row) => row.service === name);
    return { name, region: [...new Set(history.map((row) => row.region))].join(", "), ...summarize(history) };
  }), summarySort);
  const readings = paginateReadings(sortRows(filterReadings(rows, filters), readingSort), page);

  function applyFilters(next: Filters) {
    setFilters(next);
    setPage(readingSort.key === "date" && readingSort.direction === "ascending" ? null : 1);
  }

  return (
    <div className="brief-shell min-h-screen">
      <header className="masthead">
        <div className="frame py-4">
          <div className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="brand-mark" aria-hidden="true"><ChartColumnBig size={20} /></span> ServiceBar
          </div>
        </div>
      </header>
      <main className="frame pb-14 pt-8 sm:pt-12">
        <div className="mb-7">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Welcome</h1>
          <p className="muted mt-2">Your morning brief is ready.</p>
        </div>

        <TrendCharts rows={summaryRows} latest={latest} services={serviceNames} />

        {alert && (
          <aside className="alert-panel mb-7" aria-live="polite">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="alert-badge">Needs attention</Badge>
              <h2 className="font-semibold">{alert.service} error rate is rising</h2>
            </div>
            <p className="text-sm">
              {rate(alert.prior)} → <strong>{rate(alert.recent)}</strong> across consecutive seven-day windows ending {dateLabel(latest)}.
            </p>
          </aside>
        )}

        <section className="table-panel" aria-labelledby="services-title">
          <div className="panel-heading">
            <div>
              <h2 id="services-title" className="text-lg font-semibold">Service performance</h2>
              <p className="muted text-sm">Last 30 days</p>
            </div>
          </div>
            <Table>
              <TableHeader><TableRow>
                {summaryColumns.map(([field, label, alignRight]) => (
                  <SortHeading key={field} field={field} label={label} alignRight={alignRight}
                    sort={summarySort} onSort={setSummarySort} />
                ))}
              </TableRow></TableHeader>
              <TableBody>
                {summaries.map((row) => (
                  <TableRow key={row.name}>
                    <TableCell>{row.name}</TableCell>
                    <TableCell className="muted">{row.region}</TableCell>
                    <TableCell className="text-right tabular-nums">{integer.format(row.requests)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{rate(row.errorRate)}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.spend === null ? "—" : dollars.format(row.spend)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
        </section>

        {!alert && (
          <p className="muted mt-3 text-sm">{shiftDate(latest, -13) >= earliest ? "No service crossed the 0.20 percentage-point alert threshold." : "Trend alerts need two complete weeks."}</p>
        )}
        <section className="table-panel mt-5" aria-labelledby="readings-title">
          <div className="panel-heading">
            <h2 id="readings-title" className="text-lg font-semibold">Readings</h2>
            <FilterDialog filters={filters} defaults={defaults} services={serviceNames} regions={regions} onApply={applyFilters} />
          </div>
            <Table>
              <TableHeader><TableRow>
                {readingColumns.map(([field, label]) => (
                  <SortHeading key={field} field={field} label={label} sort={readingSort} onSort={(sort) => {
                    setReadingSort(sort);
                    setPage(sort.key === "date" && sort.direction === "ascending" ? null : 1);
                  }} />
                ))}
              </TableRow></TableHeader>
              <TableBody>
                {readings.rows.map((row) => (
                  <TableRow key={row.date + row.service}>
                    <TableCell>{dateLabel(row.date)}</TableCell><TableCell>{row.service}</TableCell>
                    <TableCell>{integer.format(row.requests)}</TableCell><TableCell>{integer.format(row.errors)}</TableCell>
                    <TableCell>{row.p95_ms === null ? "Unavailable" : integer.format(row.p95_ms) + " ms"}</TableCell>
                    <TableCell>{row.cost_usd === null ? "Excluded" : dollars.format(row.cost_usd)}</TableCell>
                  </TableRow>
                ))}
                {readings.total === 0 && (
                  <TableRow><TableCell colSpan={readingColumns.length} className="muted py-6">
                    No readings match these filters.
                  </TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3">
            <nav className="flex items-center gap-2" aria-label="Readings pages">
              <Button variant="outline" disabled={readings.page === 1} onClick={() => setPage(readings.page - 1)}>Previous</Button>
              <span className="muted whitespace-nowrap text-sm">Page {readings.page} of {readings.pageCount}</span>
              <Button variant="outline" disabled={readings.page === readings.pageCount} onClick={() => setPage(readings.page + 1)}>Next</Button>
            </nav>
            <p className="muted ml-auto whitespace-nowrap text-sm tabular-nums" aria-live="polite">
              {readings.lower}-{readings.upper} of {readings.total}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
