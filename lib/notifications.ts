import { fetchAuth } from './auth';

export interface NotificationItem {
  id: number;
  kind: string;
  group: string;
  title: string;
  body: string;
  url: string;
  count: number;
  read: boolean;
  created_at: string;
}

export interface NotificationList { results: NotificationItem[]; unread: number; has_more: boolean }

export type Channel = 'push' | 'email' | 'telegram';

export interface NotifyGroup {
  key: string;
  title: string;
  hint: string;
  critical: boolean;
  telegram_switchable: boolean;
  prefs: Record<Channel, boolean>;
}

export interface NotifySettings {
  groups: NotifyGroup[];
  channels: {
    push: { available: boolean; public_key: string; devices: number };
    email: { available: boolean; address: string | null };
    telegram: { connected: boolean };
  };
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const fetchNotifications = (limit = 20) => fetchAuth<NotificationList>(`/notifications/?limit=${limit}`);
/** The bell listens to this and re-reads its counter. */
export const NOTES_CHANGED = 'shpargalochka:notifications';
const changed = <T,>(p: Promise<T>) => p.then(r => { window.dispatchEvent(new Event(NOTES_CHANGED)); return r; });
export const markRead = (ids: number[]) => changed(fetchAuth('/notifications/read/', { method: 'POST', body: JSON.stringify({ ids }) }));
export const markAllRead = () => changed(fetchAuth('/notifications/read/', { method: 'POST', body: JSON.stringify({ all: true }) }));

function keyBytes(base64url: string): Uint8Array {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
}

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** This browser's push state: on, off, or blocked in the browser settings. */
export async function pushState(): Promise<'on' | 'off' | 'blocked' | 'unsupported'> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

export async function enablePush(publicKey: string): Promise<'on' | 'blocked'> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'blocked';
  const reg = await navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` });
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription())
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) as BufferSource });
  await fetchAuth('/notifications/push/', { method: 'POST', body: JSON.stringify(sub.toJSON()) });
  return 'on';
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetchAuth('/notifications/push/', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint, remove: true }) }).catch(() => {});
  await sub.unsubscribe();
}

export function notifyTime(iso: string): string {
  const d = new Date(iso);
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return 'щойно';
  if (mins < 60) return `${mins} хв тому`;
  if (mins < 24 * 60) return `${Math.floor(mins / 60)} год тому`;
  return d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}
