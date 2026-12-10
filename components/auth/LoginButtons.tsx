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
export function GoogleButton({ clientId, onCredential, text = 'continue_with' }: {
  clientId: string; onCredential: (credential: string) => void; text?: 'continue_with' | 'signin_with' | 'signup_with';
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
        theme: 'outline', size: 'large', shape: 'pill', text, locale: 'uk', width: Math.min(ref.current.offsetWidth || 320, 400),
      });
    }).catch(() => {});
    return () => { alive = false; };
  }, [clientId, text]);

  return <div ref={ref} className="flex justify-center min-h-[44px] w-full" />;
}

/** The Telegram Login Widget; each mounted widget gets its own global callback. */
export function TelegramButton({ onAuth, size = 'large' }: { onAuth: (data: TelegramLoginData) => void; size?: 'large' | 'medium' }) {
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
