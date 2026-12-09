'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { useRole } from './layout';
import OrderCard, { taskState, type TaskSummary } from '@/components/cabinet/OrderCard';
import { ExpertAvatar, StarIcon } from '@/components/cabinet/ExpertBits';
import { plural, uah } from '@/lib/cabinet';

interface Service { code: string; name: string; price_from: number | null; experts: number }
interface PublicExpert { id: number; name: string; average_rating: number | null; total_tasks: number; recommend_rate: number | null; subjects: { id: number; name: string }[] }

interface Task extends TaskSummary {
  price: string | null;
  more?: string;
}


export default function DashboardPage() {
  const { user } = useAuth();
  const { role } = useRole();
  const router = useRouter();
  const isExecutorView = role === 'executor';
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [availableTasks, setAvailableTasks] = useState<Task[]>([]);
  const [experts, setExperts] = useState<PublicExpert[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [heroText, setHeroText] = useState('');

  useEffect(() => {
    const promises: Promise<void>[] = [
      fetchAuth<Task[]>('/tasks/my_tasks/').then(setMyTasks).catch(() => {}),
    ];
    if (isExecutorView) {
      promises.push(fetchAuth<Task[]>('/tasks/available_tasks/').then(setAvailableTasks).catch(() => {}));
    } else {
      promises.push(
        fetch('/api/v1/public/executors/?limit=8&sort=rating').then(r => r.json())
          .then((data: { executors?: PublicExpert[] }) => setExperts(data.executors || []))
          .catch(() => {}),
        fetch('/api/v1/public/popular-services/?limit=8').then(r => r.json())
          .then((data: { items?: Service[] }) => setServices(data.items || []))
          .catch(() => {})
      );
    }
    Promise.all(promises).finally(() => setLoading(false));
  }, [isExecutorView]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-3 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  /* === EXECUTOR VIEW === */
  if (isExecutorView) {
    const counts: Record<string, number> = {};
    for (const t of myTasks) counts[t.status] = (counts[t.status] || 0) + 1;
    const newOrders = availableTasks.filter(t => (t.bids_count ?? 0) === 0);
    const fewBids = availableTasks.filter(t => (t.bids_count ?? 0) > 0 && (t.bids_count ?? 0) < 3);
    return (
      <div className="animate-slide-up space-y-5">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-[var(--dash-text)]">Замовлення для вас</h1>
          <Link href="/dashboard/available" className="text-sm text-[var(--dash-accent)] hover:underline font-medium">Уся біржа →</Link>
        </div>
        {availableTasks.length === 0 ? (
          <div className="bg-white rounded-xl border border-[var(--dash-border)] p-10 text-center">
            <p className="text-[var(--dash-text-muted)]">Немає доступних замовлень</p>
          </div>
        ) : (
          <div className="space-y-3">
            {[...newOrders, ...fewBids].slice(0, 10).map(t => (
              <Link key={t.id} href={`/dashboard/orders/${t.id}`}
                className="block bg-white rounded-xl border border-[var(--dash-border)] p-4 hover:shadow-md hover:border-[var(--dash-accent-light)] transition-all">
                <h4 className="text-sm font-semibold text-[var(--dash-text)] line-clamp-1">{t.subject}</h4>
                <div className="flex items-center gap-3 mt-2 text-xs text-[var(--dash-text-muted)]">
                  {t.price && <span className="font-semibold text-[var(--dash-text)]">{t.price} ₴</span>}
                  {t.deadline && <span>до {new Date(t.deadline).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })}</span>}
                  <span>{t.bids_count ?? 0} заявок</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* === CUSTOMER VIEW === */
  const ORDER_RANK = ['guarantee', 'published', 'in_work', 'confirming', 'moderation', 'draft'];
  const openTasks = myTasks
    .filter(t => ORDER_RANK.includes(taskState(t)))
    .sort((a, b) => ORDER_RANK.indexOf(taskState(a)) - ORDER_RANK.indexOf(taskState(b)) || b.id - a.id);
  const shownTasks = (openTasks.length ? openTasks : myTasks).slice(0, 3);
  const canCreate = heroText.trim().length >= 10;

  function goCreate(extra?: Record<string, string>) {
    const q = new URLSearchParams({ ...(heroText.trim() ? { desc: heroText.trim() } : {}), ...extra });
    router.push(`/dashboard/orders/new${q.toString() ? `?${q}` : ''}`);
  }

  return (
    <div>
      <section className="cab-card px-5 sm:px-10 pt-10 pb-10">
        <div className="max-w-5xl mx-auto">
          <h1 className="text-center font-[family-name:var(--font-heading)] text-[32px] sm:text-[44px] leading-tight font-bold text-[var(--dash-text)]">Створіть завдання</h1>
          <form className="mt-8 cab-card !shadow-[0_10px_40px_rgb(15_23_42/0.08)] p-5 sm:p-7" onSubmit={e => { e.preventDefault(); if (canCreate) goCreate(); }}>
            <label htmlFor="quick" className="sr-only">Опишіть завдання</label>
            <textarea id="quick" value={heroText} onChange={e => setHeroText(e.target.value)} rows={3}
              placeholder="Розкажіть, що потрібно: наприклад, курсова з економіки на 30 сторінок до 20 грудня"
              className="w-full resize-none text-[17px] leading-[26px] text-[var(--dash-text)] placeholder:text-[var(--dash-text-muted)] focus:outline-none" />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-[13px] text-[var(--dash-text-muted)] mr-auto">{canCreate ? 'Далі уточнимо предмет, тип роботи і термін' : 'Напишіть хоча б 10 символів'}</span>
              <button type="button" onClick={() => goCreate()} className="cab-btn cab-btn-soft">
                <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Прикріпити файл
              </button>
              <button type="submit" disabled={!canCreate} className="cab-btn cab-btn-primary">Створити завдання</button>
            </div>
          </form>
          <ol className="mt-8 grid gap-4 sm:grid-cols-3 text-[15px] text-[var(--dash-text)]">
            {['Опишіть завдання', 'Оберіть експерта серед відгуків', 'Отримайте результат з гарантією'].map((step, i) => (
              <li key={step} className="flex items-center gap-3">
                <span className="w-9 h-9 shrink-0 rounded-full bg-[var(--dash-accent-bg)] text-[var(--dash-accent)] font-bold flex items-center justify-center">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="py-10 space-y-12">
        {shownTasks.length > 0 && (
          <section aria-labelledby="my-tasks">
            <div className="flex items-center gap-4 mb-5">
              <h2 id="my-tasks" className="font-[family-name:var(--font-heading)] text-[28px] font-bold text-[var(--dash-text)]">Ваші завдання</h2>
              <Link href="/dashboard/orders" className="cab-chip hover:border-[var(--dash-accent)] hover:text-[var(--dash-accent)] uppercase tracking-wide !text-[11px] font-semibold">Усі завдання</Link>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {shownTasks.map(t => <OrderCard key={t.id} task={t} />)}
            </div>
          </section>
        )}

        {services.length > 0 && (
          <section aria-labelledby="services">
            <h2 id="services" className="font-[family-name:var(--font-heading)] text-[28px] font-bold text-[var(--dash-text)] mb-5">Популярні послуги</h2>
            <div className="flex gap-5 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-2 snap-x">
              {services.map(s => (
                <div key={s.code} className="cab-card snap-start shrink-0 w-[260px] p-6 flex flex-col items-center text-center">
                  <span className="w-16 h-16 rounded-2xl bg-[var(--dash-accent-bg)] text-[var(--dash-accent)] flex items-center justify-center" aria-hidden="true">
                    <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" strokeLinejoin="round" /><path d="M14 3v5h5M9 13h6M9 17h4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </span>
                  <h3 className="mt-4 font-semibold text-[19px] text-[var(--dash-text)]">{s.name}</h3>
                  {s.price_from ? <p className="mt-1 text-[17px] text-[var(--dash-text)]">від {uah(s.price_from)}</p> : null}
                  <p className="mt-3 text-[13px] leading-[18px] text-[var(--dash-text-muted)]">
                    {s.experts} {plural(s.experts, 'експерт виконував', 'експерти виконували', 'експертів виконували')} такі роботи
                  </p>
                  <button type="button" onClick={() => router.push(`/dashboard/orders/new?type=${encodeURIComponent(s.code)}`)} className="cab-btn cab-btn-primary mt-5 w-full" aria-label={`Замовити: ${s.name}`}>Замовити</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {experts.length > 0 && (
          <section aria-labelledby="experts">
            <div className="flex items-center gap-4 mb-5">
              <h2 id="experts" className="font-[family-name:var(--font-heading)] text-[28px] font-bold text-[var(--dash-text)]">Рекомендовані експерти</h2>
              <Link href="/dashboard/experts" className="cab-chip hover:border-[var(--dash-accent)] hover:text-[var(--dash-accent)] uppercase tracking-wide !text-[11px] font-semibold">Усі експерти</Link>
            </div>
            <div className="flex gap-5 overflow-x-auto scrollbar-hide -mx-4 px-4 pb-2 snap-x">
              {experts.map(e => (
                <Link key={e.id} href={`/dashboard/experts?id=${e.id}`} className="cab-card cab-card-hover snap-start shrink-0 w-[300px] p-5 flex flex-col">
                  <div className="flex items-center gap-3">
                    <ExpertAvatar name={e.name} size={56} withPill={false} />
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--dash-text)] truncate">{e.name}</p>
                      <p className="text-[13px] text-[var(--dash-text-muted)] flex items-center gap-1">
                        <StarIcon /> {e.average_rating?.toFixed(1) ?? '—'} · {e.total_tasks} {plural(e.total_tasks, 'робота', 'роботи', 'робіт')}
                      </p>
                    </div>
                  </div>
                  {e.subjects?.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {e.subjects.slice(0, 3).map(sub => <span key={sub.id} className="cab-chip !h-7">{sub.name}</span>)}
                      {e.subjects.length > 3 && <span className="cab-chip !h-7">+{e.subjects.length - 3}</span>}
                    </div>
                  )}
                  {e.recommend_rate != null && <p className="mt-auto pt-4 text-[13px] text-[var(--dash-text-muted)]">{Math.round(e.recommend_rate)}% замовників рекомендують</p>}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
