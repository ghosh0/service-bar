import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cleanUsage, dailyTrends, summarize, worseningService } from "../domain/usage.ts";
import { filterReadings, paginateReadings, sortRows } from "../domain/readings.ts";

const source = JSON.parse(readFileSync("service-usage.json", "utf8"));
const { rows, quality } = cleanUsage(source);

test("cleans the export and restores one row per service per date", () => {
  assert.deepEqual(quality, { duplicates: 1, relabeled: 1, missingLatency: 2, excludedCosts: 1 });
  assert.equal(rows.length, 240);
  assert.equal(new Set(rows.map(({ date, service }) => date + "/" + service)).size, 240);
  assert.equal(rows.find((row) => row.date === "2026-10-19" && row.service === "web-gateway")?.requests, 588035);
  assert.deepEqual(rows.map((row) => row.date), rows.map((row) => row.date).sort());
  assert.equal(summarize(rows).knownCosts, 239);
  assert.equal(summarize(rows.filter((row) => row.cost_usd === null)).spend, null);
});

test("detects the largest week over week weighted error-rate increase", () => {
  const alert = worseningService(rows, [...new Set(rows.map((row) => row.service))], "2026-10-30");
  assert.equal(alert?.service, "search");
  assert.equal(alert?.prior.toFixed(5), "0.00841");
  assert.equal(alert?.recent.toFixed(5), "0.02695");
  assert.equal(worseningService(rows, ["search"], "2026-10-06"), null);
});

test("opens on the last ascending date page and limits full pages to 100 records", () => {
  const sorted = sortRows(rows, { key: "date", direction: "ascending" });
  const first = paginateReadings(sorted, 1);
  const last = paginateReadings(sorted, null);
  assert.deepEqual([first.lower, first.upper, first.rows.length], [1, 100, 100]);
  assert.deepEqual([last.page, last.lower, last.upper, last.total], [3, 201, 240, 240]);
  assert.equal(last.rows[0].date, "2026-10-26");
  assert.equal(last.rows.at(-1).date, "2026-10-30");
  assert.equal(sortRows(rows, { key: "date", direction: "descending" })[0].date, "2026-10-30");
});

test("combines inclusive ranges and leaves missing values at the end of a numeric sort", () => {
  const filtered = filterReadings(rows, {
    services: ["search"], region: "ap-southeast-1", from: "2026-10-09", through: "2026-10-10",
    ranges: {
      requests: { from: "141098", through: "" },
      errors: { from: "", through: "1695" },
      p95_ms: { from: "230", through: "248" },
      cost_usd: { from: "71.05", through: "71.05" },
    },
  });
  assert.deepEqual(filtered.map((row) => row.date), ["2026-10-10"]);
  assert.equal(sortRows(rows, { key: "p95_ms", direction: "ascending" }).at(-1).p95_ms, null);
  assert.equal(sortRows(rows, { key: "cost_usd", direction: "descending" }).at(-1).cost_usd, null);
});

test("includes any checked service and defaults to every service when none are checked", () => {
  const filters = { services: [], region: "", from: "2026-10-30", through: "2026-10-30", ranges: {} };
  assert.equal(filterReadings(rows, filters).length, 8);
  const selected = filterReadings(rows, { ...filters, services: ["reports", "search"] });
  assert.deepEqual(selected.map((row) => row.service), ["reports", "search"]);
});

test("builds 30 daily chart points and recalculates summary values for the selected service", () => {
  const all = dailyTrends(rows, "2026-10-30", "");
  const search = dailyTrends(rows, "2026-10-30", "search");
  const latest = rows.filter((row) => row.date === "2026-10-30");
  const requests = latest.reduce((sum, row) => sum + row.requests, 0);
  const errors = latest.reduce((sum, row) => sum + row.errors, 0);

  assert.equal(all.points.length, 30);
  assert.equal(all.points[0].date, "2026-10-01");
  assert.deepEqual(all.points.at(-1), { date: "2026-10-30", requests, errorRate: errors / requests, spend: summarize(latest).spend });
  assert.deepEqual(search.points.at(-1), { date: "2026-10-30", requests: 276439, errorRate: 9911 / 276439, spend: 132.04 });
  assert.equal(search.points[8].spend, null);
  assert.equal(all.totals.spend, 16860.28);
  assert.deepEqual(search.totals, summarize(rows.filter((row) => row.service === "search")));
  assert.equal(search.totals.knownCosts, 29);
});
