# Changelog

<<<<<<< HEAD
## 0.3.1 (permission audit)
- FIXED: a case-owning Action Owner (or any non-manager) could assign actions upward to the Administrator or a Coordinator. New rule: work goes down or across, never up. Enforced in `permissions.ts`, the workflow engine, the owner dropdowns and the database (migration `0004_assignment_authority.sql`).
- FIXED (live mode only): editing a case or an action's owner, deadline, priority, title or description crashed in the database with "malformed array literal" (migration `0005_fix_update_functions.sql`).
- Added `docs/PERMISSIONS.md` (full role matrix) and `supabase/tests/` (local PostgreSQL harness, 19 checks, including a mutation check proving the tests fail without 0004).
- Tests: 51 unit (7 new), 29 e2e steps (1 new). One existing test changed: it relied on a Coordinator assigning to the Administrator.

=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
## 0.3.0 (visual redesign, no change to workflow or permissions)
- New visual identity: asphalt-dark shell with a single road-marking yellow accent; Barlow / Barlow Condensed fonts, self-hosted in `src/assets/fonts` (SIL OFL), so no external font request.
- Login: dark hero with the seven-stage case journey drawn as a road, avatar role cards.
- Home: hero band with four "station" counts (overdue turns red), and a segmented "Where your cases are" bar.
- Evidence Leads: cards lead with sparkbars and the computed change figure; interpretation folds into "Why look at this?". A fall in reported accidents is deliberately NOT coloured as good news.
- State indicators: national bar charts, rate bars, trend arrows; notes folded away.
- Case page: dark header with a five-step progress bar. Lists: status stripes, owner avatars, verified-progress bars.
- Less text: hints hidden on small screens, labels no longer all-caps, empty states shortened.
- All 44 unit tests and 28 e2e steps unchanged and passing.

## 0.2.1 (submission correction)
- FIX: 2020 State/UT reporting note now explains that Ladakh is included in Jammu & Kashmir; it no longer incorrectly labels the reconciled national total incomplete.
- UPDATED: regression test checks 2020 source totals and the J&K/Ladakh footnote.
- FIX: added Python virtual-environment and cache exclusions to `.gitignore`.
- FIX: aligned package version and documented supported Node.js versions.


## 0.2.0 (audit release)
- NEW State indicators view (national totals + sortable 36-state table with 2020-2024 series, trends, screening tier), generated from `state_year_fact.csv` / `priority_framework_2024.csv`. Disclosure of the 2020 J&K/Ladakh aggregation and separately reported row count.
- FIX (SQL) storage read policy resolved `name` to the wrong table, so no file could be opened in Supabase.
- FIX (SQL) JSON `null` lead snapshot bypassed the "lead must carry its evidence" rule.
- FIX Supabase auth redirects (`#access_token=...`) no longer land on "Page not found".
- FIX inconsistent digit grouping (en-IN vs lead text); now one format.
- NEW warning when opening a second case from a lead that already has an open case.
- NEW 8 data-traceability tests comparing every displayed series, national total and Tier-1 list to the source CSVs, plus source-file checksums.
- FIX documentation said 29 leads; the generator produces 28.

## 0.1.0 (MVP)
- New standalone React + TypeScript + Vite + Tailwind + Supabase project (the old Streamlit app is untouched).
- Four sections: Home / My Work, Evidence Leads, Investigations (case detail with summary, evidence & files, findings, actions, history), Sites & Field Reports.
- 28 evidence leads generated from the validated source files; observed / interpretation / recommendation kept separate.
- Full workflow: lead → case → notes → findings → actions → submission → verify or return with reason → closure; append-only history.
- Roles: Administrator, Coordinator, Field Inspector, Action Owner, Verifier; segregation of duties (no self-verification, verifiers cannot own work).
- CSV export (register, action list) with formula-injection protection; printable case report.
- DEMO MODE with six fictional users and labelled demonstration cases; reset/clear controls.
- Supabase: schema, RLS (read-only tables), `rpc_*` workflow functions, private storage policies.
- Tests: 36 Node tests for workflow and rules; Playwright smoke test (27 steps).
