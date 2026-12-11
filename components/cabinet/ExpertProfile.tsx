'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { fetchAuth } from '@/lib/auth';
import {
  CRITERIA_LABELS, listedPrice, plural, shortName, timeAgo, uah,
  type Criterion, type ExpertProfileData, type ExpertStats, type Offer,
} from '@/lib/cabinet';
import { ExpertAvatar, LevelBadge, StarIcon, VerifiedBadge } from './ExpertBits';
import { RelationPanel } from './ExpertActions';

interface ExpertProfileProps {
  executorId: number;
  name: string;
  /** Stats already known (from the offer); the full profile replaces them once loaded. */
  initialStats?: ExpertStats | null;
  /** Price on the "choose" button; no button without it. */
  price?: number | null;
  canChoose?: boolean;
  onChoose?: () => void;
  onChat?: () => void;
  /** Extra call to action, e.g. "create an order" in the experts catalogue. */
  action?: ReactNode;
  /** The viewer is a customer: show favourite, invite, note and «не показувати». */
  customerTools?: boolean;
  /** Called after the customer hides the expert. */
  onHidden?: () => void;
}

/** Profile drawer content for an offer: price and the choose/chat buttons come from it. */
export function profileForOffer(offer: Offer) {
  return {
    executorId: offer.executor_id,
    name: offer.client_name || 'Експерт',
    initialStats: offer.expert,
    price: listedPrice(offer),
  };
}

function Ring({ value, label, display }: { value: number; label: string; display: string }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const shown = Math.max(0, Math.min(100, value));
  return (
    <div className="flex flex-col items-center text-center w-24">
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--color-brand-100)" strokeWidth="7" />
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--dash-accent)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={`${(shown / 100) * c} ${c}`} transform="rotate(-90 38 38)" />
        <text x="38" y="43" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--dash-text)">{display}</text>
      </svg>
      <span className="mt-1 text-[13px] leading-[18px] text-[var(--dash-text-muted)]">{label}</span>
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {[1, 2, 3, 4, 5].map(i => (
        <span key={i} className={i <= Math.round(value) ? '' : 'opacity-25'}><StarIcon className="w-4 h-4" /></span>
      ))}
    </span>
  );
}

export default function ExpertProfile({ executorId, name, initialStats, price, canChoose, onChoose, onChat, action, customerTools, onHidden }: ExpertProfileProps) {
  const [profile, setProfile] = useState<ExpertProfileData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setProfile(null);
    setError('');
    fetchAuth<ExpertProfileData>(`/executors/${executorId}/`)
      .then(setProfile)
      .catch(() => setError('Не вдалося завантажити профіль'));
  }, [executorId]);

  const s = profile?.stats ?? initialStats ?? null;
  const criteria = (Object.keys(CRITERIA_LABELS) as Criterion[]).filter(k => s?.criteria?.[k] != null);

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="px-6 sm:px-10 pt-16 sm:pt-10 pb-6 flex flex-col sm:flex-row gap-6">
        <ExpertAvatar name={name} stats={s} size={112} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)] truncate">{shortName(name)}</h2>
            {s?.verified && <VerifiedBadge />}
            <LevelBadge level={s?.level} />
          </div>
          <p className="text-[15px] text-[var(--dash-text)] mt-1">{s?.education || 'Освіту не вказано'}</p>
          {s && s.reviews_count > 0 && (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm">
              <span className="inline-flex items-center gap-1" title="Позитивні відгуки"><svg className="w-4 h-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M7 11v9H4v-9h3zm0 0l4-8a2 2 0 012 2v4h5a2 2 0 012 2.3l-1.2 6A2 2 0 0116.8 20H7" strokeLinejoin="round" /></svg>{s.positive_count}</span>
              <span className="inline-flex items-center gap-1" title="Негативні відгуки"><svg className="w-4 h-4 text-rose-500 rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M7 11v9H4v-9h3zm0 0l4-8a2 2 0 012 2v4h5a2 2 0 012 2.3l-1.2 6A2 2 0 0116.8 20H7" strokeLinejoin="round" /></svg>{s.negative_count}</span>
              {s.positive_percent != null && s.positive_percent >= 90 && (
                <span className="font-semibold text-[var(--dash-text)]">
                  Відмінний експерт на основі {s.reviews_count} {plural(s.reviews_count, 'відгуку', 'відгуків', 'відгуків')}
                </span>
              )}
            </p>
          )}
        </div>
        <div className="flex sm:flex-col gap-3 shrink-0">
          {canChoose && price && onChoose ? (
            <button type="button" onClick={onChoose} className="cab-btn cab-btn-primary">Обрати за {uah(price)}</button>
          ) : null}
          {onChat && <button type="button" onClick={onChat} className="cab-btn cab-btn-outline">Чат з експертом</button>}
          {action}
        </div>
      </header>

      {error && <p className="mx-6 sm:mx-10 mb-4 rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      {customerTools && <RelationPanel expertId={executorId} name={name} onHidden={onHidden} />}

      {s && (
        <section className="mx-6 sm:mx-10 rounded-[var(--cab-card-radius)] border border-[var(--dash-border)] p-5 sm:p-6 flex flex-col lg:flex-row gap-6 lg:items-center">
          {criteria.length > 0 ? (
            <dl className="grid grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-2 lg:pr-6 lg:border-r lg:border-[var(--dash-border)]">
              {criteria.map(k => (
                <div key={k} className="contents">
                  <dt className="text-sm text-[var(--dash-text)] text-right">{CRITERIA_LABELS[k]}</dt>
                  <dd><Stars value={s.criteria[k]!} /></dd>
                  <dd className="text-sm font-semibold text-[var(--dash-text)]">{s.criteria[k]!.toFixed(1)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-[var(--dash-text-muted)] lg:pr-6 lg:border-r lg:border-[var(--dash-border)] lg:max-w-[220px]">
              Оцінок ще немає: експерт новий на платформі.
            </p>
          )}
          <div className="flex flex-wrap justify-around gap-2 flex-1">
            <Ring value={Math.min(100, s.completed_jobs)} display={String(s.completed_jobs)} label="Виконано робіт" />
            <Ring value={s.positive_percent ?? 0} display={s.positive_percent != null ? `${s.positive_percent}%` : '—'} label="Позитивних відгуків" />
            <Ring value={s.on_time_percent ?? 0} display={s.on_time_percent != null ? `${s.on_time_percent}%` : '—'} label="Здано вчасно" />
          </div>
        </section>
      )}

      <div className="px-6 sm:px-10 py-8 space-y-8">
        {s?.about && (
          <section>
            <h3 className="font-semibold text-lg text-[var(--dash-text)] mb-2">Про себе</h3>
            <p className="text-[15px] leading-[22px] text-[var(--dash-text)] whitespace-pre-wrap">{s.about}</p>
          </section>
        )}
        {(s?.subjects.length || s?.work_types.length) ? (
          <div className="grid sm:grid-cols-2 gap-8">
            {!!s?.subjects.length && (
              <section>
                <h3 className="font-semibold text-lg text-[var(--dash-text)] mb-3">Предмети</h3>
                <div className="flex flex-wrap gap-2">{s.subjects.map(x => <span key={x} className="cab-chip">{x}</span>)}</div>
              </section>
            )}
            {!!s?.work_types.length && (
              <section>
                <h3 className="font-semibold text-lg text-[var(--dash-text)] mb-3">Типи робіт</h3>
                <div className="flex flex-wrap gap-2">{s.work_types.map(x => <span key={x} className="cab-chip">{x}</span>)}</div>
              </section>
            )}
          </div>
        ) : null}
        <section>
          <h3 className="font-semibold text-lg text-[var(--dash-text)] mb-3">
            Відгуки{s ? ` · ${s.reviews_count}` : ''}
          </h3>
          {!profile ? (
            <div className="space-y-3">{[0, 1].map(i => <div key={i} className="skeleton h-16 rounded-2xl" />)}</div>
          ) : profile.reviews.filter(r => r.text).length === 0 ? (
            <p className="text-sm text-[var(--dash-text-muted)]">Текстових відгуків поки немає.</p>
          ) : (
            <ul className="space-y-3">
              {profile.reviews.filter(r => r.text).slice(0, 20).map(r => (
                <li key={r.id} className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--dash-text-muted)] mb-1">
                    <span className="inline-flex items-center gap-1">{r.type === 'positive' ? <><svg className="w-4 h-4 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M7 11v9H4v-9h3zm0 0l4-8a2 2 0 012 2v4h5a2 2 0 012 2.3l-1.2 6A2 2 0 0116.8 20H7" strokeLinejoin="round" /></svg>Позитивний</> : <><svg className="w-4 h-4 text-rose-500 rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M7 11v9H4v-9h3zm0 0l4-8a2 2 0 012 2v4h5a2 2 0 012 2.3l-1.2 6A2 2 0 0116.8 20H7" strokeLinejoin="round" /></svg>Негативний</>}</span>
                    {r.date && <span>{timeAgo(r.date)}</span>}
                  </div>
                  <p className="text-[15px] leading-[22px] text-[var(--dash-text)]">{r.text}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
