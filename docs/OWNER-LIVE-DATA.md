# Fast path: live-data staging checklist

This repository now provides an interactive Three.js digital-twin visualization and an optional authenticated Supabase owner-metrics reader. It is not deployed, and neither the 3D visualization nor the Supabase connector implies that external telemetry is live by default.

## What runs immediately

- Open `owner.html` through an HTTPS/static host or local server. The Three.js scene loads from a pinned CDN; if WebGL/module loading fails, the existing Canvas 2D diagram remains as fallback.
- Drag the 3D scene to rotate, use the wheel to zoom, click a node for its label, pause animation, and switch to the flat view. Reduced-motion preferences pause animation by default.
- The KPI cards, sample agent states, forecast, and review queue remain demo data until a valid authenticated Supabase connection is configured.

## Configure a real owner read path

1. Apply migrations `202612070001_core.sql`, `202612070002_governance_research.sql`, and `202612070003_owner_metrics.sql` to a disposable local Supabase project first. Review SQL and verify RLS with at least two organizations and non-owner users before staging.
2. Copy `owner-config.example.js` to `owner-config.js` and set the project URL, public anon/publishable key, and the UUID of an existing organization. `.gitignore` excludes `owner-config.js`; do not commit it. The public key is not a secret. Never put a service-role key here.
3. Configure Supabase Auth and create a real user. The owner cockpit allows email/password sign-in; access is checked against organization membership role `owner` or `admin`, and table RLS independently enforces the same boundary.
4. Populate `owner_metric_snapshots` only from a trusted backend that verifies provider/ledger sources. Browser clients have SELECT only; there is no client-side write or demo seeding. Use the database table's metric contract below. Do not write sample values into production.
5. Enable Supabase Realtime for `public.owner_metric_snapshots` if it is not already enabled. The migration adds it to `supabase_realtime` when that publication exists. Confirm channel delivery in staging.
6. Configure MFA, backups, audit/alerts, TLS, allowed origins, data retention and an incident owner. The current view is a read-only metric stream; no approval button or AI proposal can move money or trigger external side effects.

Example trusted server-side insert (run only from a protected backend with service-role credentials; not browser JavaScript):

```sql
insert into public.owner_metric_snapshots
  (organization_id, metric_key, value, currency, source, source_event_id, observed_at)
values
  ('YOUR_ORG_UUID', 'mrr_minor', 2486000, 'USD', 'reconciled_billing_ledger', 'ledger-batch-2026-12-07-001', now());
```

Values for monetary metrics are integer minor units (for USD, cents). The UI displays the recorded currency and does not perform currency conversion. `active_workflows` and `pending_approvals` are non-currency counts. `source_event_id` should be a stable idempotency key. Only the newest observed record per metric is used. The schema does not attest that a source is truthful; the ingestion service must validate and reconcile it.

## Rapid, real rollout path

- **Local (same day):** serve the site, apply SQL locally, use test users and synthetic events; verify cross-tenant denial and owner/admin gating.
- **Staging (after owner supplies project/domain):** deploy reviewed migrations, set public config and Auth providers, configure trusted metric ingestion and Realtime, run accessibility/security checks, and observe a no-money/no-control pilot.
- **Production (separate go/no-go):** require verified billing ledger, legal/privacy review, MFA, backups and recovery rehearsal, alerts/runbooks, signed service contracts, security review, named accountable owner, and rollback plan. No production credentials or deployment authorization were included in this repository task.

## Honest feature boundary

Three-dimensional node positions and particle paths are illustrative and are not tied to actual agents or telemetry. A live organizational twin requires a trusted event producer and a versioned domain schema. The owner-metrics channel is live only after deployment and valid rows arrive from a controlled backend. MRR and AI cost shown before connection are labeled sample values; ARR and scenario calculations are illustrative, not accounting outputs or investment advice. The UI does not create global employees, researchers, customers, legal entities, payments, or revenue.
