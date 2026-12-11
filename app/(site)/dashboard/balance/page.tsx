'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchAuth, getAccessToken } from '@/lib/auth';
import { uah, type ExecTask } from '@/lib/cabinet';
import { useRole } from '../layout';

interface LedgerItem {
  id: number;
  kind: string;
  label: string;
  reference?: string;
  task_id: number | null;
  task_title?: string | null;
  created_at: string;
  available: number;
  held: number;
  withdrawal: number;
  deposit?: number;
}

interface WithdrawalRow { id: number; amount: number; net_amount: number; status: 'pending' | 'done' | 'cancelled'; reason: string; created_at: string; closed_at: string | null }
interface FrozenRow { role: 'customer' | 'executor'; task_id: number; title: string; status: string; amount: number | null; release_at: string | null }
interface Statement {
  date_from: string; date_to: string; opening: number; closing: number; income: number; outcome: number;
  turnover: { earned: number; spent: number; withdrawn: number; refunded: number; topped_up: number };
  rows: { reference: string; description: string; date: string; income: number; outcome: number; task_id: number | null }[];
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
  deposit?: number;
  history: LedgerItem[];
  total?: number;
  page?: number;
  pages?: number;
  requisites: string;
  withdrawals: PendingWithdrawal[];
  withdrawals_all?: WithdrawalRow[];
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
    case 'deposit': return 'Гроші переведено в депозит';
    case 'deposit_release': return 'Депозит повернено на баланс';
    case 'penalty': case 'penalty_apply': return i.available > 0 ? 'Компенсація зі штрафу виконавця' : 'Штраф за порушення';
    case 'penalty_cancel': return 'Штраф скасовано, кошти в депозиті';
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

const TABS = [
  { key: 'history', label: 'Операції' },
  { key: 'withdraw', label: 'Виведення' },
  { key: 'frozen', label: 'Заморожено' },
  { key: 'turnover', label: 'Оборот' },
  { key: 'act', label: 'Акт звірки' },
] as const;
type Tab = (typeof TABS)[number]['key'];

const KINDS = [
  { value: '', label: 'Усі операції' },
  { value: 'topup', label: 'Поповнення' },
  { value: 'hold,price_change', label: 'Оплата завдань' },
  { value: 'settle', label: 'Розрахунки за завдання' },
  { value: 'refund', label: 'Повернення' },
  { value: 'withdraw,payout', label: 'Виведення' },
  { value: 'referral', label: 'Реферальні бонуси' },
  { value: 'deposit,deposit_release,penalty,penalty_apply,penalty_cancel', label: 'Депозит і штрафи' },
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayUk = (s: string) => new Date(s).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
function preset(kind: 'week' | 'month' | 'year' | 'today'): [string, string] {
  const now = new Date();
  const from = new Date(now);
  if (kind === 'week') from.setDate(now.getDate() - 6);
  if (kind === 'month') from.setDate(1);
  if (kind === 'year') { from.setMonth(0); from.setDate(1); }
  return [iso(from), iso(now)];
}

function Period({ from, to, onChange }: { from: string; to: string; onChange: (f: string, t: string) => void }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="text-[13px] text-[var(--dash-text-muted)]">З<input type="date" value={from} max={to} onChange={e => onChange(e.target.value, to)} className="cab-input mt-1 block" /></label>
      <label className="text-[13px] text-[var(--dash-text-muted)]">По<input type="date" value={to} min={from} onChange={e => onChange(from, e.target.value)} className="cab-input mt-1 block" /></label>
      <div className="flex flex-wrap gap-1.5">
        {([['today', 'Сьогодні'], ['week', 'Тиждень'], ['month', 'Місяць'], ['year', 'Рік']] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => onChange(...preset(k))} className="cab-chip">{l}</button>
        ))}
      </div>
    </div>
  );
}

function HistoryTab({ isExecutor }: { isExecutor: boolean }) {
  const [kind, setKind] = useState('');
  const [task, setTask] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Ledger | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const q = new URLSearchParams({ limit: '30', page: String(page) });
    if (kind) q.set('kind', kind);
    if (task) q.set('task', task);
    if (from) q.set('date_from', from);
    if (to) q.set('date_to', to);
    setData(null);
    fetchAuth<Ledger>(`/clients/ledger/?${q}`).then(d => d && setData(d)).catch(e => setError(e.message));
  }, [kind, task, from, to, page]);
  const reset = (fn: () => void) => { fn(); setPage(1); };
  return (
    <section className="cab-card overflow-hidden">
      <div className="p-5 sm:p-6 flex flex-wrap items-end gap-3 border-b border-[var(--dash-border)]">
        <label className="text-[13px] text-[var(--dash-text-muted)]">Тип
          <select value={kind} onChange={e => reset(() => setKind(e.target.value))} className="cab-input mt-1 block">{KINDS.map(k => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
        </label>
        <label className="text-[13px] text-[var(--dash-text-muted)]">№ завдання
          <input inputMode="numeric" value={task} onChange={e => reset(() => setTask(e.target.value.replace(/\D/g, '')))} placeholder="Усі" className="cab-input mt-1 block w-28" />
        </label>
        <Period from={from} to={to} onChange={(f, t) => reset(() => { setFrom(f); setTo(t); })} />
      </div>
      {error && <p className="p-5 text-red-700 text-sm">{error}</p>}
      {!data ? (
        <div className="p-6 space-y-3">{[0, 1, 2].map(i => <div key={i} className="skeleton h-12 rounded-xl" />)}</div>
      ) : data.history.length === 0 ? (
        <p className="p-8 text-[15px] text-[var(--dash-text-muted)]">{kind || task || from || to ? 'За цими фільтрами операцій немає.' : 'Операцій ще не було.'}</p>
      ) : (
        <>
          <div className="hidden md:grid grid-cols-[1fr_140px_120px_120px] gap-4 px-6 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-[var(--dash-text-muted)] bg-[var(--dash-bg)]">
            <span>Опис</span><span>Дата</span><span className="text-right">Прихід</span><span className="text-right">Витрата</span>
          </div>
          <ul className="divide-y divide-[var(--dash-border)]">
            {data.history.map(i => (
              <li key={i.id} className="px-5 sm:px-6 py-4 grid gap-1 md:grid-cols-[1fr_140px_120px_120px] md:gap-4 md:items-center">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[var(--dash-text)]">
                    {i.label}
                    {i.task_id && <> · <Link href={`/dashboard/orders/${i.task_id}`} className="text-[var(--dash-accent)] hover:underline">№{i.task_id}{i.task_title ? ` «${i.task_title}»` : ''}</Link></>}
                  </p>
                  <p className="text-[13px] text-[var(--dash-text-muted)]">{[i.reference, note(i, isExecutor)].filter(Boolean).join(' · ')}</p>
                  {(i.held !== 0 || i.withdrawal !== 0 || (i.deposit ?? 0) !== 0) && (
                    <p className="text-[13px] text-[var(--dash-text-muted)]">
                      {i.held !== 0 && <><Amount value={i.held} muted /> в холді </>}
                      {i.withdrawal !== 0 && <><Amount value={i.withdrawal} muted /> на виведенні </>}
                      {(i.deposit ?? 0) !== 0 && <><Amount value={i.deposit ?? 0} muted /> у депозиті</>}
                    </p>
                  )}
                </div>
                <p className="text-[13px] md:text-[14px] text-[var(--dash-text-muted)]">{when(i.created_at)}</p>
                <p className="md:text-right text-[15px]">{i.available > 0 ? <Amount value={i.available} /> : null}</p>
                <p className="md:text-right text-[15px]">{i.available < 0 ? <Amount value={i.available} /> : null}</p>
              </li>
            ))}
          </ul>
          {(data.pages ?? 1) > 1 && (
            <nav className="flex items-center justify-center gap-3 p-4 border-t border-[var(--dash-border)]" aria-label="Сторінки історії">
              <button type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="cab-btn cab-btn-soft">← Новіші</button>
              <span className="text-sm text-[var(--dash-text-muted)]">Сторінка {data.page} з {data.pages}</span>
              <button type="button" disabled={page >= (data.pages ?? 1)} onClick={() => setPage(p => p + 1)} className="cab-btn cab-btn-soft">Старіші →</button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

const WD_STATUS = { pending: ['Обробляється', 'bg-amber-50 text-amber-700'], done: ['Виконано', 'bg-emerald-50 text-emerald-700'], cancelled: ['Скасовано', 'bg-red-50 text-red-700'] } as const;

function WithdrawalsList({ rows }: { rows: WithdrawalRow[] }) {
  if (rows.length === 0) return <p className="cab-card p-6 text-[15px] text-[var(--dash-text-muted)]">Заявок на виведення ще не було.</p>;
  return (
    <section className="cab-card overflow-hidden" aria-labelledby="wd-h">
      <h2 id="wd-h" className="px-6 pt-6 pb-4 font-semibold text-lg text-[var(--dash-text)]">Мої заявки</h2>
      <ul className="divide-y divide-[var(--dash-border)]">
        {rows.map(w => (
          <li key={w.id} className="px-6 py-4 flex flex-wrap items-start gap-x-4 gap-y-1">
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium text-[var(--dash-text)]">Заявка №{w.id} <span className={`ml-1 rounded-full px-2 py-0.5 text-[12px] font-semibold ${WD_STATUS[w.status][1]}`}>{WD_STATUS[w.status][0]}</span></p>
              <p className="text-[13px] text-[var(--dash-text-muted)]">{when(w.created_at)}{w.status === 'pending' ? ' · обробляється до двох робочих днів' : w.closed_at ? ` · закрито ${when(w.closed_at)}` : ''}</p>
              {w.status === 'cancelled' && w.reason && <p className="mt-1 text-[13px] text-red-700">Причина: {w.reason}</p>}
            </div>
            <div className="text-right">
              <p className="text-[15px] font-semibold tabular-nums text-[var(--dash-text)]">{uah(w.net_amount)}</p>
              <p className="text-[13px] text-[var(--dash-text-muted)]">з {uah(w.amount)} балансу</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function FrozenTab() {
  const [rows, setRows] = useState<FrozenRow[] | null>(null);
  useEffect(() => { fetchAuth<{ items: FrozenRow[] }>('/clients/frozen/').then(d => setRows(d?.items ?? [])).catch(() => setRows([])); }, []);
  if (!rows) return <div className="skeleton h-32 rounded-[var(--cab-card-radius)]" />;
  if (rows.length === 0) return <p className="cab-card p-6 text-[15px] text-[var(--dash-text-muted)]">Зараз немає грошей, прив’язаних до замовлень.</p>;
  const STATUS: Record<string, string> = { confirming: 'Чекає підтвердження старту', in_work: 'В роботі', guarantee: 'На перевірці', published: 'Вибір експерта' };
  return (
    <section className="cab-card overflow-hidden">
      <div className="hidden md:grid grid-cols-[1fr_200px_140px] gap-4 px-6 py-2.5 text-[12px] font-semibold uppercase tracking-wide text-[var(--dash-text-muted)] bg-[var(--dash-bg)]">
        <span>Замовлення</span><span>Коли надійде</span><span className="text-right">Сума</span>
      </div>
      <ul className="divide-y divide-[var(--dash-border)]">
        {rows.map(r => (
          <li key={`${r.role}-${r.task_id}`} className="px-5 sm:px-6 py-4 grid gap-1 md:grid-cols-[1fr_200px_140px] md:gap-4 md:items-center">
            <div className="min-w-0">
              <Link href={`/dashboard/orders/${r.task_id}`} className="text-[15px] font-medium text-[var(--dash-accent)] hover:underline">№{r.task_id} «{r.title}»</Link>
              <p className="text-[13px] text-[var(--dash-text-muted)]">{r.role === 'customer' ? 'Ваша оплата, заморожена до приймання роботи' : 'Ваш заробіток за замовлення'} · {STATUS[r.status] ?? r.status}</p>
            </div>
            <p className="text-[13px] md:text-[14px] text-[var(--dash-text-muted)]">{r.role === 'customer' ? 'Експерту — після приймання' : r.release_at ? `Не пізніше ${dayUk(r.release_at)}` : 'Після приймання роботи'}</p>
            <p className="md:text-right text-[15px] font-semibold tabular-nums text-[var(--dash-text)]">{r.amount != null ? uah(r.amount) : '—'}</p>
          </li>
        ))}
      </ul>
      <p className="px-6 py-4 text-[13px] text-[var(--dash-text-muted)] border-t border-[var(--dash-border)]">Заробіток надходить на баланс, щойно замовник прийме роботу, або автоматично після 10 днів перевірки.</p>
    </section>
  );
}

function useStatement(from: string, to: string) {
  const [data, setData] = useState<Statement | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    setData(null);
    fetchAuth<Statement>(`/clients/statement/?date_from=${from}&date_to=${to}`).then(d => d && setData(d)).catch(e => setError(e.message));
  }, [from, to]);
  return { data, error };
}

function TurnoverTab({ isExecutor }: { isExecutor: boolean }) {
  const [[from, to], setRange] = useState(preset('month'));
  const { data, error } = useStatement(from, to);
  const tiles = data ? (isExecutor
    ? [['Зароблено за замовлення', data.turnover.earned], ['Виведено на картку', data.turnover.withdrawn], ['Усього надійшло', data.income], ['Усього списано', data.outcome]]
    : [['Сплачено за завдання', data.turnover.spent], ['Повернення', data.turnover.refunded], ['Поповнено карткою', data.turnover.topped_up], ['Виведено на картку', data.turnover.withdrawn]]) : [];
  return (
    <section className="space-y-4">
      <div className="cab-card p-5 sm:p-6"><Period from={from} to={to} onChange={(f, t) => setRange([f, t])} /></div>
      {error && <p className="text-red-700 text-sm">{error}</p>}
      {!data ? <div className="skeleton h-28 rounded-[var(--cab-card-radius)]" /> : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {tiles.map(([label, value]) => (
            <div key={label as string} className="cab-card p-5 min-w-0">
              <p className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)] tabular-nums">{uah(value as number)}</p>
              <p className="mt-0.5 text-[13px] text-[var(--dash-text-muted)]">{label}</p>
            </div>
          ))}
        </div>
      )}
      <p className="text-[13px] text-[var(--dash-text-muted)]">Оборот доступного балансу за {dayUk(from)} — {dayUk(to)}. Гроші в холді й у депозиті сюди не входять, доки не перейдуть на баланс.</p>
    </section>
  );
}

function ActTab() {
  const [[from, to], setRange] = useState(preset('month'));
  const { data, error } = useStatement(from, to);
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    try {
      const token = getAccessToken();
      const res = await fetch(`/miniapp/api/v1/clients/statement/?date_from=${from}&date_to=${to}&export=csv`, { headers: { Authorization: `Bearer ${token}` } });
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `akt-zvirky-${from}-${to}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cab-card overflow-hidden">
      <div className="p-5 sm:p-6 flex flex-wrap items-end justify-between gap-3 border-b border-[var(--dash-border)]">
        <Period from={from} to={to} onChange={(f, t) => setRange([f, t])} />
        <button type="button" onClick={download} disabled={busy || !data} className="cab-btn cab-btn-primary">{busy ? 'Готуємо файл…' : 'Завантажити акт (Excel)'}</button>
      </div>
      {error && <p className="p-5 text-red-700 text-sm">{error}</p>}
      {!data ? <div className="p-6"><div className="skeleton h-24 rounded-xl" /></div> : (
        <>
          <div className="grid grid-cols-2 gap-3 p-5 sm:p-6">
            <div className="rounded-xl bg-[var(--dash-bg)] p-4"><p className="text-[13px] text-[var(--dash-text-muted)]">Залишок на {dayUk(data.date_from)}</p><p className="mt-1 text-xl font-bold tabular-nums text-[var(--dash-text)]">{uah(data.opening)}</p></div>
            <div className="rounded-xl bg-[var(--dash-bg)] p-4"><p className="text-[13px] text-[var(--dash-text-muted)]">Залишок на {dayUk(data.date_to)}</p><p className="mt-1 text-xl font-bold tabular-nums text-[var(--dash-text)]">{uah(data.closing)}</p></div>
          </div>
          {data.rows.length === 0 ? <p className="px-6 pb-8 text-[15px] text-[var(--dash-text-muted)]">За цей період рухів по балансу не було.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[14px]">
                <thead className="bg-[var(--dash-bg)] text-[12px] uppercase tracking-wide text-[var(--dash-text-muted)]">
                  <tr><th scope="col" className="px-6 py-2.5 text-left font-semibold">Референс</th><th scope="col" className="px-3 py-2.5 text-left font-semibold">Опис</th><th scope="col" className="px-3 py-2.5 text-left font-semibold">Дата</th><th scope="col" className="px-3 py-2.5 text-right font-semibold">Прихід</th><th scope="col" className="px-6 py-2.5 text-right font-semibold">Витрата</th></tr>
                </thead>
                <tbody className="divide-y divide-[var(--dash-border)]">
                  {data.rows.map(r => (
                    <tr key={r.reference}>
                      <td className="px-6 py-3 text-[var(--dash-text-muted)] whitespace-nowrap">{r.reference}</td>
                      <td className="px-3 py-3 text-[var(--dash-text)]">{r.description}</td>
                      <td className="px-3 py-3 text-[var(--dash-text-muted)] whitespace-nowrap">{dayUk(r.date)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-emerald-700 whitespace-nowrap">{r.income ? uah(r.income) : ''}</td>
                      <td className="px-6 py-3 text-right tabular-nums text-[var(--dash-text)] whitespace-nowrap">{r.outcome ? uah(r.outcome) : ''}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="font-semibold text-[var(--dash-text)]">
                  <tr><td className="px-6 py-3" colSpan={3}>Разом за період</td><td className="px-3 py-3 text-right tabular-nums">{uah(data.income)}</td><td className="px-6 py-3 text-right tabular-nums">{uah(data.outcome)}</td></tr>
                </tfoot>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function BalancePage() {
  const { role } = useRole();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => (TABS.some(t => t.key === params.get('tab')) ? params.get('tab') as Tab : 'history'));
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
    fetchAuth<Ledger>('/clients/ledger/?limit=1').then(d => d && setData(d)).catch(e => setError(e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Баланс</h1>
        {data && data.available >= MIN_OUT && tab !== 'withdraw' && <button type="button" onClick={() => setTab('withdraw')} className="cab-btn cab-btn-primary">Вивести гроші</button>}
      </div>
      {error && <p className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      <div className={`grid gap-4 ${isExecutor && (data?.deposit ?? 0) > 0 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        <section className="cab-card p-6">
          <p className="text-[15px] text-[var(--dash-text-muted)]">Доступний баланс</p>
          <p className="mt-1 font-[family-name:var(--font-heading)] text-[40px] leading-[48px] font-bold text-[var(--dash-text)]">{data ? uah(data.available) : '—'}</p>
          <p className="mt-2 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
            {isExecutor ? 'Зароблені кошти: виведіть їх на картку або сплатіть ними власне завдання.' : 'Ці кошти підуть на оплату наступного завдання або їх можна вивести на картку.'}
          </p>
        </section>
        {isExecutor && !(data && data.held > 0) ? (
          <section className="cab-card p-6">
            <p className="text-[15px] text-[var(--dash-text-muted)]">Очікується за замовлення</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{expected == null ? '—' : uah(expected)}</p>
            <button type="button" onClick={() => setTab('frozen')} className="mt-2 text-[14px] font-semibold text-[var(--dash-accent)] hover:underline py-1">По замовленнях →</button>
          </section>
        ) : (
          <section className="cab-card p-6">
            <p className="text-[15px] text-[var(--dash-text-muted)]">Заморожено під завдання</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{data ? uah(data.held) : '—'}</p>
            <button type="button" onClick={() => setTab('frozen')} className="mt-2 text-[14px] font-semibold text-[var(--dash-accent)] hover:underline py-1">По завданнях →</button>
          </section>
        )}
        {isExecutor && (data?.deposit ?? 0) > 0 && (
          <section className="cab-card p-6">
            <p className="text-[15px] text-[var(--dash-text-muted)]">Депозит</p>
            <p className="mt-1 font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">{uah(data?.deposit ?? 0)}</p>
            <Link href="/dashboard/progress#deposit" className="mt-2 inline-block text-[14px] font-semibold text-[var(--dash-accent)] hover:underline py-1">Керувати депозитом →</Link>
          </section>
        )}
      </div>

      <div role="tablist" aria-label="Розділи балансу" className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-1">
        {TABS.map(t => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold transition-colors ${tab === t.key ? 'bg-[var(--dash-accent)] text-white' : 'bg-white text-[var(--dash-text)] ring-1 ring-[var(--dash-border)] hover:ring-[var(--dash-accent)]'}`}>
            {t.label}{t.key === 'withdraw' && data && data.withdrawals.length > 0 ? ` · ${data.withdrawals.length}` : ''}
          </button>
        ))}
      </div>

      {notice && <p role="status" className="rounded-xl bg-emerald-50 text-emerald-800 text-[15px] p-4">{notice}</p>}
      {tab === 'history' && <HistoryTab isExecutor={isExecutor} />}
      {tab === 'withdraw' && data && (
        <div className="space-y-6">
          <Withdraw key={data.requisites} data={data} onDone={msg => { setNotice(msg); load(); }} />
          <WithdrawalsList rows={data.withdrawals_all ?? []} />
        </div>
      )}
      {tab === 'frozen' && <FrozenTab />}
      {tab === 'turnover' && <TurnoverTab isExecutor={isExecutor} />}
      {tab === 'act' && <ActTab />}
    </div>
  );
}
