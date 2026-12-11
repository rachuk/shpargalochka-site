/**
 * Two languages on the public site: Ukrainian at the root, Russian under /ru.
 * The cabinet (/dashboard, /login) is Ukrainian only for now.
 */
export type Locale = 'uk' | 'ru';
export const LOCALES: Locale[] = ['uk', 'ru'];
export const SITE = 'https://shpargalochka.org.ua';

/** Public path in a language: lp('ru', '/services') → '/ru/services'. Pages that exist
 *  only in Ukrainian (the cabinet, sign-in, author sign-up) keep their Ukrainian path. */
export function lp(locale: Locale, path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (locale === 'uk' || !hasTranslation(p)) return p;
  return p === '/' ? '/ru' : `/ru${p}`;
}

/** The language of a path and the path without the language prefix. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  if (pathname === '/ru' || pathname.startsWith('/ru/')) return { locale: 'ru', path: pathname.slice(3) || '/' };
  return { locale: 'uk', path: pathname || '/' };
}

/** Pages that exist in both languages (the cabinet does not). */
export function hasTranslation(path: string): boolean {
  return !/^\/(dashboard|login|authors)(\/|$|\?|#)/.test(path);
}

/** Canonical and hreflang alternates for Next metadata; the path is language-neutral. */
export function alternates(locale: Locale, path: string) {
  return {
    canonical: `${SITE}${lp(locale, path)}`,
    languages: {
      'uk-UA': `${SITE}${lp('uk', path)}`,
      'ru-UA': `${SITE}${lp('ru', path)}`,
      'x-default': `${SITE}${lp('uk', path)}`,
    },
  };
}

export const OG_LOCALE: Record<Locale, string> = { uk: 'uk_UA', ru: 'ru_RU' };

const UAH = { uk: '₴', ru: '₴' };

export function priceFrom(locale: Locale, value: number | null | undefined): string {
  if (!value) return '';
  const n = Math.round(value).toLocaleString('uk-UA').replace(/ /g, ' ');
  return locale === 'uk' ? `від ${n} ${UAH.uk}` : `от ${n} ${UAH.ru}`;
}

/** Shared interface words. Page texts live in content/ and in the page components. */
export const DICT = {
  uk: {
    brand: 'Шпаргалочка',
    nav: { services: 'Послуги', how: 'Як це працює', prices: 'Ціни', reviews: 'Відгуки', experts: 'Експерти', blog: 'Блог', becomeAuthor: 'Стати автором' },
    login: 'Увійти',
    order: 'Створити завдання',
    orderShort: 'Замовити',
    home: 'Головна',
    langName: 'Українська',
    switchTo: 'Русский',
    switchLabel: 'Читать на русском',
    menu: 'Меню',
    footer: {
      services: 'Послуги', company: 'Компанія', help: 'Допомога',
      about: 'Про нас', contacts: 'Контакти', terms: 'Умови використання', privacy: 'Політика конфіденційності',
      allServices: 'Усі послуги', tagline: 'Платформа, де студенти обирають експерта за рейтингом, відгуками та ціною.',
      rights: 'Усі права захищено.',
    },
  },
  ru: {
    brand: 'Шпаргалочка',
    nav: { services: 'Услуги', how: 'Как это работает', prices: 'Цены', reviews: 'Отзывы', experts: 'Эксперты', blog: 'Блог', becomeAuthor: 'Стать автором' },
    login: 'Войти',
    order: 'Создать задание',
    orderShort: 'Заказать',
    home: 'Главная',
    langName: 'Русский',
    switchTo: 'Українська',
    switchLabel: 'Читати українською',
    menu: 'Меню',
    footer: {
      services: 'Услуги', company: 'Компания', help: 'Помощь',
      about: 'О нас', contacts: 'Контакты', terms: 'Условия использования', privacy: 'Политика конфиденциальности',
      allServices: 'Все услуги', tagline: 'Платформа, где студенты выбирают эксперта по рейтингу, отзывам и цене.',
      rights: 'Все права защищены.',
    },
  },
} as const;

export type Dict = (typeof DICT)[Locale];
export const t = (locale: Locale) => DICT[locale];
