import { APP_NAME, CLOSE_REASON_LABEL, DEMO_RECORD_NOTICE, INV_STATUS_LABEL, NOT_CAUSAL_NOTICE, NOTE_TYPE_LABEL, PRIORITY_LABEL, ACTION_STATUS_LABEL } from '../lib/constants';
import { formatDate, formatDateTime } from '../lib/dates';
import { canViewInvestigation } from '../lib/permissions';
import { Link } from '../lib/router';
import { latestSubmission } from '../lib/selectors';
import type { NoteType } from '../lib/types';
import { useApp } from '../store/AppContext';
import { nameOf } from '../components/rows';
import { Button, EmptyState, LinkButton } from '../components/ui';

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 mt-6 border-b border-slate-300 pb-1 text-sm font-semibold uppercase tracking-wide text-ink">{children}</h2>;

export function PrintReport({ id }: { id: string }) {
  const { db, user } = useApp();
  if (!db || !user) return null;
  const inv = db.investigations.find((i) => i.id === id);
  if (!inv || !canViewInvestigation(db, user, inv)) return <EmptyState title="Investigation not found" action={<LinkButton href="/investigations">Back</LinkButton>} />;
  const findings = db.findings.filter((f) => f.investigationId === inv.id);
  const actions = db.actions.filter((a) => a.investigationId === inv.id);
  const history = db.activity.filter((a) => a.investigationId === inv.id).sort((a, b) => a.at.localeCompare(b.at));
  const files = db.files.filter((f) => f.investigationId === inv.id);
  const s = inv.leadSnapshot;
  const site = db.sites.find((x) => x.id === inv.siteId);

  return (
    <div className="mx-auto max-w-3xl bg-white px-6 py-8 text-[13px] leading-relaxed text-ink sm:my-6 sm:rounded-xl sm:shadow-sm print:my-0 print:max-w-none print:p-0 print:shadow-none">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-2">
        <Link to={`/investigations/${inv.id}`} className="text-sm text-brand-700">← Back to case</Link>
        <Button variant="primary" onClick={() => window.print()}>Print or save as PDF</Button>
      </div>

      {inv.isDemo && <div className="mb-4 border-2 border-amber-500 bg-amber-50 p-2 text-center text-xs font-bold tracking-wide text-amber-900">{DEMO_RECORD_NOTICE}</div>}
      <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">{APP_NAME} · Case report</p>
      <h1 className="mt-1 text-xl font-semibold">{inv.ref}: {inv.title}</h1>
      <p className="mt-1 text-xs text-ink-soft">Generated {formatDateTime(new Date().toISOString())} by {user.name}</p>

      <H>Case summary</H>
      <table className="w-full text-left"><tbody>
        {([['Status', INV_STATUS_LABEL[inv.status] + (inv.closeReason ? ` (${CLOSE_REASON_LABEL[inv.closeReason]})` : '')], ['Owner', nameOf(db, inv.ownerId)], ['Due date', formatDate(inv.dueDate)],
          ['Priority', `${PRIORITY_LABEL[inv.priority]}. ${inv.priorityReason}`], ['Location', [inv.locationText, inv.district, inv.state].filter(Boolean).join(', ') || 'Not recorded'],
          ['Linked site', site ? `${site.name} (${site.locationStatus === 'verified' ? 'location verified' : site.lat === null ? 'no coordinates' : 'location unverified'})` : 'None'],
          ['Origin', inv.origin === 'evidence_lead' ? `Evidence lead ${inv.leadId}` : inv.origin === 'field_report' ? 'Field report' : 'Manually reported concern'],
          ['Created', `${formatDate(inv.createdAt)} by ${nameOf(db, inv.createdBy)}`]] as [string, string][]).map(([k, v]) => <tr key={k} className="align-top"><th className="w-32 py-0.5 pr-3 font-medium text-ink-soft">{k}</th><td className="py-0.5">{v}</td></tr>)}
      </tbody></table>
      <p className="mt-3"><strong>Description.</strong> {inv.description}</p>
      <p className="mt-1"><strong>Investigation question.</strong> {inv.question}</p>
      <p className="mt-1"><strong>Why verification is required.</strong> {inv.whyVerify}</p>
      {inv.closeNote && <p className="mt-1"><strong>Closing note.</strong> {inv.closeNote} ({nameOf(db, inv.closedBy)}, {formatDate(inv.closedAt)})</p>}

      {s && (<><H>Evidence lead</H>
        <p><strong>Observed:</strong> {s.title}. {s.evidence}. <em>{s.calculation}</em></p>
        <p className="mt-1"><strong>Interpretation (hypothesis):</strong> {s.interpretation}</p>
        <p className="mt-1"><strong>Cannot establish:</strong> {s.cannotEstablish}</p>
        <p className="mt-1"><strong>Confidence:</strong> {s.confidence}. <strong>Source:</strong> {s.sources.map((x) => x.file).join('; ')}</p>
        <p className="mt-1 text-xs text-ink-soft">{NOT_CAUSAL_NOTICE}</p></>)}

      <H>Findings</H>
      {findings.length === 0 ? <p className="text-ink-soft">None recorded.</p> : <ol className="list-decimal space-y-1 pl-5">{findings.map((f) => <li key={f.id} className="print-break"><strong>{f.statement}</strong> ({f.certainty}). Based on: {f.basis} <span className="text-ink-soft">{nameOf(db, f.createdBy)}, {formatDate(f.createdAt)}</span></li>)}</ol>}

      <H>Supporting files</H>
      {files.length === 0 ? <p className="text-ink-soft">None.</p> : <ul className="list-disc pl-5">{files.map((f) => <li key={f.id}>{f.name} <span className="text-ink-soft">({f.purpose.replace('_', ' ')}, {nameOf(db, f.uploadedBy)}, {formatDate(f.uploadedAt)}){f.placeholder ? ' demonstration placeholder' : ''}</span></li>)}</ul>}

      <H>Actions and verification</H>
      {actions.length === 0 ? <p className="text-ink-soft">No actions.</p> : (
        <div className="space-y-3">{actions.map((a) => {
          const subs = db.submissions.filter((x) => x.actionId === a.id);
          const last = latestSubmission(db, a.id);
          return (
            <div key={a.id} className="print-break rounded border border-slate-300 p-2">
              <p><strong>{a.ref}: {a.title}</strong> <span className="text-ink-soft">[{ACTION_STATUS_LABEL[a.status]}]</span></p>
              <p className="text-ink-soft">Owner {nameOf(db, a.ownerId)} · Due {formatDate(a.dueDate)} · {PRIORITY_LABEL[a.priority]} priority</p>
              <p>{a.description}</p>
              {subs.map((x) => <p key={x.id} className="mt-1 text-xs">Submitted {formatDate(x.submittedAt)} by {nameOf(db, x.submittedBy)}: {x.summary} {x.decision ? <strong>→ {x.decision.outcome === 'verified' ? 'VERIFIED' : 'RETURNED'} by {nameOf(db, x.decision.byId)} on {formatDate(x.decision.at)}{x.decision.reason ? `: ${x.decision.reason}` : ''}</strong> : <em>(awaiting decision)</em>}</p>)}
              {a.status === 'verified' && last?.decision && <p className="mt-1 text-xs font-semibold">Independent verification recorded.</p>}
            </div>);
        })}</div>
      )}

      <H>Activity history</H>
      <table className="w-full text-left text-xs"><tbody>
        {history.map((h) => <tr key={h.id} className="print-break align-top border-b border-slate-100"><td className="w-36 py-1 pr-2 text-ink-soft">{formatDateTime(h.at)}</td><td className="w-36 py-1 pr-2">{h.actorName}</td><td className="py-1">{h.kind === 'note.added' ? `${NOTE_TYPE_LABEL[(h.meta.noteType as NoteType) ?? 'comment']}: ` : ''}{h.message}</td></tr>)}
      </tbody></table>

      <div className="print-break mt-10 grid grid-cols-2 gap-10 text-xs">
        <div className="border-t border-slate-500 pt-1">Prepared by (name, date)</div><div className="border-t border-slate-500 pt-1">Reviewed by (name, date)</div>
      </div>
      <p className="mt-6 text-[11px] text-ink-soft">This report is produced from records kept in {APP_NAME}. It is not connected to eDAR, iRAD, MoRTH or any official system, and it does not state the cause of any accident.</p>
    </div>
  );
}
