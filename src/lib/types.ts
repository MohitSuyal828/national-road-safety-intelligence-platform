// Domain types shared by the demo store, the Supabase repository and the UI.

export type Role = 'admin' | 'coordinator' | 'inspector' | 'action_owner' | 'verifier';

export interface Profile {
  id: string;
  name: string;
  email: string;
  role: Role;
  organisation: string;
}

export type Priority = 'low' | 'medium' | 'high' | 'critical';

export type InvStatus =
  | 'open'
  | 'investigating'
  | 'waiting_info'
  | 'actions_in_progress'
  | 'awaiting_verification'
  | 'ready_to_close'
  | 'closed';

export type CloseReason = 'verified_complete' | 'no_action_required' | 'withdrawn';

export type ActionStatus = 'assigned' | 'in_progress' | 'submitted' | 'returned' | 'verified' | 'cancelled';

export type Origin = 'evidence_lead' | 'manual' | 'field_report';

/** A frozen copy of the evidence lead taken when the case is created, so the case stays self-contained. */
export interface LeadSnapshot {
  leadId: string;
  title: string;
  geography: string;
  period: string;
  evidence: string; // OBSERVED
  calculation: string; // OBSERVED
  interpretation: string; // INTERPRETATION
  cannotEstablish: string;
  verificationQuestion: string;
  recommendation: string; // RECOMMENDATION
  confidence: string;
  sources: { file: string; reportTable: string }[];
  dataset: string;
}

export interface Investigation {
  id: string;
  ref: string;
  title: string;
  description: string;
  question: string;
  whyVerify: string;
  origin: Origin;
  leadId: string | null;
  leadSnapshot: LeadSnapshot | null;
  siteId: string | null;
  fieldReportId: string | null;
  state: string;
  district: string;
  locationText: string;
  ownerId: string;
  priority: Priority;
  priorityReason: string;
  dueDate: string; // YYYY-MM-DD
  status: InvStatus;
  closeReason: CloseReason | null;
  closeNote: string;
  closedAt: string | null;
  closedBy: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  isDemo: boolean;
}

export type Certainty = 'confirmed' | 'probable' | 'unconfirmed';

export interface Finding {
  id: string;
  investigationId: string;
  statement: string;
  basis: string;
  certainty: Certainty;
  createdBy: string;
  createdAt: string;
}

export interface ActionItem {
  id: string;
  ref: string;
  investigationId: string;
  title: string;
  description: string;
  ownerId: string;
  dueDate: string;
  priority: Priority;
  status: ActionStatus;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface Submission {
  id: string;
  actionId: string;
  summary: string;
  completedOn: string;
  submittedBy: string;
  submittedAt: string;
  decision: null | {
    outcome: 'verified' | 'returned';
    reason: string;
    byId: string;
    at: string;
  };
}

export type FilePurpose = 'evidence' | 'photo' | 'completion_evidence' | 'official_document';

export interface FileRecord {
  id: string;
  investigationId: string | null;
  actionId: string | null;
  submissionId: string | null;
  reportId: string | null;
  siteId: string | null;
  name: string;
  mime: string;
  size: number;
  purpose: FilePurpose;
  storagePath: string;
  uploadedBy: string;
  uploadedAt: string;
  placeholder: boolean; // demonstration placeholder with no real content
}

export type ConcernCategory =
  | 'pedestrian_safety'
  | 'road_markings'
  | 'lighting'
  | 'visibility'
  | 'signage'
  | 'junction_design'
  | 'footpath_accessibility'
  | 'other';

export interface Site {
  id: string;
  name: string;
  road: string;
  district: string;
  state: string;
  lat: number | null;
  lng: number | null;
  locationStatus: 'unverified' | 'verified';
  locationNote: string;
  blackSpot: null | {
    officialReference: string;
    documentFileId: string;
    designatedBy: string;
    designatedAt: string;
  };
  createdBy: string;
  createdAt: string;
  isDemo: boolean;
}

export type ChecklistAnswer = 'yes' | 'no' | 'not_checked' | 'not_applicable';

export interface ChecklistItem {
  key: string;
  label: string;
  answer: ChecklistAnswer;
  comment: string;
}

export interface FieldReport {
  id: string;
  siteId: string;
  category: ConcernCategory;
  concern: string;
  inspectionDate: string;
  inspectorId: string;
  inspectorName: string;
  checklist: ChecklistItem[];
  proposedMeasures: string;
  investigationId: string | null;
  createdBy: string;
  createdAt: string;
  isDemo: boolean;
}

export type EntityType = 'investigation' | 'action' | 'finding' | 'file' | 'site' | 'report';

export type ActivityKind =
  | 'investigation.created'
  | 'investigation.updated'
  | 'investigation.status'
  | 'investigation.closed'
  | 'investigation.reopened'
  | 'note.added'
  | 'finding.added'
  | 'file.added'
  | 'action.created'
  | 'action.updated'
  | 'action.status'
  | 'action.submitted'
  | 'action.verified'
  | 'action.returned'
  | 'action.cancelled'
  | 'site.created'
  | 'site.location_verified'
  | 'site.black_spot_recorded'
  | 'report.created';

export type NoteType = 'comment' | 'investigation_note' | 'information_request';

export interface Activity {
  id: string;
  investigationId: string | null;
  entityType: EntityType;
  entityId: string;
  kind: ActivityKind;
  actorId: string;
  actorName: string;
  message: string;
  meta: Record<string, unknown>;
  at: string;
}

/** The complete working data set. In demo mode it lives in localStorage; with Supabase it is loaded under RLS. */
export interface Db {
  version: 1;
  profiles: Profile[];
  investigations: Investigation[];
  findings: Finding[];
  actions: ActionItem[];
  submissions: Submission[];
  files: FileRecord[];
  sites: Site[];
  reports: FieldReport[];
  activity: Activity[];
  counters: { inv: number; act: number };
}

export function emptyDb(profiles: Profile[] = []): Db {
  return {
    version: 1,
    profiles,
    investigations: [],
    findings: [],
    actions: [],
    submissions: [],
    files: [],
    sites: [],
    reports: [],
    activity: [],
    counters: { inv: 0, act: 0 },
  };
}
