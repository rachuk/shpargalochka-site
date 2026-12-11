'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { plural, timeAgo, timeLeft, uah, type ExecTask, type ExpertProfileData, type MyBid } from '@/lib/cabinet';
import { ExpertAvatar, StarIcon, VerifiedBadge } from './ExpertBits';
import ExpertProfile from './ExpertProfile';
import { ClockIcon, PenIcon, PlayIcon, SplitIcon } from './Icons';
import SideDrawer from './SideDrawer';

function Stat({ value, label, href }: { value: string | number; label: string; href: string }) {
  return (
    <Link href={href} className="cab-card cab-card-hover p-5 no-underline min-w-0">
      <p className="font-[family-name:var(--font-heading)] text-[28px] leading-9 font-bold text-[var(--dash-text)] tabular-nums truncate">{value}</p>
      <p className="mt-0.5 text-[13px] text-[var(--dash-text-muted)]">{label}</p>
    </Link>
  );
}

/** The executor's start page: what needs an answer, money in progress, fresh orders. */
export default function ExecutorHome() {
  const { user } = useAuth();
  const [work, setWork] = useState<ExecTask[] | null>(null);
  const [bids, setBids] = useState<MyBid[] | null>(null);
  const [fresh, setFresh] = useState<ExecTask[] | null>(null);
  const [me, setMe] = useState<ExpertProfileData | null>(null);
  const [level, setLevel] = useState<LevelInfo | null>(null);
  const [preview, setPreview] = useState(false);
  const [invites, setInvites] = useState<{ task_id: number; subject: string }[]>([]);
  const closePreview = useCallback(() => setPreview(false), []);

  useEffect(() => {
    fetchAuth<ExecTask[]>('/tasks/executor_tasks/').then(d => setWork(d ?? [])).catch(() => setWork([]));
    fetchAuth<MyBid[]>('/feedbacks/my/').then(d => setBids(d ?? [])).catch(() => setBids([]));
    fetchAuth<ExecTask[]>('/tasks/available_tasks/').then(d => setFresh(d ?? [])).catch(() => setFresh([]));
    fetchAuth<{ items: { task_id: number; subject: string }[] }>('/executor/invitations/').then(d => setInvites(Array.isArray(d?.items) ? d.items : [])).catch(() => {});
    // Only a well-formed answer: the home page must not depend on this block.
    fetchAuth<LevelInfo>('/executor/progress/').then(d => { if (Array.isArray(d?.levels) && d?.limits && d?.stats) setLevel(d); }).catch(() => {});
  }, []);
  useEffect(() => {
    if (user?.id) fetchAuth<ExpertProfileData>(`/executors/${user.id}/`).then(d => d && setMe(d)).catch(() => {});
  }, [user?.id]);

  const state = (t: ExecTask) => t.raw_status ?? t.status;
  const confirming = (work ?? []).filter(t => state(t) === 'confirming');
  const requests = (work ?? []).filter(t => (t.requests?.refund && !t.requests.refund.mine) || (t.requests?.rework && !t.requests.rework.mine && !t.requests.rework.awaiting_payment));
  const inWork = (work ?? []).filter(t => state(t) === 'in_work');
  const onCheck = (work ?? []).filter(t => state(t) === 'guarantee');
  const expected = [...inWork, ...onCheck, ...confirming].reduce((s, t) => s + (t.executor_earning ?? 0), 0);
  const waitingBids = (bids ?? []).filter(b => !b.state_refuse && !b.state_user_cancel && b.task_brief?.status === 'published' && !b.task_brief.chosen_other);
  const dueSoon = inWork.filter(t => t.deadline && new Date(t.deadline).getTime() - Date.now() < 86400000);
  const newest = (fresh ?? []).filter(t => !t.my_offer).sort((a, b) => b.date_add.localeCompare(a.date_add)).slice(0, 6);
  const firstName = (user?.name || '').split(' ')[0];

  type Item = { id: number; href: string; title: string; sub: string; tone: 'accent' | 'warn'; icon: ReactNode };
  const attention: Item[] = [];
  const seen = new Set<number>();
  const add = (t: ExecTask, item: Omit<Item, 'id' | 'href' | 'sub'>) => {
    if (seen.has(t.id)) return;
    seen.add(t.id);
    attention.push({ id: t.id, href: `/dashboard/orders/${t.id}`, sub: t.subject, ...item });
  };
  confirming.forEach(t => add(t, { title: 'Замовник оплатив — підтвердьте старт', tone: 'accent', icon: <PlayIcon /> }));
  invites.forEach(i => {
    if (seen.has(i.task_id)) return;
    seen.add(i.task_id);
    attention.push({ id: i.task_id, href: `/dashboard/orders/${i.task_id}`, sub: i.subject, title: 'Замовник запрошує вас відгукнутися', tone: 'accent', icon: <MailIcon /> });
  });
  requests.forEach(t => add(t, t.requests?.refund && !t.requests.refund.mine
    ? { title: `Замовник просить повернути йому ${t.requests.refund.percent_customer}%`, tone: 'warn', icon: <SplitIcon /> }
    : { title: 'Замовник пропонує доопрацювання за доплату', tone: 'warn', icon: <PenIcon /> }));
  dueSoon.forEach(t => add(t, { title: `Здати через ${timeLeft(t.deadline!)}`, tone: 'warn', icon: <ClockIcon className="w-5 h-5" /> }));
  const stats = me?.stats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{firstName ? `Вітаємо, ${firstName}!` : 'Кабінет експерта'}</h1>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Тут усе, що потребує вашої відповіді, і свіжі завдання з біржі.</p>
        </div>
        <Link href="/dashboard/available" className="cab-btn cab-btn-primary">Шукати завдання</Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat value={work ? inWork.length : '—'} label="В роботі" href="/dashboard/work" />
        <Stat value={work ? onCheck.length : '—'} label="На перевірці в замовника" href="/dashboard/work" />
        <Stat value={bids ? waitingBids.length : '—'} label="Заявки чекають рішення" href="/dashboard/bids" />
        <Stat value={work ? uah(expected) : '—'} label="Очікується до виплати" href="/dashboard/balance" />
      </div>

      <section className="cab-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <ExpertAvatar name={user?.name || 'Експерт'} size={56} stats={stats} withPill={false} />
          <div className="min-w-0">
            <p className="font-semibold text-[var(--dash-text)] flex items-center gap-1.5">Ваш профіль для замовників {stats?.verified && <VerifiedBadge />}</p>
            <p className="text-[14px] text-[var(--dash-text-muted)] flex flex-wrap items-center gap-x-3">
              {stats?.rating != null ? <span className="inline-flex items-center gap-1"><StarIcon /> {stats.rating.toFixed(1)}</span> : <span>Ще без оцінок</span>}
              <span>{stats?.completed_jobs ?? 0} {plural(stats?.completed_jobs ?? 0, 'робота', 'роботи', 'робіт')}</span>
              <span>{stats?.reviews_count ?? 0} {plural(stats?.reviews_count ?? 0, 'відгук', 'відгуки', 'відгуків')}</span>
            </p>
            {!stats?.education && <p className="mt-1 text-[13px] text-amber-700">Додайте освіту й досвід — так замовники частіше обирають.</p>}
          </div>
        </div>
        <div className="flex flex-col min-[360px]:flex-row gap-2 sm:ml-auto">
          <button type="button" onClick={() => setPreview(true)} className="cab-btn cab-btn-soft min-[360px]:flex-1 sm:flex-none">Як мене бачать</button>
          <Link href="/dashboard/profile" className="cab-btn cab-btn-outline min-[360px]:flex-1 sm:flex-none">Редагувати</Link>
        </div>
      </section>

      {level && <LevelCard p={level} />}

      {attention.length > 0 && (
        <section className="space-y-3" aria-labelledby="attn-h">
          <h2 id="attn-h" className="font-semibold text-lg text-[var(--dash-text)]">Потребує уваги</h2>
          {attention.map(a => (
            <Link key={a.id} href={a.href} className={`cab-card cab-card-hover flex items-center gap-4 p-4 sm:p-5 no-underline border-2 ${a.tone === 'accent' ? '!border-[var(--dash-accent)]' : '!border-amber-300'}`}>
              <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${a.tone === 'accent' ? 'bg-[var(--dash-accent-bg)] text-[var(--dash-accent)]' : 'bg-amber-50 text-amber-600'}`} aria-hidden="true">{a.icon}</span>
              <span className="min-w-0">
                <span className="block font-semibold text-[var(--dash-text)]">{a.title}</span>
                <span className="block text-[13px] text-[var(--dash-text-muted)] truncate">{a.sub}</span>
              </span>
              <svg className="w-5 h-5 ml-auto text-[var(--dash-text-muted)] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
          ))}
        </section>
      )}

      <section className="space-y-3" aria-labelledby="fresh-h">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="fresh-h" className="font-semibold text-lg text-[var(--dash-text)]">Нові завдання на біржі</h2>
          <Link href="/dashboard/available" className="text-sm font-semibold text-[var(--dash-accent)] hover:underline">Уся біржа{fresh ? ` · ${fresh.length}` : ''}</Link>
        </div>
        {!fresh ? (
          <div className="space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-20 rounded-[var(--cab-card-radius)]" />)}</div>
        ) : newest.length === 0 ? (
          <p className="cab-card p-6 text-[15px] text-[var(--dash-text-muted)]">Нових завдань поки немає. Ми повідомимо в Telegram, щойно з’являться завдання з ваших предметів.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {newest.map(t => {
              const bidsN = t.bids_count ?? 0;
              return (
                <li key={t.id} className="min-w-0">
                  <Link href={`/dashboard/orders/${t.id}`} className="cab-card cab-card-hover block h-full p-4 sm:p-5 no-underline">
                    <p className="text-[12px] text-[var(--dash-text-muted)] truncate">{[t.work_type, t.subject_name, timeAgo(t.date_add)].filter(Boolean).join(' · ')}</p>
                    <p className="mt-1 font-semibold text-[15px] leading-[21px] text-[var(--dash-text)] line-clamp-2 break-words">{t.subject}</p>
                    <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-[var(--dash-text-muted)]">
                      {t.deadline && <span className="inline-flex items-center gap-1"><ClockIcon />{timeLeft(t.deadline)}</span>}
                      <span className={bidsN === 0 ? 'font-semibold text-emerald-700' : ''}>{bidsN === 0 ? 'Ще без заявок' : `${bidsN} ${plural(bidsN, 'заявка', 'заявки', 'заявок')}`}</span>
                      {Number(t.price) > 0 && <span className="font-semibold text-[var(--dash-text)]">{uah(Number(t.price))}</span>}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {user && (
        <SideDrawer open={preview} onClose={closePreview} label="Ваш профіль очима замовника">
          <ExpertProfile executorId={user.id} name={user.name || 'Експерт'} initialStats={stats} />
        </SideDrawer>
      )}
    </div>
  );
}

interface LevelInfo {
  level: string; next: string | null;
  levels: { key: string; uk: string; done: number }[];
  stats: { done: number };
  limits: { max_active: number; used_active: number; max_sum: number; used_sum: number };
  achievements: { key: string; title: string; earned: boolean }[];
}

/** Like A24's «Ваш уровень»: the level, progress to the next one, the limit in use. */
function LevelCard({ p }: { p: LevelInfo }) {
  const idx = p.levels.findIndex(l => l.key === p.level);
  const cur = p.levels[idx];
  const next = p.next ? p.levels.find(l => l.key === p.next) : null;
  const pct = next ? Math.min(99, Math.round((Math.min(p.stats.done, next.done) / Math.max(1, next.done)) * 100)) : 100;
  const earned = p.achievements.filter(a => a.earned).length;
  return (
    <Link href="/dashboard/progress" className="cab-card cab-card-hover p-5 sm:p-6 no-underline grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <span className="min-w-0">
        <span className="block text-[13px] text-[var(--dash-text-muted)]">Ваш рівень</span>
        <span className="block font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">{cur?.uk}</span>
        <span className="mt-2 block h-2 rounded-full bg-[var(--dash-bg)] overflow-hidden"><span className="block h-full rounded-full bg-[var(--dash-accent)]" style={{ width: `${pct}%` }} /></span>
        <span className="mt-1.5 block text-[13px] text-[var(--dash-text-muted)]">
          {next ? `До рівня «${next.uk}»: здано ${p.stats.done} з ${next.done}` : 'Максимальний рівень'} · нагород: {earned} з {p.achievements.length}
        </span>
      </span>
      <span className="flex gap-6 text-[13px] text-[var(--dash-text-muted)]">
        <span><span className="block font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)] tabular-nums">{p.limits.used_active}/{p.limits.max_active}</span>активних</span>
        <span><span className="block font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)] tabular-nums">{uah(p.limits.max_sum)}</span>ліміт суми</span>
      </span>
    </Link>
  );
}

function MailIcon() {
  return <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.5 6.5L12 13l8.5-6.5" strokeLinejoin="round" /></svg>;
}
