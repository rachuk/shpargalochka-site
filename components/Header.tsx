'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Logo } from './brand/Logo';
import { usePathname } from 'next/navigation';
import { LangSwitch } from './LangSwitch';
import { lp, splitLocale, t } from '@/lib/i18n';

export function Header() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { locale, path } = splitLocale(pathname);

  if (path.startsWith('/dashboard') || path.startsWith('/login')) return null;
  const d = t(locale);
  const nav = [
    { to: '/services', label: d.nav.services },
    { to: '/prices', label: d.nav.prices },
    { to: '/helpers', label: d.nav.experts },
    { to: '/reviews', label: d.nav.reviews },
    { to: '/blog', label: d.nav.blog },
  ];

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-gray-100">
      <div className="max-w-6xl mx-auto px-4 flex items-center justify-between h-16">
        <Link href={lp(locale, '/')} className="flex items-center" aria-label={`Шпаргалочка — ${d.home}`}>
          <Logo size={34} />
        </Link>
        <nav className="hidden lg:flex items-center gap-6">
          {nav.map(n => (
            <Link key={n.to} href={lp(locale, n.to)}
              className={`text-sm font-medium transition-colors ${path.startsWith(n.to) ? 'text-teal-700' : 'text-gray-600 hover:text-gray-900'}`}>
              {n.label}
            </Link>
          ))}
          <LangSwitch />
          <Link href="/login"
            className="border border-teal-200 hover:border-teal-300 text-teal-700 px-4 py-2 rounded-xl text-sm font-semibold transition-colors">
            {d.login}
          </Link>
          <Link href="/dashboard/orders/new"
            className="bg-teal-700 hover:bg-teal-800 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors shadow-sm shadow-teal-200">
            {d.order}
          </Link>
        </nav>
        <div className="lg:hidden flex items-center gap-2">
          <LangSwitch className="px-2 py-2" />
          <button onClick={() => setOpen(!open)} className="p-2" aria-label={d.menu} aria-expanded={open}>
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {open ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                     : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden border-t border-gray-100 bg-white px-4 pb-4">
          {nav.map(n => (
            <Link key={n.to} href={lp(locale, n.to)} onClick={() => setOpen(false)}
              className="block py-2.5 text-sm font-medium text-gray-700 hover:text-teal-700">{n.label}</Link>
          ))}
          <Link href={lp(locale, '/authors')} onClick={() => setOpen(false)}
            className="block py-2.5 text-sm font-medium text-gray-700 hover:text-teal-700">{d.nav.becomeAuthor}</Link>
          <Link href="/login" onClick={() => setOpen(false)}
            className="block mt-3 text-center border border-teal-200 text-teal-700 px-5 py-2.5 rounded-xl text-sm font-semibold">
            {d.login}
          </Link>
          <Link href="/dashboard/orders/new" onClick={() => setOpen(false)}
            className="block mt-2 text-center bg-teal-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold">
            {d.order}
          </Link>
        </div>
      )}
    </header>
  );
}
