import { ACTION_STATUS_LABEL, CLOSE_REASON_LABEL, INV_STATUS_LABEL, PRIORITY_LABEL } from './constants';
import type { ActionItem, Db, Investigation } from './types';

// RFC 4180 style quoting, plus protection against spreadsheet formula injection:
// a cell that starts with = + - @ (or a tab/CR) is prefixed with an apostrophe so Excel/Sheets treat it as text.
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows) lines.push(r.map(csvCell).join(','));
  // BOM so Excel opens UTF-8 correctly
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

const who = (db: Db, id: string | null) => db.profiles.find((p) => p.id === id)?.name ?? '';

export function investigationRegisterCsv(db: Db, rows: Investigation[]): string {
  const headers = [
    'Reference', 'Title', 'Status', 'Priority', 'Priority reason', 'Owner', 'Due date', 'State', 'District', 'Location',
    'Origin', 'Evidence lead', 'Investigation question', 'Findings recorded', 'Actions (live)', 'Actions verified',
    'Closed on', 'Closing basis', 'Demonstration record', 'Created on',
  ];
  const data = rows.map((i) => {
    const acts = db.actions.filter((a) => a.investigationId === i.id && a.status !== 'cancelled');
    return [
      i.ref, i.title, INV_STATUS_LABEL[i.status], PRIORITY_LABEL[i.priority], i.priorityReason, who(db, i.ownerId), i.dueDate,
      i.state, i.district, i.locationText, i.origin === 'evidence_lead' ? 'Evidence lead' : i.origin === 'field_report' ? 'Field report' : 'Manual concern',
      i.leadId ?? '', i.question, db.findings.filter((f) => f.investigationId === i.id).length, acts.length,
      acts.filter((a) => a.status === 'verified').length, i.closedAt ? i.closedAt.slice(0, 10) : '',
      i.closeReason ? CLOSE_REASON_LABEL[i.closeReason] : '', i.isDemo ? 'DEMONSTRATION ONLY' : 'No', i.createdAt.slice(0, 10),
    ];
  });
  return toCsv(headers, data);
}

export function actionListCsv(db: Db, rows: ActionItem[]): string {
  const headers = ['Action', 'Title', 'Case reference', 'Case title', 'Status', 'Owner', 'Priority', 'Due date', 'Description', 'Verified by', 'Verified on', 'Demonstration record'];
  const data = rows.map((a) => {
    const inv = db.investigations.find((i) => i.id === a.investigationId);
    const sub = db.submissions.filter((s) => s.actionId === a.id).at(-1);
    const verified = a.status === 'verified' ? sub?.decision : null;
    return [
      a.ref, a.title, inv?.ref ?? '', inv?.title ?? '', ACTION_STATUS_LABEL[a.status], who(db, a.ownerId), PRIORITY_LABEL[a.priority], a.dueDate,
      a.description, verified ? who(db, verified.byId) : '', verified ? verified.at.slice(0, 10) : '', inv?.isDemo ? 'DEMONSTRATION ONLY' : 'No',
    ];
  });
  return toCsv(headers, data);
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
