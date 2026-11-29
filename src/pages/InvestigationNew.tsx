import { useMemo, useState } from 'react';
import { INDIAN_STATES_UTS, NOT_CAUSAL_NOTICE, PRIORITIES, PRIORITY_LABEL, ROLE_LABEL } from '../lib/constants';
import { addDaysISO, todayISO } from '../lib/dates';
import { getLead, LEADS, leadToSnapshot } from '../lib/leads';
<<<<<<< HEAD
import { canCreateInvestigation, assignableProfiles } from '../lib/permissions';
=======
import { canCreateInvestigation, OWNER_CANDIDATE_ROLES } from '../lib/permissions';
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
import { Link, navigate, useRoute } from '../lib/router';
import { futureDate, hasErrors, req, type Errors } from '../lib/validate';
import type { Priority } from '../lib/types';
import { errorText, useApp } from '../store/AppContext';
import { Button, Card, EmptyState, Field, LinkButton, Notice, PageHeader, Select, TextArea, TextInput } from '../components/ui';

export function InvestigationNew() {
  const { db, user, run } = useApp();
  const { query } = useRoute();
  const initialLead = getLead(query.get('lead'));
  const initialSite = query.get('site') ?? '';
  const report = db?.reports.find((r) => r.id === query.get('report'));
  const site = db?.sites.find((s) => s.id === (report?.siteId ?? initialSite));
  const [source, setSource] = useState<'evidence_lead' | 'manual'>(initialLead ? 'evidence_lead' : 'manual');
  const [leadId, setLeadId] = useState(initialLead?.id ?? '');
  const lead = getLead(leadId);
  const [f, setF] = useState(() => ({
    title: initialLead ? `Verify: ${initialLead.title}`.slice(0, 160) : report ? `Concern at ${site?.name ?? 'site'}` : '',
    description: initialLead ? `Created from evidence lead ${initialLead.id}. Reported data: ${initialLead.observed.evidence}` : report ? report.concern : '',
    question: initialLead?.verificationQuestion ?? '',
    whyVerify: initialLead?.interpretation ?? '',
    state: initialLead?.state ?? site?.state ?? '', district: site?.district ?? '', locationText: site ? `${site.name}${site.road ? ', ' + site.road : ''}` : (initialLead ? initialLead.geography : ''),
    ownerId: '', priority: 'medium' as Priority, priorityReason: '', dueDate: addDaysISO(todayISO(), 14),
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
<<<<<<< HEAD
  const owners = useMemo(() => (db && user ? assignableProfiles(user, db.profiles) : []), [db, user]);
=======
  const owners = useMemo(() => db?.profiles.filter((p) => OWNER_CANDIDATE_ROLES.includes(p.role)) ?? [], [db]);
>>>>>>> 8a3d709648c50fa255ca2816351dc93cb88dbec6
  if (!db || !user) return null;
  if (!canCreateInvestigation(user)) return <EmptyState title="You cannot create investigations" text="Only a Coordinator or Administrator can open a case. Tell your coordinator about this concern, or file a field report." action={<LinkButton href="/sites">Go to Sites & Field Reports</LinkButton>} />;

  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const pickLead = (id: string) => {
    setLeadId(id);
    const l = getLead(id);
    if (l) setF((p) => ({ ...p, title: `Verify: ${l.title}`.slice(0, 160), description: `Created from evidence lead ${l.id}. Reported data: ${l.observed.evidence}`, question: l.verificationQuestion, whyVerify: l.interpretation, state: l.state ?? p.state, locationText: l.geography }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Errors = {};
    if (source === 'evidence_lead' && !lead) er.lead = 'Choose the evidence lead this case starts from.';
    req(er, 'title', 'Title', f.title, 5);
    req(er, 'description', 'Description', f.description, 10);
    req(er, 'question', 'Investigation question', f.question, 10);
    req(er, 'whyVerify', 'Why further verification is required', f.whyVerify, 10);
    if (!f.ownerId) er.ownerId = 'Choose who is responsible for this case.';
    req(er, 'priorityReason', 'Reason for the priority', f.priorityReason, 5);
    futureDate(er, 'dueDate', 'Due date', f.dueDate);
    setErrors(er); setFormError('');
    if (hasErrors(er)) { document.querySelector<HTMLElement>('[role=alert]')?.scrollIntoView({ block: 'center' }); return; }
    setBusy(true);
    try {
      const r = await run({
        type: 'investigation.create', ...f, origin: source === 'evidence_lead' ? 'evidence_lead' : report ? 'field_report' : 'manual',
        leadSnapshot: source === 'evidence_lead' && lead ? leadToSnapshot(lead) : null, siteId: site?.id ?? null, fieldReportId: report?.id ?? null,
      }, 'Investigation created and assigned.');
      navigate(`/investigations/${r.id}`);
    } catch (err) { setFormError(errorText(err)); } finally { setBusy(false); }
  };

  return (
    <>
      <p className="mb-3 text-sm"><Link to="/investigations" className="text-brand-700">← Investigations</Link></p>
      <PageHeader title="Create investigation" subtitle="Say what needs to be checked, who is responsible and by when." />
      <form onSubmit={submit} noValidate className="space-y-6">
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold text-ink">1. Where does this case start?</h2>
          <div className="flex flex-wrap gap-4 text-sm" role="radiogroup" aria-label="Case source">
            <label className="flex items-center gap-2"><input type="radio" name="source" checked={source === 'evidence_lead'} onChange={() => setSource('evidence_lead')} /> From an evidence lead</label>
            <label className="flex items-center gap-2"><input type="radio" name="source" checked={source === 'manual'} onChange={() => setSource('manual')} /> A concern reported to me{report || site ? ' (from a field report)' : ''}</label>
          </div>
          {source === 'evidence_lead' && (
            <Field label="Evidence lead" required error={errors.lead}>
              <Select value={leadId} onChange={(e) => pickLead(e.target.value)}><option value="">Choose a lead…</option>{LEADS.filter((l) => l.kind === 'investigate').map((l) => <option key={l.id} value={l.id}>{l.title.slice(0, 90)}</option>)}</Select>
            </Field>
          )}
          {source === 'evidence_lead' && lead && db.investigations.some((i) => i.leadId === lead.id && i.status !== 'closed') && (
            <Notice tone="warn" title="An open case already exists for this lead">
              {db.investigations.filter((i) => i.leadId === lead.id && i.status !== 'closed').map((i) => <Link key={i.id} to={`/investigations/${i.id}`} className="mr-3 font-medium underline">{i.ref}</Link>)}
              Check it before opening another. You can still continue if this is a separate question.
            </Notice>
          )}
          {source === 'evidence_lead' && lead && (
            <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium text-ink">Observed: {lead.observed.evidence}</p><p className="mt-1 text-xs text-ink-soft">{NOT_CAUSAL_NOTICE} A copy of this evidence is saved with the case.</p></div>
          )}
          {(site || report) && source === 'manual' && <Notice>Linked to site <strong>{site?.name}</strong>{report ? ' and its field report' : ''}. Location is copied from the site and is not verified unless the site says so.</Notice>}
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-semibold text-ink">2. The investigation</h2>
          <Field label="Title" required error={errors.title}><TextInput value={f.title} onChange={(e) => set('title', e.target.value)} maxLength={160} /></Field>
          <Field label="Description" required error={errors.description} hint="What was reported or observed."><TextArea value={f.description} onChange={(e) => set('description', e.target.value)} /></Field>
          <Field label="Investigation question" required error={errors.question} hint="The one thing this case must answer."><TextArea rows={2} value={f.question} onChange={(e) => set('question', e.target.value)} /></Field>
          <Field label="Why further verification is required" required error={errors.whyVerify} hint="State this as something to check, not as a cause."><TextArea rows={2} value={f.whyVerify} onChange={(e) => set('whyVerify', e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="State or UT" hint="If known">
              <Select value={f.state} onChange={(e) => set('state', e.target.value)}><option value="">Not known</option>{INDIAN_STATES_UTS.map((s) => <option key={s}>{s}</option>)}</Select>
            </Field>
            <Field label="District" hint="If known"><TextInput value={f.district} onChange={(e) => set('district', e.target.value)} /></Field>
            <Field label="Place or road" hint="If known. No coordinates are invented."><TextInput value={f.locationText} onChange={(e) => set('locationText', e.target.value)} /></Field>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-semibold text-ink">3. Responsibility and deadline</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Responsible owner" required error={errors.ownerId}>
              <Select value={f.ownerId} onChange={(e) => set('ownerId', e.target.value)}><option value="">Choose a person…</option>{owners.map((o) => <option key={o.id} value={o.id}>{o.name} · {ROLE_LABEL[o.role]}</option>)}</Select>
            </Field>
            <Field label="Due date" required error={errors.dueDate}><TextInput type="date" min={todayISO()} value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} /></Field>
            <Field label="Priority" required><Select value={f.priority} onChange={(e) => set('priority', e.target.value)}>{PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</Select></Field>
            <Field label="Reason for this priority" required error={errors.priorityReason}><TextInput value={f.priorityReason} onChange={(e) => set('priorityReason', e.target.value)} /></Field>
          </div>
          <p className="text-xs text-ink-soft">Verifiers cannot own a case. They stay independent so they can verify the work.</p>
        </Card>

        {formError && <Notice tone="error">{formError}</Notice>}
        <div className="flex flex-wrap gap-2"><Button type="submit" variant="primary" loading={busy}>Create investigation</Button><LinkButton href="/investigations">Cancel</LinkButton></div>
      </form>
    </>
  );
}
