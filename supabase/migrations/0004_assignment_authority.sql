-- Road Safety Action Desk: assignment authority (migration 0004)
-- Rule: work may be handed down or across, never UP. A person cannot make someone with more authority
-- than themselves the owner of a case or an action.
--   Administrator (3) > Coordinator (2) > Field Inspector = Action Owner (1);  Verifier is never an owner.
-- check_owner() is the single gate used by rpc_create_investigation, rpc_update_investigation,
-- rpc_create_action and rpc_update_action, so replacing it here covers all four. Signature unchanged.
-- Mirrors canAssignTo() in src/lib/permissions.ts.

create or replace function public.role_rank(p_role text) returns int
language sql immutable as $$
  select case p_role when 'admin' then 3 when 'coordinator' then 2 when 'inspector' then 1 when 'action_owner' then 1 else 0 end
$$;

create or replace function public.check_owner(p_owner uuid, p_label text) returns void
language plpgsql stable security definer set search_path = public as $$
declare v_role text; v_name text; v_actor text := public.app_role();
begin
  select role, full_name into v_role, v_name from public.profiles where id = p_owner;
  if v_role is null then perform public.fail(p_label || ' must be selected.'); end if;
  if v_role = 'verifier' then perform public.fail('A verifier cannot be an owner. Verifiers stay independent of the work they verify.'); end if;
  if public.role_rank(v_role) > public.role_rank(v_actor) then
    perform public.fail('You cannot assign work to ' || coalesce(v_name, 'that person') || ': their role has more authority than yours. Ask a Coordinator or Administrator.');
  end if;
end $$;

revoke execute on function public.role_rank(text) from public, anon;
grant execute on function public.role_rank(text) to authenticated;
