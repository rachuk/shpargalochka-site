'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { Chat } from '@/components/chat/Chat';
import TaskStatusBadge from '@/components/dashboard/TaskStatusBadge';
import OfferCard from '@/components/cabinet/OfferCard';
import OrderWorkspace, { type WorkTask } from '@/components/cabinet/OrderWorkspace';
import SideDrawer from '@/components/cabinet/SideDrawer';
import ExpertProfile, { profileForOffer } from '@/components/cabinet/ExpertProfile';
import CandidatesChat from '@/components/cabinet/CandidatesChat';
import ExecutorOrderView from '@/components/cabinet/ExecutorOrderView';
import { ClipIcon } from '@/components/cabinet/Icons';
import { track, trackPurchase } from '@/lib/analytics';
import {
  SUPPORT_URL, fileName, isOpenOffer, listedPrice, plural, shortName, sortOffers, uah, SORT_LABELS,
  type ExecTask, type Offer, type OfferSort, type TaskFile,
} from '@/lib/cabinet';


interface Task {
  id: number;
  subject: string;
  more: string;
  status: string;
  /** Stored status; `status` folds moderation, draft and published into 'active'. */
  raw_status?: string;
  subject_name?: string | null;
  deadline: string | null;
  price: string | null;
  /** What the customer paid in total, once an expert is chosen. */
  price_two?: string | number | null;
  work_type?: string;
  files: TaskFile[];
  executor_name: string | null;
  executor_id: number | null;
  client_id: number | null;
  date_add: string;
  requests?: { rework?: { awaiting_payment?: boolean } };
}

/** Still waiting for the card payment the customer has just made on LiqPay. */
function awaitsPayment(t: Task) {
  return !t.executor_id || !!t.requests?.rework?.awaiting_payment;
}

type PayCheck = 'checking' | 'done' | 'missing' | null;
const PAY_POLL_MS = 4000;
const PAY_POLL_LIMIT = 23; // about 90 seconds

type Drawer = { kind: 'profile' | 'chat'; offerId: number } | null;

const OFFERS_REFRESH_MS = 30000;

function Icon({ d }: { d: string }) {
  return (
    <svg className="w-5 h-5 shrink-0 text-[var(--dash-accent)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function deadlineText(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })} о ${d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`;
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const justCreated = params.get('created') === '1';
  const paidReturn = params.get('paid') === '1';
  const { user } = useAuth();
  const [task, setTask] = useState<Task | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [sort, setSort] = useState<OfferSort>('new');
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [confirm, setConfirm] = useState<Offer | null>(null);
  const [paymentUrl, setPaymentUrl] = useState('');
  const [declineFor, setDeclineFor] = useState<Offer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [payCheck, setPayCheck] = useState<PayCheck>(null);
  const router = useRouter();

  const rawStatus = task?.raw_status ?? (task?.status === 'active' ? 'published' : task?.status);
  const isSelecting = task?.status === 'active' && rawStatus === 'published';
  const inModeration = rawStatus === 'moderation' || rawStatus === 'draft';
  const isCustomer = !!task && task.client_id === user?.id;

  const loadOffers = useCallback(
    () => fetchAuth<Offer[]>(`/feedbacks/?task_id=${id}`).then(list => setOffers(list.filter(isOpenOffer))),
    [id],
  );

  useEffect(() => {
    setLoading(true);
    fetchAuth<Task>(`/tasks/${id}/`)
      .then(t => { setTask(t); if (t.status === 'active' && (t.raw_status ?? 'published') === 'published') return loadOffers(); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, [id, loadOffers]);

  // Back from LiqPay (result_url): the payment callback may land a few seconds later,
  // so the order is re-read until the payment shows up.
  const taskLoaded = !!task;
  useEffect(() => {
    if (!paidReturn || !taskLoaded || !isCustomer) return;
    let tries = 0;
    let stopped = false;
    const kind = task && task.executor_id ? 'rework' : 'order';
    setPayCheck('checking');
    const check = async () => {
      if (stopped) return;
      try {
        const t = await fetchAuth<Task>(`/tasks/${id}/`);
        if (!awaitsPayment(t)) {
          setTask(t);
          setPayCheck('done');
          if (kind === 'order') trackPurchase('order', id, Number(t.price_two) || 0);
          else track('rework_paid', { currency: 'UAH' });
          router.replace(`/dashboard/orders/${id}`, { scroll: false });
          return;
        }
      } catch { /* try again */ }
      if (++tries >= PAY_POLL_LIMIT) { setPayCheck('missing'); return; }
      setTimeout(check, PAY_POLL_MS);
    };
    check();
    return () => { stopped = true; };
  }, [paidReturn, taskLoaded, isCustomer, id, router]);

  // New offers keep arriving while the customer is choosing.
  useEffect(() => {
    if (!isSelecting) return;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') loadOffers().catch(() => {}); }, OFFERS_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isSelecting, loadOffers]);

  const sorted = useMemo(() => sortOffers(offers, sort), [offers, sort]);
  const drawerOffer = drawer ? offers.find(o => o.id === drawer.offerId) ?? null : null;
  const totalUnread = offers.reduce((n, o) => n + (o.chat?.unread ?? 0), 0);

  const onWorkspaceChange = useCallback((t: WorkTask) => setTask(t as unknown as Task), []);

  const markRead = useCallback((offerId: number) => {
    setOffers(prev => prev.map(o => (o.id === offerId && o.chat ? { ...o, chat: { ...o.chat, unread: 0 } } : o)));
  }, []);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  async function declineOffer(offer: Offer) {
    setActionLoading(true);
    setError('');
    try {
      await fetchAuth(`/feedbacks/${offer.id}/decline/`, { method: 'POST' });
      setOffers(prev => prev.filter(o => o.id !== offer.id));
      setDeclineFor(null);
      setDrawer(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Не вдалося відхилити відгук');
      setDeclineFor(null);
    } finally {
      setActionLoading(false);
    }
  }

  async function republish(days: number) {
    setActionLoading(true);
    setError('');
    try {
      const t = await fetchAuth<Task>(`/tasks/${id}/republish/`, { method: 'POST', body: JSON.stringify({ days }) });
      if (t) { setTask(t); await loadOffers(); }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Не вдалося опублікувати завдання');
    } finally {
      setActionLoading(false);
    }
  }

  async function cancelExpired() {
    setActionLoading(true);
    setError('');
    try {
      await fetchAuth(`/tasks/${id}/cancel_expired/`, { method: 'POST', body: '{}' });
      router.push('/dashboard/orders');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Не вдалося закрити завдання');
      setActionLoading(false);
    }
  }

  async function deleteTask() {
    setActionLoading(true);
    setError('');
    try {
      await fetchAuth(`/tasks/${id}/`, { method: 'DELETE' });
      router.push('/dashboard/orders');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Не вдалося видалити завдання');
      setDeleting(false);
      setActionLoading(false);
    }
  }

  async function payForOffer(offer: Offer) {
    setActionLoading(true);
    setError('');
    try {
      await fetchAuth(`/feedbacks/${offer.id}/accept/`, { method: 'POST' });
      trackPurchase('order', id, offer.customer_price ?? 0);
      setConfirm(null);
      setDrawer(null);
      setTask(await fetchAuth<Task>(`/tasks/${id}/`));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : '';
      if (message.includes('402') || message.includes('Недостатньо')) {
        try {
          const pay = await fetchAuth<{ payment_url: string; amount: number }>(`/feedbacks/${offer.id}/payment/`, { method: 'POST' });
          track('begin_checkout', { value: offer.customer_price ?? pay.amount, currency: 'UAH', item_category: 'order' });
          setPaymentUrl(pay.payment_url);
          window.location.href = pay.payment_url;
        } catch (pe: unknown) {
          setError(pe instanceof Error ? pe.message : 'Помилка оплати');
        }
      } else {
        setError(message || 'Помилка');
      }
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-3 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error && !task) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5 border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>
        <Link href="/dashboard/orders" className="text-sm text-[var(--dash-accent)] hover:underline">← Мої завдання</Link>
      </div>
    );
  }
  if (!task) return null;
  // Not the customer: an executor looking at the exchange order or working on it.
  if (!isCustomer && user) return <ExecutorOrderView initial={task as unknown as ExecTask} myId={user.id} />;

  const showChat = task.executor_name && (task.status === 'in_progress' || task.status === 'review');
  const inWorkspace = !!task.executor_id && ['confirming', 'in_work', 'guarantee', 'completed', 'refunded'].includes(rawStatus ?? '');
  // Like the bot: an amount on the button only when the balance covers it; a card payment
  // gets the payment-system fee added on LiqPay's side.
  const paysFromBalance = !!confirm?.customer_price && Number(user?.balance ?? 0) >= confirm.customer_price;

  return (
    <div>
      {/* Order header */}
      <div className="cab-card mb-6">
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="min-w-0 flex-1">
            <nav className="text-[13px] text-[var(--dash-text-muted)] mb-1" aria-label="Навігація">
              <Link href="/dashboard/orders" className="inline-block py-1 hover:text-[var(--dash-accent)]">Мої завдання</Link>
              <span className="mx-1.5">/</span>
              <span>№{task.id}</span>
            </nav>
            <h1 className="font-[family-name:var(--font-heading)] text-xl sm:text-2xl font-bold text-[var(--dash-text)] line-clamp-2 sm:line-clamp-1">{task.subject}</h1>
            <p className="text-[13px] text-[var(--dash-text-muted)] mt-1">
              {[task.deadline && `Здати до ${deadlineText(task.deadline)}`, task.work_type, task.subject_name].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:contents">
          <TaskStatusBadge status={inModeration || rawStatus === 'rejected' ? rawStatus! : task.status} />
          <button type="button" onClick={() => setDetailsOpen(v => !v)} aria-expanded={detailsOpen}
            className="cab-btn cab-btn-outline ml-auto sm:ml-0">
            Деталі завдання
            <svg className={`w-4 h-4 transition-transform ${detailsOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          </div>
        </div>

        {detailsOpen && (
          <div className="px-5 sm:px-6 pb-6">
            <div className="rounded-[var(--cab-card-radius)] border border-[var(--dash-border)] p-5 sm:p-6 grid gap-6 lg:grid-cols-[320px_1fr]">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm content-start">
                <dt className="text-[var(--dash-text-muted)]">Тип роботи</dt><dd className="text-[var(--dash-text)]">{task.work_type || '—'}</dd>
                <dt className="text-[var(--dash-text-muted)]">Предмет</dt><dd className="text-[var(--dash-text)]">{task.subject_name || '—'}</dd>
                <dt className="text-[var(--dash-text-muted)]">Здати до</dt><dd className="text-[var(--dash-text)]">{task.deadline ? deadlineText(task.deadline) : '—'}</dd>
                <dt className="text-[var(--dash-text-muted)]">Бюджет</dt><dd className="text-[var(--dash-text)]">{task.price ? uah(Number(task.price)) : 'Договірний'}</dd>
                <dt className="text-[var(--dash-text-muted)]">Гарантія</dt><dd className="text-[var(--dash-text)]">10 днів після терміну здачі</dd>
                <dt className="text-[var(--dash-text-muted)]">Створено</dt><dd className="text-[var(--dash-text)]">{new Date(task.date_add).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}</dd>
                <dt className="text-[var(--dash-text-muted)]">ID</dt><dd className="text-[var(--dash-text)]">{task.id}</dd>
              </dl>
              <div className="space-y-4 min-w-0">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--dash-text)] mb-1.5">Опис завдання</h2>
                  <p className="text-[15px] leading-[22px] text-[var(--dash-text)] whitespace-pre-wrap">{task.more || 'Опису немає'}</p>
                </div>
                {task.files?.length > 0 && (
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--dash-text)] mb-2">Файли · {task.files.length}</h2>
                    <div className="flex flex-wrap gap-2">
                      {task.files.map(f => (
                        <a key={f.id} href={f.file_url ?? undefined} target="_blank" rel="noopener noreferrer" className="cab-chip !h-9 max-w-full gap-1.5 hover:border-[var(--dash-accent)] hover:text-[var(--dash-accent)]"><ClipIcon /><span className="truncate">{fileName(f)}</span></a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              {isCustomer && (
                <div className="lg:col-span-2 pt-4 border-t border-[var(--dash-border)] flex flex-wrap items-center justify-between gap-3">
                  <Link href={`/dashboard/orders/new?dup=${task.id}`} className="text-sm font-semibold text-[var(--dash-accent)] hover:underline py-1">Дублювати завдання</Link>
                  {!task.executor_id && ['published', 'moderation', 'draft', 'expired'].includes(rawStatus ?? '') && (
                    <span className="flex flex-wrap items-center gap-3">
                      <span className="text-[13px] text-[var(--dash-text-muted)]">Експерта ще не обрано, тож завдання можна прибрати з біржі.</span>
                      <button type="button" onClick={() => setDeleting(true)} className="text-sm font-semibold text-red-600 hover:underline py-1">Видалити завдання</button>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div>
        {error && <div className="rounded-2xl p-4 border border-red-200 bg-red-50 text-red-700 text-sm mb-5">{error}</div>}

        {isCustomer && payCheck && <PaymentReturnNote state={payCheck} />}

        {inModeration && (
          <div className="cab-card p-6 sm:p-8 mb-6 flex gap-5 items-start">
            <span className="w-12 h-12 shrink-0 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center" aria-hidden="true">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" strokeLinecap="round" /></svg>
            </span>
            <div>
              <h2 className="font-semibold text-lg text-[var(--dash-text)]">{justCreated ? 'Завдання створено і передано модератору' : 'Завдання на перевірці модератора'}</h2>
              <p className="mt-1 text-[15px] leading-[22px] text-[var(--dash-text-muted)] max-w-2xl">
                Зазвичай це кілька хвилин. Після публікації експерти почнуть надсилати відгуки — вони з’являться на цій сторінці, і ми вас повідомимо.
              </p>
            </div>
          </div>
        )}

        {rawStatus === 'rejected' && (
          <div className="cab-card p-6 sm:p-8 mb-6">
            <h2 className="font-semibold text-lg text-[var(--dash-text)]">Модератор не пропустив завдання</h2>
            <p className="mt-1 text-[15px] leading-[22px] text-[var(--dash-text-muted)] max-w-2xl">
              Найчастіше причина — контакти в описі або завдання, яке не можна виконати на платформі. Створіть завдання заново або напишіть у підтримку.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/dashboard/orders/new" className="cab-btn cab-btn-primary">Створити нове завдання</Link>
              <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="cab-btn cab-btn-soft">Написати в підтримку</a>
            </div>
          </div>
        )}

        {rawStatus === 'expired' && isCustomer && !task.executor_id && (
          <div className="cab-card p-6 sm:p-8 mb-6">
            <h2 className="font-semibold text-lg text-[var(--dash-text)]">Термін минув, а експерта не обрано</h2>
            <p className="mt-1 text-[15px] leading-[22px] text-[var(--dash-text-muted)] max-w-2xl">
              Опублікуйте завдання знову з новим терміном — експерти з цього предмета отримають сповіщення. Або закрийте його, якщо воно вже неактуальне.
            </p>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Новий термін">
              {[3, 7, 14, 30].map(d => (
                <button key={d} type="button" disabled={actionLoading} onClick={() => republish(d)} className="cab-btn cab-btn-outline">
                  +{d} {plural(d, 'день', 'дні', 'днів')}
                </button>
              ))}
              <button type="button" disabled={actionLoading} onClick={cancelExpired} className="cab-btn text-red-600 hover:bg-red-50">Закрити завдання</button>
            </div>
          </div>
        )}

        {isSelecting && (
          <section aria-labelledby="choose-heading">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-3 mb-5">
              <h2 id="choose-heading" className="font-[family-name:var(--font-heading)] text-[28px] sm:text-[32px] leading-10 font-bold text-[var(--dash-text)]">Оберіть експерта</h2>
              <span className="text-[15px] text-[var(--dash-text-muted)] pb-1">
                {offers.length} {plural(offers.length, 'відгук', 'відгуки', 'відгуків')}
              </span>
              <button type="button" onClick={() => setTipsOpen(v => !v)} aria-expanded={tipsOpen}
                className="text-[15px] font-medium text-[var(--dash-accent)] hover:underline pb-1">
                Як обрати експерта?
              </button>
              <div className="w-full sm:w-auto sm:ml-auto flex flex-wrap items-center gap-3 pb-0.5">
                {totalUnread > 0 && (
                  <button type="button" onClick={() => setDrawer({ kind: 'chat', offerId: sorted.find(o => o.chat?.unread)?.id ?? sorted[0].id })}
                    className="cab-btn cab-btn-soft !h-10">
                    Нові повідомлення <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--cab-unread)] text-white text-[11px] font-bold inline-flex items-center justify-center">{totalUnread}</span>
                  </button>
                )}
                {offers.length > 1 && (
                  <label className="flex items-center gap-2 text-sm text-[var(--dash-text-muted)]">
                    <span className="sr-only sm:not-sr-only">Сортування</span>
                    <select value={sort} onChange={e => setSort(e.target.value as OfferSort)}
                      className="h-10 rounded-xl border border-[var(--dash-border)] bg-white px-3 text-sm font-medium text-[var(--dash-text)] focus:outline-none focus:border-[var(--dash-accent)]">
                      {(Object.keys(SORT_LABELS) as OfferSort[]).map(k => <option key={k} value={k}>{SORT_LABELS[k]}</option>)}
                    </select>
                  </label>
                )}
              </div>
            </div>

            {tipsOpen && (
              <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="tips-h"
                onClick={e => { if (e.target === e.currentTarget) setTipsOpen(false); }}>
                <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 sm:p-8">
                  <h2 id="tips-h" className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)]">Як обрати експерта</h2>
                  <ol className="mt-5 space-y-4 text-[15px] leading-[22px] text-[var(--dash-text)]">
                    {[
                      ['Подивіться на рейтинг', 'Рейтинг, кількість робіт і частка зданих вчасно показують, наскільки експерт надійний. Значок «Рекомендуємо» — наш вибір за ціною й досвідом.'],
                      ['Почитайте відгуки', 'Натисніть на ім’я експерта: у профілі — оцінки за критеріями й відгуки студентів, які вже отримали роботу.'],
                      ['Поспілкуйтеся до оплати', 'Напишіть 2–3 кандидатам: уточніть деталі, терміни й ціну. Хто відповідає швидко й по суті, той і працюватиме так само.'],
                      ['Будьте на зв’язку', 'Найкращі експерти швидко беруть інші замовлення. Відповідайте на відгуки й обирайте, поки пропозиція актуальна.'],
                      ['Ніколи не платіть поза платформою', 'Якщо експерт просить оплату на картку чи в інший месенджер — це шахрайство. Лише тут гроші під захистом, а правки й повернення гарантовані.'],
                      ['Немає підходящих відгуків? Зачекайте', 'Нові відгуки приходять протягом дня. Ми повідомимо про кожен.'],
                    ].map(([t, d], i) => (
                      <li key={t} className="flex gap-3"><span className="w-7 h-7 shrink-0 rounded-full bg-[var(--dash-accent)] text-white text-sm font-bold flex items-center justify-center">{i + 1}</span><span><strong className="block">{t}</strong><span className="text-[var(--dash-text-muted)]">{d}</span></span></li>
                    ))}
                  </ol>
                  <div className="mt-6 rounded-2xl bg-[var(--dash-accent-bg)] p-4 text-[15px] leading-[22px] text-[var(--dash-text)]">
                    <strong className="block">10 днів на перевірку</strong>
                    Після терміну здачі у вас 10 днів, щоб показати роботу викладачу й попросити безкоштовні правки. Експерт отримає гроші лише після того, як ви приймете роботу.
                  </div>
                  <button type="button" onClick={() => setTipsOpen(false)} className="cab-btn cab-btn-primary w-full mt-6">Усе зрозуміло</button>
                </div>
              </div>
            )}

            {offers.length === 0 ? (
              <div className="cab-card p-10 text-center">
                <div className="w-16 h-16 rounded-full bg-[var(--dash-accent-bg)] flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-[var(--dash-accent)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path d="M12 6v6h4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <h3 className="font-semibold text-lg text-[var(--dash-text)] mb-1">Чекаємо на відгуки експертів</h3>
                <p className="text-sm text-[var(--dash-text-muted)] max-w-sm mx-auto">Перші відгуки зазвичай приходять за кілька хвилин. Сторінка оновиться сама.</p>
                {isCustomer && (
                  <Link href="/dashboard/experts?tab=favorite" className="cab-btn cab-btn-soft mt-5">Запросити обраних експертів</Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 pt-3">
                {sorted.map(o => (
                  <OfferCard
                    key={o.id}
                    offer={o}
                    canChoose={isCustomer}
                    onChoose={() => setConfirm(o)}
                    onChat={() => setDrawer({ kind: 'chat', offerId: o.id })}
                    onProfile={() => setDrawer({ kind: 'profile', offerId: o.id })}
                    onDecline={isCustomer ? () => setDeclineFor(o) : undefined}
                    onHidden={() => setOffers(prev => prev.filter(x => x.executor_id !== o.executor_id))}
                  />
                ))}
                {/* Like A24's last cell: without Telegram, new offers are easy to miss. */}
                {isCustomer && !user?.chat_id && (
                  <Link href="/dashboard/settings" className="cab-card cab-card-hover p-6 flex flex-col justify-center gap-2 no-underline border-2 border-dashed !border-[var(--dash-border)]">
                    <span className="font-semibold text-[var(--dash-text)]">Не пропустіть жодного нового відгуку</span>
                    <span className="text-[14px] leading-5 text-[var(--dash-text-muted)]">Увімкніть сповіщення в браузері або підключіть Telegram-бот — ми повідомимо про кожен відгук і повідомлення.</span>
                    <span className="text-[14px] font-semibold text-[var(--dash-accent)]">Налаштувати сповіщення →</span>
                  </Link>
                )}
              </div>
            )}
          </section>
        )}

        {isCustomer && inWorkspace && user && (
          <OrderWorkspace task={task as unknown as WorkTask} myId={user.id} onChanged={onWorkspaceChange} />
        )}

        {!isCustomer && showChat && (
          <div className="cab-card overflow-hidden">
            <Chat taskId={Number(id)} className="h-[calc(100vh-260px)] min-h-[480px]" />
          </div>
        )}
      </div>

      <SideDrawer open={drawer?.kind === 'profile' && !!drawerOffer} onClose={closeDrawer}
        label={drawerOffer ? `Профіль ${shortName(drawerOffer.client_name)}` : 'Профіль експерта'}>
        {drawerOffer && (
          <ExpertProfile {...profileForOffer(drawerOffer)} canChoose={isCustomer} customerTools={isCustomer}
            onHidden={() => { const ex = drawerOffer.executor_id; closeDrawer(); setOffers(prev => prev.filter(x => x.executor_id !== ex)); }}
            onChoose={() => setConfirm(drawerOffer)}
            onChat={() => setDrawer({ kind: 'chat', offerId: drawerOffer.id })} />
        )}
      </SideDrawer>

      <SideDrawer open={drawer?.kind === 'chat' && !!drawerOffer} onClose={closeDrawer} label="Чати з кандидатами" width={1100}>
        {drawerOffer && (
          <CandidatesChat offers={sorted} activeId={drawerOffer.id} canChoose={isCustomer}
            onSelect={o => setDrawer({ kind: 'chat', offerId: o.id })}
            onChoose={o => setConfirm(o)}
            onProfile={o => setDrawer({ kind: 'profile', offerId: o.id })}
            onRead={markRead} />
        )}
      </SideDrawer>

      {(declineFor || deleting) && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
          <div className="cab-backdrop absolute inset-0 bg-slate-900/50" onClick={() => { if (!actionLoading) { setDeclineFor(null); setDeleting(false); } }} aria-hidden="true" />
          <div role="dialog" aria-modal="true" aria-labelledby="small-confirm" className="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 sm:p-7">
            <h2 id="small-confirm" className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)]">
              {declineFor ? 'Відхилити відгук?' : 'Видалити завдання?'}
            </h2>
            <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">
              {declineFor
                ? `${shortName(declineFor.client_name)} отримає повідомлення, а відгук зникне зі списку.`
                : 'Завдання зникне з біржі, а експерти більше не зможуть на нього відгукнутися.'}
            </p>
            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
              <button type="button" disabled={actionLoading} onClick={() => { setDeclineFor(null); setDeleting(false); }} className="cab-btn cab-btn-soft w-full sm:w-auto sm:flex-1">Залишити</button>
              <button type="button" disabled={actionLoading} onClick={() => (declineFor ? declineOffer(declineFor) : deleteTask())}
                className="cab-btn w-full sm:w-auto sm:flex-1 bg-red-600 text-white hover:bg-red-700">
                {declineFor ? 'Відхилити відгук' : 'Видалити завдання'}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="cab-backdrop absolute inset-0 bg-slate-900/50" onClick={() => !actionLoading && setConfirm(null)} aria-hidden="true" />
          <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md p-7">
            <h2 id="confirm-title" className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)]">
              Обрати експерта?
            </h2>
            <p className="mt-1 text-[15px] font-semibold text-[var(--dash-text)]">{shortName(confirm.client_name)}{confirm.expert?.rating != null ? ` · ★ ${confirm.expert.rating.toFixed(1)}` : ''}</p>
            <dl className="mt-4 rounded-2xl bg-slate-50 p-4 grid grid-cols-[1fr_auto] gap-y-1.5 text-[15px]">
              <dt className="text-[var(--dash-text-muted)]">Ціна експерта</dt>
              <dd className="text-right text-[var(--dash-text)]">{listedPrice(confirm) ? uah(listedPrice(confirm)!) : '—'}</dd>
              <dt className="text-[var(--dash-text-muted)]">Комісія сервісу{confirm.price_note === 'discount' ? ' зі знижкою' : ''}</dt>
              <dd className="text-right text-[var(--dash-text)]">{confirm.customer_price && listedPrice(confirm) ? uah(Math.max(0, confirm.customer_price - listedPrice(confirm)!)) : '—'}</dd>
              {confirm.price_note === 'bonus' && confirm.customer_price_full ? (
                <dd className="col-span-2 mt-1 rounded-xl bg-emerald-50 px-3 py-2 text-[13px] text-emerald-800">
                  Перше завдання — без комісії сервісу. Звичайна ціна: <s>{uah(confirm.customer_price_full)}</s>
                </dd>
              ) : null}
              <dt className="pt-2 mt-1 border-t border-[var(--dash-border)] font-semibold text-[var(--dash-text)]">До сплати</dt>
              <dd className="pt-2 mt-1 border-t border-[var(--dash-border)] text-right font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)]">{confirm.customer_price ? uah(confirm.customer_price) : '—'}</dd>
            </dl>
            <ul className="mt-5 space-y-2.5 text-[14px] leading-[20px] text-[var(--dash-text)]">
              <li className="flex gap-2.5"><Icon d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />Гроші заморожені на платформі, експерт отримає їх лише після того, як ви приймете роботу.</li>
              <li className="flex gap-2.5"><Icon d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />10 днів після терміну здачі — на перевірку та безкоштовні правки.</li>
              <li className="flex gap-2.5"><Icon d="M9 14L4 9l5-5M4 9h11a5 5 0 010 10h-3" />Якщо робота не відповідає вимогам, повернемо кошти.</li>
            </ul>
            {!paysFromBalance && (
              <p className="mt-4 text-[13px] text-[var(--dash-text-muted)]">На балансі недостатньо коштів: відкриється оплата карткою через LiqPay.</p>
            )}
            <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3">
              <button type="button" onClick={() => setConfirm(null)} disabled={actionLoading} className="cab-btn cab-btn-soft w-full sm:w-auto sm:flex-1">Ще подумаю</button>
              <button type="button" onClick={() => payForOffer(confirm)} disabled={actionLoading} className="cab-btn cab-btn-primary w-full sm:w-auto sm:flex-1">
                {actionLoading ? 'Зачекайте…' : paysFromBalance ? `Оплатити з балансу ${uah(confirm.customer_price!)}` : 'Перейти до оплати'}
              </button>
            </div>
            {paymentUrl && (
              <p className="mt-4 text-[13px] text-center text-[var(--dash-text-muted)]">
                Сторінка оплати не відкрилась? <a href={paymentUrl} className="font-semibold text-[var(--dash-accent)] underline">Перейти до LiqPay</a>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function PaymentReturnNote({ state }: { state: Exclude<PayCheck, null> }) {
  if (state === 'checking') {
    return (
      <div role="status" className="cab-card p-5 mb-6 flex gap-4 items-center">
        <span className="w-6 h-6 shrink-0 border-[3px] border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        <div>
          <p className="font-semibold text-[var(--dash-text)]">Перевіряємо оплату</p>
          <p className="text-[14px] leading-[20px] text-[var(--dash-text-muted)]">Зазвичай це кілька секунд. Сторінка оновиться сама.</p>
        </div>
      </div>
    );
  }
  if (state === 'done') {
    return (
      <div role="status" className="rounded-2xl p-5 mb-6 border border-emerald-200 bg-emerald-50 text-emerald-800">
        <p className="font-semibold">Оплату отримано</p>
        <p className="text-[14px] leading-[20px] mt-0.5">Гроші заморожені на платформі, експерт отримає їх лише після того, як ви приймете роботу.</p>
      </div>
    );
  }
  return (
    <div role="status" className="rounded-2xl p-5 mb-6 border border-amber-200 bg-amber-50 text-amber-900">
      <p className="font-semibold">Оплата ще не надійшла</p>
      <p className="text-[14px] leading-[20px] mt-0.5">
        Якщо ви оплатили, вона з’явиться тут за кілька хвилин, оновіть сторінку. Якщо оплату скасовано, просто спробуйте ще раз.
        {' '}Списали гроші, а замовлення не змінилося? <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Напишіть у підтримку</a>.
      </p>
    </div>
  );
}
