'use client';

import { useCallback, useEffect, useState } from 'react';
import { adoptIntoTelegram, getLoginConfig, linkEmail, linkGoogle, linkTelegram, requestEmailCode, type LoginConfig, type TelegramLoginData } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { GoogleButton, TelegramButton } from '@/components/auth/LoginButtons';

function Row({ title, status, children }: { title: string; status: string | null; children?: React.ReactNode }) {
  return (
    <div className="py-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="min-w-0 sm:w-56">
        <p className="text-[15px] font-medium text-[var(--dash-text)]">{title}</p>
        <p className={`text-[13px] ${status ? 'text-emerald-700' : 'text-[var(--dash-text-muted)]'}`}>{status ?? 'Не прив’язано'}</p>
      </div>
      <div className="sm:ml-auto w-full sm:w-auto sm:min-w-[280px]">{children}</div>
    </div>
  );
}

/** Ways to sign in to this account: Telegram, Google, email. Each is added here. */
export default function AccountLogins() {
  const { user, refreshUser } = useAuth();
  const [config, setConfig] = useState<LoginConfig | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { getLoginConfig().then(setConfig).catch(() => {}); }, []);

  const done = useCallback(async (text: string) => { await refreshUser(); setNotice(text); setError(''); }, [refreshUser]);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : 'Не вдалося');

  const [adopt, setAdopt] = useState<TelegramLoginData | null>(null);
  const onTelegram = useCallback((data: TelegramLoginData) => {
    linkTelegram(data).then(() => done('Telegram прив’язано. Тепер можна входити й через бота.')).catch((e: Error & { data?: { can_adopt?: boolean } }) => {
      if (e.data?.can_adopt) { setAdopt(data); setError(''); } else fail(e);
    });
  }, [done]);
  async function moveToTelegram() {
    if (!adopt) return;
    try {
      await adoptIntoTelegram(adopt);
      window.location.reload();
    } catch (e) { fail(e); }
  }
  const onGoogle = useCallback((credential: string) => {
    linkGoogle(credential).then(() => done('Google прив’язано.')).catch(fail);
  }, [done]);

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { await requestEmailCode(email.trim(), true); setSent(true); } catch (err) { fail(err); } finally { setBusy(false); }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await linkEmail(email.trim(), code.trim()); setSent(false); setCode(''); await done('Пошту підтверджено.'); } catch (err) { fail(err); } finally { setBusy(false); }
  }

  if (!user) return null;
  return (
    <section className="cab-card p-6 sm:p-7" aria-labelledby="logins-h">
      <h2 id="logins-h" className="font-semibold text-lg text-[var(--dash-text)]">Вхід</h2>
      <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)]">Способи входу в цей акаунт. Прив’яжіть кілька — і ви не втратите доступ, якщо один стане недоступним.</p>
      {(error || notice) && <p role={error ? 'alert' : 'status'} className={`mt-4 rounded-xl px-4 py-3 text-sm ${error ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{error || notice}</p>}
      <div className="mt-2 divide-y divide-[var(--dash-border)]">
        <Row title="Telegram" status={user.telegram_linked ? (user.login ? `@${user.login}` : 'Прив’язано') : null}>
          {!user.telegram_linked && !adopt && <TelegramButton onAuth={onTelegram} size="medium" botId={config?.telegram_bot_id} />}
          {adopt && (
            <div className="rounded-xl bg-[var(--dash-accent-bg)] p-3 text-sm text-[var(--dash-text)]">
              <p>Цей Telegram уже має акаунт у боті. Перейти в нього й перенести туди вхід з цього акаунта?</p>
              <div className="mt-2 flex gap-2">
                <button type="button" onClick={moveToTelegram} className="cab-btn cab-btn-primary !h-9">Перейти й перенести</button>
                <button type="button" onClick={() => setAdopt(null)} className="cab-btn cab-btn-soft !h-9">Скасувати</button>
              </div>
            </div>
          )}
        </Row>
        {config?.google_client_id && (
          <Row title="Google" status={user.google_linked ? 'Прив’язано' : null}>
            {!user.google_linked && <GoogleButton clientId={config.google_client_id} onCredential={onGoogle} text="signin_with" />}
          </Row>
        )}
        {config?.email && (
          <Row title="Пошта" status={user.email ?? null}>
            {!sent ? (
              <form onSubmit={sendCode} className="flex gap-2">
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} aria-label="Пошта"
                  placeholder={user.email ? 'Інша адреса' : 'name@gmail.com'} className="cab-input flex-1 min-w-0" />
                <button type="submit" disabled={busy || !email.includes('@')} className="cab-btn cab-btn-soft shrink-0">{user.email ? 'Змінити' : 'Додати'}</button>
              </form>
            ) : (
              <form onSubmit={confirm} className="flex gap-2">
                <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} aria-label="Код з листа"
                  onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Код з листа" className="cab-input flex-1 min-w-0 tracking-widest" />
                <button type="submit" disabled={busy || code.length !== 6} className="cab-btn cab-btn-primary shrink-0">Підтвердити</button>
              </form>
            )}
          </Row>
        )}
      </div>
      {!config?.email && !config?.google_client_id && (
        <p className="mt-2 text-[13px] text-[var(--dash-text-muted)]">Вхід через Google і поштою скоро з’явиться.</p>
      )}
    </section>
  );
}
