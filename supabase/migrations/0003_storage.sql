-- Road Safety Action Desk: private evidence storage (migration 0003)
-- NOT EXECUTED during delivery. See docs/SUPABASE_VERIFICATION.md.
--
-- Bucket "evidence" is PRIVATE. Files are opened with short-lived signed URLs only.
-- Object path convention (set by the app):  <scope>/<file-id>/<safe-file-name>
--   scope = investigation id (uuid) for case and action files, or  site-<site id>  /  report-<report id>
-- The file's database row (evidence_files) is registered by rpc_register_file AFTER the upload.

insert into storage.buckets (id, name, public, file_size_limit)
values ('evidence', 'evidence', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

create or replace function public.can_upload_to_scope(p_name text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_scope text := split_part(p_name, '/', 1); v_role text := public.app_role();
begin
  if v_role is null then return false; end if;
  if v_scope like 'site-%' or v_scope like 'report-%' then
    return v_role in ('admin','coordinator','inspector');
  end if;
  begin
    return public.can_view_inv(v_scope::uuid) and v_role <> 'verifier'
      and exists (select 1 from public.investigations where id = v_scope::uuid and status <> 'closed');
  exception when invalid_text_representation then return false;
  end;
end $$;
grant execute on function public.can_upload_to_scope(text) to authenticated;

drop policy if exists evidence_insert on storage.objects;
create policy evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and public.can_upload_to_scope(name));

-- NOTE: the object name is qualified (storage.objects.name). An unqualified "name" would resolve to evidence_files.name inside the subquery.
-- Read: only if the registered file row is visible to the caller (RLS on evidence_files applies).
drop policy if exists evidence_select on storage.objects;
create policy evidence_select on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and exists (select 1 from public.evidence_files f where f.storage_path = storage.objects.name));

-- No update or delete policies: evidence cannot be altered or removed through the API.
