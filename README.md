# ServiceBar

Run `npm run launch` from the project folder with Node.js 22.18 or later.
It installs the locked dependencies and starts the dashboard at http://localhost:3000.
If the dependencies are already installed, `npm run dev` starts the server directly.

Run `npm test` to check the data corrections and trend calculation.
`npm run build` checks the production build.

## How it works

- `GET /api/usage` returns the cleaned observations and counts of issues found in the export.
- Readings starts on the last page in ascending date order. Each page holds up to 100 records. The Filters dialog accepts multiple services and narrows readings by region, dates, requests, errors, p95 latency, or recorded spend. Range endpoints are inclusive. A numeric range excludes readings with no value for that metric.
- The trend charts and Service performance use the latest 30 days in the export. The chart selector switches daily requests, error rate, and recorded spend and their 30-day summaries from all services to one service. Requests and spend are summed, and error rate is total errors divided by total requests.
- The alert compares the two complete seven-day windows ending on the latest export date. It shows the largest increase of at least 0.20 percentage points.

## Data handling

The original JSON is preserved. The cleaner produces 240 observations across 30 dates and eight services.

| Observation | Handling |
|---|---|
| October 12 has an exact duplicate for `payments-api`. | Keep one record. |
| October 19 has a `Payments-API` row alongside the normal `payments-api` row. | Relabel this specific record to `web-gateway`. The gateway entry is otherwise missing, and request volume, latency, and cost match nearby gateway readings. This attribution is inferred. |
| October 5 `media-resize` and October 15 `auth-api` have null p95 latency. | Show “Unavailable” and keep the other readings. |
| October 9 `search` has a negative cost of −$130.28. | Exclude it from recorded spend as unverified. Keep the row’s other readings. |
| Source rows around October 25–26 are out of chronological order. | Sort by date and service before serving the data. |

## What I’d do differently

I built what I thought would be most useful within the time I had. With more time, I’d ask operations leads for feedback on what helps them make decisions during their morning review and what information the dashboard is missing. I’d use that feedback to decide what to add or improve.
