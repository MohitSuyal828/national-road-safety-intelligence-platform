import { CATEGORY_LABEL, CHECKLIST_TEMPLATE, ACTION_STATUS_LABEL, INV_STATUS_LABEL, NOTE_TYPE_LABEL, PRIORITIES } from './constants';
import { formatDate, isValidISODate, todayISO } from './dates';
import {
  canAddNote,
  canCancelAction,
  canCloseWith,
  canCreateAction,
  canCreateInvestigation,
  canEditInvestigation,
  canFileReport,
  canManageAction,
  canManageSiteStatus,
  canProgressAction,
  canRecordFinding,
<<<<<<< HEAD
  canAssignTo,
=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
  canRegisterSite,
  canReopen,
  canReview,
  canReassign,
  canSubmitCompletion,
  canUploadToInvestigation,
  canViewInvestigation,
  OWNER_CANDIDATE_ROLES,
} from './permissions';
<<<<<<< HEAD
import { ROLE_LABEL } from './constants';
=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
import type {
  ActionItem,
  Activity,
  ActivityKind,
  Certainty,
  ChecklistItem,
  CloseReason,
  ConcernCategory,
  Db,
  EntityType,
  FilePurpose,
  FileRecord,
  Investigation,
  InvStatus,
  LeadSnapshot,
  NoteType,
  Origin,
  Priority,
  Profile,
} from './types';

export class WorkflowError extends Error {
  code: 'forbidden' | 'invalid' | 'state' | 'not_found';
  constructor(code: WorkflowError['code'], message: string) {
    super(message);
    this.name = 'WorkflowError';
    this.code = code;
  }
}

const forbidden = (m: string) => new WorkflowError('forbidden', m);
const invalid = (m: string) => new WorkflowError('invalid', m);
const wrongState = (m: string) => new WorkflowError('state', m);
const missing = (m: string) => new WorkflowError('not_found', m);

export interface Ctx {
  now: Date;
  newId: () => string;
  isDemo: boolean;
}

export type Command =
  | {
      type: 'investigation.create';
      title: string; description: string; question: string; whyVerify: string;
      origin: Origin; leadSnapshot?: LeadSnapshot | null; siteId?: string | null; fieldReportId?: string | null;
      state: string; district: string; locationText: string;
      ownerId: string; priority: Priority; priorityReason: string; dueDate: string;
    }
  | {
      type: 'investigation.update'; id: string;
      patch: Partial<Pick<Investigation, 'title' | 'description' | 'question' | 'whyVerify' | 'state' | 'district' | 'locationText' | 'ownerId' | 'priority' | 'priorityReason' | 'dueDate'>>;
    }
  | { type: 'investigation.setStatus'; id: string; to: 'open' | 'investigating' | 'waiting_info'; note?: string }
  | { type: 'investigation.close'; id: string; reason: CloseReason; note: string }
  | { type: 'investigation.reopen'; id: string; note: string }
  | { type: 'note.add'; investigationId: string; noteType: NoteType; text: string }
  | { type: 'finding.add'; investigationId: string; statement: string; basis: string; certainty: Certainty }
  | {
      type: 'file.add';
      file: { id: string; investigationId?: string | null; actionId?: string | null; reportId?: string | null; siteId?: string | null;
        name: string; mime: string; size: number; purpose: FilePurpose; storagePath: string; placeholder?: boolean };
    }
  | { type: 'action.create'; investigationId: string; title: string; description: string; ownerId: string; dueDate: string; priority: Priority }
  | { type: 'action.update'; id: string; patch: Partial<Pick<ActionItem, 'title' | 'description' | 'ownerId' | 'dueDate' | 'priority'>> }
  | { type: 'action.start'; id: string; note?: string }
  | { type: 'action.submit'; id: string; summary: string; completedOn: string; fileIds: string[] }
  | { type: 'action.review'; id: string; outcome: 'verified' | 'returned'; reason: string }
  | { type: 'action.cancel'; id: string; reason: string }
  | {
      type: 'site.create'; name: string; road: string; district: string; state: string;
      lat: number | null; lng: number | null;
    }
  | { type: 'site.verifyLocation'; id: string; note: string }
  | { type: 'site.recordBlackSpot'; id: string; officialReference: string; documentFileId: string }
  | {
      type: 'report.create'; siteId: string; category: ConcernCategory; concern: string; inspectionDate: string;
      inspectorId: string; inspectorName: string; checklist: ChecklistItem[]; proposedMeasures: string;
    };

export interface Result {
  db: Db;
  id?: string;
}

// ------------------------------------------------------------------------------------------- helpers

const text = (s: unknown) => (typeof s === 'string' ? s.trim() : '');

function need(label: string, value: string, min: number) {
  if (value.length < min) {
    throw invalid(min <= 1 ? `${label} is required.` : `${label} is required (at least ${min} characters).`);
  }
}

function nameOf(db: Db, id: string | null | undefined): string {
  return db.profiles.find((p) => p.id === id)?.name ?? 'Unknown user';
}

function must<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw missing(`${what} was not found.`);
  return v;
}

function log(
  db: Db, ctx: Ctx, actor: Profile,
  e: { investigationId: string | null; entityType: EntityType; entityId: string; kind: ActivityKind; message: string; meta?: Record<string, unknown> },
) {
  const a: Activity = {
    id: ctx.newId(),
    investigationId: e.investigationId,
    entityType: e.entityType,
    entityId: e.entityId,
    kind: e.kind,
    actorId: actor.id,
    actorName: actor.name,
    message: e.message,
    meta: e.meta ?? {},
    at: ctx.now.toISOString(),
  };
  db.activity.push(a);
}

const liveActions = (db: Db, invId: string) =>
  db.actions.filter((a) => a.investigationId === invId && a.status !== 'cancelled');

/**
 * Status that follows from the actions. Once a case has live actions its status is managed by the system
 * so nobody can claim "ready to close" while work is unverified.
 */
export function deriveInvestigationStatus(inv: Investigation, actions: ActionItem[]): InvStatus {
  if (inv.status === 'closed') return 'closed';
  const live = actions.filter((a) => a.investigationId === inv.id && a.status !== 'cancelled');
  if (live.length === 0) {
    return inv.status === 'actions_in_progress' || inv.status === 'awaiting_verification' || inv.status === 'ready_to_close'
      ? 'investigating'
      : inv.status;
  }
  if (live.every((a) => a.status === 'verified')) return 'ready_to_close';
  if (live.some((a) => a.status === 'submitted')) return 'awaiting_verification';
  return 'actions_in_progress';
}

function recompute(db: Db, ctx: Ctx, actor: Profile, inv: Investigation) {
  const next = deriveInvestigationStatus(inv, db.actions);
  if (next !== inv.status) {
    const from = inv.status;
    inv.status = next;
    log(db, ctx, actor, {
      investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.status',
      message: `Case status changed from "${INV_STATUS_LABEL[from]}" to "${INV_STATUS_LABEL[next]}" (automatic, based on actions).`,
      meta: { from, to: next, automatic: true },
    });
  }
  inv.updatedAt = ctx.now.toISOString();
}

<<<<<<< HEAD
function checkOwner(db: Db, ownerId: string, label: string, actor: Profile) {
=======
function checkOwner(db: Db, ownerId: string, label = 'Owner') {
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
  const p = db.profiles.find((x) => x.id === ownerId);
  if (!p) throw invalid(`${label} must be selected.`);
  if (!OWNER_CANDIDATE_ROLES.includes(p.role)) {
    throw invalid(`${p.name} is a ${p.role === 'verifier' ? 'Verifier' : 'user'} and cannot be an owner. Verifiers stay independent of the work they verify.`);
  }
<<<<<<< HEAD
  if (!canAssignTo(actor, p)) {
    throw forbidden(`You cannot assign work to ${p.name}: a ${ROLE_LABEL[p.role]} has more authority than your role (${ROLE_LABEL[actor.role]}). Ask a Coordinator or Administrator.`);
  }
=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
}

function checkDue(due: string, ctx: Ctx, label = 'Due date') {
  if (!isValidISODate(due)) throw invalid(`${label} must be a valid date.`);
  if (due < todayISO(ctx.now)) throw invalid(`${label} cannot be in the past.`);
}

function checkPriority(p: string): asserts p is Priority {
  if (!PRIORITIES.includes(p as Priority)) throw invalid('Priority must be selected.');
}

function getInv(db: Db, id: string, actor: Profile): Investigation {
  const inv = must(db.investigations.find((i) => i.id === id), 'Investigation');
  if (!canViewInvestigation(db, actor, inv)) throw forbidden('You do not have access to this investigation.');
  return inv;
}

function getAction(db: Db, id: string): { a: ActionItem; inv: Investigation } {
  const a = must(db.actions.find((x) => x.id === id), 'Action');
  const inv = must(db.investigations.find((i) => i.id === a.investigationId), 'Investigation');
  return { a, inv };
}

const latestSubmission = (db: Db, actionId: string) =>
  db.submissions.filter((s) => s.actionId === actionId).sort((x, y) => x.submittedAt.localeCompare(y.submittedAt)).at(-1);

// ------------------------------------------------------------------------------------------ the engine

export function applyCommand(prev: Db, actorIn: Profile, cmd: Command, ctx: Ctx): Result {
  const db: Db = structuredClone(prev);
  // Never trust the role passed in: take it from the stored profile.
  const actor = db.profiles.find((p) => p.id === actorIn.id);
  if (!actor) throw forbidden('You are not signed in with a known account.');
  const iso = ctx.now.toISOString();

  switch (cmd.type) {
    // -------------------------------------------------------------------------------- investigations
    case 'investigation.create': {
      if (!canCreateInvestigation(actor)) throw forbidden('Only a Coordinator or Administrator can create an investigation.');
      const title = text(cmd.title), description = text(cmd.description), question = text(cmd.question);
      const whyVerify = text(cmd.whyVerify), priorityReason = text(cmd.priorityReason);
      need('Title', title, 5);
      need('Description', description, 10);
      need('Investigation question', question, 10);
      need('Why further verification is required', whyVerify, 10);
<<<<<<< HEAD
      checkOwner(db, cmd.ownerId, 'Owner', actor);
=======
      checkOwner(db, cmd.ownerId);
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
      checkPriority(cmd.priority);
      need('Reason for the priority', priorityReason, 5);
      checkDue(cmd.dueDate, ctx);
      if (cmd.origin === 'evidence_lead' && !cmd.leadSnapshot) throw invalid('An investigation from an evidence lead must carry the lead.');
      if (cmd.siteId && !db.sites.some((s) => s.id === cmd.siteId)) throw invalid('The selected site does not exist.');

      db.counters.inv += 1;
      const id = ctx.newId();
      const inv: Investigation = {
        id,
        ref: `INV-${ctx.now.getFullYear()}-${String(db.counters.inv).padStart(4, '0')}`,
        title, description, question, whyVerify,
        origin: cmd.origin,
        leadId: cmd.leadSnapshot?.leadId ?? null,
        leadSnapshot: cmd.leadSnapshot ?? null,
        siteId: cmd.siteId ?? null,
        fieldReportId: cmd.fieldReportId ?? null,
        state: text(cmd.state), district: text(cmd.district), locationText: text(cmd.locationText),
        ownerId: cmd.ownerId, priority: cmd.priority, priorityReason, dueDate: cmd.dueDate,
        status: 'open', closeReason: null, closeNote: '', closedAt: null, closedBy: null,
        createdBy: actor.id, createdAt: iso, updatedAt: iso, isDemo: ctx.isDemo,
      };
      db.investigations.push(inv);
      if (cmd.fieldReportId) {
        const r = db.reports.find((x) => x.id === cmd.fieldReportId);
        if (r) r.investigationId = id;
      }
      const from = cmd.origin === 'evidence_lead' ? `from evidence lead ${cmd.leadSnapshot?.leadId}` : cmd.origin === 'field_report' ? 'from a field report' : 'from a manually reported concern';
      log(db, ctx, actor, {
        investigationId: id, entityType: 'investigation', entityId: id, kind: 'investigation.created',
        message: `Case ${inv.ref} created ${from}. Assigned to ${nameOf(db, inv.ownerId)}, due ${formatDate(inv.dueDate)}, priority ${inv.priority}.`,
        meta: { origin: cmd.origin, leadId: inv.leadId },
      });
      return { db, id };
    }

    case 'investigation.update': {
      const inv = getInv(db, cmd.id, actor);
      if (!canEditInvestigation(actor, inv)) throw forbidden('You cannot edit this investigation.');
      const p = cmd.patch;
      const changes: string[] = [];
      const manage = canReassign(actor, inv);
      if ((p.ownerId !== undefined && p.ownerId !== inv.ownerId) ||
          (p.dueDate !== undefined && p.dueDate !== inv.dueDate) ||
          (p.priority !== undefined && p.priority !== inv.priority)) {
        if (!manage) throw forbidden('Only a Coordinator or Administrator can change the owner, deadline or priority.');
      }
      if (p.title !== undefined && text(p.title) !== inv.title) { need('Title', text(p.title), 5); changes.push('title'); inv.title = text(p.title); }
      if (p.description !== undefined && text(p.description) !== inv.description) { need('Description', text(p.description), 10); changes.push('description'); inv.description = text(p.description); }
      if (p.question !== undefined && text(p.question) !== inv.question) { need('Investigation question', text(p.question), 10); changes.push('investigation question'); inv.question = text(p.question); }
      if (p.whyVerify !== undefined && text(p.whyVerify) !== inv.whyVerify) { need('Why verification is required', text(p.whyVerify), 10); changes.push('reason for verification'); inv.whyVerify = text(p.whyVerify); }
      if (p.state !== undefined) inv.state = text(p.state);
      if (p.district !== undefined) inv.district = text(p.district);
      if (p.locationText !== undefined) inv.locationText = text(p.locationText);
      if (p.ownerId !== undefined && p.ownerId !== inv.ownerId) {
<<<<<<< HEAD
        checkOwner(db, p.ownerId, 'Owner', actor);
=======
        checkOwner(db, p.ownerId);
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
        changes.push(`owner (${nameOf(db, inv.ownerId)} to ${nameOf(db, p.ownerId)})`);
        inv.ownerId = p.ownerId;
      }
      if (p.dueDate !== undefined && p.dueDate !== inv.dueDate) {
        checkDue(p.dueDate, ctx);
        changes.push(`deadline (${formatDate(inv.dueDate)} to ${formatDate(p.dueDate)})`);
        inv.dueDate = p.dueDate;
      }
      if (p.priority !== undefined && p.priority !== inv.priority) {
        checkPriority(p.priority);
        const reason = text(p.priorityReason);
        need('Reason for the priority change', reason, 5);
        changes.push(`priority (${inv.priority} to ${p.priority})`);
        inv.priority = p.priority;
        inv.priorityReason = reason;
      }
      if (changes.length === 0) return { db: prev };
      inv.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.updated',
        message: `Updated: ${changes.join('; ')}.`, meta: { changes },
      });
      return { db, id: inv.id };
    }

    case 'investigation.setStatus': {
      const inv = getInv(db, cmd.id, actor);
      if (!canEditInvestigation(actor, inv)) throw forbidden('You cannot change the status of this investigation.');
      if (liveActions(db, inv.id).length > 0) {
        throw wrongState('Once a case has actions, its status follows the actions automatically and cannot be set by hand.');
      }
      if (inv.status === cmd.to) return { db: prev };
      const from = inv.status;
      inv.status = cmd.to;
      inv.updatedAt = iso;
      const note = text(cmd.note);
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.status',
        message: `Case status changed from "${INV_STATUS_LABEL[from]}" to "${INV_STATUS_LABEL[cmd.to]}".${note ? ` ${note}` : ''}`,
        meta: { from, to: cmd.to },
      });
      return { db, id: inv.id };
    }

    case 'investigation.close': {
      const inv = getInv(db, cmd.id, actor);
      if (inv.status === 'closed') throw wrongState('This case is already closed.');
      if (!canCloseWith(actor, inv, cmd.reason)) {
        throw forbidden(
          cmd.reason === 'no_action_required'
            ? 'Closing without actions needs a Verifier or Administrator who is not the case owner.'
            : cmd.reason === 'withdrawn'
              ? 'Only a Coordinator or Administrator can withdraw a case.'
              : 'You are not permitted to close this case.',
        );
      }
      const note = text(cmd.note);
      need('Closing note', note, 10);
      const live = liveActions(db, inv.id);
      const findings = db.findings.filter((f) => f.investigationId === inv.id);
      if (cmd.reason === 'verified_complete') {
        if (findings.length === 0) throw wrongState('Record at least one finding before closing.');
        if (live.length === 0) throw wrongState('There are no actions to verify. Use "No action required" with a verifier, or withdraw the case.');
        const pending = live.filter((a) => a.status !== 'verified');
        if (pending.length > 0) {
          throw wrongState(`${pending.length} action${pending.length === 1 ? ' is' : 's are'} not verified yet. A case can only be closed after every action is verified by a verifier.`);
        }
      } else if (cmd.reason === 'no_action_required') {
        if (findings.length === 0) throw wrongState('Record at least one finding before closing.');
        if (live.length > 0) throw wrongState('This case has actions. Close it as "Completed and verified" once all are verified.');
      } else {
        // withdrawn: any live actions are cancelled so nothing is left dangling
        for (const a of live) {
          a.status = 'cancelled';
          a.updatedAt = iso;
          log(db, ctx, actor, {
            investigationId: inv.id, entityType: 'action', entityId: a.id, kind: 'action.cancelled',
            message: `Action ${a.ref} cancelled because the case was withdrawn.`,
          });
        }
      }
      inv.status = 'closed';
      inv.closeReason = cmd.reason;
      inv.closeNote = note;
      inv.closedAt = iso;
      inv.closedBy = actor.id;
      inv.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.closed',
        message: `Case closed: ${cmd.reason === 'verified_complete' ? 'completed and verified' : cmd.reason === 'no_action_required' ? 'no action required (verifier sign-off)' : 'withdrawn (not verified)'}. ${note}`,
        meta: { reason: cmd.reason },
      });
      return { db, id: inv.id };
    }

    case 'investigation.reopen': {
      const inv = getInv(db, cmd.id, actor);
      if (!canReopen(actor, inv)) throw forbidden('Only a Coordinator or Administrator can reopen a closed case.');
      const note = text(cmd.note);
      need('Reason for reopening', note, 10);
      inv.status = 'investigating';
      inv.closeReason = null; inv.closeNote = ''; inv.closedAt = null; inv.closedBy = null;
      inv.status = deriveInvestigationStatus(inv, db.actions);
      inv.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.reopened',
        message: `Case reopened. ${note}`,
      });
      return { db, id: inv.id };
    }

    // ---------------------------------------------------------------------------------------- notes
    case 'note.add': {
      const inv = getInv(db, cmd.investigationId, actor);
      if (!canAddNote(db, actor, inv)) throw forbidden('You cannot add notes to this case.');
      const t = text(cmd.text);
      need('Note', t, 3);
      if (!(cmd.noteType in NOTE_TYPE_LABEL)) throw invalid('Choose the type of note.');
      const id = ctx.newId();
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'note.added',
        message: t, meta: { noteType: cmd.noteType, noteId: id },
      });
      if (cmd.noteType === 'information_request' && liveActions(db, inv.id).length === 0 && (inv.status === 'open' || inv.status === 'investigating')) {
        const from = inv.status;
        inv.status = 'waiting_info';
        log(db, ctx, actor, {
          investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.status',
          message: `Case status changed from "${INV_STATUS_LABEL[from]}" to "${INV_STATUS_LABEL.waiting_info}" (information requested).`,
          meta: { from, to: 'waiting_info', automatic: true },
        });
      }
      inv.updatedAt = iso;
      return { db, id };
    }

    case 'finding.add': {
      const inv = getInv(db, cmd.investigationId, actor);
      if (!canRecordFinding(actor, inv)) throw forbidden('Only the case owner, a Coordinator or an Administrator can record findings.');
      const statement = text(cmd.statement), basis = text(cmd.basis);
      need('Finding', statement, 10);
      need('What the finding is based on', basis, 10);
      if (!['confirmed', 'probable', 'unconfirmed'].includes(cmd.certainty)) throw invalid('Say how certain the finding is.');
      const id = ctx.newId();
      db.findings.push({ id, investigationId: inv.id, statement, basis, certainty: cmd.certainty, createdBy: actor.id, createdAt: iso });
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'finding', entityId: id, kind: 'finding.added',
        message: `Finding recorded (${cmd.certainty}): ${statement}`,
      });
      if (inv.status === 'open') {
        inv.status = 'investigating';
        log(db, ctx, actor, {
          investigationId: inv.id, entityType: 'investigation', entityId: inv.id, kind: 'investigation.status',
          message: `Case status changed from "${INV_STATUS_LABEL.open}" to "${INV_STATUS_LABEL.investigating}".`,
          meta: { from: 'open', to: 'investigating', automatic: true },
        });
      }
      inv.updatedAt = iso;
      return { db, id };
    }

    // ----------------------------------------------------------------------------------------- files
    case 'file.add': {
      const f = cmd.file;
      need('File name', text(f.name), 1);
      let investigationId = f.investigationId ?? null;
      if (f.actionId) {
        const { a, inv } = getAction(db, f.actionId);
        investigationId = inv.id;
        if (inv.status === 'closed') throw wrongState('This case is closed.');
        const ok = a.ownerId === actor.id || canEditInvestigation(actor, inv);
        if (!ok) throw forbidden('Only the action owner or the case team can attach files to this action.');
        if (f.purpose === 'completion_evidence' && a.ownerId !== actor.id) throw forbidden('Only the action owner can attach completion evidence.');
      } else if (investigationId) {
        const inv = getInv(db, investigationId, actor);
        if (!canUploadToInvestigation(db, actor, inv)) throw forbidden('You cannot attach files to this case.');
      } else if (f.siteId || f.reportId) {
        if (!canFileReport(actor)) throw forbidden('Only field staff and coordinators can attach site files.');
      } else {
        throw invalid('A file must belong to a case, an action, a site or a report.');
      }
      const rec: FileRecord = {
        id: f.id, investigationId, actionId: f.actionId ?? null, submissionId: null,
        reportId: f.reportId ?? null, siteId: f.siteId ?? null,
        name: text(f.name), mime: f.mime || 'application/octet-stream', size: f.size, purpose: f.purpose,
        storagePath: f.storagePath, uploadedBy: actor.id, uploadedAt: iso, placeholder: !!f.placeholder,
      };
      db.files.push(rec);
      log(db, ctx, actor, {
        investigationId, entityType: 'file', entityId: rec.id, kind: 'file.added',
        message: `File added: ${rec.name}${rec.placeholder ? ' (demonstration placeholder)' : ''}.`,
        meta: { purpose: rec.purpose, actionId: rec.actionId, reportId: rec.reportId, siteId: rec.siteId },
      });
      return { db, id: rec.id };
    }

    // --------------------------------------------------------------------------------------- actions
    case 'action.create': {
      const inv = getInv(db, cmd.investigationId, actor);
      if (!canCreateAction(actor, inv)) throw forbidden('Only the case owner, a Coordinator or an Administrator can create actions.');
      const title = text(cmd.title), description = text(cmd.description);
      need('Action title', title, 5);
      need('What needs to be done', description, 10);
<<<<<<< HEAD
      checkOwner(db, cmd.ownerId, 'Action owner', actor);
=======
      checkOwner(db, cmd.ownerId, 'Action owner');
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
      checkPriority(cmd.priority);
      checkDue(cmd.dueDate, ctx);
      db.counters.act += 1;
      const id = ctx.newId();
      const a: ActionItem = {
        id, ref: `ACT-${String(db.counters.act).padStart(4, '0')}`, investigationId: inv.id,
        title, description, ownerId: cmd.ownerId, dueDate: cmd.dueDate, priority: cmd.priority,
        status: 'assigned', createdBy: actor.id, createdAt: iso, updatedAt: iso,
      };
      db.actions.push(a);
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'action', entityId: id, kind: 'action.created',
        message: `Action ${a.ref} created: "${title}". Assigned to ${nameOf(db, a.ownerId)}, due ${formatDate(a.dueDate)}.`,
      });
      recompute(db, ctx, actor, inv);
      return { db, id };
    }

    case 'action.update': {
      const { a, inv } = getAction(db, cmd.id);
      getInv(db, inv.id, actor);
      if (!canManageAction(actor, inv, a)) throw forbidden('You cannot edit this action (it may be submitted, verified or cancelled).');
      const p = cmd.patch;
      const changes: string[] = [];
      if (p.title !== undefined && text(p.title) !== a.title) { need('Action title', text(p.title), 5); a.title = text(p.title); changes.push('title'); }
      if (p.description !== undefined && text(p.description) !== a.description) { need('What needs to be done', text(p.description), 10); a.description = text(p.description); changes.push('description'); }
      if (p.ownerId !== undefined && p.ownerId !== a.ownerId) {
<<<<<<< HEAD
        checkOwner(db, p.ownerId, 'Action owner', actor);
=======
        checkOwner(db, p.ownerId, 'Action owner');
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
        changes.push(`owner (${nameOf(db, a.ownerId)} to ${nameOf(db, p.ownerId)})`);
        a.ownerId = p.ownerId;
      }
      if (p.dueDate !== undefined && p.dueDate !== a.dueDate) {
        checkDue(p.dueDate, ctx);
        changes.push(`deadline (${formatDate(a.dueDate)} to ${formatDate(p.dueDate)})`);
        a.dueDate = p.dueDate;
      }
      if (p.priority !== undefined && p.priority !== a.priority) { checkPriority(p.priority); changes.push(`priority (${a.priority} to ${p.priority})`); a.priority = p.priority; }
      if (changes.length === 0) return { db: prev };
      a.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'action', entityId: a.id, kind: 'action.updated',
        message: `Action ${a.ref} updated: ${changes.join('; ')}.`,
      });
      recompute(db, ctx, actor, inv);
      return { db, id: a.id };
    }

    case 'action.start': {
      const { a, inv } = getAction(db, cmd.id);
      getInv(db, inv.id, actor);
      if (inv.status === 'closed') throw wrongState('This case is closed.');
      if (!canProgressAction(actor, a)) throw forbidden('Only the action owner can start or resume this action.');
      const from = a.status;
      a.status = 'in_progress';
      a.updatedAt = iso;
      const note = text(cmd.note);
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'action', entityId: a.id, kind: 'action.status',
        message: `Action ${a.ref}: "${ACTION_STATUS_LABEL[from]}" to "${ACTION_STATUS_LABEL.in_progress}".${note ? ` ${note}` : ''}`,
        meta: { from, to: 'in_progress' },
      });
      recompute(db, ctx, actor, inv);
      return { db, id: a.id };
    }

    case 'action.submit': {
      const { a, inv } = getAction(db, cmd.id);
      getInv(db, inv.id, actor);
      if (inv.status === 'closed') throw wrongState('This case is closed.');
      if (a.ownerId !== actor.id) throw forbidden('Only the person the action is assigned to can submit completion evidence.');
      if (!canSubmitCompletion(actor, a)) throw wrongState('Start the action before submitting it. Actions that are already submitted or finished cannot be submitted again.');
      const summary = text(cmd.summary);
      need('Summary of what was done', summary, 20);
      if (!isValidISODate(cmd.completedOn)) throw invalid('Completion date must be a valid date.');
      if (cmd.completedOn > todayISO(ctx.now)) throw invalid('Completion date cannot be in the future.');
      if (!cmd.fileIds || cmd.fileIds.length === 0) throw invalid('Attach at least one file as completion evidence.');
      const files = cmd.fileIds.map((fid) => db.files.find((f) => f.id === fid));
      for (const f of files) {
        if (!f || f.actionId !== a.id || f.purpose !== 'completion_evidence' || f.submissionId) {
          throw invalid('Each evidence file must be uploaded to this action as completion evidence and not used before.');
        }
      }
      const sid = ctx.newId();
      db.submissions.push({ id: sid, actionId: a.id, summary, completedOn: cmd.completedOn, submittedBy: actor.id, submittedAt: iso, decision: null });
      for (const f of files) if (f) f.submissionId = sid;
      a.status = 'submitted';
      a.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'action', entityId: a.id, kind: 'action.submitted',
        message: `Action ${a.ref} submitted for verification with ${files.length} file${files.length === 1 ? '' : 's'}. ${summary}`,
        meta: { submissionId: sid },
      });
      recompute(db, ctx, actor, inv);
      return { db, id: sid };
    }

    case 'action.review': {
      const { a, inv } = getAction(db, cmd.id);
      getInv(db, inv.id, actor);
      const latest = latestSubmission(db, a.id);
      if (a.status !== 'submitted' || !latest || latest.decision) throw wrongState('There is no submitted work on this action waiting for review.');
      if (actor.role !== 'verifier' && actor.role !== 'admin') throw forbidden('Only a Verifier or Administrator can verify or return submitted work.');
      if (latest.submittedBy === actor.id) throw forbidden('You cannot verify work that you submitted yourself.');
      if (!canReview(actor, a, latest)) throw forbidden('You cannot review this submission.');
      if (cmd.outcome !== 'verified' && cmd.outcome !== 'returned') throw invalid('Choose whether to verify or return the work.');
      const reason = text(cmd.reason);
      if (cmd.outcome === 'returned') need('Reason for returning the work', reason, 10);
      latest.decision = { outcome: cmd.outcome, reason, byId: actor.id, at: iso };
      a.status = cmd.outcome === 'verified' ? 'verified' : 'returned';
      a.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'action', entityId: a.id,
        kind: cmd.outcome === 'verified' ? 'action.verified' : 'action.returned',
        message: cmd.outcome === 'verified'
          ? `Action ${a.ref} verified by ${actor.name}.${reason ? ` ${reason}` : ''}`
          : `Action ${a.ref} returned for correction by ${actor.name}. Reason: ${reason}`,
        meta: { submissionId: latest.id, outcome: cmd.outcome },
      });
      recompute(db, ctx, actor, inv);
      return { db, id: a.id };
    }

    case 'action.cancel': {
      const { a, inv } = getAction(db, cmd.id);
      getInv(db, inv.id, actor);
      if (!canCancelAction(actor, a)) throw forbidden('Only a Coordinator or Administrator can cancel an action, and verified actions cannot be cancelled.');
      const reason = text(cmd.reason);
      need('Reason for cancelling', reason, 5);
      a.status = 'cancelled';
      a.updatedAt = iso;
      log(db, ctx, actor, {
        investigationId: inv.id, entityType: 'action', entityId: a.id, kind: 'action.cancelled',
        message: `Action ${a.ref} cancelled. Reason: ${reason}`,
      });
      recompute(db, ctx, actor, inv);
      return { db, id: a.id };
    }

    // ------------------------------------------------------------------------------- sites & reports
    case 'site.create': {
      if (!canRegisterSite(actor)) throw forbidden('You are not permitted to register sites.');
      const name = text(cmd.name), state = text(cmd.state);
      need('Site name', name, 3);
      need('State or UT', state, 1);
      const hasLat = cmd.lat !== null && cmd.lat !== undefined;
      const hasLng = cmd.lng !== null && cmd.lng !== undefined;
      if (hasLat !== hasLng) throw invalid('Enter both latitude and longitude, or leave both empty.');
      if (hasLat && hasLng) {
        const lat = Number(cmd.lat), lng = Number(cmd.lng);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) throw invalid('Latitude must be between -90 and 90.');
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) throw invalid('Longitude must be between -180 and 180.');
        if (lat < 6 || lat > 38 || lng < 68 || lng > 98) throw invalid('These coordinates are outside India. Check that latitude and longitude are not swapped.');
      }
      const id = ctx.newId();
      db.sites.push({
        id, name, road: text(cmd.road), district: text(cmd.district), state,
        lat: hasLat ? Number(cmd.lat) : null, lng: hasLng ? Number(cmd.lng) : null,
        locationStatus: 'unverified', locationNote: '', blackSpot: null,
        createdBy: actor.id, createdAt: iso, isDemo: ctx.isDemo,
      });
      log(db, ctx, actor, {
        investigationId: null, entityType: 'site', entityId: id, kind: 'site.created',
        message: `Site registered: ${name}${hasLat ? ' (coordinates entered, unverified)' : ' (no coordinates)'}.`,
      });
      return { db, id };
    }

    case 'site.verifyLocation': {
      if (!canManageSiteStatus(actor)) throw forbidden('Only a Coordinator or Administrator can mark a location as verified.');
      const s = must(db.sites.find((x) => x.id === cmd.id), 'Site');
      if (s.lat === null || s.lng === null) throw wrongState('A site without coordinates cannot be marked as verified.');
      const note = text(cmd.note);
      need('How the location was verified', note, 10);
      s.locationStatus = 'verified';
      s.locationNote = note;
      log(db, ctx, actor, {
        investigationId: null, entityType: 'site', entityId: s.id, kind: 'site.location_verified',
        message: `Location of "${s.name}" marked as verified. Method: ${note}`,
      });
      return { db, id: s.id };
    }

    case 'site.recordBlackSpot': {
      if (!canManageSiteStatus(actor)) throw forbidden('Only a Coordinator or Administrator can record an official black-spot designation.');
      const s = must(db.sites.find((x) => x.id === cmd.id), 'Site');
      const ref = text(cmd.officialReference);
      need('Official reference', ref, 5);
      const doc = db.files.find((f) => f.id === cmd.documentFileId);
      if (!doc || doc.siteId !== s.id || doc.purpose !== 'official_document') {
        throw invalid('Upload the official supporting document to this site first. A designation cannot be recorded without it.');
      }
      s.blackSpot = { officialReference: ref, documentFileId: doc.id, designatedBy: actor.id, designatedAt: iso };
      log(db, ctx, actor, {
        investigationId: null, entityType: 'site', entityId: s.id, kind: 'site.black_spot_recorded',
        message: `Official black-spot designation recorded for "${s.name}". Reference: ${ref}. Supporting document: ${doc.name}.`,
      });
      return { db, id: s.id };
    }

    case 'report.create': {
      if (!canFileReport(actor)) throw forbidden('You are not permitted to file field reports.');
      const site = must(db.sites.find((x) => x.id === cmd.siteId), 'Site');
      if (!(cmd.category in CATEGORY_LABEL)) throw invalid('Choose a concern category.');
      const concern = text(cmd.concern);
      need('Description of the concern', concern, 10);
      if (!isValidISODate(cmd.inspectionDate)) throw invalid('Inspection date must be a valid date.');
      if (cmd.inspectionDate > todayISO(ctx.now)) throw invalid('Inspection date cannot be in the future.');
      need('Inspector', text(cmd.inspectorName), 2);
      const keys = new Set(cmd.checklist.map((c) => c.key));
      for (const t of CHECKLIST_TEMPLATE) if (!keys.has(t.key)) throw invalid('The observation checklist is incomplete.');
      if (cmd.checklist.some((c) => !['yes', 'no', 'not_checked', 'not_applicable'].includes(c.answer))) throw invalid('Answer every checklist item (use "Not checked" if you did not look).');
      const id = ctx.newId();
      db.reports.push({
        id, siteId: site.id, category: cmd.category, concern,
        inspectionDate: cmd.inspectionDate, inspectorId: cmd.inspectorId, inspectorName: text(cmd.inspectorName),
        checklist: cmd.checklist.map((c) => ({ key: c.key, label: c.label, answer: c.answer, comment: text(c.comment) })),
        proposedMeasures: text(cmd.proposedMeasures), investigationId: null,
        createdBy: actor.id, createdAt: iso, isDemo: ctx.isDemo,
      });
      log(db, ctx, actor, {
        investigationId: null, entityType: 'report', entityId: id, kind: 'report.created',
        message: `Field report filed for "${site.name}": ${CATEGORY_LABEL[cmd.category]}. Field observation, not a certified Road Safety Audit.`,
      });
      return { db, id };
    }
  }
}
