import raw from '../data/evidenceLeads.generated.json';
import meta from '../data/sourceMeta.generated.json';
import type { LeadSnapshot } from './types';

export interface LeadSource {
  file: string;
  reportTable: string;
  provenance: string;
  catalogueUrl: string | null;
  hashConfirmed: boolean | null;
}
export interface LeadCheck { id: string; check: string; result: string; status: 'PASS' | 'WARNING' | 'FAIL' }
export interface LeadSeriesPoint { year: number; accidents: number | null; deaths: number | null }

export interface Lead {
  id: string;
  origin: string;
  findingId: string | null;
  derived: boolean;
  category: string;
  kind: 'investigate' | 'context';
  title: string;
  geography: string;
  state: string | null;
  period: string;
  observed: { evidence: string; calculation: string; series: LeadSeriesPoint[] | null };
  interpretation: string;
  confidence: { label: string; checks: LeadCheck[] };
  sources: LeadSource[];
  cannotEstablish: string;
  verificationQuestion: string;
  recommendation: string;
  decisionUse: string;
  featured: boolean;
}

export const LEADS = raw as unknown as Lead[];
export const SOURCE_META = meta as {
  package: string;
  filesUsed: string[];
  sha256: Record<string, string>;
  validationSummary: Record<string, number>;
  leadCount: number;
  notes: string[];
};

export const LEAD_CATEGORIES = Array.from(new Set(LEADS.map((l) => l.category)));

export function getLead(id: string | null | undefined): Lead | undefined {
  return LEADS.find((l) => l.id === id);
}

export function leadToSnapshot(l: Lead): LeadSnapshot {
  return {
    leadId: l.id,
    title: l.title,
    geography: l.geography,
    period: l.period,
    evidence: l.observed.evidence,
    calculation: l.observed.calculation,
    interpretation: l.interpretation,
    cannotEstablish: l.cannotEstablish,
    verificationQuestion: l.verificationQuestion,
    recommendation: l.recommendation,
    confidence: l.confidence.label,
    sources: l.sources.map((s) => ({ file: s.file, reportTable: s.reportTable })),
    dataset: SOURCE_META.package,
  };
}
