#!/bin/bash
# Proves migration 0004 against a LOCAL PostgreSQL that already has supabase_shim.sql + migrations 0001-0004 applied.
# Each "user" is impersonated the way PostgREST does it (role authenticated + JWT subject). Run as root (uses su postgres).
DB=${DB:-rsad}; pass=0; fail=0
A=00000000-0000-0000-0000-0000000000a1; C=00000000-0000-0000-0000-0000000000c1; O1=00000000-0000-0000-0000-0000000000b1
O2=00000000-0000-0000-0000-0000000000b2; V=00000000-0000-0000-0000-0000000000d1; I=00000000-0000-0000-0000-0000000000e1
sa(){ su postgres -c "psql -d $DB -At -v ON_ERROR_STOP=1 -c \"$1\"" 2>&1; }
as(){ local u=$1; shift; su postgres -c "psql -d $DB -At -v ON_ERROR_STOP=1" 2>&1 <<SQL
set role authenticated; set request.jwt.claim.sub = '$u';
$*
SQL
}
ok(){ if echo "$3" | grep -qF -- "$2"; then echo "PASS  $1"; pass=$((pass+1)); else echo "FAIL  $1"; echo "      wanted: $2"; echo "      got:    $(echo "$3" | head -3)"; fail=$((fail+1)); fi; }
DUE=$(date -d '+30 days' +%F)
sa "truncate public.activity_log, public.evidence_files, public.action_submissions, public.actions, public.findings, public.field_reports, public.investigations, public.sites, public.profiles cascade; delete from auth.users" >/dev/null 2>&1
for p in "$A:admin" "$C:coordinator" "$O1:owner1" "$O2:owner2" "$V:verifier" "$I:inspector"; do sa "insert into auth.users(id,email) values ('${p%%:*}','${p##*:}@example.org')" >/dev/null; done
sa "update public.profiles set role='admin' where id='$A'; update public.profiles set role='coordinator' where id='$C'; update public.profiles set role='verifier' where id='$V'; update public.profiles set role='inspector' where id='$I'" >/dev/null
case_json(){ echo "{\"title\":\"Authority test case\",\"description\":\"A description long enough\",\"question\":\"Is the question long enough?\",\"why_verify\":\"Because verification is needed\",\"priority\":\"high\",\"priority_reason\":\"High risk\",\"origin\":\"manual\",\"owner_id\":\"$1\",\"due_date\":\"$DUE\"}"; }
act_json(){ echo "{\"investigation_id\":\"$1\",\"title\":\"Check the note\",\"description\":\"Obtain the registration note\",\"priority\":\"low\",\"owner_id\":\"$2\",\"due_date\":\"$DUE\"}"; }

# a coordinator makes an ACTION OWNER the case owner (this is how the demo is set up)
INV=$(as $C "select public.rpc_create_investigation('$(case_json $O1)'::jsonb);" | tail -1)
ok "setup: coordinator names an Action Owner as case owner" "-" "$INV"

# THE REPORTED PROBLEM
ok "1  case-owning Action Owner CANNOT assign an action to the Administrator" "more authority than yours" "$(as $O1 "select public.rpc_create_action('$(act_json $INV $A)'::jsonb);")"
ok "2  ...nor to a Coordinator"                                               "more authority than yours" "$(as $O1 "select public.rpc_create_action('$(act_json $INV $C)'::jsonb);")"
ok "3  ...and no action row was created by the refused attempts"               "0" "$(sa "select count(*) from public.actions")"
ok "4  case-owning Action Owner CAN assign to a peer"                          "-" "$(as $O1 "select public.rpc_create_action('$(act_json $INV $O2)'::jsonb);" | tail -1)"
ok "5  ...and to themselves"                                                   "-" "$(as $O1 "select public.rpc_create_action('$(act_json $INV $O1)'::jsonb);" | tail -1)"
ACT=$(sa "select id from public.actions where owner_id='$O2' limit 1")
ok "6  reassigning an existing action UPWARD to the Administrator is refused"  "more authority than yours" "$(as $O1 "select public.rpc_update_action('$ACT', '{\"owner_id\":\"$A\"}'::jsonb);")"
as $O1 "select public.rpc_update_action('$ACT', '{\"owner_id\":\"$I\"}'::jsonb);" >/dev/null
ok "7  reassigning sideways is allowed (owner really changed to the inspector)" "$I" "$(sa "select owner_id from public.actions where id='$ACT'")"
ok "8  Coordinator CANNOT assign upward to the Administrator"                  "more authority than yours" "$(as $C "select public.rpc_create_action('$(act_json $INV $A)'::jsonb);")"
ok "9  Coordinator CAN assign down and across"                                 "-" "$(as $C "select public.rpc_create_action('$(act_json $INV $I)'::jsonb);" | tail -1)"
ok "10 Administrator CAN assign to anyone (Coordinator)"                       "-" "$(as $A "select public.rpc_create_action('$(act_json $INV $C)'::jsonb);" | tail -1)"
ok "11 ...but nobody can assign to the Verifier (even the Administrator)"      "verifier cannot be an owner" "$(as $A "select public.rpc_create_action('$(act_json $INV $V)'::jsonb);")"
ok "12 Coordinator cannot name the Administrator as a case owner"              "more authority than yours" "$(as $C "select public.rpc_create_investigation('$(case_json $A)'::jsonb);")"
ok "13 Coordinator cannot hand a case upward by update"                        "more authority than yours" "$(as $C "select public.rpc_update_investigation('$INV', '{\"owner_id\":\"$A\"}'::jsonb);")"
ok "14 an Inspector still cannot create cases at all"                          "Only a Coordinator" "$(as $I "select public.rpc_create_investigation('$(case_json $I)'::jsonb);")"

# REGRESSION (migration 0005): editing used to crash with "malformed array literal"
EA=$(sa "select id from public.actions where owner_id='$I' limit 1")
NEWDUE=$(date -d '+45 days' +%F)
as $C "select public.rpc_update_action('$EA', '{\"title\":\"Edited action title\",\"priority\":\"high\",\"due_date\":\"$NEWDUE\"}'::jsonb);" >/dev/null
ok "15 editing an action's title, priority and deadline works" "Edited action title|high|$NEWDUE" "$(sa "select title||'|'||priority||'|'||due_date from public.actions where id='$EA'")"
ok "16 the edit is recorded in the history log"              "action.updated" "$(sa "select string_agg(kind, ',') from public.activity_log where entity_id='$EA'")"
as $C "select public.rpc_update_investigation('$INV', '{\"title\":\"Edited case title here\",\"priority\":\"critical\",\"priority_reason\":\"Escalated after review\"}'::jsonb);" >/dev/null
ok "17 editing a case's title and priority works"            "Edited case title here|critical" "$(sa "select title||'|'||priority from public.investigations where id='$INV'")"
ok "18 a case owner who is not a manager still cannot change priority" "Only a Coordinator or Administrator" "$(as $O1 "select public.rpc_update_investigation('$INV', '{\"priority\":\"low\",\"priority_reason\":\"Trying to downgrade\"}'::jsonb);")"
echo; echo "RESULT: $pass passed, $fail failed"; [ $fail -eq 0 ]
