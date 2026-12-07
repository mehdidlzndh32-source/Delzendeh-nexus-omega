create table if not exists public.decision_events (
  event_id text primary key check (event_id ~ '^[0-7][0-9A-HJKMNP-TV-Z]{25}$'),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  parent_event_id text references public.decision_events(event_id) on delete restrict,
  correlation_id text not null check (char_length(correlation_id) between 1 and 160),
  actor_type text not null check (actor_type in ('agent','human','system')),
  actor_id text not null check (char_length(actor_id) between 1 and 160),
  domain text not null check (domain in ('fx_hedge','pricing','procurement','payment_authorization','contract_generation','iot_action','fraud_block','tax_routing')),
  risk_tier text not null check (risk_tier in ('low','medium','high','critical')),
  outcome text not null check (outcome in ('executed','proposed','approved','rejected','reverted','blocked_by_policy')),
  policy_id text not null check (char_length(policy_id) between 1 and 120),
  policy_version text not null check (policy_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  decision_payload jsonb not null check (jsonb_typeof(decision_payload) = 'object' and octet_length(decision_payload::text) <= 32000),
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((outcome = 'approved' and decision_payload #>> '{hitl,required}' = 'true' and decision_payload #>> '{hitl,approver_id}' is not null)
    or outcome <> 'approved'),
  check ((outcome <> 'reverted') or (parent_event_id is not null and decision_payload->>'reverted_at' is not null)),
  check ((outcome <> 'executed') or decision_payload->>'executed_at' is not null)
);
create index if not exists decision_events_org_created_idx on public.decision_events (organization_id, created_at desc);
create index if not exists decision_events_org_outcome_idx on public.decision_events (organization_id, outcome, domain, created_at desc);
create index if not exists decision_events_correlation_idx on public.decision_events (organization_id, correlation_id, created_at);

create or replace function public.reject_decision_event_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'decision events are append-only; create a linked correction/reversion event' using errcode = '55000';
end;
$$;
create trigger decision_events_append_only before update or delete on public.decision_events for each row execute function public.reject_decision_event_mutation();

alter table public.decision_events enable row level security;
revoke all on public.decision_events from anon, authenticated;
grant select on public.decision_events to authenticated;
create policy "organization auditors can read decision events" on public.decision_events
  for select to authenticated using (public.has_org_role(organization_id, array['owner','admin','auditor','reviewer']));
-- Insertion is intentionally not granted to browser roles. A separately reviewed,
-- authenticated server-side policy service must validate JSON Schema and actor scope.
