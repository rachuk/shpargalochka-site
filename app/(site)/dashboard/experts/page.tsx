'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import SideDrawer from '@/components/cabinet/SideDrawer';
import ExpertProfile from '@/components/cabinet/ExpertProfile';
import SearchSelect, { type SelectOption } from '@/components/cabinet/SearchSelect';
import { ExpertAvatar, StarIcon } from '@/components/cabinet/ExpertBits';
import { FavoriteButton, InviteButton, NoteLine } from '@/components/cabinet/ExpertActions';
import { fetchAuth } from '@/lib/auth';
import { plural } from '@/lib/cabinet';
import { saveRelation, useRelations } from '@/lib/relations';

interface PublicExpert {
  id: number;
  name: string;
  bio: string | null;
  average_rating: number | null;
  total_reviews: number;
  total_tasks: number;
  recommend_rate: number | null;
  criteria_averages?: Record<string, number> | null;
  subjects: { id: number | null; name: string; slug: string | null }[];
}

interface Page { executors: PublicExpert[]; total: number; pages: number; page: number }

type Sort = 'rating' | 'reviews' | 'tasks';
const SORTS: Record<Sort, string> = { rating: 'Найвищий рейтинг', reviews: 'Найбільше відгуків', tasks: 'Найбільше робіт' };
const PAGE_SIZE = 12;

type Tab = 'all' | 'favorite' | 'blocked';
const cleanSubjects = (e: PublicExpert) => ({ ...e, subjects: (e.subjects || []).filter(s => /\p{L}{2}/u.test(s.name)) });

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
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'favorite' ? 'favorite' : 'all');
  const [marked, setMarked] = useState<PublicExpert[] | null>(null);
  const relations = useRelations();
  const favCount = Object.values(relations).filter(r => r.favorite).length;
  const hiddenCount = Object.values(relations).filter(r => r.blocked).length;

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
      .then((d: Page) => setData({ ...d, executors: (d.executors || []).map(cleanSubjects) })).catch(() => setData({ executors: [], total: 0, pages: 0, page: 1 }));
  }, [sort, subject, page]);

  // «Обрані» and «Приховані» come from the customer's own marks, not the public catalogue.
  useEffect(() => {
    if (tab === 'all') return;
    setMarked(null);
    fetchAuth<{ items: PublicExpert[] }>(`/experts/favorites/${tab === 'blocked' ? '?blocked=1' : ''}`)
      .then(d => setMarked((d?.items ?? []).map(cleanSubjects))).catch(() => setMarked([]));
  }, [tab]);

  const shown = tab === 'all'
    ? data?.executors.filter(e => !relations[e.id]?.blocked) ?? null
    : marked?.filter(e => (tab === 'favorite' ? relations[e.id]?.favorite !== false : relations[e.id]?.blocked !== false)) ?? null;

  // A link like /dashboard/experts?id=42 (from the cabinet home) opens that profile.
  useEffect(() => { if (openId) setOpened({ id: openId, name: '' }); }, [openId]);
  const close = useCallback(() => { setOpened(null); if (openId) router.replace('/dashboard/experts'); }, [openId, router]);

  const openedName = useMemo(
    () => opened?.name || [...(data?.executors ?? []), ...(marked ?? [])].find(e => e.id === opened?.id)?.name || 'Експерт',
    [opened, data, marked]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="mr-auto">
          <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Експерти</h1>
          {data && tab === 'all' && <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">{data.total} {plural(data.total, 'експерт', 'експерти', 'експертів')} з відгуками</p>}
          {tab !== 'all' && <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">{tab === 'favorite' ? 'Експерти, яких ви позначили зірочкою' : 'Ці експерти не бачать ваших завдань'}</p>}
        </div>
        {tab === 'all' && <>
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
        </>}
      </div>

      <div role="tablist" aria-label="Експерти" className="flex gap-1 border-b border-[var(--dash-border)] overflow-x-auto">
        {([['all', 'Усі експерти'], ['favorite', `Обрані${favCount ? ` · ${favCount}` : ''}`], ...(hiddenCount || tab === 'blocked' ? [['blocked', `Приховані · ${hiddenCount}`]] : [])] as [Tab, string][]).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); router.replace(k === 'favorite' ? '/dashboard/experts?tab=favorite' : '/dashboard/experts'); }}
            className={`h-11 px-4 -mb-px whitespace-nowrap text-[15px] font-semibold border-b-2 transition-colors ${tab === k ? 'border-[var(--dash-accent)] text-[var(--dash-accent)]' : 'border-transparent text-[var(--dash-text-muted)] hover:text-[var(--dash-text)]'}`}>
            {label}
          </button>
        ))}
      </div>

      {!shown ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton h-56 rounded-[var(--cab-card-radius)]" />)}</div>
      ) : shown.length === 0 ? (
        <div className="cab-card p-10 text-center text-[15px] text-[var(--dash-text-muted)]">
          {tab === 'favorite' ? (
            <>
              <p className="font-semibold text-[var(--dash-text)]">Обраних поки немає</p>
              <p className="mt-1 max-w-md mx-auto">Натисніть ☆ на картці експерта або на відгуку — і він з’явиться тут. Обраних зручно запрошувати в нові завдання.</p>
              <button type="button" onClick={() => { setTab('all'); router.replace('/dashboard/experts'); }} className="cab-btn cab-btn-soft mt-4">До всіх експертів</button>
            </>
          ) : tab === 'blocked' ? 'Прихованих експертів немає.' : 'За цим предметом поки немає експертів з відгуками.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {shown.map(e => (
            <article key={e.id} className="cab-card cab-card-hover relative p-5 sm:p-6 flex flex-col min-w-0">
              {tab !== 'blocked' && <FavoriteButton expertId={e.id} name={e.name} className="absolute top-3 right-3" />}
              <button type="button" onClick={() => setOpened({ id: e.id, name: e.name })} className="flex items-center gap-4 text-left pr-8">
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
                  {e.subjects.slice(0, 3).map(s => <span key={s.name} className="cab-chip !h-7">{s.name}</span>)}
                  {e.subjects.length > 3 && <span className="cab-chip !h-7">+{e.subjects.length - 3}</span>}
                </div>
              )}
              {relations[e.id]?.note && <NoteLine text={relations[e.id].note} className="mt-3" />}
              <p className="mt-4 text-[13px] leading-[19px] text-[var(--dash-text-muted)]">
                Виконано {e.total_tasks} {plural(e.total_tasks, 'робота', 'роботи', 'робіт')}
                {e.criteria_averages?.punctuality != null && <>, вчасність {e.criteria_averages.punctuality.toFixed(1)} з 5</>}
                {e.recommend_rate != null && <>, рекомендують {Math.round(e.recommend_rate)}%</>}
              </p>
              <div className="mt-auto pt-5 flex flex-col min-[360px]:flex-row gap-3">
                <button type="button" onClick={() => setOpened({ id: e.id, name: e.name })} className="cab-btn cab-btn-soft min-[360px]:flex-1">Профіль</button>
                {tab === 'blocked'
                  ? <button type="button" onClick={() => saveRelation(e.id, { blocked: false }).catch(() => {})} className="cab-btn cab-btn-outline min-[360px]:flex-1">Показувати знову</button>
                  : <InviteButton expertId={e.id} name={e.name} className="cab-btn cab-btn-outline min-[360px]:flex-1" />}
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'all' && data && data.pages > 1 && (
        <nav className="flex items-center justify-center gap-2" aria-label="Сторінки">
          <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="cab-btn cab-btn-soft !h-10">← Назад</button>
          <span className="px-3 text-sm text-[var(--dash-text-muted)]">{page} з {data.pages}</span>
          <button type="button" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)} className="cab-btn cab-btn-soft !h-10">Далі →</button>
        </nav>
      )}

      <SideDrawer open={!!opened} onClose={close} label={`Профіль ${openedName}`}>
        {opened && (
          <ExpertProfile executorId={opened.id} name={openedName} customerTools onHidden={close}
            action={<Link href="/dashboard/orders/new" className="cab-btn cab-btn-primary">Створити завдання</Link>} />
        )}
      </SideDrawer>
    </div>
  );
}
