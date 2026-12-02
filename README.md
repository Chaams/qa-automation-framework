# qa-automation-framework

Test automation framework with its own system under test: a small shop (REST API + UI) and an invoice service.
No public demo site, so results do not depend on someone else's uptime.

| Layer | What is checked |
|---|---|
| `tests/e2e` | Login, checkout, stock, WCAG A/AA (axe) on Chromium, Firefox and WebKit, with a Page Object |
| `tests/api` | JSON Schema contracts, boundary values, malformed input |
| `tests/security` | Authentication, IDOR, mass assignment |
| `tests/kafka` | Order → invoice, duplicate events (idempotency), dead-letter topic |
| `perf` | k6 thresholds on order creation (P95 < 200 ms, P99 < 500 ms, errors < 1 %) |

Each test title carries its requirement (`[REQ-CHECKOUT]`), and the run writes `results/junit.xml`.

```bash
npm install && npx playwright install
npm test                 # API, security and UI (starts the shop itself)
npm run test:smoke       # fast subset

docker compose up -d     # Kafka flow
npm run invoice-service  # in a second terminal
npm run test:kafka

npm run app              # load test, with k6 in a second terminal
k6 run perf/load.k6.js
```

## Known limits
- The accessibility test is skipped on Firefox: axe-core crashes the Playwright Firefox page. Chromium and WebKit cover it.
- The shop and the invoice service keep their state in memory; they exist to be tested, not deployed.
