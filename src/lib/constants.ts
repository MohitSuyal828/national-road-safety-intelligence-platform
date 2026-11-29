import type {
  ActionStatus,
  ChecklistItem,
  CloseReason,
  ConcernCategory,
  InvStatus,
  NoteType,
  Priority,
  Role,
} from './types';

export const APP_NAME = 'Road Safety Action Desk';
export const APP_TAGLINE = 'From road-safety evidence to accountable action.';
export const PROJECT_TITLE = 'National Road Safety Intelligence & Action Platform';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  coordinator: 'Coordinator',
  inspector: 'Field Inspector',
  action_owner: 'Action Owner',
  verifier: 'Verifier',
};

export const ROLE_BLURB: Record<Role, string> = {
  admin: 'Full access, including verification and role management.',
  coordinator: 'Creates and manages investigations, assigns owners and actions.',
  inspector: 'Registers sites and files field reports.',
  action_owner: 'Carries out assigned actions and submits completion evidence.',
  verifier: 'Independently verifies or returns submitted work.',
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const PRIORITIES: Priority[] = ['low', 'medium', 'high', 'critical'];

export const INV_STATUS_LABEL: Record<InvStatus, string> = {
  open: 'Open',
  investigating: 'Investigating',
  waiting_info: 'Waiting for information',
  actions_in_progress: 'Actions in progress',
  awaiting_verification: 'Awaiting verification',
  ready_to_close: 'Ready to close',
  closed: 'Closed',
};

export const INV_STATUS_HELP: Record<InvStatus, string> = {
  open: 'Created and assigned. Investigation not started yet.',
  investigating: 'The owner is gathering information and recording findings.',
  waiting_info: 'Waiting for someone to supply information.',
  actions_in_progress: 'Follow-up actions are being carried out.',
  awaiting_verification: 'At least one action has been submitted and needs a verifier.',
  ready_to_close: 'Every action is verified. The case can now be closed.',
  closed: 'The case is closed.',
};

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = {
  assigned: 'To do',
  in_progress: 'In progress',
  submitted: 'Submitted for verification',
  returned: 'Returned for correction',
  verified: 'Verified',
  cancelled: 'Cancelled',
};

export const CLOSE_REASON_LABEL: Record<CloseReason, string> = {
  verified_complete: 'Completed and verified',
  no_action_required: 'No action required (verifier sign-off)',
  withdrawn: 'Withdrawn (not verified)',
};

export const NOTE_TYPE_LABEL: Record<NoteType, string> = {
  comment: 'Comment',
  investigation_note: 'Investigation note',
  information_request: 'Request for information',
};

export const CATEGORY_LABEL: Record<ConcernCategory, string> = {
  pedestrian_safety: 'Pedestrian safety',
  road_markings: 'Road markings',
  lighting: 'Lighting',
  visibility: 'Visibility',
  signage: 'Signage',
  junction_design: 'Junction design',
  footpath_accessibility: 'Footpath accessibility',
  other: 'Other concern',
};

export const CHECKLIST_TEMPLATE: Omit<ChecklistItem, 'answer' | 'comment'>[] = [
  { key: 'markings', label: 'Road markings are visible and not worn away' },
  { key: 'signage', label: 'Warning and regulatory signs are present and readable' },
  { key: 'lighting', label: 'Street lighting works where it is needed' },
  { key: 'sightlines', label: 'Drivers have clear sight lines (no obstructions or vegetation)' },
  { key: 'crossing', label: 'A safe, marked place to cross is provided for pedestrians' },
  { key: 'footpath', label: 'Footpath is continuous and usable, including for wheelchairs and prams' },
  { key: 'junction', label: 'Junction layout is easy to understand for all road users' },
  { key: 'speed', label: 'Speed-reducing measures are present where vehicles meet people' },
  { key: 'drainage', label: 'No standing water, damage or loose material on the carriageway' },
];

export const CHECKLIST_ANSWER_LABEL = {
  yes: 'Yes',
  no: 'No',
  not_checked: 'Not checked',
  not_applicable: 'Not applicable',
} as const;

export const MAX_FILE_BYTES_SUPABASE = 10 * 1024 * 1024;
export const MAX_FILE_BYTES_DEMO = 2 * 1024 * 1024;
export const ACCEPTED_FILE_TYPES =
  'image/jpeg,image/png,image/webp,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx';

export const INDIAN_STATES_UTS = [
  'Andaman & Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
  'Chhattisgarh', 'Dadra & Nagar Haveli and Daman & Diu', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
  'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'NCT of Delhi', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];

export const NOT_A_RSA_NOTICE =
  'This is a field observation. It is not a certified Road Safety Audit.';
export const NOT_CAUSAL_NOTICE =
  'An evidence lead is a pattern in reported data. It does not prove a cause.';
export const DEMO_RECORD_NOTICE = 'DEMONSTRATION ONLY. Not a genuine government investigation.';
