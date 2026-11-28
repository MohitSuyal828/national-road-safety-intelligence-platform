import { useMemo, useState } from 'react';
import { NOT_CAUSAL_NOTICE } from '../lib/constants';
import { LEAD_CATEGORIES, LEADS, SOURCE_META, getLead, type Lead } from '../lib/leads';
import { canCreateInvestigation } from '../lib/permissions';
import { Link, navigate, useRoute } from '../lib/router';
import { StateIndicators } from '../components/StateIndicators';
import { useApp } from '../store/AppContext';
import { Badge, Card, cx, EmptyState, Icon, KeyValue, LinkButton, Notice, PageHeader, Section, TextInput } from '../components/ui';

const confTone = (c: string) => (/^High/i.test(c) ? 'green' : /Low|UNRESOLVED/i.test(c) ? 'amber' : 'blue') as 'green' | 'amber' | 'blue';

function Labelled({ kind, children }: { kind: 'observed' | 'interpretation' | 'check'; children: React.ReactNode }) {
  const m = {
    observed: ['Observed in the data', 'border-l-brand-600', 'text-brand-800'],
    interpretation: ['Interpretation (a hypothesis, not a finding)', 'border-l-amber-500', 'text-amber-900'],
    check: ['Suggested check', 'border-l-slate-400', 'text-ink-soft'],
  }[kind];
  return <div className={cx('border-l-4 pl-3', m[1])}><p className={cx('text-xs font-semibold', m[2])}>{m[0]}</p><div className="mt-0.5 text-sm text-ink">{children}</div></div>;
}

/** Bars for one reported series. A year with no reported value is a dashed empty slot, never a zero bar. */
function Spark({ label, values, years }: { label: string; values: (number | null)[]; years: number[] }) {
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  const first = values.findIndex((v, i) => v != null && years[i] >= 2021);
  const last = values.length - 1 - [...values].reverse().findIndex((v) => v != null);
  const change = first >= 0 && last > first && values[first]! > 0 ? ((values[last]! - values[first]!) / values[first]!) * 100 : null;
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2"><span className="text-xs font-semibold text-ink-soft">{label}</span>
        {change != null && <span className={cx('num flex items-center gap-0.5 text-2xl', change > 0 ? 'text-red-600' : label === 'Deaths' ? 'text-emerald-600' : 'text-ink')}><Icon name={change > 0 ? 'arrowUp' : 'arrowDown'} className="h-4 w-4" /><span aria-label={`${label} changed ${change.toFixed(0)} percent from ${years[first]} to ${years[last]}`}>{Math.abs(change).toFixed(0)}%</span></span>}</div>
      <div className="mt-1 flex h-12 items-end gap-1" aria-hidden>
        {values.map((v, i) => v == null
          ? <span key={i} className="h-3 flex-1 rounded-sm border border-dashed border-slate-300" />
          : <span key={i} className="bar-rise flex-1 rounded-sm bg-asphalt-800" style={{ height: `${Math.max(8, (v / max) * 100)}%`, opacity: i === values.length - 1 ? 1 : 0.35 + (i / values.length) * 0.4 }} />)}
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-slate-400" aria-hidden><span>{years[0]}</span><span>{years[years.length - 1]}</span></div>
    </div>
  );
}

export function Leads() {
  const { db, user } = useApp();
  const { query } = useRoute();
  const view = query.get('view') === 'states' ? 'states' : 'leads';
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [ctx, setCtx] = useState(false);
  const shown = useMemo(() => LEADS.filter((l) =>
    (ctx || l.kind === 'investigate') && (cat === 'all' || l.category === cat) &&
    (q.trim() === '' || `${l.title} ${l.geography} ${l.observed.evidence}`.toLowerCase().includes(q.trim().toLowerCase()))), [cat, q, ctx]);
  if (!db || !user) return null;
  const canCreate = canCreateInvestigation(user);
  const counts = (id: string) => db.investigations.filter((i) => i.leadId === id).length;

  return (
    <>
      <PageHeader title="Evidence Leads" subtitle="Patterns found in the validated national road-accident data that deserve a closer look. Each one separates what the data shows, what it might mean, and what to check." />
      <div className="mb-5 flex gap-1 border-b border-slate-200" role="tablist">
        {([['leads', 'Evidence leads'], ['states', 'State indicators']] as const).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={view === k} onClick={() => navigate(k === 'leads' ? '/leads' : '/leads?view=states')}
            className={cx('-mb-px border-b-4 px-4 py-2.5 text-base font-semibold', view === k ? 'border-signal-400 text-ink' : 'border-transparent text-ink-soft hover:text-ink')}>{label}</button>))}
      </div>
      {view === 'states' ? <StateIndicators /> : <>
      <div className="mb-5"><Notice>{NOT_CAUSAL_NOTICE} Every lead is built from the processed files of the supplied analysis project, and none of them identifies a location or a cause.</Notice></div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <TextInput className="sm:max-w-xs" placeholder="Search leads or states…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search evidence leads" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by topic">
          {['all', ...LEAD_CATEGORIES].map((c) => (
            <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c}
              className={cx('rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset', cat === c ? 'bg-asphalt-800 text-white ring-asphalt-800' : 'bg-white text-ink-soft ring-slate-300 hover:bg-slate-50')}>{c === 'all' ? 'All topics' : c}</button>
          ))}
        </div>
        <label className="flex shrink-0 items-center gap-2 whitespace-nowrap text-sm text-ink-soft sm:ml-auto"><input type="checkbox" checked={ctx} onChange={(e) => setCtx(e.target.checked)} /> Include background context</label>
      </div>

      {shown.length === 0 ? <EmptyState title="No leads match" text="Try a different topic or clear the search." /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((l) => <LeadCard key={l.id} lead={l} cases={counts(l.id)} canCreate={canCreate} />)}
        </div>
      )}
      <p className="mt-8 text-xs text-ink-soft">{LEADS.length} leads from {SOURCE_META.package}. Source files and checksums are listed on each lead.</p>
      </>}
    </>
  );
}

function LeadCard({ lead: l, cases, canCreate }: { lead: Lead; cases: number; canCreate: boolean }) {
  const ser = l.observed.series;
  return (
    <Card as="article" className="relative flex flex-col overflow-hidden p-5">
      <span className={cx('absolute inset-y-0 left-0 w-1.5', l.kind === 'context' ? 'bg-slate-300' : 'bg-signal-400')} aria-hidden />
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="teal">{l.category}</Badge>
        <Badge>{l.geography.length > 34 ? 'See lead' : l.geography}</Badge>
        {l.kind === 'context' && <Badge tone="slate">Background</Badge>}
        {cases > 0 && <Badge tone="green" dot>{cases} case{cases > 1 ? 's' : ''} opened</Badge>}
      </div>
      <h3 className="mt-3 font-display text-2xl font-semibold leading-tight text-ink">{l.title}</h3>
      {ser && ser.length > 1 && (
        <div className="mt-4 flex gap-5 rounded-xl bg-slate-50 p-3">
          <Spark label="Accidents" values={ser.map((p) => p.accidents)} years={ser.map((p) => p.year)} />
          <Spark label="Deaths" values={ser.map((p) => p.deaths)} years={ser.map((p) => p.year)} />
        </div>
      )}
      <div className="mt-4"><Labelled kind="observed"><span className="line-clamp-2">{l.observed.evidence}</span></Labelled></div>
      <details className="group mt-3 text-sm">
        <summary className="cursor-pointer select-none font-semibold text-brand-700 marker:content-none">Why look at this? <span className="inline-block transition group-open:rotate-90" aria-hidden>›</span></summary>
        <div className="mt-2 space-y-3">
          <Labelled kind="interpretation"><span>{l.interpretation}</span></Labelled>
          <Labelled kind="check">{l.verificationQuestion}</Labelled>
        </div>
      </details>
      <div className="mt-4 flex items-center gap-2"><Badge tone={confTone(l.confidence.label)} dot className="max-w-full truncate">{l.confidence.label.split(/[;(]/)[0].trim()}</Badge></div>
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <LinkButton href={`/leads/${l.id}`}>View evidence</LinkButton>
        {canCreate && <LinkButton href={`/investigations/new?lead=${l.id}`} variant="primary">Create investigation</LinkButton>}
      </div>
    </Card>
  );
}

export function LeadDetail({ id }: { id: string }) {
  const { db, user } = useApp();
  const l = getLead(id);
  if (!db || !user) return null;
  if (!l) return <EmptyState title="Evidence lead not found" action={<LinkButton href="/leads">Back to evidence leads</LinkButton>} />;
  const cases = db.investigations.filter((i) => i.leadId === l.id);
  const canCreate = canCreateInvestigation(user);

  return (
    <>
      <p className="mb-3 text-sm"><Link to="/leads" className="text-brand-700">← Evidence Leads</Link></p>
      <PageHeader title={l.title}
        subtitle={<span className="flex flex-wrap gap-2"><Badge tone="teal">{l.category}</Badge><Badge>{l.geography}</Badge><Badge>{l.period}</Badge><Badge tone="slate">{l.id}</Badge></span>}
        actions={canCreate ? <LinkButton href={`/investigations/new?lead=${l.id}`} variant="primary">Create investigation from this lead</LinkButton> : undefined} />
      {!canCreate && <div className="mb-5"><Notice>Only a Coordinator or Administrator can open an investigation. You can still read the evidence and tell your coordinator about it.</Notice></div>}
      <div className="mb-6"><Notice tone="warn" title="Read this first">{NOT_CAUSAL_NOTICE} The three coloured blocks below keep what was observed apart from what it might mean and what to do next.</Notice></div>

      <Section title="1. What was observed" hint="Taken directly from the source data. Nothing here is interpretation.">
        <Card className="border-l-4 border-l-brand-600 p-5">
          <p className="text-base font-medium text-ink">{l.observed.evidence}</p>
          {l.observed.series && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[22rem] text-sm">
                <caption className="mb-1 text-left text-xs text-ink-soft">Reported counts for {l.state}, by year (source: state accident and fatality files)</caption>
                <thead><tr className="border-b border-slate-200 text-left text-xs text-ink-soft"><th className="py-1.5 pr-4 font-medium">Year</th><th className="py-1.5 pr-4 text-right font-medium">Reported accidents</th><th className="py-1.5 text-right font-medium">Reported deaths</th></tr></thead>
                <tbody>{l.observed.series.map((p) => (
                  <tr key={p.year} className="border-b border-slate-100"><td className="py-1.5 pr-4">{p.year}</td><td className="py-1.5 pr-4 text-right tabular-nums">{p.accidents?.toLocaleString('en-US') ?? 'not reported'}</td><td className="py-1.5 text-right tabular-nums">{p.deaths?.toLocaleString('en-US') ?? 'not reported'}</td></tr>))}
                </tbody>
              </table>
            </div>
          )}
          <div className="mt-4"><p className="text-xs font-medium uppercase tracking-wide text-ink-soft">How it was calculated</p><p className="mt-0.5 break-words text-sm text-ink">{l.observed.calculation}</p></div>
        </Card>
      </Section>

      <Section title="2. Why it deserves examination" hint="Interpretation. This is a hypothesis to test and not a finding.">
        <Card className="border-l-4 border-l-amber-500 p-5 text-sm text-ink">{l.interpretation}</Card>
      </Section>

      <Section title="3. What this evidence cannot establish">
        <Card className="p-5 text-sm text-ink">{l.cannotEstablish}<p className="mt-3 text-ink-soft">The aggregate data used here cannot show precise junction-level risk or the cause of any accident.</p></Card>
      </Section>

      <Section title="4. Suggested verification" hint="Recommendation.">
        <Card className="border-l-4 border-l-slate-400 p-5">
          <KeyValue items={[['Verification question', l.verificationQuestion], ['Suggested next step', l.recommendation], ['Intended use', l.decisionUse]]} />
        </Card>
      </Section>

      <Section title="5. Data confidence and validation">
        <Card className="p-5">
          <p className="text-sm"><Badge tone={confTone(l.confidence.label)}>Confidence</Badge> <span className="ml-1">{l.confidence.label}</span></p>
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {l.confidence.checks.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-start sm:gap-3">
                <Badge tone={c.status === 'PASS' ? 'green' : c.status === 'FAIL' ? 'red' : 'amber'} className="self-start">{c.id} · {c.status}</Badge>
                <span><span className="font-medium text-ink">{c.check}.</span> <span className="break-words text-ink-soft">{c.result}</span></span>
              </li>))}
          </ul>
        </Card>
      </Section>

      <Section title="6. Supporting source">
        <Card className="p-5 text-sm">
          <ul className="space-y-3">
            {l.sources.map((s) => (
              <li key={s.file}><p className="font-medium text-ink">{s.file}</p><p className="text-ink-soft">{s.reportTable}</p><p className="text-xs text-ink-soft">{s.provenance}{s.hashConfirmed ? ' File hash matches the catalogue copy.' : ''}</p></li>))}
          </ul>
          <p className="mt-4 text-xs text-ink-soft">Derived from {l.origin} in {SOURCE_META.package}. Sources are catalogue-attributed and have not been independently verified against the primary government site.</p>
        </Card>
      </Section>

      {cases.length > 0 && (
        <Section title="Investigations opened from this lead">
          <ul className="space-y-2">{cases.map((c) => <li key={c.id}><Link to={`/investigations/${c.id}`} className="text-sm font-medium text-brand-700">{c.ref}: {c.title}</Link></li>)}</ul>
        </Section>
      )}
      {canCreate && <div><button onClick={() => navigate(`/investigations/new?lead=${l.id}`)} className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700">Create investigation from this lead</button></div>}
    </>
  );
}
