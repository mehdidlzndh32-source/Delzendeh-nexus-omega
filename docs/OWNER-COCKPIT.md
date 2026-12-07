# Owner Executive Cockpit — design/implementation notes

## Scope

`owner.html` is a responsive Persian owner-cockpit prototype based on the Master Design Specification. It contains an executive KPI strip, illustrative organization network, revenue scenario panel, sample agent telemetry, governance/risk disclosures, and a local human-review queue. The visual network is a small Canvas 2D illustration, not Three.js/WebGL. Revenue and status values are hard-coded sample values. Queue decisions only update this browser's localStorage and have no external effect.

## View map

1. Executive brief + KPI strip: illustrative MRR, projected ARR, LTV/CAC, and AI cost.
2. Conceptual digital twin: static organizational nodes with canvas particle effects, pause control, and simplified visual mode.
3. Revenue spine: 12-point illustrative trend; scenario selector adjusts an arbitrary chart index and is not a forecast or financial advice.
4. Agent orchestra: static sample agents and cost/value values.
5. Governance and explainability: explicitly unassessed controls and source disclosure.
6. HITL queue: local-only demo actions; approving is not authorization or execution.

## Deliberate deviations from production requirements

- No real-time WebSocket/SSE, live data ingestion, AI/LLM, agent tools, payments, billing, accounting ledger, or revenue attribution.
- No 3D engine, 60 FPS guarantee, WebGPU fallback, physics worker, model radar, or anomaly-detection model.
- No verified compliance claim. GDPR, SOC 2, ISO 27001 require organizational controls and independent evidence; UI badges cannot provide certification.
- No API or secrets are configured. This prototype does not connect to Supabase or WordPress.

## Production architecture gates

Before adding data-backed features, define the owner identity model, tenant scopes, source-of-truth for financial events, currency/tax policy, event schemas, retention, access reviews, and regional hosting. Use server-side ingestion with authenticated providers, idempotency, rate limits, event provenance, signed webhook verification, redaction, and observability. Revenue KPIs must be calculated from reconciled ledger records and labeled by period, currency, recognition method, and confidence.

A live digital twin should be a progressive enhancement: keep an accessible 2D semantic view as the default fallback, respect reduced motion, avoid conveying inaccurate precision, and degrade gracefully on unsupported devices. Measure actual performance before adopting the target budgets in the brief.

## AI and action governance

The cockpit must never let a language model mint its own authority. All AI output should be labeled as generated, cite authorized sources, include uncertainty, and be stored as a proposal. Use least privilege, typed allowlisted tools, separate read/write credentials, human approval for side effects, idempotency, immutable audit, budgets, timeouts, rate limits, rollback, and a global kill switch. Financial transfers, clinical decisions, aviation/maritime command, industrial safety control, hiring, and legal commitments remain outside autonomous operation.

## Acceptance checks for this prototype

- Responsive layout and keyboard-operable controls.
- Reduced-motion preference stops animation by default; pause toggle is available.
- 2D simplification control and visible demo/data notices.
- Searchable inspectable source and no external side effects from decision buttons.
