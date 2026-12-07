-- Owner cockpit telemetry: trusted server-side snapshots only; clients are read-only.
create table if not exists public.owner_metric_snapshots (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric_key text not null check (metric_key in ('mrr_minor','ai_cost_minor','active_workflows','pending_approvals')),
  value numeric(20,4) not null check (value >= 0),
  currency char(3) check (currency is null or currency ~ '^[A-Z]{3}$'),
  source text not null check (char_length(btrim(source)) between 2 and 80),
  source_event_id text check (source_event_id is null or char_length(source_event_id) <= 180),
  observed_at timestamptz not null,
  recorded_at timestamptz not null default now(),
  check ((metric_key in ('mrr_minor','ai_cost_minor') and currency is not null) or (metric_key in ('active_workflows','pending_approvals') and currency is null)),
  unique (organization_id, source, source_event_id)
);
create index if not exists owner_metric_latest_idx on public.owner_metric_snapshots (organization_id, metric_key, observed_at desc);

alter table public.owner_metric_snapshots enable row level security;
revoke all on public.owner_metric_snapshots from anon, authenticated;
grant select on public.owner_metric_snapshots to authenticated;
create policy "owners and admins read organization metrics" on public.owner_metric_snapshots
  for select to authenticated using (public.has_org_role(organization_id, array['owner','admin']));
-- Ingestion must use a trusted backend/Edge Function with service-role credentials.
-- No browser role can insert, update, or delete financial/operational telemetry.

-- Enable Realtime delivery where the standard Supabase publication is present.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'owner_metric_snapshots'
     ) then
    alter publication supabase_realtime add table public.owner_metric_snapshots;
  end if;
end;
$$;
