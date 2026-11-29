# Architecture and workflow

```
data/source/*.csv ──(scripts/build_evidence_leads.py)──► src/data/*.generated.json   (build-time, reproducible)
                                                              │
React UI (src/pages, src/components) ──► store/AppContext ──► Repo interface (src/repo/types.ts)
                                                              ├─ demoRepo      localStorage + IndexedDB (DEMO MODE)
                                                              └─ supabaseRepo  Supabase RPC + Storage (when env vars set)
Both repos execute the same Command union:
   demo     → src/lib/workflow.ts applyCommand()  (pure, unit-tested; writes history)
   supabase → rpc_* SQL functions (supabase/migrations/0002)  (same rules, enforced server-side)
```

- **One command path.** Every change is a `Command` (create case, add finding, submit action, review, close…). Rules live in `workflow.ts`; permissions in `permissions.ts` decide what the UI shows, and the engine (or database) decides what is allowed.
- **Case lifecycle.** open → investigating ⇄ waiting for information → actions in progress → awaiting verification → ready to close → closed. Once actions exist, status is derived from them, so "ready to close" cannot be claimed while work is unverified.
- **Verification gate.** An action reaches `verified` only through `action.review` by a Verifier/Admin who did not submit the work. Returned work needs a reason and goes back to the owner.
- **History.** Each command appends to the activity log (actor, time, message). In Supabase the table is append-only (trigger) and written only by the rpc functions.
- **Evidence integrity.** Lead snapshots are copied into the case. Observed data, interpretation and recommendation are separate fields throughout.
- **Security (Supabase).** RLS on all tables with SELECT-only policies; writes only via `SECURITY DEFINER` functions; private bucket with signed URLs; only the anon key in the browser.
