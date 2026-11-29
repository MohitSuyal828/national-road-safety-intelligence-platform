import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDaysISO, todayISO } from '../lib/dates';
import { DEMO_USERS } from '../lib/demoUsers';
import { getLead, leadToSnapshot, LEADS } from '../lib/leads';
import { applyCommand, WorkflowError, type Command, type Ctx } from '../lib/workflow';
import { emptyDb, type Db } from '../lib/types';
import { investigationRegisterCsv, actionListCsv, csvCell } from '../lib/csv';
import { buildDemoDb } from '../lib/seed';
import { visibleInvestigations } from '../lib/permissions';
import { myWork } from '../lib/selectors';

const NOW = new Date('2026-11-14T10:00:00');
let n = 0;
const ctx = (offsetMin = 0): Ctx => ({ now: new Date(NOW.getTime() + offsetMin * 60_000), newId: () => `id-${++n}`, isDemo: true });
const user = (id: string) => DEMO_USERS.find((u) => u.id === id)!;
const today = todayISO(NOW);

function run(db: Db, who: string, cmd: Command, min = 0) {
  return applyCommand(db, user(who), cmd, ctx(min));
}
function expectError(fn: () => unknown, code: WorkflowError['code'], pattern?: RegExp) {
  assert.throws(fn, (e: unknown) => {
    assert.ok(e instanceof WorkflowError, `expected WorkflowError, got ${String(e)}`);
    assert.equal(e.code, code);
    if (pattern) assert.match(e.message, pattern);
    return true;
  });
}

const baseInv = (over: Partial<Extract<Command, { type: 'investigation.create' }>> = {}): Command => ({
  type: 'investigation.create', title: 'Check the Nagaland recording change', description: 'Created from the evidence lead for review.',
  question: 'Did recording practice change between 2021 and 2024?', whyVerify: 'The fall in accidents is not matched by deaths.',
  origin: 'manual', state: 'Nagaland', district: '', locationText: '', ownerId: 'u-owner1', priority: 'high',
  priorityReason: 'Affects how counts are used', dueDate: addDaysISO(today, 10), ...over,
});

/** Steps 1-6 of the brief: lead -> case -> note -> finding -> action */
function caseWithAction() {
  const lead = getLead('EL-F09')!;
  let r = run(emptyDb(DEMO_USERS), 'u-coord', baseInv({ origin: 'evidence_lead', leadSnapshot: leadToSnapshot(lead) }));
  const inv = r.id!;
  r = run(r.db, 'u-owner1', { type: 'note.add', investigationId: inv, noteType: 'investigation_note', text: 'Asked the records unit for the procedure.' }, 5);
  r = run(r.db, 'u-owner1', { type: 'finding.add', investigationId: inv, statement: 'Recording procedure for 2021 not on file.', basis: 'Phone call with the records unit.', certainty: 'confirmed' }, 10);
  r = run(r.db, 'u-coord', { type: 'action.create', investigationId: inv, title: 'Obtain the recording procedure', description: 'Request the written procedure for both years.', ownerId: 'u-owner1', dueDate: addDaysISO(today, 5), priority: 'high' }, 15);
  return { db: r.db, inv, act: r.id! };
}

function submitted() {
  let { db, inv, act } = caseWithAction();
  db = run(db, 'u-owner1', { type: 'action.start', id: act }, 20).db;
  const fid = 'file-ev-1';
  db = run(db, 'u-owner1', { type: 'file.add', file: { id: fid, actionId: act, name: 'letter.pdf', mime: 'application/pdf', size: 1000, purpose: 'completion_evidence', storagePath: 'x/letter.pdf' } }, 21).db;
  db = run(db, 'u-owner1', { type: 'action.submit', id: act, summary: 'Letter sent and the procedure documents received.', completedOn: today, fileIds: [fid] }, 22).db;
  return { db, inv, act, fid };
}

describe('evidence leads come from the real source data', () => {
  it('contains the Nagaland lead with the real reported values', () => {
    const l = getLead('EL-F09')!;
    assert.ok(l);
    assert.match(l.observed.evidence, /746/);
    assert.match(l.observed.evidence, /129/);
    assert.match(l.observed.evidence, /55 -> 62/);
    const s = l.observed.series!;
    assert.deepEqual(s.find((p) => p.year === 2021), { year: 2021, accidents: 746, deaths: 55 });
    assert.deepEqual(s.find((p) => p.year === 2024), { year: 2024, accidents: 129, deaths: 62 });
  });
  it('every lead states what it cannot establish and a verification question', () => {
    assert.ok(LEADS.length >= 20);
    for (const l of LEADS) {
      assert.ok(l.cannotEstablish.length > 10, l.id);
      assert.ok(l.verificationQuestion.length > 10, l.id);
      assert.ok(l.sources.length > 0, l.id);
      assert.ok(l.confidence.label.length > 0, l.id);
    }
  });
  it('no lead claims a cause as established', () => {
    for (const l of LEADS) assert.doesNotMatch(l.interpretation, /\bproves?\b|\bis caused by\b|\bbecause of\b/i, l.id);
  });
});

describe('core workflow: lead -> case -> findings -> action -> verification -> closure', () => {
  it('creates a case from a lead, carrying a frozen snapshot, owner, deadline and history', () => {
    const { db, inv } = caseWithAction();
    const i = db.investigations.find((x) => x.id === inv)!;
    assert.equal(i.origin, 'evidence_lead');
    assert.equal(i.leadId, 'EL-F09');
    assert.match(i.leadSnapshot!.evidence, /746/);
    assert.equal(i.ownerId, 'u-owner1');
    assert.equal(i.dueDate, addDaysISO(today, 10));
    assert.match(i.ref, /^INV-2026-0001$/);
    const kinds = db.activity.filter((a) => a.investigationId === inv).map((a) => a.kind);
    assert.ok(kinds.includes('investigation.created'));
    assert.ok(kinds.includes('note.added'));
    assert.ok(kinds.includes('finding.added'));
    assert.ok(kinds.includes('action.created'));
  });

  it('moves the case automatically: open -> investigating (finding) -> actions in progress', () => {
    const { db, inv } = caseWithAction();
    assert.equal(db.investigations.find((x) => x.id === inv)!.status, 'actions_in_progress');
  });

  it('runs the full happy path and closes only after verification', () => {
    let { db, inv, act } = submitted();
    assert.equal(db.actions.find((a) => a.id === act)!.status, 'submitted');
    assert.equal(db.investigations.find((i) => i.id === inv)!.status, 'awaiting_verification');
    // cannot close yet
    expectError(() => run(db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'verified_complete', note: 'Closing the case now.' }, 30), 'state', /not verified/);
    db = run(db, 'u-verif', { type: 'action.review', id: act, outcome: 'verified', reason: 'Documents checked against the request.' }, 40).db;
    assert.equal(db.actions.find((a) => a.id === act)!.status, 'verified');
    assert.equal(db.investigations.find((i) => i.id === inv)!.status, 'ready_to_close');
    db = run(db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'verified_complete', note: 'All actions verified by the verifier.' }, 50).db;
    const i = db.investigations.find((x) => x.id === inv)!;
    assert.equal(i.status, 'closed');
    assert.equal(i.closeReason, 'verified_complete');
    const kinds = db.activity.filter((a) => a.investigationId === inv).map((a) => a.kind);
    for (const k of ['action.submitted', 'action.verified', 'investigation.closed'] as const) assert.ok(kinds.includes(k), k);
  });

  it('lets a verifier reject with a reason; the owner corrects and resubmits; then it verifies', () => {
    let { db, inv, act } = submitted();
    expectError(() => run(db, 'u-verif', { type: 'action.review', id: act, outcome: 'returned', reason: 'short' }, 30), 'invalid');
    db = run(db, 'u-verif', { type: 'action.review', id: act, outcome: 'returned', reason: 'The letter is missing the reply from the department.' }, 31).db;
    const a = db.actions.find((x) => x.id === act)!;
    assert.equal(a.status, 'returned');
    assert.equal(db.investigations.find((i) => i.id === inv)!.status, 'actions_in_progress');
    const sub = db.submissions.find((s) => s.actionId === act)!;
    assert.equal(sub.decision!.outcome, 'returned');
    assert.match(sub.decision!.reason, /missing the reply/);
    // owner fixes and resubmits straight from "returned"
    db = run(db, 'u-owner1', { type: 'file.add', file: { id: 'file-ev-2', actionId: act, name: 'reply.pdf', mime: 'application/pdf', size: 500, purpose: 'completion_evidence', storagePath: 'x/reply.pdf' } }, 35).db;
    db = run(db, 'u-owner1', { type: 'action.submit', id: act, summary: 'Reply from the department attached to the earlier letter.', completedOn: today, fileIds: ['file-ev-2'] }, 36).db;
    db = run(db, 'u-verif', { type: 'action.review', id: act, outcome: 'verified', reason: '' }, 40).db;
    assert.equal(db.actions.find((x) => x.id === act)!.status, 'verified');
    assert.equal(db.submissions.filter((s) => s.actionId === act).length, 2);
  });
});

describe('verification cannot be bypassed', () => {
  it('the owner cannot mark their own action verified or complete', () => {
    const { db, act } = submitted();
    expectError(() => run(db, 'u-owner1', { type: 'action.review', id: act, outcome: 'verified', reason: '' }, 30), 'forbidden');
  });
  it('a coordinator cannot verify', () => {
    const { db, act } = submitted();
    expectError(() => run(db, 'u-coord', { type: 'action.review', id: act, outcome: 'verified', reason: '' }, 30), 'forbidden');
  });
  it('an administrator who submitted the work cannot verify it themselves', () => {
    let { db, inv } = caseWithAction();
<<<<<<< HEAD
    db = run(db, 'u-admin', { type: 'action.create', investigationId: inv, title: 'Admin-owned action here', description: 'Action owned by the administrator.', ownerId: 'u-admin', dueDate: addDaysISO(today, 5), priority: 'low' }, 20).db;
=======
    db = run(db, 'u-coord', { type: 'action.create', investigationId: inv, title: 'Admin-owned action here', description: 'Action owned by the administrator.', ownerId: 'u-admin', dueDate: addDaysISO(today, 5), priority: 'low' }, 20).db;
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
    const act = db.actions.at(-1)!.id;
    db = run(db, 'u-admin', { type: 'action.start', id: act }, 21).db;
    db = run(db, 'u-admin', { type: 'file.add', file: { id: 'f-admin', actionId: act, name: 'e.pdf', mime: 'application/pdf', size: 1, purpose: 'completion_evidence', storagePath: 'p' } }, 22).db;
    db = run(db, 'u-admin', { type: 'action.submit', id: act, summary: 'Completed the administrator action in full.', completedOn: today, fileIds: ['f-admin'] }, 23).db;
    expectError(() => run(db, 'u-admin', { type: 'action.review', id: act, outcome: 'verified', reason: '' }, 30), 'forbidden', /yourself/);
    // but the independent verifier can
    assert.equal(run(db, 'u-verif', { type: 'action.review', id: act, outcome: 'verified', reason: '' }, 31).db.actions.find((a) => a.id === act)!.status, 'verified');
  });
  it('someone else cannot submit completion for the owner', () => {
    const { db, act } = caseWithAction();
    const d2 = run(db, 'u-owner1', { type: 'action.start', id: act }, 20).db;
    const d3 = run(d2, 'u-owner1', { type: 'file.add', file: { id: 'f9', actionId: act, name: 'e.pdf', mime: 'application/pdf', size: 1, purpose: 'completion_evidence', storagePath: 'p' } }, 21).db;
    expectError(() => run(d3, 'u-coord', { type: 'action.submit', id: act, summary: 'Submitted on behalf of the owner.', completedOn: today, fileIds: ['f9'] }, 22), 'forbidden');
    expectError(() => run(d3, 'u-owner2', { type: 'action.submit', id: act, summary: 'Submitted by an unrelated owner.', completedOn: today, fileIds: ['f9'] }, 22), 'forbidden');
  });
  it('submission requires evidence and a real summary, and cannot be skipped from "to do"', () => {
    const { db, act } = caseWithAction();
    expectError(() => run(db, 'u-owner1', { type: 'action.submit', id: act, summary: 'Done but not started properly.', completedOn: today, fileIds: [] }, 20), 'state');
    const started = run(db, 'u-owner1', { type: 'action.start', id: act }, 20).db;
    expectError(() => run(started, 'u-owner1', { type: 'action.submit', id: act, summary: 'Done and dusted fully.', completedOn: today, fileIds: [] }, 21), 'invalid', /at least one file/);
    expectError(() => run(started, 'u-owner1', { type: 'action.submit', id: act, summary: 'too short', completedOn: today, fileIds: ['nope'] }, 21), 'invalid');
    expectError(() => run(started, 'u-owner1', { type: 'action.submit', id: act, summary: 'Done and dusted fully.', completedOn: addDaysISO(today, 3), fileIds: ['nope'] }, 21), 'invalid', /future/);
  });
  it('evidence files from another action cannot be reused', () => {
    let { db, inv, act } = caseWithAction();
    db = run(db, 'u-coord', { type: 'action.create', investigationId: inv, title: 'Second action here', description: 'Another action for the same case.', ownerId: 'u-owner1', dueDate: addDaysISO(today, 6), priority: 'low' }, 18).db;
    const act2 = db.actions.at(-1)!.id;
    db = run(db, 'u-owner1', { type: 'action.start', id: act }, 20).db;
    db = run(db, 'u-owner1', { type: 'action.start', id: act2 }, 20).db;
    db = run(db, 'u-owner1', { type: 'file.add', file: { id: 'fa', actionId: act, name: 'a.pdf', mime: 'application/pdf', size: 1, purpose: 'completion_evidence', storagePath: 'p' } }, 21).db;
    expectError(() => run(db, 'u-owner1', { type: 'action.submit', id: act2, summary: 'Trying to reuse another action file.', completedOn: today, fileIds: ['fa'] }, 22), 'invalid');
  });
});

describe('closure rules', () => {
  it('cannot close with no findings or with unverified actions', () => {
    const { db, inv } = caseWithAction();
    expectError(() => run(db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'verified_complete', note: 'Closing it anyway.' }, 30), 'state');
  });
  it('requires a closing note', () => {
    let { db, inv, act } = submitted();
    db = run(db, 'u-verif', { type: 'action.review', id: act, outcome: 'verified', reason: '' }, 40).db;
    expectError(() => run(db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'verified_complete', note: '' }, 50), 'invalid', /Closing note/);
  });
  it('"no action required" needs an independent verifier and at least one finding and no live actions', () => {
    let r = run(emptyDb(DEMO_USERS), 'u-coord', baseInv());
    const inv = r.id!;
    expectError(() => run(r.db, 'u-verif', { type: 'investigation.close', id: inv, reason: 'no_action_required', note: 'Nothing further needed here.' }, 5), 'state', /finding/);
    r = run(r.db, 'u-owner1', { type: 'finding.add', investigationId: inv, statement: 'Recording practice did not change.', basis: 'Written confirmation from the state unit.', certainty: 'confirmed' }, 6);
    expectError(() => run(r.db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'no_action_required', note: 'Nothing further needed here.' }, 7), 'forbidden');
    const closed = run(r.db, 'u-verif', { type: 'investigation.close', id: inv, reason: 'no_action_required', note: 'Nothing further needed here.' }, 8).db;
    assert.equal(closed.investigations[0].status, 'closed');
  });
  it('withdrawing cancels open actions and is recorded as not verified', () => {
    const { db, inv, act } = caseWithAction();
    const d = run(db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'withdrawn', note: 'Duplicate of another case.' }, 30).db;
    assert.equal(d.actions.find((a) => a.id === act)!.status, 'cancelled');
    assert.equal(d.investigations[0].closeReason, 'withdrawn');
  });
  it('a closed case accepts no further notes, findings or actions; only reopening by a manager', () => {
    let { db, inv } = submitted();
    db = run(db, 'u-verif', { type: 'action.review', id: db.actions[0].id, outcome: 'verified', reason: '' }, 40).db;
    db = run(db, 'u-coord', { type: 'investigation.close', id: inv, reason: 'verified_complete', note: 'All actions verified here.' }, 50).db;
    expectError(() => run(db, 'u-owner1', { type: 'note.add', investigationId: inv, noteType: 'comment', text: 'late note' }, 60), 'forbidden');
    expectError(() => run(db, 'u-coord', { type: 'action.create', investigationId: inv, title: 'Late action added', description: 'Should not be possible now.', ownerId: 'u-owner1', dueDate: addDaysISO(today, 3), priority: 'low' }, 60), 'forbidden');
    expectError(() => run(db, 'u-owner1', { type: 'investigation.reopen', id: inv, note: 'Trying to reopen it.' }, 60), 'forbidden');
    const re = run(db, 'u-coord', { type: 'investigation.reopen', id: inv, note: 'New information has arrived.' }, 60).db;
    assert.notEqual(re.investigations[0].status, 'closed');
  });
});

describe('validation and permissions', () => {
  it('rejects missing required fields with clear messages', () => {
    const db = emptyDb(DEMO_USERS);
    expectError(() => run(db, 'u-coord', baseInv({ title: '' })), 'invalid', /Title/);
    expectError(() => run(db, 'u-coord', baseInv({ question: 'short' })), 'invalid', /question/);
    expectError(() => run(db, 'u-coord', baseInv({ priorityReason: '' })), 'invalid', /priority/);
    expectError(() => run(db, 'u-coord', baseInv({ dueDate: addDaysISO(today, -1) })), 'invalid', /past/);
    expectError(() => run(db, 'u-coord', baseInv({ dueDate: 'not-a-date' })), 'invalid');
    expectError(() => run(db, 'u-coord', baseInv({ ownerId: '' })), 'invalid');
    expectError(() => run(db, 'u-coord', baseInv({ origin: 'evidence_lead' })), 'invalid');
  });
  it('a verifier cannot own a case or action (independence)', () => {
    expectError(() => run(emptyDb(DEMO_USERS), 'u-coord', baseInv({ ownerId: 'u-verif' })), 'invalid', /independent/);
  });
  it('only coordinators and admins create investigations', () => {
    for (const id of ['u-insp', 'u-owner1', 'u-verif']) expectError(() => run(emptyDb(DEMO_USERS), id, baseInv()), 'forbidden');
  });
  it('an action owner cannot reassign deadlines and cannot see unrelated cases', () => {
    const { db, inv } = caseWithAction();
    expectError(() => run(db, 'u-owner1', { type: 'investigation.update', id: inv, patch: { dueDate: addDaysISO(today, 30) } }, 30), 'forbidden');
    // owner2 has no link to this case
    assert.equal(visibleInvestigations(db, user('u-owner2')).length, 0);
    expectError(() => run(db, 'u-owner2', { type: 'note.add', investigationId: inv, noteType: 'comment', text: 'let me in' }, 30), 'forbidden');
    expectError(() => run(db, 'u-owner2', { type: 'action.start', id: db.actions[0].id }, 30), 'forbidden');
  });
  it('an action owner cannot start or edit someone else’s action', () => {
    let { db, inv, act } = caseWithAction();
    db = run(db, 'u-coord', { type: 'action.create', investigationId: inv, title: 'Owned by owner two', description: 'A second action for owner two.', ownerId: 'u-owner2', dueDate: addDaysISO(today, 6), priority: 'low' }, 18).db;
    expectError(() => run(db, 'u-owner2', { type: 'action.start', id: act }, 25), 'forbidden');
  });
  it('changing priority requires a reason and is logged', () => {
    const { db, inv } = caseWithAction();
    expectError(() => run(db, 'u-coord', { type: 'investigation.update', id: inv, patch: { priority: 'critical', priorityReason: '' } }, 30), 'invalid');
    const d = run(db, 'u-coord', { type: 'investigation.update', id: inv, patch: { priority: 'critical', priorityReason: 'Escalated by the director.' } }, 30).db;
    assert.ok(d.activity.some((a) => a.kind === 'investigation.updated' && /priority/.test(a.message)));
  });
  it('status cannot be set by hand once actions exist', () => {
    const { db, inv } = caseWithAction();
    expectError(() => run(db, 'u-coord', { type: 'investigation.setStatus', id: inv, to: 'open' }, 30), 'state');
  });
  it('an information request moves a case to "waiting for information"', () => {
    let r = run(emptyDb(DEMO_USERS), 'u-coord', baseInv());
    r = run(r.db, 'u-owner1', { type: 'note.add', investigationId: r.id!, noteType: 'information_request', text: 'Please send the 2021 registration format.' }, 5);
    assert.equal(r.db.investigations[0].status, 'waiting_info');
  });
  it('the role is taken from the stored profile, not the caller', () => {
    const forged = { ...user('u-owner1'), role: 'coordinator' as const };
    expectError(() => applyCommand(emptyDb(DEMO_USERS), forged, baseInv(), ctx()), 'forbidden');
  });
  it('every state-changing command is recorded in the history', () => {
    const { db } = submitted();
    const before = db.activity.length;
    assert.ok(before >= 8);
    for (const a of db.activity) { assert.ok(a.actorId && a.actorName && a.at && a.message); }
  });
});

describe('sites and field reports', () => {
  const checklist = ['markings', 'signage', 'lighting', 'sightlines', 'crossing', 'footpath', 'junction', 'speed', 'drainage']
    .map((key) => ({ key, label: key, answer: 'not_checked' as const, comment: '' }));
  const site = (over: Partial<Extract<Command, { type: 'site.create' }>> = {}): Command => ({ type: 'site.create', name: 'Test site gate', road: 'Test road', district: 'D', state: 'Goa', lat: null, lng: null, ...over });

  it('a site without coordinates is stored with no invented coordinates and stays unverified', () => {
    const r = run(emptyDb(DEMO_USERS), 'u-insp', site());
    const s = r.db.sites[0];
    assert.equal(s.lat, null); assert.equal(s.lng, null);
    assert.equal(s.locationStatus, 'unverified');
    assert.equal(s.blackSpot, null);
  });
  it('entered coordinates stay unverified until a manager records how they were verified', () => {
    let r = run(emptyDb(DEMO_USERS), 'u-insp', site({ lat: 15.49, lng: 73.83 }));
    const id = r.id!;
    assert.equal(r.db.sites[0].locationStatus, 'unverified');
    expectError(() => run(r.db, 'u-insp', { type: 'site.verifyLocation', id, note: 'I checked it myself fully.' }), 'forbidden');
    expectError(() => run(r.db, 'u-coord', { type: 'site.verifyLocation', id, note: 'ok' }), 'invalid');
    r = run(r.db, 'u-coord', { type: 'site.verifyLocation', id, note: 'Matched against the official road map.' });
    assert.equal(r.db.sites[0].locationStatus, 'verified');
    const none = run(emptyDb(DEMO_USERS), 'u-insp', site());
    expectError(() => run(none.db, 'u-coord', { type: 'site.verifyLocation', id: none.id!, note: 'Cannot verify missing coordinates.' }), 'state');
  });
  it('rejects half-entered, swapped or out-of-range coordinates', () => {
    const db = emptyDb(DEMO_USERS);
    expectError(() => run(db, 'u-insp', site({ lat: 15.4, lng: null })), 'invalid', /both/);
    expectError(() => run(db, 'u-insp', site({ lat: 73.8, lng: 15.4 })), 'invalid', /outside India|Latitude/);
    expectError(() => run(db, 'u-insp', site({ lat: 95, lng: 73 })), 'invalid', /Latitude/);
  });
  it('a black-spot designation needs an official reference AND an uploaded official document', () => {
    let r = run(emptyDb(DEMO_USERS), 'u-coord', site());
    const id = r.id!;
    expectError(() => run(r.db, 'u-coord', { type: 'site.recordBlackSpot', id, officialReference: 'MoRTH/BS/123', documentFileId: 'none' }), 'invalid', /document/);
    expectError(() => run(r.db, 'u-insp', { type: 'site.recordBlackSpot', id, officialReference: 'MoRTH/BS/123', documentFileId: 'none' }), 'forbidden');
    r = run(r.db, 'u-coord', { type: 'file.add', file: { id: 'doc1', siteId: id, name: 'notification.pdf', mime: 'application/pdf', size: 10, purpose: 'official_document', storagePath: 'p' } });
    expectError(() => run(r.db, 'u-coord', { type: 'site.recordBlackSpot', id, officialReference: '', documentFileId: 'doc1' }), 'invalid');
    r = run(r.db, 'u-coord', { type: 'site.recordBlackSpot', id, officialReference: 'State notification 12/2026', documentFileId: 'doc1' });
    assert.equal(r.db.sites[0].blackSpot!.officialReference, 'State notification 12/2026');
  });
  it('a field report requires a complete checklist and a valid, non-future inspection date', () => {
    const r = run(emptyDb(DEMO_USERS), 'u-insp', site());
    const rep = (over = {}): Command => ({ type: 'report.create', siteId: r.id!, category: 'lighting', concern: 'Street lights are out near the gate.', inspectionDate: today, inspectorId: 'u-insp', inspectorName: 'Imran', checklist, proposedMeasures: 'Repair lights', ...over });
    assert.equal(run(r.db, 'u-insp', rep()).db.reports.length, 1);
    expectError(() => run(r.db, 'u-insp', rep({ checklist: checklist.slice(1) })), 'invalid', /checklist/);
    expectError(() => run(r.db, 'u-insp', rep({ inspectionDate: addDaysISO(today, 2) })), 'invalid', /future/);
    expectError(() => run(r.db, 'u-insp', rep({ concern: '' })), 'invalid');
    expectError(() => run(r.db, 'u-owner1', rep()), 'forbidden');
  });
});

describe('exports and demo data', () => {
  it('CSV escapes quotes, commas and neutralises spreadsheet formulas', () => {
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
    assert.equal(csvCell('+1'), "'+1");
  });
  it('exports an investigation register and an action list', () => {
    const { db } = submitted();
    const inv = investigationRegisterCsv(db, db.investigations);
    assert.match(inv, /INV-2026-0001/);
    assert.match(inv, /DEMONSTRATION ONLY/);
    const act = actionListCsv(db, db.actions);
    assert.match(act, /ACT-0001/);
    assert.match(act, /Submitted for verification/);
  });
  it('the seeded demonstration data is produced by the real rules and is entirely labelled demo', () => {
    let k = 0;
    const db = buildDemoDb(NOW, () => `seed-${++k}`);
    assert.ok(db.investigations.length >= 3);
    assert.ok(db.investigations.every((i) => i.isDemo));
    assert.ok(db.sites.every((s) => s.isDemo && s.lat === null && s.locationStatus === 'unverified' && s.blackSpot === null));
    assert.ok(db.actions.some((a) => a.status === 'submitted'));
    assert.ok(db.actions.some((a) => a.status === 'returned'));
    const w = myWork(db, user('u-verif'), NOW);
    assert.ok(w.awaitingVerification.length >= 1);
    const w2 = myWork(db, user('u-owner2'), NOW);
    assert.ok(w2.overdueActions.length >= 1, 'seed includes an overdue action');
  });
});
<<<<<<< HEAD

describe('assignment authority: work can be handed down or across, never up', () => {
  const act = (inv: string, ownerId: string) => ({ type: 'action.create', investigationId: inv, title: 'Check the registration note', description: 'Obtain the registration note from the unit.', ownerId, dueDate: addDaysISO(today, 7), priority: 'medium' }) as Command;

  it('an Action Owner who owns a case cannot assign an action to the Administrator or a Coordinator', () => {
    const { db, inv } = caseWithAction(); // u-owner1 owns this case
    assert.equal(db.investigations.find((i) => i.id === inv)!.ownerId, 'u-owner1');
    expectError(() => run(db, 'u-owner1', act(inv, 'u-admin'), 30), 'forbidden', /more authority/);
    expectError(() => run(db, 'u-owner1', act(inv, 'u-coord'), 30), 'forbidden', /more authority/);
  });
  it('...and cannot reassign an existing action upward either', () => {
    const { db, act: a } = caseWithAction();
    expectError(() => run(db, 'u-owner1', { type: 'action.update', id: a, patch: { ownerId: 'u-admin' } }, 30), 'forbidden', /more authority/);
  });
  it('a case-owning Action Owner may still assign to a peer or themselves', () => {
    const { db, inv } = caseWithAction();
    const r = run(db, 'u-owner1', act(inv, 'u-owner2'), 30);
    assert.equal(r.db.actions.find((x) => x.id === r.id)!.ownerId, 'u-owner2');
    assert.ok(run(db, 'u-owner1', act(inv, 'u-owner1'), 31).id);
  });
  it('a Coordinator cannot assign upward to the Administrator, but can assign down and across', () => {
    const { db, inv } = caseWithAction();
    expectError(() => run(db, 'u-coord', act(inv, 'u-admin'), 30), 'forbidden', /more authority/);
    assert.ok(run(db, 'u-coord', act(inv, 'u-owner2'), 30).id);
    assert.ok(run(db, 'u-coord', act(inv, 'u-coord'), 31).id);
  });
  it('an Administrator may assign to anyone except a Verifier', () => {
    const { db, inv } = caseWithAction();
    for (const who of ['u-admin', 'u-coord', 'u-owner2']) assert.ok(run(db, 'u-admin', act(inv, who), 30).id, who);
    expectError(() => run(db, 'u-admin', act(inv, 'u-verif'), 30), 'invalid', /Verifier/);
  });
  it('the same rule applies when a case owner is named at creation or by update', () => {
    expectError(() => run(emptyDb(DEMO_USERS), 'u-coord', baseInv({ ownerId: 'u-admin' })), 'forbidden', /more authority/);
    const { db, inv } = caseWithAction();
    expectError(() => run(db, 'u-coord', { type: 'investigation.update', id: inv, patch: { ownerId: 'u-admin' } } as Command, 30), 'forbidden', /more authority/);
  });
  it('the refusal leaves no action and no history entry behind', () => {
    const { db, inv } = caseWithAction();
    const before = { a: db.actions.length, h: db.activity.length };
    assert.throws(() => run(db, 'u-owner1', act(inv, 'u-admin'), 30));
    assert.equal(db.actions.length, before.a); assert.equal(db.activity.length, before.h);
  });
});
=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
