'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { plural, timeAgo, timeLeft, uah, type ExecTask } from '@/lib/cabinet';
import { ClipIcon, ClockIcon } from '@/components/cabinet/Icons';

type Filter = 'all' | 'no_bids' | 'few_bids' | 'urgent';
type Sort = 'new' | 'deadline' | 'budget';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Усі' },
  { key: 'no_bids', label: 'Без заявок' },
  { key: 'few_bids', label: 'Менше 3 заявок' },
  { key: 'urgent', label: 'Термінові' },
];

const DAY = 86400000;

function matches(t: ExecTask, f: Filter): boolean {
  const bids = t.bids_count ?? 0;
  if (f === 'no_bids') return bids === 0;
  if (f === 'few_bids') return bids < 3;
  if (f === 'urgent') return !!t.deadline && new Date(t.deadline).getTime() - Date.now() < 2 * DAY;
  return true;
}

/** The exchange: published orders open for offers, newest first. */
export default function ExchangePage() {
  const [tasks, setTasks] = useState<ExecTask[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('new');
  const [type, setType] = useState('');
  // The bot's keyword filter («ключові слова») narrows the list; the whole exchange is one tap away.
  const [everything, setEverything] = useState(false);

  useEffect(() => {
    setTasks(null);
    fetchAuth<ExecTask[]>(`/tasks/available_tasks/${everything ? '?all=1' : ''}`).then(d => setTasks(d ?? [])).catch(e => setError(e.message));
  }, [everything]);

  const types = useMemo(() => Array.from(new Set((tasks ?? []).map(t => t.work_type).filter(Boolean) as string[])).sort(), [tasks]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out = (tasks ?? []).filter(t => matches(t, filter) && (!type || t.work_type === type)
      && (!q || `${t.subject} ${t.more} ${t.subject_name ?? ''}`.toLowerCase().includes(q)));
    const by: Record<Sort, (a: ExecTask, b: ExecTask) => number> = {
      new: (a, b) => b.date_add.localeCompare(a.date_add),
      deadline: (a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'),
      budget: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0),
    };
    return out.sort(by[sort]);
  }, [tasks, query, filter, sort, type]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Біржа</h1>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">
            {tasks ? `${tasks.length} ${plural(tasks.length, 'завдання чекає', 'завдання чекають', 'завдань чекають')} на заявки` : 'Завантажуємо завдання…'}
          </p>
        </div>
        <Link href="/dashboard/bids" className="cab-btn cab-btn-soft">Мої заявки</Link>
      </div>

      <div role="tablist" aria-label="Які завдання показувати" className="flex flex-wrap items-center gap-2">
        <button type="button" role="tab" aria-selected={!everything} onClick={() => setEverything(false)} className={`rounded-full px-4 py-2 text-[14px] font-semibold ${!everything ? 'bg-[var(--dash-accent)] text-white' : 'bg-white ring-1 ring-[var(--dash-border)] text-[var(--dash-text)]'}`}>За моїми предметами</button>
        <button type="button" role="tab" aria-selected={everything} onClick={() => setEverything(true)} className={`rounded-full px-4 py-2 text-[14px] font-semibold ${everything ? 'bg-[var(--dash-accent)] text-white' : 'bg-white ring-1 ring-[var(--dash-border)] text-[var(--dash-text)]'}`}>Уся біржа</button>
        <Link href="/dashboard/profile#keywords" className="text-[13px] text-[var(--dash-accent)] hover:underline py-1">Змінити предмети й ключові слова</Link>
      </div>

      <section className="cab-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <label className="relative flex-1 min-w-0">
            <span className="sr-only">Пошук</span>
            <svg className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" strokeLinecap="round" /></svg>
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Тема, предмет або слово з опису" className="cab-input w-full pl-12" />
          </label>
          <div className="flex gap-3">
            <select value={type} onChange={e => setType(e.target.value)} aria-label="Тип роботи" className="cab-input flex-1 min-w-0 sm:w-48">
              <option value="">Усі типи робіт</option>
              {types.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={sort} onChange={e => setSort(e.target.value as Sort)} aria-label="Сортування" className="cab-input flex-1 min-w-0 sm:w-44">
              <option value="new">Спочатку нові</option>
              <option value="deadline">Найближчий термін</option>
              <option value="budget">Більший бюджет</option>
            </select>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1" role="group" aria-label="Фільтр">
          {FILTERS.map(f => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
              className={`h-9 px-4 rounded-full text-sm font-semibold border whitespace-nowrap ${filter === f.key ? 'bg-[var(--dash-accent)] text-white border-[var(--dash-accent)]' : 'bg-white text-[var(--dash-text)] border-[var(--dash-border)] hover:border-[var(--dash-accent)]'}`}>
              {f.label}{tasks && f.key !== 'all' ? ` · ${tasks.filter(t => matches(t, f.key)).length}` : ''}
            </button>
          ))}
        </div>
      </section>

      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      {!tasks ? (
        <div className="space-y-3">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-32 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : list.length === 0 ? (
        <section className="cab-card p-8 text-center">
          <p className="font-semibold text-lg text-[var(--dash-text)]">{tasks.length ? 'За цими умовами завдань немає' : 'Нових завдань поки немає'}</p>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">
            {tasks.length ? 'Спробуйте прибрати фільтр або змінити пошук.' : 'Ми надішлемо в Telegram нове завдання з ваших предметів, щойно воно з’явиться.'}
          </p>
          {!tasks.length && <Link href="/dashboard/profile" className="cab-btn cab-btn-soft mt-4">Налаштувати предмети</Link>}
        </section>
      ) : (
        <ul className="space-y-3">
          {list.map(t => <ExchangeCard key={t.id} task={t} />)}
        </ul>
      )}
    </div>
  );
}

function ExchangeCard({ task }: { task: ExecTask }) {
  const bids = task.bids_count ?? 0;
  const urgent = !!task.deadline && new Date(task.deadline).getTime() - Date.now() < 2 * DAY;
  const offered = !!task.my_offer;
  return (
    <li>
      <Link href={`/dashboard/orders/${task.id}`} className="cab-card cab-card-hover block p-5 sm:p-6 no-underline">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--dash-text-muted)]">
          <span>{[task.work_type, task.subject_name].filter(Boolean).join(' · ') || 'Завдання'}</span>
          <span aria-hidden="true">·</span>
          <span>{timeAgo(task.date_add)}</span>
          {offered && <span className="ml-auto rounded-full bg-[var(--dash-accent-bg)] text-[var(--dash-accent-hover)] font-semibold px-2.5 py-0.5">Ви подали заявку</span>}
        </div>
        <h2 className="mt-1.5 font-semibold text-[17px] leading-6 text-[var(--dash-text)] break-words">{task.subject}</h2>
        {task.more && <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)] line-clamp-2 break-words">{task.more}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          {task.deadline && (
            <span className={`cab-chip gap-1.5 ${urgent ? '!border-red-200 !text-red-700 !bg-red-50' : ''}`}><ClockIcon />{timeLeft(task.deadline)}</span>
          )}
          <span className={`cab-chip ${bids === 0 ? '!border-emerald-200 !text-emerald-700 !bg-emerald-50' : ''}`}>
            {bids === 0 ? 'Ще без заявок' : `${bids} ${plural(bids, 'заявка', 'заявки', 'заявок')}`}
          </span>
          {task.files?.length > 0 && <span className="cab-chip gap-1.5" aria-label={`Файлів: ${task.files.length}`}><ClipIcon />{task.files.length}</span>}
          {Number(task.price) > 0
            ? <span className="ml-auto font-semibold text-[15px] text-[var(--dash-text)] whitespace-nowrap">до {uah(Number(task.price))}</span>
            : <span className="ml-auto text-[13px] text-[var(--dash-text-muted)] whitespace-nowrap">Ціну пропонуєте ви</span>}
        </div>
      </Link>
    </li>
  );
}
