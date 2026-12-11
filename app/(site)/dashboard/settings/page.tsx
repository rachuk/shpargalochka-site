'use client';

import { useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth';
import { disablePush, enablePush, pushState, type Channel, type NotifySettings } from '@/lib/notifications';
import AccountLogins from '@/components/cabinet/AccountLogins';

const COLUMNS: { key: Channel; label: string }[] = [
  { key: 'push', label: 'У браузері' },
  { key: 'email', label: 'Пошта' },
  { key: 'telegram', label: 'Telegram' },
];

function Toggle({ on, disabled, label, onChange }: { on: boolean; disabled?: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative w-11 h-6 rounded-full transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${on ? 'bg-[var(--dash-accent)]' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : ''}`} />
    </button>
  );
}

export default function SettingsPage() {
  const [data, setData] = useState<NotifySettings | null>(null);
  const [error, setError] = useState('');
  const [push, setPush] = useState<'on' | 'off' | 'blocked' | 'unsupported' | null>(null);
  const [busyPush, setBusyPush] = useState(false);

  useEffect(() => {
    fetchAuth<NotifySettings>('/notifications/settings/').then(d => d && setData(d)).catch(e => setError(e.message));
    pushState().then(setPush).catch(() => setPush('unsupported'));
  }, []);

  async function change(group: string, channel: Channel, value: boolean) {
    if (!data) return;
    const before = data;
    const prefs = Object.fromEntries(data.groups.map(g => [g.key, { ...g.prefs, ...(g.key === group ? { [channel]: value } : {}) }]));
    setData({ ...data, groups: data.groups.map(g => (g.key === group ? { ...g, prefs: { ...g.prefs, [channel]: value } } : g)) });
    setError('');
    try {
      const fresh = await fetchAuth<NotifySettings>('/notifications/settings/', { method: 'POST', body: JSON.stringify({ prefs }) });
      if (fresh) setData(fresh);
    } catch (e: unknown) {
      setData(before);
      setError(e instanceof Error ? e.message : 'Не вдалося зберегти');
    }
  }

  async function togglePush() {
    if (!data) return;
    setBusyPush(true);
    setError('');
    try {
      if (push === 'on') { await disablePush(); setPush('off'); }
      else setPush(await enablePush(data.channels.push.public_key));
    } catch {
      setError('Не вдалося увімкнути сповіщення в цьому браузері');
    } finally {
      setBusyPush(false);
    }
  }

  const emailOk = !!data?.channels.email.available && !!data.channels.email.address;
  const tgOk = !!data?.channels.telegram.connected;

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="font-[family-name:var(--font-heading)] text-[32px] leading-10 font-bold text-[var(--dash-text)]">Налаштування</h1>
      {error && <p role="alert" className="rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}

      <section className="cab-card p-6 sm:p-7" aria-labelledby="push-h">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="min-w-0">
            <h2 id="push-h" className="font-semibold text-lg text-[var(--dash-text)]">Сповіщення в цьому браузері</h2>
            <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
              {push === 'on' ? 'Увімкнено: сповіщення приходять, навіть коли сайт закритий.'
                : push === 'blocked' ? 'Браузер заблокував сповіщення для сайту. Дозвольте їх у налаштуваннях сайту (значок замка біля адреси) і поверніться сюди.'
                : push === 'unsupported' ? 'Цей браузер не підтримує сповіщення. На iPhone додайте сайт на головний екран (Поділитися → На початковий екран).'
                : 'Отримуйте сповіщення про відгуки, повідомлення й замовлення, навіть коли сайт закритий.'}
            </p>
          </div>
          {data?.channels.push.available && (push === 'on' || push === 'off') && (
            <button type="button" onClick={togglePush} disabled={busyPush} className={`cab-btn shrink-0 sm:ml-auto ${push === 'on' ? 'cab-btn-soft' : 'cab-btn-primary'}`}>
              {busyPush ? 'Зачекайте…' : push === 'on' ? 'Вимкнути тут' : 'Увімкнути'}
            </button>
          )}
        </div>
      </section>

      <section className="cab-card overflow-hidden" aria-labelledby="matrix-h">
        <div className="px-6 sm:px-7 pt-6 pb-3">
          <h2 id="matrix-h" className="font-semibold text-lg text-[var(--dash-text)]">Що й куди надсилати</h2>
          <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">
            На сайті, у дзвіночку, сповіщення є завжди. Тут оберіть, куди ще їх дублювати.
          </p>
        </div>
        {!data ? <div className="px-6 pb-6"><div className="skeleton h-40 rounded-xl" /></div> : (<>
          {/* Phones: one card per event with its three switches. */}
          <ul className="sm:hidden divide-y divide-[var(--dash-border)] border-t border-[var(--dash-border)]">
            {data.groups.map(g => (
              <li key={g.key} className="px-6 py-4">
                <p className="text-[15px] font-medium text-[var(--dash-text)]">{g.title}{g.critical && <span className="ml-2 text-[11px] font-semibold text-amber-700 bg-amber-50 rounded-full px-2 py-0.5 align-middle">важливе</span>}</p>
                <p className="text-[13px] text-[var(--dash-text-muted)]">{g.hint}</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {COLUMNS.map(c => (
                    <div key={c.key} className="flex flex-col items-center gap-1.5 rounded-xl bg-slate-50 py-2.5">
                      <span className="text-[12px] text-[var(--dash-text-muted)]">{c.label}</span>
                      {c.key === 'push' ? <Toggle on={g.prefs.push} label={`${g.title}: у браузері`} disabled={!data.channels.push.available} onChange={v => change(g.key, 'push', v)} />
                        : c.key === 'email' ? <Toggle on={g.prefs.email && emailOk} label={`${g.title}: пошта`} disabled={!emailOk} onChange={v => change(g.key, 'email', v)} />
                        : !tgOk ? <span className="text-[12px] text-[var(--dash-text-muted)] h-6 leading-6">—</span>
                        : g.telegram_switchable ? <Toggle on={g.prefs.telegram} label={`${g.title}: Telegram`} onChange={v => change(g.key, 'telegram', v)} />
                        : <span className="text-[12px] text-[var(--dash-text-muted)] h-6 leading-6">завжди</span>}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left min-w-[560px]">
              <thead>
                <tr className="text-[12px] uppercase tracking-wide text-[var(--dash-text-muted)]">
                  <th className="px-6 sm:px-7 py-2 font-semibold">Подія</th>
                  {COLUMNS.map(c => <th key={c.key} className="px-3 py-2 font-semibold text-center w-28">{c.label}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--dash-border)]">
                {data.groups.map(g => (
                  <tr key={g.key}>
                    <td className="px-6 sm:px-7 py-4">
                      <p className="text-[15px] font-medium text-[var(--dash-text)]">{g.title}{g.critical && <span className="ml-2 text-[11px] font-semibold text-amber-700 bg-amber-50 rounded-full px-2 py-0.5 align-middle">важливе</span>}</p>
                      <p className="text-[13px] text-[var(--dash-text-muted)]">{g.hint}</p>
                    </td>
                    <td className="px-3 py-4 text-center">
                      <Toggle on={g.prefs.push} label={`${g.title}: у браузері`} disabled={!data.channels.push.available} onChange={v => change(g.key, 'push', v)} />
                    </td>
                    <td className="px-3 py-4 text-center">
                      <Toggle on={g.prefs.email && emailOk} label={`${g.title}: пошта`} disabled={!emailOk} onChange={v => change(g.key, 'email', v)} />
                    </td>
                    <td className="px-3 py-4 text-center">
                      {!tgOk ? <span className="text-[12px] text-[var(--dash-text-muted)]">—</span>
                        : g.telegram_switchable ? <Toggle on={g.prefs.telegram} label={`${g.title}: Telegram`} onChange={v => change(g.key, 'telegram', v)} />
                        : <span className="text-[12px] text-[var(--dash-text-muted)]" title="Приходить у робочий чат замовлення в боті">завжди</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)}
        {data && (
          <p className="px-6 sm:px-7 py-4 border-t border-[var(--dash-border)] text-[13px] text-[var(--dash-text-muted)]">
            {!data.channels.email.available ? 'Сповіщення поштою скоро з’являться.'
              : !emailOk ? 'Щоб отримувати листи, підтвердіть пошту в розділі «Вхід» нижче.'
              : `Листи приходять на ${data.channels.email.address}. Нові повідомлення в чатах — одним листом раз на кілька хвилин.`}
            {tgOk && ' «Завжди» в Telegram — це робочий чат замовлення в боті.'}
          </p>
        )}
      </section>

      <AccountLogins />
    </div>
  );
}
