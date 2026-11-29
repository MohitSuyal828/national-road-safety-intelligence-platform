import { createContext, useContext, useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react';

// A tiny hash router. Hash URLs work on any static host (including Vercel) with no rewrite rules.
export interface Route { path: string; query: URLSearchParams }

function parse(): Route {
  let h = window.location.hash.replace(/^#/, '') || '/';
  // Supabase auth redirects arrive as #access_token=... or #error=...; they are not app routes.
  if (!h.startsWith('/')) h = '/';
  const [path, q] = h.split('?');
  return { path: path || '/', query: new URLSearchParams(q ?? '') };
}

const Ctx = createContext<Route>({ path: '/', query: new URLSearchParams() });

export function RouterProvider({ children }: { children: ReactNode }) {
  const [route, setRoute] = useState<Route>(parse);
  useEffect(() => {
    const on = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return <Ctx.Provider value={route}>{children}</Ctx.Provider>;
}

export const useRoute = () => useContext(Ctx);
export const navigate = (to: string) => { window.location.hash = to; };

export function Link({ to, children, ...rest }: { to: string; children: ReactNode } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return <a href={`#${to}`} {...rest}>{children}</a>;
}

/** Matches "/investigations/:id" style patterns. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/').filter(Boolean), b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}
