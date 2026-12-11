'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { fetchAuth } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { plural, uah } from '@/lib/cabinet';

/** GET /executor/progress/ (bot/services/executor_program.py: progress_payload). */
interface Progress {
  level: string; suspended: boolean; next: string | null;
  levels: { key: string; uk: string; done: number; rating: number | null; max_active: number; max_sum: number }[];
  to_next: { key: 'done' | 'rating' | 'clean'; have: number | null; need: number }[];
  stats: { done: number; refunded: number; reviews: number; rating: number | null; punctuality: number | null; weight_90: number; since: string | null };
  limits: { max_active: number; used_active: number; max_sum: number; used_sum: number; level_sum: number; deposit_bonus: number; protected_until: string | null };
  deposit: { balance: number; available_balance: number; required: number; multiplier: number; auto_withhold_rate: number; auto_withhold_cap: number;
    release: { id: number; amount: number | null; available_at: string; note: string } | null };
  penalties: { id: number; amount: number; held: number; due: number; status: string; type: string; task_id: number | null; apply_after: string; can_dispute: boolean }[];
  achievements: { key: string; title: string; how: string; progress: number; goal: number; earned: boolean }[];
  fee: { executor_fee_percent: number; withdraw_fee_percent: number | null };
  flags: { limits_mode: 'off' | 'shadow' | 'enforce'; deposit_enabled: boolean; auto_withhold: boolean; penalties_enabled: boolean };
}

const SECTIONS = [
  { id: 'level', label: 'Рівень і ліміти' },
  { id: 'deposit', label: 'Депозит' },
  { id: 'awards', label: 'Нагороди' },
  { id: 'fee', label: 'Комісія' },
  { id: 'faq', label: 'Питання' },
];

const PENALTY_STATUS: Record<string, string> = { hold: 'Заморожено · можна оскаржити', disputed: 'Оскаржено · чекає рішення', applied: 'Списано', cancelled: 'Скасовано' };

const dateUk = (iso: string) => new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });

function Meter({ label, used, max, money }: { label: string; used: number; max: number; money?: boolean }) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 100;
  const fmt = (n: number) => (money ? uah(n) : String(n));
  return (
    <div className="cab-card p-5 min-w-0">
      <p className="text-[13px] text-[var(--dash-text-muted)]">{label}</p>
      <p className="mt-1 font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)] tabular-nums">
        {fmt(used)} <span className="text-[15px] font-semibold text-[var(--dash-text-muted)]">з {fmt(max)}</span>
      </p>
      <div className="mt-3 h-2 rounded-full bg-[var(--dash-bg)] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${pct >= 100 ? 'bg-amber-500' : 'bg-[var(--dash-accent)]'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Badge({ a }: { a: Progress['achievements'][number] }) {
  const icons: Record<string, string> = {
    first_order: 'M5 13l4 4L19 7', ten_orders: 'M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z',
    fifty_orders: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM7 6H4a3 3 0 003 3M17 6h3a3 3 0 01-3 3',
    on_time: 'M12 7v5l3 2M12 21a9 9 0 110-18 9 9 0 010 18z', top_rated: 'M12 2l3 7h7l-5.5 4 2 7-6.5-4.5L5.5 20l2-7L2 9h7z',
    clean_record: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z', veteran: 'M8 2v3M16 2v3M3 9h18M5 5h14v15H5z',
  };
  return (
    <li className={`cab-card p-4 flex gap-3 items-start ${a.earned ? '' : 'opacity-90'}`}>
      <span className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center ${a.earned ? 'bg-amber-100 text-amber-600' : 'bg-[var(--dash-bg)] text-[var(--dash-text-muted)]'}`} aria-hidden="true">
        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={icons[a.key] ?? icons.first_order} /></svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-[var(--dash-text)]">{a.title} {a.earned && <span className="ml-1 text-[12px] font-semibold text-emerald-700">✓ отримано</span>}</p>
        <p className="text-[13px] leading-[18px] text-[var(--dash-text-muted)]">{a.how}</p>
        {!a.earned && (
          <div className="mt-2 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-[var(--dash-bg)] overflow-hidden"><div className="h-full bg-[var(--dash-accent)]" style={{ width: `${Math.round((a.progress / a.goal) * 100)}%` }} /></div>
            <span className="text-[12px] tabular-nums text-[var(--dash-text-muted)]">{a.progress}/{a.goal}</span>
          </div>
        )}
      </div>
    </li>
  );
}

export default function ProgressPage() {
  const { user } = useAuth();
  const backFromCard = useSearchParams().get('deposit') === '1';
  const [p, setP] = useState<Progress | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(backFromCard ? 'Оплату отримано — депозит оновиться за хвилину.' : '');
  const [amount, setAmount] = useState('');
  const [releaseAmount, setReleaseAmount] = useState('');
  const [dispute, setDispute] = useState<{ id: number; text: string } | null>(null);

  const load = useCallback(() => fetchAuth<Progress>('/executor/progress/')
    .then(d => (Array.isArray(d?.levels) && d?.limits ? setP(d) : setError('Не вдалося завантажити дані. Оновіть сторінку.')))
    .catch(e => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  async function act(path: string, body: object, done: string) {
    setBusy(true);
    setError('');
    try {
      const res = await fetchAuth<Progress & { payment_url?: string }>(path, { method: 'POST', body: JSON.stringify(body) });
      if (res?.payment_url) { window.location.href = res.payment_url; return; }
      if (res?.level) setP(res);
      setNotice(done);
      setAmount('');
      setReleaseAmount('');
      setDispute(null);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Помилка');
    } finally {
      setBusy(false);
    }
  }

  if (error && !p) return <div className="cab-card p-6 text-[15px] text-[var(--dash-text)]">{error === 'Розділ доступний виконавцям' ? 'Цей розділ — для експертів. Перемкніться в режим експерта або станьте експертом на сторінці «Стати експертом».' : error}</div>;
  if (!p) return <div className="space-y-4">{[0, 1, 2].map(i => <div key={i} className="skeleton h-32 rounded-[var(--cab-card-radius)]" />)}</div>;

  const idx = p.levels.findIndex(l => l.key === p.level);
  const lvl = p.levels[idx];
  const next = p.next ? p.levels.find(l => l.key === p.next) : null;
  const firstName = (user?.name || '').split(' ')[0];
  const shadow = p.flags.limits_mode !== 'enforce';
  const pctToNext = next ? Math.min(99, Math.round((Math.min(p.stats.done, next.done) / Math.max(1, next.done)) * 100)) : 100;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Left column, like A24 «Мои успехи»: section menu and a level card. */}
      <aside className="space-y-4 lg:sticky lg:top-24 self-start">
        <nav className="cab-card p-3 hidden lg:block" aria-label="Розділи">
          <p className="px-3 pt-2 pb-1 font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--dash-text)]">Мої успіхи</p>
          {SECTIONS.map(s => <a key={s.id} href={`#${s.id}`} className="block rounded-xl px-3 py-2.5 text-[15px] text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)]">{s.label}</a>)}
        </nav>
        <div className="cab-card p-5">
          <p className="text-[15px] font-semibold text-[var(--dash-text)]">{firstName ? `Привіт, ${firstName}!` : 'Ваш рівень'}</p>
          <p className="mt-2 text-[13px] text-[var(--dash-text-muted)]">Ваш рівень <span className="font-semibold text-[var(--dash-text)]">{lvl.uk}</span></p>
          <div className="mt-2 h-2.5 rounded-full bg-[var(--dash-bg)] overflow-hidden"><div className="h-full rounded-full bg-[var(--dash-accent)]" style={{ width: `${next ? pctToNext : 100}%` }} /></div>
          <p className="mt-2 text-[12px] text-[var(--dash-text-muted)]">{next ? `До рівня «${next.uk}»` : 'Максимальний рівень'}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {p.achievements.filter(a => a.earned).map(a => <span key={a.key} className="rounded-full bg-amber-50 text-amber-700 px-2.5 py-1 text-[12px] font-semibold">{a.title}</span>)}
            {p.achievements.every(a => !a.earned) && <span className="text-[12px] text-[var(--dash-text-muted)]">Перші нагороди — після першого зданого замовлення</span>}
          </div>
        </div>
      </aside>

      <div className="space-y-6 min-w-0">
        {notice && <div role="status" className="rounded-2xl p-4 border border-emerald-200 bg-emerald-50 text-emerald-800 text-[15px]">{notice}</div>}
        {error && <div role="alert" className="rounded-2xl p-4 border border-red-200 bg-red-50 text-red-700 text-[15px]">{error}</div>}
        {p.suspended && <div className="rounded-2xl p-4 border border-red-200 bg-red-50 text-red-800 text-[15px]">Акаунт призупинено через порушення за останні 90 днів: нові заявки недоступні. Напишіть у підтримку, щоб розібратися.</div>}

        {/* Level */}
        <section id="level" className="cab-card p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="font-[family-name:var(--font-heading)] text-[26px] leading-8 font-bold text-[var(--dash-text)]">Ваш рівень: {lvl.uk}</h1>
              <p className="mt-1 text-[15px] text-[var(--dash-text-muted)] max-w-xl">Рівень визначає, скільки замовлень ви можете вести одночасно і на яку суму. Він росте зі зданими замовленнями й рейтингом.</p>
            </div>
            {p.stats.rating != null && (
              <p className="text-right"><span className="font-[family-name:var(--font-heading)] text-3xl font-bold text-[var(--dash-text)]">{p.stats.rating.toFixed(1)}</span><span className="text-amber-500 text-2xl"> ★</span>
                <span className="block text-[12px] text-[var(--dash-text-muted)]">{p.stats.reviews} {plural(p.stats.reviews, 'оцінка', 'оцінки', 'оцінок')}</span></p>
            )}
          </div>
          {shadow && (
            <p className="mt-4 rounded-xl bg-[var(--dash-accent-bg)] px-4 py-3 text-[14px] text-[var(--dash-text)]">Це попередній перегляд нових правил: ліміти поки рахуються, але нікого не обмежують. Ми попередимо заздалегідь, перш ніж вони запрацюють.</p>
          )}
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <Meter label="Активні замовлення" used={p.limits.used_active} max={p.limits.max_active} />
            <Meter label="Сума активних замовлень" used={p.limits.used_sum} max={p.limits.max_sum} money />
          </div>
          <p className="mt-3 text-[13px] text-[var(--dash-text-muted)]">
            Ліміт суми: {uah(p.limits.level_sum)} за рівень{p.limits.deposit_bonus > 0 ? ` + ${uah(p.limits.deposit_bonus)} за депозит` : ''}.
            Замовлення на перевірці в замовника в ліміт не входять.
            {p.limits.protected_until && ` До ${dateUk(p.limits.protected_until)} діє ваш попередній ліміт — за реальним навантаженням.`}
          </p>

          {/* All levels, like the A24 path */}
          <ol className="mt-6 grid grid-cols-4 gap-2" aria-label="Усі рівні">
            {p.levels.map((l, i) => (
              <li key={l.key} className="text-center min-w-0">
                <span className={`mx-auto w-11 h-11 sm:w-12 sm:h-12 rounded-2xl rotate-45 flex items-center justify-center ${i < idx ? 'bg-[var(--dash-accent)] text-white' : i === idx ? 'bg-[var(--dash-accent)] text-white ring-4 ring-[var(--dash-accent-bg)]' : 'bg-[var(--dash-bg)] text-[var(--dash-text-muted)]'}`}>
                  <span className="-rotate-45 font-bold">{i + 1}</span>
                </span>
                <p className={`mt-3 text-[12px] sm:text-[14px] leading-tight font-semibold break-words ${i === idx ? 'text-[var(--dash-accent)]' : 'text-[var(--dash-text)]'}`}>{l.uk}</p>
                <p className="text-[12px] text-[var(--dash-text-muted)]">{l.max_active} {plural(l.max_active, 'замовлення', 'замовлення', 'замовлень')}</p>
                <p className="text-[12px] text-[var(--dash-text-muted)]">до {uah(l.max_sum)}</p>
              </li>
            ))}
          </ol>
          {next ? (
            <div className="mt-6 rounded-2xl border border-[var(--dash-border)] p-4 sm:p-5">
              <p className="font-semibold text-[var(--dash-text)]">До рівня «{next.uk}» залишилось:</p>
              <ul className="mt-2 space-y-1.5 text-[15px] text-[var(--dash-text)]">
                {p.to_next.map(r => (
                  <li key={r.key} className="flex gap-2">
                    <span className="text-[var(--dash-accent)]" aria-hidden="true">•</span>
                    {r.key === 'done' && <span>ще {r.need - (r.have ?? 0)} {plural(r.need - (r.have ?? 0), 'здане замовлення', 'здані замовлення', 'зданих замовлень')} (зараз {r.have})</span>}
                    {r.key === 'rating' && <span>рейтинг від {String(r.need).replace('.', ',')} (зараз {r.have != null ? String(r.have).replace('.', ',') : 'ще немає оцінок'})</span>}
                    {r.key === 'clean' && <span>90 днів без серйозних порушень</span>}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] text-[var(--dash-text-muted)]">Рівень підвищується автоматично, щойно умови виконано.</p>
            </div>
          ) : (
            <p className="mt-6 rounded-2xl bg-emerald-50 p-4 text-[15px] text-emerald-800">Вітаємо, у вас максимальний рівень. Головне — здавати роботу якісно й вчасно, щоб замовники поверталися.</p>
          )}
        </section>

        {/* Deposit */}
        <section id="deposit" className="cab-card p-5 sm:p-6 scroll-mt-24">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">Депозит</h2>
              <p className="mt-1 text-[15px] text-[var(--dash-text-muted)] max-w-xl">Ваші гроші, заморожені як гарантія. Кожна гривня депозиту додає {p.deposit.multiplier} ₴ до ліміту суми активних замовлень. Депозит повертається, коли ви йдете.</p>
            </div>
            <p className="text-right"><span className="font-[family-name:var(--font-heading)] text-3xl font-bold text-[var(--dash-text)] tabular-nums">{uah(p.deposit.balance)}</span>
              <span className="block text-[12px] text-[var(--dash-text-muted)]">+{uah(p.deposit.balance * p.deposit.multiplier)} до ліміту</span></p>
          </div>
          {!p.flags.deposit_enabled ? (
            <p className="mt-4 rounded-xl bg-[var(--dash-bg)] px-4 py-3 text-[14px] text-[var(--dash-text)]">Депозит запрацює незабаром. Поповнити його можна буде з балансу без комісії або карткою; новачкам 20% кожної виплати автоматично йтиме в депозит, доки він не досягне {uah(p.deposit.auto_withhold_cap)}.</p>
          ) : (
            <div className="mt-5 grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
              <form className="rounded-2xl border border-[var(--dash-border)] p-4" onSubmit={e => { e.preventDefault(); act('/executor/deposit/from-balance/', { amount }, 'Депозит поповнено з балансу.'); }}>
                <label htmlFor="dep-amount" className="font-semibold text-[var(--dash-text)]">Поповнити депозит</label>
                <p className="text-[13px] text-[var(--dash-text-muted)]">На балансі доступно {uah(p.deposit.available_balance)}</p>
                <input id="dep-amount" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value.replace(/[^\d]/g, ''))} placeholder="Сума, ₴" className="cab-input mt-3 w-full" />
                <div className="mt-3 flex flex-col sm:flex-row gap-2">
                  <button type="submit" disabled={busy || !amount} className="cab-btn cab-btn-primary sm:flex-1">З балансу, без комісії</button>
                  <button type="button" disabled={busy || !amount} onClick={() => act('/executor/deposit/card/', { amount }, '')} className="cab-btn cab-btn-soft sm:flex-1">Карткою</button>
                </div>
                {p.flags.auto_withhold && <p className="mt-3 text-[13px] text-[var(--dash-text-muted)]">Новачкам {Math.round(p.deposit.auto_withhold_rate * 100)}% кожної виплати автоматично йде в депозит, доки він менший за {uah(p.deposit.auto_withhold_cap)}.</p>}
              </form>
              <div className="rounded-2xl border border-[var(--dash-border)] p-4">
                <p className="font-semibold text-[var(--dash-text)]">Повернути депозит</p>
                {p.deposit.release ? (
                  <>
                    <p className="mt-1 text-[14px] text-[var(--dash-text)]">Запит створено: {p.deposit.release.amount != null ? uah(p.deposit.release.amount) : 'увесь депозит'} повернеться на баланс {new Date(p.deposit.release.available_at) <= new Date() ? 'найближчим часом' : dateUk(p.deposit.release.available_at)}.</p>
                    {p.deposit.release.note && <p className="mt-1 text-[13px] text-amber-700">{p.deposit.release.note}</p>}
                    <button type="button" disabled={busy} onClick={() => act('/executor/deposit/release/', { cancel: true }, 'Запит на повернення скасовано.')} className="cab-btn cab-btn-soft mt-3">Скасувати запит</button>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-[13px] text-[var(--dash-text-muted)]">Частину — одразу, якщо вона не потрібна для ваших активних замовлень{p.deposit.required > 0 ? ` (зараз потрібно ${uah(p.deposit.required)})` : ''}. Увесь — через 14 днів після останнього замовлення, коли немає активних замовлень і спорів.</p>
                    <input inputMode="numeric" value={releaseAmount} onChange={e => setReleaseAmount(e.target.value.replace(/[^\d]/g, ''))} placeholder="Сума (порожньо — увесь)" aria-label="Сума повернення" className="cab-input mt-3 w-full" />
                    <button type="button" disabled={busy || p.deposit.balance <= 0} onClick={() => act('/executor/deposit/release/', releaseAmount ? { amount: releaseAmount } : {}, 'Запит на повернення прийнято.')} className="cab-btn cab-btn-outline mt-3 w-full">Повернути на баланс</button>
                  </>
                )}
              </div>
            </div>
          )}

          {p.penalties.length > 0 && (
            <div className="mt-6">
              <h3 className="font-semibold text-[var(--dash-text)]">Штрафи</h3>
              <ul className="mt-3 divide-y divide-[var(--dash-border)] rounded-2xl border border-[var(--dash-border)]">
                {p.penalties.map(x => (
                  <li key={x.id} className="p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-[var(--dash-text)]">{uah(x.amount)} · {x.type}{x.task_id ? <> · <Link href={`/dashboard/orders/${x.task_id}`} className="text-[var(--dash-accent)] hover:underline">№{x.task_id}</Link></> : null}</p>
                      <span className="text-[13px] text-[var(--dash-text-muted)]">{PENALTY_STATUS[x.status] ?? x.status}</span>
                    </div>
                    {x.due > 0 && x.status !== 'cancelled' && <p className="text-[13px] text-amber-700">{uah(x.due)} утримається з наступних виплат: депозиту не вистачило.</p>}
                    {x.can_dispute && (dispute?.id === x.id ? (
                      <form className="mt-3" onSubmit={e => { e.preventDefault(); act(`/executor/penalties/${x.id}/dispute/`, { text: dispute.text }, 'Оскарження надіслано адміністратору.'); }}>
                        <textarea value={dispute.text} onChange={e => setDispute({ id: x.id, text: e.target.value })} rows={3} className="cab-input w-full" placeholder="Чому ви не згодні: що сталося із замовленням" aria-label="Текст оскарження" />
                        <button type="submit" disabled={busy} className="cab-btn cab-btn-primary mt-2">Надіслати оскарження</button>
                      </form>
                    ) : (
                      <button type="button" onClick={() => setDispute({ id: x.id, text: '' })} className="mt-2 text-sm font-semibold text-[var(--dash-accent)] hover:underline py-1">Оскаржити до {dateUk(x.apply_after)}</button>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Awards */}
        <section id="awards" className="scroll-mt-24">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">Нагороди</h2>
          <p className="mt-1 text-[15px] text-[var(--dash-text-muted)]">Їх бачать замовники у вашому профілі. Виконуйте замовлення вчасно й без порушень — і вони з’являться.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">{p.achievements.map(a => <Badge key={a.key} a={a} />)}</ul>
        </section>

        {/* Fee */}
        <section id="fee" className="cab-card p-5 sm:p-6 scroll-mt-24">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">Комісія</h2>
          <p className="mt-2 text-[15px] text-[var(--dash-text)]">Ви отримуєте свою ціну повністю: сервісний збір платить замовник зверху, і він уже врахований у ціні, яку бачить замовник.</p>
          {p.fee.withdraw_fee_percent != null && <p className="mt-2 text-[15px] text-[var(--dash-text-muted)]">При виведенні на картку — комісія {String(p.fee.withdraw_fee_percent).replace('.', ',')}%.</p>}
        </section>

        {/* FAQ */}
        <section id="faq" className="cab-card divide-y divide-[var(--dash-border)] scroll-mt-24">
          {[
            ['Як підвищити рівень?', 'Здавайте замовлення без порушень: перше здане замовлення робить вас «Перевіреним», 5 зданих і рейтинг від 4,3 — «Досвідченим», 15 і рейтинг від 4,5 — «Профі». Рівень змінюється автоматично.'],
            ['Навіщо депозит?', 'Він піднімає ліміт суми активних замовлень: кожна гривня депозиту додає 2 ₴ до ліміту. Це ваші гроші — вони не витрачаються і повертаються, коли ви йдете.'],
            ['Коли можна забрати депозит?', 'Частину — будь-коли, якщо вона не потрібна для ваших активних замовлень. Увесь — через 14 днів після останнього завершеного замовлення, коли немає активних замовлень, замовлень на перевірці й відкритих спорів.'],
            ['Що буде за порушення?', 'Сума ваг порушень за 90 днів від 20 знижує рівень на один, від 40 — призупиняє акаунт до рішення адміністратора. За підтверджене порушення (не здав роботу, зрив дедлайну, неякісна робота) з депозиту списується штраф: половина — замовнику як компенсація. Штраф можна оскаржити протягом 3 днів.'],
          ].map(([q, a]) => (
            <details key={q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none flex items-start justify-between gap-4 font-semibold text-[var(--dash-text)]">{q}<span className="mt-1 shrink-0 text-[var(--dash-accent)] group-open:rotate-45 transition-transform" aria-hidden="true">+</span></summary>
              <p className="mt-2 text-[15px] leading-6 text-[var(--dash-text-muted)]">{a}</p>
            </details>
          ))}
        </section>
      </div>
    </div>
  );
}
