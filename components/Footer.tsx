'use client';

import Link from 'next/link';
import { Logo } from './brand/Logo';
import { usePathname } from 'next/navigation';
import { lp, splitLocale, t, type Locale } from '@/lib/i18n';

/** The most searched work types: a footer link hub for people and crawlers alike. */
const POPULAR: { slug: string; uk: string; ru: string }[] = [
  { slug: 'course-works', uk: 'Курсові роботи', ru: 'Курсовые работы' },
  { slug: 'diploma-works', uk: 'Дипломні роботи', ru: 'Дипломные работы' },
  { slug: 'masters-works', uk: 'Магістерські роботи', ru: 'Магистерские работы' },
  { slug: 'essays', uk: 'Есе', ru: 'Эссе' },
  { slug: 'presentations', uk: 'Презентації', ru: 'Презентации' },
  { slug: 'reports', uk: 'Реферати', ru: 'Рефераты' },
  { slug: 'laboratory-works', uk: 'Лабораторні роботи', ru: 'Лабораторные работы' },
  { slug: 'control-works', uk: 'Контрольні роботи', ru: 'Контрольные работы' },
  { slug: 'practice-report', uk: 'Звіт з практики', ru: 'Отчёт по практике' },
];

const COPY: Record<Locale, { popular: string; platform: string; info: string; forAuthors: string; howItWorks: string; prices: string }> = {
  uk: { popular: 'Популярні послуги', platform: 'Платформа', info: 'Інформація', forAuthors: 'Стати автором', howItWorks: 'Як це працює', prices: 'Ціни' },
  ru: { popular: 'Популярные услуги', platform: 'Платформа', info: 'Информация', forAuthors: 'Стать автором', howItWorks: 'Как это работает', prices: 'Цены' },
};

export function Footer() {
  const pathname = usePathname();
  const { locale, path } = splitLocale(pathname);
  if (path.startsWith('/dashboard') || path.startsWith('/login')) return null;
  const d = t(locale);
  const c = COPY[locale];
  const platform = [
    { to: '/services', label: d.footer.allServices },
    { to: '/prices', label: c.prices },
    { to: '/how-it-works', label: c.howItWorks },
    { to: '/helpers', label: d.nav.experts },
    { to: '/reviews', label: d.nav.reviews },
    { to: '/blog', label: d.nav.blog },
    { to: '/authors', label: c.forAuthors },
  ];
  const info = [
    { to: '/about', label: d.footer.about },
    { to: '/contacts', label: d.footer.contacts },
    { to: '/privacy', label: d.footer.privacy },
    { to: '/terms', label: d.footer.terms },
  ];
  const link = 'inline-block py-1 text-sm hover:text-white transition-colors';

  return (
    <footer className="bg-gray-900 text-gray-300">
      <div className="max-w-6xl mx-auto px-4 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <Link href={lp(locale, '/')} className="flex items-center" aria-label={`Шпаргалочка — ${d.home}`}>
            <Logo size={32} tone="light" />
          </Link>
          <p className="mt-4 text-sm leading-relaxed text-gray-400">{d.footer.tagline}</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{c.popular}</h3>
          <ul className="space-y-1">
            {POPULAR.map(s => <li key={s.slug}><Link href={lp(locale, `/services/${s.slug}`)} className={link}>{s[locale]}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{c.platform}</h3>
          <ul className="space-y-1">
            {platform.map(l => <li key={l.to}><Link href={lp(locale, l.to)} className={link}>{l.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{c.info}</h3>
          <ul className="space-y-1">
            {info.map(l => <li key={l.to}><Link href={lp(locale, l.to)} className={link}>{l.label}</Link></li>)}
          </ul>
        </div>
      </div>
      <div className="border-t border-gray-800">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <span>&copy; 2026 Шпаргалочка. {d.footer.rights}</span>
          <div className="flex items-center gap-5">
            <a href="https://studservice.net" target="_blank" rel="noopener noreferrer" className="py-1 hover:text-white transition-colors">studservice.net</a>
            <a href="https://t.me/Shpargalochka_bot" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 py-1 hover:text-white transition-colors">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295l.213-3.053 5.56-5.023c.242-.213-.054-.334-.373-.121l-6.871 4.326-2.962-.924c-.643-.204-.657-.643.136-.953l11.57-4.461c.537-.194 1.006.131.832.942z" /></svg>
              Telegram-бот
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
