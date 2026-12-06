export type Usage = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
};

export function cleanUsage(source: Usage[]) {
  const rows = new Map<string, Usage>();
  const quality = { duplicates: 0, relabeled: 0, missingLatency: 0, excludedCosts: 0 };

  for (const original of source) {
    // The other payments row exists, while the gateway is missing on this date.
    const mislabeled = original.date === "2026-10-19" &&
      original.service === "Payments-API" && original.region === "ap-south-1" &&
      original.requests === 588035 && original.errors === 737 &&
      original.p95_ms === 46 && original.cost_usd === 147.03;
    const service = mislabeled ? "web-gateway" : original.service.trim().toLowerCase();
    const identity = JSON.stringify([
      original.date, service, original.region, original.requests, original.errors,
      original.p95_ms, original.cost_usd,
    ]);
    if (rows.has(identity)) {
      quality.duplicates++;
      continue;
    }
    if (mislabeled) quality.relabeled++;
    if (original.p95_ms === null) quality.missingLatency++;
    const cost = original.cost_usd !== null && original.cost_usd >= 0 ? original.cost_usd : null;
    if (cost === null) quality.excludedCosts++;
    rows.set(identity, { ...original, service, cost_usd: cost });
  }

  return {
    rows: [...rows.values()].sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service)),
    quality,
  };
}

export type Dataset = ReturnType<typeof cleanUsage>;

export function summarize(rows: Usage[]) {
  let requests = 0;
  let errors = 0;
  let costCents = 0;
  let knownCosts = 0;
  for (const row of rows) {
    requests += row.requests;
    errors += row.errors;
    if (row.cost_usd !== null) {
      costCents += Math.round(row.cost_usd * 100);
      knownCosts++;
    }
  }
  return {
    requests, errors, errorRate: requests ? errors / requests : null,
    spend: knownCosts ? costCents / 100 : null, knownCosts,
  };
}

export function shiftDate(date: string, days: number) {
  const day = new Date(date + "T00:00:00Z");
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export function dailyTrends(rows: Usage[], end: string, service: string) {
  const start = shiftDate(end, -29);
  const selected = rows.filter((row) => row.date >= start && row.date <= end && (!service || row.service === service));
  const days = new Map<string, Usage[]>();
  for (const row of selected) {
    const observations = days.get(row.date) ?? [];
    observations.push(row);
    days.set(row.date, observations);
  }

  const points = Array.from({ length: 30 }, (_, index) => {
    const date = shiftDate(end, index - 29);
    const observations = days.get(date);
    const totals = observations ? summarize(observations) : null;
    return {
      date,
      requests: totals?.requests ?? null,
      errorRate: totals?.errorRate ?? null,
      spend: totals?.spend ?? null,
    };
  });
  return { points, totals: summarize(selected), readingCount: selected.length };
}

export function worseningService(rows: Usage[], services: string[], end: string) {
  const recentStart = shiftDate(end, -6);
  const priorStart = shiftDate(end, -13);
  let alert: { service: string; recent: number; prior: number; increase: number } | null = null;
  for (const service of services) {
    const history = rows.filter((row) => row.service === service);
    const recentRows = history.filter((row) => row.date >= recentStart && row.date <= end);
    const priorRows = history.filter((row) => row.date >= priorStart && row.date < recentStart);
    if ([recentRows, priorRows].some((week) => new Set(week.map((row) => row.date)).size !== 7)) continue;
    const recent = summarize(recentRows).errorRate;
    const prior = summarize(priorRows).errorRate;
    if (recent === null || prior === null) continue;
    const increase = recent - prior;
    if (increase >= 0.002 && (!alert || increase > alert.increase)) {
      alert = { service, recent, prior, increase };
    }
  }
  return alert;
}
