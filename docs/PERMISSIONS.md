# Who can do what (permission reference)

Source of truth: `src/lib/permissions.ts` (what the screen offers) and `supabase/migrations/0002`, `0004` (what the database allows). The database decides; the screen only decides what to show.

Roles: **Admin**, **Coordinator**, **Inspector**, **Action Owner**, **Verifier**. "Case owner" is a *job on one case*, not a role: a Coordinator can name anyone (except a Verifier) as the owner of a case.

| Capability | Admin | Coordinator | Inspector | Action Owner | Verifier |
|---|---|---|---|---|---|
| See cases | all | all | only own / created / holding an action | same as Inspector | all |
| Create an investigation | yes | yes | no | no | no |
| Edit case text, record findings, create and edit actions | yes | yes | only if case owner | only if case owner | no |
| Change a case's owner, deadline or priority | yes | yes | no | no | no |
| Cancel an action | yes | yes | no | no | no |
| Start / resume an action | yes (on owner's behalf) | yes (on owner's behalf) | if named owner | if named owner | no |
| Submit completion evidence | only if named owner | only if named owner | only if named owner | only if named owner | no (cannot own) |
| Verify or return submitted work | yes, never own work | no | no | no | yes, never own work |
| Close: completed and verified | yes | yes | no | no | yes |
| Close: no action required | yes, not if case owner | no | no | no | yes, not if case owner |
| Withdraw a case / reopen a closed case | yes | yes | no | no | no |
| Add notes | any case you can see (open) | same | same | same | same |
| Upload evidence files | yes | yes | yes | yes | **no** (independence) |
| Register a site, file a field report | yes | yes | yes | no | no |
| Mark a site location verified, record a black spot | yes | yes | no | no | no |
| Change a user's role | database only (no screen) | no | no | no | no |

## Assignment authority (migration 0004)
Work can be handed **down or across, never up**. Ranks: Admin 3, Coordinator 2, Inspector = Action Owner 1. A person may name only someone of equal or lower rank as owner of a case or an action. A Verifier can never be an owner.

| Assigner | May assign to |
|---|---|
| Admin | Admin, Coordinator, Inspector, Action Owner |
| Coordinator | Coordinator, Inspector, Action Owner |
| Case-owning Inspector or Action Owner | Inspector, Action Owner (including themselves) |

Enforced in four places that must agree: `canAssignTo` (permissions.ts), `checkOwner` (workflow.ts), the owner dropdowns, and `check_owner()` in the database.

## Independence rules (unchanged)
- Nobody verifies work they submitted themselves, including an Admin.
- Only the named owner can submit completion; nobody submits on someone else's behalf.
- A case closes as completed only when every live action is verified and at least one finding exists.

## Known design choices you may want to change
- A Verifier can close a case as "completed and verified". This is allowed by both the screen and the database.
- Admin and Coordinator can *start* an action for its owner (never submit it).
- A non-manager case owner can edit other people's actions in their case (deadline, priority, reassign sideways).
- There is no screen to change roles. The database policy `profiles_admin_update` allows it, but only through the Supabase dashboard or SQL.
