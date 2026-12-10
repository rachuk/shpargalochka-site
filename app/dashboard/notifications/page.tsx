'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { markAllRead, markRead, notifyTime, type NotificationItem, type NotificationList } from '@/lib/notifications';

/** Every notification, newest first, with "load more". */
export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [more, setMore] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchAuth<NotificationList>('/notifications/?limit=30').then(d => {
      if (!d) return;
      setItems(d.results ?? []); setUnread(d.unread ?? 0); setMore(!!d.has_more);
    }).catch(() => setItems([]));
  }, []);

  async function loadMore() {
    if (!items?.length) return;
    setLoading(true);
    try {
      const last = items[items.length - 1].created_at;
      const d = await fetchAuth<NotificationList>(`/notifications/?limit=30&before=${encodeURIComponent(last)}`);
      if (d) { setItems(prev => [...(prev ?? []), ...d.results]); setMore(d.has_more); }
    } finally {
      setLoading(false);
    }
  }

  function open(n: NotificationItem) {
    if (n.read) return;
    setItems(list => list?.map(x => (x.id === n.id ? { ...x, read: true } : x)) ?? null);
    setUnread(u => Math.max(0, u - 1));
    markRead([n.id]).catch(() => {});
  }

  const shown = (items ?? []).filter(n => !onlyUnread || !n.read);

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Сповіщення</h1>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">{unread ? `Нових: ${unread}` : 'Усе прочитано'}</p>
        </div>
        <div className="flex gap-2">
          {unread > 0 && (
            <button type="button" onClick={() => { markAllRead().catch(() => {}); setUnread(0); setItems(l => l?.map(x => ({ ...x, read: true })) ?? null); }}
              className="cab-btn cab-btn-soft">Прочитати всі</button>
          )}
          <Link href="/dashboard/settings" className="cab-btn cab-btn-outline">Налаштувати</Link>
        </div>
      </div>

      <div role="group" aria-label="Фільтр" className="flex gap-2">
        {[[false, 'Усі'], [true, 'Нові']].map(([v, label]) => (
          <button key={String(v)} type="button" aria-pressed={onlyUnread === v} onClick={() => setOnlyUnread(v as boolean)}
            className={`h-9 px-4 rounded-full text-sm font-semibold border ${onlyUnread === v ? 'bg-[var(--dash-accent)] text-white border-[var(--dash-accent)]' : 'bg-white text-[var(--dash-text)] border-[var(--dash-border)]'}`}>
            {label as string}
          </button>
        ))}
      </div>

      {!items ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-20 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : shown.length === 0 ? (
        <section className="cab-card p-8 text-center">
          <p className="font-semibold text-lg text-[var(--dash-text)]">{onlyUnread ? 'Нових сповіщень немає' : 'Сповіщень ще немає'}</p>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Тут з’являтимуться відгуки, повідомлення й зміни у ваших замовленнях.</p>
        </section>
      ) : (
        <ul className="cab-card overflow-hidden divide-y divide-[var(--dash-border)]">
          {shown.map(n => (
            <li key={n.id}>
              <Link href={n.url || '/dashboard'} onClick={() => open(n)} className={`flex gap-3 px-5 py-4 hover:bg-slate-50 no-underline ${n.read ? '' : 'bg-[var(--dash-accent-bg)]/40'}`}>
                <span className={`mt-2 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-[var(--dash-accent)]'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className={`block text-[15px] text-[var(--dash-text)] ${n.read ? '' : 'font-semibold'}`}>{n.title}{n.count > 1 ? ` · ${n.count}` : ''}</span>
                  {n.body && <span className="block text-[14px] text-[var(--dash-text-muted)] mt-0.5 break-words">{n.body}</span>}
                </span>
                <span className="text-[12px] text-[var(--dash-text-muted)] whitespace-nowrap">{notifyTime(n.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {more && !onlyUnread && (
        <button type="button" onClick={loadMore} disabled={loading} className="cab-btn cab-btn-soft w-full">{loading ? 'Завантажуємо…' : 'Показати ще'}</button>
      )}
    </div>
  );
}
