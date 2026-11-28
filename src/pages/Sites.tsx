import { useMemo, useState } from 'react';
import { CATEGORY_LABEL, CHECKLIST_ANSWER_LABEL, CHECKLIST_TEMPLATE, INDIAN_STATES_UTS, NOT_A_RSA_NOTICE } from '../lib/constants';
import { formatDate } from '../lib/dates';
import { canFileReport, canManageSiteStatus, canRegisterSite, canViewSite } from '../lib/permissions';
import { Link, navigate } from '../lib/router';
import { hasErrors, pastDate, req, type Errors } from '../lib/validate';
import { todayISO } from '../lib/dates';
import type { ChecklistAnswer, ConcernCategory, Site } from '../lib/types';
import { errorText, useApp } from '../store/AppContext';
import { FileList, FileUploader } from '../components/files';
import { nameOf } from '../components/rows';
import { Badge, Button, Card, cx, DemoBadge, EmptyState, Field, KeyValue, LinkButton, Modal, Notice, PageHeader, Section, Select, TextArea, TextInput } from '../components/ui';

const LocationBadge = ({ s }: { s: Site }) => s.lat === null ? <Badge>No coordinates recorded</Badge> : s.locationStatus === 'verified' ? <Badge tone="green">Location verified</Badge> : <Badge tone="amber">Location unverified</Badge>;
const BlackSpotBadge = ({ s }: { s: Site }) => s.blackSpot ? <Badge tone="red">Officially designated black spot</Badge> : <Badge>Black-spot status: not designated</Badge>;

// ------------------------------------------------------------------------------------------------ list
export function Sites() {
  const { db, user } = useApp();
  const [tab, setTab] = useState<'sites' | 'reports'>('sites');
  if (!db || !user) return null;
  const sites = db.sites.filter((s) => canViewSite(db, user, s.id));
  const reports = db.reports.filter((r) => canViewSite(db, user, r.siteId)).sort((a, b) => b.inspectionDate.localeCompare(a.inspectionDate));
  return (
    <>
      <PageHeader title="Sites & Field Reports" subtitle="Register road locations, record what was observed on site, and propose corrective measures."
        actions={canRegisterSite(user) ? <LinkButton href="/sites/new" variant="primary">+ Register a site</LinkButton> : undefined} />
      <div className="mb-4"><Notice tone="warn">{NOT_A_RSA_NOTICE} A location stays <strong>unverified</strong> until a coordinator records how it was checked, and a black-spot designation needs an official reference and document.</Notice></div>
      <div className="mb-4 flex gap-1 border-b border-slate-200" role="tablist">
        {(['sites', 'reports'] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cx('-mb-px border-b-4 px-4 py-2.5 text-base font-semibold', tab === t ? 'border-signal-400 text-ink' : 'border-transparent text-ink-soft hover:text-ink')}>{t === 'sites' ? `Sites (${sites.length})` : `Field reports (${reports.length})`}</button>)}
      </div>
      {tab === 'sites' ? (
        sites.length === 0 ? <EmptyState title="No sites registered" text="Register the road location first, then file a field report against it." action={canRegisterSite(user) ? <LinkButton href="/sites/new" variant="primary">Register a site</LinkButton> : undefined} /> : (
          <div className="grid gap-4 md:grid-cols-2">
            {sites.map((s) => (
              <Card key={s.id} as="article" className="p-5">
                <div className="flex flex-wrap gap-2"><LocationBadge s={s} /><BlackSpotBadge s={s} />{s.isDemo && <DemoBadge />}</div>
                <h3 className="mt-2 font-semibold text-ink">{s.name}</h3>
                <p className="text-sm text-ink-soft">{[s.road, s.district, s.state].filter(Boolean).join(' · ')}</p>
                <p className="mt-1 text-xs text-ink-soft">{db.reports.filter((r) => r.siteId === s.id).length} field report(s)</p>
                <div className="mt-3"><LinkButton href={`/sites/${s.id}`}>Open site</LinkButton></div>
              </Card>))}
          </div>)
      ) : (
        reports.length === 0 ? <EmptyState title="No field reports yet" text="Open a site and choose “File a field report”." /> : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {reports.map((r) => (
              <li key={r.id}><Link to={`/reports/${r.id}`} className="block px-4 py-3 hover:bg-slate-50">
                <div className="flex flex-wrap items-center gap-2"><Badge tone="teal">{CATEGORY_LABEL[r.category]}</Badge><Badge>Field observation</Badge>{r.isDemo && <DemoBadge />}</div>
                <p className="mt-1 font-medium text-ink">{db.sites.find((s) => s.id === r.siteId)?.name}</p>
                <p className="line-clamp-2 text-sm text-ink-soft">{r.concern}</p>
                <p className="mt-0.5 text-xs text-ink-soft">Inspected {formatDate(r.inspectionDate)} by {r.inspectorName}</p></Link></li>))}
          </ul>)
      )}
    </>
  );
}

// ------------------------------------------------------------------------------------------- new site
export function SiteNew() {
  const { user, run } = useApp();
  const [f, setF] = useState({ name: '', road: '', district: '', state: '', lat: '', lng: '' });
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  if (!user) return null;
  if (!canRegisterSite(user)) return <EmptyState title="You cannot register sites" text="Field Inspectors, Coordinators and Administrators can register sites." action={<LinkButton href="/sites">Back</LinkButton>} />;
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Errors = {};
    req(er, 'name', 'Site name', f.name, 3); if (!f.state) er.state = 'Choose the state or UT.';
    const hasLat = f.lat.trim() !== '', hasLng = f.lng.trim() !== '';
    if (hasLat !== hasLng) er.lat = 'Enter both latitude and longitude, or leave both empty.';
    else if (hasLat) {
      const la = Number(f.lat), lo = Number(f.lng);
      if (!Number.isFinite(la) || !Number.isFinite(lo)) er.lat = 'Coordinates must be numbers, for example 15.4909 and 73.8278.';
      else if (la < 6 || la > 38 || lo < 68 || lo > 98) er.lat = 'These coordinates are outside India. Check that latitude and longitude are not swapped.';
    }
    setErrors(er); setErr(''); if (hasErrors(er)) return;
    setBusy(true);
    try {
      const r = await run({ type: 'site.create', name: f.name, road: f.road, district: f.district, state: f.state, lat: hasLat ? Number(f.lat) : null, lng: hasLng ? Number(f.lng) : null }, 'Site registered.');
      navigate(`/sites/${r.id}`);
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };
  return (
    <>
      <p className="mb-3 text-sm"><Link to="/sites" className="text-brand-700">← Sites & Field Reports</Link></p>
      <PageHeader title="Register a site" subtitle="Add a road location. Leave coordinates empty if you do not know them. They are never guessed." />
      <form onSubmit={submit} noValidate className="max-w-2xl space-y-4">
        <Card className="space-y-4 p-5">
          <Field label="Site name" required error={errors.name} hint="For example “School gate on Station Road”."><TextInput value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Road"><TextInput value={f.road} onChange={(e) => set('road', e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="District"><TextInput value={f.district} onChange={(e) => set('district', e.target.value)} /></Field>
            <Field label="State or UT" required error={errors.state}><Select value={f.state} onChange={(e) => set('state', e.target.value)}><option value="">Choose…</option>{INDIAN_STATES_UTS.map((s) => <option key={s}>{s}</option>)}</Select></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Latitude (if known)" error={errors.lat}><TextInput inputMode="decimal" value={f.lat} onChange={(e) => set('lat', e.target.value)} placeholder="e.g. 15.4909" /></Field>
            <Field label="Longitude (if known)"><TextInput inputMode="decimal" value={f.lng} onChange={(e) => set('lng', e.target.value)} placeholder="e.g. 73.8278" /></Field>
          </div>
          <Notice>Coordinates you enter are saved as <strong>unverified</strong>. Official black-spot status can only be recorded later with an official reference and document.</Notice>
        </Card>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button type="submit" variant="primary" loading={busy}>Register site</Button><LinkButton href="/sites">Cancel</LinkButton></div>
      </form>
    </>
  );
}

// ----------------------------------------------------------------------------------------- site detail
export function SiteDetail({ id }: { id: string }) {
  const { db, user } = useApp();
  const [modal, setModal] = useState<null | 'verify' | 'blackspot'>(null);
  if (!db || !user) return null;
  const s = db.sites.find((x) => x.id === id);
  if (!s || !canViewSite(db, user, s.id)) return <EmptyState title="Site not found" action={<LinkButton href="/sites">Back to sites</LinkButton>} />;
  const reports = db.reports.filter((r) => r.siteId === s.id);
  const files = db.files.filter((f) => f.siteId === s.id);
  const cases = db.investigations.filter((i) => i.siteId === s.id);
  const mgr = canManageSiteStatus(user);
  return (
    <>
      <p className="mb-3 text-sm"><Link to="/sites" className="text-brand-700">← Sites & Field Reports</Link></p>
      <PageHeader title={s.name} subtitle={<span className="flex flex-wrap gap-2"><LocationBadge s={s} /><BlackSpotBadge s={s} />{s.isDemo && <DemoBadge />}</span>}
        actions={canFileReport(user) ? <LinkButton href={`/sites/${s.id}/report/new`} variant="primary">File a field report</LinkButton> : undefined} />
      <Card className="mb-6 p-5">
        <KeyValue items={[['Road', s.road], ['District', s.district], ['State or UT', s.state],
          ['Coordinates', s.lat === null ? 'None recorded. Not guessed.' : `${s.lat}, ${s.lng} (${s.locationStatus})`],
          ['Location check', s.locationStatus === 'verified' ? s.locationNote : s.lat === null ? '' : 'Not verified. Coordinates were entered by a user and have not been checked.'],
          ['Registered', `${formatDate(s.createdAt)} by ${nameOf(db, s.createdBy)}`]]} />
        {mgr && s.lat !== null && s.locationStatus === 'unverified' && <div className="mt-4"><Button onClick={() => setModal('verify')}>Mark location as verified…</Button></div>}
      </Card>

      <Section title="Official black-spot status" hint="A black spot is an official designation. It is never worked out or assumed by this app.">
        <Card className="p-5 text-sm">
          {s.blackSpot ? (
            <><Badge tone="red">Officially designated</Badge><p className="mt-2 text-ink">Official reference: <strong>{s.blackSpot.officialReference}</strong></p><p className="text-ink-soft">Recorded {formatDate(s.blackSpot.designatedAt)} by {nameOf(db, s.blackSpot.designatedBy)}.</p>
              <div className="mt-2"><FileList files={files.filter((f) => f.id === s.blackSpot!.documentFileId)} /></div></>
          ) : (
            <><p className="text-ink">Not designated. This site is not a black spot unless an authority has officially designated it.</p>
              {mgr && <div className="mt-3"><Button onClick={() => setModal('blackspot')}>Record an official designation…</Button></div>}</>
          )}
        </Card>
      </Section>

      <Section title="Field reports" action={canFileReport(user) ? <LinkButton href={`/sites/${s.id}/report/new`}>File a field report</LinkButton> : undefined}>
        {reports.length === 0 ? <EmptyState title="No field reports for this site" /> : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {reports.map((r) => <li key={r.id}><Link to={`/reports/${r.id}`} className="block px-4 py-3 hover:bg-slate-50"><Badge tone="teal">{CATEGORY_LABEL[r.category]}</Badge><p className="mt-1 text-sm text-ink">{r.concern}</p><p className="text-xs text-ink-soft">{formatDate(r.inspectionDate)} · {r.inspectorName}</p></Link></li>)}
          </ul>)}
      </Section>
      {cases.length > 0 && <Section title="Investigations at this site"><ul className="space-y-1 text-sm">{cases.map((c) => <li key={c.id}><Link to={`/investigations/${c.id}`} className="text-brand-700">{c.ref}: {c.title}</Link></li>)}</ul></Section>}
      <Section title="Site files" action={canFileReport(user) ? <FileUploader scope={{ siteId: s.id }} purpose="evidence" label="Add site file" /> : undefined}><FileList files={files} empty="No files for this site." /></Section>

      {modal === 'verify' && <VerifyModal s={s} onClose={() => setModal(null)} />}
      {modal === 'blackspot' && <BlackSpotModal s={s} onClose={() => setModal(null)} />}
    </>
  );
}

function VerifyModal({ s, onClose }: { s: Site; onClose: () => void }) {
  const { run } = useApp();
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); setErr(''); try { await run({ type: 'site.verifyLocation', id: s.id, note }, 'Location marked as verified.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); } };
  return (
    <Modal open title="Mark location as verified" onClose={onClose}>
      <Field label="How was the location checked?" required error={err} hint="For example: compared with the official road map, or visited with a GPS device on a date."><TextArea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="mt-4 flex gap-2"><Button variant="primary" loading={busy} onClick={go}>Mark as verified</Button><Button onClick={onClose}>Cancel</Button></div>
    </Modal>
  );
}

function BlackSpotModal({ s, onClose }: { s: Site; onClose: () => void }) {
  const { db, run } = useApp();
  const [ref, setRef] = useState(''); const [docId, setDocId] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const docs = db?.files.filter((f) => f.siteId === s.id && f.purpose === 'official_document') ?? [];
  const go = async () => {
    if (ref.trim().length < 5) { setErr('Enter the official reference (at least 5 characters).'); return; }
    if (!docId) { setErr('Upload and select the official supporting document.'); return; }
    setBusy(true); setErr('');
    try { await run({ type: 'site.recordBlackSpot', id: s.id, officialReference: ref, documentFileId: docId }, 'Official designation recorded.'); onClose(); } catch (e) { setErr(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <Modal open title="Record an official black-spot designation" onClose={onClose} wide>
      <div className="space-y-4">
        <Notice tone="warn">Only record this if an authority has officially designated the site. You need the official reference and the supporting document.</Notice>
        <Field label="Official reference" required hint="Notification or order number, issuing authority and date."><TextInput value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
        <div>
          <p className="mb-1 text-sm font-medium text-ink">Supporting document <span className="text-red-600" aria-hidden>*</span></p>
          {docs.length > 0 && <div className="mb-2 space-y-1 text-sm">{docs.map((d) => <label key={d.id} className="flex items-center gap-2"><input type="radio" name="doc" checked={docId === d.id} onChange={() => setDocId(d.id)} /> {d.name}</label>)}</div>}
          <FileUploader scope={{ siteId: s.id }} purpose="official_document" label="Upload official document" />
        </div>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button variant="primary" loading={busy} onClick={go}>Record designation</Button><Button onClick={onClose}>Cancel</Button></div>
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------------------------------ new report
export function ReportNew({ siteId }: { siteId: string }) {
  const { db, user, run, repo, notify, refresh } = useApp();
  const [f, setF] = useState({ category: '' as ConcernCategory | '', concern: '', inspectionDate: todayISO(), inspectorName: user?.role === 'inspector' ? user.name : '', proposedMeasures: '' });
  const [answers, setAnswers] = useState<Record<string, { answer: ChecklistAnswer; comment: string }>>(() => Object.fromEntries(CHECKLIST_TEMPLATE.map((c) => [c.key, { answer: 'not_checked' as ChecklistAnswer, comment: '' }])));
  const [photos, setPhotos] = useState<File[]>([]);
  const [errors, setErrors] = useState<Errors>({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const site = db?.sites.find((s) => s.id === siteId);
  const inspectors = useMemo(() => db?.profiles.filter((p) => ['inspector', 'coordinator', 'admin'].includes(p.role)) ?? [], [db]);
  if (!db || !user) return null;
  if (!site) return <EmptyState title="Site not found" action={<LinkButton href="/sites">Back to sites</LinkButton>} />;
  if (!canFileReport(user)) return <EmptyState title="You cannot file field reports" text="Field Inspectors, Coordinators and Administrators can." action={<LinkButton href={`/sites/${site.id}`}>Back to site</LinkButton>} />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Errors = {};
    if (!f.category) er.category = 'Choose the type of concern.';
    req(er, 'concern', 'Description of the concern', f.concern, 10); pastDate(er, 'inspectionDate', 'Inspection date', f.inspectionDate); req(er, 'inspectorName', 'Inspector', f.inspectorName, 2);
    setErrors(er); setErr(''); if (hasErrors(er)) return;
    setBusy(true);
    try {
      const insp = inspectors.find((p) => p.name === f.inspectorName);
      const r = await run({
        type: 'report.create', siteId: site.id, category: f.category as ConcernCategory, concern: f.concern, inspectionDate: f.inspectionDate,
        inspectorId: insp?.id ?? '', inspectorName: f.inspectorName, proposedMeasures: f.proposedMeasures,
        checklist: CHECKLIST_TEMPLATE.map((c) => ({ key: c.key, label: c.label, answer: answers[c.key].answer, comment: answers[c.key].comment })),
      }, 'Field report saved.');
      for (const p of photos) {
        try { await repo.uploadFile(user, p, { reportId: r.id, siteId: site.id, purpose: 'photo' }); } catch (x) { notify('error', `Photo "${p.name}" was not saved: ${errorText(x)}`); }
      }
      await refresh();
      navigate(`/reports/${r.id}`);
    } catch (x) { setErr(errorText(x)); } finally { setBusy(false); }
  };

  return (
    <>
      <p className="mb-3 text-sm"><Link to={`/sites/${site.id}`} className="text-brand-700">← {site.name}</Link></p>
      <PageHeader title="File a field report" subtitle={`Site: ${site.name}`} />
      <div className="mb-4"><Notice tone="warn">{NOT_A_RSA_NOTICE}</Notice></div>
      <form onSubmit={submit} noValidate className="max-w-3xl space-y-6">
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold text-ink">The concern</h2>
          <Field label="Concern category" required error={errors.category}><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ConcernCategory })}><option value="">Choose…</option>{(Object.keys(CATEGORY_LABEL) as ConcernCategory[]).map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</Select></Field>
          <Field label="What did you observe?" required error={errors.concern} hint="Describe what you saw. Do not state a cause unless you have confirmed it."><TextArea value={f.concern} onChange={(e) => setF({ ...f, concern: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Inspection date" required error={errors.inspectionDate}><TextInput type="date" max={todayISO()} value={f.inspectionDate} onChange={(e) => setF({ ...f, inspectionDate: e.target.value })} /></Field>
            <Field label="Inspector" required error={errors.inspectorName}><TextInput list="inspectors" value={f.inspectorName} onChange={(e) => setF({ ...f, inspectorName: e.target.value })} /><datalist id="inspectors">{inspectors.map((p) => <option key={p.id} value={p.name} />)}</datalist></Field>
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold text-ink">Observation checklist</h2>
          <p className="mb-3 text-sm text-ink-soft">Answer each item. Use “Not checked” if you did not look.</p>
          <div className="divide-y divide-slate-100">
            {CHECKLIST_TEMPLATE.map((c) => (
              <fieldset key={c.key} className="py-3"><legend className="text-sm font-medium text-ink">{c.label}</legend>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                  {(Object.keys(CHECKLIST_ANSWER_LABEL) as ChecklistAnswer[]).map((a) => (
                    <label key={a} className="flex items-center gap-1.5"><input type="radio" name={`c-${c.key}`} checked={answers[c.key].answer === a} onChange={() => setAnswers({ ...answers, [c.key]: { ...answers[c.key], answer: a } })} />{CHECKLIST_ANSWER_LABEL[a]}</label>))}
                </div>
                <TextInput className="mt-2" placeholder="Comment (optional)" aria-label={`Comment: ${c.label}`} value={answers[c.key].comment} onChange={(e) => setAnswers({ ...answers, [c.key]: { ...answers[c.key], comment: e.target.value } })} />
              </fieldset>))}
          </div>
        </Card>
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold text-ink">Proposed corrective measures and photographs</h2>
          <Field label="Proposed corrective measures" hint="What you suggest should be done. This is a proposal only."><TextArea value={f.proposedMeasures} onChange={(e) => setF({ ...f, proposedMeasures: e.target.value })} /></Field>
          <Field label="Photographs" hint="JPG, PNG or WebP. Saved privately with the report."><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => setPhotos(Array.from(e.target.files ?? []))} className="block text-sm" /></Field>
          {photos.length > 0 && <p className="text-xs text-ink-soft">{photos.length} photo(s) will be saved with the report.</p>}
        </Card>
        {err && <Notice tone="error">{err}</Notice>}
        <div className="flex gap-2"><Button type="submit" variant="primary" loading={busy}>Save field report</Button><LinkButton href={`/sites/${site.id}`}>Cancel</LinkButton></div>
      </form>
    </>
  );
}

// ---------------------------------------------------------------------------------------- report detail
export function ReportDetail({ id }: { id: string }) {
  const { db, user } = useApp();
  if (!db || !user) return null;
  const r = db.reports.find((x) => x.id === id);
  const site = db.sites.find((s) => s.id === r?.siteId);
  if (!r || !site || !canViewSite(db, user, site.id)) return <EmptyState title="Report not found" action={<LinkButton href="/sites">Back</LinkButton>} />;
  const photos = db.files.filter((f) => f.reportId === r.id);
  const inv = db.investigations.find((i) => i.id === r.investigationId);
  return (
    <>
      <p className="no-print mb-3 text-sm"><Link to={`/sites/${site.id}`} className="text-brand-700">← {site.name}</Link></p>
      <PageHeader title={`Field report: ${CATEGORY_LABEL[r.category]}`} subtitle={<span className="flex flex-wrap gap-2"><Badge>Field observation</Badge><LocationBadge s={site} />{r.isDemo && <DemoBadge />}</span>}
        actions={<><Button onClick={() => window.print()}>Print</Button>{inv ? <LinkButton href={`/investigations/${inv.id}`}>Open case {inv.ref}</LinkButton> : user.role === 'admin' || user.role === 'coordinator' ? <LinkButton href={`/investigations/new?report=${r.id}`} variant="primary">Create investigation from this report</LinkButton> : null}</>} />
      <div className="mb-4"><Notice tone="warn">{NOT_A_RSA_NOTICE}</Notice></div>
      <Card className="mb-6 p-5"><KeyValue items={[['Site', site.name], ['Inspection date', formatDate(r.inspectionDate)], ['Inspector', r.inspectorName], ['Filed', `${formatDate(r.createdAt)} by ${nameOf(db, r.createdBy)}`]]} /><p className="mt-4 whitespace-pre-line text-sm text-ink">{r.concern}</p></Card>
      <Section title="Observation checklist">
        <Card className="overflow-x-auto p-0"><table className="w-full min-w-[30rem] text-sm"><thead><tr className="border-b border-slate-200 text-left text-xs text-ink-soft"><th className="px-4 py-2 font-medium">Item</th><th className="px-4 py-2 font-medium">Answer</th><th className="px-4 py-2 font-medium">Comment</th></tr></thead>
          <tbody>{r.checklist.map((c) => <tr key={c.key} className="border-b border-slate-100"><td className="px-4 py-2">{CHECKLIST_TEMPLATE.find((t) => t.key === c.key)?.label ?? c.label}</td><td className="px-4 py-2"><Badge tone={c.answer === 'yes' ? 'green' : c.answer === 'no' ? 'red' : 'slate'}>{CHECKLIST_ANSWER_LABEL[c.answer]}</Badge></td><td className="px-4 py-2 text-ink-soft">{c.comment}</td></tr>)}</tbody></table></Card>
      </Section>
      <Section title="Proposed corrective measures"><Card className="p-5 text-sm text-ink">{r.proposedMeasures || <span className="text-ink-soft">None proposed.</span>}</Card></Section>
      <Section title="Photographs and files" action={canFileReport(user) ? <FileUploader scope={{ reportId: r.id, siteId: site.id }} purpose="photo" label="Add photograph" accept="image/jpeg,image/png,image/webp" /> : undefined}><FileList files={photos} empty="No photographs." /></Section>
    </>
  );
}
