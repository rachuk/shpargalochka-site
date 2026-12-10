'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Logo } from './brand/Logo';
import { usePathname } from 'next/navigation';

const NAV = [
  { to: '/services', label: 'Послуги' },
  { to: '/#how', label: 'Як це працює' },
  { to: '/reviews', label: 'Відгуки' },
  { to: '/blog', label: 'Блог' },
  { to: '/authors', label: 'Стати автором' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  if (pathname.startsWith('/dashboard') || pathname.startsWith('/login')) return null;

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 flex items-center justify-between h-16">
        <Link href="/" className="flex items-center" aria-label="Шпаргалочка — на головну">
          <Logo size={34} />
        </Link>
        <nav className="hidden md:flex items-center gap-6">
          {NAV.map(n => (
            <Link key={n.to} href={n.to}
              className={`text-sm font-medium transition-colors ${!n.to.includes('#') && pathname.startsWith(n.to) ? 'text-teal-700' : 'text-gray-600 hover:text-gray-900'}`}>
              {n.label}
            </Link>
          ))}
          <Link href="/login"
            className="border border-teal-200 hover:border-teal-300 text-teal-700 px-4 py-2 rounded-xl text-sm font-semibold transition-colors">
            Увійти
          </Link>
          <Link href="/dashboard/orders/new"
            className="bg-teal-700 hover:bg-teal-800 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm shadow-teal-200">
            Замовити роботу
          </Link>
        </nav>
        <button onClick={() => setOpen(!open)} className="md:hidden p-2" aria-label={open ? 'Закрити меню' : 'Меню'} aria-expanded={open}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {open ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                   : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
          </svg>
        </button>
      </div>
      {open && (
        <div className="md:hidden border-t border-gray-100 bg-white px-4 pb-4">
          {NAV.map(n => (
            <Link key={n.to} href={n.to} onClick={() => setOpen(false)}
              className="block py-2.5 text-sm font-medium text-gray-700 hover:text-teal-700">{n.label}</Link>
          ))}
          <Link href="/login" onClick={() => setOpen(false)}
            className="block mt-3 text-center border border-teal-200 text-teal-700 px-5 py-2.5 rounded-xl text-sm font-semibold">
            Увійти
          </Link>
          <Link href="/dashboard/orders/new" onClick={() => setOpen(false)}
            className="block mt-2 text-center bg-teal-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold">
            Замовити роботу
          </Link>
        </div>
      )}
    </header>
  );
}
