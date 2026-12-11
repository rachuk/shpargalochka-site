'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { uah, type ExecTask } from '@/lib/cabinet';
import { useRole } from '../layout';

interface LedgerItem {
  id: number;
  kind: string;
  label: string;
  task_id: number | null;
  created_at: string;
  available: number;
  held: number;
  withdrawal: number;
}

interface PendingWithdrawal {
  id: number;
  amount: number;
  net_amount: number;
  created_at: string;
}

interface Ledger {
  available: number;
  held: number;
  pending_withdrawal: number;
  history: LedgerItem[];
  requisites: string;
  withdrawals: PendingWithdrawal[];
}

const MIN_OUT = 100;
const MAX_OUT = 10000;
/** Share of a withdrawal that reaches the card (commissions.amount_two in the bot). */
const OUT_RATE = 0.95;

function when(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${d.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}`;
}

/** What a statement line means for the customer, in one short sentence. */
function note(i: LedgerItem, executor: boolean): string {
  if (i.kind === 'settle' && i.available > 0) return 'Оплату за завдання зараховано на баланс';
  if (i.kind === 'refund' && executor && i.available > 0) return 'Ваша частина за перерахунком';
  switch (i.kind) {
    case 'hold': return 'Гроші заморожені до приймання роботи';
    case 'price_change': return 'Доплату заморожено разом з оплатою завдання';
    case 'settle': return 'Оплату передано експерту';
    case 'refund': return i.available > 0 ? 'Кошти повернуто на баланс' : 'Перерахунок за завданням';
    case 'topup': return 'Оплата карткою через LiqPay';
    case 'withdraw': return 'Кошти чекають на переказ на картку';
    case 'payout': return 'Гроші надіслано на картку';
    case 'referral': return 'Частка комісії за запрошеного користувача';
    default: return '';
  }
}

function Amount({ value, muted }: { value: number; muted?: boolean }) {
  if (!value) return null;
  const sign = value > 0 ? '+' : '−';
  return (
    <span className={`font-semibold tabular-nums ${muted ? 'text-[var(--dash-text-muted)]' : value > 0 ? 'text-emerald-600' : 'text-[var(--dash-text)]'}`}>
      {sign}{uah(Math.abs(value))}
    </span>
  );
}

/** Card details and the withdrawal form, as "Реквізити" and "Вивести" in the bot. */
function Withdraw({ data, onDone }: { data: Ledger; onDone: (msg: string) => void }) {
  const [editReq, setEditReq] = useState(!data.requisites);
  const [req, setReq] = useState(data.requisites);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const value = Number(amount.replace(',', '.'));
  const max = Math.min(MAX_OUT, Math.floor(data.available));
  const invalid = !amount ? '' : !Number.isFinite(value) || value < MIN_OUT ? `Мінімум — ${uah(MIN_OUT)}`
    : value > MAX_OUT ? `Максимум за одну заявку — ${uah(MAX_OUT)}`
    : value > data.available ? 'Це більше, ніж є на балансі' : '';
  const canSend = !!amount && !invalid && !editReq && !!data.requisites && !busy;

  async function saveReq() {
    setBusy(true);
    setErr('');
    try {
      await fetchAuth('/clients/requisites/', { method: 'POST', body: JSON.stringify({ value: req.trim() }) });
      setEditReq(false);
      onDone('');
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Не вдалося зберегти реквізити');
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    setBusy(true);
    setErr('');
    try {
      const r = await fetchAuth<{ withdrawal_id: number; net_amount: number }>('/clients/withdraw/', { method: 'POST', body: JSON.stringify({ amount: value }) });
      setAmount('');
      onDone(`Заявку №${r?.withdrawal_id} створено. ${uah(r?.net_amount ?? 0)} надійдуть на картку протягом двох робочих днів.`);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : 'Не вдалося створити заявку');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cab-card p-6 sm:p-7" aria-labelledby="withdraw-h">
      <h2 id="withdraw-h" className="font-semibold text-lg text-[var(--dash-text)]">Виведення на картку</h2>
      <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
        Від {uah(MIN_OUT)} до {uah(MAX_OUT)} за заявку. Платіжна система утримує 5%, гроші надходять протягом двох робочих днів.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="req" className="block text-sm font-semibold text-[var(--dash-text)]">Реквізити</label>
          {editReq ? (
            <>
              <input id="req" value={req} onChange={e => setReq(e.target.value)} maxLength={255} autoComplete="off"
                placeholder="Шевченко Тарас, 5375 4141 0000 0000"
                className="cab-input mt-2 w-full" />
              <p className="mt-1.5 text-[13px] text-[var(--dash-text-muted)]">ПІБ власника та номер картки українського банку</p>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={saveReq} disabled={busy || req.trim().length < 5} className="cab-btn cab-btn-primary">Зберегти</button>
                {data.requisites && <button type="button" onClick={() => { setReq(data.requisites); setEditReq(false); }} className="cab-btn cab-btn-soft">Скасувати</button>}
              </div>
            </>
          ) : (
            <div className="mt-2 flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3">
              <p className="min-w-0 flex-1 truncate text-[15px] text-[var(--dash-text)]">{data.requisites}</p>
              <button type="button" onClick={() => setEditReq(true)} className="shrink-0 text-sm font-semibold text-[var(--dash-accent)] hover:underline">Змінити</button>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <label htmlFor="out" className="block text-sm font-semibold text-[var(--dash-text)]">Сума, ₴</label>
          <div className="mt-2 flex gap-2">
            <input id="out" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
              placeholder={max >= MIN_OUT ? `до ${max}` : `від ${MIN_OUT}`} aria-invalid={!!invalid} aria-describedby="out-hint"
              className="cab-input w-full min-w-0" disabled={data.available < MIN_OUT} />
            {max >= MIN_OUT && (
              <button type="button" onClick={() => setAmount(String(max))} className="cab-btn cab-btn-soft shrink-0">Усе</button>
            )}
          </div>
          <p id="out-hint" className={`mt-1.5 text-[13px] ${invalid ? 'text-red-600' : 'text-[var(--dash-text-muted)]'}`}>
            {data.available < MIN_OUT ? `Вивести можна від ${uah(MIN_OUT)} на балансі`
              : invalid || (value >= MIN_OUT ? `На картку надійде ${uah(Math.floor(value * OUT_RATE))}` : 'Комісія 5% вираховується із суми')}
          </p>
          <button type="button" onClick={send} disabled={!canSend} className="cab-btn cab-btn-primary mt-3 w-full sm:w-auto">
            {busy ? 'Створюємо заявку…' : 'Вивести'}
          </button>
          {!data.requisites && <p className="mt-2 text-[13px] text-[var(--dash-text-muted)]">Спершу збережіть реквізити.</p>}
        </div>
      </div>
      {err && <p role="alert" className="mt-4 rounded-xl bg-red-50 text-red-700 text-sm p-3">{err}</p>}
    </section>
  );
}

export default function BalancePage() {
  const { role } = useRole();
  const [data, setData] = useState<Ledger | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [expected, setExpected] = useState<number | null>(null);
  const isExecutor = role === 'executor';

  // The executor's money on its way: orders confirmed, in work or under the customer's check.
  useEffect(() => {
    if (!isExecutor) return;
    fetchAuth<ExecTask[]>('/tasks/executor_tasks/')
      .then(list => setExpected((list ?? []).filter(t => ['confirming', 'in_work', 'guarantee'].includes(t.raw_status ?? t.status))
        .reduce((s, t) => s + (t.executor_earning ?? 0), 0)))
      .catch(() => setExpected(0));
  }, [isExecutor]);

  const load = useCallback(() => {
    fetchAuth<Ledger>('/clients/ledger/?limit=100').then(d => d && setData(d)).catch(e => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Баланс</h1>
      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <section className="cab-card p-6 sm:p-7">
          <p className="text-[15px] text-[var(--dash-text-muted)]">Доступний баланс</p>
          <p className="mt-1 font-[family-name:var(--font-heading)] text-[44px] leading-[52px] font-bold text-[var(--dash-text)]">{data ? uah(data.available) : '—'}</p>
          <p className="mt-3 text-[14px] leading-[20px] text-[var(--dash-text-muted)] max-w-md">
            {role === 'executor'
              ? 'Зароблені кошти: виведіть їх на картку нижче або сплатіть ними власне завдання.'
              : 'Ці кошти підуть на оплату наступного завдання. Якщо вони вам не потрібні, виведіть їх на картку нижче.'}
          </p>
        </section>
        {isExecutor && !(data && data.held > 0) ? (
          <section className="cab-card p-6 sm:p-7">
            <p className="text-[15px] text-[var(--dash-text-muted)]">Очікується за замовлення в роботі</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{expected == null ? '—' : uah(expected)}</p>
            <p className="mt-3 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              Надійде на баланс, щойно замовник прийме роботу або закінчиться гарантійний термін. <Link href="/dashboard/work" className="font-semibold text-[var(--dash-accent)] hover:underline">Мої замовлення</Link>
            </p>
          </section>
        ) : (
          <section className="cab-card p-6 sm:p-7">
            <p className="text-[15px] text-[var(--dash-text-muted)]">Заморожено під завдання</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{data ? uah(data.held) : '—'}</p>
            <p className="mt-3 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              Оплата ваших активних завдань. Експерт отримає її лише після того, як ви приймете роботу; якщо робота не підійде — кошти повернуться.
            </p>
          </section>
        )}
      </div>

      {notice && <p role="status" className="rounded-xl bg-emerald-50 text-emerald-800 text-[15px] p-4">{notice}</p>}
      {data && <Withdraw key={data.requisites} data={data} onDone={msg => { setNotice(msg); load(); }} />}

      {data && data.withdrawals?.length > 0 && (
        <section className="cab-card overflow-hidden" aria-labelledby="pending-h">
          <h2 id="pending-h" className="px-6 pt-6 pb-4 font-semibold text-lg text-[var(--dash-text)]">Заявки на виведення</h2>
          <ul className="divide-y divide-[var(--dash-border)]">
            {data.withdrawals.map(w => (
              <li key={w.id} className="px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-[var(--dash-text)]">Заявка №{w.id}</p>
                  <p className="text-[13px] text-[var(--dash-text-muted)]">{when(w.created_at)} · обробляється до двох робочих днів</p>
                </div>
                <div className="text-right">
                  <p className="text-[15px] font-semibold tabular-nums text-[var(--dash-text)]">{uah(w.net_amount)}</p>
                  <p className="text-[13px] text-[var(--dash-text-muted)]">з {uah(w.amount)} балансу</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="cab-card overflow-hidden">
        <h2 className="px-6 pt-6 pb-4 font-semibold text-lg text-[var(--dash-text)]">Історія операцій</h2>
        {!data ? (
          <div className="px-6 pb-6 space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-12 rounded-xl" />)}</div>
        ) : data.history.length === 0 ? (
          <p className="px-6 pb-8 text-[15px] text-[var(--dash-text-muted)]">Операцій ще не було.</p>
        ) : (
          <ul className="divide-y divide-[var(--dash-border)]">
            {data.history.map(i => (
              <li key={i.id} className="px-6 py-4 flex flex-wrap items-center gap-x-4 gap-y-1">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium text-[var(--dash-text)]">
                    {i.label}
                    {i.task_id && <> · <Link href={`/dashboard/orders/${i.task_id}`} className="text-[var(--dash-accent)] hover:underline">№{i.task_id}</Link></>}
                  </p>
                  <p className="text-[13px] text-[var(--dash-text-muted)]">{[when(i.created_at), note(i, isExecutor)].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="text-right text-[15px] leading-[22px]">
                  {i.available !== 0 && <div><Amount value={i.available} /></div>}
                  {i.held !== 0 && <div className="text-[13px]"><Amount value={i.held} muted /> <span className="text-[var(--dash-text-muted)]">в холді</span></div>}
                  {i.withdrawal !== 0 && <div className="text-[13px]"><Amount value={i.withdrawal} muted /> <span className="text-[var(--dash-text-muted)]">на виведенні</span></div>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
