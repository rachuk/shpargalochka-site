'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { adoptIntoTelegram, clearTokens, getLoginConfig, loginWithEmailCode, loginWithGoogle, requestEmailCode, type LoginConfig, type SessionUser, type TelegramLoginData } from '@/lib/auth';
import { GoogleButton, TelegramButton } from '@/components/auth/LoginButtons';

type Lang = 'uk' | 'ru';

const COPY = {
  uk: {
    email: 'Пошта', getCode: 'Отримати код', sending: 'Надсилаємо…', sendFail: 'Не вдалося надіслати код', sentTo: 'Код надіслано на', valid: 'Він діє 15 хвилин. Листа немає — гляньте в «Спам».',
    code: 'Код з листа', badCode: 'Невірний код', enter: 'Увійти', entering: 'Входимо…', other: 'Інша пошта', again: 'Надіслати ще раз',
    orEmail: 'або поштою', authError: 'Помилка авторизації',
    askTitle: 'Ви вже користувалися ботом Шпаргалочки в Telegram?',
    askText: 'Тоді підтвердіть Telegram — увійдете у свій акаунт із замовленнями й балансом, а цей спосіб входу прив’яжеться до нього.',
    newAccount: 'Ні, створити новий акаунт', otherWay: 'Увійти інакше',
  },
  ru: {
    email: 'Почта', getCode: 'Получить код', sending: 'Отправляем…', sendFail: 'Не удалось отправить код', sentTo: 'Код отправлен на', valid: 'Он действует 15 минут. Письма нет — загляните в «Спам».',
    code: 'Код из письма', badCode: 'Неверный код', enter: 'Войти', entering: 'Входим…', other: 'Другая почта', again: 'Отправить ещё раз',
    orEmail: 'или по почте', authError: 'Ошибка авторизации',
    askTitle: 'Вы уже пользовались ботом Шпаргалочки в Telegram?',
    askText: 'Тогда подтвердите Telegram — войдёте в свой аккаунт с заказами и балансом, а этот способ входа привяжется к нему.',
    newAccount: 'Нет, создать новый аккаунт', otherWay: 'Войти иначе',
  },
} as const;

function EmailLogin({ lang, onDone }: { lang: Lang; onDone: (u: SessionUser) => Promise<void> }) {
  const c = COPY[lang];
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      await requestEmailCode(email.trim());
      setSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : c.sendFail);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onDone(await loginWithEmailCode(email.trim(), code.trim()));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : c.badCode);
      setBusy(false);
    }
  }

  return !sent ? (
    <form onSubmit={send} className="space-y-3 text-left">
      <label htmlFor="login-email" className="block text-sm font-semibold text-[var(--dash-text)]">{c.email}</label>
      <input id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}
        placeholder="name@gmail.com" className="cab-input w-full" />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !email.includes('@')} className="cab-btn cab-btn-primary w-full">{busy ? c.sending : c.getCode}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-3 text-left">
      <p className="text-sm text-[var(--dash-text)]">{c.sentTo} <strong>{email}</strong>. {c.valid}</p>
      <label htmlFor="login-code" className="block text-sm font-semibold text-[var(--dash-text)]">{c.code}</label>
      <input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} autoFocus
        onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" className="cab-input w-full tracking-[0.4em] text-center text-lg" />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || code.length !== 6} className="cab-btn cab-btn-primary w-full">{busy ? c.entering : c.enter}</button>
      <div className="flex justify-between text-[13px]">
        <button type="button" onClick={() => { setSent(false); setCode(''); setError(''); }} className="text-[var(--dash-text-muted)] hover:underline">{c.other}</button>
        <button type="button" onClick={() => send()} disabled={busy} className="font-semibold text-[var(--dash-accent)] hover:underline">{c.again}</button>
      </div>
    </form>
  );
}

/**
 * Telegram, Google and email code. `onDone` runs once the session is ready.
 * `askTelegram`: after Google/email into an empty account, offer to move into the bot account
 * (on /login). The order form leaves that question out: it stands between a person and their order.
 */
export default function SignInPanel({ lang = 'uk', askTelegram: ask = true, onDone }: { lang?: Lang; askTelegram?: boolean; onDone: () => void | Promise<void> }) {
  const c = COPY[lang];
  const { login, finishLogin } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [config, setConfig] = useState<LoginConfig | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => { getLoginConfig().then(setConfig).catch(() => setConfig({ email: false, google_client_id: '' })); }, []);

  const run = useCallback(async (step: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await step();
      await onDone();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : c.authError);
      setBusy(false);
    }
  }, [onDone, c.authError]);

  const afterSignIn = useCallback(async (u: SessionUser) => {
    if (ask && !u.telegram_linked && u.empty) { setAsking(true); setBusy(false); return; }
    await finishLogin();
    await onDone();
  }, [ask, finishLogin, onDone]);
  const onTelegram = useCallback((data: TelegramLoginData) => run(() => login(data)), [run, login]);
  const onGoogle = useCallback((credential: string) => {
    setError('');
    setBusy(true);
    loginWithGoogle(credential).then(afterSignIn).catch((e: unknown) => { setError(e instanceof Error ? e.message : c.authError); setBusy(false); });
  }, [afterSignIn, c.authError]);
  const onAdopt = useCallback((data: TelegramLoginData) => run(async () => { await adoptIntoTelegram(data); await finishLogin(); }), [run, finishLogin]);
  const asNewUser = useCallback(() => run(async () => { setAsking(false); await finishLogin(); }), [run, finishLogin]);

  return (
    <>
      {error && <div role="alert" className="mb-5 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>}
      {asking && !busy ? (
        <div className="text-left space-y-4">
          <div className="rounded-2xl bg-[var(--dash-accent-bg)] p-4">
            <p className="font-semibold text-[var(--dash-text)]">{c.askTitle}</p>
            <p className="mt-1 text-sm leading-5 text-[var(--dash-text)]">{c.askText}</p>
          </div>
          <TelegramButton onAuth={onAdopt} botId={config?.telegram_bot_id} lang={lang} />
          <button type="button" onClick={asNewUser} className="cab-btn cab-btn-soft w-full">{c.newAccount}</button>
          <button type="button" onClick={() => { clearTokens(); setAsking(false); }} className="w-full text-[13px] text-[var(--dash-text-muted)] hover:underline">{c.otherWay}</button>
        </div>
      ) : busy ? (
        <div className="flex items-center justify-center gap-3 py-6">
          <div className="w-5 h-5 border-2 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
          <span className="text-[var(--dash-text-muted)] text-sm">{c.entering}</span>
        </div>
      ) : (
        <div className="space-y-3">
          <TelegramButton onAuth={onTelegram} botId={config?.telegram_bot_id} lang={lang} />
          {config?.google_client_id && <GoogleButton clientId={config.google_client_id} onCredential={onGoogle} lang={lang} />}
          {config?.email && (
            <>
              <div className="flex items-center gap-3 py-2 text-[12px] text-[var(--dash-text-muted)]" aria-hidden="true">
                <span className="h-px flex-1 bg-[var(--dash-border)]" />{c.orEmail}<span className="h-px flex-1 bg-[var(--dash-border)]" />
              </div>
              <EmailLogin lang={lang} onDone={afterSignIn} />
            </>
          )}
        </div>
      )}
    </>
  );
}
