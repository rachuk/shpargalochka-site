'use client';

import { useId, useState } from 'react';
import { initials, type ExpertStats } from '@/lib/cabinet';

// Avatar colours: teal family plus a few calm hues, picked by name so a person keeps theirs.
const AVATAR_BG = ['#0D9488', '#0F766E', '#0E7490', '#4F46E5', '#7C3AED', '#B45309', '#BE185D', '#15803D'];

function hueFor(name: string): string {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_BG[h % AVATAR_BG.length];
}

export function StarIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="var(--cab-star)" aria-hidden="true">
      <path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.36 1.12l1.07 3.3c.3.91-.76 1.68-1.54 1.11l-2.8-2.03a1 1 0 00-1.18 0l-2.8 2.03c-.78.57-1.83-.2-1.54-1.12l1.07-3.29a1 1 0 00-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" />
    </svg>
  );
}

interface AvatarProps {
  name: string;
  size?: number;
  stats?: ExpertStats | null;
  /** Show the rating / "Новачок" pill under the avatar. */
  withPill?: boolean;
  /** Profile photo URL; defaults to the one in stats. Initials when there is none. */
  photo?: string | null;
}

export function ExpertAvatar({ name, size = 64, stats, withPill = true, photo }: AvatarProps) {
  const rating = stats?.rating;
  const src = photo ?? stats?.avatar ?? null;
  const [broken, setBroken] = useState(false);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size + (withPill ? 8 : 0) }}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={size} height={size} loading="lazy" onError={() => setBroken(true)}
          className="rounded-full object-cover bg-slate-100" style={{ width: size, height: size }} />
      ) : (
        <div
          className="rounded-full flex items-center justify-center text-white font-semibold select-none"
          style={{ width: size, height: size, background: hueFor(name), fontSize: size * 0.34 }}
          aria-hidden="true"
        >
          {initials(name)}
        </div>
      )}
      {stats?.is_online && (
        <span
          className="absolute rounded-full ring-2 ring-white"
          style={{ width: size * 0.2, height: size * 0.2, top: size * 0.04, right: size * 0.04, background: 'var(--cab-online)' }}
          title="Онлайн"
        >
          <span className="sr-only">Онлайн</span>
        </span>
      )}
      {withPill && stats && (
        <span className="absolute left-1/2 -translate-x-1/2 bottom-0 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white shadow-sm border border-[var(--dash-border)] text-xs font-semibold text-[var(--dash-text)] whitespace-nowrap">
          {rating != null ? (<><StarIcon />{rating.toFixed(1)}</>) : stats.is_new ? 'Новачок' : '—'}
        </span>
      )}
    </div>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--dash-accent)] text-white shrink-0" title="Перевірений експерт: документи підтверджено">
      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 011.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" /></svg>
      <span className="sr-only">Перевірений експерт</span>
    </span>
  );
}

export function OnTimeBadge({ percent }: { percent: number }) {
  return (
    <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-full bg-sky-50 text-sky-700 text-[11px] font-semibold shrink-0" title={`${percent}% робіт здано вчасно`}>
      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>
      {percent}%
    </span>
  );
}

const LEVEL_BADGE = {
  experienced: { label: 'Досвідчений', title: 'Досвідчений експерт: щонайменше 5 виконаних робіт і рейтинг від 4,3', cls: 'bg-violet-50 text-violet-700' },
  pro: { label: 'Профі', title: 'Профі: щонайменше 15 виконаних робіт і рейтинг від 4,5', cls: 'bg-amber-50 text-amber-800' },
} as const;

/** The expert's trust level, from «Досвідчений» up (bot/services/executor_program.py). */
export function LevelBadge({ level }: { level?: 'experienced' | 'pro' | null }) {
  if (!level || !(level in LEVEL_BADGE)) return null;
  const b = LEVEL_BADGE[level];
  return (
    <span className={`inline-flex items-center gap-1 h-5 px-1.5 rounded-full text-[11px] font-semibold shrink-0 ${b.cls}`} title={b.title}>
      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4z" strokeLinejoin="round" /></svg>
      {b.label}
    </span>
  );
}

/** Shield next to a price; explains the safe deal on hover and on keyboard focus. */
export function SafeDeal() {
  const [open, setOpen] = useState(false);
  const tipId = useId();
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="p-0.5 -m-0.5 text-[var(--dash-accent)] rounded focus-visible:outline-2 focus-visible:outline-[var(--color-brand-500)]"
        aria-describedby={open ? tipId : undefined}
        aria-label="Безпечна угода"
        // iPhone Safari does not focus a tapped button, so a touch toggles the hint
        // (a tap also fires mouseenter, which is why this is not a plain onClick toggle).
        onPointerUp={e => { if (e.pointerType !== 'mouse') setOpen(v => !v); }}
        onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
      >
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" strokeLinejoin="round" />
          <path d="M9 12l2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <span id={tipId} role="tooltip" className="absolute z-30 bottom-full left-0 mb-2 w-64 rounded-xl bg-slate-900 text-white text-xs leading-relaxed p-3 shadow-lg">
          <strong className="block mb-1">Безпечна угода</strong>
          Гроші заморожені на платформі, поки ви не приймете роботу. 10 днів після терміну здачі — на перевірку й безкоштовні правки. Якщо робота не відповідає вимогам — повернемо кошти.
        </span>
      )}
    </span>
  );
}
