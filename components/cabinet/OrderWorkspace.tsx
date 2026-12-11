'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { track } from '@/lib/analytics';
import { CRITERIA_LABELS, shortName, uah, type Criterion, type ExpertProfileData } from '@/lib/cabinet';
import { ExpertAvatar, StarIcon, VerifiedBadge } from './ExpertBits';
import OrderChat from './OrderChat';

export interface WorkTask {
  id: number;
  subject: string;
  status: string;
  raw_status?: string;
  deadline: string | null;
  price_two?: string | number | null;
  executor_id: number | null;
  executor_name: string | null;
  client_id: number | null;
  requests?: {
    refund?: { percent_customer: number; percent_executor: number; initiator: string | null; mine: boolean };
    rework?: { initiator: string; mine: boolean; customer_price: number; executor_price: number; awaiting_payment?: boolean; pay_amount?: number };
  };
  review?: { grades: Partial<Record<string, number>>; text: string | null } | null;
}

const GUARANTEE_DAYS = 10;
// Backend criterion keys (Assessment.type_grade) in the order the bot asks them.
const CRITERIA: [string, Criterion][] = [['one', 'quality'], ['two', 'speed'], ['three', 'design'], ['four', 'politeness'], ['five', 'on_time']];

const STEPS = [
  { key: 'confirming', label: 'Експерт підтверджує старт', done: 'Експерт підтвердив старт' },
  { key: 'in_work', label: 'Експерт виконує роботу', done: 'Роботу виконано' },
  { key: 'guarantee', label: 'Перевірка роботи', done: 'Роботу перевірено' },
  { key: 'completed', label: 'Завершено', done: 'Завершено' },
];

function fmt(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}, ${d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`;
}

export function Modal({ title, onClose, children, busy }: { title: string; onClose: () => void; children: ReactNode; busy?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
      <div className="cab-backdrop absolute inset-0 bg-slate-900/50" onClick={() => !busy && onClose()} aria-hidden="true" />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto">
        <h2 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)] pr-8">{title}</h2>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Закрити" className="absolute top-5 right-5 w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center text-[var(--dash-text-muted)]">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /></svg>
        </button>
        {children}
      </div>
    </div>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3 [&>*]:w-full sm:[&>*]:w-auto sm:[&>*]:flex-1">{children}</div>;
}

interface Props {
  task: WorkTask;
  myId: number;
  onChanged: (t: WorkTask) => void;
}

type Dialog = 'accept' | 'refund' | 'rework' | 'admin' | null;

export default function OrderWorkspace({ task, myId, onChanged }: Props) {
  const state = task.raw_status ?? task.status;
  const paid = Number(task.price_two) || 0;
  const [expert, setExpert] = useState<ExpertProfileData | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (task.executor_id) fetchAuth<ExpertProfileData>(`/executors/${task.executor_id}/`).then(setExpert).catch(() => {});
  }, [task.executor_id]);

  // Status and requests change on the executor's side (in the bot).
  useEffect(() => {
    if (['completed', 'refunded'].includes(state) && task.review?.text) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchAuth<WorkTask>(`/tasks/${task.id}/`).then(onChanged).catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [task.id, state, task.review?.text, onChanged]);

  const act = useCallback(async (path: string, body?: object): Promise<(WorkTask & { payment_url?: string; rework_customer_price?: number }) | null> => {
    setBusy(true);
    setError('');
    try {
      const res = await fetchAuth<WorkTask & { payment_url?: string; rework_customer_price?: number }>(`/tasks/${task.id}/${path}/`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
      });
      return res;
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Помилка');
      return null;
    } finally {
      setBusy(false);
    }
  }, [task.id]);

  const quote = useCallback(async (price: string) => {
    try {
      const res = await fetchAuth<{ rework_customer_price?: number }>(`/tasks/${task.id}/rework/`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ price, quote: true }),
      });
      return res.rework_customer_price ?? null;
    } catch {
      return null;
    }
  }, [task.id]);

  async function run(path: string, body: object | undefined, done: string) {
    const res = await act(path, body);
    if (!res) return false;
    onChanged(res);
    setDialog(null);
    setNotice(done);
    setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    if (res.payment_url) window.location.href = res.payment_url;
    return true;
  }

  const stepIndex = Math.max(0, STEPS.findIndex(s => s.key === (state === 'refunded' ? 'completed' : state)));
  const guaranteeEnd = task.deadline ? new Date(new Date(task.deadline).getTime() + GUARANTEE_DAYS * 86400000).toISOString() : null;
  const stats = expert?.stats;
  const name = task.executor_name || 'Експерт';
  const req = task.requests ?? {};
  const canAct = state === 'in_work' || state === 'guarantee';
  const closed = ['completed', 'refunded', 'expired', 'cancelled'].includes(state);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] items-start">
      {/* Urgent first: on a phone this sits above the chat, the rest below it. */}
      <div ref={topRef} className="space-y-4 lg:col-start-2 lg:row-start-1 empty:hidden">
        {(notice || error) && (
          <p role={error ? 'alert' : 'status'} className={`rounded-2xl px-4 py-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{error || notice}</p>
        )}

        {state === 'guarantee' && (
          <section className="cab-card p-5 sm:p-6 border-2 !border-[var(--dash-accent)]">
            <p className="font-semibold text-[var(--dash-text)]">Роботу здано — перевірте її</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              Файли — у чаті. Правки в межах завдання експерт робить безкоштовно: напишіть їх у чат.
              {guaranteeEnd && <> На перевірку є час до {fmt(guaranteeEnd)}.</>}
            </p>
            <button type="button" onClick={() => setDialog('accept')} className="cab-btn cab-btn-primary w-full mt-4">Прийняти роботу</button>
          </section>
        )}

        {/* Proposals from the expert that need an answer, and the customer's own pending ones. */}
        {req.refund && (
          <div className="cab-card p-5 border-2 !border-amber-300">
            <p className="font-semibold text-[var(--dash-text)]">Перерахунок {req.refund.percent_customer}/{req.refund.percent_executor}</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              {req.refund.mine
                ? `Ви запропонували повернути собі ${req.refund.percent_customer}% (${uah(Math.floor(paid * req.refund.percent_customer / 100))}). Чекаємо відповіді експерта.`
                : req.refund.initiator === 'executor'
                  ? `Експерт пропонує повернути вам ${req.refund.percent_customer}% (${uah(Math.floor(paid * req.refund.percent_customer / 100))}), решта — експерту.`
                  : 'Запит на перерахунок очікує відповіді.'}
            </p>
            {!req.refund.mine && req.refund.initiator === 'executor' && (
              <div className="mt-4 flex gap-3">
                <button type="button" disabled={busy} onClick={() => run('refund_response', { accept: true }, 'Перерахунок погоджено, кошти зараховано на баланс.')} className="cab-btn cab-btn-primary flex-1">Погодитися</button>
                <button type="button" disabled={busy} onClick={() => run('refund_response', { accept: false }, 'Ви відхилили перерахунок.')} className="cab-btn cab-btn-soft flex-1">Відхилити</button>
              </div>
            )}
          </div>
        )}
        {req.rework && (
          <div className="cab-card p-5 border-2 !border-amber-300">
            <p className="font-semibold text-[var(--dash-text)]">Доопрацювання за {uah(req.rework.customer_price)}</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              {req.rework.awaiting_payment
                ? 'Доопрацювання погоджено. Решту, якої не вистачає на балансі, сплатіть карткою: після оплати експерт продовжить роботу.'
                : req.rework.mine ? 'Ви запропонували доопрацювання. Чекаємо відповіді експерта; після згоди потрібно буде оплатити.' : 'Експерт пропонує доопрацювання. Сума вказана з комісією сервісу.'}
            </p>
            {req.rework.awaiting_payment ? (
              <button type="button" disabled={busy} onClick={() => { track('begin_checkout', { value: req.rework?.pay_amount, currency: 'UAH', item_category: 'rework' }); run('rework_pay', undefined, 'Переходимо до оплати…'); }} className="cab-btn cab-btn-primary w-full mt-4">
                Оплатити карткою{req.rework.pay_amount ? ` ${uah(req.rework.pay_amount)}` : ''}
              </button>
            ) : !req.rework.mine && (
              <div className="mt-4 flex gap-3">
                <button type="button" disabled={busy} onClick={() => run('rework_response', { accept: true }, 'Доопрацювання прийнято.')} className="cab-btn cab-btn-primary flex-1">Прийняти</button>
                <button type="button" disabled={busy} onClick={() => run('rework_response', { accept: false }, 'Ви відхилили доопрацювання.')} className="cab-btn cab-btn-soft flex-1">Відхилити</button>
              </div>
            )}
          </div>
        )}

      </div>

      <section className="cab-card overflow-hidden h-[70vh] lg:h-[calc(100vh-220px)] min-h-[480px] flex flex-col lg:col-start-1 lg:row-start-1 lg:row-span-2">
        <header className="px-5 py-4 border-b border-[var(--dash-border)] flex items-center gap-3">
          <ExpertAvatar name={name} size={40} stats={stats} withPill={false} />
          <div className="min-w-0">
            <p className="font-semibold text-[var(--dash-text)] truncate">{shortName(name)} · ваш експерт</p>
            <p className="text-[12px] text-[var(--dash-text-muted)]">Повідомлення дублюються експерту в Telegram</p>
          </div>
        </header>
        <div className="flex-1 min-h-0">
          {state === 'confirming' ? (
            <p className="h-full flex items-center justify-center text-center px-8 text-[15px] text-[var(--dash-text-muted)]">
              Чат відкриється, щойно експерт підтвердить старт. Зазвичай це займає до кількох годин.
            </p>
          ) : (
            <OrderChat taskId={task.id} myId={myId} peerId={task.executor_id}
              readOnly={closed ? 'Завдання завершено. Історію листування збережено.' : null} />
          )}
        </div>
      </section>

      <aside className="space-y-4 lg:col-start-2 lg:row-start-2">
        <section className="cab-card p-5 sm:p-6">
          <h2 className="font-semibold text-lg text-[var(--dash-text)]">Хід виконання</h2>
          <ol className="mt-4 space-y-0">
            {STEPS.map((s, i) => {
              const done = i < stepIndex || (closed && i === stepIndex);
              const current = i === stepIndex && !closed;
              return (
                <li key={s.key} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${done ? 'bg-[var(--dash-accent)] text-white' : current ? 'border-2 border-[var(--dash-accent)] text-[var(--dash-accent)] bg-white' : 'border-2 border-slate-200 text-slate-400 bg-white'}`}>
                      {done ? '✓' : i + 1}
                    </span>
                    {i < STEPS.length - 1 && <span className={`w-0.5 flex-1 min-h-[18px] ${i < stepIndex ? 'bg-[var(--dash-accent)]' : 'bg-slate-200'}`} />}
                  </div>
                  <div className="pb-4">
                    <p className={`text-[15px] ${current ? 'font-semibold text-[var(--dash-text)]' : done ? 'text-[var(--dash-text)]' : 'text-[var(--dash-text-muted)]'}`}>
                      {state === 'refunded' && s.key === 'completed' ? 'Перерахунок виконано' : done ? s.done : s.label}
                    </p>
                    {current && s.key === 'in_work' && task.deadline && <p className="text-[13px] text-[var(--dash-text-muted)]">Здати до {fmt(task.deadline)}</p>}
                    {current && s.key === 'guarantee' && guaranteeEnd && <p className="text-[13px] text-[var(--dash-text-muted)]">Перевірте роботу до {fmt(guaranteeEnd)}; потім завдання закриється автоматично</p>}
                    {current && s.key === 'confirming' && <p className="text-[13px] text-[var(--dash-text-muted)]">Експерт отримав сповіщення і підтверджує старт</p>}
                  </div>
                </li>
              );
            })}
          </ol>
          {paid > 0 && (
            <p className="mt-1 pt-4 border-t border-[var(--dash-border)] flex justify-between gap-3 text-[14px]">
              <span className="text-[var(--dash-text-muted)]">{closed ? 'Сплачено за завдання' : 'Сплачено, заморожено до приймання'}</span>
              <strong className="text-[var(--dash-text)] whitespace-nowrap">{uah(paid)}</strong>
            </p>
          )}
        </section>

        <section className="cab-card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <ExpertAvatar name={name} size={52} stats={stats} withPill={false} />
            <div className="min-w-0">
              <p className="font-semibold text-[var(--dash-text)] flex items-center gap-1.5 truncate">{shortName(name)} {stats?.verified && <VerifiedBadge />}</p>
              <p className="text-[13px] text-[var(--dash-text-muted)] flex items-center gap-1">
                {stats?.rating != null && <><StarIcon /> {stats.rating.toFixed(1)} · </>}
                {stats ? `${stats.completed_jobs} робіт` : 'Ваш експерт'}
              </p>
            </div>
          </div>
        </section>

        {canAct && (
          <section className="cab-card p-2">
            {[
              { key: 'rework' as const, label: 'Доопрацювання за доплату', hint: 'Нові вимоги поза завданням', disabled: !!req.rework },
              { key: 'refund' as const, label: 'Перерахунок', hint: 'Повернути частину оплати', disabled: !!req.refund },
              { key: 'admin' as const, label: 'Покликати адміністратора', hint: 'Якщо не вдається домовитися', disabled: false },
            ].map(a => (
              <button key={a.key} type="button" disabled={a.disabled} onClick={() => setDialog(a.key)}
                className="w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent">
                <span>
                  <span className="block text-[15px] font-medium text-[var(--dash-text)]">{a.label}</span>
                  <span className="block text-[13px] text-[var(--dash-text-muted)]">{a.disabled ? 'Запит уже очікує відповіді' : a.hint}</span>
                </span>
                <svg className="w-4 h-4 text-[var(--dash-text-muted)] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            ))}
          </section>
        )}

        {['completed', 'refunded'].includes(state) && task.review && (
          <ReviewForm task={task} busy={busy} onSubmit={(grades, text) => run('rate', { grades, text }, 'Дякуємо за відгук!')} />
        )}
        {closed && (
          <Link href={`/dashboard/orders/new?desc=${encodeURIComponent(task.subject)}`} className="cab-btn cab-btn-soft w-full">Створити схоже завдання</Link>
        )}
      </aside>

      {dialog === 'accept' && (
        <Modal title="Прийняти роботу?" onClose={() => setDialog(null)} busy={busy}>
          <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">
            Експерт отримає оплату, а завдання завершиться. Після цього повернути кошти вже не вийде, тож перевірте роботу повністю.
          </p>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <Actions>
            <button type="button" onClick={() => setDialog(null)} disabled={busy} className="cab-btn cab-btn-soft">Ще перевірю</button>
            <button type="button" onClick={() => run('accept_task', undefined, 'Роботу прийнято. Оцініть експерта, будь ласка.')} disabled={busy} className="cab-btn cab-btn-primary">{busy ? 'Зачекайте…' : 'Так, прийняти'}</button>
          </Actions>
        </Modal>
      )}
      {dialog === 'refund' && <RefundDialog paid={paid} busy={busy} error={error} onClose={() => setDialog(null)}
        onSubmit={p => run('refund', { percent: p }, 'Запит на перерахунок надіслано експерту.')} />}
      {dialog === 'rework' && <ReworkDialog busy={busy} error={error} onClose={() => setDialog(null)} quote={quote} deadline={task.deadline}
        onSubmit={body => run('rework', body, 'Запит на доопрацювання надіслано експерту.')} />}
      {dialog === 'admin' && (
        <Modal title="Покликати адміністратора?" onClose={() => setDialog(null)} busy={busy}>
          <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">Адміністратор підключиться до цього чату й допоможе розв’язати питання з експертом.</p>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <Actions>
            <button type="button" onClick={() => setDialog(null)} disabled={busy} className="cab-btn cab-btn-soft">Скасувати</button>
            <button type="button" onClick={() => run('call_admin', undefined, 'Адміністратора покликано. Він напише в цей чат.')} disabled={busy} className="cab-btn cab-btn-primary">Покликати</button>
          </Actions>
        </Modal>
      )}
    </div>
  );
}

function RefundDialog({ paid, busy, error, onClose, onSubmit }: { paid: number; busy: boolean; error: string; onClose: () => void; onSubmit: (percent: number) => void }) {
  const [percent, setPercent] = useState(50);
  return (
    <Modal title="Перерахунок" onClose={onClose} busy={busy}>
      <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">Запропонуйте, яку частину оплати повернути вам. Експерт погодиться або відмовиться; якщо не домовитеся — покличте адміністратора.</p>
      <label htmlFor="refund-percent" className="mt-5 block text-[15px] font-semibold text-[var(--dash-text)]">Повернути мені: {percent}%</label>
      <input id="refund-percent" type="range" min={0} max={100} step={5} value={percent} onChange={e => setPercent(Number(e.target.value))} className="mt-3 w-full accent-[var(--dash-accent)]" />
      <dl className="mt-4 rounded-2xl bg-slate-50 p-4 grid grid-cols-[1fr_auto] gap-y-1.5 text-[15px]">
        <dt className="text-[var(--dash-text-muted)]">Вам на баланс</dt><dd className="text-right font-semibold text-[var(--dash-text)]">{uah(Math.floor(paid * percent / 100))}</dd>
        <dt className="text-[var(--dash-text-muted)]">Експерту</dt><dd className="text-right text-[var(--dash-text)]">{100 - percent}%</dd>
      </dl>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Actions>
        <button type="button" onClick={onClose} disabled={busy} className="cab-btn cab-btn-soft">Скасувати</button>
        <button type="button" onClick={() => onSubmit(percent)} disabled={busy} className="cab-btn cab-btn-primary">Запропонувати перерахунок</button>
      </Actions>
    </Modal>
  );
}

function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ReworkDialog({ busy, error, onClose, onSubmit, quote, deadline }: {
  busy: boolean; error: string; onClose: () => void;
  onSubmit: (body: { price: string; extend_days?: number; date?: string }) => void;
  quote: (price: string) => Promise<number | null>;
  deadline: string | null;
}) {
  const [price, setPrice] = useState('');
  const [days, setDays] = useState<number | 'date'>(0);
  // As the bot's calendar: from the day after both today and the current deadline.
  const minDate = (() => {
    const base = new Date(Math.max(Date.now(), deadline ? new Date(deadline).getTime() : 0));
    base.setDate(base.getDate() + 1);
    return isoDay(base);
  })();
  const [date, setDate] = useState(minDate);
  const [total, setTotal] = useState<number | null>(null);

  useEffect(() => {
    setTotal(null);
    if (!(Number(price) > 0)) return;
    const t = setTimeout(() => { quote(price).then(setTotal); }, 400);
    return () => clearTimeout(t);
  }, [price, quote]);

  return (
    <Modal title="Доопрацювання за доплату" onClose={onClose} busy={busy}>
      <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">Для нових вимог, яких не було в завданні. Звичайні правки експерт робить безкоштовно — для них досить написати в чат.</p>
      <label htmlFor="rework-price" className="mt-5 block text-[15px] font-semibold text-[var(--dash-text)]">Скільки отримає експерт</label>
      <div className="relative mt-2">
        <input id="rework-price" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value.replace(/[^\d]/g, ''))} placeholder="Наприклад, 300"
          className="w-full h-12 rounded-xl border border-transparent bg-slate-50 px-4 pr-10 text-[15px] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)]" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" aria-hidden="true">₴</span>
      </div>
      <p className="mt-1.5 text-[13px] text-[var(--dash-text-muted)]" aria-live="polite">{total ? `Для вас з комісією сервісу: ${uah(total)}` : 'Суму з комісією покажемо одразу після введення.'}</p>
      <fieldset className="mt-5">
        <legend className="text-[15px] font-semibold text-[var(--dash-text)]">Термін</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {([[0, 'Без змін'], [1, '+1 день'], [3, '+3 дні'], [7, '+7 днів'], ['date', 'Своя дата']] as [number | 'date', string][]).map(([d, label]) => (
            <button key={String(d)} type="button" aria-pressed={days === d} onClick={() => setDays(d)}
              className={`h-10 px-4 rounded-full text-sm font-semibold border ${days === d ? 'bg-[var(--dash-accent)] text-white border-[var(--dash-accent)]' : 'bg-white text-[var(--dash-text)] border-[var(--dash-border)]'}`}>{label}</button>
          ))}
        </div>
        {days === 'date' && (
          <label className="mt-3 block">
            <span className="sr-only">Новий термін</span>
            <input type="date" min={minDate} value={date} onChange={e => setDate(e.target.value)} className="cab-input w-full sm:w-56" />
          </label>
        )}
      </fieldset>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Actions>
        <button type="button" onClick={onClose} disabled={busy} className="cab-btn cab-btn-soft">Скасувати</button>
        <button type="button" onClick={() => onSubmit({ price, ...(days === 'date' ? { date } : days ? { extend_days: days } : {}) })} disabled={busy || !(Number(price) > 0) || (days === 'date' && !date)} className="cab-btn cab-btn-primary">Запропонувати доопрацювання</button>
      </Actions>
    </Modal>
  );
}

function ReviewForm({ task, busy, onSubmit }: { task: WorkTask; busy: boolean; onSubmit: (grades: Record<string, number>, text: string) => void }) {
  const given = task.review?.grades ?? {};
  const [grades, setGrades] = useState<Record<string, number>>(() => ({ ...given }) as Record<string, number>);
  const [text, setText] = useState('');
  const done = CRITERIA.every(([k]) => given[k]);
  const complete = CRITERIA.every(([k]) => grades[k]);

  if (done) {
    return (
      <section className="cab-card p-5 sm:p-6">
        <p className="font-semibold text-[var(--dash-text)]">Дякуємо за відгук!</p>
        {task.review?.text && <p className="mt-1 text-[14px] text-[var(--dash-text-muted)]">«{task.review.text}»</p>}
      </section>
    );
  }
  return (
    <section className="cab-card p-5 sm:p-6">
      <h2 className="font-semibold text-lg text-[var(--dash-text)]">Оцініть експерта</h2>
      <p className="mt-1 text-[13px] text-[var(--dash-text-muted)]">Оцінки бачать інші замовники, коли обирають експерта.</p>
      <div className="mt-4 space-y-3">
        {CRITERIA.map(([key, crit]) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <span id={`crit-${key}`} className="text-[15px] text-[var(--dash-text)]">{CRITERIA_LABELS[crit]}</span>
            <div role="radiogroup" aria-labelledby={`crit-${key}`} className="flex">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" role="radio" aria-checked={grades[key] === n} aria-label={`${n} з 5`} disabled={!!given[key]}
                  onClick={() => setGrades(g => ({ ...g, [key]: n }))} className="p-1 disabled:cursor-default">
                  <span className={(grades[key] ?? 0) >= n ? '' : 'grayscale opacity-30'}><StarIcon className="w-6 h-6" /></span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <label htmlFor="review-text" className="mt-4 block text-[15px] font-semibold text-[var(--dash-text)]">Відгук <span className="font-normal text-[var(--dash-text-muted)]">· необов’язково</span></label>
      <textarea id="review-text" value={text} onChange={e => setText(e.target.value)} maxLength={500} rows={3}
        placeholder="Що сподобалось, що можна покращити"
        className="mt-2 w-full rounded-xl border border-transparent bg-slate-50 px-4 py-3 text-[15px] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] resize-y" />
      <button type="button" disabled={!complete || busy} onClick={() => onSubmit(grades, text)} className="cab-btn cab-btn-primary w-full mt-4">Надіслати оцінку</button>
    </section>
  );
}
