import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { ACTION_STATUS_LABEL, INV_STATUS_LABEL, PRIORITY_LABEL } from '../lib/constants';
import type { ActionStatus, InvStatus, Priority } from '../lib/types';
import { useApp } from '../store/AppContext';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ------------------------------------------------------------------------------------------------ buttons
type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-signal-400 text-asphalt-900 shadow-[0_1px_0_rgba(0,0,0,.18)] hover:bg-signal-500 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none',
  secondary: 'bg-white text-ink border border-slate-300 hover:border-slate-400 hover:bg-slate-50 disabled:text-slate-400',
  danger: 'bg-white text-red-700 border border-red-300 hover:bg-red-50 disabled:text-slate-400',
  ghost: 'text-brand-700 hover:bg-brand-50 disabled:text-slate-400',
};
export function Button({ variant = 'secondary', loading, className, children, disabled, type = 'button', size = 'md', ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean; size?: 'sm' | 'md' }) {
  return (
    <button type={type} disabled={disabled || loading}
      className={cx('inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed',
        size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-sm', VARIANT[variant], className)} {...rest}>
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function LinkButton({ href, variant = 'secondary', children, className }: { href: string; variant?: Variant; children: ReactNode; className?: string }) {
  return <a href={`#${href}`} className={cx('inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors', VARIANT[variant], className)}>{children}</a>;
}

export function Spinner({ small }: { small?: boolean }) {
  return <span role="status" aria-label="Loading" className={cx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent', small ? 'h-4 w-4' : 'h-6 w-6')} />;
}

// ------------------------------------------------------------------------------------------------ badges
type Tone = 'slate' | 'blue' | 'amber' | 'red' | 'green' | 'teal' | 'violet';
const TONE: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-800 ring-blue-200',
  amber: 'bg-amber-50 text-amber-900 ring-amber-300',
  red: 'bg-red-50 text-red-800 ring-red-200',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  teal: 'bg-brand-50 text-brand-800 ring-brand-100',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
};
const DOT: Record<Tone, string> = { slate: 'bg-slate-400', blue: 'bg-blue-500', amber: 'bg-amber-500', red: 'bg-red-500', green: 'bg-emerald-500', teal: 'bg-brand-500', violet: 'bg-violet-500' };
export function Badge({ tone = 'slate', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', TONE[tone], className)}>{dot && <span className={cx('h-1.5 w-1.5 rounded-full', DOT[tone])} aria-hidden />}{children}</span>;
}

const INV_TONE: Record<InvStatus, Tone> = {
  open: 'slate', investigating: 'blue', waiting_info: 'amber', actions_in_progress: 'teal',
  awaiting_verification: 'violet', ready_to_close: 'green', closed: 'slate',
};
export const InvStatusBadge = ({ status }: { status: InvStatus }) => <Badge dot tone={INV_TONE[status]}>{INV_STATUS_LABEL[status]}</Badge>;

const ACT_TONE: Record<ActionStatus, Tone> = { assigned: 'slate', in_progress: 'blue', submitted: 'violet', returned: 'amber', verified: 'green', cancelled: 'slate' };
export const ActionStatusBadge = ({ status }: { status: ActionStatus }) => <Badge dot tone={ACT_TONE[status]}>{ACTION_STATUS_LABEL[status]}</Badge>;

const PRI_TONE: Record<Priority, Tone> = { low: 'slate', medium: 'blue', high: 'amber', critical: 'red' };
export const PriorityBadge = ({ priority }: { priority: Priority }) => <Badge tone={PRI_TONE[priority]}>{PRIORITY_LABEL[priority]} priority</Badge>;

export const DemoBadge = ({ label = 'DEMONSTRATION ONLY' }: { label?: string }) => <Badge tone="amber" className="font-semibold">{label}</Badge>;
export const OverdueBadge = ({ text = 'Overdue' }: { text?: string }) => <Badge tone="red">{text}</Badge>;

// ------------------------------------------------------------------------------------------------ layout bits
export function Card({ children, className, as: Tag = 'div', id }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'article'; id?: string }) {
  return <Tag id={id} className={cx('rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(14,23,38,.04),0_8px_24px_-14px_rgba(14,23,38,.14)]', className)}>{children}</Tag>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-4xl font-bold leading-none text-ink sm:text-[2.6rem]">{title}</h1>
        {subtitle && <div className="mt-2 max-w-2xl text-sm text-ink-soft">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Section({ title, hint, action, children, id }: { title: string; hint?: ReactNode; action?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mb-8 min-w-0">
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-tight text-ink">{title}</h2>
          {hint && <p className="mt-0.5 hidden text-sm text-ink-soft sm:block">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-full bg-asphalt-800" aria-hidden><span className="lane block h-[3px] w-6" /></span>
      <p className="font-display text-xl font-semibold text-ink">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'error'; title?: string; children: ReactNode }) {
  const c = tone === 'warn' ? 'border-amber-300 bg-amber-50 text-amber-950' : tone === 'error' ? 'border-red-300 bg-red-50 text-red-900' : 'border-brand-100 bg-brand-50 text-brand-800';
  const bar = tone === 'warn' ? 'bg-signal-400' : tone === 'error' ? 'bg-red-500' : 'bg-brand-500';
  return (
    <div role={tone === 'error' ? 'alert' : undefined} className={cx('relative overflow-hidden rounded-xl border py-3 pl-5 pr-4 text-sm', c)}>
      <span className={cx('absolute inset-y-0 left-0 w-1.5', bar)} aria-hidden />
      {title && <p className="font-semibold">{title}</p>}
      <div className={title ? 'mt-0.5' : ''}>{children}</div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ forms
export const inputCls = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-ink placeholder:text-slate-400 focus:border-brand-500 disabled:bg-slate-100';

export function Field({ label, hint, error, required, children }: { label: string; hint?: ReactNode; error?: string; required?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <div>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold text-ink">{label}{required && <span className="text-red-600" aria-hidden> *</span>}</span>
        {children}
      </label>
      {hint && !error && <p id={`${id}-h`} className="mt-1 text-xs text-ink-soft">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{error}</p>}
    </div>
  );
}
export const TextInput = ({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) => <input className={cx(inputCls, className)} {...p} />;
export const TextArea = ({ className, rows = 3, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea rows={rows} className={cx(inputCls, className)} {...p} />;
export const Select = ({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select className={cx(inputCls, className)} {...p}>{children}</select>;

// ------------------------------------------------------------------------------------------------ modal & toasts
export function Modal({ open, title, onClose, children, wide }: { open: boolean; title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-asphalt-900/60 p-0 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
        className={cx('max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl', wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-md p-1 text-slate-500 hover:bg-slate-100">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="no-print pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'}
          className={cx('pointer-events-auto flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg',
            t.kind === 'error' ? 'border-red-300 bg-red-50 text-red-900' : 'border-emerald-300 bg-emerald-50 text-emerald-900')}>
          <span>{t.text}</span>
          <button onClick={() => dismissToast(t.id)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">✕</button>
        </div>
      ))}
    </div>
  );
}

export function KeyValue({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k}><dt className="text-xs font-semibold text-ink-soft">{k}</dt><dd className="mt-0.5 text-sm text-ink">{v || <span className="text-slate-400">Not recorded</span>}</dd></div>
      ))}
    </dl>
  );
}

// ------------------------------------------------------------------------------------------------ visual helpers
export const ICONS = {
  home: 'M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',
  search: 'M11 4a7 7 0 105.2 11.7l4.5 4.5 1.4-1.4-4.5-4.5A7 7 0 0011 4z',
  case: 'M9 3h6l1 2h3a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1h3zM8 11h8M8 15h5',
  pin: 'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zm0-8.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  alert: 'M12 9v4m0 4h.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  check: 'M5 13l4 4L19 7',
  shield: 'M12 3l8 3v6c0 4.5-3.2 8.2-8 9-4.8-.8-8-4.5-8-9V6zM9 12l2 2 4-4',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  arrowUp: 'M12 19V5m0 0l-6 6m6-6l6 6',
  arrowDown: 'M12 5v14m0 0l6-6m-6 6l-6-6',
  arrowRight: 'M5 12h14m0 0l-6-6m6 6l-6 6',
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zm8 9a4 4 0 100-8 4 4 0 000 8z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-8 9a8 8 0 0116 0',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
} as const;
export type IconName = keyof typeof ICONS;
export const Icon = ({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) => (
  <svg viewBox="0 0 24 24" className={cx('shrink-0', className)} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICONS[name]} /></svg>
);

const AVATAR_BG = ['bg-brand-600', 'bg-violet-600', 'bg-emerald-600', 'bg-rose-600', 'bg-amber-600', 'bg-sky-600'];
export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  const bg = AVATAR_BG[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_BG.length];
  return <span aria-hidden className={cx('inline-grid shrink-0 place-items-center rounded-full font-semibold text-white', bg, size === 'sm' ? 'h-6 w-6 text-[10px]' : size === 'lg' ? 'h-11 w-11 text-base' : 'h-8 w-8 text-xs')}>{initials}</span>;
}

/** A thin bar showing done/total. The label is for screen readers; the figure is shown beside it by the caller. */
export function Progress({ done, total, tone = 'green', label }: { done: number; total: number; tone?: 'green' | 'brand'; label: string }) {
  const pctDone = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
      <div className={cx('bar-grow h-full rounded-full', tone === 'green' ? 'bg-emerald-500' : 'bg-brand-500')} style={{ width: `${pctDone}%` }} />
    </div>
  );
}
