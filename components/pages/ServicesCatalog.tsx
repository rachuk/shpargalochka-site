import type { Metadata } from 'next';
import Link from 'next/link';
import { getPopularServices, getWorkTypes } from '@/lib/api';
import QuickTask from '@/components/landing/QuickTask';
import { ServiceIcon } from '@/components/landing/ServiceIcon';
import { alternates, lp, type Locale } from '@/lib/i18n';

const T = {
  uk: {
    title: 'Послуги та ціни на студентські роботи',
    description: 'Курсові, дипломні, есе, презентації, лабораторні та ще 50 типів робіт від експертів з рейтингом. Ціни з реальних пропозицій, оплата після приймання.',
    h1: 'Послуги та ціни',
    lead: 'Оберіть тип роботи або одразу опишіть завдання — експерти, які на ньому спеціалізуються, запропонують ціну. Ціни «від» — з реальних пропозицій на платформі.',
    popular: 'Найпопулярніші', all: 'Усі типи робіт', experts: 'експертів', from: 'від',
    perks: [
      { t: 'Ви обираєте експерта', d: 'Порівнюйте рейтинг, відгуки, кількість робіт і ціну.' },
      { t: 'Оплата після приймання', d: 'Гроші заморожені на платформі до вашого рішення.' },
      { t: '10 днів на перевірку', d: 'Безкоштовні правки в межах завдання.' },
      { t: 'Повернення коштів', d: 'Якщо робота не відповідає завданню.' },
    ],
  },
  ru: {
    title: 'Услуги и цены на студенческие работы',
    description: 'Курсовые, дипломные, эссе, презентации, лабораторные и ещё 50 видов работ от экспертов с рейтингом. Цены из реальных предложений, оплата после приёмки.',
    h1: 'Услуги и цены',
    lead: 'Выберите вид работы или сразу опишите задание — эксперты, которые на нём специализируются, предложат цену. Цены «от» — из реальных предложений на платформе.',
    popular: 'Самые популярные', all: 'Все виды работ', experts: 'экспертов', from: 'от',
    perks: [
      { t: 'Вы выбираете эксперта', d: 'Сравнивайте рейтинг, отзывы, количество работ и цену.' },
      { t: 'Оплата после приёмки', d: 'Деньги заморожены на платформе до вашего решения.' },
      { t: '10 дней на проверку', d: 'Бесплатные правки в рамках задания.' },
      { t: 'Возврат средств', d: 'Если работа не соответствует заданию.' },
    ],
  },
};

export function catalogMetadata(locale: Locale): Metadata {
  return { title: T[locale].title, description: T[locale].description, alternates: alternates(locale, '/services') };
}

export default async function ServicesCatalog({ locale }: { locale: Locale }) {
  const t = T[locale];
  const [workTypes, popular] = await Promise.all([getWorkTypes().catch(() => []), getPopularServices(20).catch(() => [])]);
  const popularSlugs = new Set(popular.map(p => p.slug));
  const rest = workTypes.filter(w => !popularSlugs.has(w.slug));
  const name = (w: { name: string; name_ru?: string }) => (locale === 'ru' && w.name_ru ? w.name_ru : w.name);

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{t.h1}</h1>
      <p className="mt-3 max-w-3xl text-lg text-gray-600 leading-relaxed">{t.lead}</p>
      <div className="mt-6 max-w-2xl"><QuickTask tone="light" locale={locale} /></div>

      {popular.length > 0 && (
        <section className="mt-12" aria-labelledby="popular-h">
          <h2 id="popular-h" className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.popular}</h2>
          <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {popular.map(s => (
              <Link key={s.code} href={lp(locale, `/services/${s.slug}`)} className="group flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-gray-100 hover:ring-teal-300 hover:shadow-lg transition-all">
                <span className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><ServiceIcon slug={s.slug} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-gray-900 group-hover:text-teal-700">{name(s)}</span>
                  <span className="block text-[13px] text-gray-500">{s.experts} {t.experts}</span>
                </span>
                {s.price_from ? <span className="text-right shrink-0"><span className="block text-[12px] text-gray-400">{t.from}</span><span className="font-bold text-gray-900 whitespace-nowrap">{s.price_from.toLocaleString('uk-UA')} ₴</span></span> : null}
              </Link>
            ))}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mt-12" aria-labelledby="all-h">
          <h2 id="all-h" className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.all}</h2>
          <ul className="mt-5 grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-2">
            {rest.map(wt => (
              <li key={wt.id}><Link href={lp(locale, `/services/${wt.slug}`)} className="block py-1.5 text-[15px] text-gray-700 hover:text-teal-700 hover:underline">{name(wt)}</Link></li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {t.perks.map(b => (
          <div key={b.t} className="rounded-2xl bg-gray-50 p-5">
            <h3 className="font-semibold text-gray-900">{b.t}</h3>
            <p className="mt-1 text-sm text-gray-600">{b.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
