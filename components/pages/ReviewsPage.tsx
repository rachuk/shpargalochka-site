import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getReviews, publicName } from '@/lib/api';
import { alternates, lp, type Locale } from '@/lib/i18n';

const T = {
  uk: {
    title: 'Відгуки замовників про експертів',
    description: 'Справжні відгуки студентів після приймання роботи: оцінки за якість, швидкість, оформлення й дотримання термінів.',
    h1: 'Відгуки замовників', lead: 'Залишити відгук можна лише після приймання роботи, тому тут тільки реальні замовлення.',
    summary: 'Підсумок оцінок', marks: 'оцінок', recommend: 'рекомендують', empty: 'Відгуки зараз недоступні. Спробуйте трохи пізніше.',
    expert: 'експерт', pages: 'Сторінки', newer: '← Новіші', older: 'Старіші →', pageOf: (p: number, n: number) => `Сторінка ${p} з ${n}`, pageN: (p: number) => `сторінка ${p}`,
    ctaTitle: 'Хочете так само?', ctaText: 'Опишіть завдання — експерти запропонують ціну, а гроші будуть під захистом до приймання роботи.', cta: 'Створити завдання',
    rate: (v: string) => `Оцінка ${v} з 5`, dateLocale: 'uk-UA',
    crit: { quality: 'Якість', speed: 'Швидкість', design: 'Оформлення', politeness: 'Ввічливість', on_time: 'Вчасно' } as Record<string, string>,
  },
  ru: {
    title: 'Отзывы заказчиков об экспертах',
    description: 'Настоящие отзывы студентов после приёмки работы: оценки за качество, скорость, оформление и соблюдение сроков.',
    h1: 'Отзывы заказчиков', lead: 'Оставить отзыв можно только после приёмки работы, поэтому здесь только реальные заказы.',
    summary: 'Итог оценок', marks: 'оценок', recommend: 'рекомендуют', empty: 'Отзывы сейчас недоступны. Попробуйте чуть позже.',
    expert: 'эксперт', pages: 'Страницы', newer: '← Новее', older: 'Старее →', pageOf: (p: number, n: number) => `Страница ${p} из ${n}`, pageN: (p: number) => `страница ${p}`,
    ctaTitle: 'Хотите так же?', ctaText: 'Опишите задание — эксперты предложат цену, а деньги будут под защитой до приёмки работы.', cta: 'Создать задание',
    rate: (v: string) => `Оценка ${v} из 5`, dateLocale: 'ru-RU',
    crit: { quality: 'Качество', speed: 'Скорость', design: 'Оформление', politeness: 'Вежливость', on_time: 'Вовремя' } as Record<string, string>,
  },
};

export async function reviewsMetadata(locale: Locale, searchParams: Promise<{ page?: string }>): Promise<Metadata> {
  const t = T[locale];
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  if (page === 1) return { title: t.title, description: t.description, alternates: alternates(locale, '/reviews') };
  return {
    title: `${t.title} — ${t.pageN(page)}`, description: `${t.description} ${t.pageN(page)[0].toUpperCase()}${t.pageN(page).slice(1)}.`,
    alternates: alternates(locale, `/reviews?page=${page}`),
  };
}

const PER_PAGE = 12;

function Stars({ value, size = 'w-4 h-4', label }: { value: number; size?: string; label: string }) {
  return (
    <span className="inline-flex" aria-label={label}>
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} className={`${size} ${value >= i - 0.25 ? 'text-amber-400' : 'text-gray-200'}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.37 1.12l1.07 3.3c.3.91-.75 1.68-1.54 1.11l-2.8-2.03a1 1 0 00-1.17 0l-2.8 2.03c-.78.57-1.84-.2-1.54-1.12l1.07-3.29a1 1 0 00-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" />
        </svg>
      ))}
    </span>
  );
}

export default async function ReviewsPage({ locale, searchParams }: { locale: Locale; searchParams: Promise<{ page?: string }> }) {
  const t = T[locale];
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const [data, overall] = await Promise.all([
    getReviews({ limit: PER_PAGE, page, withText: true, quality: true }).catch(() => null),
    getReviews({ limit: 1 }).catch(() => null),
  ]);
  const s = overall?.summary;
  if (page > 1 && data && data.reviews.length === 0) notFound();

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{t.h1}</h1>
      <p className="mt-2 text-gray-500 text-lg">{t.lead}</p>

      {s && (
        <section className="mt-8 grid gap-4 md:grid-cols-[280px_1fr] rounded-3xl bg-gray-50 p-6" aria-label={t.summary}>
          <div>
            <p className="font-[family-name:var(--font-heading)] text-5xl font-extrabold text-gray-900">{s.average_rating.toFixed(1)}</p>
            <div className="mt-1"><Stars value={s.average_rating} size="w-5 h-5" label={t.rate(s.average_rating.toFixed(1))} /></div>
            <p className="mt-2 text-sm text-gray-500">{s.total_reviews.toLocaleString('uk-UA')} {t.marks} · {Math.round(s.recommend_rate)}% {t.recommend}</p>
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Object.entries(s.criteria_averages || {}).filter(([k]) => t.crit[k]).map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-white p-4">
                <dt className="text-sm text-gray-500">{t.crit[k]}</dt>
                <dd className="mt-1 text-xl font-bold text-gray-900">{Number(v).toFixed(1)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {!data || data.reviews.length === 0 ? (
        <p className="mt-10 text-gray-500">{t.empty}</p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {data.reviews.map(r => (
              <figure key={r.id} className="rounded-2xl ring-1 ring-gray-100 p-6 bg-white">
                <div className="flex items-center justify-between gap-3">
                  {r.rating != null ? <Stars value={r.rating} label={t.rate(r.rating.toFixed(1))} /> : <span />}
                  <span className="text-[12px] text-gray-400">{new Date(r.date).toLocaleDateString(t.dateLocale, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </div>
                <blockquote className="mt-3 text-[15px] leading-6 text-gray-700">«{(r.text || '').trim()}»</blockquote>
                <figcaption className="mt-4 text-sm">
                  <span className="font-semibold text-gray-900">{publicName(r.customer_name)}</span>
                  {r.work_type_name && <span className="text-gray-400"> · {r.work_type_name}</span>}
                  {r.executor_name && <span className="text-gray-400"> · {t.expert} {r.executor_name}</span>}
                </figcaption>
              </figure>
            ))}
          </div>
          {data.pages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-3" aria-label={t.pages}>
              {page > 1 && <Link href={page === 2 ? lp(locale, '/reviews') : `${lp(locale, '/reviews')}?page=${page - 1}`} className="h-11 px-5 inline-flex items-center rounded-xl ring-1 ring-gray-200 hover:ring-teal-300 font-semibold text-gray-700">{t.newer}</Link>}
              <span className="text-sm text-gray-500">{t.pageOf(page, data.pages)}</span>
              {page < data.pages && <Link href={`${lp(locale, '/reviews')}?page=${page + 1}`} className="h-11 px-5 inline-flex items-center rounded-xl ring-1 ring-gray-200 hover:ring-teal-300 font-semibold text-gray-700">{t.older}</Link>}
            </nav>
          )}
        </>
      )}

      <section className="mt-14 rounded-3xl hero-gradient text-white p-8 sm:p-10 text-center">
        <h2 className="font-[family-name:var(--font-heading)] text-2xl sm:text-3xl font-extrabold">{t.ctaTitle}</h2>
        <p className="mt-2 text-gray-300">{t.ctaText}</p>
        <Link href={lp(locale, '/order')} className="mt-6 inline-flex h-12 items-center px-7 rounded-xl bg-amber-400 hover:bg-amber-300 text-gray-900 font-semibold">{t.cta}</Link>
      </section>
    </div>
  );
}
