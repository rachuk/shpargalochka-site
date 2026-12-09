'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { plural, timeAgo, timeLeft, uah, type MyBid } from '@/lib/cabinet';

type Tab = 'waiting' | 'chosen' | 'closed';

function tabOf(b: MyBid): Tab {
  if (b.task_brief?.chosen_me) return 'chosen';
  if (b.state_refuse || b.state_user_cancel || b.task_brief?.chosen_other || b.task_brief?.status !== 'published') return 'closed';
  return 'waiting';
}

function closedReason(b: MyBid): string {
  if (b.state_refuse) return 'Замовник відхилив відгук';
  if (b.state_user_cancel) return 'Ви відмовилися';
  if (b.task_brief?.chosen_other) return 'Обрано іншого експерта';
  return 'Завдання вже неактуальне';
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'waiting', label: 'Чекають рішення' },
  { key: 'chosen', label: 'Мене обрали' },
  { key: 'closed', label: 'Архів' },
];

/** Own offers: waiting for the customer, chosen, or closed. */
export default function MyBidsPage() {
  const [bids, setBids] = useState<MyBid[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('waiting');

  useEffect(() => {
    fetchAuth<MyBid[]>('/feedbacks/my/').then(d => setBids(d ?? [])).catch(e => setError(e.message));
  }, []);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { waiting: 0, chosen: 0, closed: 0 };
    (bids ?? []).forEach(b => { c[tabOf(b)] += 1; });
    return c;
  }, [bids]);
  const list = (bids ?? []).filter(b => tabOf(b) === tab);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Мої відгуки</h1>
        <Link href="/dashboard/available" className="cab-btn cab-btn-primary">Шукати завдання</Link>
      </div>

      <div role="tablist" aria-label="Відгуки" className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
        {TABS.map(t => (
          <button key={t.key} role="tab" type="button" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`h-10 px-4 rounded-full text-sm font-semibold border whitespace-nowrap ${tab === t.key ? 'bg-[var(--dash-accent)] text-white border-[var(--dash-accent)]' : 'bg-white text-[var(--dash-text)] border-[var(--dash-border)]'}`}>
            {t.label}{bids ? ` · ${counts[t.key]}` : ''}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      {!bids ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-24 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : list.length === 0 ? (
        <section className="cab-card p-8 text-center">
          <p className="font-semibold text-lg text-[var(--dash-text)]">
            {tab === 'waiting' ? 'Немає відгуків, що чекають рішення' : tab === 'chosen' ? 'Вас ще не обрали' : 'Архів порожній'}
          </p>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Відгукуйтеся на завдання на біржі: чим швидше відгук, тим вищий шанс.</p>
        </section>
      ) : (
        <ul className="space-y-3">
          {list.map(b => {
            const t = b.task_brief;
            const earn = Number(b.price_one) || 0;
            return (
              <li key={b.id}>
                <Link href={`/dashboard/orders/${b.task_id}`} className="cab-card cab-card-hover block p-5 sm:p-6 no-underline">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] text-[var(--dash-text-muted)]">№{b.task_id} · відгук {timeAgo(b.date_add)}</p>
                      <h2 className="mt-1 font-semibold text-[16px] leading-6 text-[var(--dash-text)] break-words">{t?.subject ?? 'Завдання'}</h2>
                    </div>
                    <p className="text-right shrink-0">
                      <span className="block font-semibold text-[var(--dash-text)]">{earn ? uah(earn) : 'Договірна'}</span>
                      {earn > 0 && <span className="block text-[12px] text-[var(--dash-text-muted)]">ви отримаєте</span>}
                    </p>
                  </div>
                  <p className="mt-2 text-[13px]">
                    {tab === 'chosen' ? <span className="font-semibold text-[var(--dash-accent)]">Замовник обрав вас — відкрийте завдання</span>
                      : tab === 'closed' ? <span className="text-[var(--dash-text-muted)]">{closedReason(b)}</span>
                      : <span className="text-[var(--dash-text-muted)]">{t?.deadline ? `Здати через ${timeLeft(t.deadline)}` : 'Чекає рішення замовника'}</span>}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {bids && bids.length >= 100 && <p className="text-[13px] text-[var(--dash-text-muted)]">Показано останні 100 {plural(100, 'відгук', 'відгуки', 'відгуків')}.</p>}
    </div>
  );
}
