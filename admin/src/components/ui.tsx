'use client';

// The handful of building blocks every admin page is made of.

import Link from 'next/link';
import {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Icon } from './icons';

const cx = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(' ');

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  busy?: boolean;
};

export function Button({
  variant = 'secondary',
  size = 'md',
  busy,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || busy}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] font-semibold transition-colors',
        size === 'md' ? 'h-9 px-3.5 text-sm' : 'h-7 px-2.5 text-xs',
        'disabled:cursor-not-allowed disabled:opacity-45',
        variant === 'primary' &&
          'bg-gradient-to-b from-[#d3a469] to-gold-dark text-on-gold shadow-[0_1px_2px_rgb(0_0_0/0.4)] hover:brightness-110',
        variant === 'secondary' &&
          'border border-outline-variant/70 bg-surface-mid text-on-surface hover:border-outline hover:bg-surface-high',
        variant === 'danger' &&
          'border border-danger/35 text-danger hover:border-danger/70 hover:bg-danger/10',
        variant === 'ghost' && 'text-muted hover:bg-surface-high hover:text-on-surface',
        className,
      )}
    >
      {busy ? 'Working…' : children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs leading-relaxed text-outline">{hint}</span>}
    </label>
  );
}

const control =
  'w-full rounded-[10px] border border-outline-variant/70 bg-surface-lowest px-3 py-2 text-sm text-on-surface outline-none transition-colors placeholder:text-outline/80 hover:border-outline/70 focus:border-gold/80 focus:ring-2 focus:ring-gold/15';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(control, 'h-9 py-0', props.className)} />;
}

export function Textarea(
  props: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> },
) {
  return <textarea {...props} className={cx(control, 'resize-y leading-relaxed', props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cx(control, 'h-9 py-0 pr-8', props.className)} />;
}

/** A search box with its magnifier. */
export function SearchInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className={cx('relative block', props.className)}>
      <Icon
        name="search"
        size={16}
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-outline"
      />
      <input {...props} type="search" className={cx(control, 'h-9 py-0 pl-9')} />
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('rounded-[14px] border border-surface-high bg-surface-low p-5', className)}>
      {children}
    </div>
  );
}

/** A titled part of a page: its heading, actions, and what it holds. */
export function Panel({
  title,
  meta,
  actions,
  children,
  className,
  flush,
}: {
  title: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  /** No padding around the content: for tables and lists edge to edge. */
  flush?: boolean;
}) {
  return (
    <section
      className={cx('rounded-[14px] border border-surface-high bg-surface-low', className)}
    >
      <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-surface-high px-5 py-3">
        <div className="flex min-w-0 items-baseline gap-3">
          <h2 className="font-serif text-lg leading-tight">{title}</h2>
          {meta && <span className="text-xs text-outline">{meta}</span>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className={flush ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

export type Tone = 'neutral' | 'gold' | 'ok' | 'danger' | 'warn';

const TONE_TEXT: Record<Tone, string> = {
  neutral: 'text-muted',
  gold: 'text-gold',
  ok: 'text-ok',
  danger: 'text-danger',
  warn: 'text-warn',
};

const TONE_DOT: Record<Tone, string> = {
  neutral: 'bg-outline',
  gold: 'bg-gold',
  ok: 'bg-ok',
  danger: 'bg-danger',
  warn: 'bg-warn',
};

/** A small status label: a dot and a word, in the colour of what it means. */
export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-px text-[11px] font-semibold leading-[18px]',
        tone === 'neutral'
          ? 'border-outline-variant/70 bg-surface-mid'
          : 'border-current/25 bg-current/[0.07]',
        TONE_TEXT[tone],
      )}
    >
      <span className={cx('size-1.5 rounded-full', TONE_DOT[tone])} />
      <span className={tone === 'neutral' ? 'text-muted' : ''}>{children}</span>
    </span>
  );
}

/** Just the dot of a status, with its meaning for screen readers. */
export function Dot({ tone, label, pulse }: { tone: Tone; label: string; pulse?: boolean }) {
  return (
    <span role="img" aria-label={label} title={label} className="relative inline-flex size-2">
      {pulse && (
        <span className={cx('absolute inset-0 animate-ping rounded-full opacity-50', TONE_DOT[tone])} />
      )}
      <span className={cx('relative size-2 rounded-full', TONE_DOT[tone])} />
    </span>
  );
}

/** A choice of one among a few, as buttons in a row. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex flex-wrap gap-0.5 rounded-[11px] border border-surface-high bg-surface-lowest p-0.5"
    >
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'inline-flex h-8 items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-semibold transition-colors',
            o.value === value
              ? 'bg-surface-high text-on-surface shadow-[0_1px_2px_rgb(0_0_0/0.35)]'
              : 'text-outline hover:text-on-surface',
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className="font-mono text-[11px] text-outline">{o.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** How far a reading is towards its goal. */
export function Meter({
  value,
  goal,
  ink = 'bg-gold',
  label,
}: {
  value: number;
  goal: number;
  ink?: string;
  label: string;
}) {
  const fraction = goal > 0 ? Math.min(1, value / goal) : 0;
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={goal}
      aria-valuenow={value}
      className="block h-1 overflow-hidden rounded-full bg-surface-high"
    >
      <span className={cx('block h-full rounded-full', ink)} style={{ width: `${fraction * 100}%` }} />
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Where the page sits: a link up to its list. */
  back?: { href: string; label: string };
  /** Under the title: facts about what the page shows. */
  children?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link
          href={back.href}
          className="mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-outline hover:text-gold"
        >
          <Icon name="back" size={15} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="font-serif text-[28px] font-semibold leading-tight tracking-[-0.01em]">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 max-w-[70ch] text-sm leading-relaxed text-muted">{subtitle}</p>}
          {children}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function ErrorText({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className="my-3 flex items-start gap-2 rounded-[10px] border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
    >
      <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
      {error instanceof Error ? error.message : String(error)}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-10 text-center text-sm text-outline">{children}</p>;
}

export function Loading() {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-outline" aria-live="polite">
      <span className="size-3.5 animate-spin rounded-full border-2 border-outline-variant border-t-gold" />
      Loading…
    </div>
  );
}

/** A dialog over the page; Escape or the backdrop closes it. */
export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-[2px] sm:p-10"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'w-full rounded-[16px] border border-surface-high bg-surface-low shadow-[0_24px_60px_rgb(0_0_0/0.55)]',
          wide ? 'max-w-3xl' : 'max-w-lg',
        )}
      >
        <div className="flex items-center justify-between border-b border-surface-high px-6 py-4">
          <h2 className="font-serif text-xl">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-outline hover:bg-surface-high hover:text-on-surface"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Table({
  head,
  children,
  bare,
}: {
  head: string[];
  children: ReactNode;
  /** Inside a Panel: no frame of its own. */
  bare?: boolean;
}) {
  return (
    <div className={cx('overflow-x-auto', !bare && 'rounded-[14px] border border-surface-high')}>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-surface-high bg-surface-low">
            {head.map((label, i) => (
              <th
                key={`${label}-${i}`}
                className="whitespace-nowrap px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-outline"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-high/80 [&>tr]:transition-colors [&>tr:hover]:bg-surface-mid/60">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

export function time(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** 135 → "2 h 15 min". */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

/** 55 → "55 s", 338 → "5 min 38 s", 17640 → "4 h 54 min". */
export function span(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  if (seconds >= 3600) return duration(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${Math.floor(seconds / 60)} min${s ? ` ${s} s` : ''}`;
}

export function dateTime(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '—';
}

/** "just now", "4 min ago", "3 h ago", or the date for older. */
export function ago(iso: string | null): string {
  if (!iso) return 'never';
  const seconds = (Date.now() - Date.parse(iso)) / 1000;
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  return new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** "Abdelrahman Mamdouh" → "AM". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

type MenuItem = { label: string; onClick: () => void; danger?: boolean; disabled?: boolean };

/** A "more" button with a short list of rarer actions. */
export function Menu({ label, items }: { label: string; items: (MenuItem | false)[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  const shown = items.filter((item): item is MenuItem => !!item);
  return (
    <div ref={box} className="relative">
      <button
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex size-8 items-center justify-center rounded-[9px] text-outline hover:bg-surface-high hover:text-on-surface"
      >
        <Icon name="more" size={18} strokeWidth={2.6} />
      </button>
      {open && (
        <ul
          role="menu"
          className="absolute right-0 top-9 z-30 min-w-48 rounded-[12px] border border-surface-high bg-surface-mid p-1 shadow-[0_12px_32px_rgb(0_0_0/0.5)]"
        >
          {shown.map((item) => (
            <li key={item.label} role="none">
              <button
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
                className={cx(
                  'w-full rounded-[8px] px-3 py-2 text-left text-sm font-semibold disabled:opacity-40',
                  item.danger
                    ? 'text-danger hover:bg-danger/10'
                    : 'text-on-surface hover:bg-surface-high',
                )}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export { cx };
