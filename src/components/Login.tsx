import { useState } from 'react';
import { PROJECT_TITLE, ROLE_BLURB, ROLE_LABEL } from '../lib/constants';
import { errorText, useApp } from '../store/AppContext';
import { Logo } from './Layout';
import { Avatar, Button, Card, Field, Icon, Notice, TextInput, Toasts } from './ui';

const STEPS = ['Evidence lead', 'Investigation', 'Findings', 'Action', 'Follow-up', 'Verification', 'Closure'];

export function Login() {
  const { repo, signedIn } = useApp();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [name, setName] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [info, setInfo] = useState('');

  const demo = async (id: string) => { setBusy(true); try { await signedIn(await repo.signInDemo!(id)); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setInfo(''); setBusy(true);
    try {
      if (mode === 'in') await signedIn(await repo.signIn!(email.trim(), password));
      else {
        if (name.trim().length < 2) throw new Error('Enter your full name.');
        if (password.length < 8) throw new Error('Use a password with at least 8 characters.');
        const r = await repo.signUp!(email.trim(), password, name.trim());
        setInfo(r.needsConfirmation ? 'Account created. Check your email to confirm it, then sign in. New accounts start as Action Owner until an administrator changes the role.' : 'Account created. You can sign in.');
        setMode('in');
      }
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  };

  return (
    <div className="grid min-h-full lg:grid-cols-[1.05fr_1fr]">
      <section className="asphalt-grain relative flex flex-col justify-between overflow-hidden bg-asphalt-900 px-6 py-8 text-white sm:px-10 lg:py-12">
        <Logo light />
        <div className="my-10 lg:my-0">
          <h1 className="font-display text-5xl font-bold leading-[0.95] sm:text-6xl">From <span className="whitespace-nowrap">road-safety</span> evidence to <span className="text-signal-400">accountable action.</span></h1>
          <ol className="relative mt-10 space-y-5" aria-label="How a case moves">
            <span className="absolute bottom-2 left-[9px] top-2 w-[3px]" aria-hidden style={{ background: 'repeating-linear-gradient(180deg,#ffc20e 0 10px,transparent 10px 20px)' }} />
            {STEPS.map((st, i) => (
              <li key={st} className="relative flex items-center gap-4">
                <span className={`z-10 grid h-5 w-5 place-items-center rounded-full ring-4 ring-asphalt-900 ${i === STEPS.length - 1 ? 'bg-emerald-400' : 'bg-signal-400'}`} />
                <span className="font-display text-xl font-semibold leading-none text-white">{st}</span>
                {i === 5 && <span className="rounded bg-emerald-400/15 px-2 py-0.5 text-xs font-semibold text-emerald-300">independent</span>}
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-1.5 text-sm text-slate-300">
          <p className="flex items-center gap-2"><Icon name="shield" className="h-4 w-4 text-signal-400" />Leads show patterns, never causes.</p>
          <p className="flex items-center gap-2"><Icon name="alert" className="h-4 w-4 text-signal-400" />Not connected to eDAR, iRAD, MoRTH or any official system.</p>
          <p className="pt-2 text-xs text-slate-400">{PROJECT_TITLE}</p>
        </div>
      </section>

      <section className="flex items-center bg-paper px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          {repo.mode === 'demo' ? (
            <>
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-signal-400 px-2 py-1 text-xs font-bold text-asphalt-900">DEMO MODE</span>
                <span className="text-sm font-semibold text-ink">Demo mode: no account needed</span>
              </div>
              <h2 className="font-display text-3xl font-bold text-ink">Pick a role to start</h2>
              <p className="mt-1 text-sm text-ink-soft">All records are <strong>DEMONSTRATION ONLY</strong>, saved in this browser.</p>
              <div className="mt-5 grid gap-2.5">
                {repo.demoUsers!().map((u) => (
                  <button key={u.id} disabled={busy} onClick={() => demo(u.id)} className="group flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-signal-400 hover:shadow-md disabled:opacity-60">
                    <Avatar name={u.name} size="lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-ink">{u.name}</span>
                      <span className="block truncate text-sm text-ink-soft">{ROLE_LABEL[u.role]}</span>
                    </span>
                    <Icon name="arrowRight" className="h-5 w-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-asphalt-800" />
                    <span className="sr-only">{ROLE_BLURB[u.role]}</span>
                  </button>
                ))}
              </div>
              {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
            </>
          ) : (
            <Card className="p-5 sm:p-6">
              <h2 className="font-display text-2xl font-semibold text-ink">{mode === 'in' ? 'Sign in' : 'Create an account'}</h2>
              <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
                {mode === 'up' && <Field label="Full name" required><TextInput value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>}
                <Field label="Email" required><TextInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
                <Field label="Password" required hint={mode === 'up' ? 'At least 8 characters.' : undefined}><TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></Field>
                {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
                {info && <Notice>{info}</Notice>}
                <Button type="submit" variant="primary" loading={busy} className="w-full">{mode === 'in' ? 'Sign in' : 'Create account'}</Button>
              </form>
              <button className="mt-4 text-sm text-brand-700 underline" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(''); }}>{mode === 'in' ? 'Need an account? Create one' : 'Already have an account? Sign in'}</button>
              <p className="mt-3 text-xs text-ink-soft">New accounts start as Action Owner. An administrator assigns other roles.</p>
            </Card>
          )}
        </div>
      </section>
      <Toasts />
    </div>
  );
}
