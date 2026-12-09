'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { plural, timeAgo, timeLeft, uah, type ExecTask, type MyBid } from '@/lib/cabinet';

function Stat({ value, label, href }: { value: string | number; label: string; href: string }) {
  return (
    <Link href={href} className="cab-card cab-card-hover p-5 no-underline min-w-0">
      <p className="font-[family-name:var(--font-heading)] text-[28px] leading-9 font-bold text-[var(--dash-text)] tabular-nums truncate">{value}</p>
      <p className="mt-0.5 text-[13px] text-[var(--dash-text-muted)]">{label}</p>
    </Link>
  );
}

/** The executor's start page: what needs an answer, money in progress, fresh orders. */
export default function ExecutorHome() {
  const { user } = useAuth();
  const [work, setWork] = useState<ExecTask[] | null>(null);
  const [bids, setBids] = useState<MyBid[] | null>(null);
  const [fresh, setFresh] = useState<ExecTask[] | null>(null);

  useEffect(() => {
    fetchAuth<ExecTask[]>('/tasks/executor_tasks/').then(d => setWork(d ?? [])).catch(() => setWork([]));
    fetchAuth<MyBid[]>('/feedbacks/my/').then(d => setBids(d ?? [])).catch(() => setBids([]));
    fetchAuth<ExecTask[]>('/tasks/available_tasks/').then(d => setFresh(d ?? [])).catch(() => setFresh([]));
  }, []);

  const state = (t: ExecTask) => t.raw_status ?? t.status;
  const confirming = (work ?? []).filter(t => state(t) === 'confirming');
  const requests = (work ?? []).filter(t => (t.requests?.refund && !t.requests.refund.mine) || (t.requests?.rework && !t.requests.rework.mine));
  const inWork = (work ?? []).filter(t => state(t) === 'in_work');
  const onCheck = (work ?? []).filter(t => state(t) === 'guarantee');
  const expected = [...inWork, ...onCheck, ...confirming].reduce((s, t) => s + (t.executor_earning ?? 0), 0);
  const waitingBids = (bids ?? []).filter(b => !b.state_refuse && !b.state_user_cancel && b.task_brief?.status === 'published' && !b.task_brief.chosen_other);
  const dueSoon = inWork.filter(t => t.deadline && new Date(t.deadline).getTime() - Date.now() < 86400000);
  const newest = (fresh ?? []).filter(t => !t.my_offer).sort((a, b) => b.date_add.localeCompare(a.date_add)).slice(0, 6);
  const firstName = (user?.name || '').split(' ')[0];

  const attention = [
    ...confirming.map(t => ({ id: `c${t.id}`, href: `/dashboard/orders/${t.id}`, title: 'Замовник оплатив — підтвердьте старт', sub: t.subject, tone: 'accent' as const })),
    ...requests.map(t => ({ id: `r${t.id}`, href: `/dashboard/orders/${t.id}`, title: t.requests?.refund && !t.requests.refund.mine ? 'Замовник просить перерахунок' : 'Замовник пропонує доопрацювання', sub: t.subject, tone: 'warn' as const })),
    ...dueSoon.map(t => ({ id: `d${t.id}`, href: `/dashboard/orders/${t.id}`, title: `Термін спливає: ${timeLeft(t.deadline!)}`, sub: t.subject, tone: 'warn' as const })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{firstName ? `Вітаємо, ${firstName}!` : 'Кабінет експерта'}</h1>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Тут усе, що потребує вашої відповіді, і свіжі завдання з біржі.</p>
        </div>
        <Link href="/dashboard/available" className="cab-btn cab-btn-primary">Шукати завдання</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat value={work ? inWork.length : '—'} label="В роботі" href="/dashboard/work" />
        <Stat value={work ? onCheck.length : '—'} label="На перевірці в замовника" href="/dashboard/work" />
        <Stat value={bids ? waitingBids.length : '—'} label={`${plural(waitingBids.length, 'відгук чекає', 'відгуки чекають', 'відгуків чекають')} рішення`} href="/dashboard/bids" />
        <Stat value={work ? uah(expected) : '—'} label="Очікується до виплати" href="/dashboard/balance" />
      </div>

      {attention.length > 0 && (
        <section className="space-y-3" aria-labelledby="attn-h">
          <h2 id="attn-h" className="font-semibold text-lg text-[var(--dash-text)]">Потребує уваги</h2>
          {attention.map(a => (
            <Link key={a.id} href={a.href} className={`cab-card cab-card-hover flex items-center gap-4 p-4 sm:p-5 no-underline border-2 ${a.tone === 'accent' ? '!border-[var(--dash-accent)]' : '!border-amber-300'}`}>
              <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${a.tone === 'accent' ? 'bg-[var(--dash-accent-bg)] text-[var(--dash-accent)]' : 'bg-amber-50 text-amber-600'}`} aria-hidden="true">!</span>
              <span className="min-w-0">
                <span className="block font-semibold text-[var(--dash-text)]">{a.title}</span>
                <span className="block text-[13px] text-[var(--dash-text-muted)] truncate">{a.sub}</span>
              </span>
              <svg className="w-5 h-5 ml-auto text-[var(--dash-text-muted)] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
          ))}
        </section>
      )}

      <section className="space-y-3" aria-labelledby="fresh-h">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="fresh-h" className="font-semibold text-lg text-[var(--dash-text)]">Нові завдання на біржі</h2>
          <Link href="/dashboard/available" className="text-sm font-semibold text-[var(--dash-accent)] hover:underline">Уся біржа{fresh ? ` · ${fresh.length}` : ''}</Link>
        </div>
        {!fresh ? (
          <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-20 rounded-[var(--cab-card-radius)]" />)}</div>
        ) : newest.length === 0 ? (
          <p className="cab-card p-6 text-[15px] text-[var(--dash-text-muted)]">Нових завдань поки немає. Ми повідомимо в Telegram, щойно з’являться завдання з ваших предметів.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {newest.map(t => {
              const bidsN = t.bids_count ?? 0;
              return (
                <li key={t.id} className="min-w-0">
                  <Link href={`/dashboard/orders/${t.id}`} className="cab-card cab-card-hover block h-full p-4 sm:p-5 no-underline">
                    <p className="text-[12px] text-[var(--dash-text-muted)] truncate">{[t.work_type, t.subject_name, timeAgo(t.date_add)].filter(Boolean).join(' · ')}</p>
                    <p className="mt-1 font-semibold text-[15px] leading-[21px] text-[var(--dash-text)] line-clamp-2 break-words">{t.subject}</p>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[var(--dash-text-muted)]">
                      {t.deadline && <span>⏰ {timeLeft(t.deadline)}</span>}
                      <span className={bidsN === 0 ? 'font-semibold text-emerald-700' : ''}>{bidsN === 0 ? 'Ще без відгуків' : `${bidsN} ${plural(bidsN, 'відгук', 'відгуки', 'відгуків')}`}</span>
                      {Number(t.price) > 0 && <span className="font-semibold text-[var(--dash-text)]">{uah(Number(t.price))}</span>}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
