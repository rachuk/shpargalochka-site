'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { shortName, timeAgo } from '@/lib/cabinet';
import { ExpertAvatar } from '@/components/cabinet/ExpertBits';
import OrderChat from '@/components/cabinet/OrderChat';
import OfferChat from '@/components/cabinet/OfferChat';
import { useRole } from '../layout';

interface Person { id: number; name: string }

interface ChatItem {
  id: number | string;
  task_id: number;
  task_subject: string;
  is_active: boolean;
  can_send_messages: boolean;
  client: Person;
  executor: Person;
  last_message: { content: string; created_at: string | null } | null;
  unread_count: number;
}

const REFRESH_MS = 15000;

/** Pre-selection chats come as "preview_<offer id>"; order chats by the order id. */
function offerId(c: ChatItem): number | null {
  return typeof c.id === 'string' && c.id.startsWith('preview_') ? Number(c.id.slice(8)) : null;
}

export default function ChatsPage() {
  const { role } = useRole();
  const { user } = useAuth();
  const router = useRouter();
  const selectedKey = useSearchParams().get('chat');
  const [chats, setChats] = useState<ChatItem[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => fetchAuth<ChatItem[]>('/chats/').then(d => setChats(Array.isArray(d) ? d : [])).catch(e => { setError(e.message); setChats([]); }), []);
  useEffect(() => {
    load();
    const t = setInterval(() => { if (document.visibilityState === 'visible') load(); }, REFRESH_MS);
    return () => clearInterval(t);
  }, [load]);

  const sorted = useMemo(() => [...(chats ?? [])].sort((a, b) =>
    (b.unread_count - a.unread_count) || (b.last_message?.created_at ?? '').localeCompare(a.last_message?.created_at ?? '')), [chats]);
  const selected = sorted.find(c => String(c.id) === selectedKey) ?? null;
  const open = (c: ChatItem) => router.replace(`/dashboard/chats?chat=${c.id}`);
  const markRead = useCallback(() => {
    setChats(prev => prev?.map(c => (String(c.id) === selectedKey ? { ...c, unread_count: 0 } : c)) ?? prev);
  }, [selectedKey]);

  const peer = (c: ChatItem) => (user && c.client.id === user.id ? c.executor : c.client);

  return (
    <div className="space-y-5">
      <h1 className={`font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)] ${selected ? 'hidden md:block' : ''}`}>Чати</h1>
      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      <div className="cab-card overflow-hidden md:grid md:grid-cols-[340px_minmax(0,1fr)] h-[calc(100vh-190px)] min-h-[520px]">
        <aside className={`border-r border-[var(--dash-border)] overflow-y-auto chat-scroll ${selected ? 'hidden md:block' : ''}`}>
          {chats === null ? (
            <div className="p-4 space-y-3">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-16 rounded-xl" />)}</div>
          ) : sorted.length === 0 ? (
            <div className="p-8 text-center text-[15px] text-[var(--dash-text-muted)]">
              {role === 'executor' ? (
                <>Тут з’являться розмови із замовниками. <Link href="/dashboard/available" className="font-semibold text-[var(--dash-accent)] hover:underline">Подайте заявку на завдання</Link> — і зможете поставити замовнику питання.</>
              ) : (
                <>Тут з’являться розмови з експертами. <Link href="/dashboard/orders/new" className="font-semibold text-[var(--dash-accent)] hover:underline">Створіть завдання</Link> — і експерти почнуть писати.</>
              )}
            </div>
          ) : (
            <ul>
              {sorted.map(c => {
                const p = peer(c);
                const active = String(c.id) === selectedKey;
                return (
                  <li key={String(c.id)}>
                    <button type="button" onClick={() => open(c)} aria-current={active}
                      className={`w-full text-left flex gap-3 px-4 py-4 border-b border-[var(--dash-border)] ${active ? 'bg-[var(--dash-accent-bg)]' : 'hover:bg-slate-50'}`}>
                      <ExpertAvatar name={p.name || (role === 'executor' ? 'Замовник' : 'Експерт')} size={44} withPill={false} />
                      <span className="flex-1 min-w-0">
                        <span className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[15px] text-[var(--dash-text)] truncate">{shortName(p.name || (role === 'executor' ? 'Замовник' : 'Експерт'))}</span>
                          {c.last_message?.created_at && <span className="text-[11px] text-[var(--dash-text-muted)] shrink-0">{timeAgo(c.last_message.created_at)}</span>}
                        </span>
                        <span className="block text-[12px] text-[var(--dash-text-muted)] truncate">№{c.task_id} · {c.task_subject}{offerId(c) ? ' · до вибору' : ''}</span>
                        <span className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="text-[13px] text-[var(--dash-text)] truncate">{c.last_message?.content || 'Повідомлень ще немає'}</span>
                          {c.unread_count > 0 && <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--cab-unread)] text-white text-[11px] font-bold inline-flex items-center justify-center shrink-0">{c.unread_count}</span>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className={`flex-col min-h-0 h-full ${selected ? 'flex' : 'hidden md:flex'}`}>
          {!selected ? (
            <div className="m-auto text-center text-[15px] text-[var(--dash-text-muted)] px-6">Оберіть розмову зліва</div>
          ) : (
            <>
              <header className="px-4 sm:px-5 py-3 border-b border-[var(--dash-border)] flex items-center gap-3">
                <button type="button" onClick={() => router.replace('/dashboard/chats')} className="md:hidden w-9 h-9 -ml-1 rounded-full hover:bg-slate-100 flex items-center justify-center" aria-label="До списку чатів">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <ExpertAvatar name={peer(selected).name || (role === 'executor' ? 'Замовник' : 'Експерт')} size={40} withPill={false} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[var(--dash-text)] truncate">{shortName(peer(selected).name || (role === 'executor' ? 'Замовник' : 'Експерт'))}</p>
                  <Link href={`/dashboard/orders/${selected.task_id}`} className="block text-[12px] text-[var(--dash-accent)] hover:underline truncate">№{selected.task_id} · {selected.task_subject}</Link>
                </div>
              </header>
              <div className="flex-1 min-h-0">
                {offerId(selected) ? (
                  <OfferChat feedbackId={offerId(selected)!} myRole={user && selected.client.id === user.id ? 'customer' : 'executor'} onRead={markRead} />
                ) : (
                  <OrderChat taskId={selected.task_id} myId={user?.id ?? 0} peerId={peer(selected).id}
                    readOnly={selected.can_send_messages ? null : 'Завдання завершено. Історію листування збережено.'} onRead={markRead} />
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
