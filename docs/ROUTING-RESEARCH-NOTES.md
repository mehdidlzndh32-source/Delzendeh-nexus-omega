# Routing and settlement research notes

## Implementation in this repository

`route-planner.html` and `route-planner-core.mjs` provide an interactive, deterministic, multi-objective path planner over a small curated directed graph. It evaluates additive cost and hours, multiplies edge reliability estimates, respects hard bounds, and returns a bounded Pareto set ranked using user-selected normalized weights. Tests are in `tests/route-planner.test.mjs` and run with Node's built-in runner:

```bash
node --test tests/route-planner.test.mjs
```

All graph inputs are fabricated demo values. The USD-like index is not a quote, the reliability is not statistically calibrated, and `settlement` is only a graph label. No supplier, carrier, payment provider, chain, API, market, competitor website, or account is contacted. No purchase, remittance, trade, blockchain transaction, scraping, or autonomous action occurs.

## Model selection and limits

The path planner is a transparent small-graph baseline, not SPN, Deep FLPO, a commercial optimizer, or a proof of globally shortest/cheapest route. Bounded simple-path enumeration can grow exponentially; it is capped and reports a budget error rather than pretending to scale. For a real optimization problem, collect representative data, define units and service constraints, compare exact baselines and heuristics on the same hardware/workload, report confidence intervals and optimality gaps, and independently review the paper/code/license before selecting a model.

A published/preprint model result on a particular benchmark does not imply the same latency, accuracy, cost, or feasibility for supplier selection, customs, payment compliance, FX, or real-time multi-agent operation. Verify publication status and benchmark protocol from primary research sources. Treat promotional or arena statistics as unverified until methods, population, incentives, and reproducibility are independently examined. This project makes no 94%, 100x, 1500x, sub-cent, or savings guarantee.

## Real integrations: gates before pilot

1. Select one narrow, low-risk business flow and one country/organization; define accepted outcomes and accountable operator.
2. Obtain authorized supplier/carrier quotes through their official sandbox/API, with timestamp, currency, route, service level, expiry, surcharge, and provenance.
3. Model customs, sanctions, data residency, insurance, tax, and operational delays as hard constraints or reviewed risk terms—not just a weighted scalar.
4. Store source quote and event IDs; handle stale data, retries, rate limits, idempotency, and reconciliation.
5. Benchmark the planner on historical cases in shadow mode; compare to the incumbent/manual route and an exact solver on small cases.
6. Require operator approval to book/submit anything. Do not expose credentials to browser code.
7. Consider payment rails only after legal counsel and a licensed provider validate permitted jurisdictions, customer eligibility, KYC/AML, settlement finality, dispute/chargeback, custody, tax, fee schedule, and reconciliation.
8. Enable real transfers only through provider-hosted/authorized flows with explicit human authorization, transaction limits, monitoring, and incident/rollback plan. The route planner itself must never hold keys or initiate payments.

## Competitive intelligence

Use authorized data sources and provider terms. Do not scrape authenticated, access-controlled, or rate-limited websites without permission. Normalize public price observations with retrieval time, source URL, region, product match, currency, tax/shipping status, and confidence. Keep recommendations as proposals, not automatic price changes.

## Fastest responsible rollout

- **Today:** run local UI and tests; agree a one-page pilot definition.
- **Pilot preparation:** provision staging credentials in secret manager, connect a single read-only quote source, test consent and access boundaries, and capture baseline route outcomes.
- **Shadow pilot:** generate recommendations only; humans continue making/booking decisions. Compare cost, ETA, failure rate, and operator workload for a pre-agreed period.
- **Go/no-go:** only after data-quality, security, legal, performance and user acceptance review; document owner, rollback, and permitted scope.

This sequence is typically faster and less costly than starting with global autonomous settlement, because it tests the highest-risk assumptions before committing to broad integrations. It is not a claim of guaranteed commercial success.
