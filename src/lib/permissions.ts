import type { ActionItem, Db, Investigation, Profile, Role, Submission } from './types';

// Single source of truth for who may do what in the client.
// The same rules are enforced again in the database (supabase/migrations/0002_security.sql).
// The client checks decide what to SHOW. The database decides what is ALLOWED.

export const MANAGER_ROLES: Role[] = ['admin', 'coordinator'];
export const FIELD_ROLES: Role[] = ['admin', 'coordinator', 'inspector'];
export const OWNER_CANDIDATE_ROLES: Role[] = ['admin', 'coordinator', 'inspector', 'action_owner'];

export const isManager = (u: Profile) => MANAGER_ROLES.includes(u.role);

<<<<<<< HEAD
/**
 * Authority ranking used for ASSIGNMENT only. Work may be handed down or across, never up:
 * a person cannot make someone with more authority than themselves the owner of a case or an action.
 * (Verifiers are never owners at all; see OWNER_CANDIDATE_ROLES. Mirrored by check_owner() in migration 0004.)
 */
export const ROLE_RANK: Record<Role, number> = { admin: 3, coordinator: 2, inspector: 1, action_owner: 1, verifier: 0 };

export function canAssignTo(actor: Profile, assignee: Profile): boolean {
  return OWNER_CANDIDATE_ROLES.includes(assignee.role) && ROLE_RANK[assignee.role] <= ROLE_RANK[actor.role];
}

/** People this user may pick in an owner dropdown. `keep` is a current owner who stays listed so existing records still display. */
export function assignableProfiles(actor: Profile, profiles: Profile[], keep?: string): Profile[] {
  return profiles.filter((p) => p.id === keep || canAssignTo(actor, p));
}

=======
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
export function canCreateInvestigation(u: Profile): boolean {
  return isManager(u);
}

export function canViewInvestigation(db: Db, u: Profile, inv: Investigation): boolean {
  if (u.role === 'admin' || u.role === 'coordinator' || u.role === 'verifier') return true;
  if (inv.ownerId === u.id || inv.createdBy === u.id) return true;
  return db.actions.some((a) => a.investigationId === inv.id && a.ownerId === u.id);
}

export function visibleInvestigations(db: Db, u: Profile): Investigation[] {
  return db.investigations.filter((i) => canViewInvestigation(db, u, i));
}

export function canEditInvestigation(u: Profile, inv: Investigation): boolean {
  if (inv.status === 'closed') return false;
  return isManager(u) || inv.ownerId === u.id;
}

/** Reassigning the owner, changing the deadline or the priority is a management decision. */
export function canReassign(u: Profile, inv: Investigation): boolean {
  return inv.status !== 'closed' && isManager(u);
}

export function canRecordFinding(u: Profile, inv: Investigation): boolean {
  return canEditInvestigation(u, inv);
}

export function canCreateAction(u: Profile, inv: Investigation): boolean {
  return canEditInvestigation(u, inv);
}

export function canManageAction(u: Profile, inv: Investigation, a: ActionItem): boolean {
  if (a.status === 'verified' || a.status === 'cancelled' || a.status === 'submitted') return false;
  return canEditInvestigation(u, inv);
}

export function canProgressAction(u: Profile, a: ActionItem): boolean {
  if (a.status !== 'assigned' && a.status !== 'returned') return false;
  return a.ownerId === u.id || isManager(u);
}

/** Only the named owner submits completion evidence. Nobody can submit on someone else's behalf. */
export function canSubmitCompletion(u: Profile, a: ActionItem): boolean {
  return a.ownerId === u.id && (a.status === 'in_progress' || a.status === 'returned');
}

/** Verification: verifier or admin, never the person who submitted the work. */
export function canReview(u: Profile, a: ActionItem, latest: Submission | undefined): boolean {
  if (a.status !== 'submitted' || !latest || latest.decision) return false;
  if (u.role !== 'verifier' && u.role !== 'admin') return false;
  return latest.submittedBy !== u.id;
}

export function canCancelAction(u: Profile, a: ActionItem): boolean {
  return isManager(u) && a.status !== 'verified' && a.status !== 'cancelled';
}

export function canAddNote(db: Db, u: Profile, inv: Investigation): boolean {
  return inv.status !== 'closed' && canViewInvestigation(db, u, inv);
}

export function canUploadToInvestigation(db: Db, u: Profile, inv: Investigation): boolean {
  return inv.status !== 'closed' && canViewInvestigation(db, u, inv) && u.role !== 'verifier';
}

export function canRegisterSite(u: Profile): boolean {
  return FIELD_ROLES.includes(u.role);
}

export function canFileReport(u: Profile): boolean {
  return FIELD_ROLES.includes(u.role);
}

export function canManageSiteStatus(u: Profile): boolean {
  return isManager(u);
}

export function canCloseWith(u: Profile, inv: Investigation, reason: 'verified_complete' | 'no_action_required' | 'withdrawn'): boolean {
  if (inv.status === 'closed') return false;
  if (reason === 'verified_complete') return isManager(u) || u.role === 'verifier';
  if (reason === 'no_action_required') return (u.role === 'verifier' || u.role === 'admin') && u.id !== inv.ownerId;
  return isManager(u);
}

export function canReopen(u: Profile, inv: Investigation): boolean {
  return inv.status === 'closed' && isManager(u);
}

/** Mirrors can_view_site() in the database. */
export function canViewSite(db: Db, u: Profile, siteId: string): boolean {
  if (['admin', 'coordinator', 'inspector', 'verifier'].includes(u.role)) return true;
  return db.investigations.some((i) => i.siteId === siteId && canViewInvestigation(db, u, i));
}
