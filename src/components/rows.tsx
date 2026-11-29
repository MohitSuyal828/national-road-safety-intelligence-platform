import { dueLabel, formatDate } from '../lib/dates';
import { Link } from '../lib/router';
import { isActionOverdue, isInvestigationOverdue } from '../lib/selectors';
import type { ActionItem, Db, Investigation } from '../lib/types';
import { ActionStatusBadge, Avatar, DemoBadge, InvStatusBadge, OverdueBadge, PriorityBadge, Progress } from './ui';

export const nameOf = (db: Db, id: string | null | undefined) => db.profiles.find((p) => p.id === id)?.name ?? 'Unknown';

export function CaseRow({ db, inv }: { db: Db; inv: Investigation }) {
  const live = db.actions.filter((a) => a.investigationId === inv.id && a.status !== 'cancelled');
  return (
    <li>
      <Link to={`/investigations/${inv.id}`} className={`block border-l-4 px-4 py-3.5 hover:bg-slate-50 ${isInvestigationOverdue(inv) ? 'border-l-red-500' : inv.status === 'closed' ? 'border-l-slate-300' : 'border-l-signal-400'}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-xs font-medium text-ink-soft">{inv.ref}</span>
          <InvStatusBadge status={inv.status} />
          {isInvestigationOverdue(inv) && <OverdueBadge />}
          {inv.isDemo && <DemoBadge />}
        </div>
        <p className="mt-1 text-base font-semibold leading-snug text-ink">{inv.title}</p>
        <div className="mt-2 flex items-center gap-3 text-xs text-ink-soft">
          <span className="flex items-center gap-1.5"><Avatar name={nameOf(db, inv.ownerId)} size="sm" /><span className="sr-only">Owner </span>{nameOf(db, inv.ownerId)}</span>
          <span>Due {formatDate(inv.dueDate)}{inv.status !== 'closed' && ` (${dueLabel(inv.dueDate)})`}</span>
          {live.length > 0 && <span className="ml-auto flex w-32 items-center gap-2"><Progress done={live.filter((a) => a.status === 'verified').length} total={live.length} label="Actions verified" /><span className="shrink-0 font-semibold text-ink">{live.filter((a) => a.status === 'verified').length}/{live.length}</span></span>}
        </div>
      </Link>
    </li>
  );
}

export function ActionRow({ db, a, note }: { db: Db; a: ActionItem; note?: string }) {
  const inv = db.investigations.find((i) => i.id === a.investigationId);
  return (
    <li>
      <Link to={`/investigations/${a.investigationId}?tab=actions&action=${a.id}`} className={`block border-l-4 px-4 py-3.5 hover:bg-slate-50 ${isActionOverdue(a) ? 'border-l-red-500' : a.status === 'returned' ? 'border-l-amber-500' : a.status === 'verified' ? 'border-l-emerald-500' : a.status === 'submitted' ? 'border-l-violet-500' : 'border-l-slate-300'}`}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-xs font-medium text-ink-soft">{a.ref}</span>
          <ActionStatusBadge status={a.status} />
          {isActionOverdue(a) && <OverdueBadge text={dueLabel(a.dueDate)} />}
          <PriorityBadge priority={a.priority} />
        </div>
        <p className="mt-1 text-base font-semibold leading-snug text-ink">{a.title}</p>
        <p className="mt-0.5 text-xs text-ink-soft">
          {note && <strong className="text-ink">{note} · </strong>}Owner {nameOf(db, a.ownerId)} · Due {formatDate(a.dueDate)} · Case {inv?.ref}
        </p>
      </Link>
    </li>
  );
}

export const ListBox = ({ children }: { children: React.ReactNode }) => (
  <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(14,23,38,.04),0_8px_24px_-14px_rgba(14,23,38,.14)]">{children}</ul>
);
