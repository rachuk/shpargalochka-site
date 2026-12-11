'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAuth } from '@/lib/auth';
import { fmtDateTime, shortName, timeLeft, uah, type ExecTask } from '@/lib/cabinet';
import { ExpertAvatar } from './ExpertBits';
import OrderChat from './OrderChat';
import { Actions, Modal } from './OrderWorkspace';

const GUARANTEE_DAYS = 10;
const CONFIRM_HOURS = 12;

const STEPS = [
  { key: 'confirming', label: 'Підтвердьте старт', done: 'Старт підтверджено' },
  { key: 'in_work', label: 'Виконання роботи', done: 'Роботу здано' },
  { key: 'guarantee', label: 'Замовник перевіряє', done: 'Роботу прийнято' },
  { key: 'completed', label: 'Оплата на баланс', done: 'Оплату зараховано' },
];

type Dialog = 'decline' | 'submit' | 'refund' | 'rework' | 'admin' | null;
type ActResult = ExecTask & { rework_customer_price?: number };

interface Props {
  task: ExecTask;
  myId: number;
  onChanged: (t: ExecTask) => void;
}

/** The chosen executor's side of an order: start, chat, delivery, rework, refund. */
export default function ExecutorWorkspace({ task, myId, onChanged }: Props) {
  const state = task.raw_status ?? task.status;
  const earning = task.executor_earning ?? 0;
  const paid = Number(task.price_two) || 0;
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const topRef = useRef<HTMLDivElement>(null);
  const closeDialog = useCallback(() => { setDialog(null); setError(''); }, []);

  // The customer acts on the other side (bot or site): status and requests change.
  useEffect(() => {
    if (['completed', 'refunded'].includes(state)) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchAuth<ExecTask>(`/tasks/${task.id}/`).then(t => t && onChanged(t)).catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [task.id, state, onChanged]);

  const act = useCallback(async (path: string, body?: object): Promise<ActResult | null> => {
    setBusy(true);
    setError('');
    try {
      return await fetchAuth<ActResult>(`/tasks/${task.id}/${path}/`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}),
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Помилка');
      return null;
    } finally {
      setBusy(false);
    }
  }, [task.id]);

  async function run(path: string, body: object | undefined, done: string) {
    const res = await act(path, body);
    if (!res) return false;
    onChanged(res);
    setDialog(null);
    setNotice(done);
    setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    return true;
  }

  const quote = useCallback(async (price: string) => {
    try {
      const res = await fetchAuth<{ rework_customer_price?: number }>(`/tasks/${task.id}/rework/`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ price, quote: true }),
      });
      return res?.rework_customer_price ?? null;
    } catch {
      return null;
    }
  }, [task.id]);

  const stepIndex = Math.max(0, STEPS.findIndex(s => s.key === (state === 'refunded' ? 'completed' : state)));
  const guaranteeEnd = task.deadline ? new Date(new Date(task.deadline).getTime() + GUARANTEE_DAYS * 86400000).toISOString() : null;
  const req = task.requests ?? {};
  const canAct = state === 'in_work' || state === 'guarantee';
  const closed = ['completed', 'refunded', 'expired', 'cancelled'].includes(state);
  // The customer's first name and initial, as offer cards show experts.
  const customer = task.client_name ? shortName(task.client_name) : 'Замовник';

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:grid-rows-[auto_1fr] items-start">
      <div ref={topRef} className="space-y-4 lg:col-start-2 lg:row-start-1 empty:hidden">
        {(notice || error) && !dialog && (
          <p role={error ? 'alert' : 'status'} className={`rounded-2xl px-4 py-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{error || notice}</p>
        )}

        {state === 'confirming' && (
          <section className="cab-card p-5 sm:p-6 border-2 !border-[var(--dash-accent)]">
            <p className="font-semibold text-[var(--dash-text)]">Замовник обрав вас і оплатив завдання</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              Гроші заморожені на платформі. Підтвердьте старт протягом {CONFIRM_HOURS} годин, інакше завдання повернеться на біржу.
            </p>
            {earning > 0 && <p className="mt-3 text-[15px] text-[var(--dash-text)]">Ви отримаєте <strong className="whitespace-nowrap">{uah(earning)}</strong></p>}
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <button type="button" disabled={busy} onClick={() => run('confirm_start', undefined, 'Старт підтверджено. Замовник отримав сповіщення.')} className="cab-btn cab-btn-primary w-full sm:flex-1">
                {busy ? 'Зачекайте…' : 'Підтвердити старт'}
              </button>
              <button type="button" disabled={busy} onClick={() => setDialog('decline')} className="cab-btn cab-btn-soft w-full sm:flex-1">Відмовитися</button>
            </div>
          </section>
        )}

        {state === 'in_work' && task.deadline && (
          <section className="cab-card p-5 sm:p-6">
            <p className="text-[13px] text-[var(--dash-text-muted)]">Здати до</p>
            <p className="font-semibold text-lg text-[var(--dash-text)]">{fmtDateTime(task.deadline)}</p>
            <p className={`text-[13px] ${new Date(task.deadline).getTime() - Date.now() < 86400000 ? 'text-red-600 font-semibold' : 'text-[var(--dash-text-muted)]'}`}>Залишилось: {timeLeft(task.deadline)}</p>
            <button type="button" onClick={() => setDialog('submit')} className="cab-btn cab-btn-primary w-full mt-4">Здати роботу</button>
            <p className="mt-2 text-[12px] text-[var(--dash-text-muted)]">Спершу надішліть файл готової роботи в чат — кнопка зі скріпкою біля поля повідомлення.</p>
          </section>
        )}

        {state === 'guarantee' && (
          <section className="cab-card p-5 sm:p-6 border-2 !border-emerald-300">
            <p className="font-semibold text-[var(--dash-text)]">Роботу здано, замовник перевіряє</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              Правки в межах завдання — безкоштовно, у цьому чаті.
              {guaranteeEnd && <> Якщо замовник не прийме роботу раніше, оплата надійде автоматично після {fmtDateTime(guaranteeEnd)}.</>}
            </p>
          </section>
        )}

        {req.refund && (
          <div className="cab-card p-5 border-2 !border-amber-300">
            <p className="font-semibold text-[var(--dash-text)]">Перерахунок: {req.refund.percent_customer}% замовнику</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              {req.refund.mine
                ? `Ви запропонували повернути замовнику ${req.refund.percent_customer}%. Вам — ${uah(Math.floor(earning * req.refund.percent_executor / 100))}. Чекаємо відповіді.`
                : `Замовник просить повернути ${req.refund.percent_customer}% оплати. Вам залишиться ${uah(Math.floor(earning * req.refund.percent_executor / 100))}, і завдання закриється.`}
            </p>
            {!req.refund.mine && req.refund.initiator === 'customer' && (
              <div className="mt-4 flex gap-3">
                <button type="button" disabled={busy} onClick={() => run('refund_response', { accept: true }, 'Перерахунок погоджено, ваша частина — на балансі.')} className="cab-btn cab-btn-primary flex-1">Погодитися</button>
                <button type="button" disabled={busy} onClick={() => run('refund_response', { accept: false }, 'Ви відхилили перерахунок. Якщо не домовитеся — покличте адміністратора.')} className="cab-btn cab-btn-soft flex-1">Відхилити</button>
              </div>
            )}
          </div>
        )}
        {req.rework && (
          <div className="cab-card p-5 border-2 !border-amber-300">
            <p className="font-semibold text-[var(--dash-text)]">Доопрацювання: вам {uah(req.rework.executor_price)}</p>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              {req.rework.awaiting_payment
                ? 'Доопрацювання погоджено. Чекаємо, поки замовник оплатить доплату: щойно вона надійде, ця картка зникне, а сума додасться до вашої оплати.'
                : req.rework.mine
                ? `Ви запропонували доопрацювання. Замовник заплатить ${uah(req.rework.customer_price)} з комісією сервісу; чекаємо відповіді.`
                : 'Замовник просить доопрацювати роботу за доплату. Якщо погодитеся, доплата одразу заморозиться на платформі.'}
            </p>
            {!req.rework.mine && !req.rework.awaiting_payment && (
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
          <ExpertAvatar name={customer} size={40} withPill={false} />
          <div className="min-w-0">
            <p className="font-semibold text-[var(--dash-text)] truncate">Чат із замовником</p>
            <p className="text-[12px] text-[var(--dash-text-muted)]">Повідомлення дублюються замовнику в Telegram</p>
          </div>
        </header>
        <div className="flex-1 min-h-0">
          {state === 'confirming' ? (
            <p className="h-full flex items-center justify-center text-center px-8 text-[15px] text-[var(--dash-text-muted)]">Чат відкриється, щойно ви підтвердите старт.</p>
          ) : (
            <OrderChat taskId={task.id} myId={myId} peerId={task.client_id}
              readOnly={closed ? 'Завдання завершено. Історію листування збережено.' : null}
              emptyText="Привітайтеся із замовником і уточніть деталі. Готову роботу надсилайте сюди ж файлом." />
          )}
        </div>
      </section>

      <aside className="space-y-4 lg:col-start-2 lg:row-start-2">
        <section className="cab-card p-5 sm:p-6">
          <h2 className="font-semibold text-lg text-[var(--dash-text)]">Хід виконання</h2>
          <ol className="mt-4">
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
                  <p className={`pb-4 text-[15px] ${current ? 'font-semibold text-[var(--dash-text)]' : done ? 'text-[var(--dash-text)]' : 'text-[var(--dash-text-muted)]'}`}>
                    {state === 'refunded' && s.key === 'completed' ? 'Перерахунок виконано' : done ? s.done : s.label}
                  </p>
                </li>
              );
            })}
          </ol>
          <dl className="mt-1 pt-4 border-t border-[var(--dash-border)] grid grid-cols-[1fr_auto] gap-y-1.5 text-[14px]">
            <dt className="text-[var(--dash-text-muted)]">{closed ? 'Ви отримали' : 'Ви отримаєте'}</dt>
            <dd className="text-right font-semibold text-[var(--dash-text)] whitespace-nowrap">{earning ? uah(earning) : '—'}</dd>
            {paid > 0 && <>
              <dt className="text-[var(--dash-text-muted)]">Замовник заплатив</dt>
              <dd className="text-right text-[var(--dash-text)] whitespace-nowrap">{uah(paid)}</dd>
            </>}
          </dl>
        </section>

        {canAct && (
          <section className="cab-card p-2">
            {[
              { key: 'rework' as const, label: 'Запропонувати доопрацювання', hint: 'Якщо замовник просить більше, ніж було в завданні', disabled: !!req.rework },
              { key: 'refund' as const, label: 'Перерахунок', hint: 'Повернути замовнику частину оплати', disabled: !!req.refund },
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
      </aside>

      {dialog === 'decline' && (
        <Modal title="Відмовитися від завдання?" onClose={closeDialog} busy={busy}>
          <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">
            Гроші повернуться замовнику, а завдання — на біржу. Відмовляйтеся, лише якщо справді не встигаєте: часті відмови знижують довіру замовників.
          </p>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <Actions>
            <button type="button" onClick={closeDialog} disabled={busy} className="cab-btn cab-btn-soft">Залишити завдання</button>
            <button type="button" onClick={() => run('decline_start', undefined, 'Ви відмовилися від завдання. Гроші повернуто замовнику.')} disabled={busy} className="cab-btn bg-red-600 text-white hover:bg-red-700">Так, відмовитися</button>
          </Actions>
        </Modal>
      )}
      {dialog === 'submit' && (
        <Modal title="Здати роботу?" onClose={closeDialog} busy={busy}>
          <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">
            Ви підтверджуєте, що надіслали в чат фінальні файли і виконали завдання повністю. У замовника буде {GUARANTEE_DAYS} днів після терміну здачі, щоб перевірити роботу й попросити правки.
          </p>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <Actions>
            <button type="button" onClick={closeDialog} disabled={busy} className="cab-btn cab-btn-soft">Ще допрацюю</button>
            <button type="button" onClick={() => run('submit_work', undefined, 'Роботу здано. Замовник отримав сповіщення.')} disabled={busy} className="cab-btn cab-btn-primary">{busy ? 'Зачекайте…' : 'Здати роботу'}</button>
          </Actions>
        </Modal>
      )}
      {dialog === 'refund' && <RefundDialog earning={earning} paid={paid} busy={busy} error={error} onClose={closeDialog}
        onSubmit={p => run('refund', { percent: p }, 'Пропозицію перерахунку надіслано замовнику.')} />}
      {dialog === 'rework' && <ReworkDialog busy={busy} error={error} onClose={closeDialog} quote={quote}
        onSubmit={price => run('rework', { price }, 'Пропозицію доопрацювання надіслано замовнику.')} />}
      {dialog === 'admin' && (
        <Modal title="Покликати адміністратора?" onClose={closeDialog} busy={busy}>
          <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">Адміністратор підключиться до цього чату й допоможе розв’язати питання із замовником.</p>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <Actions>
            <button type="button" onClick={closeDialog} disabled={busy} className="cab-btn cab-btn-soft">Скасувати</button>
            <button type="button" onClick={() => run('call_admin', undefined, 'Адміністратора покликано. Він напише в цей чат.')} disabled={busy} className="cab-btn cab-btn-primary">Покликати</button>
          </Actions>
        </Modal>
      )}
    </div>
  );
}

function RefundDialog({ earning, paid, busy, error, onClose, onSubmit }: {
  earning: number; paid: number; busy: boolean; error: string; onClose: () => void; onSubmit: (percentCustomer: number) => void;
}) {
  const [percent, setPercent] = useState(30);
  return (
    <Modal title="Перерахунок" onClose={onClose} busy={busy}>
      <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">Запропонуйте замовнику повернути частину оплати, наприклад якщо виконали не все. Після згоди завдання закриється.</p>
      <label htmlFor="exec-refund" className="mt-5 block text-[15px] font-semibold text-[var(--dash-text)]">Повернути замовнику: {percent}%</label>
      <input id="exec-refund" type="range" min={0} max={100} step={5} value={percent} onChange={e => setPercent(Number(e.target.value))} className="mt-3 w-full accent-[var(--dash-accent)]" />
      <dl className="mt-4 rounded-2xl bg-slate-50 p-4 grid grid-cols-[1fr_auto] gap-y-1.5 text-[15px]">
        <dt className="text-[var(--dash-text-muted)]">Вам на баланс</dt><dd className="text-right font-semibold text-[var(--dash-text)]">{uah(Math.floor(earning * (100 - percent) / 100))}</dd>
        <dt className="text-[var(--dash-text-muted)]">Замовнику</dt><dd className="text-right text-[var(--dash-text)]">{uah(Math.floor(paid * percent / 100))}</dd>
      </dl>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Actions>
        <button type="button" onClick={onClose} disabled={busy} className="cab-btn cab-btn-soft">Скасувати</button>
        <button type="button" onClick={() => onSubmit(percent)} disabled={busy} className="cab-btn cab-btn-primary">Запропонувати</button>
      </Actions>
    </Modal>
  );
}

function ReworkDialog({ busy, error, onClose, onSubmit, quote }: {
  busy: boolean; error: string; onClose: () => void; onSubmit: (price: string) => void; quote: (price: string) => Promise<number | null>;
}) {
  const [price, setPrice] = useState('');
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    setTotal(null);
    if (!(Number(price) > 0)) return;
    const t = setTimeout(() => { quote(price).then(setTotal); }, 400);
    return () => clearTimeout(t);
  }, [price, quote]);
  return (
    <Modal title="Доопрацювання за доплату" onClose={onClose} busy={busy}>
      <p className="mt-3 text-[15px] leading-[22px] text-[var(--dash-text)]">Для нових вимог, яких не було в завданні. Правки в межах завдання робляться безкоштовно.</p>
      <label htmlFor="exec-rework" className="mt-5 block text-[15px] font-semibold text-[var(--dash-text)]">Скільки ви отримаєте</label>
      <div className="relative mt-2">
        <input id="exec-rework" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value.replace(/[^\d]/g, ''))} placeholder="Наприклад, 300" className="cab-input w-full pr-10" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" aria-hidden="true">₴</span>
      </div>
      <p className="mt-1.5 text-[13px] text-[var(--dash-text-muted)]" aria-live="polite">{total ? `Замовник заплатить з комісією сервісу: ${uah(total)}` : 'Суму для замовника покажемо одразу після введення.'}</p>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <Actions>
        <button type="button" onClick={onClose} disabled={busy} className="cab-btn cab-btn-soft">Скасувати</button>
        <button type="button" onClick={() => onSubmit(price)} disabled={busy || !(Number(price) > 0)} className="cab-btn cab-btn-primary">Запропонувати</button>
      </Actions>
    </Modal>
  );
}
