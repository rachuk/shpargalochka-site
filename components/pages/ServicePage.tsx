import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QuickTask from '@/components/landing/QuickTask';
import { Markdown, plainText } from '@/components/seo/Markdown';
import { getReviews, getServiceFacts, getSubjects, getWorkTypes, isShowcaseReview, publicName, type ServiceFacts, type WorkTypeItem } from '@/lib/api';
import { listContent, loadContent, type PageContent } from '@/lib/content';
import { alternates, lp, priceFrom, SITE, type Locale } from '@/lib/i18n';

const TELEGRAM_BOT = 'https://t.me/Shpargalochka_bot';

const T = {
  uk: {
    services: 'Послуги', home: 'Головна', orderVia: 'Або', viaBot: 'замовте через Telegram-бот',
    placeholder: 'Тема, обсяг і термін — наприклад: 25 сторінок, до 15 числа',
    priceFrom: 'Ціни', usual: 'Зазвичай', experts: 'Експертів', done: 'Виконано робіт',
    safeTitle: 'Безпечна угода',
    safe: ['Оплата заморожується й переходить експерту лише після приймання роботи.', '10 днів після терміну здачі на перевірку: правки в межах завдання безкоштовно.', 'Не підійде — перерахунок або повернення коштів на баланс.', 'Спілкування в чаті платформи, контакти не передаються.'],
    pricesTitle: 'Скільки коштує', pricesNote: (n: number) => `За ${n} пропозиціями експертів за останні 12 місяців.`, pricesNoteDone: (n: number) => `За ${n} виконаними замовленнями.`,
    priceRows: ['Від', 'Зазвичай', 'Складні та термінові'],
    expertsTitle: 'Експерти, які найчастіше виконують ці роботи', reviewsWord: 'відгуків', doneOfType: 'робіт цього типу',
    recentTitle: 'Нещодавно виконані замовлення', recentNote: 'Теми не показуємо: це конфіденційно.', anySubject: 'Предмет не вказано',
    reviewsTitle: 'Відгуки замовників', allReviews: 'Усі відгуки →',
    faqTitle: 'Часті питання', relatedTitle: 'Схожі послуги', subjectsTitle: 'За предметами', allServices: 'Усі послуги',
    howTitle: 'Як замовити', how: ['Опишіть завдання й прикріпіть методичку — це безкоштовно.', 'Експерти надішлють ціни й терміни, з ними можна поспілкуватися в чаті.', 'Оберіть експерта за рейтингом і відгуками та оплатіть — гроші заморожуються.', 'Отримайте роботу, перевірте її й прийміть. Лише тоді експерт отримає оплату.'],
    ctaTitle: 'Розкажіть, що потрібно', ctaText: 'Експерти надішлють свої ціни, а ви оберете того, хто підходить.',
    onRequest: 'на запит', month: (m: string) => new Date(`${m}-01`).toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' }),
    defaultTitle: (n: string) => `${n} на замовлення`, defaultLead: 'Опишіть завдання — експерти, які спеціалізуються на цьому, запропонують ціну. Оплата після приймання роботи.',
    defaultDescription: (n: string) => `${n} на замовлення від експертів з рейтингом і відгуками. Безпечна угода: оплата після приймання, 10 днів на перевірку і безкоштовні правки.`,
  },
  ru: {
    services: 'Услуги', home: 'Главная', orderVia: 'Или', viaBot: 'закажите через Telegram-бот',
    placeholder: 'Тема, объём и срок — например: 25 страниц, до 15 числа',
    priceFrom: 'Цены', usual: 'Обычно', experts: 'Экспертов', done: 'Выполнено работ',
    safeTitle: 'Безопасная сделка',
    safe: ['Оплата замораживается и переходит эксперту только после приёмки работы.', '10 дней после срока сдачи на проверку: правки в рамках задания бесплатно.', 'Не подойдёт — перерасчёт или возврат средств на баланс.', 'Общение в чате платформы, контакты не передаются.'],
    pricesTitle: 'Сколько стоит', pricesNote: (n: number) => `По ${n} предложениям экспертов за последние 12 месяцев.`, pricesNoteDone: (n: number) => `По ${n} выполненным заказам.`,
    priceRows: ['От', 'Обычно', 'Сложные и срочные'],
    expertsTitle: 'Эксперты, которые чаще всего выполняют эти работы', reviewsWord: 'отзывов', doneOfType: 'работ этого типа',
    recentTitle: 'Недавно выполненные заказы', recentNote: 'Темы не показываем: это конфиденциально.', anySubject: 'Предмет не указан',
    reviewsTitle: 'Отзывы заказчиков', allReviews: 'Все отзывы →',
    faqTitle: 'Частые вопросы', relatedTitle: 'Похожие услуги', subjectsTitle: 'По предметам', allServices: 'Все услуги',
    howTitle: 'Как заказать', how: ['Опишите задание и приложите методичку — это бесплатно.', 'Эксперты пришлют цены и сроки, с ними можно пообщаться в чате.', 'Выберите эксперта по рейтингу и отзывам и оплатите — деньги замораживаются.', 'Получите работу, проверьте её и примите. Только тогда эксперт получит оплату.'],
    ctaTitle: 'Расскажите, что нужно', ctaText: 'Эксперты пришлют свои цены, а вы выберете того, кто подходит.',
    onRequest: 'по запросу', month: (m: string) => new Date(`${m}-01`).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }),
    defaultTitle: (n: string) => `${n} на заказ`, defaultLead: 'Опишите задание — эксперты, которые на этом специализируются, предложат цену. Оплата после приёмки работы.',
    defaultDescription: (n: string) => `${n} на заказ от экспертов с рейтингом и отзывами. Безопасная сделка: оплата после приёмки, 10 дней на проверку и бесплатные правки.`,
  },
};

const nameOf = (w: { name: string; name_ru?: string }, locale: Locale) => (locale === 'ru' && w.name_ru ? w.name_ru : w.name);
const fmt = (n: number) => n.toLocaleString('uk-UA').replace(/ /g, ' ');

/** "Тип × предмет" pages live under the work type: /services/<type>/<subject>. */
export function servicePath(slug: string, subject?: string) {
  return subject ? `/services/${slug}/${subject}` : `/services/${slug}`;
}

async function resolve(slug: string, subject: string | undefined, locale: Locale) {
  const workTypes = await getWorkTypes().catch(() => [] as WorkTypeItem[]);
  const workType = workTypes.find(w => w.slug === slug);
  if (!workType) return null;
  let subjectItem: { slug: string; name: string; name_ru: string } | null = null;
  if (subject) {
    const subjects = await getSubjects().catch(() => ({ items: [] as { slug: string; name: string; name_ru: string }[] }));
    subjectItem = subjects.items.find(s => s.slug === subject) ?? null;
    if (!subjectItem) return null;
  }
  const content = subject
    ? await loadContent('combos', `${slug}--${subject}`, locale)
    : await loadContent('services', slug, locale);
  // A "type × subject" page exists only with its own text.
  if (subject && !content) return null;
  const facts = await getServiceFacts(workType.code, subject).catch(() => null);
  return { workTypes, workType, subjectItem, content, facts };
}

export async function serviceMetadata(locale: Locale, slug: string, subject?: string): Promise<Metadata> {
  const r = await resolve(slug, subject, locale);
  const t = T[locale];
  if (!r) return { title: t.services };
  const name = nameOf(r.workType, locale);
  const base = r.content?.title ?? t.defaultTitle(name);
  const price = priceFrom(locale, r.facts?.prices?.from);
  const title = price ? `${base} — ${price}` : base;
  const path = servicePath(slug, subject);
  return {
    // Google cuts titles around 65 characters: the price matters more there than the brand.
    title: title.length > 51 ? { absolute: title } : title,
    description: r.content?.description ?? t.defaultDescription(name),
    alternates: alternates(locale, path),
    openGraph: { title: `${title} | Шпаргалочка`, url: `${SITE}${lp(locale, path)}` },
    // Without its own text a page is thin: people can open it, Google does not index it.
    ...(r.content ? {} : { robots: { index: false, follow: true } }),
  };
}

/** Title and price for the share image. */
export async function serviceOg(locale: Locale, slug: string, subject?: string) {
  const r = await resolve(slug, subject, locale);
  if (!r) return {};
  return { title: r.content?.h1 ?? T[locale].defaultTitle(nameOf(r.workType, locale)), price: priceFrom(locale, r.facts?.prices?.from) };
}

export default async function ServicePage({ locale, slug, subject }: { locale: Locale; slug: string; subject?: string }) {
  const r = await resolve(slug, subject, locale);
  if (!r) notFound();
  const { workTypes, workType, subjectItem, content, facts } = r;
  const t = T[locale];
  const name = nameOf(workType, locale);
  const path = servicePath(slug, subject);

  const [reviews, combos] = await Promise.all([
    getReviews({ limit: 20, withText: true, quality: true, workType: workType.code }).catch(() => null),
    subject ? Promise.resolve([] as string[]) : listContent('combos', locale),
  ]);
  const shownReviews = (reviews?.reviews ?? []).filter(isShowcaseReview).slice(0, 4);
  const related = (content?.related ?? []).map(s => workTypes.find(w => w.slug === s)).filter((w): w is WorkTypeItem => !!w);
  const fallbackRelated = related.length ? related : workTypes.filter(w => w.slug !== slug).slice(0, 6);
  const subjectsAll = subject ? null : await getSubjects().catch(() => null);
  const subjectLinks = combos.filter(c => c.startsWith(`${slug}--`)).map(c => c.slice(slug.length + 2))
    .map(s => subjectsAll?.items.find(i => i.slug === s)).filter((s): s is NonNullable<typeof s> => !!s);

  const h1 = content?.h1 ?? t.defaultTitle(name);
  const lead = content?.lead ?? t.defaultLead;
  const url = `${SITE}${lp(locale, path)}`;
  const crumbs = [
    { name: t.home, path: '/' },
    { name: t.services, path: '/services' },
    { name, path: `/services/${slug}` },
    ...(subjectItem ? [{ name: nameOf(subjectItem, locale), path }] : []),
  ];

  const jsonLd: object[] = [
    {
      '@context': 'https://schema.org', '@type': 'Service',
      name: h1, serviceType: name, description: content ? plainText(content.lead) : lead, areaServed: { '@type': 'Country', name: 'Ukraine' },
      inLanguage: locale === 'uk' ? 'uk-UA' : 'ru-UA', url,
      provider: { '@type': 'Organization', name: 'Шпаргалочка', url: SITE },
      ...(facts?.prices ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'UAH', lowPrice: facts.prices.from, highPrice: facts.prices.p75, offerCount: facts.prices.sample } } : {}),
    },
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: `${SITE}${lp(locale, c.path)}` })),
    },
  ];
  if (content?.faq?.length) {
    jsonLd.push({
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: content.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plainText(f.a) } })),
    });
  }

  return (
    <>
      <section className="hero-gradient text-white">
        <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16">
          <nav className="text-sm text-teal-200/80 flex flex-wrap gap-x-1.5" aria-label="Breadcrumbs">
            {crumbs.slice(0, -1).map(c => (
              <span key={c.path}><Link href={lp(locale, c.path)} className="inline-block py-1.5 hover:text-white">{c.name}</Link> /</span>
            ))}
            <span className="py-1.5 text-white">{crumbs[crumbs.length - 1].name}</span>
          </nav>
          <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl sm:text-5xl font-extrabold tracking-tight">{h1}</h1>
          <p className="mt-4 text-lg text-gray-300 max-w-2xl">{lead}</p>
          {facts && (
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
              {facts.prices && <div><dt className="text-[13px] text-gray-400">{t.priceFrom}</dt><dd className="text-xl font-bold">{priceFrom(locale, facts.prices.from)}</dd></div>}
              {facts.experts_total > 0 && <div><dt className="text-[13px] text-gray-400">{t.experts}</dt><dd className="text-xl font-bold">{facts.experts_total}</dd></div>}
              {facts.completed > 0 && <div><dt className="text-[13px] text-gray-400">{t.done}</dt><dd className="text-xl font-bold">{fmt(facts.completed)}</dd></div>}
            </dl>
          )}
          <div className="mt-8 max-w-2xl">
            <QuickTask locale={locale} workType={workType.code} subject={subject} placeholder={t.placeholder} />
            <p className="mt-3 text-sm text-gray-400">{t.orderVia} <a href={TELEGRAM_BOT} target="_blank" rel="noopener noreferrer" className="inline-block py-1.5 text-teal-300 hover:underline">{t.viaBot}</a></p>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 py-14 grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0 space-y-12">
          {content?.sections.map((s, i) => (
            <section key={i}>
              <h2 className="font-[family-name:var(--font-heading)] text-2xl sm:text-[28px] font-extrabold text-gray-900 mb-4">{s.h2}</h2>
              <Markdown text={s.body} />
              {i === 1 && <HowToOrder locale={locale} />}
            </section>
          ))}
          {!content && <HowToOrder locale={locale} />}

          {facts && facts.experts.length > 0 && (
            <section>
              <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.expertsTitle}</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {facts.experts.map(e => (
                  <Link key={e.id} href={lp(locale, `/helpers/${e.slug}`)} className="rounded-2xl ring-1 ring-gray-100 hover:ring-teal-200 p-4 flex items-center gap-3 transition-colors">
                    <span className="w-11 h-11 shrink-0 rounded-full bg-teal-700 text-white flex items-center justify-center font-semibold">{initials(e.name)}</span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-gray-900 truncate">{e.name}</span>
                      <span className="block text-[13px] text-gray-500">★ {e.average_rating.toFixed(1)} · {e.total_reviews} {t.reviewsWord} · {e.done_of_type} {t.doneOfType}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {facts && facts.recent.length > 0 && (
            <section>
              <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.recentTitle}</h2>
              <p className="mt-1 text-sm text-gray-500">{t.recentNote}</p>
              <ul className="mt-4 divide-y divide-gray-100 rounded-2xl ring-1 ring-gray-100">
                {facts.recent.slice(0, 6).map((o, i) => (
                  <li key={i} className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                    <span className="min-w-0 truncate text-gray-800">{name}{(locale === 'ru' ? o.subject_ru : o.subject) ? ` · ${locale === 'ru' ? o.subject_ru : o.subject}` : ''}</span>
                    <span className="shrink-0 text-gray-500 text-sm">{o.month ? t.month(o.month) : ''}{o.price ? ` · ${fmt(o.price)} ₴` : ''}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {shownReviews.length > 0 && (
            <section>
              <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.reviewsTitle}</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {shownReviews.map(rv => (
                  <figure key={rv.id} className="rounded-2xl ring-1 ring-gray-100 p-5">
                    {rv.rating != null && <p className="text-amber-500 text-sm font-semibold">★ {rv.rating.toFixed(1)}</p>}
                    <blockquote className="mt-2 text-[15px] leading-6 text-gray-700 line-clamp-5">«{(rv.text || '').trim()}»</blockquote>
                    <figcaption className="mt-3 text-sm font-semibold text-gray-900">{publicName(rv.customer_name)}</figcaption>
                  </figure>
                ))}
              </div>
              <Link href={lp(locale, '/reviews')} className="mt-3 inline-block py-1.5 text-teal-700 font-semibold hover:underline">{t.allReviews}</Link>
            </section>
          )}

          {content?.faq && content.faq.length > 0 && (
            <section>
              <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.faqTitle}</h2>
              <div className="mt-5 divide-y divide-gray-100 rounded-2xl ring-1 ring-gray-100">
                {content.faq.map((f, i) => (
                  <details key={i} className="group px-5 py-4" open={i === 0}>
                    <summary className="cursor-pointer list-none flex items-start justify-between gap-4 font-semibold text-gray-900">
                      {f.q}
                      <span className="mt-1 shrink-0 text-teal-700 transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                    </summary>
                    <div className="mt-3"><Markdown text={f.a} className="!text-[16px]" /></div>
                  </details>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-3xl bg-teal-50 p-6 sm:p-8">
            <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.ctaTitle}</h2>
            <p className="mt-2 text-gray-600">{t.ctaText}</p>
            <div className="mt-5"><QuickTask tone="light" id="quick-task-bottom" locale={locale} workType={workType.code} subject={subject} placeholder={t.placeholder} /></div>
          </section>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          {facts?.prices && <PriceBox locale={locale} facts={facts} />}
          <div className="rounded-2xl bg-gray-50 p-6">
            <h2 className="font-semibold text-gray-900">{t.safeTitle}</h2>
            <ul className="mt-3 space-y-2.5 text-[14px] leading-5 text-gray-600">{t.safe.map(s => <li key={s}>{s}</li>)}</ul>
          </div>
          {subjectLinks.length > 0 && (
            <div className="rounded-2xl ring-1 ring-gray-100 p-6">
              <h2 className="font-semibold text-gray-900">{t.subjectsTitle}</h2>
              <ul className="mt-2 text-[14px]">
                {subjectLinks.map(s => <li key={s.slug}><Link href={lp(locale, servicePath(slug, s.slug))} className="inline-block py-1.5 text-teal-700 hover:underline">{name} — {nameOf(s, locale).toLowerCase()}</Link></li>)}
              </ul>
            </div>
          )}
          <div className="rounded-2xl ring-1 ring-gray-100 p-6">
            <h2 className="font-semibold text-gray-900">{t.relatedTitle}</h2>
            <ul className="mt-2 text-[14px]">
              {subjectItem && <li><Link href={lp(locale, `/services/${slug}`)} className="inline-block py-1.5 text-teal-700 hover:underline">{name}</Link></li>}
              {fallbackRelated.map(w => <li key={w.slug}><Link href={lp(locale, `/services/${w.slug}`)} className="inline-block py-1.5 text-teal-700 hover:underline">{nameOf(w, locale)}</Link></li>)}
              <li><Link href={lp(locale, '/services')} className="inline-block py-1.5 text-gray-500 hover:underline">{t.allServices}</Link></li>
            </ul>
          </div>
        </aside>
      </div>

      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />)}
    </>
  );
}

function initials(name: string) {
  return name.split(/\s+/).map(w => Array.from(w)[0] ?? '').slice(0, 2).join('').toUpperCase();
}

function HowToOrder({ locale }: { locale: Locale }) {
  const t = T[locale];
  return (
    <div className="mt-8 rounded-2xl ring-1 ring-gray-100 p-6">
      <h3 className="text-lg font-bold text-gray-900">{t.howTitle}</h3>
      <ol className="mt-4 grid gap-4 sm:grid-cols-2">
        {t.how.map((step, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-7 h-7 shrink-0 rounded-full bg-teal-700 text-white text-sm font-bold flex items-center justify-center">{i + 1}</span>
            <span className="text-[15px] leading-6 text-gray-700">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function PriceBox({ locale, facts }: { locale: Locale; facts: ServiceFacts }) {
  const t = T[locale];
  const p = facts.prices!;
  return (
    <div className="rounded-2xl ring-1 ring-teal-100 bg-white p-6">
      <h2 className="font-semibold text-gray-900">{t.pricesTitle}</h2>
      <dl className="mt-3 space-y-2 text-[15px]">
        <div className="flex justify-between gap-4"><dt className="text-gray-500">{t.priceRows[0]}</dt><dd className="font-semibold text-gray-900">{fmt(p.from)} ₴</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-gray-500">{t.priceRows[1]}</dt><dd className="font-semibold text-gray-900">{fmt(p.median)} ₴</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-gray-500">{t.priceRows[2]}</dt><dd className="font-semibold text-gray-900">{fmt(p.p75)} ₴+</dd></div>
      </dl>
      <p className="mt-3 text-[12px] leading-4 text-gray-400">{p.source === 'offers' ? t.pricesNote(p.sample) : t.pricesNoteDone(p.sample)}</p>
    </div>
  );
}

export type { PageContent };
