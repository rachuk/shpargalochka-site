import type { Metadata } from 'next';
import Link from 'next/link';
import { getPopularServices, getWorkTypes } from '@/lib/api';
import QuickTask from '@/components/landing/QuickTask';
import { ServiceIcon } from '@/components/landing/ServiceIcon';

export const metadata: Metadata = {
  alternates: { canonical: '/services' },
  title: 'Послуги та ціни на студентські роботи',
  description: 'Курсові, дипломні, реферати, контрольні та ще 50+ типів робіт від експертів з рейтингом. Реальні ціни «від» за пропозиціями на платформі, оплата після приймання роботи.',
};

export default async function ServicesPage() {
  const [workTypes, popular] = await Promise.all([getWorkTypes().catch(() => []), getPopularServices(20).catch(() => [])]);
  const popularSlugs = new Set(popular.map(p => p.slug));
  const rest = workTypes.filter(w => !popularSlugs.has(w.slug));

  return (
    <div className="max-w-6xl mx-auto px-4 py-12">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">Послуги та ціни</h1>
      <p className="mt-3 max-w-3xl text-lg text-gray-600 leading-relaxed">
        Оберіть тип роботи або одразу опишіть завдання — експерти, які на ньому спеціалізуються, запропонують ціну. Ціни «від» — з реальних пропозицій на платформі.
      </p>
      <div className="mt-6 max-w-2xl"><QuickTask tone="light" /></div>

      {popular.length > 0 && (
        <section className="mt-12" aria-labelledby="popular-h">
          <h2 id="popular-h" className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">Найпопулярніші</h2>
          <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {popular.map(s => (
              <Link key={s.code} href={`/services/${s.slug}`} className="group flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-gray-100 hover:ring-teal-300 hover:shadow-lg transition-all">
                <span className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><ServiceIcon slug={s.slug} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-gray-900 group-hover:text-teal-700">{s.name}</span>
                  <span className="block text-[13px] text-gray-500">{s.experts} експертів</span>
                </span>
                {s.price_from ? <span className="text-right shrink-0"><span className="block text-[12px] text-gray-400">від</span><span className="font-bold text-gray-900 whitespace-nowrap">{s.price_from.toLocaleString('uk-UA')} ₴</span></span> : null}
              </Link>
            ))}
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mt-12" aria-labelledby="all-h">
          <h2 id="all-h" className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">Усі типи робіт</h2>
          <ul className="mt-5 grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-2">
            {rest.map(wt => (
              <li key={wt.id}><Link href={`/services/${wt.slug}`} className="block py-1.5 text-[15px] text-gray-700 hover:text-teal-700 hover:underline">{wt.name}</Link></li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { t: 'Ви обираєте експерта', d: 'Порівнюйте рейтинг, відгуки, кількість робіт і ціну.' },
          { t: 'Оплата після приймання', d: 'Гроші заморожені на платформі до вашого рішення.' },
          { t: '10 днів гарантії', d: 'Безкоштовні правки в межах завдання.' },
          { t: 'Повернення коштів', d: 'Якщо робота не відповідає завданню.' },
        ].map(b => (
          <div key={b.t} className="rounded-2xl bg-gray-50 p-5">
            <h3 className="font-semibold text-gray-900">{b.t}</h3>
            <p className="mt-1 text-sm text-gray-600">{b.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
