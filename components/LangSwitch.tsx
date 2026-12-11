'use client';

import { usePathname } from 'next/navigation';
import { hasTranslation, lp, splitLocale, t } from '@/lib/i18n';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Link to the same page in the other language. A plain <a>: the two languages have
 *  separate root layouts, so the switch is a full page load anyway. */
export function LangSwitch({ className = '' }: { className?: string }) {
  const pathname = usePathname();
  const { locale, path } = splitLocale(pathname);
  if (!hasTranslation(path)) return null;
  const other = locale === 'uk' ? 'ru' : 'uk';
  return (
    <a href={`${BASE}${lp(other, path)}`} hrefLang={other} lang={other} title={t(locale).switchLabel}
      className={`text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors ${className}`}>
      {other === 'ru' ? 'RU' : 'UA'}
    </a>
  );
}
