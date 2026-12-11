'use client';

import Link from 'next/link';
import { LogoMark } from '@/components/brand/Logo';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { fetchAuth } from '@/lib/auth';
import { NOTES_CHANGED, fetchNotifications, markAllRead, markRead, notifyTime, type NotificationItem } from '@/lib/notifications';
import type { ReactNode } from 'react';

type ActiveRole = 'customer' | 'executor';
const RoleContext = createContext<{ role: ActiveRole; toggle: () => void }>({ role: 'customer', toggle: () => {} });
export function useRole() { return useContext(RoleContext); }

const NAV_CUSTOMER = [
  { href: '/dashboard', label: 'Головна', exact: true },
  { href: '/dashboard/orders', label: 'Мої завдання' },
  { href: '/dashboard/experts', label: 'Експерти' },
];
const NAV_EXECUTOR = [
  { href: '/dashboard', label: 'Головна', exact: true },
  { href: '/dashboard/available', label: 'Біржа' },
  { href: '/dashboard/work', label: 'Мої замовлення' },
  { href: '/dashboard/bids', label: 'Мої заявки' },
  { href: '/dashboard/progress', label: 'Мої успіхи' },
];

const MOBILE_NAV_CUSTOMER = [
  { href: '/dashboard', label: 'Головна', icon: 'home' as const, exact: true },
  { href: '/dashboard/orders', label: 'Завдання', icon: 'orders' as const },
  { href: '/dashboard/experts', label: 'Експерти', icon: 'search' as const },
  { href: '/dashboard/chats', label: 'Чати', icon: 'chat' as const },
  { href: '/dashboard/profile', label: 'Профіль', icon: 'profile' as const },
];
const MOBILE_NAV_EXECUTOR = [
  { href: '/dashboard', label: 'Головна', icon: 'home' as const, exact: true },
  { href: '/dashboard/available', label: 'Біржа', icon: 'search' as const },
  { href: '/dashboard/work', label: 'Замовлення', icon: 'orders' as const },
  { href: '/dashboard/chats', label: 'Чати', icon: 'chat' as const },
  { href: '/dashboard/profile', label: 'Профіль', icon: 'profile' as const },
];

function MobileIcon({ name }: { name: 'home' | 'orders' | 'chat' | 'profile' | 'search' }) {
  const p = { className: 'w-5 h-5', fill: 'none', viewBox: '0 0 24 24', stroke: 'currentColor', strokeWidth: 1.5 };
  switch (name) {
    case 'home': return <svg {...p}><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" /></svg>;
    case 'orders': return <svg {...p}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>;
    case 'chat': return <svg {...p}><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" /></svg>;
    case 'profile': return <svg {...p}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>;
    case 'search': return <svg {...p}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" /></svg>;
  }
}

function DashboardShell({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [role, setRole] = useState<ActiveRole>('customer');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotes, setUnreadNotes] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    const saved = localStorage.getItem('shpargalochka_role') as ActiveRole | null;
    if (saved === 'executor' && user.is_executor) setRole('executor');
    else if (saved === 'customer') setRole('customer');
    else setRole(user.is_executor ? 'executor' : 'customer');
  }, [user]);

  const toggleRole = useCallback(() => {
    setRole(prev => {
      const next = prev === 'customer' ? 'executor' : 'customer';
      localStorage.setItem('shpargalochka_role', next);
      return next;
    });
  }, []);

  const pollUnread = useCallback(async () => {
    try {
      const data = await fetchAuth<{ total?: number; total_unread?: number }>('/chats/unread_active/');
      setUnreadCount(data?.total ?? data?.total_unread ?? 0);
    } catch { /* ignore */ }
  }, []);

  // The notification centre (bot/services/notify.py): every event for this person.
  const pollNotifications = useCallback(async () => {
    try {
      const data = await fetchNotifications(15);
      if (data) { setNotifications(data.results ?? []); setUnreadNotes(data.unread ?? 0); }
    } catch { /* ignore */ }
  }, []);

  const openNote = useCallback((n: NotificationItem) => {
    setNotifOpen(false);
    if (!n.read) {
      setNotifications(list => list.map(x => (x.id === n.id ? { ...x, read: true } : x)));
      setUnreadNotes(u => Math.max(0, u - 1));
      markRead([n.id]).catch(() => {});
    }
  }, []);

  const readAll = useCallback(() => {
    setNotifications(list => list.map(x => ({ ...x, read: true })));
    setUnreadNotes(0);
    markAllRead().catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    pollUnread();
    pollNotifications();
    const interval = setInterval(() => { pollUnread(); pollNotifications(); }, 30000);
    return () => clearInterval(interval);
  }, [user, pollUnread, pollNotifications]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => { setDropdownOpen(false); setNotifOpen(false); }, [pathname]);

  useEffect(() => {
    const refresh = () => { pollNotifications(); };
    window.addEventListener(NOTES_CHANGED, refresh);
    return () => window.removeEventListener(NOTES_CHANGED, refresh);
  }, [pollNotifications]);

  // Esc closes the profile menu and the notifications panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDropdownOpen(false); setNotifOpen(false); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--dash-bg)]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-3 border-[var(--dash-accent)] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-[var(--dash-text-muted)]">Завантаження...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--dash-bg)]">
        <p className="text-[var(--dash-text-muted)]">Перенаправлення...</p>
      </div>
    );
  }

  const isExecutorView = role === 'executor';
  const canSwitchRole = user.is_executor;
  const navItems = isExecutorView ? NAV_EXECUTOR : NAV_CUSTOMER;
  const mobileNavItems = isExecutorView ? MOBILE_NAV_EXECUTOR : MOBILE_NAV_CUSTOMER;
  const initials = (user.name || 'U').split(' ').filter(Boolean).map(w => Array.from(w)[0]).slice(0, 2).join('').toUpperCase();

  return (
    <RoleContext.Provider value={{ role, toggle: toggleRole }}>
    <div className="min-h-screen bg-[var(--dash-bg)] flex flex-col">
      {/* === HEADER (Author24-style) === */}
      <header className="bg-white border-b border-[var(--dash-border)] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto flex items-center h-14 px-4 md:px-6 gap-2">
          {/* Logo */}
          <Link href="/dashboard" className="flex items-center gap-2 text-[var(--dash-text)] no-underline shrink-0 mr-2">
            <LogoMark size={32} />
            <span className="font-[family-name:var(--font-heading)] font-extrabold text-[17px] tracking-[-0.02em] hidden sm:inline md:hidden lg:inline">Шпаргалочка</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-0.5 ml-2">
            {navItems.map(item => {
              const isActive = item.exact
                ? pathname === item.href
                : item.href === '/dashboard/orders'
                  ? pathname.startsWith('/dashboard/orders')
                  : pathname.startsWith(item.href);
              return (
                <Link key={item.href} href={item.href}
                  className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--dash-accent)] text-white'
                      : 'text-[var(--dash-text-muted)] hover:text-[var(--dash-text)] hover:bg-gray-100'
                  }`}>
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex-1" />

          {/* Create task CTA */}
          {!isExecutorView && (
            <Link href="/dashboard/orders/new" className="hidden md:inline-flex cab-btn cab-btn-primary !h-10 !px-4 !text-[13px]">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>
              {/* Tablets: the full label pushes the avatar off screen. */}
              <span className="lg:hidden">Створити</span><span className="hidden lg:inline">Створити завдання</span>
            </Link>
          )}

          {/* Chat icon */}
          <Link href="/dashboard/chats" aria-label={unreadCount ? `Чати, ${unreadCount} непрочитаних` : 'Чати'} className="hidden md:flex relative p-2 rounded-full hover:bg-gray-100 text-[var(--dash-text-muted)] transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" /></svg>
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">{unreadCount > 99 ? '99+' : unreadCount}</span>
            )}
          </Link>

          {/* Notifications bell */}
          <div className="relative" ref={notifRef}>
            <button onClick={() => setNotifOpen(v => !v)} aria-label={unreadNotes ? `Сповіщення, ${unreadNotes} нових` : 'Сповіщення'} aria-expanded={notifOpen} className="relative p-2 rounded-full hover:bg-gray-100 text-[var(--dash-text-muted)] transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" /></svg>
              {unreadNotes > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">{unreadNotes > 99 ? '99+' : unreadNotes}</span>
              )}
            </button>
            {notifOpen && (
              <div className="fixed left-3 right-3 top-[60px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-1 sm:w-[23rem] bg-white rounded-2xl border border-[var(--dash-border)] shadow-2xl z-50 animate-slide-up overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--dash-border)] flex items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-[var(--dash-text)]">Сповіщення</h3>
                  {unreadNotes > 0 && <button type="button" onClick={readAll} className="text-[12px] font-semibold text-[var(--dash-accent)] hover:underline">Прочитати всі</button>}
                </div>
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-[var(--dash-text-muted)]">Тут з’являтимуться відгуки, повідомлення й зміни у ваших замовленнях.</div>
                ) : (
                  <ul className="max-h-[22rem] overflow-y-auto divide-y divide-[var(--dash-border)]">
                    {notifications.map(n => (
                      <li key={n.id}>
                        <Link href={n.url || '/dashboard'} onClick={() => openNote(n)} className={`flex gap-3 px-4 py-3 hover:bg-[var(--dash-accent-bg)] transition-colors ${n.read ? '' : 'bg-[var(--dash-accent-bg)]/40'}`}>
                          <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-[var(--dash-accent)]'}`} aria-hidden="true" />
                          <span className="min-w-0">
                            <span className={`block text-sm text-[var(--dash-text)] line-clamp-2 ${n.read ? '' : 'font-semibold'}`}>{n.title}{n.count > 1 ? ` · ${n.count}` : ''}</span>
                            {n.body && <span className="block text-[13px] text-[var(--dash-text-muted)] line-clamp-2 mt-0.5">{n.body}</span>}
                            <span className="block text-[11px] text-[var(--dash-text-muted)] mt-1">{notifyTime(n.created_at)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="px-4 py-2.5 border-t border-[var(--dash-border)] flex justify-between text-[13px]">
                  <Link href="/dashboard/notifications" onClick={() => setNotifOpen(false)} className="font-semibold text-[var(--dash-accent)] hover:underline">Усі сповіщення</Link>
                  <Link href="/dashboard/settings" onClick={() => setNotifOpen(false)} className="text-[var(--dash-text-muted)] hover:underline">Налаштування</Link>
                </div>
              </div>
            )}
          </div>

          {/* Balance */}
          {/* Like A24's header: the balance is always one click from «Вивести». */}
          {user.balance != null && Number(user.balance) > 0 && (
            <Link href={isExecutorView ? '/dashboard/balance?tab=withdraw' : '/dashboard/balance'}
              className="hidden sm:flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm whitespace-nowrap hover:bg-[var(--dash-accent-bg)] transition-colors"
              title={isExecutorView ? 'Баланс · вивести гроші' : 'Баланс'}>
              <span className="font-semibold text-[var(--dash-text)]">{user.balance} ₴</span>
              {isExecutorView && <span className="text-[12px] font-semibold text-[var(--dash-accent)]">Вивести</span>}
            </Link>
          )}

          {/* Avatar dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button onClick={() => setDropdownOpen(v => !v)} aria-label="Меню профілю" aria-expanded={dropdownOpen} className="flex items-center gap-1.5 rounded-full hover:bg-gray-100 p-1 pr-1.5 transition-colors">
              {user.avatar ? (
                <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover ring-2 ring-[var(--dash-border)]" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[var(--dash-accent)] flex items-center justify-center text-white font-semibold text-xs">{initials}</div>
              )}
              <svg className={`w-3.5 h-3.5 text-[var(--dash-text-muted)] transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>
            </button>

            {dropdownOpen && (
              <div className="absolute right-0 top-full mt-1 w-56 bg-white rounded-2xl border border-[var(--dash-border)] shadow-2xl py-1 z-50 animate-slide-up">
                <div className="px-4 py-3 border-b border-[var(--dash-border)]">
                  <p className="text-sm font-semibold text-[var(--dash-text)] truncate">{user.name}</p>
                  <p className="text-[11px] text-[var(--dash-text-muted)]">{isExecutorView ? 'Експерт' : 'Замовник'}</p>
                </div>
                <Link href="/dashboard/profile" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                  <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>
                  Профіль
                </Link>
                <Link href="/dashboard/settings" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                  <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M10.3 4.3c.4-1.7 3-1.7 3.4 0a1.7 1.7 0 002.6 1.1c1.5-.9 3.3.8 2.4 2.4a1.7 1.7 0 001 2.5c1.8.4 1.8 3 0 3.4a1.7 1.7 0 00-1 2.6c.9 1.5-.9 3.3-2.4 2.4a1.7 1.7 0 00-2.6 1c-.4 1.8-3 1.8-3.4 0a1.7 1.7 0 00-2.5-1c-1.6.9-3.3-.9-2.4-2.4a1.7 1.7 0 00-1.1-2.6c-1.7-.4-1.7-3 0-3.4a1.7 1.7 0 001.1-2.5c-.9-1.6.8-3.3 2.4-2.4a1.7 1.7 0 002.5-1.1z" /><circle cx="12" cy="12" r="3" /></svg>
                  Налаштування
                </Link>
                <Link href="/dashboard/balance" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                  <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5A2.5 2.5 0 015.5 5h13A2.5 2.5 0 0121 7.5v9a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 16.5v-9zM16 12h2" /></svg>
                  Баланс
                </Link>
                {role === 'executor' && (
                  <Link href="/dashboard/progress" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                    <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM7 6H4a3 3 0 003 3M17 6h3a3 3 0 01-3 3" /></svg>
                    Мої успіхи
                  </Link>
                )}
                <Link href="/dashboard/referral" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                  <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3M12.75 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21C7.043 21 4.862 20.355 3 19.235z" /></svg>
                  Запросити друзів
                </Link>
                <a href="https://t.me/Shparg_admin" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                  <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><circle cx="12" cy="12" r="9" /><path strokeLinecap="round" strokeLinejoin="round" d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17h.01" /></svg>
                  Допомога
                </a>
                {canSwitchRole && (
                  <button onClick={() => { toggleRole(); setDropdownOpen(false); }} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                    <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" /></svg>
                    {isExecutorView ? 'Режим замовника' : 'Режим експерта'}
                  </button>
                )}
                {!canSwitchRole && (
                  <Link href="/authors" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--dash-text)] hover:bg-[var(--dash-accent-bg)] transition-colors">
                    <svg className="w-4 h-4 text-[var(--dash-text-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.15L12 6l7.74 4.15L12 14.3 4.26 10.15zM7 12v4.5c0 .8 2.2 2.5 5 2.5s5-1.7 5-2.5V12" /></svg>
                    Стати експертом
                  </Link>
                )}
                <div className="border-t border-[var(--dash-border)] mt-1 pt-1">
                  <button onClick={logout} className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" /></svg>
                    Вийти
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden flex border-t border-[var(--dash-border)] bg-white sticky bottom-0 z-30">
        {mobileNavItems.map(item => {
          const isActive = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const isChatTab = item.href === '/dashboard/chats';
          return (
            <Link key={item.href} href={item.href}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium relative transition-colors ${
                isActive ? 'text-[var(--dash-accent)]' : 'text-[var(--dash-text-muted)]'
              }`}>
              <div className="relative">
                <MobileIcon name={item.icon} />
                {isChatTab && unreadCount > 0 && (
                  <span className="absolute -top-1 -right-2.5 bg-red-500 text-white text-[8px] font-bold rounded-full min-w-[14px] h-3.5 flex items-center justify-center px-0.5">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
    </RoleContext.Provider>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <DashboardShell>{children}</DashboardShell>
    </AuthProvider>
  );
}
