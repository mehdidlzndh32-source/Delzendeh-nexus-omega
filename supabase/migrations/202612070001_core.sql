-- Delzendeh tenant-aware core. Apply through Supabase migrations, not the browser.
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'operator', 'viewer', 'auditor')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  sector text not null check (sector in ('industrial','office','commerce','agriculture','livestock','veterinary','aerospace','maritime','education')),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  definition jsonb not null default '{}'::jsonb check (jsonb_typeof(definition) = 'object'),
  status text not null default 'draft' check (status in ('draft','paused','active','archived')),
  created_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  updated_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workflows_org_updated_idx on public.workflows (organization_id, updated_at desc);

create table if not exists public.audit_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  action text not null check (action in ('workflow.created','workflow.updated','workflow.deleted','workflow.status_changed')),
  entity_type text not null check (entity_type = 'workflow'),
  entity_id uuid not null,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists audit_org_created_idx on public.audit_events (organization_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists organizations_touch_updated_at on public.organizations;
create trigger organizations_touch_updated_at before update on public.organizations for each row execute function public.touch_updated_at();
drop trigger if exists workflows_touch_updated_at on public.workflows;
create trigger workflows_touch_updated_at before update on public.workflows for each row execute function public.touch_updated_at();

create or replace function public.is_org_member(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_organization_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_org_role(p_organization_id uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_organization_id and m.user_id = (select auth.uid()) and m.role = any(p_roles)
  );
$$;

create or replace function public.create_organization(p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
begin
  if v_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 2 and 120 then
    raise exception 'organization name must be 2-120 characters' using errcode = '22023';
  end if;
  insert into public.organizations(name, created_by) values (btrim(p_name), v_user_id) returning id into v_organization_id;
  insert into public.organization_members(organization_id, user_id, role) values (v_organization_id, v_user_id, 'owner');
  return v_organization_id;
end;
$$;

create or replace function public.append_workflow_audit(
  p_organization_id uuid, p_action text, p_entity_id uuid, p_details jsonb default '{}'::jsonb
)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_org_member(p_organization_id) then raise exception 'not an organization member' using errcode = '42501'; end if;
  insert into public.audit_events(organization_id, actor_id, action, entity_type, entity_id, details)
  values (p_organization_id, auth.uid(), p_action, 'workflow', p_entity_id, coalesce(p_details, '{}'::jsonb));
end;
$$;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.workflows enable row level security;
alter table public.audit_events enable row level security;

create policy "members can read their organizations" on public.organizations for select to authenticated using (public.is_org_member(id));
create policy "admins can update their organizations" on public.organizations for update to authenticated using (public.has_org_role(id, array['owner','admin'])) with check (public.has_org_role(id, array['owner','admin']));
create policy "members can read membership roster" on public.organization_members for select to authenticated using (user_id = (select auth.uid()) or public.has_org_role(organization_id, array['owner','admin','auditor']));
create policy "members can read workflows" on public.workflows for select to authenticated using (public.is_org_member(organization_id));
create policy "operators can create workflows" on public.workflows for insert to authenticated with check (public.has_org_role(organization_id, array['owner','admin','operator']) and created_by = (select auth.uid()) and updated_by = (select auth.uid()));
create policy "operators can update workflows" on public.workflows for update to authenticated using (public.has_org_role(organization_id, array['owner','admin','operator'])) with check (public.has_org_role(organization_id, array['owner','admin','operator']) and updated_by = (select auth.uid()));
create policy "admins can delete draft workflows" on public.workflows for delete to authenticated using (public.has_org_role(organization_id, array['owner','admin']) and status in ('draft','paused'));
create policy "auditors and admins can read audit" on public.audit_events for select to authenticated using (public.has_org_role(organization_id, array['owner','admin','auditor']));
create policy "members can append audit events" on public.audit_events for insert to authenticated with check (public.is_org_member(organization_id) and actor_id = (select auth.uid()));

-- Clients can never update/delete audit history. Membership changes are intentionally
-- not exposed to clients; implement invitations only after server-side authorization.
revoke all on public.organizations, public.organization_members, public.workflows, public.audit_events from anon;
grant select, update on public.organizations to authenticated;
grant select on public.organization_members to authenticated;
grant select, insert, update, delete on public.workflows to authenticated;
grant select, insert on public.audit_events to authenticated;
revoke update, delete, truncate, references, trigger on public.audit_events from authenticated;
revoke all on function public.create_organization(text) from public, anon;
grant execute on function public.create_organization(text) to authenticated;
revoke all on function public.is_org_member(uuid) from public, anon;
grant execute on function public.is_org_member(uuid) to authenticated;
revoke all on function public.has_org_role(uuid, text[]) from public, anon;
grant execute on function public.has_org_role(uuid, text[]) to authenticated;
revoke all on function public.append_workflow_audit(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.append_workflow_audit(uuid, text, uuid, jsonb) to authenticated;
