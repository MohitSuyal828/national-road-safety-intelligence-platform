import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Db, Profile } from '../lib/types';
import { WorkflowError, type Command } from '../lib/workflow';
import { createDemoRepo } from '../repo/demoRepo';
import type { Repo } from '../repo/types';

interface Toast { id: number; kind: 'ok' | 'error'; text: string }

interface AppState {
  repo: Repo;
  user: Profile | null;
  db: Db | null;
  booting: boolean;
  bootError: string | null;
  toasts: Toast[];
  dismissToast: (id: number) => void;
  notify: (kind: Toast['kind'], text: string) => void;
  refresh: () => Promise<void>;
  /** Runs a command, reloads the data, shows a toast. Throws on failure so forms can show the message. */
  run: (cmd: Command, successText?: string) => Promise<{ id?: string }>;
  signedIn: (p: Profile) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside provider');
  return c;
};

export function errorText(e: unknown): string {
  if (e instanceof WorkflowError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Something went wrong. Please try again.';
}

async function chooseRepo(): Promise<Repo> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (url && key) {
    const { createSupabaseRepo } = await import('../repo/supabaseRepo');
    return createSupabaseRepo(url, key);
  }
  return createDemoRepo();
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [repo, setRepo] = useState<Repo | null>(null);
  const [user, setUser] = useState<Profile | null>(null);
  const [db, setDb] = useState<Db | null>(null);
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const notify = useCallback((kind: Toast['kind'], text: string) => {
    const id = ++seq.current;
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 8000 : 4000);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  useEffect(() => {
    (async () => {
      try {
        const r = await chooseRepo();
        setRepo(r);
        const u = await r.restoreSession();
        if (u) { setUser(u); setDb(await r.load()); }
      } catch (e) {
        setBootError(errorText(e));
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  const refresh = useCallback(async () => { if (repo) setDb(await repo.load()); }, [repo]);

  const run = useCallback(async (cmd: Command, successText?: string) => {
    if (!repo || !user) throw new WorkflowError('forbidden', 'You are not signed in.');
    const r = await repo.dispatch(user, cmd);
    await refresh();
    if (successText) notify('ok', successText);
    return r;
  }, [repo, user, refresh, notify]);

  const signedIn = useCallback(async (p: Profile) => {
    setUser(p);
    if (repo) setDb(await repo.load());
  }, [repo]);

  const signOut = useCallback(async () => {
    await repo?.signOut();
    setUser(null); setDb(null);
    window.location.hash = '/';
  }, [repo]);

  const value = useMemo(() => (repo ? { repo, user, db, booting, bootError, toasts, dismissToast, notify, refresh, run, signedIn, signOut } : null),
    [repo, user, db, booting, bootError, toasts, dismissToast, notify, refresh, run, signedIn, signOut]);

  if (!value) {
    return <div className="grid h-full place-items-center p-8 text-center text-ink-soft">{bootError ? <p role="alert">Could not start the app: {bootError}</p> : <p>Loading…</p>}</div>;
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
