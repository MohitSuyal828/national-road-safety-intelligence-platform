import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { INDICATORS, diverges } from '../lib/indicators';
import { LEADS } from '../lib/leads';

// Traceability tests: what the app shows must equal what the validated source CSVs contain.
const SRC = new URL('../../data/source/', import.meta.url);

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []; let cur: string[] = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { cur.push(f); f = ''; }
    else if (c === '\n') { cur.push(f.replace(/\r$/, '')); rows.push(cur); cur = []; f = ''; }
    else f += c;
  }
  if (f || cur.length) { cur.push(f); rows.push(cur); }
  const [h, ...b] = rows;
  return b.filter((r) => r.length === h.length).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}
const csv = (n: string) => parseCsv(readFileSync(new URL(n, SRC), 'utf8'));
const state = csv('state_year_fact.csv');
const prio = csv('priority_framework_2024.csv');

describe('source data integrity and traceability', () => {
  it('source files are byte-identical to the checksums recorded at import (originals unmodified)', () => {
    for (const line of readFileSync(new URL('SHA256SUMS.txt', SRC), 'utf8').trim().split('\n')) {
      const [h, name] = line.trim().split(/\s+/);
      assert.equal(createHash('sha256').update(readFileSync(new URL(name, SRC))).digest('hex'), h, name);
    }
  });

  it('every state series shown in the app equals state_year_fact.csv', () => {
    assert.equal(INDICATORS.states.length, 36);
    for (const s of INDICATORS.states) {
      for (const p of s.series) {
        const r = state.find((x) => x.state_ut_standardized === s.name && Number(x.year) === p.year);
        assert.ok(r, `${s.name} ${p.year}`);
        assert.equal(p.accidents, r.reported_accidents === '' ? null : Math.round(Number(r.reported_accidents)), `${s.name} ${p.year} accidents`);
        assert.equal(p.deaths, r.reported_fatalities === '' ? null : Math.round(Number(r.reported_fatalities)), `${s.name} ${p.year} deaths`);
      }
    }
  });

  it('national totals equal the sum of the state rows and reconcile with catalogue finding F01', () => {
    for (const n of INDICATORS.national) {
      const rows = state.filter((x) => Number(x.year) === n.year);
      assert.equal(n.accidents, Math.round(rows.reduce((a, r) => a + (Number(r.reported_accidents) || 0), 0)));
      assert.equal(n.deaths, Math.round(rows.reduce((a, r) => a + (Number(r.reported_fatalities) || 0), 0)));
    }
    const f01 = LEADS.find((l) => l.findingId === 'F01')!.observed.evidence;
    assert.ok(f01.includes(INDICATORS.national[0].deaths.toLocaleString('en-US')), f01);
    assert.ok(f01.includes(INDICATORS.national.at(-1)!.deaths.toLocaleString('en-US')), f01);
  });

  it('explains the 2020 State/UT row count without implying an incomplete national total', () => {
    const y2020 = INDICATORS.national.find((n) => n.year === 2020)!;
    assert.equal(y2020.statesReporting, 35);
    assert.equal(y2020.accidents, 372181);
    assert.equal(y2020.deaths, 138383);
    const jk = INDICATORS.states.find((s) => s.name === 'Jammu & Kashmir')!;
    const jk2020 = jk.series.find((p) => p.year === 2020)!;
    assert.match(jk2020.note ?? '', /includes Ladakh/i);
    const ladakh = INDICATORS.states.find((s) => s.name === 'Ladakh')!;
    const ladakh2020 = ladakh.series.find((p) => p.year === 2020)!;
    assert.equal(ladakh2020.accidents, null);
    assert.match(ladakh2020.note ?? '', /included in J&K/i);
  });

  it('every state-level lead series matches the source file', () => {
    for (const l of LEADS.filter((x) => x.observed.series)) {
      for (const p of l.observed.series!) {
        const r = state.find((x) => x.state_ut_standardized === l.state && Number(x.year) === p.year)!;
        assert.equal(p.deaths, Math.round(Number(r.reported_fatalities)), `${l.id} ${p.year}`);
      }
    }
  });

  it('Tier 1 screening leads equal the Tier 1 states in priority_framework_2024.csv', () => {
    const fromCsv = prio.filter((r) => r.screening_tier_rule_based.startsWith('Tier 1')).map((r) => r.state_ut_standardized).sort();
    const fromApp = LEADS.filter((l) => l.id.startsWith('EL-T1-')).map((l) => l.state!).sort();
    assert.deepEqual(fromApp, fromCsv);
  });

  it('every state that meets the "accidents down, deaths up" rule has a lead (completeness), and none that do not', () => {
    const withLead = new Set(LEADS.filter((l) => l.id.startsWith('EL-DIV-') || l.id === 'EL-F09').map((l) => l.state));
    for (const s of INDICATORS.states) {
      const d21 = s.series.find((p) => p.year === 2021)?.deaths ?? 0;
      const qualifies = diverges(s) && d21 >= 50;
      assert.equal(withLead.has(s.name), qualifies || s.name === 'Nagaland', `${s.name}`);
    }
  });

  it('Nagaland headline figures equal the source (746 to 129 accidents, 55 to 62 deaths)', () => {
    const n = INDICATORS.states.find((s) => s.name === 'Nagaland')!;
    const g = (y: number) => n.series.find((p) => p.year === y)!;
    assert.deepEqual([g(2021).accidents, g(2024).accidents, g(2021).deaths, g(2024).deaths], [746, 129, 55, 62]);
  });
});
