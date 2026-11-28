import { daysUntil, todayISO } from './dates';
import { canViewInvestigation, visibleInvestigations } from './permissions';
import type { ActionItem, Db, Investigation, Profile } from './types';

export const OPEN_ACTION_STATUSES: ActionItem['status'][] = ['assigned', 'in_progress', 'returned'];

export function isActionOverdue(a: ActionItem, now: Date = new Date()): boolean {
  return OPEN_ACTION_STATUSES.includes(a.status) && a.dueDate < todayISO(now);
}

export function isInvestigationOverdue(i: Investigation, now: Date = new Date()): boolean {
  return i.status !== 'closed' && i.dueDate < todayISO(now);
}

export function visibleActions(db: Db, u: Profile): ActionItem[] {
  return db.actions.filter((a) => {
    const inv = db.investigations.find((i) => i.id === a.investigationId);
    return !!inv && (a.ownerId === u.id || canViewInvestigation(db, u, inv));
  });
}

export function latestSubmission(db: Db, actionId: string) {
  return db.submissions.filter((s) => s.actionId === actionId).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)).at(-1);
}

export interface MyWork {
  openInvestigations: Investigation[];
  myActions: ActionItem[];
  overdueActions: ActionItem[];
  awaitingVerification: ActionItem[];
  upcoming: { kind: 'case' | 'action'; id: string; title: string; ref: string; due: string; days: number; investigationId: string }[];
  attention: { action: ActionItem; reason: string }[];
}

export function myWork(db: Db, u: Profile, now: Date = new Date()): MyWork {
  const invs = visibleInvestigations(db, u);
  const openInvestigations = invs.filter((i) => i.status !== 'closed');
  const actions = visibleActions(db, u);
  const myActions = db.actions.filter((a) => a.ownerId === u.id && ['assigned', 'in_progress', 'returned', 'submitted'].includes(a.status));
  const overdueActions = actions.filter((a) => isActionOverdue(a, now) && (a.ownerId === u.id || u.role === 'admin' || u.role === 'coordinator'));
  const awaitingVerification = actions.filter((a) => a.status === 'submitted');

  const upcoming = [
    ...openInvestigations
      .filter((i) => i.ownerId === u.id || u.role === 'admin' || u.role === 'coordinator')
      .map((i) => ({ kind: 'case' as const, id: i.id, title: i.title, ref: i.ref, due: i.dueDate, days: daysUntil(i.dueDate, now), investigationId: i.id })),
    ...actions
      .filter((a) => OPEN_ACTION_STATUSES.includes(a.status) && (a.ownerId === u.id || u.role === 'admin' || u.role === 'coordinator'))
      .map((a) => ({ kind: 'action' as const, id: a.id, title: a.title, ref: a.ref, due: a.dueDate, days: daysUntil(a.dueDate, now), investigationId: a.investigationId })),
  ]
    .filter((x) => x.days >= 0 && x.days <= 14)
    .sort((x, y) => x.due.localeCompare(y.due))
    .slice(0, 6);

  const attention: MyWork['attention'] = [];
  for (const a of actions) {
    if (isActionOverdue(a, now)) attention.push({ action: a, reason: 'Overdue' });
    else if (a.status === 'returned' && a.ownerId === u.id) attention.push({ action: a, reason: 'Returned for correction' });
    else if (a.status === 'submitted' && (u.role === 'verifier' || u.role === 'admin')) attention.push({ action: a, reason: 'Waiting for your verification' });
    else if (a.status === 'assigned' && a.ownerId === u.id) attention.push({ action: a, reason: 'Not started' });
  }
  return { openInvestigations, myActions, overdueActions, awaitingVerification, upcoming, attention: attention.slice(0, 6) };
}
