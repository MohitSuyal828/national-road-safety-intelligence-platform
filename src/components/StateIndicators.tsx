import { Fragment, useMemo, useState } from 'react';
import { INDICATORS, diverges, latest, n0, pct, type StateInd } from '../lib/indicators';
import { LEADS } from '../lib/leads';
import { canCreateInvestigation } from '../lib/permissions';
import { useApp } from '../store/AppContext';
import { Badge, Card, cx, Icon, LinkButton, Notice, Section, TextInput } from './ui';

type SortKey = 'name' | 'deaths' | 'rate' | 'chgD' | 'chgA' | 'rank';
const COLS: [SortKey, string, string][] = [
  ['name', 'State / UT', 'text-left'], ['deaths', 'Reported deaths 2024', 'text-right'], ['rate', 'Deaths per 100,000 people (2024)', 'text-right'],
  ['chgD', 'Change in deaths 2021 to 2024', 'text-right'], ['chgA', 'Change in accidents 2021 to 2024', 'text-right'], ['rank', 'Screening rank (of 36)', 'text-right'],
];

function value(s: StateInd, k: SortKey): number | string {
  const l = latest(s);
  switch (k) {
    case 'name': return s.name;
    case 'deaths': return l?.deaths ?? -1;
    case 'rate': return l?.deathsPer100k ?? -1;
    case 'chgD': return s.chgDeaths2021to2024 ?? -1e9;
    case 'chgA': return s.chgAccidents2021to2024 ?? -1e9;
    case 'rank': return s.rank ?? 999;
  }
}

function Change({ v, deaths }: { v: number | null; deaths?: boolean }) {
  if (v == null) return <span className="text-slate-400">n/a</span>;
  const up = v > 0;
  return <span className={cx('inline-flex items-center justify-end gap-0.5 font-semibold', up ? 'text-red-600' : deaths ? 'text-emerald-600' : 'text-ink')}><Icon name={up ? 'arrowUp' : 'arrowDown'} className="h-3.5 w-3.5" />{pct(v)}</span>;
}

function NationalBars({ title, values }: { title: string; values: { year: number; v: number }[] }) {
  const max = Math.max(...values.map((x) => x.v));
  return (
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-ink">{title}</p>
      <div className="mt-2 flex h-36 items-end gap-2" role="img" aria-label={`${title}: ${values.map((x) => `${x.year} ${n0(x.v)}`).join(', ')}`}>
        {values.map((x, i) => (
          <div key={x.year} className="flex h-full flex-1 flex-col justify-end text-center">
            <span className="num mb-1 text-sm text-ink">{n0(x.v)}</span>
            <span className="bar-rise rounded-t-md" style={{ height: `${(x.v / max) * 78}%`, background: i === values.length - 1 ? '#ffc20e' : '#0e1726', animationDelay: `${i * 70}ms` }} />
            <span className="mt-1 text-xs text-ink-soft">{x.year}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StateIndicators() {
  const { user } = useApp();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'rate', dir: -1 });
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(() => {
    const f = INDICATORS.states.filter((s) => s.name.toLowerCase().includes(q.trim().toLowerCase()));
    return [...f].sort((a, b) => {
      const x = value(a, sort.k), y = value(b, sort.k);
      return (typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)) * sort.dir;
    });
  }, [q, sort]);
  const nat = INDICATORS.national;
  const maxRate = Math.max(1, ...INDICATORS.states.map((x) => latest(x)?.deathsPer100k ?? 0));
  const canCreate = !!user && canCreateInvestigation(user);

  return (
    <>
      <div className="mb-5"><Notice tone="warn" title="How to read these numbers">
        Counts are <strong>reported</strong> figures. Each state registers accidents differently, so accident counts are not comparable between states. Rates use 2019-vintage population projections. Nothing here identifies a location or a cause.
      </Notice></div>

      <Section title="National totals" hint="Sum of the reported state and UT figures in the validated source file.">
        <Card className="mb-3 flex flex-col gap-6 p-5 sm:flex-row">
          <NationalBars title="Reported accidents" values={nat.map((r) => ({ year: r.year, v: r.accidents }))} />
          <NationalBars title="Reported deaths" values={nat.map((r) => ({ year: r.year, v: r.deaths }))} />
        </Card>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-sm">
            <caption className="sr-only">National reported accidents and deaths by year</caption>
            <thead><tr className="border-b border-slate-200 text-left text-xs text-ink-soft"><th className="px-4 py-2 font-medium">Year</th><th className="px-4 py-2 text-right font-medium">Reported accidents</th><th className="px-4 py-2 text-right font-medium">Reported deaths</th><th className="px-4 py-2 text-right font-medium">Separately reported States / UTs</th></tr></thead>
            <tbody>{nat.map((r) => (
              <tr key={r.year} className="border-b border-slate-100"><td className="px-4 py-2">{r.year}{r.year === 2020 && <span className="ml-2 text-xs text-ink-soft">pandemic-affected</span>}</td>
                <td className="px-4 py-2 text-right tabular-nums">{n0(r.accidents)}</td><td className="px-4 py-2 text-right tabular-nums">{n0(r.deaths)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{r.statesReporting} of 36{r.year === 2020 && <span className="ml-1 text-xs text-ink-soft">(Ladakh included in Jammu &amp; Kashmir)</span>}</td></tr>))}</tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-ink-soft">2020 has 35 separately reported State/UT rows because the source footnote includes Ladakh in Jammu &amp; Kashmir. The 2020 national accident and death totals still reconcile with the All-India source totals.</p>
      </Section>

      <Section title="State and UT indicators" hint="Click a column to sort. Open a row for the full 2020 to 2024 series.">
        <div className="mb-3 max-w-xs"><TextInput placeholder="Search a state or UT…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search states" /></div>
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[46rem] text-sm">
            <thead><tr className="border-b border-slate-200 text-xs text-ink-soft">
              {COLS.map(([k, label, align]) => (
                <th key={k} className={cx('px-3 py-2 font-medium', align)} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
                  <button onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : (k === 'name' || k === 'rank' ? 1 : -1) }))} className="font-medium hover:text-ink">{label}{sort.k === k ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}</button>
                </th>))}
              <th className="px-3 py-2" />
            </tr></thead>
            <tbody>
              {rows.map((s) => {
                const l = latest(s); const isOpen = open === s.name; const lead = LEADS.filter((x) => x.state === s.name);
                return (
                  <Fragment key={s.name}>
                    <tr className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold text-ink">{s.name}{diverges(s) && <Badge tone="amber" className="ml-2">Accidents down, deaths up</Badge>}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{n0(l?.deaths ?? null)}</td>
                      <td className="px-3 py-2 text-right tabular-nums"><span className="font-semibold">{l?.deathsPer100k?.toFixed(1) ?? 'n/a'}</span>{l?.deathsPer100k != null && <span className="ml-auto mt-1 block h-1.5 w-24 overflow-hidden rounded-full bg-slate-100" aria-hidden><span className="block h-full rounded-full bg-asphalt-800" style={{ width: `${Math.min(100, (l.deathsPer100k / maxRate) * 100)}%` }} /></span>}</td>
                      <td className="px-3 py-2 text-right tabular-nums"><Change v={s.chgDeaths2021to2024} deaths /></td>
                      <td className="px-3 py-2 text-right tabular-nums"><Change v={s.chgAccidents2021to2024} /></td>
                      <td className="px-3 py-2 text-right tabular-nums">{s.rank ?? 'n/a'}</td>
                      <td className="px-3 py-2 text-right"><button className="text-sm font-medium text-brand-700" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.name)}>{isOpen ? 'Hide' : 'Details'}</button></td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-slate-100 bg-slate-50"><td colSpan={7} className="px-4 py-3">
                        <table className="w-full max-w-2xl text-xs"><thead><tr className="text-left text-ink-soft"><th className="py-1 font-medium">Year</th><th className="py-1 text-right font-medium">Accidents</th><th className="py-1 text-right font-medium">Deaths</th><th className="py-1 text-right font-medium">Deaths / 100,000</th><th className="py-1 text-right font-medium">Deaths per 100 accidents</th></tr></thead>
                          <tbody>{s.series.map((p) => <tr key={p.year} className="border-t border-slate-200"><td className="py-1">{p.year}{p.note ? ` (${p.note})` : ''}</td><td className="py-1 text-right tabular-nums">{n0(p.accidents)}</td><td className="py-1 text-right tabular-nums">{n0(p.deaths)}</td><td className="py-1 text-right tabular-nums">{p.deathsPer100k?.toFixed(1) ?? 'n/a'}</td><td className="py-1 text-right tabular-nums">{p.deathsPer100Accidents?.toFixed(1) ?? 'n/a'}</td></tr>)}</tbody></table>
                        <p className="mt-2 text-xs text-ink-soft">Screening tier: {s.tier ?? 'n/a'} · data confidence: {s.confidence ?? 'n/a'} · rank stability: {s.stability ?? 'n/a'}. Source: {INDICATORS.sourceFiles.join(', ')}.</p>
                        {lead.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{lead.map((x) => <LinkButton key={x.id} href={`/leads/${x.id}`}>Open lead: {x.title.slice(0, 60)}</LinkButton>)}{canCreate && lead[0] && <LinkButton variant="primary" href={`/investigations/new?lead=${lead[0].id}`}>Create investigation</LinkButton>}</div>}
                        {lead.length === 0 && <p className="mt-2 text-xs text-ink-soft">No evidence lead has been generated for this state. These figures alone are not a reason to open an investigation.</p>}
                      </td></tr>)}
                  </Fragment>);
              })}
              {rows.length === 0 && <tr><td colSpan={7} className="px-4 py-6 text-center text-ink-soft">No state matches “{q}”.</td></tr>}
            </tbody>
          </table>
        </Card>
        <details className="mt-4 text-sm"><summary className="cursor-pointer font-semibold text-brand-700">Data notes ({INDICATORS.notes.length})</summary><ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-soft">{INDICATORS.notes.map((n) => <li key={n}>{n}</li>)}</ul></details>
      </Section>
    </>
  );
}
