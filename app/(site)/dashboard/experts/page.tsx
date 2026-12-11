'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import SideDrawer from '@/components/cabinet/SideDrawer';
import ExpertProfile from '@/components/cabinet/ExpertProfile';
import SearchSelect, { type SelectOption } from '@/components/cabinet/SearchSelect';
import { ExpertAvatar, StarIcon } from '@/components/cabinet/ExpertBits';
import { plural } from '@/lib/cabinet';

interface PublicExpert {
  id: number;
  name: string;
  bio: string | null;
  average_rating: number | null;
  total_reviews: number;
  total_tasks: number;
  recommend_rate: number | null;
  criteria_averages: Record<string, number> | null;
  subjects: { id: number; name: string; slug: string }[];
}

interface Page { executors: PublicExpert[]; total: number; pages: number; page: number }

type Sort = 'rating' | 'reviews' | 'tasks';
const SORTS: Record<Sort, string> = { rating: 'Найвищий рейтинг', reviews: 'Найбільше відгуків', tasks: 'Найбільше робіт' };
const PAGE_SIZE = 12;

export default function ExpertsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const openId = Number(params.get('id')) || null;

  const [sort, setSort] = useState<Sort>('rating');
  const [subject, setSubject] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [subjects, setSubjects] = useState<SelectOption[]>([]);
  const [opened, setOpened] = useState<{ id: number; name: string } | null>(null);

  useEffect(() => {
    fetch('/api/v1/public/dictionaries/subjects/').then(r => r.json())
      .then(d => setSubjects([{ value: '', label: 'Усі предмети' }, ...(d.items || []).map((s: { name: string }) => ({ value: s.name, label: s.name }))]))
      .catch(() => {});
  }, []);

  useEffect(() => {
    setData(null);
    const q = new URLSearchParams({ limit: String(PAGE_SIZE), page: String(page), sort, ...(subject ? { subject } : {}) });
    fetch(`/api/v1/public/executors/?${q}`).then(r => r.json())
      // Some old subject records are bare numbers ("145"); keep only real names.
      .then((d: Page) => setData({ ...d, executors: (d.executors || []).map(e => ({ ...e, subjects: (e.subjects || []).filter(s => /\p{L}{2}/u.test(s.name)) })) })).catch(() => setData({ executors: [], total: 0, pages: 0, page: 1 }));
  }, [sort, subject, page]);

  // A link like /dashboard/experts?id=42 (from the cabinet home) opens that profile.
  useEffect(() => { if (openId) setOpened({ id: openId, name: '' }); }, [openId]);
  const close = useCallback(() => { setOpened(null); if (openId) router.replace('/dashboard/experts'); }, [openId, router]);

  const openedName = useMemo(
    () => opened?.name || data?.executors.find(e => e.id === opened?.id)?.name || 'Експерт',
    [opened, data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Експерти</h1>
          {data && <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">{data.total} {plural(data.total, 'експерт', 'експерти', 'експертів')} з відгуками</p>}
        </div>
        <div className="w-full sm:w-64">
          <SearchSelect label="Предмет" placeholder="Усі предмети" options={subjects} value={subject} onChange={v => { setSubject(v); setPage(1); }} />
        </div>
        <label className="w-full sm:w-auto">
          <span className="block text-[15px] font-semibold text-[var(--dash-text)] mb-2">Сортування</span>
          <select value={sort} onChange={e => { setSort(e.target.value as Sort); setPage(1); }}
            className="h-12 w-full rounded-xl border border-[var(--dash-border)] bg-white px-3 text-[15px] focus:outline-none focus:border-[var(--dash-accent)]">
            {(Object.keys(SORTS) as Sort[]).map(k => <option key={k} value={k}>{SORTS[k]}</option>)}
          </select>
        </label>
      </div>

      {!data ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-56 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : data.executors.length === 0 ? (
        <p className="cab-card p-10 text-center text-[15px] text-[var(--dash-text-muted)]">За цим предметом поки немає експертів з відгуками.</p>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data.executors.map(e => (
            <article key={e.id} className="cab-card cab-card-hover p-5 sm:p-6 flex flex-col min-w-0">
              <button type="button" onClick={() => setOpened({ id: e.id, name: e.name })} className="flex items-center gap-4 text-left">
                <ExpertAvatar name={e.name} size={64} withPill={false} />
                <span className="min-w-0">
                  <span className="block font-semibold text-[17px] text-[var(--dash-text)] truncate hover:text-[var(--dash-accent)]">{e.name}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-[14px] text-[var(--dash-text)]">
                    <StarIcon /> <strong>{e.average_rating?.toFixed(1) ?? '—'}</strong>
                    <span className="text-[var(--dash-text-muted)]">· {e.total_reviews} {plural(e.total_reviews, 'відгук', 'відгуки', 'відгуків')}</span>
                  </span>
                </span>
              </button>
              {e.subjects.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {e.subjects.slice(0, 3).map(s => <span key={s.id} className="cab-chip !h-7">{s.name}</span>)}
                  {e.subjects.length > 3 && <span className="cab-chip !h-7">+{e.subjects.length - 3}</span>}
                </div>
              )}
              <p className="mt-4 text-[13px] leading-[19px] text-[var(--dash-text-muted)]">
                Виконано {e.total_tasks} {plural(e.total_tasks, 'робота', 'роботи', 'робіт')}
                {e.criteria_averages?.punctuality != null && <>, вчасність {e.criteria_averages.punctuality.toFixed(1)} з 5</>}
                {e.recommend_rate != null && <>, рекомендують {Math.round(e.recommend_rate)}%</>}
              </p>
              <div className="mt-auto pt-5 flex flex-col min-[360px]:flex-row gap-3">
                <button type="button" onClick={() => setOpened({ id: e.id, name: e.name })} className="cab-btn cab-btn-soft min-[360px]:flex-1">Профіль</button>
                <Link href="/dashboard/orders/new" className="cab-btn cab-btn-outline min-[360px]:flex-1">Створити завдання</Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {data && data.pages > 1 && (
        <nav className="flex items-center justify-center gap-2" aria-label="Сторінки">
          <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="cab-btn cab-btn-soft !h-10">← Назад</button>
          <span className="px-3 text-sm text-[var(--dash-text-muted)]">{page} з {data.pages}</span>
          <button type="button" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)} className="cab-btn cab-btn-soft !h-10">Далі →</button>
        </nav>
      )}

      <SideDrawer open={!!opened} onClose={close} label={`Профіль ${openedName}`}>
        {opened && (
          <ExpertProfile executorId={opened.id} name={openedName}
            action={<Link href="/dashboard/orders/new" className="cab-btn cab-btn-primary">Створити завдання</Link>} />
        )}
      </SideDrawer>
    </div>
  );
}
