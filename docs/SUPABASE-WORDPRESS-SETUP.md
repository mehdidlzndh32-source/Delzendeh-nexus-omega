# Supabase + WordPress integration guide

This repository is a static UI plus an initial Supabase backend foundation. This guide deliberately uses the WordPress REST API; applications should not connect a browser or Supabase directly to WordPress MySQL.

## 1. Prerequisites and local environment

- Supabase CLI and Docker for local development.
- A Supabase project for hosted staging/production.
- A WordPress site you administer, HTTPS enabled, and an integration-only account with a WordPress Application Password. Use the lowest available role; this read-only connector should normally use a dedicated account with read access.
- A static web host that serves the project over HTTPS.

Copy `.env.example` to `supabase/.env.local` for local Edge Function development. Replace placeholders locally only; never commit secrets. Start local services and apply migrations:

```bash
supabase start
supabase db reset
supabase functions serve wp-proxy --env-file supabase/.env.local
```

Inspect `supabase status` for local URL and keys. For a hosted project, review the SQL migration, link the project, and apply it through the team's migration process (`supabase link --project-ref ...`, then `supabase db push`). Never apply unreviewed migrations directly to production.

Set Edge Function secrets in the target Supabase project using its dashboard/secret manager or `supabase secrets set`. Required server-side names: `WP_BASE_URL`, `WP_USERNAME`, `WP_APP_PASSWORD`, `ALLOWED_ORIGINS`. The Supabase function runtime provides `SUPABASE_URL` and `SUPABASE_ANON_KEY`; do not set or expose the service-role key for this function. Deploy with `supabase functions deploy wp-proxy` after verifying staging.

## 2. Database model and access controls

The migration creates organizations, organization membership, workflow drafts, and append-only audit events. RLS is enabled on all four tables. An authenticated user can only read organization data for which their membership exists. Roles are `owner`, `admin`, `operator`, `viewer`, and `auditor`; only owner/admin can update organization metadata or delete draft/paused workflows. The initial migration intentionally does not expose membership writes or invitations to clients. Organization bootstrap is via the `create_organization` RPC.

A client can use the Supabase publishable/anon key because the database policies, not key secrecy, enforce row access. Never put a service-role key in `index.html`, `app.js`, a public config file, or browser storage. The current schema is a foundation, not a fully reviewed enterprise identity or audit platform; run the SQL and authorization tests before production use.

### Browser adapter

`supabase-client.js` exports `window.DelzendehData` after loading Supabase JS v2 as `window.supabase`. Configure only the public project URL and publishable/anon key:

```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>window.DELZENDEH_CONFIG = { url: 'https://PROJECT.supabase.co', anonKey: 'PUBLIC_PUBLISHABLE_OR_ANON_KEY' };</script>
<script src="supabase-client.js"></script>
```

The adapter provides sign-in via `DelzendehData.getClient().auth.signInWithPassword(...)`, create organization, list/create/update workflows, and a call to the WordPress proxy. Set the selected organization only after the user has membership:

```js
localStorage.setItem('delzendeh-active-organization', organizationId);
```

This adapter is a starter API; the existing static dashboard and local-storage workflow screen are not silently represented as authenticated or database-backed. A follow-up UI task should add sign-in, organization selection, loading/error states, and replace local demo data with these functions.

## 3. WordPress connector security and behavior

The Edge Function requires a valid Supabase bearer token and organization membership. It accepts only `GET`; its resource allowlist is `posts`, `pages`, and `categories`. Pagination is bounded; search is length-limited; returned post fields are limited. WordPress credentials stay in Edge Function secrets and are sent server-to-server over HTTPS. Redirects are rejected. The function refuses non-HTTPS WordPress URLs.

Use a site-specific WordPress Application Password, rotate it, and revoke it when no longer needed. Allow only the dashboard origin(s) in `ALLOWED_ORIGINS`. The initial connector uses one server-configured WordPress site; it is not a per-tenant credential vault. Do not connect additional tenant sites until an encrypted secret-storage/rotation model, ownership verification, and per-tenant authorization has been designed.

No direct database credentials, WordPress write actions, post publishing, plugin/theme management, arbitrary proxy URLs, or user-supplied SQL are supported.

## 4. Verification checklist

Before merging/deploying:

1. Run `supabase db reset` against local development and inspect migration output.
2. Test unauthenticated access, cross-organization reads, viewer writes, operator workflow writes, admin draft deletion, and audit immutability with separate test users and organizations.
3. Test missing/invalid JWT, non-member org, unsupported resource, invalid pagination, malicious search strings, wrong origin, WordPress 401/404/429/5xx, timeout, and malformed content type.
4. Confirm browser bundles and network traffic contain only the public key; verify WordPress Application Password and any service-role key are absent.
5. Run staging with a disposable WordPress site and synthetic content. Verify logs do not include passwords, authorization headers, or post bodies beyond need.
6. Configure backup/restore, monitoring, rate limits, privacy/data retention, incident response, and an owner for the connection.

No production deployment, credentials, DNS, WordPress site, or hosted Supabase project were provided for this change. Therefore this work commits deployable scaffolding and instructions only; it does not claim that a real external service is connected or live.

## 5. Next integration gates

Before write access, define tenant ownership and approve WordPress capabilities per role, implement CSRF-safe action confirmations/idempotency and audit, then test in staging. Payments, financial operations, clinical decisions, industrial controls, aviation, and maritime control are outside this connector. They require separate legal, safety, and domain reviews, provider APIs, and human approval controls.
