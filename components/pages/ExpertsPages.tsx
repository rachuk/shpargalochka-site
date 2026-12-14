import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import QuickTask from '@/components/landing/QuickTask';
import { getExpert, getExpertReviews, getExpertsPage, getSubjects, isIndexableExpert, publicName, type ExpertReview, type PublicExpert } from '@/lib/api';
import { alternates, lp, SITE, type Locale } from '@/lib/i18n';

const TONES = ['bg-teal-600', 'bg-sky-600', 'bg-violet-600', 'bg-amber-600', 'bg-rose-600', 'bg-emerald-600'];
const initials = (name: string) => name.split(/\s+/).filter(Boolean).map(w => Array.from(w)[0]).slice(0, 2).join('').toUpperCase();
// Rating that does not let 2 reviews beat 200: pulls small samples toward the site average.
const score = (e: PublicExpert) => (e.average_rating * e.total_reviews + 4.7 * 10) / (e.total_reviews + 10);

const pluralUk = (n: number, one: string, few: string, many: string) => {
  const d = n % 10, h = n % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
};

/** A bio worth showing: real words, not a one-word placeholder. */
function cleanBio(bio: string | null) {
  const t = (bio || '').replace(/\s*\n\s*-?/g, ', ').replace(/\s+/g, ' ').replace(/^[,\s-]+|[,\s-]+$/g, '').trim();
  return t.length >= 20 ? t : null;
}

/** Review text that reads as feedback about the work (not a button label or a chat reply). */
function showcaseText(r: ExpertReview) {
  const t = (r.text || '').trim();
  if (t.length < 25 || /^(перерахунок|прийняти|подтвердить|підтвердити)/i.test(t)) return null;
  return t;
}

const T = {
  uk: {
    title: 'Експерти: рейтинг, відгуки, предмети',
    description: 'Експерти Шпаргалочки з рейтингом і реальними відгуками студентів. Опишіть завдання — вони запропонують ціну, а ви оберете.',
    h1: 'Експерти Шпаргалочки', lead: 'Рейтинг і відгуки — від студентів, які вже отримали роботу. Опишіть завдання, і експерти з потрібних предметів самі запропонують ціну.',
    create: 'Створити завдання', readReviews: 'Читати відгуки', expert: 'Експерт', subjects: 'Предмети',
    reviews: (n: number) => `${n} ${pluralUk(n, 'відгук', 'відгуки', 'відгуків')}`,
    tasks: (n: number) => `${n} ${pluralUk(n, 'виконане завдання', 'виконані завдання', 'виконаних завдань')}`,
    recommend: (p: number) => `рекомендують ${p}%`,
    empty: 'Список експертів зараз оновлюється. Створіть завдання — експерти побачать його й запропонують ціну.',
    authorQ: 'Ви експерт у своєму предметі?', authorA: 'Беріть завдання з біржі й отримуйте оплату через платформу.', become: 'Стати автором',
    profileTitle: (n: string, s: string) => s ? `${n} — експерт: ${s} | Шпаргалочка` : `${n} — експерт Шпаргалочки: рейтинг і відгуки`,
    profileDescription: (n: string, r: string, c: number, s: string) => `${n}: рейтинг ${r} з 5, ${c} ${pluralUk(c, 'відгук', 'відгуки', 'відгуків')} студентів.${s ? ` Предмети: ${s}.` : ''} Опишіть завдання — експерт запропонує ціну.`,
    doneTitle: (n: string) => `Що вже виконано: ${n}`, since: 'На платформі з', criteria: 'Оцінки за критеріями',
    crit: { quality: 'Якість', speed: 'Швидкість', formatting: 'Оформлення', politeness: 'Ввічливість', punctuality: 'Вчасність' } as Record<string, string>,
    reviewsTitle: 'Відгуки студентів', noText: 'Оцінка без коментаря', recommends: 'Рекомендує',
    orderTitle: 'Потрібна допомога з цих предметів?', orderText: 'Створіть завдання — його побачать експерти з потрібних предметів і запропонують ціну. Оплата пройде через безпечну угоду.',
    allExperts: '← Усі експерти', home: 'Головна', expertsCrumb: 'Експерти', dateLocale: 'uk-UA',
  },
  ru: {
    title: 'Эксперты: рейтинг, отзывы, предметы',
    description: 'Эксперты Шпаргалочки с рейтингом и реальными отзывами студентов. Опишите задание — они предложат цену, а вы выберете.',
    h1: 'Эксперты Шпаргалочки', lead: 'Рейтинг и отзывы — от студентов, которые уже получили работу. Опишите задание, и эксперты по нужным предметам сами предложат цену.',
    create: 'Создать задание', readReviews: 'Читать отзывы', expert: 'Эксперт', subjects: 'Предметы',
    reviews: (n: number) => `${n} ${pluralUk(n, 'отзыв', 'отзыва', 'отзывов')}`,
    tasks: (n: number) => `${n} ${pluralUk(n, 'выполненное задание', 'выполненных задания', 'выполненных заданий')}`,
    recommend: (p: number) => `рекомендуют ${p}%`,
    empty: 'Список экспертов сейчас обновляется. Создайте задание — эксперты увидят его и предложат цену.',
    authorQ: 'Вы эксперт в своём предмете?', authorA: 'Берите задания с биржи и получайте оплату через платформу.', become: 'Стать автором',
    profileTitle: (n: string, s: string) => s ? `${n} — эксперт: ${s} | Шпаргалочка` : `${n} — эксперт Шпаргалочки: рейтинг и отзывы`,
    profileDescription: (n: string, r: string, c: number, s: string) => `${n}: рейтинг ${r} из 5, ${c} ${pluralUk(c, 'отзыв', 'отзыва', 'отзывов')} студентов.${s ? ` Предметы: ${s}.` : ''} Опишите задание — эксперт предложит цену.`,
    doneTitle: (n: string) => `Что уже выполнено: ${n}`, since: 'На платформе с', criteria: 'Оценки по критериям',
    crit: { quality: 'Качество', speed: 'Скорость', formatting: 'Оформление', politeness: 'Вежливость', punctuality: 'Пунктуальность' } as Record<string, string>,
    reviewsTitle: 'Отзывы студентов', noText: 'Оценка без комментария', recommends: 'Рекомендует',
    orderTitle: 'Нужна помощь по этим предметам?', orderText: 'Создайте задание — его увидят эксперты по нужным предметам и предложат цену. Оплата пройдёт через безопасную сделку.',
    allExperts: '← Все эксперты', home: 'Главная', expertsCrumb: 'Эксперты', dateLocale: 'ru-RU',
  },
};

async function subjectName(locale: Locale) {
  if (locale === 'uk') return (s: { name: string; slug: string | null }) => s.name;
  const dict = await getSubjects().catch(() => null);
  const ru = new Map((dict?.items ?? []).map(i => [i.slug, i.name_ru || i.name]));
  return (s: { name: string; slug: string | null }) => (s.slug && ru.get(s.slug)) || s.name;
}

async function loadTopExperts(): Promise<PublicExpert[]> {
  const pages = await Promise.all([1, 2, 3].map(p => getExpertsPage(p).then(d => d.executors).catch(() => [])));
  const seen = new Set<number>();
  return pages.flat()
    .filter(e => e.total_reviews >= 3 && !seen.has(e.id) && seen.add(e.id))
    .sort((a, b) => score(b) - score(a))
    .slice(0, 24);
}

export function expertsMetadata(locale: Locale): Metadata {
  return { title: T[locale].title, description: T[locale].description, alternates: alternates(locale, '/helpers') };
}

export async function ExpertsIndex({ locale }: { locale: Locale }) {
  const t = T[locale];
  const [experts, sName] = await Promise.all([loadTopExperts(), subjectName(locale)]);
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="max-w-2xl">
        <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-bold text-gray-900">{t.h1}</h1>
        <p className="mt-4 text-lg text-gray-600">{t.lead}</p>
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <Link href={lp(locale, '/order')} className="inline-flex justify-center bg-teal-700 hover:bg-teal-800 text-white font-semibold px-6 py-3 rounded-xl transition-colors">{t.create}</Link>
          <Link href={lp(locale, '/reviews')} className="inline-flex justify-center border border-gray-200 hover:border-gray-300 text-gray-700 font-semibold px-6 py-3 rounded-xl transition-colors">{t.readReviews}</Link>
        </div>
      </div>

      {experts.length > 0 ? (
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {experts.map((e, i) => {
            const name = publicName(e.name, t.expert);
            const bio = cleanBio(e.bio);
            return (
              <li key={e.id}>
                <Link href={lp(locale, `/helpers/${e.slug}`)} className="flex h-full flex-col rounded-2xl bg-white p-5 ring-1 ring-gray-100 shadow-sm hover:ring-teal-200 transition-colors">
                  <span className="flex items-center gap-3">
                    <span className={`w-12 h-12 rounded-full ${TONES[i % TONES.length]} text-white font-bold flex items-center justify-center shrink-0`} aria-hidden="true">{initials(name)}</span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-gray-900 truncate">{name}</span>
                      <span className="block text-sm text-gray-600">★ <span className="font-semibold text-gray-900">{e.average_rating.toFixed(1)}</span> · {t.reviews(e.total_reviews)}</span>
                    </span>
                  </span>
                  <span className="mt-3 block text-sm text-gray-500">{t.tasks(e.total_tasks)}{e.recommend_rate > 0 && <> · <span className="whitespace-nowrap">{t.recommend(Math.round(e.recommend_rate))}</span></>}</span>
                  {bio && <span className="mt-3 block text-[15px] leading-6 text-gray-700 line-clamp-3">{bio}</span>}
                  {e.subjects?.length > 0 && (
                    <span className="mt-4 flex flex-wrap gap-1.5">
                      {e.subjects.slice(0, 4).map(s => <span key={s.id} className="rounded-full bg-gray-50 ring-1 ring-gray-100 px-2.5 py-1 text-[13px] text-gray-600">{sName(s)}</span>)}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-12 rounded-2xl bg-gray-50 p-6 text-gray-600">{t.empty}</p>
      )}

      <div className="mt-14 rounded-2xl bg-teal-50 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="flex-1">
          <p className="font-semibold text-gray-900">{t.authorQ}</p>
          <p className="mt-1 text-gray-600">{t.authorA}</p>
        </div>
        <Link href={lp(locale, '/authors')} className="inline-flex justify-center bg-white ring-1 ring-teal-200 hover:ring-teal-300 text-teal-800 font-semibold px-6 py-3 rounded-xl transition-colors">{t.become}</Link>
      </div>
    </div>
  );
}

const idOf = (slug: string) => {
  const m = /-(\d+)$/.exec(slug) || /^(\d+)$/.exec(slug);
  return m ? Number(m[1]) : null;
};

export async function expertMetadata(locale: Locale, slug: string): Promise<Metadata> {
  const t = T[locale];
  const id = idOf(slug);
  const e = id ? await getExpert(id).catch(() => null) : null;
  if (!e) return { title: t.title };
  const name = publicName(e.name, t.expert);
  const sName = await subjectName(locale);
  const names = (e.subjects ?? []).map(sName);
  const subj = names.slice(0, 3).join(', ');
  // Two experts can share a first name: their subjects tell the titles apart.
  const inTitle = [names.slice(0, 2).join(', '), names[0] ?? ''].find(x => t.profileTitle(name, x).length <= 65) ?? '';
  return {
    title: { absolute: t.profileTitle(name, inTitle) },
    description: t.profileDescription(name, e.average_rating.toFixed(1), e.total_reviews, subj),
    alternates: alternates(locale, `/helpers/${e.slug}`),
    // Marks without words make a near-empty page; it opens to search with the first real review.
    ...(isIndexableExpert(e) ? {} : { robots: { index: false, follow: true } }),
  };
}

export async function ExpertProfilePage({ locale, slug }: { locale: Locale; slug: string }) {
  const t = T[locale];
  const id = idOf(slug);
  const e = id ? await getExpert(id).catch(() => null) : null;
  if (!e) notFound();
  if (e.slug !== slug) permanentRedirect(lp(locale, `/helpers/${e.slug}`));
  const [reviews, sName] = await Promise.all([getExpertReviews(e.id).catch(() => null), subjectName(locale)]);
  const name = publicName(e.name, t.expert);
  const bio = cleanBio(e.bio);
  const subjects = (e.subjects_full?.length ? e.subjects_full : e.subjects).filter(s => /\p{L}{2}/u.test(s.name));
  const withText = (reviews?.reviews ?? []).map(r => ({ r, text: showcaseText(r) })).filter(x => x.text).slice(0, 12);
  const url = `${SITE}${lp(locale, `/helpers/${e.slug}`)}`;
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'ProfilePage', url, inLanguage: locale === 'uk' ? 'uk-UA' : 'ru-UA',
      mainEntity: { '@type': 'Person', name, description: bio ?? undefined, knowsAbout: subjects.slice(0, 8).map(sName) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.home, item: `${SITE}${lp(locale, '/')}` },
      { '@type': 'ListItem', position: 2, name: t.expertsCrumb, item: `${SITE}${lp(locale, '/helpers')}` },
      { '@type': 'ListItem', position: 3, name, item: url },
    ] },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <Link href={lp(locale, '/helpers')} className="text-sm text-teal-700 hover:underline">{t.allExperts}</Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <span className="w-16 h-16 rounded-full bg-teal-700 text-white text-xl font-bold flex items-center justify-center shrink-0" aria-hidden="true">{initials(name)}</span>
            <div>
              <h1 className="font-[family-name:var(--font-heading)] text-3xl font-extrabold text-gray-900">{name}</h1>
              <p className="mt-1 text-gray-600">★ <span className="font-semibold text-gray-900">{e.average_rating.toFixed(1)}</span> · {t.reviews(e.total_reviews)} · {t.tasks(e.total_tasks)}</p>
            </div>
          </div>
          {bio && <p className="mt-6 text-[17px] leading-7 text-gray-700">{bio}</p>}
          {subjects.length > 0 && (
            <section className="mt-8">
              <h2 className="font-semibold text-gray-900">{t.subjects}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {subjects.slice(0, 16).map((s, i) => <li key={`${s.slug}-${i}`} className="rounded-full bg-gray-50 ring-1 ring-gray-100 px-3 py-1.5 text-sm text-gray-700">{sName(s)}</li>)}
              </ul>
            </section>
          )}
          {!!e.work_types?.length && (
            <section className="mt-8">
              <h2 className="font-semibold text-gray-900">{t.doneTitle(name)}</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {e.work_types.map(w => (
                  <li key={w.slug}>
                    <Link href={lp(locale, `/services/${w.slug}`)} className="flex items-baseline justify-between gap-3 rounded-xl ring-1 ring-gray-100 hover:ring-teal-200 px-4 py-3 text-[15px] transition-shadow">
                      <span className="font-medium text-teal-800">{locale === 'ru' ? w.name_ru || w.name : w.name}</span>
                      <span className="text-sm text-gray-500 whitespace-nowrap">{w.done}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="mt-10">
            <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.reviewsTitle}</h2>
            {withText.length > 0 ? (
              <ul className="mt-5 space-y-4">
                {withText.map(({ r, text }) => (
                  <li key={r.id} className="rounded-2xl ring-1 ring-gray-100 p-5">
                    <p className="text-sm">{r.rating != null && <span className="text-amber-500 font-semibold">★ {r.rating.toFixed(1)} · </span>}<span className="text-gray-400">{new Date(r.date).toLocaleDateString(t.dateLocale, { month: 'long', year: 'numeric' })}</span></p>
                    <blockquote className="mt-2 text-[15px] leading-6 text-gray-700">«{text}»</blockquote>
                    <p className="mt-2 text-sm font-semibold text-gray-900">{publicName(r.customer_name)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-gray-500">{t.noText}</p>}
          </section>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          <dl className="rounded-2xl bg-gray-50 p-6 space-y-3 text-[15px]">
            {e.recommend_rate > 0 && <div className="flex justify-between gap-4"><dt className="text-gray-500">{t.recommends}</dt><dd className="font-semibold text-gray-900">{Math.round(e.recommend_rate)}%</dd></div>}
            {e.first_task_date && <div className="flex justify-between gap-4"><dt className="text-gray-500">{t.since}</dt><dd className="font-semibold text-gray-900">{new Date(e.first_task_date).getFullYear()}</dd></div>}
          </dl>
          {e.criteria_averages && (
            <div className="rounded-2xl ring-1 ring-gray-100 p-6">
              <h2 className="font-semibold text-gray-900">{t.criteria}</h2>
              <dl className="mt-3 space-y-2 text-[15px]">
                {Object.entries(e.criteria_averages).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4"><dt className="text-gray-500">{t.crit[k] ?? k}</dt><dd className="font-semibold text-gray-900">{Number(v).toFixed(1)}</dd></div>
                ))}
              </dl>
            </div>
          )}
        </aside>
      </div>
      <section className="mt-12 rounded-3xl bg-teal-50 p-6 sm:p-8">
        <h2 className="text-xl font-bold text-gray-900">{t.orderTitle}</h2>
        <p className="mt-2 text-gray-600">{t.orderText}</p>
        <div className="mt-5"><QuickTask tone="light" id="quick-task-expert" locale={locale} /></div>
      </section>
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />)}
    </div>
  );
}
