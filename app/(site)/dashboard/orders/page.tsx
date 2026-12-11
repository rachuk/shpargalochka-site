'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import OrderCard, { taskState, type TaskSummary } from '@/components/cabinet/OrderCard';

type Tab = 'all' | 'selecting' | 'in_progress' | 'review' | 'completed' | 'archive';

const TABS: { key: Tab; label: string; states: string[] | null }[] = [
  { key: 'all', label: 'Усі', states: null },
  { key: 'selecting', label: 'Вибір експерта', states: ['published', 'moderation', 'draft'] },
  { key: 'in_progress', label: 'В роботі', states: ['confirming', 'in_work'] },
  { key: 'review', label: 'На перевірці', states: ['guarantee'] },
  { key: 'completed', label: 'Завершені', states: ['completed', 'refunded'] },
  { key: 'archive', label: 'Архів', states: ['expired', 'rejected', 'cancelled'] },
];

const EMPTY: Record<Tab, string> = {
  all: 'Ви ще не створили жодного завдання.',
  selecting: 'Немає завдань, що чекають на вибір експерта.',
  in_progress: 'Зараз жодне завдання не в роботі.',
  review: 'Немає робіт, що чекають на вашу перевірку.',
  completed: 'Завершених завдань поки немає.',
  archive: 'Архів порожній.',
};

export default function OrdersPage() {
  const [tasks, setTasks] = useState<TaskSummary[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchAuth<TaskSummary[]>('/tasks/my_tasks/?lite=1')
      .then(d => setTasks(Array.isArray(d) ? d : []))
      .catch(e => { setError(e.message); setTasks([]); });
  }, []);

  const counts = useMemo(() => {
    const c = Object.fromEntries(TABS.map(t => [t.key, 0])) as Record<Tab, number>;
    for (const t of tasks ?? []) {
      c.all++;
      for (const tb of TABS) if (tb.states?.includes(taskState(t))) c[tb.key]++;
    }
    return c;
  }, [tasks]);

  const shown = useMemo(() => {
    const states = TABS.find(t => t.key === tab)?.states;
    const q = search.trim().toLowerCase();
    return (tasks ?? [])
      .filter(t => !states || states.includes(taskState(t)))
      .filter(t => !q || t.subject?.toLowerCase().includes(q) || String(t.id).includes(q));
  }, [tasks, tab, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)] mr-auto">Мої завдання</h1>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Пошук за темою або номером</span>
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--dash-text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" strokeLinecap="round" /></svg>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Тема або №"
            className="w-full h-11 rounded-xl border border-[var(--dash-border)] bg-white pl-10 pr-4 text-[15px] focus:outline-none focus:border-[var(--dash-accent)]" />
        </label>
        <Link href="/dashboard/orders/new" className="cab-btn cab-btn-primary w-full sm:w-auto">Створити завдання</Link>
      </div>

      <div role="tablist" aria-label="Фільтр завдань" className="flex gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4">
        {TABS.map(t => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`shrink-0 h-10 px-4 rounded-full text-sm font-semibold inline-flex items-center gap-2 transition-colors ${tab === t.key ? 'bg-[var(--dash-accent)] text-white' : 'bg-white text-[var(--dash-text)] border border-[var(--dash-border)] hover:border-[var(--dash-accent)]'}`}>
            {t.label}
            {counts[t.key] > 0 && <span className={`text-xs ${tab === t.key ? 'text-white/80' : 'text-[var(--dash-text-muted)]'}`}>{counts[t.key]}</span>}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      {tasks === null ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-44 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : shown.length === 0 ? (
        <div className="cab-card p-10 text-center">
          <p className="text-[15px] text-[var(--dash-text-muted)]">{search ? 'Нічого не знайдено.' : EMPTY[tab]}</p>
          {tab === 'all' && !search && <Link href="/dashboard/orders/new" className="cab-btn cab-btn-primary mt-5">Створити перше завдання</Link>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {shown.map(t => <OrderCard key={t.id} task={t} />)}
        </div>
      )}
    </div>
  );
}
