import { useState } from 'react';
import { PRIORITIES, PRIORITY_LABEL, ROLE_LABEL } from '../lib/constants';
import { addDaysISO, dueLabel, formatDate, formatDateTime, todayISO } from '../lib/dates';
<<<<<<< HEAD
import { canCancelAction, canCreateAction, canManageAction, canProgressAction, canReview, canSubmitCompletion, assignableProfiles } from '../lib/permissions';
=======
import { canCancelAction, canCreateAction, canManageAction, canProgressAction, canReview, canSubmitCompletion, OWNER_CANDIDATE_ROLES } from '../lib/permissions';
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
import { isActionOverdue, latestSubmission } from '../lib/selectors';
import { futureDate, hasErrors, pastDate, req, type Errors } from '../lib/validate';
import type { ActionItem, Investigation, Priority } from '../lib/types';
import { errorText, useApp } from '../store/AppContext';
import { FileList, FileUploader } from '../components/files';
import { nameOf } from '../components/rows';
import { ActionStatusBadge, Button, Card, EmptyState, Field, Modal, Notice, OverdueBadge, PriorityBadge, Select, TextArea, TextInput } from '../components/ui';

export function ActionsPanel({ inv, focus }: { inv: Investigation; focus: string | null }) {
  const { db, user } = useApp();
  const [creating, setCreating] = useState(false);
  if (!db || !user) return null;
  const actions = db.actions.filter((a) => a.investigationId === inv.id);
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">Each action has one named owner and a deadline. Work is only counted as done after an independent verifier checks the evidence.</p>
        {canCreateAction(user, inv) && <Button variant="primary" onClick={() => setCreating(true)}>+ Create action</Button>}
      </div>
      {actions.length === 0
        ? <EmptyState title="No actions yet" text={canCreateAction(user, inv) ? 'After recording findings, create the corrective or follow-up actions and assign each to a person with a deadline.' : 'Follow-up actions will appear here when the case team creates them.'} />
        : <div className="space-y-4">{actions.map((a) => <ActionCard key={a.id} a={a} inv={inv} highlight={focus === a.id} />)}</div>}
      <ActionFormModal open={creating} onClose={() => setCreating(false)} inv={inv} />
    </div>
  );
}

function ActionCard({ a, inv, highlight }: { a: ActionItem; inv: Investigation; highlight: boolean }) {
  const { db, user, run, notify } = useApp();
  const [modal, setModal] = useState<null | 'submit' | 'review' | 'edit' | 'cancel'>(null);
  const [busy, setBusy] = useState(false);
  if (!db || !user) return null;
  const subs = db.submissions.filter((s) => s.actionId === a.id).sort((x, y) => x.submittedAt.localeCompare(y.submittedAt));
  const latest = latestSubmission(db, a.id);
  const files = db.files.filter((f) => f.actionId === a.id);
  const returned = a.status === 'returned' && latest?.decision;

  const start = async () => {
    setBusy(true);
    try { await run({ type: 'action.start', id: a.id }, a.status === 'returned' ? 'Action resumed.' : 'Action started.'); } catch (e) { notify('error', errorText(e)); } finally { setBusy(false); }
  };

  return (
    <Card id={`action-${a.id}`} as="article" className={`p-5 ${highlight ? 'ring-2 ring-brand-500' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-ink-soft">{a.ref}</span><ActionStatusBadge status={a.status} /><PriorityBadge priority={a.priority} />
        {isActionOverdue(a) && <OverdueBadge text={dueLabel(a.dueDate)} />}
      </div>
      <h3 className="mt-2 text-base font-semibold text-ink">{a.title}</h3>
      <p className="mt-1 whitespace-pre-line text-sm text-ink">{a.description}</p>
      <p className="mt-2 text-xs text-ink-soft">Owner <strong className="text-ink">{nameOf(db, a.ownerId)}</strong> · Due {formatDate(a.dueDate)}</p>

      {returned && (
        <div className="mt-3"><Notice tone="warn" title={`Returned for correction by ${nameOf(db, latest!.decision!.byId)}`}>{latest!.decision!.reason}</Notice></div>
      )}
      {a.status === 'submitted' && latest && <div className="mt-3"><Notice title="Waiting for a verifier">{nameOf(db, latest.submittedBy)} submitted this on {formatDateTime(latest.submittedAt)}. It is not counted as done until it is verified.</Notice></div>}

      {subs.length > 0 && (
        <details className="mt-3 text-sm" open={a.status === 'submitted'}>
          <summary className="cursor-pointer font-medium text-brand-700">Submission history ({subs.length})</summary>
          <ul className="mt-2 space-y-3">
            {subs.map((s) => (
              <li key={s.id} className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-ink-soft">Submitted {formatDateTime(s.submittedAt)} by {nameOf(db, s.submittedBy)} · work completed {formatDate(s.completedOn)}</p>
                <p className="mt-1 text-ink">{s.summary}</p>
                <div className="mt-2"><FileList files={files.filter((f) => f.submissionId === s.id)} /></div>
                <p className="mt-2 text-xs">{s.decision
                  ? <span className={s.decision.outcome === 'verified' ? 'font-medium text-emerald-800' : 'font-medium text-amber-900'}>{s.decision.outcome === 'verified' ? 'Verified' : 'Returned'} by {nameOf(db, s.decision.byId)} on {formatDate(s.decision.at)}{s.decision.reason ? `: ${s.decision.reason}` : ''}</span>
                  : <span className="text-ink-soft">No decision yet.</span>}</p>
              </li>))}
          </ul>
        </details>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {canProgressAction(user, a) && <Button size="sm" variant="primary" loading={busy} onClick={start}>{a.status === 'returned' ? 'Resume work' : 'Start action'}</Button>}
        {canSubmitCompletion(user, a) && <Button size="sm" variant="primary" onClick={() => setModal('submit')}>Submit completion evidence</Button>}
        {canReview(user, a, latest) && <Button size="sm" variant="primary" onClick={() => setModal('review')}>Verify or return</Button>}
        {canManageAction(user, inv, a) && <Button size="sm" onClick={() => setModal('edit')}>Edit</Button>}
        {canCancelAction(user, a) && <Button size="sm" variant="danger" onClick={() => setModal('cancel')}>Cancel action</Button>}
      </div>
      {a.status === 'submitted' && latest && (user.role === 'verifier' || user.role === 'admin') && latest.submittedBy === user.id && (
        <p className="mt-2 text-xs text-ink-soft">You submitted this work, so someone else must verify it.</p>
      )}
      {a.status === 'submitted' && user.id === a.ownerId && <p className="mt-2 text-xs text-ink-soft">As the owner you cannot mark this verified. A verifier ({ROLE_LABEL.verifier}) must do that.</p>}

      {modal === 'submit' && <SubmitModal a={a} onClose={() => setModal(null)} />}
      {modal === 'review' && latest && <ReviewModal a={a} onClose={() => setModal(null)} />}
      {modal === 'edit' && <ActionFormModal open onClose={() => setModal(null)} inv={inv} edit={a} />}
      {modal === 'cancel' && <CancelModal a={a} onClose={() => setModal(null)} />}
    </Card>
  );
}

function SubmitModal({ a, onClose }: { a: ActionItem; onClose: () => void }) {
  const { db, run } = useApp();
  const [summary, setSummary] = useState(''); const [completedOn, setCompletedOn] = useState(todayISO());
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const pending = db?.files.filter((f) => f.actionId === a.id && f.purpose === 'completion_evidence' && !f.submissionId) ?? [];
  const submit = async () => {
    const er: Errors = {};
    req(er, 'summary', 'Summary of what was done', summary, 20);
    pastDate(er, 'completedOn', 'Date the work was completed', completedOn);
    if (pending.length === 0) er.files = 'Attach at least one file as evidence of the completed work.';
    setErrors(er); setErr('');
    if (hasErrors(er)) return;
    setBusy(true);
    try { await run({ type: 'action.submit', id: a.id, summary, completedOn, fileIds: pending.map((f) => f.id) }, 'Submitted for verification.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title={`Submit completion evidence: ${a.ref}`} onClose={onClose} wide>
      <div className="space-y-4">
        <Notice>Submitting does not complete the action. A verifier will check your evidence and then verify it or return it to you with a reason.</Notice>
        <Field label="What was done?" required error={errors.summary}><TextArea value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
        <Field label="Date the work was completed" required error={errors.completedOn}><TextInput type="date" max={todayISO()} value={completedOn} onChange={(e) => setCompletedOn(e.target.value)} /></Field>
        <div>
          <p className="mb-1 text-sm font-medium text-ink">Evidence files <span className="text-red-600" aria-hidden>*</span></p>
          <FileList files={pending} empty="No evidence attached yet." />
          <div className="mt-2"><FileUploader scope={{ actionId: a.id }} purpose="completion_evidence" label="Attach evidence (photo, PDF…)" /></div>
          {errors.files && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{errors.files}</p>}
        </div>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button variant="primary" loading={busy} onClick={submit}>Submit for verification</Button><Button onClick={onClose}>Cancel</Button></div>
      </div>
    </Modal>
  );
}

function ReviewModal({ a, onClose }: { a: ActionItem; onClose: () => void }) {
  const { db, run } = useApp();
  const [outcome, setOutcome] = useState<'verified' | 'returned'>('verified'); const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const latest = db ? latestSubmission(db, a.id) : undefined;
  const files = db?.files.filter((f) => f.submissionId === latest?.id) ?? [];
  const go = async () => {
    const er: Errors = {};
    if (outcome === 'returned') req(er, 'reason', 'Reason for returning the work', reason, 10);
    setErrors(er); setErr('');
    if (hasErrors(er)) return;
    setBusy(true);
    try { await run({ type: 'action.review', id: a.id, outcome, reason }, outcome === 'verified' ? 'Action verified.' : 'Returned to the owner for correction.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title={`Verify or return: ${a.ref}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium text-ink">{a.title}</p><p className="mt-1 text-ink">{latest?.summary}</p><div className="mt-2"><FileList files={files} /></div></div>
        <div className="space-y-2 text-sm" role="radiogroup" aria-label="Decision">
          <label className="flex items-start gap-2"><input type="radio" className="mt-1" checked={outcome === 'verified'} onChange={() => setOutcome('verified')} /><span><strong>Verify.</strong> The evidence shows the action was completed.</span></label>
          <label className="flex items-start gap-2"><input type="radio" className="mt-1" checked={outcome === 'returned'} onChange={() => setOutcome('returned')} /><span><strong>Return for correction.</strong> More work or better evidence is needed. A reason is required.</span></label>
        </div>
        <Field label={outcome === 'returned' ? 'Reason for returning' : 'Verification note (optional)'} required={outcome === 'returned'} error={errors.reason}><TextArea value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button variant="primary" loading={busy} onClick={go}>{outcome === 'verified' ? 'Verify action' : 'Return to owner'}</Button><Button onClick={onClose}>Cancel</Button></div>
      </div>
    </Modal>
  );
}

function CancelModal({ a, onClose }: { a: ActionItem; onClose: () => void }) {
  const { run } = useApp();
  const [reason, setReason] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    if (reason.trim().length < 5) { setErr('Give a reason (at least 5 characters).'); return; }
    setBusy(true);
    try { await run({ type: 'action.cancel', id: a.id, reason }, 'Action cancelled.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title={`Cancel ${a.ref}?`} onClose={onClose}>
      <Field label="Reason for cancelling" required error={err}><TextArea value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <div className="mt-4 flex gap-2"><Button variant="danger" loading={busy} onClick={go}>Cancel this action</Button><Button onClick={onClose}>Keep it</Button></div>
    </Modal>
  );
}

function ActionFormModal({ open, onClose, inv, edit }: { open: boolean; onClose: () => void; inv: Investigation; edit?: ActionItem }) {
<<<<<<< HEAD
  const { db, user, run } = useApp();
  const [f, setF] = useState({ title: edit?.title ?? '', description: edit?.description ?? '', ownerId: edit?.ownerId ?? '', dueDate: edit?.dueDate ?? addDaysISO(todayISO(), 7), priority: (edit?.priority ?? 'medium') as Priority });
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const owners = db && user ? assignableProfiles(user, db.profiles, edit?.ownerId) : [];
=======
  const { db, run } = useApp();
  const [f, setF] = useState({ title: edit?.title ?? '', description: edit?.description ?? '', ownerId: edit?.ownerId ?? '', dueDate: edit?.dueDate ?? addDaysISO(todayISO(), 7), priority: (edit?.priority ?? 'medium') as Priority });
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const owners = db?.profiles.filter((p) => OWNER_CANDIDATE_ROLES.includes(p.role)) ?? [];
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
  const go = async () => {
    const er: Errors = {};
    req(er, 'title', 'Action title', f.title, 5); req(er, 'description', 'What needs to be done', f.description, 10);
    if (!f.ownerId) er.ownerId = 'Choose who will do this.';
    if (!edit || f.dueDate !== edit.dueDate) futureDate(er, 'dueDate', 'Due date', f.dueDate);
    setErrors(er); setErr('');
    if (hasErrors(er)) return;
    setBusy(true);
    try {
      if (edit) await run({ type: 'action.update', id: edit.id, patch: f }, 'Action updated.');
      else await run({ type: 'action.create', investigationId: inv.id, ...f }, 'Action created and assigned.');
      onClose();
    } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} title={edit ? `Edit ${edit.ref}` : 'Create action'} onClose={onClose} wide>
      <div className="space-y-4">
        <Field label="Action title" required error={errors.title}><TextInput value={f.title} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="What needs to be done" required error={errors.description}><TextArea value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Owner" required error={errors.ownerId}><Select value={f.ownerId} onChange={(e) => set('ownerId', e.target.value)}><option value="">Choose…</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
          <Field label="Due date" required error={errors.dueDate}><TextInput type="date" min={todayISO()} value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} /></Field>
          <Field label="Priority"><Select value={f.priority} onChange={(e) => set('priority', e.target.value)}>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</Select></Field>
        </div>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button variant="primary" loading={busy} onClick={go}>{edit ? 'Save changes' : 'Create action'}</Button><Button onClick={onClose}>Cancel</Button></div>
      </div>
    </Modal>
  );
}
