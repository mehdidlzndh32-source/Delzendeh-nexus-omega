-- Verified contributor intake and review trail. This records applications, not employment.
create table if not exists public.contributor_applications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
  contributor_type text not null check (contributor_type in ('observer','reviewer','instructor','student','researcher','professional')),
  expertise text[] not null default '{}' check (cardinality(expertise) <= 20),
  credentials_summary text not null check (char_length(btrim(credentials_summary)) between 20 and 3000),
  public_profile_url text check (public_profile_url is null or (public_profile_url ~ '^https://' and char_length(public_profile_url) <= 500)),
  region text check (region is null or char_length(region) <= 100),
  status text not null default 'pending' check (status in ('pending','in_review','approved','rejected','withdrawn')),
  applicant_consent_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete restrict,
  reviewed_at timestamptz,
  review_note text not null default '' check (char_length(review_note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  check ((status in ('approved','rejected','in_review') and reviewed_by is not null and reviewed_at is not null) or status in ('pending','withdrawn'))
);
create index if not exists contributor_applications_review_idx on public.contributor_applications (organization_id, status, created_at desc);

create table if not exists public.contributor_decisions (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  application_id uuid not null references public.contributor_applications(id) on delete cascade,
  reviewer_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  decision text not null check (decision in ('in_review','approved','rejected')),
  rationale text not null check (char_length(btrim(rationale)) between 5 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists contributor_decisions_app_idx on public.contributor_decisions (organization_id, application_id, created_at desc);

create trigger contributor_applications_touch_updated_at before update on public.contributor_applications for each row execute function public.touch_updated_at();
alter table public.contributor_applications enable row level security;
alter table public.contributor_decisions enable row level security;

create policy "applicants and reviewers read applications" on public.contributor_applications
  for select to authenticated using (
    user_id = (select auth.uid())
    or public.has_org_role(organization_id, array['owner','admin','reviewer'])
  );
create policy "members submit their own application" on public.contributor_applications
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and public.is_org_member(organization_id)
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );
create policy "admins review applications" on public.contributor_applications
  for update to authenticated using (public.has_org_role(organization_id, array['owner','admin']))
  with check (
    public.has_org_role(organization_id, array['owner','admin'])
    and status in ('in_review','approved','rejected')
    and reviewed_by = (select auth.uid())
    and reviewed_at is not null
  );

create policy "reviewers read contributor decisions" on public.contributor_decisions
  for select to authenticated using (public.has_org_role(organization_id, array['owner','admin','reviewer','auditor']));
create policy "admins append contributor decisions" on public.contributor_decisions
  for insert to authenticated with check (
    reviewer_id = (select auth.uid())
    and public.has_org_role(organization_id, array['owner','admin'])
    and exists (
      select 1 from public.contributor_applications a
      where a.id = application_id and a.organization_id = organization_id and a.user_id <> (select auth.uid())
    )
  );

revoke all on public.contributor_applications, public.contributor_decisions from anon;
grant select, insert, update on public.contributor_applications to authenticated;
grant select, insert on public.contributor_decisions to authenticated;
revoke update, delete, truncate, references, trigger on public.contributor_decisions from authenticated;
grant usage, select on sequence public.contributor_decisions_id_seq to authenticated;
