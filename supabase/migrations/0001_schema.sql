-- Road Safety Action Desk: schema (migration 0001)
-- Run migrations in order in the Supabase SQL editor (or with the Supabase CLI): 0001, 0002, 0003.
--
-- NOT EXECUTED during delivery: the build environment had no PostgreSQL or Supabase access.
-- Run it on a fresh Supabase project and follow the verification steps in docs/SUPABASE_VERIFICATION.md.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  full_name     text not null default '',
  organisation  text not null default '',
  role          text not null default 'action_owner'
                check (role in ('admin','coordinator','inspector','action_owner','verifier')),
  created_at    timestamptz not null default now()
);

-- New accounts get the LEAST powerful role. An administrator promotes them (see README).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,''), '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------- sequences
create sequence if not exists public.investigation_ref_seq;
create sequence if not exists public.action_ref_seq;

-- ---------------------------------------------------------------------------------------------- sites
create table if not exists public.sites (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null check (char_length(name) >= 3),
  road                  text not null default '',
  district              text not null default '',
  state                 text not null check (char_length(state) >= 1),
  lat                   double precision check (lat between -90 and 90),
  lng                   double precision check (lng between -180 and 180),
  location_status       text not null default 'unverified' check (location_status in ('unverified','verified')),
  location_note         text not null default '',
  -- Official black-spot designation: only with an official reference AND an uploaded official document.
  bs_reference          text,
  bs_document_file_id   uuid,
  bs_designated_by      uuid references public.profiles(id),
  bs_designated_at      timestamptz,
  created_by            uuid not null references public.profiles(id),
  created_at            timestamptz not null default now(),
  constraint sites_coordinates_pair check ((lat is null) = (lng is null)),
  constraint sites_verified_needs_coordinates check (location_status = 'unverified' or lat is not null),
  constraint sites_black_spot_complete check (
    (bs_reference is null and bs_document_file_id is null and bs_designated_at is null)
    or (bs_reference is not null and char_length(bs_reference) >= 5 and bs_document_file_id is not null and bs_designated_at is not null))
);

-- ---------------------------------------------------------------------------------------------- investigations
create table if not exists public.investigations (
  id               uuid primary key default gen_random_uuid(),
  ref              text not null unique,
  title            text not null check (char_length(title) >= 5),
  description      text not null,
  question         text not null check (char_length(question) >= 10),
  why_verify       text not null check (char_length(why_verify) >= 10),
  origin           text not null check (origin in ('evidence_lead','manual','field_report')),
  lead_id          text,
  lead_snapshot    jsonb,
  site_id          uuid references public.sites(id),
  field_report_id  uuid,
  state            text not null default '',
  district         text not null default '',
  location_text    text not null default '',
  owner_id         uuid not null references public.profiles(id),
  priority         text not null check (priority in ('low','medium','high','critical')),
  priority_reason  text not null check (char_length(priority_reason) >= 5),
  due_date         date not null,
  status           text not null default 'open'
                   check (status in ('open','investigating','waiting_info','actions_in_progress','awaiting_verification','ready_to_close','closed')),
  close_reason     text check (close_reason in ('verified_complete','no_action_required','withdrawn')),
  close_note       text not null default '',
  closed_at        timestamptz,
  closed_by        uuid references public.profiles(id),
  created_by       uuid not null references public.profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint inv_lead_has_snapshot check (origin <> 'evidence_lead' or lead_snapshot is not null),
  constraint inv_closed_consistent check ((status = 'closed') = (close_reason is not null))
);
create index if not exists investigations_owner_idx on public.investigations(owner_id);
create index if not exists investigations_status_idx on public.investigations(status);

create table if not exists public.field_reports (
  id                uuid primary key default gen_random_uuid(),
  site_id           uuid not null references public.sites(id),
  category          text not null check (category in ('pedestrian_safety','road_markings','lighting','visibility','signage','junction_design','footpath_accessibility','other')),
  concern           text not null check (char_length(concern) >= 10),
  inspection_date   date not null,
  inspector_id      uuid references public.profiles(id),
  inspector_name    text not null check (char_length(inspector_name) >= 2),
  checklist         jsonb not null,
  proposed_measures text not null default '',
  investigation_id  uuid references public.investigations(id),
  created_by        uuid not null references public.profiles(id),
  created_at        timestamptz not null default now(),
  -- A field report is an observation. It is never a certified Road Safety Audit.
  report_kind       text not null default 'field_observation' check (report_kind = 'field_observation')
);

create table if not exists public.findings (
  id               uuid primary key default gen_random_uuid(),
  investigation_id uuid not null references public.investigations(id) on delete cascade,
  statement        text not null check (char_length(statement) >= 10),
  basis            text not null check (char_length(basis) >= 10),
  certainty        text not null check (certainty in ('confirmed','probable','unconfirmed')),
  created_by       uuid not null references public.profiles(id),
  created_at       timestamptz not null default now()
);
create index if not exists findings_inv_idx on public.findings(investigation_id);

create table if not exists public.actions (
  id               uuid primary key default gen_random_uuid(),
  ref              text not null unique,
  investigation_id uuid not null references public.investigations(id) on delete cascade,
  title            text not null check (char_length(title) >= 5),
  description      text not null check (char_length(description) >= 10),
  owner_id         uuid not null references public.profiles(id),
  due_date         date not null,
  priority         text not null check (priority in ('low','medium','high','critical')),
  status           text not null default 'assigned' check (status in ('assigned','in_progress','submitted','returned','verified','cancelled')),
  created_by       uuid not null references public.profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists actions_inv_idx on public.actions(investigation_id);
create index if not exists actions_owner_idx on public.actions(owner_id);

create table if not exists public.action_submissions (
  id               uuid primary key default gen_random_uuid(),
  action_id        uuid not null references public.actions(id) on delete cascade,
  summary          text not null check (char_length(summary) >= 20),
  completed_on     date not null,
  submitted_by     uuid not null references public.profiles(id),
  submitted_at     timestamptz not null default now(),
  decision_outcome text check (decision_outcome in ('verified','returned')),
  decision_reason  text not null default '',
  decision_by      uuid references public.profiles(id),
  decision_at      timestamptz,
  -- A decision must be made by someone other than the person who submitted the work.
  constraint submissions_no_self_review check (decision_by is null or decision_by <> submitted_by),
  constraint submissions_decision_complete check (
    (decision_outcome is null and decision_by is null and decision_at is null)
    or (decision_outcome is not null and decision_by is not null and decision_at is not null)),
  constraint submissions_return_needs_reason check (decision_outcome is distinct from 'returned' or char_length(decision_reason) >= 10)
);
create index if not exists submissions_action_idx on public.action_submissions(action_id);

create table if not exists public.evidence_files (
  id               uuid primary key,
  investigation_id uuid references public.investigations(id) on delete cascade,
  action_id        uuid references public.actions(id) on delete cascade,
  submission_id    uuid references public.action_submissions(id),
  report_id        uuid references public.field_reports(id),
  site_id          uuid references public.sites(id),
  name             text not null,
  mime             text not null default 'application/octet-stream',
  size_bytes       bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  purpose          text not null check (purpose in ('evidence','photo','completion_evidence','official_document')),
  storage_path     text not null unique,
  uploaded_by      uuid not null references public.profiles(id),
  uploaded_at      timestamptz not null default now(),
  constraint files_has_parent check (investigation_id is not null or action_id is not null or report_id is not null or site_id is not null)
);
create index if not exists files_inv_idx on public.evidence_files(investigation_id);
create index if not exists files_action_idx on public.evidence_files(action_id);

-- The activity log is append-only (see 0002: no update or delete policy, plus a trigger).
create table if not exists public.activity_log (
  id               uuid primary key default gen_random_uuid(),
  investigation_id uuid references public.investigations(id) on delete cascade,
  entity_type      text not null,
  entity_id        uuid not null,
  kind             text not null,
  actor_id         uuid not null references public.profiles(id),
  actor_name       text not null,
  message          text not null,
  meta             jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now()
);
create index if not exists activity_inv_idx on public.activity_log(investigation_id, created_at);
