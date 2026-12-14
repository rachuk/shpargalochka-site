'use client';

import { useEffect, useRef } from 'react';
import type { TelegramLoginData } from '@/lib/auth';

type GoogleId = {
  initialize: (o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
};

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
    if (existing) { if (existing.dataset.loaded) resolve(); else existing.addEventListener('load', () => resolve()); return; }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => { s.dataset.loaded = '1'; resolve(); };
    s.onerror = () => reject(new Error('script'));
    document.head.appendChild(s);
  });
}

/** "Continue with Google" (Google Identity Services); gives an ID token to the callback. */
export function GoogleButton({ clientId, onCredential, text = 'continue_with', lang = 'uk' }: {
  clientId: string; onCredential: (credential: string) => void; text?: 'continue_with' | 'signin_with' | 'signup_with'; lang?: 'uk' | 'ru';
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;

  useEffect(() => {
    let alive = true;
    loadScript('https://accounts.google.com/gsi/client').then(() => {
      const google = (window as unknown as { google?: { accounts: { id: GoogleId } } }).google;
      if (!alive || !google || !ref.current) return;
      google.accounts.id.initialize({ client_id: clientId, callback: r => cb.current(r.credential) });
      google.accounts.id.renderButton(ref.current, {
        theme: 'outline', size: 'large', shape: 'pill', text, locale: lang, width: Math.min(ref.current.offsetWidth || 320, BUTTON_MAX),
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, [clientId, text, lang]);

  return <div ref={ref} className="flex justify-center h-10 w-full max-w-[400px] mx-auto" />;
}

/** Google's widest button; the Telegram button uses the same width and height. */
export const BUTTON_MAX = 400;

type TelegramLogin = { auth: (o: { bot_id: string; request_access?: string; lang?: string }, cb: (data: TelegramLoginData | false) => void) => void };

/** Telegram's own login popup from a button that matches the Google one (same size and shape). */
export function TelegramPopupButton({ botId, onAuth, label = 'Увійти через Telegram', lang = 'uk' }: { botId: string; onAuth: (data: TelegramLoginData) => void; label?: string; lang?: 'uk' | 'ru' }) {
  useEffect(() => { loadScript('https://telegram.org/js/telegram-widget.js?22').catch(() => {}); }, []);
  function open() {
    const tg = (window as unknown as { Telegram?: { Login?: TelegramLogin } }).Telegram;
    if (!tg?.Login) return;
    tg.Login.auth({ bot_id: botId, request_access: 'write', lang }, data => { if (data) onAuth(data); });
  }
  return (
    <button type="button" onClick={open}
      className="mx-auto flex h-10 w-full max-w-[400px] items-center justify-center gap-2.5 rounded-full bg-[#229ED9] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#1c8cc2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#229ED9]">
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.4 4.3L2.9 11.4c-1.3.5-1.2 1.2-.2 1.5l4.7 1.5 1.8 5.6c.2.6.4.8.9.8s.6-.2.9-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.5c.3-1.3-.5-1.8-1.3-1.5zM8.6 14.1l9.1-5.7c.4-.3.8-.1.5.2l-7.6 6.9-.3 3.3-1.7-4.7z" /></svg>
      {label}
    </button>
  );
}

/** The Telegram Login Widget (fallback); each mounted widget gets its own global callback. */
export function TelegramButton({ onAuth, size = 'large', botId, lang = 'uk' }: { onAuth: (data: TelegramLoginData) => void; size?: 'large' | 'medium'; botId?: string; lang?: 'uk' | 'ru' }) {
  if (botId) return <TelegramPopupButton botId={botId} onAuth={onAuth} lang={lang} label={lang === 'ru' ? 'Войти через Telegram' : 'Увійти через Telegram'} />;
  return <TelegramWidget onAuth={onAuth} size={size} />;
}

function TelegramWidget({ onAuth, size }: { onAuth: (data: TelegramLoginData) => void; size: 'large' | 'medium' }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onAuth);
  cb.current = onAuth;

  useEffect(() => {
    const name = `onTelegramAuth_${Math.random().toString(36).slice(2)}`;
    (window as unknown as Record<string, unknown>)[name] = (data: TelegramLoginData) => cb.current(data);
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-widget.js?22';
    s.setAttribute('data-telegram-login', 'Shpargalochka_bot');
    s.setAttribute('data-size', size);
    s.setAttribute('data-radius', '12');
    s.setAttribute('data-onauth', `${name}(user)`);
    s.setAttribute('data-request-access', 'write');
    s.async = true;
    if (ref.current) { ref.current.innerHTML = ''; ref.current.appendChild(s); }
    return () => { delete (window as unknown as Record<string, unknown>)[name]; };
  }, [size]);

  return <div ref={ref} className="flex justify-center min-h-[40px]" />;
}
