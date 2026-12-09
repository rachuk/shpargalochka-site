'use client';

import { useCallback } from 'react';
import { listedPrice, shortName, timeAgo, uah, type Offer } from '@/lib/cabinet';
import { ExpertAvatar, SafeDeal } from './ExpertBits';
import OfferChat from './OfferChat';

interface CandidatesChatProps {
  offers: Offer[];
  activeId: number;
  canChoose: boolean;
  onSelect: (offer: Offer) => void;
  onChoose: (offer: Offer) => void;
  onProfile: (offer: Offer) => void;
  onRead: (offerId: number) => void;
}

/** All candidates' chats in one window: the list on the left, the open chat on the right. */
export default function CandidatesChat({ offers, activeId, canChoose, onSelect, onChoose, onProfile, onRead }: CandidatesChatProps) {
  const active = offers.find(o => o.id === activeId) ?? offers[0];
  const markRead = useCallback(() => onRead(active.id), [onRead, active.id]);

  // Unread first, then by the latest message, then the rest by the offer date.
  const ordered = [...offers].sort((a, b) =>
    (b.chat?.unread ?? 0) - (a.chat?.unread ?? 0)
    || (b.chat?.last_at ?? '').localeCompare(a.chat?.last_at ?? '')
    || b.date_add.localeCompare(a.date_add));

  return (
    <div className="flex h-full min-h-0">
      <aside className="hidden md:flex flex-col w-[340px] shrink-0 border-r border-[var(--dash-border)] bg-white">
        <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)] px-6 pt-6 pb-4">Чати з кандидатами</h2>
        <ul className="flex-1 overflow-y-auto chat-scroll">
          {ordered.map(o => {
            const unread = o.chat?.unread ?? 0;
            const selected = o.id === active.id;
            return (
              <li key={o.id}>
                <button type="button" onClick={() => onSelect(o)} aria-current={selected}
                  className={`w-full text-left flex gap-3 px-5 py-4 border-b border-[var(--dash-border)] transition-colors ${selected ? 'bg-[var(--dash-accent-bg)]' : 'hover:bg-slate-50'}`}>
                  <ExpertAvatar name={o.client_name || 'Експерт'} stats={o.expert} size={48} />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[15px] text-[var(--dash-text)] truncate">{shortName(o.client_name || 'Експерт')}</span>
                      {listedPrice(o) ? <span className="text-sm font-semibold text-[var(--dash-text)] shrink-0">{uah(listedPrice(o)!)}</span> : null}
                    </span>
                    <span className="block text-[13px] text-[var(--dash-text-muted)] truncate mt-0.5">
                      {o.chat?.last_message || o.question || 'Без коментаря'}
                    </span>
                    <span className="flex items-center justify-between mt-1">
                      <span className="text-[11px] text-[var(--dash-text-muted)]">{timeAgo(o.chat?.last_at || o.date_add)}</span>
                      {unread > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--cab-unread)] text-white text-[11px] font-bold inline-flex items-center justify-center">{unread}</span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <section className="flex-1 min-w-0 flex flex-col bg-[var(--cab-bg)]">
        <header className="bg-white border-b border-[var(--dash-border)] px-4 sm:px-6 py-4 flex flex-wrap items-center gap-4 pl-16 sm:pl-6">
          <button type="button" onClick={() => onProfile(active)} className="flex items-center gap-3 min-w-0 text-left">
            <ExpertAvatar name={active.client_name || 'Експерт'} stats={active.expert} size={44} withPill={false} />
            <span className="min-w-0">
              <span className="block font-semibold text-[var(--dash-text)] truncate">{shortName(active.client_name || 'Експерт')}</span>
              <span className="block text-[13px] text-[var(--dash-text-muted)] truncate">
                {active.expert?.rating != null ? `★ ${active.expert.rating.toFixed(1)} · ` : ''}
                {active.expert?.completed_jobs ?? 0} робіт · {active.expert?.is_online ? 'онлайн' : 'офлайн'}
              </span>
            </span>
          </button>
          <div className="ml-auto flex items-center gap-3">
            {listedPrice(active) ? (
              <span className="flex items-center gap-1.5 font-[family-name:var(--font-heading)] font-bold text-xl text-[var(--dash-text)]"><SafeDeal />{uah(listedPrice(active)!)}</span>
            ) : (
              <span className="text-sm text-[var(--dash-text-muted)]">Ціна договірна</span>
            )}
            {canChoose && listedPrice(active) ? (
              <button type="button" onClick={() => onChoose(active)} className="cab-btn cab-btn-primary">Обрати експерта</button>
            ) : null}
          </div>
        </header>
        <div className="flex-1 min-h-0">
          <OfferChat key={active.id} feedbackId={active.id} myRole="customer" onRead={markRead} />
        </div>
      </section>
    </div>
  );
}
