import raw from '../data/stateIndicators.generated.json';

export interface IndPoint { year: number; accidents: number | null; deaths: number | null; deathsPer100k: number | null; deathsPer100Accidents: number | null; note: string | null }
export interface StateInd {
  name: string; series: IndPoint[];
  chgAccidents2021to2024: number | null; chgDeaths2021to2024: number | null;
  tier: string | null; rank: number | null; confidence: string | null; stability: string | null;
}
export interface Indicators {
  years: number[];
  national: { year: number; accidents: number; deaths: number; statesReporting: number }[];
  states: StateInd[]; sourceFiles: string[]; notes: string[];
}
export const INDICATORS = raw as unknown as Indicators;

export const latest = (s: StateInd) => s.series.find((p) => p.year === 2024);

/** Accidents and deaths moved in opposite directions by a meaningful amount (observation only, not a conclusion). */
export function diverges(s: StateInd): boolean {
  const a = s.chgAccidents2021to2024, d = s.chgDeaths2021to2024;
  return a !== null && d !== null && a <= -5 && d >= 10;
}

export const pct = (v: number | null) => (v === null ? 'n/a' : `${v > 0 ? '+' : ''}${v.toFixed(1)}%`);
export const n0 = (v: number | null) => (v === null ? 'n/a' : v.toLocaleString('en-US'));
