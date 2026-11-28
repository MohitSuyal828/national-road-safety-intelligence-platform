import { addDaysISO, todayISO } from './dates';
import { DEMO_USERS } from './demoUsers';
import { getLead, leadToSnapshot } from './leads';
import { applyCommand, type Command, type Ctx } from './workflow';
import { emptyDb, type Db } from './types';

/**
 * Builds the DEMONSTRATION data by replaying real commands through the same workflow engine the app uses,
 * so the sample history is produced by the real rules rather than hand-written.
 * Everything here is synthetic and is labelled DEMONSTRATION ONLY in the UI.
 */
export function buildDemoDb(now: Date = new Date(), newId: () => string = defaultId()): Db {
  let db = emptyDb(DEMO_USERS);
  let t = now.getTime() - 6 * 86_400_000;
  // A command may be a function of the simulated date, so dates such as "completed on" never run ahead of the clock.
  const step = (actorId: string, cmdOrFn: Command | ((simDate: string) => Command), advanceHours = 5) => {
    t += advanceHours * 3_600_000;
    const ctx: Ctx = { now: new Date(t), newId, isDemo: true };
    const actor = DEMO_USERS.find((u) => u.id === actorId)!;
    const cmd = typeof cmdOrFn === 'function' ? cmdOrFn(todayISO(new Date(t))) : cmdOrFn;
    const r = applyCommand(db, actor, cmd, ctx);
    db = r.db;
    return r.id!;
  };
  const today = todayISO(now);

  // Site (no coordinates: stays unverified)
  const site = step('u-insp', { type: 'site.create', name: 'DEMONSTRATION SITE: school gate on a sample road', road: 'Sample Road (not a real road)', district: 'Sample district', state: 'Nagaland', lat: null, lng: null });
  step('u-insp', (d) => ({
    type: 'report.create', siteId: site, category: 'footpath_accessibility',
    concern: 'Demonstration entry. Footpath ends before the school gate and pedestrians step onto the carriageway.',
    inspectionDate: d, inspectorId: 'u-insp', inspectorName: 'Imran Qureshi (demo)',
    checklist: [
      ['markings', 'no'], ['signage', 'yes'], ['lighting', 'not_checked'], ['sightlines', 'yes'], ['crossing', 'no'],
      ['footpath', 'no'], ['junction', 'not_applicable'], ['speed', 'no'], ['drainage', 'yes'],
    ].map(([key, answer]) => ({ key, label: key, answer: answer as 'yes', comment: '' })),
    proposedMeasures: 'Demonstration: extend footpath to the gate; add a marked crossing.',
  }));

  // Case A: from the Nagaland lead, with one submitted action waiting for the verifier
  const leadA = getLead('EL-F09')!;
  const invA = step('u-coord', {
    type: 'investigation.create', title: 'Verify reporting coverage behind the Nagaland accident count fall (demonstration case)',
    description: 'Reported accidents fell from 746 in 2021 to 129 in 2024 while reported deaths went from 55 to 62. Demonstration case created from an evidence lead.',
    question: leadA.verificationQuestion,
    whyVerify: 'A fall of this size without a matching fall in deaths may reflect a change in recording. The data cannot tell us which.',
    origin: 'evidence_lead', leadSnapshot: leadToSnapshot(leadA), state: 'Nagaland', district: '', locationText: 'State level',
    ownerId: 'u-owner1', priority: 'high', priorityReason: 'The lead affects how state accident counts can be used in the programme.', dueDate: addDaysISO(today, 12),
  });
  step('u-owner1', { type: 'note.add', investigationId: invA, noteType: 'investigation_note', text: 'Demonstration note: contacted the state records unit to ask for the recording procedure used since 2021.' });
  step('u-owner1', { type: 'finding.add', investigationId: invA, statement: 'Demonstration finding: the recording procedure document for 2021 was not available in the state office.', basis: 'Phone call with the records unit (demonstration entry).', certainty: 'confirmed' });
  const act1 = step('u-coord', { type: 'action.create', investigationId: invA, title: 'Obtain the written recording procedure for 2021 and 2024', description: 'Request the procedure documents and any circulars that changed how accidents are registered.', ownerId: 'u-owner1', dueDate: addDaysISO(today, 7), priority: 'high' });
  step('u-owner1', { type: 'action.start', id: act1 });
  t += 3_600_000;
  const evidenceFile = step('u-owner1', {
    type: 'file.add',
    file: { id: newId(), actionId: act1, name: 'demo-recording-procedure-request.pdf', mime: 'application/pdf', size: 0, purpose: 'completion_evidence', storagePath: 'sample/placeholder', placeholder: true },
  });
  step('u-owner1', (d) => ({ type: 'action.submit', id: act1, summary: 'Demonstration: letter sent and reply received with the procedure documents attached.', completedOn: d, fileIds: [evidenceFile] }));
  const act2 = step('u-coord', { type: 'action.create', investigationId: invA, title: 'Compare 2021 and 2024 registration formats', description: 'Compare the forms used to register accidents in the two years and note any differences in what counts as an accident.', ownerId: 'u-owner2', dueDate: addDaysISO(today, -1), priority: 'medium' });
  step('u-owner2', { type: 'action.start', id: act2 });

  // Case B: from the Goa lead, just opened
  const leadB = getLead('EL-DIV-GOA');
  if (leadB) {
    step('u-coord', {
      type: 'investigation.create', title: 'Review why Goa accidents fell while deaths rose (demonstration case)',
      description: 'Demonstration case created from an evidence lead.', question: leadB.verificationQuestion,
      whyVerify: 'Opposite movement in the two series needs a recording or classification check before any use.',
      origin: 'evidence_lead', leadSnapshot: leadToSnapshot(leadB), state: 'Goa', district: '', locationText: 'State level',
      ownerId: 'u-owner2', priority: 'medium', priorityReason: 'Smaller state, lower urgency than the Nagaland case.', dueDate: addDaysISO(today, 20),
    });
  }

  // Case C: a manual concern from the field report, with an action returned for correction
  const invC = step('u-coord', {
    type: 'investigation.create', title: 'Footpath ends before school gate (demonstration case)',
    description: 'Demonstration case raised from a demonstration field report. Not a real location.',
    question: 'Can the footpath be extended to the gate within the existing road width?',
    whyVerify: 'The inspector recorded that pedestrians step onto the carriageway. A measured check is needed before a design is chosen.',
    origin: 'field_report', siteId: site, state: 'Nagaland', district: 'Sample district', locationText: 'Demonstration site',
    ownerId: 'u-insp', priority: 'medium', priorityReason: 'Children use this route daily (demonstration text).', dueDate: addDaysISO(today, 9),
  });
  const act3 = step('u-coord', { type: 'action.create', investigationId: invC, title: 'Measure the available width at the gate', description: 'Measure the carriageway and verge width at the gate and record it with photographs.', ownerId: 'u-owner2', dueDate: addDaysISO(today, 4), priority: 'medium' });
  step('u-owner2', { type: 'action.start', id: act3 });
  const f2 = step('u-owner2', { type: 'file.add', file: { id: newId(), actionId: act3, name: 'demo-width-measurements.pdf', mime: 'application/pdf', size: 0, purpose: 'completion_evidence', storagePath: 'sample/placeholder', placeholder: true } });
  step('u-owner2', (d) => ({ type: 'action.submit', id: act3, summary: 'Demonstration: measured width at three points and attached the sheet.', completedOn: d, fileIds: [f2] }));
  step('u-verif', { type: 'action.review', id: act3, outcome: 'returned', reason: 'The measurement sheet has no photographs. Add photographs showing the tape position at each point.' });

  // Leave the clock so that the final demo timestamps are in the past
  return db;
}

function defaultId(): () => string {
  return () => (globalThis.crypto && 'randomUUID' in globalThis.crypto ? globalThis.crypto.randomUUID() : `id-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`);
}
