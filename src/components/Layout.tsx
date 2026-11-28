import { useState, type ReactNode } from 'react';
import { APP_NAME, APP_TAGLINE, ROLE_LABEL } from '../lib/constants';
import { Link, useRoute } from '../lib/router';
import { errorText, useApp } from '../store/AppContext';
import { Avatar, Button, cx, Icon, Modal, Toasts, type IconName } from './ui';

const NAV: { to: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { to: '/', label: 'Home', icon: 'home', match: (p) => p === '/' },
  { to: '/leads', label: 'Evidence Leads', icon: 'search', match: (p) => p.startsWith('/leads') },
  { to: '/investigations', label: 'Investigations', icon: 'case', match: (p) => p.startsWith('/investigations') },
  { to: '/sites', label: 'Sites & Field Reports', icon: 'pin', match: (p) => p.startsWith('/sites') || p.startsWith('/reports') },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-signal-400">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="#0b1220" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 22V10h7a4 4 0 010 8h-3m3 0l4 4" /></svg>
      </span>
      <span className={cx('font-display text-lg font-bold leading-tight', light ? 'text-white' : 'text-ink')}>{APP_NAME}</span>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { path } = useRoute();
  const { user, repo, signOut, signedIn, notify } = useApp();
  const [reset, setReset] = useState(false);
  const [menu, setMenu] = useState(false);
  if (!user) return null;
  const demo = repo.mode === 'demo';

  const switchTo = async (id: string) => {
    try { const p = await repo.signInDemo!(id); await signedIn(p); window.location.hash = '/'; notify('ok', `Now using the app as ${p.name}.`); } catch (e) { notify('error', errorText(e)); }
  };
  const doReset = async (kind: 'sample' | 'empty') => {
    await repo.resetDemo!(kind);
    await signedIn(user);
    setReset(false);
    window.location.hash = '/';
    notify('ok', kind === 'sample' ? 'Demo data reset to the sample cases.' : 'All demo data cleared. You can now start from an empty desk.');
  };

  return (
    <div className="flex min-h-full flex-col md:flex-row">
      <aside className="no-print asphalt-grain sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-asphalt-900 text-white md:flex">
        <div className="px-5 pb-5 pt-6"><Logo light /><span className="lane drive mt-5 block h-[3px] w-full" aria-hidden /><p className="sr-only">{APP_TAGLINE}</p></div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} aria-current={n.match(path) ? 'page' : undefined}
              className={cx('relative flex items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium transition-colors', n.match(path) ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white')}>
              {n.match(path) && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-signal-400" aria-hidden />}
              <Icon name={n.icon} />{n.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3"><Avatar name={user.name} size="lg" /><div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <p className="text-xs text-slate-300">{ROLE_LABEL[user.role]}</p></div></div>
          {demo && (
            <label className="mt-3 block text-xs text-slate-300">Demo: act as another person
              <select className="mt-1 block w-full rounded-md border border-white/20 bg-asphalt-700 px-2 py-1.5 text-xs text-white" value={user.id} onChange={(e) => switchTo(e.target.value)} aria-label="Act as another demo person">
                {repo.demoUsers!().map((u) => <option key={u.id} value={u.id}>{u.name} · {ROLE_LABEL[u.role]}</option>)}
              </select>
            </label>
          )}
          <div className="mt-3 flex gap-2"><Button size="sm" onClick={signOut}>Sign out</Button>{demo && <Button size="sm" className="!text-signal-300 hover:!bg-white/10" variant="ghost" onClick={() => setReset(true)}>Demo data</Button>}</div>
        </div>
      </aside>

      <header className="no-print sticky top-0 z-30 flex items-center justify-between bg-asphalt-900 px-4 py-3 md:hidden">
        <Logo light />
        <button className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3 text-sm text-white" onClick={() => setMenu((m) => !m)} aria-expanded={menu}><Avatar name={user.name} size="sm" />{user.name.split(' ')[0]} ▾</button>
        {menu && (
          <div className="absolute right-3 top-14 z-40 w-64 rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
            <p className="text-sm font-medium">{user.name}</p><p className="mb-2 text-xs text-ink-soft">{ROLE_LABEL[user.role]}</p>
            {demo && (
              <select className="mb-2 block w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs" value={user.id} onChange={(e) => { setMenu(false); void switchTo(e.target.value); }} aria-label="Act as another demo person">
                {repo.demoUsers!().map((u) => <option key={u.id} value={u.id}>{u.name} · {ROLE_LABEL[u.role]}</option>)}
              </select>
            )}
            <div className="flex gap-2"><Button size="sm" onClick={signOut}>Sign out</Button>{demo && <Button size="sm" variant="ghost" onClick={() => { setMenu(false); setReset(true); }}>Demo data</Button>}</div>
          </div>
        )}
      </header>

      <main className="min-w-0 flex-1 pb-24 md:pb-10">
        {demo && (
          <div className="no-print border-b-4 border-signal-400 bg-asphalt-800 px-4 py-2 text-xs text-slate-200 sm:px-8"><span className="mr-2 rounded bg-signal-400 px-1.5 py-0.5 font-bold text-asphalt-900">DEMO</span>
            <strong className="text-white">DEMO MODE.</strong> Data is saved only in this browser. It is not shared with other users and it is not production persistence. Every record is <strong className="text-signal-300">DEMONSTRATION ONLY</strong>, not a genuine government investigation.
          </div>
        )}
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 bg-asphalt-900 pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} aria-current={n.match(path) ? 'page' : undefined}
            className={cx('relative flex flex-col items-center gap-0.5 px-1 py-2.5 text-[11px] font-medium', n.match(path) ? 'text-signal-400' : 'text-slate-300')}>
            {n.match(path) && <span className="absolute inset-x-5 top-0 h-[3px] rounded-b bg-signal-400" aria-hidden />}
            <Icon name={n.icon} /><span className="text-center leading-tight">{n.label.replace(' & Field Reports', '').replace('Evidence ', '')}</span>
          </Link>
        ))}
      </nav>

      <Modal open={reset} onClose={() => setReset(false)} title="Demo data">
        <p className="text-sm text-ink-soft">Demo data lives only in this browser. Resetting removes everything you entered here and cannot be undone.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => doReset('sample')}>Reset to sample cases</Button>
          <Button onClick={() => doReset('empty')}>Clear everything (empty desk)</Button>
        </div>
      </Modal>
      <Toasts />
    </div>
  );
}
