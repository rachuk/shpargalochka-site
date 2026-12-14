'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { track } from '@/lib/analytics';
import { fileName, fmtDateTime, plural, timeAgo, timeLeft, uah, type ExecTask } from '@/lib/cabinet';
import ExecutorWorkspace from './ExecutorWorkspace';
import { ClipIcon } from './Icons';
import OfferChat from './OfferChat';
import SideDrawer from './SideDrawer';

const WORK_STATES = ['confirming', 'in_work', 'guarantee', 'completed', 'refunded'];

function Meta({ task }: { task: ExecTask }) {
  return (
    <p className="mt-1 text-[14px] text-[var(--dash-text-muted)]">
      {[task.work_type, task.subject_name, task.deadline ? `здати до ${fmtDateTime(task.deadline)}` : null].filter(Boolean).join(' · ')}
    </p>
  );
}

/** An order seen by an executor: the exchange card with the offer form, or their workspace. */
export default function ExecutorOrderView({ initial, myId }: { initial: ExecTask; myId: number }) {
  const [task, setTask] = useState(initial);
  const state = task.raw_status ?? task.status;
  const mine = task.executor_id === myId;
  const onChanged = useCallback((t: ExecTask) => setTask(t), []);

  if (mine && WORK_STATES.includes(state)) {
    return (
      <div className="space-y-6">
        <header className="cab-card p-5 sm:p-6">
          <nav className="text-[13px] text-[var(--dash-text-muted)]"><Link href="/dashboard/work" className="inline-block py-1 hover:underline">Мої замовлення</Link> / №{task.id}</nav>
          <h1 className="mt-1 font-[family-name:var(--font-heading)] text-2xl sm:text-[28px] leading-tight font-bold text-[var(--dash-text)] break-words">{task.subject}</h1>
          <Meta task={task} />
          <Details task={task} />
        </header>
        <ExecutorWorkspace task={task} myId={myId} onChanged={onChanged} />
      </div>
    );
  }
  return <ExchangeOrder task={task} onChanged={onChanged} />;
}

function Details({ task }: { task: ExecTask }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button type="button" onClick={() => setOpen(v => !v)} aria-expanded={open} className="py-2 -my-2 text-sm font-semibold text-[var(--dash-accent)] hover:underline">
        {open ? 'Сховати опис завдання' : 'Опис завдання і файли'}
      </button>
      {open && (
        <div className="mt-3 rounded-2xl bg-slate-50 p-4 space-y-3">
          <p className="text-[15px] leading-[22px] text-[var(--dash-text)] whitespace-pre-wrap">{task.more || 'Опису немає'}</p>
          <Files task={task} />
        </div>
      )}
    </div>
  );
}

function Files({ task }: { task: ExecTask }) {
  if (!task.files?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {task.files.map(f => (
        <a key={f.id} href={f.file_url ?? undefined} target="_blank" rel="noopener noreferrer"
          className="cab-chip !h-9 max-w-full gap-1.5 hover:border-[var(--dash-accent)] hover:text-[var(--dash-accent)]"><ClipIcon /><span className="truncate">{fileName(f)}</span></a>
      ))}
    </div>
  );
}

function ExchangeOrder({ task, onChanged }: { task: ExecTask; onChanged: (t: ExecTask) => void }) {
  const state = task.raw_status ?? task.status;
  const offer = task.my_offer;
  const open = state === 'published' && !task.executor_id;
  const [chat, setChat] = useState(false);
  const closeChat = useCallback(() => setChat(false), []);

  return (
    <div className="space-y-6">
      <header className="cab-card p-5 sm:p-6">
        <nav className="text-[13px] text-[var(--dash-text-muted)]"><Link href="/dashboard/available" className="inline-block py-1 hover:underline">Біржа</Link> / №{task.id}</nav>
        <h1 className="mt-1 font-[family-name:var(--font-heading)] text-2xl sm:text-[28px] leading-tight font-bold text-[var(--dash-text)] break-words">{task.subject}</h1>
        <Meta task={task} />
        <p className="mt-2 flex flex-wrap gap-2 text-[13px]">
          <span className="cab-chip">{task.bids_count ? `${task.bids_count} ${plural(task.bids_count, 'заявка', 'заявки', 'заявок')}` : 'Ще без заявок'}</span>
          <span className="cab-chip">Опубліковано {timeAgo(task.date_add)}</span>
          {task.deadline && <span className="cab-chip">Залишилось {timeLeft(task.deadline)}</span>}
          {task.customer_stats?.invited_me && !offer && (
            <span className="cab-chip !border-[var(--dash-accent)] !bg-[var(--dash-accent-bg)] !text-[var(--dash-accent-hover)] font-semibold">Замовник запросив вас</span>
          )}
          {task.customer_stats && (
            task.customer_stats.worked_with_me
              ? <span className="cab-chip !border-amber-200 !bg-amber-50 !text-amber-800">Ви вже працювали з цим замовником</span>
              : <span className="cab-chip">{task.customer_stats.orders_done
                  ? `Замовник: ${task.customer_stats.orders_done} ${plural(task.customer_stats.orders_done, 'завершене завдання', 'завершені завдання', 'завершених завдань')}`
                  : 'Замовник новий на платформі'}</span>
          )}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <section className="cab-card p-5 sm:p-6 space-y-4 min-w-0">
          <h2 className="font-semibold text-lg text-[var(--dash-text)]">Опис завдання</h2>
          <p className="text-[15px] leading-[23px] text-[var(--dash-text)] whitespace-pre-wrap break-words">{task.more || 'Замовник не додав опису. Подайте заявку й уточніть деталі в чаті із замовником.'}</p>
          {task.files?.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[var(--dash-text)] mb-2">Файли замовника · {task.files.length}</h3>
              <Files task={task} />
            </div>
          )}
          {task.price && Number(task.price) > 0 && (
            <p className="text-[14px] text-[var(--dash-text-muted)]">Бюджет замовника: <strong className="text-[var(--dash-text)]">{uah(Number(task.price))}</strong></p>
          )}
        </section>

        <aside className="space-y-4">
          {offer?.declined ? (
            <section className="cab-card p-5 sm:p-6">
              <p className="font-semibold text-[var(--dash-text)]">Замовник відхилив вашу заявку</p>
              <p className="mt-1 text-[14px] text-[var(--dash-text-muted)]">Таке буває: подивіться інші завдання на біржі.</p>
              <Link href="/dashboard/available" className="cab-btn cab-btn-soft w-full mt-4">До біржі</Link>
            </section>
          ) : offer ? (
            <MyOfferCard task={task} onChanged={onChanged} onChat={() => setChat(true)} editable={open} />
          ) : open ? (
            <OfferForm task={task} onChanged={onChanged} />
          ) : (
            <section className="cab-card p-5 sm:p-6">
              <p className="font-semibold text-[var(--dash-text)]">Замовник уже обрав експерта</p>
              <Link href="/dashboard/available" className="cab-btn cab-btn-soft w-full mt-4">До біржі</Link>
            </section>
          )}
          <section className="cab-card p-5 text-[13px] leading-[19px] text-[var(--dash-text-muted)]">
            Замовник платить наперед: гроші заморожені на платформі, доки він не прийме роботу. Спілкуйтеся тут і не передавайте контакти — так угоду захищає гарантія.
          </section>
        </aside>
      </div>

      {offer && (
        <SideDrawer open={chat} onClose={closeChat} label="Чат із замовником" width={560}>
          <header className="pl-16 sm:pl-6 pr-6 py-4 border-b border-[var(--dash-border)]">
            <p className="font-semibold text-[var(--dash-text)]">Чат із замовником</p>
            <p className="text-[12px] text-[var(--dash-text-muted)] truncate">№{task.id} · {task.subject}</p>
          </header>
          <div className="flex-1 min-h-0">
            <OfferChat feedbackId={offer.id} myRole="executor"
              emptyText="Поставте замовнику питання про завдання: обсяг, вимоги, терміни." />
          </div>
        </SideDrawer>
      )}
    </div>
  );
}

function useQuote(price: string) {
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    setShown(null);
    if (!(Number(price) > 0)) return;
    const t = setTimeout(() => {
      fetchAuth<{ price_two: number }>(`/feedbacks/quote/?price_one=${encodeURIComponent(price)}`)
        .then(r => setShown(r?.price_two ?? null)).catch(() => {});
    }, 350);
    return () => clearTimeout(t);
  }, [price]);
  return shown;
}

function OfferForm({ task, onChanged }: { task: ExecTask; onChanged: (t: ExecTask) => void }) {
  const [price, setPrice] = useState('');
  const [text, setText] = useState('');
  const [negotiable, setNegotiable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const shown = useQuote(negotiable ? '' : price);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!negotiable && !(Number(price) > 0)) { setError('Вкажіть ціну або оберіть «Договірна»'); return; }
    setBusy(true);
    setError('');
    try {
      await fetchAuth('/feedbacks/', { method: 'POST', body: JSON.stringify({ task: task.id, price_one: negotiable ? 0 : price, question: text.trim() }) });
      track('offer_sent', { negotiable });
      const fresh = await fetchAuth<ExecTask>(`/tasks/${task.id}/`);
      if (fresh) onChanged(fresh);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не вдалося надіслати заявку');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="cab-card p-5 sm:p-6">
      <h2 className="font-semibold text-lg text-[var(--dash-text)]">Ваша заявка</h2>
      <label htmlFor="offer-price" className="mt-4 block text-[15px] font-semibold text-[var(--dash-text)]">Я зроблю за</label>
      <div className="relative mt-2">
        <input id="offer-price" inputMode="numeric" value={price} disabled={negotiable}
          onChange={e => setPrice(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} placeholder="Наприклад, 800"
          className="cab-input w-full pr-10" aria-describedby="offer-price-hint" />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" aria-hidden="true">₴</span>
      </div>
      <p id="offer-price-hint" className={`mt-1.5 text-[13px] ${negotiable ? 'text-amber-700' : 'text-[var(--dash-text-muted)]'}`} aria-live="polite">
        {negotiable ? 'Без ціни заявку майже не обирають. Краще назвіть орієнтовну: її можна змінити після розмови.' : shown ? `Замовник побачить: ${uah(shown)} — з комісією сервісу` : 'Сума, яку ви отримаєте. Комісію сервісу замовник сплачує зверху.'}
      </p>
      <label className="mt-3 flex items-center gap-2 text-[14px] text-[var(--dash-text)]">
        <input type="checkbox" checked={negotiable} onChange={e => setNegotiable(e.target.checked)} className="w-4 h-4 accent-[var(--dash-accent)]" />
        Договірна ціна
      </label>
      <label htmlFor="offer-text" className="mt-4 block text-[15px] font-semibold text-[var(--dash-text)]">Коментар замовнику</label>
      <textarea id="offer-text" value={text} onChange={e => setText(e.target.value)} rows={4} maxLength={1000}
        placeholder="Чому саме ви: досвід з цієї теми, як підійдете до роботи, коли зможете здати."
        className="mt-2 w-full rounded-xl border border-transparent bg-slate-50 px-4 py-3 text-[15px] leading-[22px] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] resize-y" />
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}{/ліміт|рівень|депозит|призупинено/i.test(error) && <> <Link href="/dashboard/progress" className="font-semibold underline">Як підняти ліміт →</Link></>}</p>}
      <button type="submit" disabled={busy} className="cab-btn cab-btn-primary w-full mt-4">{busy ? 'Надсилаємо…' : 'Подати заявку'}</button>
    </form>
  );
}

function MyOfferCard({ task, onChanged, onChat, editable }: { task: ExecTask; onChanged: (t: ExecTask) => void; onChat: () => void; editable: boolean }) {
  const offer = task.my_offer!;
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(offer.price_one ? String(offer.price_one) : '');
  const [text, setText] = useState(offer.question);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const shown = useQuote(editing ? price : '');

  async function save() {
    setBusy(true);
    setError('');
    try {
      await fetchAuth(`/feedbacks/${offer.id}/`, { method: 'PATCH', body: JSON.stringify({ price_one: price || 0, question: text.trim() }) });
      const fresh = await fetchAuth<ExecTask>(`/tasks/${task.id}/`);
      if (fresh) onChanged(fresh);
      setEditing(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не вдалося зберегти');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="cab-card p-5 sm:p-6 border-2 !border-[var(--color-brand-100)]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-lg text-[var(--dash-text)]">Ваша заявка</h2>
        <span className="text-[12px] font-semibold rounded-full bg-[var(--dash-accent-bg)] text-[var(--dash-accent-hover)] px-2.5 py-1">Чекає рішення</span>
      </div>
      {!editing ? (
        <>
          <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1.5 text-[15px]">
            <dt className="text-[var(--dash-text-muted)]">Ви отримаєте</dt>
            <dd className="text-right font-semibold text-[var(--dash-text)]">{offer.price_one ? uah(offer.price_one) : 'Договірна'}</dd>
            {offer.price_two ? <>
              <dt className="text-[var(--dash-text-muted)]">Замовник бачить</dt>
              <dd className="text-right text-[var(--dash-text)]">{uah(offer.price_two)}</dd>
            </> : null}
          </dl>
          {offer.question && <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[14px] leading-[20px] text-[var(--dash-text)] whitespace-pre-wrap">{offer.question}</p>}
          <p className="mt-3 text-[13px] text-[var(--dash-text-muted)]">Надіслано {timeAgo(offer.date_add)}. Коли замовник вас обере, ми повідомимо в Telegram.</p>
          <div className="mt-4 flex flex-col gap-2">
            <button type="button" onClick={onChat} className="cab-btn cab-btn-primary w-full">Написати замовнику</button>
            {editable && <button type="button" onClick={() => setEditing(true)} className="cab-btn cab-btn-soft w-full">Змінити ціну або коментар</button>}
          </div>
        </>
      ) : (
        <div className="mt-4">
          <label htmlFor="edit-price" className="block text-[15px] font-semibold text-[var(--dash-text)]">Я зроблю за</label>
          <div className="relative mt-2">
            <input id="edit-price" inputMode="numeric" value={price} onChange={e => setPrice(e.target.value.replace(/[^\d]/g, '').slice(0, 7))}
              placeholder="0 — договірна" className="cab-input w-full pr-10" />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted)]" aria-hidden="true">₴</span>
          </div>
          <p className="mt-1.5 text-[13px] text-[var(--dash-text-muted)]" aria-live="polite">{shown ? `Замовник побачить: ${uah(shown)}` : 'Порожнє поле — договірна ціна.'}</p>
          <label htmlFor="edit-text" className="mt-4 block text-[15px] font-semibold text-[var(--dash-text)]">Коментар</label>
          <textarea id="edit-text" value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={1000}
            className="mt-2 w-full rounded-xl border border-transparent bg-slate-50 px-4 py-3 text-[15px] focus:outline-none focus:bg-white focus:border-[var(--dash-accent)] resize-y" />
          {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}{/ліміт|рівень|депозит|призупинено/i.test(error) && <> <Link href="/dashboard/progress" className="font-semibold underline">Як підняти ліміт →</Link></>}</p>}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setEditing(false)} disabled={busy} className="cab-btn cab-btn-soft flex-1">Скасувати</button>
            <button type="button" onClick={save} disabled={busy} className="cab-btn cab-btn-primary flex-1">Зберегти</button>
          </div>
        </div>
      )}
    </section>
  );
}
