-- Road Safety Action Desk: fix editing in live mode (migration 0005)
-- BUG: rpc_update_investigation and rpc_update_action failed with 'malformed array literal' whenever a case or action
-- was edited, because an untyped string literal was appended to a text[] variable (v_changes := v_changes || 'owner').
-- FIX: the same two functions, unchanged except that each appended literal is cast to ::text.
-- Generated mechanically from migration 0002 so no logic is altered. Privileges are preserved by CREATE OR REPLACE.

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
  if v_new_owner <> v_i.owner_id then perform public.check_owner(v_new_owner, 'Owner'); v_changes := v_changes || 'owner'::text; end if;
  if v_new_due <> v_i.due_date then
    if v_new_due < current_date - 1 then perform public.fail('Due date cannot be in the past.'); end if;
    v_changes := v_changes || 'deadline'::text;
  end if;
  if v_new_pri <> v_i.priority then
    if v_new_pri not in ('low','medium','high','critical') then perform public.fail('Priority must be selected.'); end if;
    if char_length(trim(coalesce(p->>'priority_reason',''))) < 5 then perform public.fail('Reason for the priority change is required.'); end if;
    v_changes := v_changes || 'priority'::text;
  end if;
  if p ? 'title' and trim(p->>'title') <> v_i.title then
    if char_length(trim(p->>'title')) < 5 then perform public.fail('Title is required (at least 5 characters).'); end if;
    v_changes := v_changes || 'title'::text;
  end if;
  if p ? 'description' and trim(p->>'description') <> v_i.description then
    if char_length(trim(p->>'description')) < 10 then perform public.fail('Description is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'description'::text;
  end if;
  if p ? 'question' and trim(p->>'question') <> v_i.question then
    if char_length(trim(p->>'question')) < 10 then perform public.fail('Investigation question is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'investigation question'::text;
  end if;
  if p ? 'why_verify' and trim(p->>'why_verify') <> v_i.why_verify then
    if char_length(trim(p->>'why_verify')) < 10 then perform public.fail('Why verification is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'reason for verification'::text;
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
  if v_owner <> v_a.owner_id then perform public.check_owner(v_owner, 'Action owner'); v_changes := v_changes || 'owner'::text; end if;
  if v_due <> v_a.due_date then
    if v_due < current_date - 1 then perform public.fail('Due date cannot be in the past.'); end if;
    v_changes := v_changes || 'deadline'::text;
  end if;
  if v_pri <> v_a.priority then
    if v_pri not in ('low','medium','high','critical') then perform public.fail('Priority must be selected.'); end if;
    v_changes := v_changes || 'priority'::text;
  end if;
  if p ? 'title' and trim(p->>'title') <> v_a.title then
    if char_length(trim(p->>'title')) < 5 then perform public.fail('Action title is required (at least 5 characters).'); end if;
    v_changes := v_changes || 'title'::text;
  end if;
  if p ? 'description' and trim(p->>'description') <> v_a.description then
    if char_length(trim(p->>'description')) < 10 then perform public.fail('What needs to be done is required (at least 10 characters).'); end if;
    v_changes := v_changes || 'description'::text;
  end if;
  if coalesce(array_length(v_changes,1),0) = 0 then return; end if;
  update public.actions set title = coalesce(trim(p->>'title'), title), description = coalesce(trim(p->>'description'), description),
    owner_id = v_owner, due_date = v_due, priority = v_pri, updated_at = now() where id = p_id;
  perform public.log_activity(v_i.id, 'action', p_id, 'action.updated', 'Action ' || v_a.ref || ' updated: ' || array_to_string(v_changes, '; ') || '.');
  perform public.recompute_inv_status(v_i.id);
end $$;

