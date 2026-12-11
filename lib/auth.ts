import { track } from '@/lib/analytics';
const MINIAPP_API = '/miniapp/api/v1';

const TOKEN_KEY = 'shpargalochka_access';
const REFRESH_KEY = 'shpargalochka_refresh';

export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshTokenValue(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(TOKEN_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  document.cookie = `has_token=1; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
}

export function clearTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  document.cookie = 'has_token=; path=/; max-age=0';
}

export interface TelegramLoginData {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  auth_date: number;
  hash: string;
}

export interface UserInfo {
  id: number;
  chat_id: string;
  name: string;
  login: string;
  is_executor: boolean;
  is_client: boolean;
  avatar: string | null;
  balance: string;
  bonus_balance: string;
  city: string;
  bio: string;
  /** Sign-in methods on the account. */
  email?: string | null;
  google_linked?: boolean;
  telegram_linked?: boolean;
}

export interface LoginConfig { email: boolean; google_client_id: string; telegram_bot_id?: string }

/** POST without a session (sign-in endpoints); throws the API's message. */
async function publicPost<T>(path: string, body: object): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${MINIAPP_API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || `HTTP ${res.status}`), { data: json });
  return json as T;
}

export async function getLoginConfig(): Promise<LoginConfig> {
  const res = await fetch(`${MINIAPP_API}/auth/config/`);
  return res.ok ? res.json() : { email: false, google_client_id: '', telegram_bot_id: '' };
}

export type SessionUser = { id: number; name: string; telegram_linked: boolean; empty: boolean };
type Session = { access: string; refresh: string; created: boolean; user: SessionUser };

export const requestEmailCode = (email: string, link = false) => publicPost('/auth/email/request/', { email, link });

export async function loginWithEmailCode(email: string, code: string): Promise<SessionUser> {
  const s = await publicPost<Session>('/auth/email/verify/', { email, code });
  setTokens(s.access, s.refresh);
  track(s.created ? 'sign_up' : 'login', { method: 'email' });
  return s.user;
}

export async function loginWithGoogle(credential: string): Promise<SessionUser> {
  const s = await publicPost<Session>('/auth/google/', { credential });
  setTokens(s.access, s.refresh);
  track(s.created ? 'sign_up' : 'login', { method: 'google' });
  return s.user;
}

/** Move this (empty, site-only) sign-in to the person's Telegram account and sign in there. */
export async function adoptIntoTelegram(data: TelegramLoginData): Promise<void> {
  const s = await publicPost<Session>('/auth/telegram/link/', { ...data, adopt: true });
  setTokens(s.access, s.refresh);
}

export const linkEmail = (email: string, code: string) => publicPost('/auth/email/link/', { email, code });
export const linkGoogle = (credential: string) => publicPost('/auth/google/', { credential, link: true });
export const linkTelegram = (data: TelegramLoginData) => publicPost('/auth/telegram/link/', data);

export async function loginWithTelegram(data: TelegramLoginData): Promise<UserInfo> {
  const res = await fetch(`${MINIAPP_API}/auth/telegram-login/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Login failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  const json = await res.json();
  setTokens(json.access, json.refresh);
  track('login', { method: 'telegram' });
  return json.user;
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = getRefreshTokenValue();
  if (!refresh) return null;

  try {
    const res = await fetch(`${MINIAPP_API}/auth/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    });
    if (!res.ok) {
      clearTokens();
      return null;
    }
    const json = await res.json();
    localStorage.setItem(TOKEN_KEY, json.access);
    return json.access;
  } catch {
    clearTokens();
    return null;
  }
}

export async function fetchAuth<T>(path: string, options: RequestInit = {}): Promise<T> {
  let token = getAccessToken();
  if (!token) throw new Error('Not authenticated');

  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  // A JSON string body without a type goes out as text/plain, which the API rejects (415).
  if (typeof options.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  let res = await fetch(`${MINIAPP_API}${path}`, { ...options, headers });

  if (res.status === 401) {
    const newToken = await refreshAccessToken();
    if (!newToken) throw new Error('Session expired');
    headers.set('Authorization', `Bearer ${newToken}`);
    res = await fetch(`${MINIAPP_API}${path}`, { ...options, headers });
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || err.detail || `HTTP ${res.status}`);
  }

  if (res.status === 204) return null as T; // e.g. DELETE
  return res.json();
}

export async function fetchMe(): Promise<UserInfo> {
  return fetchAuth<UserInfo>('/auth/me/');
}

export function buildWsUrl(path: string): string {
  const token = getAccessToken();
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const base = `${proto}//${window.location.host}/miniapp/ws`;
  return `${base}${path}?token=${token}`;
}
