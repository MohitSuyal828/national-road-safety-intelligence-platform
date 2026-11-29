import { useMemo } from 'react';
import { investigationRegisterCsv, actionListCsv, downloadCsv } from '../lib/csv';
import { canCreateInvestigation, visibleInvestigations } from '../lib/permissions';
import { navigate, useRoute } from '../lib/router';
import { isActionOverdue, isInvestigationOverdue, visibleActions } from '../lib/selectors';
import { todayISO } from '../lib/dates';
import { useApp } from '../store/AppContext';
import { ActionRow, CaseRow, ListBox } from '../components/rows';
import { Button, cx, EmptyState, LinkButton, PageHeader } from '../components/ui';

const CASE_FILTERS = [['all', 'All'], ['open', 'Open'], ['mine', 'Owned by me'], ['overdue', 'Overdue'], ['closed', 'Closed']] as const;
const ACTION_FILTERS = [['all', 'All'], ['mine', 'Assigned to me'], ['overdue', 'Overdue'], ['verification', 'Awaiting verification'], ['returned', 'Returned']] as const;

export function Investigations() {
  const { db, user } = useApp();
  const { query } = useRoute();
  const tab = query.get('tab') === 'actions' ? 'actions' : 'cases';
  const show = query.get('show') ?? (tab === 'cases' ? 'all' : 'all');
  const cases = useMemo(() => {
    if (!db || !user) return [];
    const all = visibleInvestigations(db, user).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return all.filter((i) => show === 'open' ? i.status !== 'closed' : show === 'mine' ? i.ownerId === user.id : show === 'overdue' ? isInvestigationOverdue(i) : show === 'closed' ? i.status === 'closed' : true);
  }, [db, user, show]);
  const actions = useMemo(() => {
    if (!db || !user) return [];
    return visibleActions(db, user).filter((a) => show === 'mine' ? a.ownerId === user.id && a.status !== 'verified' && a.status !== 'cancelled' : show === 'overdue' ? isActionOverdue(a) : show === 'verification' ? a.status === 'submitted' : show === 'returned' ? a.status === 'returned' : true)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [db, user, show]);
  if (!db || !user) return null;

  const go = (t: string, s: string) => navigate(`/investigations?tab=${t}&show=${s}`);
  const filters = tab === 'cases' ? CASE_FILTERS : ACTION_FILTERS;
  const stamp = todayISO();

  return (
    <>
      <PageHeader title="Investigations" subtitle="Cases, the findings recorded in them, and the actions assigned to named people."
        actions={<>
          {tab === 'cases'
            ? <Button onClick={() => downloadCsv(`investigation-register-${stamp}.csv`, investigationRegisterCsv(db, cases))} disabled={cases.length === 0}>Export register (CSV)</Button>
            : <Button onClick={() => downloadCsv(`action-list-${stamp}.csv`, actionListCsv(db, actions))} disabled={actions.length === 0}>Export actions (CSV)</Button>}
          {canCreateInvestigation(user) && <LinkButton href="/investigations/new" variant="primary">+ Create Investigation</LinkButton>}
        </>} />

      <div className="mb-4 flex gap-1 border-b border-slate-200" role="tablist">
        {(['cases', 'actions'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => go(t, 'all')}
            className={cx('-mb-px border-b-4 px-4 py-2.5 text-base font-semibold', tab === t ? 'border-signal-400 text-ink' : 'border-transparent text-ink-soft hover:text-ink')}>{t === 'cases' ? 'Cases' : 'Actions'}</button>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter">
        {filters.map(([k, label]) => (
          <button key={k} onClick={() => go(tab, k)} aria-pressed={show === k}
            className={cx('rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset', show === k ? 'bg-ink text-white ring-ink' : 'bg-white text-ink-soft ring-slate-300 hover:bg-slate-50')}>{label}</button>
        ))}
      </div>

      {tab === 'cases' ? (
        cases.length === 0
          ? <EmptyState title={show === 'all' ? 'No investigations yet' : 'No cases match this filter'} text={show === 'all' ? 'An investigation turns an evidence lead or a reported concern into tracked work with an owner and a deadline.' : undefined}
              action={canCreateInvestigation(user) ? <LinkButton href="/investigations/new" variant="primary">Create Investigation</LinkButton> : <LinkButton href="/leads">Browse evidence leads</LinkButton>} />
          : <ListBox>{cases.map((i) => <CaseRow key={i.id} db={db} inv={i} />)}</ListBox>
      ) : (
        actions.length === 0
          ? <EmptyState title="No actions match" text="Actions appear here when a case team assigns follow-up work." />
          : <ListBox>{actions.map((a) => <ActionRow key={a.id} db={db} a={a} />)}</ListBox>
      )}
    </>
  );
}
