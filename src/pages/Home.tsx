import { useMemo } from 'react';
import { INV_STATUS_LABEL, ROLE_LABEL } from '../lib/constants';
import { dueLabel } from '../lib/dates';
import { LEADS } from '../lib/leads';
import { canCreateInvestigation, visibleInvestigations } from '../lib/permissions';
import { Link } from '../lib/router';
import { myWork } from '../lib/selectors';
import type { InvStatus } from '../lib/types';
import { useApp } from '../store/AppContext';
import { ActionRow, CaseRow, ListBox } from '../components/rows';
import { Badge, Card, cx, EmptyState, Icon, LinkButton, Section, type IconName } from '../components/ui';

function Station({ label, value, to, icon, hint, alarm }: { label: string; value: number; to: string; icon: IconName; hint: string; alarm?: boolean }) {
  const hot = alarm && value > 0;
  return (
    <Link to={to} title={hint} className={cx('group relative flex flex-col gap-3 rounded-2xl p-4 ring-1 transition hover:-translate-y-0.5',
      hot ? 'bg-red-500/15 ring-red-400/60 hover:bg-red-500/25' : 'bg-white/[.06] ring-white/10 hover:bg-white/10')}>
      <span className={cx('grid h-9 w-9 place-items-center rounded-full', hot ? 'bg-red-500 text-white' : 'bg-signal-400 text-asphalt-900')}><Icon name={icon} className="h-5 w-5" /></span>
      <span className={cx('num text-6xl', hot ? 'text-red-300' : 'text-white')}>{value}</span>
      <span className="text-sm font-medium leading-tight text-slate-200">{label}</span>
      <Icon name="arrowRight" className="absolute right-4 top-4 h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-white" />
    </Link>
  );
}

const STAGE_ORDER: InvStatus[] = ['open', 'investigating', 'waiting_info', 'actions_in_progress', 'awaiting_verification', 'ready_to_close', 'closed'];
const STAGE_BG: Record<InvStatus, string> = {
  open: 'bg-slate-400', investigating: 'bg-sky-400', waiting_info: 'bg-amber-400', actions_in_progress: 'bg-teal-400',
  awaiting_verification: 'bg-violet-400', ready_to_close: 'bg-emerald-400', closed: 'bg-slate-600',
};

function DateTile({ due }: { due: string }) {
  const d = new Date(due + 'T00:00:00');
  return (
    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-asphalt-800 text-center text-white">
      <span><span className="num block text-xl">{d.getDate()}</span><span className="block text-[10px] font-medium leading-none text-signal-300">{d.toLocaleString('en-GB', { month: 'short' })}</span></span>
    </span>
  );
}

export function Home() {
  const { db, user } = useApp();
  const work = useMemo(() => (db && user ? myWork(db, user) : null), [db, user]);
  if (!db || !user || !work) return null;
  const visible = visibleInvestigations(db, user);
  const invs = visible.filter((i) => i.status !== 'closed').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const usedLeads = new Set(db.investigations.map((i) => i.leadId));
  const newLeads = LEADS.filter((l) => l.kind === 'investigate' && !usedLeads.has(l.id)).slice(0, 3);
  const canCreate = canCreateInvestigation(user);
  const verifier = user.role === 'verifier' || user.role === 'admin';
  const stages = STAGE_ORDER.map((s) => ({ s, n: visible.filter((i) => i.status === s).length })).filter((x) => x.n > 0);
  const total = stages.reduce((t, x) => t + x.n, 0);

  return (
    <>
      <section className="asphalt-grain -mx-4 -mt-6 mb-8 overflow-hidden bg-asphalt-900 px-4 pb-7 pt-8 text-white sm:-mx-8 sm:-mt-8 sm:px-8 sm:pt-10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="slate" className="!bg-white/10 !text-slate-200 !ring-white/10">{ROLE_LABEL[user.role]}</Badge>
            <h1 className="mt-3 font-display text-5xl font-bold leading-none sm:text-6xl">Good day, {user.name.split(' ')[0]}</h1>
          </div>
          {canCreate
            ? <LinkButton href="/investigations/new" variant="primary" className="!px-5 !py-3 !text-base"><Icon name="bolt" className="h-5 w-5" />+ Create Investigation</LinkButton>
            : <LinkButton href="/sites" variant="primary" className="!px-5 !py-3 !text-base"><Icon name="pin" className="h-5 w-5" />Report a road concern</LinkButton>}
        </div>
        <span className="lane drive my-6 block h-[3px] w-full opacity-70" aria-hidden />
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-3 lg:grid-cols-4">
          <Station label="Open investigations" value={work.openInvestigations.length} to="/investigations?show=open" icon="case" hint="Cases you can see that are not closed" />
          <Station label="Actions assigned to me" value={work.myActions.length} to="/investigations?tab=actions&show=mine" icon="user" hint="To do, in progress, returned or submitted" />
          <Station label="Overdue actions" value={work.overdueActions.length} to="/investigations?tab=actions&show=overdue" icon="clock" alarm hint="Past the deadline and not yet submitted" />
          <Station label="Awaiting verification" value={work.awaitingVerification.length} to="/investigations?tab=actions&show=verification" icon="shield" hint={verifier ? 'Submitted work you can verify or return' : 'Submitted work waiting for a verifier'} />
        </div>
        {total > 0 && (
          <div className="mx-auto mt-6 max-w-6xl">
            <p className="mb-2 text-sm font-medium text-slate-300">Where your cases are</p>
            <div className="flex h-3 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`Cases by stage: ${stages.map((x) => `${INV_STATUS_LABEL[x.s]} ${x.n}`).join(', ')}`}>
              {stages.map((x) => <span key={x.s} className={cx('bar-grow h-full border-r-2 border-asphalt-900', STAGE_BG[x.s])} style={{ width: `${(x.n / total) * 100}%` }} title={`${INV_STATUS_LABEL[x.s]}: ${x.n}`} />)}
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
              {stages.map((x) => <li key={x.s} className="flex items-center gap-1.5"><span className={cx('h-2.5 w-2.5 rounded-full', STAGE_BG[x.s])} />{INV_STATUS_LABEL[x.s]} <strong className="text-white">{x.n}</strong></li>)}
            </ul>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Section title="Actions requiring attention">
          {work.attention.length === 0
            ? <EmptyState title="Nothing needs your attention right now" text="Overdue, returned or waiting-for-you actions appear here." />
            : <ListBox>{work.attention.map(({ action, reason }) => <ActionRow key={action.id} db={db} a={action} note={reason} />)}</ListBox>}
        </Section>

        <Section title="Upcoming deadlines">
          {work.upcoming.length === 0
            ? <EmptyState title="No deadlines in the next 14 days" />
            : (
              <ListBox>
                {work.upcoming.map((u) => (
                  <li key={`${u.kind}-${u.id}`}>
                    <Link to={`/investigations/${u.investigationId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                      <DateTile due={u.due} />
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{u.title}</span><span className="text-xs text-ink-soft">{u.kind === 'case' ? 'Investigation' : 'Action'} {u.ref}</span></span>
                      <Badge tone={u.days <= 3 ? 'red' : u.days <= 7 ? 'amber' : 'slate'}>{dueLabel(u.due)}</Badge>
                    </Link>
                  </li>
                ))}
              </ListBox>
            )}
        </Section>
      </div>

      <Section title="Recent investigations" action={<Link to="/investigations" className="text-sm font-semibold text-brand-700">See all</Link>}>
        {invs.length === 0
          ? <EmptyState title="No investigations yet" text={canCreate ? 'Start from an evidence lead, or record a concern you have been told about.' : 'You will see cases here once you are involved in one.'}
              action={canCreate ? <LinkButton href="/investigations/new" variant="primary">Create Investigation</LinkButton> : undefined} />
          : <ListBox>{invs.map((i) => <CaseRow key={i.id} db={db} inv={i} />)}</ListBox>}
      </Section>

      <Section title="Newly available evidence leads" action={<Link to="/leads" className="text-sm font-semibold text-brand-700">All evidence leads</Link>}>
        <div className="grid gap-3 md:grid-cols-3">
          {newLeads.map((l) => (
            <Link key={l.id} to={`/leads/${l.id}`} className="group block">
              <Card className="relative h-full overflow-hidden p-4 transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
                <span className="absolute inset-x-0 top-0 h-1 bg-signal-400" aria-hidden />
                <Badge tone="teal">{l.geography.length > 28 ? l.category : l.geography}</Badge>
                <p className="mt-3 line-clamp-3 font-display text-xl font-semibold leading-tight text-ink">{l.title}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">View evidence <Icon name="arrowRight" className="h-4 w-4 transition group-hover:translate-x-1" /></span>
              </Card>
            </Link>
          ))}
          {newLeads.length === 0 && <EmptyState title="Every lead already has an investigation" />}
        </div>
      </Section>
    </>
  );
}
