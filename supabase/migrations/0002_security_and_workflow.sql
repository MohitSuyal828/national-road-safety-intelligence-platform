-- Road Safety Action Desk: security and workflow (migration 0002)
--
-- SECURITY MODEL
--   * Every table has Row Level Security. Signed-in users may only SELECT rows they are entitled to see.
--   * There are NO insert/update/delete policies. Direct writes from the browser are refused.
--   * All changes go through the SECURITY DEFINER functions below (rpc_*). Each one re-checks the caller's role
--     and the case rules, so the browser cannot skip a step. In particular:
--       - only a verifier/admin can verify or return work, and never their own submission;
--       - a case closes only when every live action is verified;
--       - the activity log is written only by these functions and cannot be edited.
--   * The browser only holds the anon (public) key. The service-role key is never used by the frontend.
--
-- These rules mirror src/lib/workflow.ts and src/lib/permissions.ts. Change both together.
--
-- NOT EXECUTED during delivery (no PostgreSQL available). See docs/SUPABASE_VERIFICATION.md.

-- ----------------------------------------------------------------------------------------------- helpers
create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('admin','coordinator'), false)
$$;

create or replace function public.can_view_inv(p_inv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (
      public.app_role() in ('admin','coordinator','verifier')
      or i.owner_id = auth.uid()
      or i.created_by = auth.uid()
      or exists (select 1 from public.actions a where a.investigation_id = i.id and a.owner_id = auth.uid())
    )
    from public.investigations i where i.id = p_inv
  ), false)
$$;

create or replace function public.can_view_site(p_site uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('admin','coordinator','inspector','verifier'), false)
      or exists (select 1 from public.investigations i where i.site_id = p_site and public.can_view_inv(i.id))
$$;

create or replace function public.log_activity(
  p_inv uuid, p_entity text, p_entity_id uuid, p_kind text, p_message text, p_meta jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = public as $$
declare v_name text;
begin
  select full_name into v_name from public.profiles where id = auth.uid();
  insert into public.activity_log (investigation_id, entity_type, entity_id, kind, actor_id, actor_name, message, meta)
  values (p_inv, p_entity, p_entity_id, p_kind, auth.uid(), coalesce(nullif(v_name,''), 'Unknown user'), p_message, coalesce(p_meta,'{}'::jsonb));
end $$;

-- Raises a readable error. The browser shows the message as-is.
create or replace function public.fail(p_msg text) returns void
language plpgsql as $$ begin raise exception '%', p_msg using errcode = 'P0001'; end $$;

create or replace function public.require_signed_in() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or public.app_role() is null then perform public.fail('You are not signed in with a known account.'); end if;
end $$;

-- Owner candidates exclude verifiers so verification stays independent of the work.
create or replace function public.check_owner(p_owner uuid, p_label text) returns void
language plpgsql stable security definer set search_path = public as $$
declare v_role text;
begin
  select role into v_role from public.profiles where id = p_owner;
  if v_role is null then perform public.fail(p_label || ' must be selected.'); end if;
  if v_role = 'verifier' then perform public.fail('A verifier cannot be an owner. Verifiers stay independent of the work they verify.'); end if;
end $$;

-- Status that follows from the actions (mirrors deriveInvestigationStatus in workflow.ts).
create or replace function public.recompute_inv_status(p_inv uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_inv public.investigations%rowtype;
  v_live int; v_ver int; v_sub int; v_new text;
begin
  select * into v_inv from public.investigations where id = p_inv for update;
  if v_inv.status = 'closed' then return; end if;
  select count(*) filter (where status <> 'cancelled'),
         count(*) filter (where status = 'verified'),
         count(*) filter (where status = 'submitted')
    into v_live, v_ver, v_sub from public.actions where investigation_id = p_inv;
  if v_live = 0 then
    v_new := case when v_inv.status in ('actions_in_progress','awaiting_verification','ready_to_close') then 'investigating' else v_inv.status end;
  elsif v_ver = v_live then v_new := 'ready_to_close';
  elsif v_sub > 0 then v_new := 'awaiting_verification';
  else v_new := 'actions_in_progress';
  end if;
  if v_new <> v_inv.status then
    update public.investigations set status = v_new, updated_at = now() where id = p_inv;
    perform public.log_activity(p_inv, 'investigation', p_inv, 'investigation.status',
      'Case status changed from "' || v_inv.status || '" to "' || v_new || '" (automatic, based on actions).',
      jsonb_build_object('from', v_inv.status, 'to', v_new, 'automatic', true));
  else
    update public.investigations set updated_at = now() where id = p_inv;
  end if;
end $$;

-- ----------------------------------------------------------------------------------------------- RLS: read only
alter table public.profiles            enable row level security;
alter table public.sites               enable row level security;
alter table public.investigations      enable row level security;
alter table public.field_reports       enable row level security;
alter table public.findings            enable row level security;
alter table public.actions             enable row level security;
alter table public.action_submissions  enable row level security;
alter table public.evidence_files      enable row level security;
alter table public.activity_log        enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
-- Only an administrator may change roles (needed for promoting new accounts).
drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles for update to authenticated
  using (public.app_role() = 'admin') with check (public.app_role() = 'admin');

drop policy if exists sites_read on public.sites;
create policy sites_read on public.sites for select to authenticated using (public.can_view_site(id));

drop policy if exists inv_read on public.investigations;
create policy inv_read on public.investigations for select to authenticated using (public.can_view_inv(id));

drop policy if exists reports_read on public.field_reports;
create policy reports_read on public.field_reports for select to authenticated using (public.can_view_site(site_id));

drop policy if exists findings_read on public.findings;
create policy findings_read on public.findings for select to authenticated using (public.can_view_inv(investigation_id));

drop policy if exists actions_read on public.actions;
create policy actions_read on public.actions for select to authenticated using (public.can_view_inv(investigation_id));

drop policy if exists submissions_read on public.action_submissions;
create policy submissions_read on public.action_submissions for select to authenticated
  using (exists (select 1 from public.actions a where a.id = action_id and public.can_view_inv(a.investigation_id)));

drop policy if exists files_read on public.evidence_files;
create policy files_read on public.evidence_files for select to authenticated using (
  (investigation_id is not null and public.can_view_inv(investigation_id))
  or (action_id is not null and exists (select 1 from public.actions a where a.id = action_id and public.can_view_inv(a.investigation_id)))
  or (site_id is not null and public.can_view_site(site_id))
  or (report_id is not null and exists (select 1 from public.field_reports r where r.id = report_id and public.can_view_site(r.site_id)))
);

drop policy if exists activity_read on public.activity_log;
create policy activity_read on public.activity_log for select to authenticated using (
  case when investigation_id is not null then public.can_view_inv(investigation_id)
       else coalesce(public.app_role() in ('admin','coordinator','inspector','verifier'), false) end
);

-- Make the append-only promise explicit: even a privileged accident cannot edit history through the API.
create or replace function public.activity_log_immutable() returns trigger language plpgsql as $$
begin raise exception 'The activity history cannot be changed.'; end $$;
drop trigger if exists activity_log_no_update on public.activity_log;
create trigger activity_log_no_update before update or delete on public.activity_log
  for each row execute function public.activity_log_immutable();

-- Remove any default write privileges the API roles may have on these tables.
revoke insert, update, delete on public.sites, public.investigations, public.field_reports, public.findings,
  public.actions, public.action_submissions, public.evidence_files, public.activity_log from anon, authenticated;
revoke all on public.profiles from anon;
revoke insert, delete on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (role) on public.profiles to authenticated; -- gated by profiles_admin_update

-- ----------------------------------------------------------------------------------------------- workflow RPCs
-- investigations ------------------------------------------------------------------------------------------
create or replace function public.rpc_create_investigation(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := gen_random_uuid();
  v_owner uuid := nullif(p->>'owner_id','')::uuid;
  v_ref text;
  v_due date;
  v_owner_name text;
begin
  perform public.require_signed_in();
  if not public.is_manager() then perform public.fail('Only a Coordinator or Administrator can create an investigation.'); end if;
  -- NOTE: a JSON null is not an SQL null, so the snapshot is normalised with nullif(..., 'null'::jsonb) below.
  if char_length(trim(coalesce(p->>'title',''))) < 5 then perform public.fail('Title is required (at least 5 characters).'); end if;
  if char_length(trim(coalesce(p->>'description',''))) < 10 then perform public.fail('Description is required (at least 10 characters).'); end if;
  if char_length(trim(coalesce(p->>'question',''))) < 10 then perform public.fail('Investigation question is required (at least 10 characters).'); end if;
  if char_length(trim(coalesce(p->>'why_verify',''))) < 10 then perform public.fail('Why further verification is required (at least 10 characters).'); end if;
  if char_length(trim(coalesce(p->>'priority_reason',''))) < 5 then perform public.fail('Reason for the priority is required (at least 5 characters).'); end if;
  if coalesce(p->>'priority','') not in ('low','medium','high','critical') then perform public.fail('Priority must be selected.'); end if;
  if coalesce(p->>'origin','') not in ('evidence_lead','manual','field_report') then perform public.fail('Origin is invalid.'); end if;
  if p->>'origin' = 'evidence_lead' and nullif(p->'lead_snapshot', 'null'::jsonb) is null then perform public.fail('An investigation from an evidence lead must carry the lead.'); end if;
  perform public.check_owner(v_owner, 'Owner');
  begin v_due := (p->>'due_date')::date; exception when others then perform public.fail('Due date must be a valid date.'); end;
  -- One day of tolerance because the database clock is UTC and users are in other time zones.
  if v_due is null or v_due < current_date - 1 then perform public.fail('Due date cannot be in the past.'); end if;

  v_ref := 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.investigation_ref_seq')::text, 4, '0');
  insert into public.investigations (id, ref, title, description, question, why_verify, origin, lead_id, lead_snapshot, site_id,
    field_report_id, state, district, location_text, owner_id, priority, priority_reason, due_date, created_by)
  values (v_id, v_ref, trim(p->>'title'), trim(p->>'description'), trim(p->>'question'), trim(p->>'why_verify'), p->>'origin',
    p->'lead_snapshot'->>'leadId', nullif(p->'lead_snapshot', 'null'::jsonb), nullif(p->>'site_id','')::uuid, nullif(p->>'field_report_id','')::uuid,
    coalesce(p->>'state',''), coalesce(p->>'district',''), coalesce(p->>'location_text',''),
    v_owner, p->>'priority', trim(p->>'priority_reason'), v_due, auth.uid());
  if nullif(p->>'field_report_id','') is not null then
    update public.field_reports set investigation_id = v_id where id = (p->>'field_report_id')::uuid;
  end if;
  select full_name into v_owner_name from public.profiles where id = v_owner;
  perform public.log_activity(v_id, 'investigation', v_id, 'investigation.created',
    'Case ' || v_ref || ' created. Assigned to ' || coalesce(v_owner_name,'') || ', due ' || to_char(v_due,'DD Mon YYYY') || ', priority ' || (p->>'priority') || '.',
    jsonb_build_object('origin', p->>'origin', 'leadId', p->'lead_snapshot'->>'leadId'));
  return v_id;
end $$;

create or replace function public.rpc_update_investigation(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_i public.investigations%rowtype;
  v_changes text[] := '{}';
  v_new_owner uuid; v_new_due date; v_new_pri text;
begin
  perform public.require_signed_in();
  select * into v_i from public.investigations where id = p_id for update;
  if not found or not public.can_view_inv(p_id) then perform public.fail('Investigation was not found.'); end if;
  if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
  if not (public.is_manager() or v_i.owner_id = auth.uid()) then perform public.fail('You cannot edit this investigation.'); end if;

  v_new_owner := coalesce(nullif(p->>'owner_id','')::uuid, v_i.owner_id);
  v_new_due   := coalesce(nullif(p->>'due_date','')::date, v_i.due_date);
  v_new_pri   := coalesce(nullif(p->>'priority',''), v_i.priority);
  if (v_new_owner <> v_i.owner_id or v_new_due <> v_i.due_date or v_new_pri <> v_i.priority) and not public.is_manager() then
    perform public.fail('Only a Coordinator or Administrator can change the owner, deadline or priority.');
  end if;
  if v_new_owner <> v_i.owner_id then perform public.check_owner(v_new_owner, 'Owner'); v_changes := v_changes || 'owner'; end if;
  if v_new_due <> v_i.due_date then
    if v_new_due < current_date - 1 then perform public.fail('Due date cannot be in the past.'); end if;
    v_changes := v_changes || 'deadline';
  end if;
  if v_new_pri <> v_i.priority then
    if v_new_pri not in ('low','medium','high','critical') then perform public.fail('Priority must be selected.'); end if;
    if char_length(trim(coalesce(p->>'priority_reason',''))) < 5 then perform public.fail('Reason for the priority change is required.'); end if;
    v_changes := v_changes || 'priority';
  end if;
  if p ? 'title' and trim(p->>'title') <> v_i.title then
    if char_length(trim(p->>'title')) < 5 then perform public.fail('Title is required (at least 5 characters).'); end if;
    v_changes := v_changes || 'title';
  end if;
  if p ? 'description' and trim(p->>'description') <> v_i.description then
    if char_length(trim(p->>'description')) < 10 then perform public.fail('Description is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'description';
  end if;
  if p ? 'question' and trim(p->>'question') <> v_i.question then
    if char_length(trim(p->>'question')) < 10 then perform public.fail('Investigation question is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'investigation question';
  end if;
  if p ? 'why_verify' and trim(p->>'why_verify') <> v_i.why_verify then
    if char_length(trim(p->>'why_verify')) < 10 then perform public.fail('Why verification is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'reason for verification';
  end if;
  if coalesce(array_length(v_changes,1),0) = 0 and not (p ? 'state' or p ? 'district' or p ? 'location_text') then return; end if;

  update public.investigations set
    title = coalesce(trim(p->>'title'), title), description = coalesce(trim(p->>'description'), description),
    question = coalesce(trim(p->>'question'), question), why_verify = coalesce(trim(p->>'why_verify'), why_verify),
    state = coalesce(p->>'state', state), district = coalesce(p->>'district', district), location_text = coalesce(p->>'location_text', location_text),
    owner_id = v_new_owner, due_date = v_new_due, priority = v_new_pri,
    priority_reason = case when v_new_pri <> v_i.priority then trim(p->>'priority_reason') else priority_reason end,
    updated_at = now()
  where id = p_id;
  if coalesce(array_length(v_changes,1),0) > 0 then
    perform public.log_activity(p_id, 'investigation', p_id, 'investigation.updated', 'Updated: ' || array_to_string(v_changes, '; ') || '.', jsonb_build_object('changes', v_changes));
  end if;
end $$;

create or replace function public.rpc_set_investigation_status(p_id uuid, p_to text, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare v_i public.investigations%rowtype;
begin
  perform public.require_signed_in();
  select * into v_i from public.investigations where id = p_id for update;
  if not found or not public.can_view_inv(p_id) then perform public.fail('Investigation was not found.'); end if;
  if p_to not in ('open','investigating','waiting_info') then perform public.fail('That status cannot be set by hand.'); end if;
  if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
  if not (public.is_manager() or v_i.owner_id = auth.uid()) then perform public.fail('You cannot change the status of this investigation.'); end if;
  if exists (select 1 from public.actions where investigation_id = p_id and status <> 'cancelled') then
    perform public.fail('Once a case has actions, its status follows the actions automatically and cannot be set by hand.');
  end if;
  if v_i.status = p_to then return; end if;
  update public.investigations set status = p_to, updated_at = now() where id = p_id;
  perform public.log_activity(p_id, 'investigation', p_id, 'investigation.status',
    'Case status changed from "' || v_i.status || '" to "' || p_to || '".' || case when coalesce(trim(p_note),'') <> '' then ' ' || trim(p_note) else '' end,
    jsonb_build_object('from', v_i.status, 'to', p_to));
end $$;

create or replace function public.rpc_close_investigation(p_id uuid, p_reason text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_i public.investigations%rowtype;
  v_role text := public.app_role();
  v_live int; v_unverified int; v_findings int;
begin
  perform public.require_signed_in();
  select * into v_i from public.investigations where id = p_id for update;
  if not found or not public.can_view_inv(p_id) then perform public.fail('Investigation was not found.'); end if;
  if v_i.status = 'closed' then perform public.fail('This case is already closed.'); end if;
  if p_reason not in ('verified_complete','no_action_required','withdrawn') then perform public.fail('Choose how the case is being closed.'); end if;
  if char_length(trim(coalesce(p_note,''))) < 10 then perform public.fail('Closing note is required (at least 10 characters).'); end if;

  select count(*) filter (where status <> 'cancelled'), count(*) filter (where status not in ('verified','cancelled'))
    into v_live, v_unverified from public.actions where investigation_id = p_id;
  select count(*) into v_findings from public.findings where investigation_id = p_id;

  if p_reason = 'verified_complete' then
    if v_role not in ('admin','coordinator','verifier') then perform public.fail('You are not permitted to close this case.'); end if;
    if v_findings = 0 then perform public.fail('Record at least one finding before closing.'); end if;
    if v_live = 0 then perform public.fail('There are no actions to verify. Use "No action required" with a verifier, or withdraw the case.'); end if;
    if v_unverified > 0 then perform public.fail('Some actions are not verified yet. A case can only be closed after every action is verified by a verifier.'); end if;
  elsif p_reason = 'no_action_required' then
    if v_role not in ('verifier','admin') or auth.uid() = v_i.owner_id then perform public.fail('Closing without actions needs a Verifier or Administrator who is not the case owner.'); end if;
    if v_findings = 0 then perform public.fail('Record at least one finding before closing.'); end if;
    if v_live > 0 then perform public.fail('This case has actions. Close it as "Completed and verified" once all are verified.'); end if;
  else
    if not public.is_manager() then perform public.fail('Only a Coordinator or Administrator can withdraw a case.'); end if;
    update public.actions set status = 'cancelled', updated_at = now() where investigation_id = p_id and status not in ('verified','cancelled');
  end if;

  update public.investigations set status = 'closed', close_reason = p_reason, close_note = trim(p_note),
    closed_at = now(), closed_by = auth.uid(), updated_at = now() where id = p_id;
  perform public.log_activity(p_id, 'investigation', p_id, 'investigation.closed',
    'Case closed: ' || p_reason || '. ' || trim(p_note), jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.rpc_reopen_investigation(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare v_i public.investigations%rowtype;
begin
  perform public.require_signed_in();
  select * into v_i from public.investigations where id = p_id for update;
  if not found or not public.can_view_inv(p_id) then perform public.fail('Investigation was not found.'); end if;
  if v_i.status <> 'closed' then perform public.fail('Only a closed case can be reopened.'); end if;
  if not public.is_manager() then perform public.fail('Only a Coordinator or Administrator can reopen a closed case.'); end if;
  if char_length(trim(coalesce(p_note,''))) < 10 then perform public.fail('Reason for reopening is required (at least 10 characters).'); end if;
  update public.investigations set status = 'investigating', close_reason = null, close_note = '', closed_at = null, closed_by = null, updated_at = now() where id = p_id;
  perform public.log_activity(p_id, 'investigation', p_id, 'investigation.reopened', 'Case reopened. ' || trim(p_note));
  perform public.recompute_inv_status(p_id);
end $$;

-- notes and findings --------------------------------------------------------------------------------------
create or replace function public.rpc_add_note(p_inv uuid, p_type text, p_text text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_i public.investigations%rowtype; v_id uuid := gen_random_uuid();
begin
  perform public.require_signed_in();
  select * into v_i from public.investigations where id = p_inv for update;
  if not found or not public.can_view_inv(p_inv) then perform public.fail('Investigation was not found.'); end if;
  if v_i.status = 'closed' then perform public.fail('You cannot add notes to a closed case.'); end if;
  if p_type not in ('comment','investigation_note','information_request') then perform public.fail('Choose the type of note.'); end if;
  if char_length(trim(coalesce(p_text,''))) < 3 then perform public.fail('Note is required (at least 3 characters).'); end if;
  perform public.log_activity(p_inv, 'investigation', p_inv, 'note.added', trim(p_text), jsonb_build_object('noteType', p_type, 'noteId', v_id));
  if p_type = 'information_request' and v_i.status in ('open','investigating')
     and not exists (select 1 from public.actions where investigation_id = p_inv and status <> 'cancelled') then
    update public.investigations set status = 'waiting_info', updated_at = now() where id = p_inv;
    perform public.log_activity(p_inv, 'investigation', p_inv, 'investigation.status',
      'Case status changed from "' || v_i.status || '" to "waiting_info" (information requested).', jsonb_build_object('from', v_i.status, 'to', 'waiting_info', 'automatic', true));
  else
    update public.investigations set updated_at = now() where id = p_inv;
  end if;
  return v_id;
end $$;

create or replace function public.rpc_add_finding(p_inv uuid, p_statement text, p_basis text, p_certainty text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_i public.investigations%rowtype; v_id uuid := gen_random_uuid();
begin
  perform public.require_signed_in();
  select * into v_i from public.investigations where id = p_inv for update;
  if not found or not public.can_view_inv(p_inv) then perform public.fail('Investigation was not found.'); end if;
  if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
  if not (public.is_manager() or v_i.owner_id = auth.uid()) then perform public.fail('Only the case owner, a Coordinator or an Administrator can record findings.'); end if;
  if char_length(trim(coalesce(p_statement,''))) < 10 then perform public.fail('Finding is required (at least 10 characters).'); end if;
  if char_length(trim(coalesce(p_basis,''))) < 10 then perform public.fail('What the finding is based on is required (at least 10 characters).'); end if;
  if p_certainty not in ('confirmed','probable','unconfirmed') then perform public.fail('Say how certain the finding is.'); end if;
  insert into public.findings (id, investigation_id, statement, basis, certainty, created_by) values (v_id, p_inv, trim(p_statement), trim(p_basis), p_certainty, auth.uid());
  perform public.log_activity(p_inv, 'finding', v_id, 'finding.added', 'Finding recorded (' || p_certainty || '): ' || trim(p_statement));
  if v_i.status = 'open' then
    update public.investigations set status = 'investigating', updated_at = now() where id = p_inv;
    perform public.log_activity(p_inv, 'investigation', p_inv, 'investigation.status', 'Case status changed from "open" to "investigating".', jsonb_build_object('from','open','to','investigating','automatic',true));
  else
    update public.investigations set updated_at = now() where id = p_inv;
  end if;
  return v_id;
end $$;

-- files (metadata is registered after the object is uploaded to private storage) -----------------------------
create or replace function public.rpc_register_file(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := (p->>'id')::uuid;
  v_inv uuid := nullif(p->>'investigation_id','')::uuid;
  v_act uuid := nullif(p->>'action_id','')::uuid;
  v_rep uuid := nullif(p->>'report_id','')::uuid;
  v_site uuid := nullif(p->>'site_id','')::uuid;
  v_purpose text := p->>'purpose';
  v_a public.actions%rowtype;
  v_i public.investigations%rowtype;
  v_role text := public.app_role();
begin
  perform public.require_signed_in();
  if v_purpose not in ('evidence','photo','completion_evidence','official_document') then perform public.fail('File purpose is invalid.'); end if;
  if v_act is not null then
    select * into v_a from public.actions where id = v_act;
    if not found then perform public.fail('Action was not found.'); end if;
    v_inv := v_a.investigation_id;
    select * into v_i from public.investigations where id = v_inv;
    if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
    if v_purpose = 'completion_evidence' and v_a.owner_id <> auth.uid() then perform public.fail('Only the action owner can attach completion evidence.'); end if;
    if not (v_a.owner_id = auth.uid() or public.is_manager() or v_i.owner_id = auth.uid()) then perform public.fail('Only the action owner or the case team can attach files to this action.'); end if;
  elsif v_inv is not null then
    select * into v_i from public.investigations where id = v_inv;
    if not found or not public.can_view_inv(v_inv) then perform public.fail('Investigation was not found.'); end if;
    if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
    if v_role = 'verifier' then perform public.fail('You cannot attach files to this case.'); end if;
  elsif v_site is not null or v_rep is not null then
    if v_role not in ('admin','coordinator','inspector') then perform public.fail('Only field staff and coordinators can attach site files.'); end if;
  else
    perform public.fail('A file must belong to a case, an action, a site or a report.');
  end if;
  insert into public.evidence_files (id, investigation_id, action_id, report_id, site_id, name, mime, size_bytes, purpose, storage_path, uploaded_by)
  values (v_id, v_inv, v_act, v_rep, v_site, p->>'name', coalesce(p->>'mime','application/octet-stream'), (p->>'size_bytes')::bigint, v_purpose, p->>'storage_path', auth.uid());
  perform public.log_activity(v_inv, 'file', v_id, 'file.added', 'File added: ' || (p->>'name') || '.', jsonb_build_object('purpose', v_purpose, 'actionId', v_act, 'reportId', v_rep, 'siteId', v_site));
  return v_id;
end $$;

-- actions --------------------------------------------------------------------------------------------------
create or replace function public.rpc_create_action(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_inv public.investigations%rowtype;
  v_id uuid := gen_random_uuid();
  v_ref text; v_due date; v_owner uuid := nullif(p->>'owner_id','')::uuid;
begin
  perform public.require_signed_in();
  select * into v_inv from public.investigations where id = (p->>'investigation_id')::uuid for update;
  if not found or not public.can_view_inv(v_inv.id) then perform public.fail('Investigation was not found.'); end if;
  if v_inv.status = 'closed' then perform public.fail('This case is closed.'); end if;
  if not (public.is_manager() or v_inv.owner_id = auth.uid()) then perform public.fail('Only the case owner, a Coordinator or an Administrator can create actions.'); end if;
  if char_length(trim(coalesce(p->>'title',''))) < 5 then perform public.fail('Action title is required (at least 5 characters).'); end if;
  if char_length(trim(coalesce(p->>'description',''))) < 10 then perform public.fail('What needs to be done is required (at least 10 characters).'); end if;
  if coalesce(p->>'priority','') not in ('low','medium','high','critical') then perform public.fail('Priority must be selected.'); end if;
  perform public.check_owner(v_owner, 'Action owner');
  begin v_due := (p->>'due_date')::date; exception when others then perform public.fail('Due date must be a valid date.'); end;
  if v_due is null or v_due < current_date - 1 then perform public.fail('Due date cannot be in the past.'); end if;
  v_ref := 'ACT-' || lpad(nextval('public.action_ref_seq')::text, 4, '0');
  insert into public.actions (id, ref, investigation_id, title, description, owner_id, due_date, priority, created_by)
  values (v_id, v_ref, v_inv.id, trim(p->>'title'), trim(p->>'description'), v_owner, v_due, p->>'priority', auth.uid());
  perform public.log_activity(v_inv.id, 'action', v_id, 'action.created',
    'Action ' || v_ref || ' created: "' || trim(p->>'title') || '". Due ' || to_char(v_due,'DD Mon YYYY') || '.');
  perform public.recompute_inv_status(v_inv.id);
  return v_id;
end $$;

create or replace function public.rpc_update_action(p_id uuid, p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_a public.actions%rowtype; v_i public.investigations%rowtype; v_changes text[] := '{}';
  v_owner uuid; v_due date; v_pri text;
begin
  perform public.require_signed_in();
  select * into v_a from public.actions where id = p_id for update;
  if not found then perform public.fail('Action was not found.'); end if;
  select * into v_i from public.investigations where id = v_a.investigation_id;
  if not public.can_view_inv(v_i.id) then perform public.fail('Action was not found.'); end if;
  if v_i.status = 'closed' or v_a.status in ('verified','cancelled','submitted') then perform public.fail('You cannot edit this action (it may be submitted, verified or cancelled).'); end if;
  if not (public.is_manager() or v_i.owner_id = auth.uid()) then perform public.fail('You cannot edit this action.'); end if;
  v_owner := coalesce(nullif(p->>'owner_id','')::uuid, v_a.owner_id);
  v_due := coalesce(nullif(p->>'due_date','')::date, v_a.due_date);
  v_pri := coalesce(nullif(p->>'priority',''), v_a.priority);
  if v_owner <> v_a.owner_id then perform public.check_owner(v_owner, 'Action owner'); v_changes := v_changes || 'owner'; end if;
  if v_due <> v_a.due_date then
    if v_due < current_date - 1 then perform public.fail('Due date cannot be in the past.'); end if;
    v_changes := v_changes || 'deadline';
  end if;
  if v_pri <> v_a.priority then
    if v_pri not in ('low','medium','high','critical') then perform public.fail('Priority must be selected.'); end if;
    v_changes := v_changes || 'priority';
  end if;
  if p ? 'title' and trim(p->>'title') <> v_a.title then
    if char_length(trim(p->>'title')) < 5 then perform public.fail('Action title is required (at least 5 characters).'); end if;
    v_changes := v_changes || 'title';
  end if;
  if p ? 'description' and trim(p->>'description') <> v_a.description then
    if char_length(trim(p->>'description')) < 10 then perform public.fail('What needs to be done is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'description';
  end if;
  if coalesce(array_length(v_changes,1),0) = 0 then return; end if;
  update public.actions set title = coalesce(trim(p->>'title'), title), description = coalesce(trim(p->>'description'), description),
    owner_id = v_owner, due_date = v_due, priority = v_pri, updated_at = now() where id = p_id;
  perform public.log_activity(v_i.id, 'action', p_id, 'action.updated', 'Action ' || v_a.ref || ' updated: ' || array_to_string(v_changes, '; ') || '.');
  perform public.recompute_inv_status(v_i.id);
end $$;

create or replace function public.rpc_start_action(p_id uuid, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare v_a public.actions%rowtype; v_i public.investigations%rowtype;
begin
  perform public.require_signed_in();
  select * into v_a from public.actions where id = p_id for update;
  if not found then perform public.fail('Action was not found.'); end if;
  select * into v_i from public.investigations where id = v_a.investigation_id;
  if not public.can_view_inv(v_i.id) then perform public.fail('Action was not found.'); end if;
  if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
  if v_a.status not in ('assigned','returned') then perform public.fail('This action cannot be started from its current status.'); end if;
  if not (v_a.owner_id = auth.uid() or public.is_manager()) then perform public.fail('Only the action owner can start or resume this action.'); end if;
  update public.actions set status = 'in_progress', updated_at = now() where id = p_id;
  perform public.log_activity(v_i.id, 'action', p_id, 'action.status',
    'Action ' || v_a.ref || ': "' || v_a.status || '" to "in_progress".' || case when coalesce(trim(p_note),'') <> '' then ' ' || trim(p_note) else '' end,
    jsonb_build_object('from', v_a.status, 'to', 'in_progress'));
  perform public.recompute_inv_status(v_i.id);
end $$;

create or replace function public.rpc_submit_action(p_id uuid, p_summary text, p_completed_on date, p_file_ids uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_a public.actions%rowtype; v_i public.investigations%rowtype; v_sid uuid := gen_random_uuid(); v_n int;
begin
  perform public.require_signed_in();
  select * into v_a from public.actions where id = p_id for update;
  if not found then perform public.fail('Action was not found.'); end if;
  select * into v_i from public.investigations where id = v_a.investigation_id;
  if not public.can_view_inv(v_i.id) then perform public.fail('Action was not found.'); end if;
  if v_i.status = 'closed' then perform public.fail('This case is closed.'); end if;
  if v_a.owner_id <> auth.uid() then perform public.fail('Only the person the action is assigned to can submit completion evidence.'); end if;
  if v_a.status not in ('in_progress','returned') then perform public.fail('Start the action before submitting it. Actions that are already submitted or finished cannot be submitted again.'); end if;
  if char_length(trim(coalesce(p_summary,''))) < 20 then perform public.fail('Summary of what was done is required (at least 20 characters).'); end if;
  if p_completed_on is null or p_completed_on > current_date + 1 then perform public.fail('Completion date cannot be in the future.'); end if;
  if p_file_ids is null or array_length(p_file_ids,1) is null then perform public.fail('Attach at least one file as completion evidence.'); end if;
  select count(*) into v_n from public.evidence_files
    where id = any(p_file_ids) and action_id = p_id and purpose = 'completion_evidence' and submission_id is null;
  if v_n <> array_length(p_file_ids,1) then perform public.fail('Each evidence file must be uploaded to this action as completion evidence and not used before.'); end if;
  insert into public.action_submissions (id, action_id, summary, completed_on, submitted_by) values (v_sid, p_id, trim(p_summary), p_completed_on, auth.uid());
  update public.evidence_files set submission_id = v_sid where id = any(p_file_ids);
  update public.actions set status = 'submitted', updated_at = now() where id = p_id;
  perform public.log_activity(v_i.id, 'action', p_id, 'action.submitted',
    'Action ' || v_a.ref || ' submitted for verification with ' || v_n || ' file(s). ' || trim(p_summary), jsonb_build_object('submissionId', v_sid));
  perform public.recompute_inv_status(v_i.id);
  return v_sid;
end $$;

-- THE verification gate. The owner can never reach 'verified' by any other path.
create or replace function public.rpc_review_action(p_id uuid, p_outcome text, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
declare
  v_a public.actions%rowtype; v_i public.investigations%rowtype; v_s public.action_submissions%rowtype;
begin
  perform public.require_signed_in();
  select * into v_a from public.actions where id = p_id for update;
  if not found then perform public.fail('Action was not found.'); end if;
  select * into v_i from public.investigations where id = v_a.investigation_id;
  if not public.can_view_inv(v_i.id) then perform public.fail('Action was not found.'); end if;
  select * into v_s from public.action_submissions where action_id = p_id order by submitted_at desc limit 1 for update;
  if v_a.status <> 'submitted' or v_s.id is null or v_s.decision_outcome is not null then
    perform public.fail('There is no submitted work on this action waiting for review.');
  end if;
  if public.app_role() not in ('verifier','admin') then perform public.fail('Only a Verifier or Administrator can verify or return submitted work.'); end if;
  if v_s.submitted_by = auth.uid() then perform public.fail('You cannot verify work that you submitted yourself.'); end if;
  if p_outcome not in ('verified','returned') then perform public.fail('Choose whether to verify or return the work.'); end if;
  if p_outcome = 'returned' and char_length(trim(coalesce(p_reason,''))) < 10 then perform public.fail('Reason for returning the work is required (at least 10 characters).'); end if;
  update public.action_submissions set decision_outcome = p_outcome, decision_reason = trim(coalesce(p_reason,'')), decision_by = auth.uid(), decision_at = now() where id = v_s.id;
  update public.actions set status = case when p_outcome = 'verified' then 'verified' else 'returned' end, updated_at = now() where id = p_id;
  perform public.log_activity(v_i.id, 'action', p_id, case when p_outcome = 'verified' then 'action.verified' else 'action.returned' end,
    case when p_outcome = 'verified' then 'Action ' || v_a.ref || ' verified. ' || trim(coalesce(p_reason,''))
         else 'Action ' || v_a.ref || ' returned for correction. Reason: ' || trim(p_reason) end,
    jsonb_build_object('submissionId', v_s.id, 'outcome', p_outcome));
  perform public.recompute_inv_status(v_i.id);
end $$;

create or replace function public.rpc_cancel_action(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_a public.actions%rowtype;
begin
  perform public.require_signed_in();
  select * into v_a from public.actions where id = p_id for update;
  if not found or not public.can_view_inv(v_a.investigation_id) then perform public.fail('Action was not found.'); end if;
  if not public.is_manager() then perform public.fail('Only a Coordinator or Administrator can cancel an action.'); end if;
  if v_a.status in ('verified','cancelled') then perform public.fail('Verified or already cancelled actions cannot be cancelled.'); end if;
  if char_length(trim(coalesce(p_reason,''))) < 5 then perform public.fail('Reason for cancelling is required (at least 5 characters).'); end if;
  update public.actions set status = 'cancelled', updated_at = now() where id = p_id;
  perform public.log_activity(v_a.investigation_id, 'action', p_id, 'action.cancelled', 'Action ' || v_a.ref || ' cancelled. Reason: ' || trim(p_reason));
  perform public.recompute_inv_status(v_a.investigation_id);
end $$;

-- sites and field reports ---------------------------------------------------------------------------------------
create or replace function public.rpc_create_site(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid(); v_lat double precision := (p->>'lat')::double precision; v_lng double precision := (p->>'lng')::double precision;
begin
  perform public.require_signed_in();
  if public.app_role() not in ('admin','coordinator','inspector') then perform public.fail('You are not permitted to register sites.'); end if;
  if char_length(trim(coalesce(p->>'name',''))) < 3 then perform public.fail('Site name is required (at least 3 characters).'); end if;
  if char_length(trim(coalesce(p->>'state',''))) < 1 then perform public.fail('State or UT is required.'); end if;
  if (v_lat is null) <> (v_lng is null) then perform public.fail('Enter both latitude and longitude, or leave both empty.'); end if;
  if v_lat is not null then
    if v_lat < -90 or v_lat > 90 then perform public.fail('Latitude must be between -90 and 90.'); end if;
    if v_lng < -180 or v_lng > 180 then perform public.fail('Longitude must be between -180 and 180.'); end if;
    if v_lat < 6 or v_lat > 38 or v_lng < 68 or v_lng > 98 then perform public.fail('These coordinates are outside India. Check that latitude and longitude are not swapped.'); end if;
  end if;
  -- Coordinates are never invented and a new site is ALWAYS unverified with no black-spot status.
  insert into public.sites (id, name, road, district, state, lat, lng, created_by)
  values (v_id, trim(p->>'name'), coalesce(trim(p->>'road'),''), coalesce(trim(p->>'district'),''), trim(p->>'state'), v_lat, v_lng, auth.uid());
  perform public.log_activity(null, 'site', v_id, 'site.created', 'Site registered: ' || trim(p->>'name') || case when v_lat is null then ' (no coordinates).' else ' (coordinates entered, unverified).' end);
  return v_id;
end $$;

create or replace function public.rpc_verify_site_location(p_id uuid, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare v_s public.sites%rowtype;
begin
  perform public.require_signed_in();
  if not public.is_manager() then perform public.fail('Only a Coordinator or Administrator can mark a location as verified.'); end if;
  select * into v_s from public.sites where id = p_id for update;
  if not found then perform public.fail('Site was not found.'); end if;
  if v_s.lat is null then perform public.fail('A site without coordinates cannot be marked as verified.'); end if;
  if char_length(trim(coalesce(p_note,''))) < 10 then perform public.fail('How the location was verified is required (at least 10 characters).'); end if;
  update public.sites set location_status = 'verified', location_note = trim(p_note) where id = p_id;
  perform public.log_activity(null, 'site', p_id, 'site.location_verified', 'Location of "' || v_s.name || '" marked as verified. Method: ' || trim(p_note));
end $$;

create or replace function public.rpc_record_black_spot(p_id uuid, p_reference text, p_document uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_s public.sites%rowtype; v_f public.evidence_files%rowtype;
begin
  perform public.require_signed_in();
  if not public.is_manager() then perform public.fail('Only a Coordinator or Administrator can record an official black-spot designation.'); end if;
  select * into v_s from public.sites where id = p_id for update;
  if not found then perform public.fail('Site was not found.'); end if;
  if char_length(trim(coalesce(p_reference,''))) < 5 then perform public.fail('Official reference is required (at least 5 characters).'); end if;
  select * into v_f from public.evidence_files where id = p_document and site_id = p_id and purpose = 'official_document';
  if not found then perform public.fail('Upload the official supporting document to this site first. A designation cannot be recorded without it.'); end if;
  update public.sites set bs_reference = trim(p_reference), bs_document_file_id = v_f.id, bs_designated_by = auth.uid(), bs_designated_at = now() where id = p_id;
  perform public.log_activity(null, 'site', p_id, 'site.black_spot_recorded', 'Official black-spot designation recorded for "' || v_s.name || '". Reference: ' || trim(p_reference) || '. Supporting document: ' || v_f.name || '.');
end $$;

create or replace function public.rpc_create_report(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid := gen_random_uuid(); v_site public.sites%rowtype; v_date date;
begin
  perform public.require_signed_in();
  if public.app_role() not in ('admin','coordinator','inspector') then perform public.fail('You are not permitted to file field reports.'); end if;
  select * into v_site from public.sites where id = (p->>'site_id')::uuid;
  if not found then perform public.fail('Site was not found.'); end if;
  if char_length(trim(coalesce(p->>'concern',''))) < 10 then perform public.fail('Description of the concern is required (at least 10 characters).'); end if;
  if char_length(trim(coalesce(p->>'inspector_name',''))) < 2 then perform public.fail('Inspector is required.'); end if;
  begin v_date := (p->>'inspection_date')::date; exception when others then perform public.fail('Inspection date must be a valid date.'); end;
  if v_date is null or v_date > current_date + 1 then perform public.fail('Inspection date cannot be in the future.'); end if;
  if jsonb_typeof(p->'checklist') <> 'array' or jsonb_array_length(p->'checklist') < 9 then perform public.fail('The observation checklist is incomplete.'); end if;
  insert into public.field_reports (id, site_id, category, concern, inspection_date, inspector_id, inspector_name, checklist, proposed_measures, created_by)
  values (v_id, v_site.id, p->>'category', trim(p->>'concern'), v_date, nullif(p->>'inspector_id','')::uuid, trim(p->>'inspector_name'), p->'checklist', coalesce(trim(p->>'proposed_measures'),''), auth.uid());
  perform public.log_activity(null, 'report', v_id, 'report.created', 'Field report filed for "' || v_site.name || '". Field observation, not a certified Road Safety Audit.');
  return v_id;
end $$;

-- ----------------------------------------------------------------------------------------------- execute grants
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.rpc_create_investigation(jsonb), public.rpc_update_investigation(uuid, jsonb), public.rpc_set_investigation_status(uuid, text, text),
  public.rpc_close_investigation(uuid, text, text), public.rpc_reopen_investigation(uuid, text), public.rpc_add_note(uuid, text, text),
  public.rpc_add_finding(uuid, text, text, text), public.rpc_register_file(jsonb), public.rpc_create_action(jsonb),
  public.rpc_update_action(uuid, jsonb), public.rpc_start_action(uuid, text), public.rpc_submit_action(uuid, text, date, uuid[]),
  public.rpc_review_action(uuid, text, text), public.rpc_cancel_action(uuid, text), public.rpc_create_site(jsonb),
  public.rpc_verify_site_location(uuid, text), public.rpc_record_black_spot(uuid, text, uuid), public.rpc_create_report(jsonb),
  public.app_role(), public.is_manager(), public.can_view_inv(uuid), public.can_view_site(uuid)
to authenticated;
