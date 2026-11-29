# Supabase verification checklist (NOT yet performed)

The SQL in `supabase/migrations/` was written carefully but never run (no PostgreSQL in the build environment). Run it on a fresh project and tick each item. Create five test users (one per role) first.

1. Migrations 0001, 0002, 0003 run without errors. If one fails, fix and re-run; report the error text.
2. New sign-up gets role `action_owner`. A normal user cannot `update profiles set role='admin'` (expect permission error).
3. As browser/anon key: `insert into investigations ...` through the API is refused (no policy). Only `rpc_*` calls work.
4. Coordinator creates a case from the UI; Action Owner not linked to it sees nothing.
5. Owner submits an action; Owner calling `rpc_review_action` gets "Only a Verifier or Administrator...".
6. Admin submits own action then calls review: "cannot verify work that you submitted yourself". The CHECK constraint `submissions_no_self_review` also holds.
7. Coordinator calls `rpc_close_investigation` with unverified actions: refused. After verification: allowed.
8. `update activity_log set message='x'` fails (trigger).
9. Upload a file as Action Owner to their case: works; to someone else's case: storage policy refuses. Open it: signed URL expires after about 2 minutes. Bucket is not public.
10. Site without coordinates stays `unverified`; black-spot rpc without an official document fails.
