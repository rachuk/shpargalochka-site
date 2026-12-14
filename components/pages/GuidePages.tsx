import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import QuickTask from '@/components/landing/QuickTask';
import { Markdown, plainText } from '@/components/seo/Markdown';
import { getWorkTypes } from '@/lib/api';
import { getGuide, listGuides } from '@/lib/guides';
import { alternates, lp, OG_LOCALE, SITE, type Locale } from '@/lib/i18n';

const T = {
  uk: {
    indexTitle: 'Блог для студентів: курсові, дипломні, оформлення за ДСТУ',
    indexDescription: 'Гайди для студентів: як написати курсову, дипломну, есе й звіт з практики, оформлення за ДСТУ, приклади вступу, висновків і доповіді на захист.',
    h1: 'Блог і гайди', lead: 'Покрокові інструкції, приклади й шаблони для навчальних робіт — від вибору теми до захисту.',
    all: '← Усі статті', toc: 'Зміст', faq: 'Часті питання', related: 'Якщо не встигаєте самі',
    ctaTitle: 'Потрібна допомога з роботою?', ctaText: 'Опишіть завдання — експерти з рейтингом запропонують ціну, а оплата пройде через безпечну угоду.',
    home: 'Головна', blog: 'Блог', dateLocale: 'uk-UA', updated: 'Оновлено',
  },
  ru: {
    indexTitle: 'Блог для студентов: курсовые, дипломные, оформление по ДСТУ',
    indexDescription: 'Гайды для студентов: как написать курсовую, дипломную, эссе и отчёт по практике, оформление по ДСТУ, примеры введения, выводов и доклада на защиту.',
    h1: 'Блог и гайды', lead: 'Пошаговые инструкции, примеры и шаблоны для учебных работ — от выбора темы до защиты.',
    all: '← Все статьи', toc: 'Содержание', faq: 'Частые вопросы', related: 'Если не успеваете сами',
    ctaTitle: 'Нужна помощь с работой?', ctaText: 'Опишите задание — эксперты с рейтингом предложат цену, а оплата пройдёт через безопасную сделку.',
    home: 'Главная', blog: 'Блог', dateLocale: 'ru-RU', updated: 'Обновлено',
  },
};

export function guidesIndexMetadata(locale: Locale): Metadata {
  return { title: T[locale].indexTitle, description: T[locale].indexDescription, alternates: alternates(locale, '/blog') };
}

export async function GuidesIndex({ locale }: { locale: Locale }) {
  const t = T[locale];
  const guides = await listGuides(locale);
  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{t.h1}</h1>
      <p className="mt-3 text-lg text-gray-600 max-w-3xl">{t.lead}</p>
      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {guides.map(g => (
          <Link key={g.slug} href={lp(locale, `/blog/${g.slug}`)} className="block rounded-2xl p-6 ring-1 ring-gray-100 hover:ring-teal-200 hover:shadow-md transition-all">
            <div className="flex items-center gap-3 mb-2">
              {g.category && <span className="text-xs font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded">{g.category}</span>}
              <span className="text-xs text-gray-400">{new Date(g.date).toLocaleDateString(t.dateLocale, { year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">{g.title}</h2>
            <p className="text-gray-500 text-sm leading-relaxed line-clamp-3">{g.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export async function guideMetadata(locale: Locale, slug: string): Promise<Metadata> {
  const g = await getGuide(locale, slug);
  if (!g) return { title: T[locale].blog };
  const path = `/blog/${slug}`;
  if (g.kind === 'legacy') {
    return { title: g.post.title, description: g.post.description, alternates: { canonical: `${SITE}${path}` }, openGraph: { type: 'article', publishedTime: g.post.date, locale: OG_LOCALE.uk } };
  }
  const c = g.content;
  // The other language may not have this guide yet: only list alternates that exist.
  const other = locale === 'uk' ? 'ru' : 'uk';
  const hasOther = !!(await getGuide(other, slug));
  const alt = alternates(locale, path);
  return {
    title: c.title.length > 51 ? { absolute: c.title } : c.title, description: c.description,
    alternates: hasOther ? alt : { canonical: alt.canonical },
    openGraph: { type: 'article', title: `${c.title} | Шпаргалочка`, publishedTime: c.date, locale: OG_LOCALE[locale] },
  };
}

/** Title for the share image. */
export async function guideOg(locale: Locale, slug: string) {
  const g = await getGuide(locale, slug);
  if (!g) return {};
  return { title: g.kind === 'legacy' ? g.post.title : g.content.title, kicker: T[locale].blog };
}

export async function GuidePage({ locale, slug }: { locale: Locale; slug: string }) {
  const t = T[locale];
  const g = await getGuide(locale, slug);
  if (!g) notFound();
  const url = `${SITE}${lp(locale, `/blog/${slug}`)}`;

  if (g.kind === 'legacy') {
    const post = g.post;
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <Link href="/blog" className="text-sm text-teal-700 hover:underline mb-6 inline-block">{t.all}</Link>
        <h1 className="text-3xl font-bold mb-8">{post.title}</h1>
        <div className="prose prose-gray max-w-none prose-headings:font-bold prose-h2:text-xl prose-h2:mt-8 prose-h2:mb-3 prose-p:leading-relaxed prose-p:text-gray-600 prose-li:text-gray-600 prose-strong:text-gray-900"
          dangerouslySetInnerHTML={{ __html: post.content }} />
        <GuideCta locale={locale} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: post.title, description: post.description, datePublished: post.date, author: { '@type': 'Organization', name: 'Шпаргалочка', url: SITE }, publisher: { '@type': 'Organization', name: 'Шпаргалочка', url: SITE }, url }) }} />
      </div>
    );
  }

  const c = g.content;
  const workTypes = await getWorkTypes().catch(() => []);
  const related = (c.related ?? []).map(s => workTypes.find(w => w.slug === s)).filter((w): w is NonNullable<typeof w> => !!w);
  const jsonLd: object[] = [
    { '@context': 'https://schema.org', '@type': 'Article', headline: c.h1, description: c.description, datePublished: c.date, dateModified: c.date,
      inLanguage: locale === 'uk' ? 'uk-UA' : 'ru-UA', author: { '@type': 'Organization', name: 'Шпаргалочка', url: SITE }, publisher: { '@type': 'Organization', name: 'Шпаргалочка', url: SITE, logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` } }, url, mainEntityOfPage: url },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: t.home, item: `${SITE}${lp(locale, '/')}` },
      { '@type': 'ListItem', position: 2, name: t.blog, item: `${SITE}${lp(locale, '/blog')}` },
      { '@type': 'ListItem', position: 3, name: c.h1, item: url },
    ] },
  ];
  if (c.faq?.length) jsonLd.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: c.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plainText(f.a) } })) });

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <Link href={lp(locale, '/blog')} className="text-sm text-teal-700 hover:underline mb-6 inline-block">{t.all}</Link>
      <div className="flex items-center gap-3 mb-3 text-xs">
        {c.category && <span className="font-medium text-teal-700 bg-teal-50 px-2 py-0.5 rounded">{c.category}</span>}
        {c.date && <span className="text-gray-400">{t.updated} {new Date(c.date).toLocaleDateString(t.dateLocale, { year: 'numeric', month: 'long', day: 'numeric' })}</span>}
      </div>
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{c.h1}</h1>
      <p className="mt-4 text-lg text-gray-600">{c.lead}</p>
      {c.sections.length > 3 && (
        <nav className="mt-8 rounded-2xl bg-gray-50 p-5" aria-label={t.toc}>
          <p className="font-semibold text-gray-900">{t.toc}</p>
          <ol className="mt-2 list-decimal pl-5 space-y-1 text-[15px]">
            {c.sections.map((s, i) => <li key={i}><a href={`#s${i + 1}`} className="text-teal-700 hover:underline">{s.h2}</a></li>)}
          </ol>
        </nav>
      )}
      <div className="mt-10 space-y-10">
        {c.sections.map((s, i) => (
          <section key={i} id={`s${i + 1}`} className="scroll-mt-24">
            <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900 mb-4">{s.h2}</h2>
            <Markdown text={s.body} />
          </section>
        ))}
      </div>
      {c.faq?.length > 0 && (
        <section className="mt-12">
          <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.faq}</h2>
          <div className="mt-4 divide-y divide-gray-100 rounded-2xl ring-1 ring-gray-100">
            {c.faq.map((f, i) => (
              <details key={i} className="group px-5 py-4">
                <summary className="cursor-pointer list-none flex items-start justify-between gap-4 font-semibold text-gray-900">{f.q}<span className="mt-1 shrink-0 text-teal-700 group-open:rotate-45 transition-transform" aria-hidden="true">+</span></summary>
                <div className="mt-3"><Markdown text={f.a} className="!text-[16px]" /></div>
              </details>
            ))}
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="font-semibold text-gray-900">{t.related}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {related.map(w => <li key={w.slug}><Link href={lp(locale, `/services/${w.slug}`)} className="inline-block rounded-full bg-teal-50 text-teal-800 px-4 py-2 text-sm font-medium hover:bg-teal-100">{locale === 'ru' && w.name_ru ? w.name_ru : w.name}</Link></li>)}
          </ul>
        </section>
      )}
      <GuideCta locale={locale} />
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />)}
    </div>
  );
}

function GuideCta({ locale }: { locale: Locale }) {
  const t = T[locale];
  return (
    <div className="mt-12 rounded-3xl bg-teal-50 p-6 sm:p-8">
      <h2 className="text-xl font-bold text-gray-900">{t.ctaTitle}</h2>
      <p className="mt-2 text-gray-600">{t.ctaText}</p>
      <div className="mt-5"><QuickTask tone="light" id="quick-task-guide" locale={locale} /></div>
    </div>
  );
}
