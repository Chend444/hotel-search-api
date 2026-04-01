# hotel-search-api

Node.js (Express + TypeScript) API for aggregating hotel availability across vendor providers.

## Requirements
- Node.js 20+ (works with Node 24)

## Install
```bash
npm install
```

## Run (dev)
```bash
npm run dev
```

Default port: `3001`

Health check:
- `GET http://localhost:3001/health`

Runtime config:
- `GET http://localhost:3001/api/config`

## Search (JSON endpoint)
`POST http://localhost:3001/api/search`

Body example (matches the PDF vendor query contract):
```json
{
  "query": {
    "ski_site": 1,
    "from_date": "03/04/2025",
    "to_date": "03/11/2025",
    "group_size": 4
  }
}
```

Notes:
- The backend fans out vendor calls for capacities **group_size..10** and aggregates the results.
- Aggregated offers are sorted by **price ascending**.

## Search (SSE streaming endpoint)
`GET http://localhost:3001/api/search/stream?ski_site=1&from_date=03/04/2025&to_date=03/11/2025&group_size=4`

Example (curl):
```bash
curl -N "http://localhost:3001/api/search/stream?ski_site=1&from_date=03/04/2025&to_date=03/11/2025&group_size=4"
```

Events:
- `meta`: stream accepted + basic info
- `partial`: offers from a single vendor+capacity call (arrives as soon as each call completes)
- `partialError`: a vendor+capacity call failed (search continues)
- `done`: final summary (errors + aggregated offers sent during partial events)

## Architecture notes
- Vendor integration uses a strategy interface (`src/vendors/VendorProvider.ts`).
- The mock vendor provider calls the PDF endpoint (`src/vendors/mock/MockVendorProvider.ts`).
- `SearchService` handles fan-out concurrency, normalization, dedupe, and sorting.

## Assumptions
- Dates are provided as `MM/DD/YYYY` (per the PDF example).
- Currency is treated as `GBP` for the mock vendor response (the mock response doesn’t include a currency code).

## Stress testing (optional)
Install deps and run:
```bash
npm install
```

Environment variables:
- `PORT` (default `3001`)
- `VENDOR_CONCURRENCY` (default `6`)
- `VENDOR_TIMEOUT_MS` (default `5000`)
- `SEARCH_DEADLINE_MS` (default `12000`)

Example load test (autocannon):
```bash
npx autocannon -c 20 -d 20 -p 1 -t 30 -m POST -H content-type=application/json -i scripts/stress-body.json http://localhost:3001/api/search
```

## Production notes / next steps
- **Timeout tuning**: choose sensible defaults per vendor; consider separate connect/read timeouts.
- **Retries + circuit breaker**: retry transient 5xx/timeouts with jitter; add a circuit breaker per vendor to fail fast during outages.
- **Rate limiting**: add per-IP limits, especially on `/api/search/stream` (SSE connections are long-lived).
- **Observability**: request IDs + structured logs; metrics endpoint (latency, error rate, vendor timeouts).
- **API contract**: publish an OpenAPI spec and generate a typed client for the React app.