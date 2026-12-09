'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { uah } from '@/lib/cabinet';

interface LedgerItem {
  id: number;
  kind: string;
  label: string;
  task_id: number | null;
  created_at: string;
  available: number;
  held: number;
  withdrawal: number;
}

interface Ledger {
  available: number;
  held: number;
  pending_withdrawal: number;
  history: LedgerItem[];
}

function when(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`;
}

/** What a statement line means for the customer, in one short sentence. */
function note(i: LedgerItem): string {
  switch (i.kind) {
    case 'hold': return 'Гроші заморожені до приймання роботи';
    case 'price_change': return 'Доплату заморожено разом з оплатою замовлення';
    case 'settle': return 'Оплату передано експерту';
    case 'refund': return i.available > 0 ? 'Кошти повернуто на баланс' : 'Перерахунок за замовленням';
    case 'topup': return 'Оплата карткою через LiqPay';
    default: return '';
  }
}

function Amount({ value, muted }: { value: number; muted?: boolean }) {
  if (!value) return null;
  const sign = value > 0 ? '+' : '−';
  return (
    <span className={`font-semibold tabular-nums ${muted ? 'text-[var(--dash-text-muted)]' : value > 0 ? 'text-emerald-600' : 'text-[var(--dash-text)]'}`}>
      {sign}{uah(Math.abs(value))}
    </span>
  );
}

export default function BalancePage() {
  const [data, setData] = useState<Ledger | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAuth<Ledger>('/clients/ledger/?limit=100').then(setData).catch(e => setError(e.message));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Баланс</h1>
      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <section className="cab-card p-6 sm:p-7">
          <p className="text-[15px] text-[var(--dash-text-muted)]">Доступний баланс</p>
          <p className="mt-1 font-[family-name:var(--font-heading)] text-[44px] leading-[52px] font-bold text-[var(--dash-text)]">{data ? uah(data.available) : '—'}</p>
          <p className="mt-3 text-[14px] leading-[20px] text-[var(--dash-text-muted)] max-w-md">
            Ці кошти автоматично підуть на оплату наступного замовлення. Щоб повернути їх на картку, напишіть у{' '}
            <a href="https://t.me/Shpargalochka_bot" target="_blank" rel="noopener noreferrer" className="font-semibold text-[var(--dash-accent)] hover:underline">підтримку</a>.
          </p>
        </section>
        <section className="cab-card p-6 sm:p-7">
          <p className="text-[15px] text-[var(--dash-text-muted)]">Заморожено під замовлення</p>
          <p className="mt-1 font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{data ? uah(data.held) : '—'}</p>
          <p className="mt-3 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
            Оплата активних замовлень. Експерт отримає її лише після того, як ви приймете роботу; якщо робота не підійде — кошти повернуться.
          </p>
          {data && data.pending_withdrawal > 0 && (
            <p className="mt-3 text-[14px] text-[var(--dash-text)]">На виведенні: <strong>{uah(data.pending_withdrawal)}</strong></p>
          )}
        </section>
      </div>

      <section className="cab-card overflow-hidden">
        <h2 className="px-6 pt-6 pb-4 font-semibold text-lg text-[var(--dash-text)]">Історія операцій</h2>
        {!data ? (
          <div className="px-6 pb-6 space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-12 rounded-xl" />)}</div>
        ) : data.history.length === 0 ? (
          <p className="px-6 pb-8 text-[15px] text-[var(--dash-text-muted)]">Операцій ще не було.</p>
        ) : (
          <ul className="divide-y divide-[var(--dash-border)]">
            {data.history.map(i => (
              <li key={i.id} className="px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-[var(--dash-text)]">
                    {i.label}
                    {i.task_id && <> · <Link href={`/dashboard/orders/${i.task_id}`} className="text-[var(--dash-accent)] hover:underline">№{i.task_id}</Link></>}
                  </p>
                  <p className="text-[13px] text-[var(--dash-text-muted)]">{[when(i.created_at), note(i)].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="text-right text-[15px] leading-[22px]">
                  {i.available !== 0 && <div><Amount value={i.available} /></div>}
                  {i.held !== 0 && <div className="text-[13px]"><Amount value={i.held} muted /> <span className="text-[var(--dash-text-muted)]">в холді</span></div>}
                  {i.withdrawal !== 0 && <div className="text-[13px]"><Amount value={i.withdrawal} muted /> <span className="text-[var(--dash-text-muted)]">на виведенні</span></div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
