import { useState } from 'react';
import { CLOSE_REASON_LABEL, INV_STATUS_HELP, INDIAN_STATES_UTS, NOTE_TYPE_LABEL, PRIORITIES, PRIORITY_LABEL, ROLE_LABEL, NOT_CAUSAL_NOTICE } from '../lib/constants';
import { dueLabel, formatDate, formatDateTime } from '../lib/dates';
import {
<<<<<<< HEAD
  canAddNote, canCloseWith, canEditInvestigation, canReassign, canRecordFinding, canReopen, canUploadToInvestigation, canViewInvestigation, assignableProfiles,
=======
  canAddNote, canCloseWith, canEditInvestigation, canReassign, canRecordFinding, canReopen, canUploadToInvestigation, canViewInvestigation, OWNER_CANDIDATE_ROLES,
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
} from '../lib/permissions';
import { Link, navigate, useRoute } from '../lib/router';
import { isInvestigationOverdue } from '../lib/selectors';
import { futureDate, hasErrors, req, type Errors } from '../lib/validate';
import type { Certainty, Investigation, NoteType, Priority } from '../lib/types';
import { errorText, useApp } from '../store/AppContext';
import { FileList, FileUploader } from '../components/files';
import { nameOf } from '../components/rows';
import { Avatar, Badge, Button, Card, cx, DemoBadge, Icon, EmptyState, Field, InvStatusBadge, KeyValue, LinkButton, Modal, Notice, OverdueBadge, PriorityBadge, Section, Select, TextArea, TextInput } from '../components/ui';
import { ActionsPanel } from './ActionsPanel';

const TABS = [['summary', '1. Case summary'], ['evidence', '2. Evidence & files'], ['findings', '3. Findings'], ['actions', '4. Actions'], ['history', '5. History']] as const;
type Tab = (typeof TABS)[number][0];

function nextStep(inv: Investigation, db: NonNullable<ReturnType<typeof useApp>['db']>): string {
  const acts = db.actions.filter((a) => a.investigationId === inv.id && a.status !== 'cancelled');
  const findings = db.findings.filter((f) => f.investigationId === inv.id).length;
  switch (inv.status) {
    case 'open': return `${nameOf(db, inv.ownerId)} should start the investigation: record notes or findings.`;
    case 'investigating': return findings === 0 ? 'Record what has been found, then create follow-up actions if needed.' : 'Create follow-up actions, or close the case if no action is required.';
    case 'waiting_info': return 'Waiting for information. Add a note when it arrives and set the case back to Investigating.';
    case 'actions_in_progress': return `${acts.filter((a) => a.status !== 'verified').length} action(s) still to be completed and verified.`;
    case 'awaiting_verification': return 'A verifier needs to check the submitted evidence and verify it or return it.';
    case 'ready_to_close': return 'Every action is verified. A coordinator or verifier can now close the case.';
    case 'closed': return inv.closeReason ? CLOSE_REASON_LABEL[inv.closeReason] : 'Closed.';
  }
}

const LIFECYCLE = ['Investigate', 'Act', 'Verify', 'Ready', 'Close'];
const LIFECYCLE_AT: Record<string, number> = { open: 0, investigating: 0, waiting_info: 0, actions_in_progress: 1, awaiting_verification: 2, ready_to_close: 3, closed: 4 };

export function InvestigationDetail({ id }: { id: string }) {
  const { db, user } = useApp();
  const { query } = useRoute();
  const [modal, setModal] = useState<null | 'edit' | 'close' | 'reopen'>(null);
  if (!db || !user) return null;
  const inv = db.investigations.find((i) => i.id === id);
  if (!inv || !canViewInvestigation(db, user, inv)) return <EmptyState title="Investigation not found" text="It may not exist, or you may not have access to it." action={<LinkButton href="/investigations">Back to investigations</LinkButton>} />;
  const tab = (TABS.find((t) => t[0] === query.get('tab'))?.[0] ?? 'summary') as Tab;
  const goTab = (t: Tab) => navigate(`/investigations/${inv.id}?tab=${t}`);

  return (
    <>
      <p className="no-print mb-3 text-sm font-semibold"><Link to="/investigations" className="text-brand-700">← Investigations</Link></p>
      <header className="asphalt-grain mb-4 overflow-hidden rounded-2xl bg-asphalt-900 p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-slate-300">{inv.ref}</span><InvStatusBadge status={inv.status} /><PriorityBadge priority={inv.priority} />{isInvestigationOverdue(inv) && <OverdueBadge text={dueLabel(inv.dueDate)} />}{inv.isDemo && <DemoBadge />}</div>
        <h1 className="mt-3 font-display text-3xl font-bold leading-tight sm:text-4xl">{inv.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300"><span className="flex items-center gap-2"><Avatar name={nameOf(db, inv.ownerId)} size="sm" />Owner <strong className="text-white">{nameOf(db, inv.ownerId)}</strong></span><span>Due {formatDate(inv.dueDate)}{inv.status !== 'closed' && ` (${dueLabel(inv.dueDate)})`}</span></p>
        <ol className="mt-5 grid grid-cols-5 gap-1" aria-label="Case progress">
          {LIFECYCLE.map((label, i) => {
            const at = LIFECYCLE_AT[inv.status]; const done = i < at || inv.status === 'closed'; const now = i === at && inv.status !== 'closed';
            return (
              <li key={label} className="min-w-0" aria-current={now ? 'step' : undefined}>
                <span className={cx('block h-1.5 rounded-full', done ? 'bg-emerald-400' : now ? 'bg-signal-400' : 'bg-white/15')} />
                <span className={cx('mt-1.5 flex items-center gap-1 text-xs font-semibold sm:text-sm', done ? 'text-emerald-300' : now ? 'text-signal-300' : 'text-slate-400')}>{done && <Icon name="check" className="h-3.5 w-3.5" />}<span className="truncate">{label}</span></span>
              </li>
            );
          })}
        </ol>
      </header>
      <div className="mb-5"><Notice title="Next step">{nextStep(inv, db)}</Notice></div>

      <div className="no-print mb-6 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist" aria-label="Case sections">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => goTab(k)}
            className={cx('-mb-px whitespace-nowrap border-b-4 px-3.5 py-2.5 text-[15px] font-semibold', tab === k ? 'border-signal-400 text-ink' : 'border-transparent text-ink-soft hover:text-ink')}>{label}</button>))}
      </div>

      {tab === 'summary' && <Summary inv={inv} onEdit={() => setModal('edit')} onClose={() => setModal('close')} onReopen={() => setModal('reopen')} />}
      {tab === 'evidence' && <Evidence inv={inv} />}
      {tab === 'findings' && <Findings inv={inv} />}
      {tab === 'actions' && <ActionsPanel inv={inv} focus={query.get('action')} />}
      {tab === 'history' && <History inv={inv} />}

      {modal === 'edit' && <EditModal inv={inv} onClose={() => setModal(null)} />}
      {modal === 'close' && <CloseModal inv={inv} onClose={() => setModal(null)} />}
      {modal === 'reopen' && <ReopenModal inv={inv} onClose={() => setModal(null)} />}
    </>
  );
}

// ---------------------------------------------------------------------------------------------- 1. summary
function Summary({ inv, onEdit, onClose, onReopen }: { inv: Investigation; onEdit: () => void; onClose: () => void; onReopen: () => void }) {
  const { db, user, run, notify } = useApp();
  const [busy, setBusy] = useState(false);
  if (!db || !user) return null;
  const live = db.actions.filter((a) => a.investigationId === inv.id && a.status !== 'cancelled');
  const findings = db.findings.filter((f) => f.investigationId === inv.id);
  const canStatus = canEditInvestigation(user, inv) && live.length === 0 && inv.status !== 'closed';
  const site = db.sites.find((s) => s.id === inv.siteId);
  const setStatus = async (to: 'open' | 'investigating' | 'waiting_info') => {
    setBusy(true); try { await run({ type: 'investigation.setStatus', id: inv.id, to }, 'Status updated.'); } catch (e) { notify('error', errorText(e)); } finally { setBusy(false); }
  };
  const closeOptions = (['verified_complete', 'no_action_required', 'withdrawn'] as const).filter((r) => canCloseWith(user, inv, r));

  return (
    <>
      <Card className="mb-6 p-5">
        <KeyValue items={[
          ['Status', <span key="s"><InvStatusBadge status={inv.status} /> <span className="ml-1 text-ink-soft">{INV_STATUS_HELP[inv.status]}</span></span>],
          ['Responsible owner', nameOf(db, inv.ownerId)],
          ['Due date', `${formatDate(inv.dueDate)}`],
          ['Priority', <span key="p">{PRIORITY_LABEL[inv.priority]}. {inv.priorityReason}</span>],
          ['Location', [inv.locationText, inv.district, inv.state].filter(Boolean).join(', ')],
          ['Origin', inv.origin === 'evidence_lead' ? `Evidence lead ${inv.leadId}` : inv.origin === 'field_report' ? 'Field report' : 'Manually reported concern'],
          ['Created', `${formatDate(inv.createdAt)} by ${nameOf(db, inv.createdBy)}`],
          ['Linked site', site ? <Link key="l" to={`/sites/${site.id}`} className="text-brand-700">{site.name}</Link> : ''],
        ]} />
      </Card>

      <Section title="What is being investigated">
        <Card className="space-y-4 p-5 text-sm">
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Description</p><p className="mt-0.5 whitespace-pre-line text-ink">{inv.description}</p></div>
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Investigation question</p><p className="mt-0.5 text-ink">{inv.question}</p></div>
          <div><p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Why further verification is required</p><p className="mt-0.5 text-ink">{inv.whyVerify}</p></div>
        </Card>
      </Section>

      <Section title="Case controls">
        <Card className="space-y-4 p-5">
          <div className="no-print flex flex-wrap gap-2">
            {canEditInvestigation(user, inv) && <Button onClick={onEdit}>Edit case</Button>}
            <LinkButton href={`/investigations/${inv.id}/print`}>Printable report</LinkButton>
            {closeOptions.length > 0 && <Button variant="primary" onClick={onClose}>Close case…</Button>}
            {canReopen(user, inv) && <Button onClick={onReopen}>Reopen case</Button>}
          </div>
          {canStatus && (
            <div className="max-w-xs"><Field label="Change case status" hint="Once actions exist, status follows the actions automatically.">
              <Select disabled={busy} value={inv.status} onChange={(e) => setStatus(e.target.value as 'open' | 'investigating' | 'waiting_info')}>
                <option value="open">Open</option><option value="investigating">Investigating</option><option value="waiting_info">Waiting for information</option>
              </Select></Field></div>
          )}
          {inv.status !== 'closed' && (
            <div className="text-sm"><p className="font-medium text-ink">Before this case can be closed as "Completed and verified"</p>
              <ul className="mt-1 space-y-1 text-ink-soft">
                <li>{findings.length > 0 ? '✓' : '○'} At least one finding is recorded ({findings.length})</li>
                <li>{live.length > 0 ? '✓' : '○'} At least one action exists ({live.length})</li>
                <li>{live.length > 0 && live.every((a) => a.status === 'verified') ? '✓' : '○'} Every action is verified by a verifier ({live.filter((a) => a.status === 'verified').length} of {live.length})</li>
              </ul></div>
          )}
          {inv.status === 'closed' && <Notice title={inv.closeReason ? CLOSE_REASON_LABEL[inv.closeReason] : 'Closed'}>{inv.closeNote} <span className="text-ink-soft">Closed {formatDate(inv.closedAt)} by {nameOf(db, inv.closedBy)}.</span></Notice>}
        </Card>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------------------------- 2. evidence & files
function Evidence({ inv }: { inv: Investigation }) {
  const { db, user } = useApp();
  if (!db || !user) return null;
  const s = inv.leadSnapshot;
  const files = db.files.filter((f) => f.investigationId === inv.id && !f.actionId);
  const canUpload = canUploadToInvestigation(db, user, inv);
  return (
    <>
      {s ? (
        <Section title="Evidence lead this case started from" hint="A copy saved when the case was created. Observed data, interpretation and recommendation are kept apart.">
          <Card className="space-y-4 p-5 text-sm">
            <div className="border-l-4 border-l-brand-600 pl-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-brand-800">Observed in the data</p><p className="mt-0.5 font-medium text-ink">{s.title}</p><p className="text-ink">{s.evidence}</p><p className="mt-1 text-xs text-ink-soft">{s.calculation}</p></div>
            <div className="border-l-4 border-l-amber-500 pl-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900">Interpretation (a hypothesis)</p><p className="mt-0.5 text-ink">{s.interpretation}</p></div>
            <div className="border-l-4 border-l-slate-300 pl-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">What it cannot establish</p><p className="mt-0.5 text-ink">{s.cannotEstablish}</p></div>
            <div className="border-l-4 border-l-slate-400 pl-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">Recommendation</p><p className="mt-0.5 text-ink">{s.recommendation}</p></div>
            <p className="text-xs text-ink-soft">Confidence: {s.confidence}. Source: {s.sources.map((x) => x.file).join(', ')}. <Link to={`/leads/${s.leadId}`} className="text-brand-700">Open the live lead</Link></p>
            <p className="text-xs text-ink-soft">{NOT_CAUSAL_NOTICE}</p>
          </Card>
        </Section>
      ) : (
        <Section title="Source of this case"><Card className="p-5 text-sm text-ink">This case started from a reported concern, not from an evidence lead. Describe what was reported and attach what you have below.</Card></Section>
      )}
      <Section title="Supporting files and photographs" action={canUpload ? <FileUploader scope={{ investigationId: inv.id }} purpose="evidence" label="Upload files or photos" /> : undefined}
        hint="Stored privately. Only people with access to this case can open them.">
        <FileList files={files} empty="No supporting files uploaded yet." />
      </Section>
    </>
  );
}

// ------------------------------------------------------------------------------------------ 3. findings
function Findings({ inv }: { inv: Investigation }) {
  const { db, user, run } = useApp();
  const [f, setF] = useState({ statement: '', basis: '', certainty: 'unconfirmed' as Certainty });
  const [n, setN] = useState({ text: '', type: 'investigation_note' as NoteType });
  const [fe, setFe] = useState<Errors>({}); const [ne, setNe] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  if (!db || !user) return null;
  const findings = db.findings.filter((x) => x.investigationId === inv.id);
  const notes = db.activity.filter((a) => a.investigationId === inv.id && a.kind === 'note.added').sort((a, b) => b.at.localeCompare(a.at));

  const addFinding = async () => {
    const er: Errors = {}; req(er, 'statement', 'Finding', f.statement, 10); req(er, 'basis', 'What it is based on', f.basis, 10);
    setFe(er); setErr(''); if (hasErrors(er)) return;
    setBusy('f'); try { await run({ type: 'finding.add', investigationId: inv.id, ...f }, 'Finding recorded.'); setF({ statement: '', basis: '', certainty: 'unconfirmed' }); } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };
  const addNote = async () => {
    const er: Errors = {}; req(er, 'text', 'Note', n.text, 3);
    setNe(er); setErr(''); if (hasErrors(er)) return;
    setBusy('n'); try { await run({ type: 'note.add', investigationId: inv.id, noteType: n.type, text: n.text }, 'Note added.'); setN({ ...n, text: '' }); } catch (e) { setErr(errorText(e)); } finally { setBusy(''); }
  };

  return (
    <>
      <Section title="Investigation findings" hint="Record what was found and what it rests on. A finding states a fact, not an assumed cause.">
        {findings.length === 0 ? <EmptyState title="No findings recorded yet" text="Once you have confirmed something, record it here. A case needs at least one finding before it can be closed." />
          : <div className="space-y-3">{findings.map((x) => (
            <Card key={x.id} className="p-4 text-sm"><div className="flex flex-wrap items-center gap-2"><Badge tone={x.certainty === 'confirmed' ? 'green' : x.certainty === 'probable' ? 'blue' : 'amber'}>{x.certainty}</Badge><span className="text-xs text-ink-soft">{nameOf(db, x.createdBy)} · {formatDateTime(x.createdAt)}</span></div>
              <p className="mt-2 font-medium text-ink">{x.statement}</p><p className="mt-1 text-ink-soft">Based on: {x.basis}</p></Card>))}</div>}
        {canRecordFinding(user, inv) && (
          <Card className="mt-4 space-y-3 p-5">
            <h3 className="text-sm font-semibold text-ink">Record a finding</h3>
            <Field label="Finding" required error={fe.statement}><TextArea rows={2} value={f.statement} onChange={(e) => setF({ ...f, statement: e.target.value })} /></Field>
            <Field label="What it is based on" required error={fe.basis} hint="A document, a conversation, a measurement, a site visit."><TextArea rows={2} value={f.basis} onChange={(e) => setF({ ...f, basis: e.target.value })} /></Field>
            <Field label="How certain is it?"><Select value={f.certainty} onChange={(e) => setF({ ...f, certainty: e.target.value as Certainty })}><option value="confirmed">Confirmed</option><option value="probable">Probable</option><option value="unconfirmed">Not yet confirmed</option></Select></Field>
            <Button variant="primary" loading={busy === 'f'} onClick={addFinding}>Save finding</Button>
          </Card>
        )}
      </Section>

      <Section title="Notes and comments" hint="Use 'Request for information' to flag that the case is waiting on someone.">
        {canAddNote(db, user, inv) && (
          <Card className="mb-4 space-y-3 p-5">
            <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
              <Field label="Type"><Select value={n.type} onChange={(e) => setN({ ...n, type: e.target.value as NoteType })}>{(Object.keys(NOTE_TYPE_LABEL) as NoteType[]).map((k) => <option key={k} value={k}>{NOTE_TYPE_LABEL[k]}</option>)}</Select></Field>
              <Field label="Note" required error={ne.text}><TextArea rows={2} value={n.text} onChange={(e) => setN({ ...n, text: e.target.value })} /></Field>
            </div>
            <Button loading={busy === 'n'} onClick={addNote}>Add note</Button>
          </Card>
        )}
        {err && <div className="mb-3"><Notice tone="error">{err}</Notice></div>}
        {notes.length === 0 ? <p className="text-sm text-ink-soft">No notes yet.</p> : (
          <ul className="space-y-2">{notes.map((a) => (
            <li key={a.id} className="rounded-lg border border-slate-200 bg-white p-3 text-sm"><p className="text-xs text-ink-soft"><Badge>{NOTE_TYPE_LABEL[(a.meta.noteType as NoteType) ?? 'comment']}</Badge> <span className="ml-1">{a.actorName} · {formatDateTime(a.at)}</span></p><p className="mt-1 whitespace-pre-line text-ink">{a.message}</p></li>))}</ul>
        )}
      </Section>
    </>
  );
}

// -------------------------------------------------------------------------------------------- 5. history
function History({ inv }: { inv: Investigation }) {
  const { db } = useApp();
  if (!db) return null;
  const items = db.activity.filter((a) => a.investigationId === inv.id).sort((a, b) => b.at.localeCompare(a.at));
  const dot = (k: string) => k.includes('verified') || k === 'investigation.closed' ? 'bg-emerald-500' : k.includes('returned') || k.includes('cancelled') ? 'bg-amber-500' : k.includes('submitted') ? 'bg-violet-500' : 'bg-brand-500';
  return (
    <Section title="Activity history" hint="Every important change is recorded here with who did it and when. History cannot be edited.">
      {items.length === 0 ? <EmptyState title="No activity yet" /> : (
        <ol className="relative space-y-4 border-l border-slate-200 pl-6">
          {items.map((a) => (
            <li key={a.id} className="relative print-break">
              <span className={cx('absolute -left-[1.85rem] top-1.5 h-3 w-3 rounded-full ring-4 ring-slate-50', dot(a.kind))} aria-hidden />
              <p className="text-xs text-ink-soft">{formatDateTime(a.at)} · <strong className="text-ink">{a.actorName}</strong></p>
              <p className="mt-0.5 whitespace-pre-line text-sm text-ink">{a.kind === 'note.added' ? `${NOTE_TYPE_LABEL[(a.meta.noteType as NoteType) ?? 'comment']}: ${a.message}` : a.message}</p>
            </li>))}
        </ol>
      )}
    </Section>
  );
}

// ----------------------------------------------------------------------------------------------- modals
function EditModal({ inv, onClose }: { inv: Investigation; onClose: () => void }) {
  const { db, user, run } = useApp();
  const [f, setF] = useState({ title: inv.title, description: inv.description, question: inv.question, whyVerify: inv.whyVerify, state: inv.state, district: inv.district, locationText: inv.locationText, ownerId: inv.ownerId, priority: inv.priority as Priority, priorityReason: inv.priorityReason, dueDate: inv.dueDate });
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!db || !user) return null;
  const manage = canReassign(user, inv);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const go = async () => {
    const er: Errors = {};
    req(er, 'title', 'Title', f.title, 5); req(er, 'description', 'Description', f.description, 10); req(er, 'question', 'Question', f.question, 10); req(er, 'whyVerify', 'Why verification is required', f.whyVerify, 10);
    if (f.dueDate !== inv.dueDate) futureDate(er, 'dueDate', 'Due date', f.dueDate);
    if (f.priority !== inv.priority) req(er, 'priorityReason', 'Reason for the priority change', f.priorityReason === inv.priorityReason ? '' : f.priorityReason, 5);
    setErrors(er); setErr(''); if (hasErrors(er)) return;
    setBusy(true);
    try { await run({ type: 'investigation.update', id: inv.id, patch: f }, 'Case updated.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title="Edit case" onClose={onClose} wide>
      <div className="space-y-4">
        <Field label="Title" required error={errors.title}><TextInput value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Description" required error={errors.description}><TextArea value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <Field label="Investigation question" required error={errors.question}><TextArea rows={2} value={f.question} onChange={(e) => set('question', e.target.value)} /></Field>
        <Field label="Why further verification is required" required error={errors.whyVerify}><TextArea rows={2} value={f.whyVerify} onChange={(e) => set('whyVerify', e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="State or UT"><Select value={f.state} onChange={(e) => set('state', e.target.value)}><option value="">Not known</option>{INDIAN_STATES_UTS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          <Field label="District"><TextInput value={f.district} onChange={(e) => set('district', e.target.value)} /></Field>
          <Field label="Place or road"><TextInput value={f.locationText} onChange={(e) => set('locationText', e.target.value)} /></Field>
        </div>
        {manage ? (
          <div className="grid gap-4 sm:grid-cols-2">
<<<<<<< HEAD
            <Field label="Owner"><Select value={f.ownerId} onChange={(e) => set('ownerId', e.target.value)}>{assignableProfiles(user, db.profiles, inv.ownerId).map((p) => <option key={p.id} value={p.id}>{p.name} · {ROLE_LABEL[p.role]}</option>)}</Select></Field>
=======
            <Field label="Owner"><Select value={f.ownerId} onChange={(e) => set('ownerId', e.target.value)}>{db.profiles.filter((p) => OWNER_CANDIDATE_ROLES.includes(p.role)).map((p) => <option key={p.id} value={p.id}>{p.name} · {ROLE_LABEL[p.role]}</option>)}</Select></Field>
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
            <Field label="Due date" error={errors.dueDate}><TextInput type="date" value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} /></Field>
            <Field label="Priority"><Select value={f.priority} onChange={(e) => set('priority', e.target.value)}>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</Select></Field>
            <Field label="Reason for priority" error={errors.priorityReason} hint={f.priority !== inv.priority ? 'Required because the priority changed.' : undefined}><TextInput value={f.priorityReason} onChange={(e) => set('priorityReason', e.target.value)} /></Field>
          </div>
        ) : <p className="text-xs text-ink-soft">Only a Coordinator or Administrator can change the owner, deadline or priority.</p>}
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button variant="primary" loading={busy} onClick={go}>Save changes</Button><Button onClick={onClose}>Cancel</Button></div>
      </div>
    </Modal>
  );
}

function CloseModal({ inv, onClose }: { inv: Investigation; onClose: () => void }) {
  const { user, run } = useApp();
  const options = (['verified_complete', 'no_action_required', 'withdrawn'] as const).filter((r) => user && canCloseWith(user, inv, r));
  const [reason, setReason] = useState<(typeof options)[number]>(options[0]);
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    if (note.trim().length < 10) { setErr('Write a closing note (at least 10 characters).'); return; }
    setBusy(true); setErr('');
    try { await run({ type: 'investigation.close', id: inv.id, reason, note }, 'Case closed.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  const help = { verified_complete: 'Every action must already be verified by a verifier, and at least one finding must be recorded.', no_action_required: 'For a case with findings but no actions. Needs a Verifier or Administrator who is not the case owner.', withdrawn: 'The case is stopped without verified outcomes. Any open actions are cancelled, and the record shows it was not verified.' };
  return (
    <Modal open title="Close case" onClose={onClose}>
      <div className="space-y-4">
        <div className="space-y-2 text-sm" role="radiogroup">
          {options.map((r) => (<label key={r} className="flex items-start gap-2"><input type="radio" className="mt-1" checked={reason === r} onChange={() => setReason(r)} /><span><strong>{CLOSE_REASON_LABEL[r]}.</strong> <span className="text-ink-soft">{help[r]}</span></span></label>))}
        </div>
        <Field label="Closing note" required error={err.includes('closing note') ? err : undefined}><TextArea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {err && !err.includes('closing note') && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button variant="primary" loading={busy} onClick={go}>Close case</Button><Button onClick={onClose}>Cancel</Button></div>
      </div>
    </Modal>
  );
}

function ReopenModal({ inv, onClose }: { inv: Investigation; onClose: () => void }) {
  const { run } = useApp();
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setErr('');
    try { await run({ type: 'investigation.reopen', id: inv.id, note }, 'Case reopened.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title="Reopen case" onClose={onClose}>
      <Field label="Why is this case being reopened?" required error={err}><TextArea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="mt-4 flex gap-2"><Button variant="primary" loading={busy} onClick={go}>Reopen</Button><Button onClick={onClose}>Cancel</Button></div>
    </Modal>
  );
}

