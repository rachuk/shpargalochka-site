'use client';

import { useState } from 'react';
import { listedPrice, plural, shortName, uah, type Offer } from '@/lib/cabinet';
import { ExpertAvatar, LevelBadge, OnTimeBadge, SafeDeal, VerifiedBadge } from './ExpertBits';
import { FavoriteButton, NoteLine } from './ExpertActions';
import { relationOf, saveRelation, useRelations } from '@/lib/relations';

interface OfferCardProps {
  offer: Offer;
  /** Hide the choose button (not the customer, or an executor is already chosen). */
  canChoose: boolean;
  onChoose: () => void;
  onChat: () => void;
  onProfile: () => void;
  /** Customer only: decline the offer, as "Відмовитись" in the bot. */
  onDecline?: () => void;
  /** Customer only: called after the expert is hidden («не показувати»). */
  onHidden?: () => void;
}

export default function OfferCard({ offer, canChoose, onChoose, onChat, onProfile, onDecline, onHidden }: OfferCardProps) {
  const [menu, setMenu] = useState(false);
  const [hiding, setHiding] = useState<'' | 'ask' | 'busy'>('');
  const rel = relationOf(useRelations(), offer.executor_id);
  const s = offer.expert;
  const name = shortName(offer.client_name || 'Експерт');
  const unread = offer.chat?.unread ?? 0;
  const price = listedPrice(offer);
  const jobs = s?.completed_jobs ?? 0;
  const reviews = s?.reviews_count ?? 0;

  return (
    <article
      className="cab-card cab-card-hover relative flex flex-col min-w-0 p-5 sm:p-6"
      style={offer.is_recommended ? { border: '2px solid var(--cab-recommend)' } : undefined}
      aria-label={`Відгук від ${name}`}
    >
      {offer.is_recommended && (
        <span className="absolute -top-3 left-6 h-6 px-2.5 rounded-full bg-[var(--cab-recommend)] text-white text-xs font-semibold inline-flex items-center"
          title="Найвигідніша ціна серед перевірених експертів з рейтингом від 4,5">
          Рекомендуємо
        </span>
      )}

      {onDecline && (
        <div className="absolute top-3 right-3 flex items-center">
          <FavoriteButton expertId={offer.executor_id} name={offer.client_name || 'Експерт'} />
          <button type="button" onClick={() => setMenu(v => !v)} onBlur={() => setTimeout(() => setMenu(false), 150)}
            aria-haspopup="menu" aria-expanded={menu} aria-label="Ще дії з відгуком"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--dash-text-muted)] hover:bg-slate-100">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
          </button>
          {menu && (
            <div role="menu" className="absolute right-0 top-full mt-1 w-60 rounded-xl bg-white shadow-xl border border-[var(--dash-border)] py-1 z-20">
              <button type="button" role="menuitem" onMouseDown={e => e.preventDefault()} onClick={() => { setMenu(false); onProfile(); }} className="w-full text-left px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-slate-50">Профіль експерта</button>
              <button type="button" role="menuitem" onMouseDown={e => e.preventDefault()} onClick={() => { setMenu(false); saveRelation(offer.executor_id, { favorite: !rel.favorite }).catch(() => {}); }} className="w-full text-left px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-slate-50">{rel.favorite ? 'Прибрати з обраних' : 'Додати в обрані'}</button>
              <button type="button" role="menuitem" onMouseDown={e => e.preventDefault()} onClick={() => { setMenu(false); onDecline(); }} className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">Не цікавить, відхилити</button>
              <button type="button" role="menuitem" onMouseDown={e => e.preventDefault()} onClick={() => { setMenu(false); setHiding('ask'); }} className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">Не показувати експерта</button>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-4">
        <button type="button" onClick={onProfile} className="rounded-full focus-visible:outline-2 focus-visible:outline-[var(--color-brand-500)]" aria-label={`Профіль ${name}`}>
          <ExpertAvatar name={offer.client_name || 'Експерт'} stats={s} />
        </button>
        <div className="min-w-0 flex-1">
          <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 min-w-0 ${onDecline ? 'pr-[68px]' : ''}`}>
            <button type="button" onClick={onProfile} className="font-semibold text-[17px] leading-6 text-[var(--dash-text)] hover:text-[var(--dash-accent)] truncate max-w-full text-left">
              {name}
            </button>
            {s?.verified && <VerifiedBadge />}
            <LevelBadge level={s?.level} />
            {s?.on_time_percent != null && s.on_time_percent >= 90 && <OnTimeBadge percent={s.on_time_percent} />}
          </div>
          {onDecline && rel.note && (
            <NoteLine text={rel.note} className="mt-1" />
          )}
          <p className="text-[13px] leading-[18px] text-[var(--dash-text-muted)] truncate mt-0.5">
            {s?.education || 'Освіту не вказано'}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[13px] text-[var(--dash-text)] [&>span]:whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <svg className="w-4 h-4 text-[var(--dash-text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" strokeLinejoin="round" /><path d="M14 3v5h5" strokeLinejoin="round" /></svg>
              {jobs} {plural(jobs, 'робота', 'роботи', 'робіт')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <svg className="w-4 h-4 text-[var(--dash-text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" strokeLinejoin="round" /></svg>
              {reviews} {plural(reviews, 'відгук', 'відгуки', 'відгуків')}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-[15px] leading-[22px] text-[var(--dash-text)] min-h-[48px]">
        {offer.question?.trim() ? (
          <p className="line-clamp-2">{offer.question}</p>
        ) : (
          <p className="text-[var(--dash-text-muted)]">
            Експерт не залишив коментар.{' '}
            <button type="button" onClick={onChat} className="font-semibold text-[var(--dash-accent)] hover:underline">Почніть чат</button>, щоб обговорити завдання.
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 sm:flex-nowrap [&>button]:flex-1 sm:[&>button]:flex-none">
        <div className="flex items-center gap-2 w-full sm:w-auto sm:mr-auto min-h-[44px]">
          {price ? (
            <>
              <SafeDeal />
              <span className="font-[family-name:var(--font-heading)] font-bold text-2xl leading-7 text-[var(--dash-text)] whitespace-nowrap">{uah(price)}</span>
            </>
          ) : (
            <span className="text-sm text-[var(--dash-text-muted)]">Ціна договірна</span>
          )}
        </div>
        {canChoose && (
          price ? (
            <button type="button" onClick={onChoose} className="cab-btn cab-btn-outline">Обрати експерта</button>
          ) : (
            <button type="button" onClick={onChat} className="cab-btn cab-btn-outline">Запитати ціну</button>
          )
        )}
        <button type="button" onClick={onChat} className={`cab-btn relative ${unread ? 'cab-btn-primary' : 'cab-btn-soft'}`}>
          <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" strokeLinejoin="round" /></svg>
          Написати
          {unread > 0 && (
            <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-[var(--cab-unread)] text-white text-xs font-bold inline-flex items-center justify-center ring-2 ring-white">
              {unread}<span className="sr-only"> непрочитаних</span>
            </span>
          )}
        </button>
      </div>
      {hiding && (
        <div className="absolute inset-0 z-30 rounded-[inherit] bg-white/95 backdrop-blur-[1px] p-5 sm:p-6 flex flex-col justify-center" role="alertdialog" aria-labelledby={`hide-${offer.id}`}>
          <p id={`hide-${offer.id}`} className="font-semibold text-[17px] text-[var(--dash-text)]">Не показувати {name}?</p>
          <p className="mt-1 text-[14px] leading-5 text-[var(--dash-text-muted)]">
            Відгуки цього експерта на ваші завдання зникнуть, а ваших нових завдань експерт не побачить. Повернути можна в розділі «Експерти» → «Приховані».
          </p>
          <div className="mt-4 flex flex-col min-[400px]:flex-row gap-2">
            <button type="button" disabled={hiding === 'busy'} className="cab-btn !bg-red-600 !text-white hover:!bg-red-700"
              onClick={async () => { setHiding('busy'); try { await saveRelation(offer.executor_id, { blocked: true }); onHidden?.(); } catch { setHiding('ask'); } }}>
              {hiding === 'busy' ? 'Приховуємо…' : 'Не показувати'}
            </button>
            <button type="button" onClick={() => setHiding('')} className="cab-btn cab-btn-soft">Скасувати</button>
          </div>
        </div>
      )}
    </article>
  );
}
