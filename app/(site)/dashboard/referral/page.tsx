'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { uah } from '@/lib/cabinet';

interface Referral {
  link: string;
  invited: number;
  customers: number;
  executors: number;
  paid_orders: number;
  done_orders: number;
  earned: number;
}

const SHARE_TEXT = 'Шпаргалочка — тут допомагають з курсовими, рефератами та контрольними. Спробуй:';

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-4 min-w-0">
      <p className="font-[family-name:var(--font-heading)] text-[26px] leading-8 font-bold text-[var(--dash-text)] tabular-nums truncate">{value}</p>
      <p className="mt-1 text-[13px] leading-[18px] text-[var(--dash-text-muted)]">{label}</p>
    </div>
  );
}

/** Referral link and statistics, as "Поділитися та заробити" in the bot. */
export default function ReferralPage() {
  const [data, setData] = useState<Referral | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchAuth<Referral>('/clients/referral/').then(d => d && setData(d)).catch(e => setError(e.message));
  }, []);

  async function copy() {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.link);
    } catch {
      const el = document.getElementById('ref-link') as HTMLInputElement | null;
      el?.select();
      document.execCommand?.('copy');
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const enc = encodeURIComponent;
  const tg = data ? `https://t.me/share/url?url=${enc(data.link)}&text=${enc(SHARE_TEXT)}` : '#';
  const fb = data ? `https://www.facebook.com/sharer.php?u=${enc(data.link)}` : '#';

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Запросити друзів</h1>
        <p className="mt-2 text-[15px] leading-[22px] text-[var(--dash-text-muted)] max-w-2xl">
          Діліться своїм посиланням з однокурсниками й знайомими експертами. З кожної їхньої угоди ви отримуєте 25% комісії сервісу на баланс.
        </p>
      </div>
      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      <section className="cab-card p-6 sm:p-7" aria-labelledby="ref-link-h">
        <h2 id="ref-link-h" className="font-semibold text-lg text-[var(--dash-text)]">Ваше посилання</h2>
        <div className="mt-3 flex flex-col sm:flex-row gap-2">
          {data ? (
            <input id="ref-link" readOnly value={data.link} onFocus={e => e.target.select()} aria-label="Реферальне посилання"
              className="cab-input w-full min-w-0 font-medium" />
          ) : (
            <div className="skeleton h-12 w-full rounded-xl" />
          )}
          <button type="button" onClick={copy} disabled={!data} className="cab-btn cab-btn-primary shrink-0 !h-12">
            {copied ? 'Скопійовано ✓' : 'Скопіювати'}
          </button>
        </div>
        <span role="status" className="sr-only">{copied ? 'Посилання скопійовано' : ''}</span>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={tg} target="_blank" rel="noopener noreferrer" className="cab-btn cab-btn-soft">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.4 4.3L2.9 11.4c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.9.8s.6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.5c.3-1.3-.5-1.8-1.3-1.5zM8.6 14.1l9.1-5.7c.4-.3.8-.1.5.2l-7.6 6.9-.3 3.3-1.7-4.7z" /></svg>
            Telegram
          </a>
          <a href={fb} target="_blank" rel="noopener noreferrer" className="cab-btn cab-btn-soft">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8v3h2.6V21h2.9z" /></svg>
            Facebook
          </a>
        </div>
      </section>

      <section className="cab-card p-6 sm:p-7" aria-labelledby="ref-stats-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ref-stats-h" className="font-semibold text-lg text-[var(--dash-text)]">Статистика</h2>
          <Link href="/dashboard/balance" className="text-sm font-semibold text-[var(--dash-accent)] hover:underline">Нарахування в історії балансу</Link>
        </div>
        {!data ? (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">{[0, 1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton h-[88px] rounded-2xl" />)}</div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Stat value={uah(data.earned)} label="Зароблено" />
              <Stat value={data.invited} label="Прийшли за посиланням" />
              <Stat value={data.customers} label="Із них замовляли" />
              <Stat value={data.executors} label="Із них виконували роботи" />
              <Stat value={data.paid_orders} label="Оплачених завдань" />
              <Stat value={data.done_orders} label="Виконаних робіт" />
            </div>
            {data.invited === 0 && (
              <p className="mt-4 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
                Поки що ніхто не прийшов за вашим посиланням. Надішліть його в чат групи — так найшвидше.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
