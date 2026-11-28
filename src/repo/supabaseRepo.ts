import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { safeFileName, validateFile } from '../lib/fileRules';
import type {
  ActionItem, Activity, Db, FieldReport, FileRecord, Finding, Investigation, Profile, Site, Submission,
} from '../lib/types';
import { WorkflowError, type Command } from '../lib/workflow';
import type { Repo, UploadScope } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const iso = (v: string | null) => (v ? v : '');

const mapProfile = (r: Row): Profile => ({ id: r.id, name: r.full_name || r.email, email: r.email, role: r.role, organisation: r.organisation ?? '' });
const mapInv = (r: Row): Investigation => ({
  id: r.id, ref: r.ref, title: r.title, description: r.description, question: r.question, whyVerify: r.why_verify,
  origin: r.origin, leadId: r.lead_id, leadSnapshot: r.lead_snapshot, siteId: r.site_id, fieldReportId: r.field_report_id,
  state: r.state, district: r.district, locationText: r.location_text, ownerId: r.owner_id, priority: r.priority,
  priorityReason: r.priority_reason, dueDate: r.due_date, status: r.status, closeReason: r.close_reason, closeNote: r.close_note ?? '',
  closedAt: r.closed_at, closedBy: r.closed_by, createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at, isDemo: false,
});
const mapFinding = (r: Row): Finding => ({ id: r.id, investigationId: r.investigation_id, statement: r.statement, basis: r.basis, certainty: r.certainty, createdBy: r.created_by, createdAt: r.created_at });
const mapAction = (r: Row): ActionItem => ({
  id: r.id, ref: r.ref, investigationId: r.investigation_id, title: r.title, description: r.description, ownerId: r.owner_id,
  dueDate: r.due_date, priority: r.priority, status: r.status, createdBy: r.created_by, createdAt: r.created_at, updatedAt: r.updated_at,
});
const mapSub = (r: Row): Submission => ({
  id: r.id, actionId: r.action_id, summary: r.summary, completedOn: r.completed_on, submittedBy: r.submitted_by, submittedAt: r.submitted_at,
  decision: r.decision_outcome ? { outcome: r.decision_outcome, reason: r.decision_reason ?? '', byId: r.decision_by, at: iso(r.decision_at) } : null,
});
const mapFile = (r: Row): FileRecord => ({
  id: r.id, investigationId: r.investigation_id, actionId: r.action_id, submissionId: r.submission_id, reportId: r.report_id, siteId: r.site_id,
  name: r.name, mime: r.mime, size: Number(r.size_bytes), purpose: r.purpose, storagePath: r.storage_path, uploadedBy: r.uploaded_by, uploadedAt: r.uploaded_at, placeholder: false,
});
const mapSite = (r: Row): Site => ({
  id: r.id, name: r.name, road: r.road, district: r.district, state: r.state, lat: r.lat, lng: r.lng,
  locationStatus: r.location_status, locationNote: r.location_note ?? '',
  blackSpot: r.bs_reference ? { officialReference: r.bs_reference, documentFileId: r.bs_document_file_id, designatedBy: r.bs_designated_by, designatedAt: r.bs_designated_at } : null,
  createdBy: r.created_by, createdAt: r.created_at, isDemo: false,
});
const mapReport = (r: Row): FieldReport => ({
  id: r.id, siteId: r.site_id, category: r.category, concern: r.concern, inspectionDate: r.inspection_date, inspectorId: r.inspector_id ?? '',
  inspectorName: r.inspector_name, checklist: r.checklist, proposedMeasures: r.proposed_measures ?? '', investigationId: r.investigation_id,
  createdBy: r.created_by, createdAt: r.created_at, isDemo: false,
});
const mapActivity = (r: Row): Activity => ({
  id: r.id, investigationId: r.investigation_id, entityType: r.entity_type, entityId: r.entity_id, kind: r.kind,
  actorId: r.actor_id, actorName: r.actor_name, message: r.message, meta: r.meta ?? {}, at: r.created_at,
});

export function createSupabaseRepo(url: string, anonKey: string): Repo {
  // Only the public anon key is ever used here. Row Level Security and the rpc_* functions do the enforcing.
  const sb: SupabaseClient = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });

  const fail = (e: { message?: string } | null): never => {
    throw new WorkflowError('invalid', e?.message || 'Something went wrong. Please try again.');
  };
  const rpc = async (fn: string, args: Row): Promise<any> => {
    const { data, error } = await sb.rpc(fn, args);
    if (error) fail(error);
    return data;
  };
  const profileOf = async (id: string): Promise<Profile> => {
    const { data, error } = await sb.from('profiles').select('*').eq('id', id).single();
    if (error || !data) return fail(error ?? { message: 'Your profile could not be loaded.' });
    return mapProfile(data);
  };
  const all = async (table: string, order?: string): Promise<Row[]> => {
    let q = sb.from(table).select('*');
    if (order) q = q.order(order, { ascending: true });
    const { data, error } = await q;
    if (error) fail(error);
    return (data ?? []) as Row[];
  };

  async function dispatch(_actor: Profile, c: Command): Promise<{ id?: string }> {
    switch (c.type) {
      case 'investigation.create':
        return { id: await rpc('rpc_create_investigation', { p: {
          title: c.title, description: c.description, question: c.question, why_verify: c.whyVerify, origin: c.origin,
          lead_snapshot: c.leadSnapshot ?? null, site_id: c.siteId ?? null, field_report_id: c.fieldReportId ?? null,
          state: c.state, district: c.district, location_text: c.locationText, owner_id: c.ownerId,
          priority: c.priority, priority_reason: c.priorityReason, due_date: c.dueDate } }) };
      case 'investigation.update': {
        const p = c.patch;
        await rpc('rpc_update_investigation', { p_id: c.id, p: {
          title: p.title, description: p.description, question: p.question, why_verify: p.whyVerify, state: p.state, district: p.district,
          location_text: p.locationText, owner_id: p.ownerId, priority: p.priority, priority_reason: p.priorityReason, due_date: p.dueDate } });
        return { id: c.id };
      }
      case 'investigation.setStatus': await rpc('rpc_set_investigation_status', { p_id: c.id, p_to: c.to, p_note: c.note ?? '' }); return { id: c.id };
      case 'investigation.close': await rpc('rpc_close_investigation', { p_id: c.id, p_reason: c.reason, p_note: c.note }); return { id: c.id };
      case 'investigation.reopen': await rpc('rpc_reopen_investigation', { p_id: c.id, p_note: c.note }); return { id: c.id };
      case 'note.add': return { id: await rpc('rpc_add_note', { p_inv: c.investigationId, p_type: c.noteType, p_text: c.text }) };
      case 'finding.add': return { id: await rpc('rpc_add_finding', { p_inv: c.investigationId, p_statement: c.statement, p_basis: c.basis, p_certainty: c.certainty }) };
      case 'file.add':
        return { id: await rpc('rpc_register_file', { p: {
          id: c.file.id, investigation_id: c.file.investigationId ?? null, action_id: c.file.actionId ?? null, report_id: c.file.reportId ?? null,
          site_id: c.file.siteId ?? null, name: c.file.name, mime: c.file.mime, size_bytes: c.file.size, purpose: c.file.purpose, storage_path: c.file.storagePath } }) };
      case 'action.create':
        return { id: await rpc('rpc_create_action', { p: {
          investigation_id: c.investigationId, title: c.title, description: c.description, owner_id: c.ownerId, due_date: c.dueDate, priority: c.priority } }) };
      case 'action.update': {
        const p = c.patch;
        await rpc('rpc_update_action', { p_id: c.id, p: { title: p.title, description: p.description, owner_id: p.ownerId, due_date: p.dueDate, priority: p.priority } });
        return { id: c.id };
      }
      case 'action.start': await rpc('rpc_start_action', { p_id: c.id, p_note: c.note ?? '' }); return { id: c.id };
      case 'action.submit': return { id: await rpc('rpc_submit_action', { p_id: c.id, p_summary: c.summary, p_completed_on: c.completedOn, p_file_ids: c.fileIds }) };
      case 'action.review': await rpc('rpc_review_action', { p_id: c.id, p_outcome: c.outcome, p_reason: c.reason }); return { id: c.id };
      case 'action.cancel': await rpc('rpc_cancel_action', { p_id: c.id, p_reason: c.reason }); return { id: c.id };
      case 'site.create': return { id: await rpc('rpc_create_site', { p: { name: c.name, road: c.road, district: c.district, state: c.state, lat: c.lat, lng: c.lng } }) };
      case 'site.verifyLocation': await rpc('rpc_verify_site_location', { p_id: c.id, p_note: c.note }); return { id: c.id };
      case 'site.recordBlackSpot': await rpc('rpc_record_black_spot', { p_id: c.id, p_reference: c.officialReference, p_document: c.documentFileId }); return { id: c.id };
      case 'report.create':
        return { id: await rpc('rpc_create_report', { p: {
          site_id: c.siteId, category: c.category, concern: c.concern, inspection_date: c.inspectionDate, inspector_id: c.inspectorId || null,
          inspector_name: c.inspectorName, checklist: c.checklist, proposed_measures: c.proposedMeasures } }) };
    }
  }

  return {
    mode: 'supabase',
    async restoreSession() {
      const { data } = await sb.auth.getSession();
      return data.session ? profileOf(data.session.user.id) : null;
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.user) return fail(error ?? { message: 'Sign-in failed.' });
      return profileOf(data.user.id);
    },
    async signUp(email, password, fullName) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
      if (error) fail(error);
      return { needsConfirmation: !data.session };
    },
    async signOut() { await sb.auth.signOut(); },
    async load(): Promise<Db> {
      const [profiles, invs, findings, actions, subs, files, sites, reports, activity] = await Promise.all([
        all('profiles'), all('investigations', 'created_at'), all('findings', 'created_at'), all('actions', 'created_at'),
        all('action_submissions', 'submitted_at'), all('evidence_files', 'uploaded_at'), all('sites', 'created_at'),
        all('field_reports', 'created_at'), all('activity_log', 'created_at'),
      ]);
      return {
        version: 1, profiles: profiles.map(mapProfile), investigations: invs.map(mapInv), findings: findings.map(mapFinding),
        actions: actions.map(mapAction), submissions: subs.map(mapSub), files: files.map(mapFile), sites: sites.map(mapSite),
        reports: reports.map(mapReport), activity: activity.map(mapActivity), counters: { inv: invs.length, act: actions.length },
      };
    },
    dispatch,
    async uploadFile(actor, file, scope: UploadScope) {
      const err = validateFile(file, 'supabase');
      if (err) throw new WorkflowError('invalid', err);
      const id = crypto.randomUUID();
      const scopeKey = scope.investigationId ?? (scope.actionId ? await this.scopeForAction(scope.actionId) : scope.reportId ? `report-${scope.reportId}` : scope.siteId ? `site-${scope.siteId}` : '');
      if (!scopeKey) throw new WorkflowError('invalid', 'A file must belong to a case, an action, a site or a report.');
      const path = `${scopeKey}/${id}/${safeFileName(file.name)}`;
      const up = await sb.storage.from('evidence').upload(path, file, { contentType: file.type || undefined, upsert: false });
      if (up.error) fail(up.error);
      await dispatch(actor, { type: 'file.add', file: { id, investigationId: scope.investigationId, actionId: scope.actionId, reportId: scope.reportId, siteId: scope.siteId,
        name: file.name, mime: file.type, size: file.size, purpose: scope.purpose, storagePath: path } });
      const { data, error } = await sb.from('evidence_files').select('*').eq('id', id).single();
      if (error || !data) return fail(error ?? { message: 'File was uploaded but could not be registered.' });
      return mapFile(data);
    },
    async fileUrl(rec) {
      const { data, error } = await sb.storage.from('evidence').createSignedUrl(rec.storagePath, 120);
      if (error) fail(error);
      return data?.signedUrl ?? null;
    },
    // helper used above; kept on the object so upload can resolve an action's case id
    async scopeForAction(actionId: string) {
      const { data, error } = await sb.from('actions').select('investigation_id').eq('id', actionId).single();
      if (error || !data) return fail(error ?? { message: 'Action was not found.' });
      return data.investigation_id as string;
    },
  } as Repo & { scopeForAction(id: string): Promise<string> };
}
