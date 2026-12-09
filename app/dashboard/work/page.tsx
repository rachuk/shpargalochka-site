'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { fmtDateTime, timeLeft, uah, type ExecTask } from '@/lib/cabinet';

type Tab = 'action' | 'work' | 'guarantee' | 'done';

const TABS: { key: Tab; label: string }[] = [
  { key: 'action', label: 'Потребують дії' },
  { key: 'work', label: 'В роботі' },
  { key: 'guarantee', label: 'На перевірці' },
  { key: 'done', label: 'Завершені' },
];

function stateOf(t: ExecTask) { return t.raw_status ?? t.status; }

/** Needs an answer from the executor: start confirmation or a customer's request. */
function needsAction(t: ExecTask): boolean {
  const s = stateOf(t);
  if (s === 'confirming') return true;
  const r = t.requests ?? {};
  return (!!r.refund && !r.refund.mine) || (!!r.rework && !r.rework.mine);
}

function tabOf(t: ExecTask): Tab {
  if (needsAction(t)) return 'action';
  const s = stateOf(t);
  if (s === 'in_work') return 'work';
  if (s === 'guarantee') return 'guarantee';
  return 'done';
}

function statusLine(t: ExecTask): { text: string; tone: 'accent' | 'warn' | 'muted' } {
  const s = stateOf(t);
  if (s === 'confirming') return { text: 'Замовник оплатив — підтвердьте старт', tone: 'accent' };
  if (t.requests?.refund && !t.requests.refund.mine) return { text: `Запит на перерахунок: ${t.requests.refund.percent_customer}% замовнику`, tone: 'warn' };
  if (t.requests?.rework && !t.requests.rework.mine) return { text: `Доопрацювання: вам ${uah(t.requests.rework.executor_price)}`, tone: 'warn' };
  if (s === 'in_work') return { text: t.deadline ? `Здати до ${fmtDateTime(t.deadline)} · ${timeLeft(t.deadline)}` : 'В роботі', tone: 'muted' };
  if (s === 'guarantee') return { text: 'Роботу здано, замовник перевіряє', tone: 'muted' };
  if (s === 'refunded') return { text: 'Закрито перерахунком', tone: 'muted' };
  return { text: 'Оплату зараховано на баланс', tone: 'muted' };
}

/** Orders where the user is the chosen executor. */
export default function MyWorkPage() {
  const [tasks, setTasks] = useState<ExecTask[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab | null>(null);

  useEffect(() => {
    fetchAuth<ExecTask[]>('/tasks/executor_tasks/').then(d => setTasks(d ?? [])).catch(e => setError(e.message));
  }, []);

  const counts = useMemo(() => {
    const c: Record<Tab, number> = { action: 0, work: 0, guarantee: 0, done: 0 };
    (tasks ?? []).forEach(t => { c[tabOf(t)] += 1; });
    return c;
  }, [tasks]);
  // Open on the first tab that has something, "needs action" first.
  const current: Tab = tab ?? (TABS.find(t => counts[t.key] > 0)?.key ?? 'work');
  const list = (tasks ?? []).filter(t => tabOf(t) === current);

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Мої замовлення</h1>

      <div role="tablist" aria-label="Замовлення" className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
        {TABS.map(t => (
          <button key={t.key} role="tab" type="button" aria-selected={current === t.key} onClick={() => setTab(t.key)}
            className={`h-10 px-4 rounded-full text-sm font-semibold border whitespace-nowrap ${current === t.key ? 'bg-[var(--dash-accent)] text-white border-[var(--dash-accent)]' : 'bg-white text-[var(--dash-text)] border-[var(--dash-border)]'}`}>
            {t.label}{tasks ? ` · ${counts[t.key]}` : ''}
            {t.key === 'action' && counts.action > 0 && current !== 'action' && <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-[var(--cab-unread)] align-middle" aria-hidden="true" />}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      {!tasks ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-24 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : list.length === 0 ? (
        <section className="cab-card p-8 text-center">
          <p className="font-semibold text-lg text-[var(--dash-text)]">{tasks.length ? 'Тут поки порожньо' : 'У вас ще немає замовлень'}</p>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Подавайте заявки на біржі — коли замовник вас обере, замовлення з’явиться тут.</p>
          <Link href="/dashboard/available" className="cab-btn cab-btn-primary mt-4">До біржі</Link>
        </section>
      ) : (
        <ul className="space-y-3">
          {list.map(t => {
            const line = statusLine(t);
            return (
              <li key={t.id}>
                <Link href={`/dashboard/orders/${t.id}`} className={`cab-card cab-card-hover block p-5 sm:p-6 no-underline ${line.tone === 'accent' ? 'border-2 !border-[var(--dash-accent)]' : line.tone === 'warn' ? 'border-2 !border-amber-300' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13px] text-[var(--dash-text-muted)]">№{t.id}{t.work_type ? ` · ${t.work_type}` : ''}</p>
                      <h2 className="mt-1 font-semibold text-[16px] leading-6 text-[var(--dash-text)] break-words">{t.subject}</h2>
                    </div>
                    {t.executor_earning ? (
                      <p className="text-right shrink-0">
                        <span className="block font-semibold text-[var(--dash-text)]">{uah(t.executor_earning)}</span>
                        <span className="block text-[12px] text-[var(--dash-text-muted)]">{current === 'done' ? 'отримано' : 'ви отримаєте'}</span>
                      </p>
                    ) : null}
                  </div>
                  <p className={`mt-2 text-[13px] ${line.tone === 'accent' ? 'font-semibold text-[var(--dash-accent)]' : line.tone === 'warn' ? 'font-semibold text-amber-700' : 'text-[var(--dash-text-muted)]'}`}>{line.text}</p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
