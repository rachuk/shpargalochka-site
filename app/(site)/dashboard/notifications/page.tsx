'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { markAllRead, markRead, notifyTime, type NotificationItem, type NotificationList } from '@/lib/notifications';

type Tab = 'all' | 'unread' | 'order' | 'offers' | 'messages' | 'money';
const TABS: [Tab, string][] = [['all', 'Усі'], ['unread', 'Нові'], ['order', 'Замовлення'], ['offers', 'Відгуки'], ['messages', 'Повідомлення'], ['money', 'Гроші']];
// notify.py groups: «requests» (перерахунок, доопрацювання) belong with the orders.
const inTab = (n: NotificationItem, tab: Tab) =>
  tab === 'all' || (tab === 'unread' ? !n.read : tab === 'order' ? n.group === 'order' || n.group === 'requests' : n.group === tab);

function GroupIcon({ group }: { group: string }) {
  const d = group === 'messages' ? 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z'
    : group === 'offers' ? 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z'
    : group === 'money' ? 'M3 7.5A2.5 2.5 0 015.5 5h13A2.5 2.5 0 0121 7.5v9a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 16.5v-9zM16 12h2'
    : group === 'requests' ? 'M4 7h11M4 7l3-3M4 7l3 3M20 17H9m11 0l-3-3m3 3l-3 3'
    : 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5';
  return (
    <span className="w-9 h-9 rounded-full bg-slate-100 text-[var(--dash-text-muted)] flex items-center justify-center shrink-0" aria-hidden="true">
      <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d={d} strokeLinecap="round" strokeLinejoin="round" /></svg>
    </span>
  );
}

/** Every notification, newest first, with "load more". */
export default function NotificationsPage() {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [more, setMore] = useState(false);
  const [tab, setTab] = useState<Tab>('all');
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

  const shown = (items ?? []).filter(n => inTab(n, tab));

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

      <div role="group" aria-label="Фільтр" className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
        {TABS.map(([v, label]) => {
          const n = v === 'all' ? 0 : (items ?? []).filter(x => !x.read && inTab(x, v)).length;
          return (
            <button key={v} type="button" aria-pressed={tab === v} onClick={() => setTab(v)}
              className={`h-9 px-4 rounded-full text-sm font-semibold border whitespace-nowrap ${tab === v ? 'bg-[var(--dash-accent)] text-white border-[var(--dash-accent)]' : 'bg-white text-[var(--dash-text)] border-[var(--dash-border)]'}`}>
              {label}{n > 0 && v !== 'unread' ? ` · ${n}` : ''}
            </button>
          );
        })}
      </div>

      {!items ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-20 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : shown.length === 0 ? (
        <section className="cab-card p-8 text-center">
          <p className="font-semibold text-lg text-[var(--dash-text)]">{tab === 'unread' ? 'Нових сповіщень немає' : tab === 'all' ? 'Сповіщень ще немає' : 'Тут поки порожньо'}</p>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Тут з’являтимуться відгуки, повідомлення й зміни у ваших замовленнях.</p>
        </section>
      ) : (
        <ul className="cab-card overflow-hidden divide-y divide-[var(--dash-border)]">
          {shown.map(n => (
            <li key={n.id}>
              <Link href={n.url || '/dashboard'} onClick={() => open(n)} className={`flex gap-3 px-5 py-4 hover:bg-slate-50 no-underline ${n.read ? '' : 'bg-[var(--dash-accent-bg)]/40'}`}>
                <span className="relative shrink-0">
                  <GroupIcon group={n.group} />
                  {!n.read && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--dash-accent)] ring-2 ring-white" aria-hidden="true" />}
                </span>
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
      {more && tab !== 'unread' && (
        <button type="button" onClick={loadMore} disabled={loading} className="cab-btn cab-btn-soft w-full">{loading ? 'Завантажуємо…' : 'Показати ще'}</button>
      )}
    </div>
  );
}
