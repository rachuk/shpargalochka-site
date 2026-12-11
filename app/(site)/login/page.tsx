'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Logo } from '@/components/brand/Logo';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { adoptIntoTelegram, clearTokens, getLoginConfig, loginWithEmailCode, loginWithGoogle, requestEmailCode, type LoginConfig, type SessionUser, type TelegramLoginData } from '@/lib/auth';
import { GoogleButton, TelegramButton } from '@/components/auth/LoginButtons';

function EmailLogin({ onDone }: { onDone: (u: SessionUser) => Promise<void> }) {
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
      setError(err instanceof Error ? err.message : 'Не вдалося надіслати код');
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
      setError(err instanceof Error ? err.message : 'Невірний код');
      setBusy(false);
    }
  }

  return !sent ? (
    <form onSubmit={send} className="space-y-3 text-left">
      <label htmlFor="login-email" className="block text-sm font-semibold text-[var(--dash-text)]">Пошта</label>
      <input id="login-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)}
        placeholder="name@gmail.com" className="cab-input w-full" />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || !email.includes('@')} className="cab-btn cab-btn-primary w-full">{busy ? 'Надсилаємо…' : 'Отримати код'}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="space-y-3 text-left">
      <p className="text-sm text-[var(--dash-text)]">Код надіслано на <strong>{email}</strong>. Він діє 15 хвилин.</p>
      <label htmlFor="login-code" className="block text-sm font-semibold text-[var(--dash-text)]">Код з листа</label>
      <input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code}
        onChange={e => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" className="cab-input w-full tracking-[0.4em] text-center text-lg" />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={busy || code.length !== 6} className="cab-btn cab-btn-primary w-full">{busy ? 'Входимо…' : 'Увійти'}</button>
      <div className="flex justify-between text-[13px]">
        <button type="button" onClick={() => { setSent(false); setCode(''); setError(''); }} className="text-[var(--dash-text-muted)] hover:underline">Інша пошта</button>
        <button type="button" onClick={() => send()} disabled={busy} className="font-semibold text-[var(--dash-accent)] hover:underline">Надіслати ще раз</button>
      </div>
    </form>
  );
}

function LoginForm() {
  const { user, isLoading, login, finishLogin } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [config, setConfig] = useState<LoginConfig | null>(null);
  // Signed in with Google/email into an empty account without Telegram: maybe a bot user.
  const [askTelegram, setAskTelegram] = useState(false);

  // Only paths on this site: "?next=https://…" or "//host" must not send people elsewhere.
  const rawNext = searchParams.get('next') || '';
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\') ? rawNext : '/dashboard';

  useEffect(() => {
    if (!isLoading && user) router.replace(next);
  }, [user, isLoading, router, next]);

  useEffect(() => { getLoginConfig().then(setConfig).catch(() => setConfig({ email: false, google_client_id: '' })); }, []);

  const run = useCallback(async (step: () => Promise<void>) => {
    setError('');
    setLoggingIn(true);
    try {
      await step();
      router.replace(next);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Помилка авторизації');
      setLoggingIn(false);
    }
  }, [router, next]);

  const onTelegram = useCallback((data: TelegramLoginData) => run(() => login(data)), [run, login]);
  const afterSignIn = useCallback(async (u: SessionUser) => {
    if (!u.telegram_linked && u.empty) { setAskTelegram(true); setLoggingIn(false); return; }
    await finishLogin();
    router.replace(next);
  }, [finishLogin, router, next]);
  const onGoogle = useCallback((credential: string) => {
    setError('');
    setLoggingIn(true);
    loginWithGoogle(credential).then(afterSignIn).catch((e: unknown) => { setError(e instanceof Error ? e.message : 'Помилка авторизації'); setLoggingIn(false); });
  }, [afterSignIn]);
  const onAdopt = useCallback((data: TelegramLoginData) => run(async () => { await adoptIntoTelegram(data); await finishLogin(); }), [run, finishLogin]);
  const asNewUser = useCallback(() => run(async () => { setAskTelegram(false); await finishLogin(); }), [run, finishLogin]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--dash-bg)] flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex flex-col justify-between w-[480px] bg-gradient-to-br from-[#134E4A] to-[#0F172A] p-10 text-white relative overflow-hidden shrink-0">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-64 h-64 rounded-full bg-[var(--dash-accent-light)] blur-3xl" />
          <div className="absolute bottom-10 right-10 w-80 h-80 rounded-full bg-[var(--dash-accent)] blur-3xl" />
        </div>

        <div className="relative">
          <Link href="/" className="flex items-center no-underline mb-16" aria-label="Шпаргалочка — на головну">
            <Logo size={40} tone="light" />
          </Link>

          {/* Decorative side panel: the page's one h1 is the sign-in heading. */}
          <p className="text-3xl font-bold leading-tight mb-4">
            Платформа для студентських<br />робіт від перевірених<br />виконавців
          </p>
          <p className="text-white/60 text-lg leading-relaxed">
            Створіть замовлення та отримайте<br />пропозиції від досвідчених авторів<br />вже через кілька хвилин
          </p>
        </div>

        <div className="relative space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-[var(--dash-accent-light)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Безпечні угоди</p>
              <p className="text-sm text-white/50">Гроші на рахунку до підтвердження якості</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Швидкий результат</p>
              <p className="text-sm text-white/50">Перші відгуки за 10 хвилин</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Перевірені автори</p>
              <p className="text-sm text-white/50">Рейтинг, відгуки та підтверджена кваліфікація</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right — Login form */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <Link href="/" className="lg:hidden flex items-center justify-center mb-10" aria-label="Шпаргалочка — на головну">
            <Logo size={40} />
          </Link>

          <div className="dash-card p-8 text-center">
            <div className="w-16 h-16 rounded-2xl bg-[var(--dash-accent-bg)] flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-[var(--dash-accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
              </svg>
            </div>

            <h1 className="text-2xl font-bold text-[var(--dash-text)] mb-2">Вхід або реєстрація</h1>
            <p className="text-[var(--dash-text-muted)] mb-7">Оберіть зручний спосіб. Якщо акаунта ще немає, ми його створимо.</p>

            {error && (
              <div role="alert" className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{error}</div>
            )}

            {askTelegram && !loggingIn ? (
              <div className="text-left space-y-4">
                <div className="rounded-2xl bg-[var(--dash-accent-bg)] p-4">
                  <p className="font-semibold text-[var(--dash-text)]">Ви вже користувалися ботом Шпаргалочки в Telegram?</p>
                  <p className="mt-1 text-sm leading-5 text-[var(--dash-text)]">
                    Тоді підтвердіть Telegram — увійдете у свій акаунт із замовленнями й балансом, а цей спосіб входу прив’яжеться до нього.
                  </p>
                </div>
                <TelegramButton onAuth={onAdopt} botId={config?.telegram_bot_id} />
                <button type="button" onClick={asNewUser} className="cab-btn cab-btn-soft w-full">Ні, створити новий акаунт</button>
                <button type="button" onClick={() => { clearTokens(); setAskTelegram(false); }} className="w-full text-[13px] text-[var(--dash-text-muted)] hover:underline">Увійти інакше</button>
              </div>
            ) : loggingIn ? (
              <div className="flex items-center justify-center gap-3 py-6">
                <div className="w-5 h-5 border-2 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
                <span className="text-[var(--dash-text-muted)] text-sm">Входимо...</span>
              </div>
            ) : (
              <div className="space-y-3">
                <TelegramButton onAuth={onTelegram} botId={config?.telegram_bot_id} />
                {config?.google_client_id && <GoogleButton clientId={config.google_client_id} onCredential={onGoogle} />}
                {config?.email && (
                  <>
                    <div className="flex items-center gap-3 py-2 text-[12px] text-[var(--dash-text-muted)]" aria-hidden="true">
                      <span className="h-px flex-1 bg-[var(--dash-border)]" />або поштою<span className="h-px flex-1 bg-[var(--dash-border)]" />
                    </div>
                    <EmailLogin onDone={afterSignIn} />
                  </>
                )}
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-[var(--dash-border)]">
              <p className="text-xs leading-5 text-[var(--dash-text-muted)]">
                Уже працюєте в боті? Входьте через Telegram — так у вас буде один акаунт з усіма замовленнями й балансом.
                Пошту чи Google потім можна прив’язати в налаштуваннях.
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-[var(--dash-text-muted)] mt-6">
            <Link href="/" className="hover:text-[var(--dash-text)] transition-colors">← На головну</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AuthProvider>
      <Suspense fallback={
        <div className="min-h-screen flex items-center justify-center bg-[var(--dash-bg)]">
          <div className="w-8 h-8 border-3 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
        </div>
      }>
        <LoginForm />
      </Suspense>
    </AuthProvider>
  );
}
