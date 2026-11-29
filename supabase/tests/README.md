# Database tests (local PostgreSQL, no Supabase account needed)
`supabase_shim.sql` is a minimal stand-in for Supabase's `auth` and `storage` objects. `assignment_authority.sh` impersonates users the way PostgREST does and checks the assignment rule (migration 0004) and the edit fix (0005) through the real `rpc_*` functions.
```bash
createdb rsad && psql -d rsad -f supabase/tests/supabase_shim.sql
for f in supabase/migrations/000*.sql; do psql -v ON_ERROR_STOP=1 -d rsad -f $f; done
./supabase/tests/assignment_authority.sh        # expects 19 passed
```
NOT covered: Supabase Auth and Storage servers, and the older workflow checks from earlier audits (they were not re-run on this version).
