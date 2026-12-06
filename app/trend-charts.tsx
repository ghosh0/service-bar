import { useState } from "react";
import { dailyTrends, type Usage } from "@/domain/usage";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const requestFormat = new Intl.NumberFormat("en-US");
const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const compactTotal = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compactDollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2,
});
const dateLabel = (date: string) => dateFormat.format(new Date(date + "T00:00:00Z"));
const percent = (value: number) => (value * 100).toFixed(2) + "%";

const charts = [
  {
    field: "requests", title: "Requests", color: "var(--trend-requests)",
    formatAxis: (value: number) => compactFormat.format(value), formatValue: (value: number) => requestFormat.format(value),
    formatTotal: (value: number) => compactTotal.format(value)
  },
  {
    field: "errorRate", title: "Error rate", color: "var(--trend-errors)",
    formatAxis: percent, formatValue: percent, formatTotal: percent
  },
  {
    field: "spend", title: "Recorded spend", color: "var(--trend-spend)",
    formatAxis: (value: number) => compactDollars.format(value), formatValue: (value: number) => dollars.format(value),
    formatTotal: (value: number) => dollars.format(value)
  },
] as const;

function axisLimit(peak: number) {
  if (peak <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(peak));
  return Math.ceil(peak / magnitude) * magnitude;
}

export default function TrendCharts({ rows, latest, services }: { rows: Usage[]; latest: string; services: string[] }) {
  const [service, setService] = useState("");
  const { points: days, totals, readingCount } = dailyTrends(rows, latest, service);

  return (
    <section className="table-panel mb-5" aria-labelledby="trend-title">
      <div className="panel-heading flex-wrap">
        <div>
          <h2 id="trend-title" className="text-lg font-semibold">Last 30-day trends</h2>
        </div>
        <label className="control w-full sm:w-48">Select service
          <select value={service} onChange={(event) => setService(event.target.value)}>
            <option value="">All services</option>
            {services.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-4 px-4 pb-4 sm:px-5 sm:pb-5 lg:grid-cols-3">
        {charts.map(({ field, title, color, formatAxis, formatValue, formatTotal }) => {
          const limit = axisLimit(Math.max(...days.map((day) => day[field] ?? 0)));
          const total = totals[field];
          const detail = field === "spend"
            ? `${totals.knownCosts} of ${readingCount} cost readings included`
            : field === "requests" ? `${requestFormat.format(totals.requests)} observed requests`
              : `${requestFormat.format(totals.errors)} errors across all requests`;
          return (
            <figure key={field} className="trend-chart rounded-lg border p-3 sm:p-4">
              <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-semibold">{title}</span>
                <span className="font-semibold tabular-nums" title={detail} aria-live="polite">
                  {total === null ? "Unavailable" : formatTotal(total)}
                </span>
              </figcaption>
              <div className="trend-grid">
                <div className="trend-axis muted text-xs tabular-nums" aria-hidden="true">
                  {limit > 0 && <><span>{formatAxis(limit)}</span><span>{formatAxis(limit / 2)}</span></>}
                  <span>{formatAxis(0)}</span>
                </div>
                <ol className="trend-bars" aria-label={`Daily ${title.toLowerCase()} for ${service || "all services"}`}>
                  {days.map((day) => {
                    const value = day[field];
                    const label = `${dateLabel(day.date)}: ${value === null ? "Unavailable" : formatValue(value)}`;
                    return (
                      <li key={day.date} title={label}>
                        <span className="sr-only">{label}</span>
                        {value !== null && value > 0 && limit > 0 && (
                          <span className="trend-bar" aria-hidden="true" style={{ height: `${value / limit * 100}%`, backgroundColor: color }} />
                        )}
                      </li>
                    );
                  })}
                </ol>
                <div className="trend-dates muted flex justify-between text-xs" aria-hidden="true">
                  <span>{dateLabel(days[0].date)}</span><span>{dateLabel(days[14].date)}</span><span>{dateLabel(latest)}</span>
                </div>
              </div>
            </figure>
          );
        })}
      </div>
    </section>
  );
}
