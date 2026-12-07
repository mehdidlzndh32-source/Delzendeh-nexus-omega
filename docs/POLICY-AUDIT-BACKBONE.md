# Policy & Audit Backbone v1

## Implemented

- `schemas/decision-event.v1.schema.json`: strict JSON Schema, UTC timestamps, ULID IDs, bounded input/rationale and outcome-specific requirements.
- `policy-engine.mjs` + `policy-engine.d.ts`: deterministic, dependency-free policy evaluator and event envelope builder.
- `supabase/migrations/202612070005_policy_audit.sql`: tenant-scoped event table, RLS read access for owner/admin/auditor/reviewer, no browser insert grants, and a database trigger that rejects UPDATE/DELETE. Reversals/corrections must be new linked events.
- `tests/policy-engine.test.mjs`: FX cap, expired payment token, whitelist, fraud review, contract jurisdiction, IOT guard, and fail-closed tests.

Run the pure policy tests:

```bash
node --test tests/policy-engine.test.mjs
```

Apply the SQL migration only after checking the existing migrations on a disposable local Supabase instance. It intentionally relies on the existing `organizations`, `organization_members`, `has_org_role`, and `auth.users` schema.

## Policy semantics and safe defaults

`evaluatePolicy` is a pure, deterministic function. Inputs include current UTC time, tenant, region, actor authorization evidence, and domain-specific source facts. `allowed: true` means **the proposal may be recorded**, not executed. The evaluator always returns `execution_authorized: false`. There is no executor in this project.

- **FX:** projected daily USD volume above $100,000 is blocked. The supplied rules also state HITL above $250,000; these conflict because the $100,000 hard cap blocks first. This implementation preserves the stricter cap, documents the conflict, and does not silently permit an exception.
- **Payments:** valid, unexpired SPT timing and explicit actor authority are required. Payments always require HITL; missing whitelist evidence fails closed, and a non-whitelisted merchant requires human review. No retry or payment call occurs.
- **Fraud:** any adverse fraud action requires human review at every confidence score. The supplied example suggests auto-block at 0.81, which would expose users to false-positive harm; the safe default declines automatic adverse action.
- **Contracts/tax:** jurisdiction is an explicit input; unknown/blocked jurisdiction fails closed. Critical legal/contract proposals always require qualified human review.
- **IoT:** live actuation is blocked by the generic platform. Do not use this engine as industrial safety logic.
- **Other domains:** procurement and pricing only yield human-reviewed proposals.

`POLICY_VERSION` is pinned in code. Changing thresholds is a reviewed code change and should increment policy version. Do not treat confidence as calibrated probability unless validated against labeled data.

## Append-only persistence boundary

The JSON Schema validates structure but is not a database immutability control. The migration adds immutable rows. Browser users can read only if they have an approved organization role; browser roles cannot insert, update, or delete events. A separate server-side policy service must authenticate the caller, check organization scope, validate JSON Schema, map the canonical event to SQL fields, apply idempotency, and insert using managed credentials. Never expose a Supabase service-role key.

Approvals, rejections, executions, and reversals are distinct event records linked by `parent_event_id`; never overwrite the original proposal. This repository does not yet provide the trusted persistence API, human approval UI, execution adapter, or reversal adapter. Do not call database writes directly from an AI agent.

## Failure validation and rollout

The unit tests cover deterministic outcomes, but SQL/RLS integration tests still must be run locally with at least two organizations and roles. Before staging, validate JSON Schema with a Draft 2020-12 validator, test duplicate IDs, parent references, unauthorized actor, stale context, malformed timestamps, concurrent cap reservations, and storage failure. For live daily limits, a pure stateless evaluator is insufficient: use an atomic server-side reservation/ledger transaction to prevent races. Stale source snapshots should block or require re-fetch.

Never use sample USD/USDT amounts as a financial recommendation or instruction. Real FX, payments, tax routing, procurement, contract signing, fraud denial, and device control require legal review, provider eligibility, human authorization, and a separately audited integration. Region strings are not a sanctions or jurisdiction database; the code deliberately does not embed one.
