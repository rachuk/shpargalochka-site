import type { Metadata } from 'next';
import Link from 'next/link';
import { getPopularServices, getReviews, getStats, getTopExperts, isShowcaseReview, publicName, type PublicExpert, type PublicReview } from '@/lib/api';
import { getBlogPosts } from '@/lib/blog-data';
import QuickTask from '@/components/landing/QuickTask';
import { ServiceIcon } from '@/components/landing/ServiceIcon';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  title: { absolute: 'Шпаргалочка — курсові, дипломні та інші роботи від перевірених експертів' },
  description: 'Опишіть завдання — експерти з рейтингом і відгуками запропонують ціну. Оплата через безпечну угоду: гроші заморожені до приймання роботи, 10 днів гарантії.',
};

const TELEGRAM_BOT = 'https://t.me/Shpargalochka_bot';

const FAQ = [
  { q: 'Скільки коштує робота?', a: 'Ціну пропонують самі експерти у відгуках на ваше завдання — ви порівнюєте й обираєте. Ціна залежить від типу роботи, обсягу та терміну. Біля кожної послуги показано, від якої суми зазвичай починаються пропозиції.' },
  { q: 'Як захищені мої гроші?', a: 'Ви оплачуєте завдання на платформі, і гроші заморожуються. Експерт отримує їх лише після того, як ви приймете роботу. Якщо робота не підійде, запропонуйте перерахунок або покличте адміністратора — кошти повернуться на баланс.' },
  { q: 'Що, якщо потрібні правки?', a: 'Після здачі є 10 днів гарантії: правки в межах завдання експерт робить безкоштовно. Нові вимоги, яких не було в завданні, можна замовити як доопрацювання за доплату.' },
  { q: 'Як швидко знайдеться експерт?', a: 'Зазвичай перші відгуки приходять протягом години після публікації. Термінові завдання краще позначати в описі — так експерти одразу бачать, чи встигнуть.' },
  { q: 'Чи бачить експерт мої контакти?', a: 'Ні. Ви спілкуєтеся в чаті на сайті або в Telegram-боті, контакти не передаються. Обмін контактами заборонений правилами — так угоду захищає гарантія.' },
  { q: 'Як оплатити?', a: 'Карткою через LiqPay або з балансу на платформі. Комісію сервісу видно ще до оплати, у вікні вибору експерта.' },
];

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-label={`Оцінка ${value.toFixed(1)} з 5`}>
      {[1, 2, 3, 4, 5].map(i => (
        <svg key={i} className={`w-4 h-4 ${value >= i - 0.25 ? 'text-amber-400' : 'text-gray-200'}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.37 1.12l1.07 3.3c.3.91-.75 1.68-1.54 1.11l-2.8-2.03a1 1 0 00-1.17 0l-2.8 2.03c-.78.57-1.84-.2-1.54-1.12l1.07-3.29a1 1 0 00-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" />
        </svg>
      ))}
    </span>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map(w => Array.from(w)[0]).slice(0, 2).join('').toUpperCase();
}

const AVATAR_TONES = ['bg-teal-600', 'bg-sky-600', 'bg-violet-600', 'bg-amber-600', 'bg-rose-600', 'bg-emerald-600'];

function ExpertRow({ e, i }: { e: PublicExpert; i: number }) {
  const name = publicName(e.name, 'Експерт');
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_8px_30px_rgba(2,6,23,0.18)]">
      <span className={`w-11 h-11 rounded-full ${AVATAR_TONES[i % AVATAR_TONES.length]} text-white font-bold flex items-center justify-center shrink-0`}>{initials(name)}</span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-900 truncate">{name}</p>
        <p className="text-[12px] text-gray-500 truncate">{e.subjects?.slice(0, 2).map(x => x.name).join(', ') || 'Різні предмети'}</p>
      </div>
      <div className="text-right shrink-0">
        <p className="text-sm font-bold text-gray-900 inline-flex items-center gap-1">
          <svg className="w-4 h-4 text-amber-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.37 1.12l1.07 3.3c.3.91-.75 1.68-1.54 1.11l-2.8-2.03a1 1 0 00-1.17 0l-2.8 2.03c-.78.57-1.84-.2-1.54-1.12l1.07-3.29a1 1 0 00-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" /></svg>
          {e.average_rating.toFixed(1)}
        </p>
        <p className="text-[12px] text-gray-500">{e.total_tasks} робіт</p>
      </div>
    </div>
  );
}

function ReviewCard({ r }: { r: PublicReview }) {
  return (
    <figure className="flex flex-col rounded-2xl bg-white p-6 ring-1 ring-gray-100 shadow-sm h-full">
      <div className="flex items-center justify-between gap-3">
        <Stars value={r.rating} />
        {r.work_type_name && <span className="text-[12px] text-gray-400 truncate">{r.work_type_name}</span>}
      </div>
      <blockquote className="mt-3 text-[15px] leading-6 text-gray-700 line-clamp-6 flex-1">«{(r.text || '').trim()}»</blockquote>
      <figcaption className="mt-4 text-sm">
        <span className="font-semibold text-gray-900">{publicName(r.customer_name)}</span>
        <span className="text-gray-400"> · {new Date(r.date).toLocaleDateString('uk-UA', { month: 'long', year: 'numeric' })}</span>
      </figcaption>
    </figure>
  );
}

function SectionTitle({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="text-center max-w-2xl mx-auto mb-12">
      <p className="text-sm font-semibold text-teal-600 uppercase tracking-wider">{eyebrow}</p>
      <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{title}</h2>
      {sub && <p className="mt-3 text-gray-500 text-lg">{sub}</p>}
    </div>
  );
}

export default async function HomePage() {
  const [stats, services, withText, overall, experts] = await Promise.all([
    getStats().catch(() => null),
    getPopularServices(12).catch(() => []),
    getReviews({ limit: 40, withText: true, quality: true }).catch(() => null),
    getReviews({ limit: 1 }).catch(() => null),
    getTopExperts(4).catch(() => []),
  ]);
  const posts = getBlogPosts().slice(0, 3);
  // Totals over all ratings; the cards show reviews that read as feedback.
  const summary = overall?.summary ?? null;
  const rating = summary?.average_rating ?? stats?.average_rating ?? null;
  const reviewsTotal = summary?.total_reviews ?? stats?.total_reviews ?? null;
  const showcase = (withText?.reviews ?? []).filter(isShowcaseReview).slice(0, 6);

  const faqJsonLd = {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  const siteJsonLd = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Шпаргалочка', url: 'https://shpargalochka.org.ua', inLanguage: 'uk' };

  return (
    <>
      {/* Hero: the order starts right here. */}
      <section className="hero-gradient hero-glow text-white relative overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 pt-14 pb-16 sm:pt-20 sm:pb-24 relative z-10">
          <div className="grid lg:grid-cols-[1.15fr_1fr] gap-12 items-center">
            <div>
              <div className="flex flex-wrap gap-2 mb-6">
                {['Безпечна угода', 'Гарантія 10 днів', 'Повернення коштів'].map(t => (
                  <span key={t} className="inline-flex items-center gap-1.5 text-xs font-medium bg-white/10 text-teal-100 px-3 py-1.5 rounded-full ring-1 ring-white/15">
                    <svg className="w-3.5 h-3.5 text-teal-300" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true"><path fillRule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-8 8a1 1 0 01-1.4 0l-4-4a1 1 0 011.4-1.4L8 12.6l7.3-7.3a1 1 0 011.4 0z" clipRule="evenodd" /></svg>
                    {t}
                  </span>
                ))}
              </div>
              <h1 className="font-[family-name:var(--font-heading)] text-[2.4rem] leading-[1.08] sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight">
                Курсові, дипломні та інші роботи — <span className="gradient-text">від перевірених експертів</span>
              </h1>
              <p className="mt-5 text-lg text-gray-300 max-w-xl leading-relaxed">
                Опишіть завдання — експерти самі запропонують ціну. Гроші заморожені на платформі, доки ви не приймете роботу.
              </p>
              <div className="mt-8 max-w-xl">
                <QuickTask />
                <p className="mt-3 text-sm text-gray-400">
                  Зручніше в Telegram? <a href={TELEGRAM_BOT} target="_blank" rel="noopener noreferrer" className="text-teal-300 hover:text-teal-200 font-medium underline-offset-2 hover:underline">Замовте через бота</a>
                </p>
              </div>
              {(rating || stats) && (
                <dl className="mt-9 flex flex-wrap gap-x-8 gap-y-3">
                  {rating && <div><dt className="sr-only">Середня оцінка</dt><dd className="flex items-center gap-2"><span className="text-2xl font-bold">{rating.toFixed(1)}</span><Stars value={rating} /></dd><dd className="text-[13px] text-gray-400">{reviewsTotal ? `${reviewsTotal.toLocaleString('uk-UA')} оцінок` : 'середня оцінка'}</dd></div>}
                  {stats && <div><dt className="sr-only">Виконано</dt><dd className="text-2xl font-bold">{stats.completed_orders.toLocaleString('uk-UA')}</dd><dd className="text-[13px] text-gray-400">виконаних робіт</dd></div>}
                  {stats && <div><dt className="sr-only">Експертів</dt><dd className="text-2xl font-bold">{stats.total_executors}</dd><dd className="text-[13px] text-gray-400">експертів</dd></div>}
                </dl>
              )}
            </div>

            {experts.length > 0 && (
              <div className="hidden lg:block relative">
                <div className="absolute -inset-6 bg-teal-400/10 blur-3xl rounded-full" aria-hidden="true" />
                <div className="relative rounded-3xl bg-white/5 ring-1 ring-white/10 p-5 backdrop-blur">
                  <p className="text-sm text-teal-100/80 mb-3">Експерти з найвищим рейтингом</p>
                  <div className="space-y-3">{experts.map((e, i) => <ExpertRow key={e.id} e={e} i={i} />)}</div>
                  <p className="mt-4 text-[13px] text-teal-100/70">Рейтинг рахується лише з оцінок замовників після приймання роботи.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Phones: the experts card sits in the hero only on wide screens. */}
      {experts.length > 0 && (
        <section className="lg:hidden bg-[#0F172A] px-4 pb-10 -mt-px">
          <p className="text-sm text-teal-100/80 mb-3">Експерти з найвищим рейтингом</p>
          <div className="space-y-3">{experts.slice(0, 3).map((e, i) => <ExpertRow key={e.id} e={e} i={i} />)}</div>
        </section>
      )}

      {/* How it works */}
      <section id="how" className="py-20 bg-white scroll-mt-16">
        <div className="max-w-6xl mx-auto px-4">
          <SectionTitle eyebrow="Як це працює" title="Від завдання до готової роботи" sub="Чотири кроки, і на кожному гроші під захистом платформи." />
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { t: 'Опишіть завдання', d: 'Тип роботи, предмет, термін і файли. Це безкоштовно й ні до чого не зобов’язує.' },
              { t: 'Отримайте пропозиції', d: 'Експерти напишуть ціну й коментар. Порівняйте рейтинг, відгуки та кількість робіт.' },
              { t: 'Оберіть і оплатіть', d: 'Гроші заморожуються на платформі. Експерт отримає їх лише після приймання роботи.' },
              { t: 'Прийміть роботу', d: '10 днів на перевірку й безкоштовні правки. Не підійде — повернемо кошти.' },
            ].map((s, i) => (
              <li key={s.t} className="relative rounded-2xl bg-gray-50 p-6">
                <span className="w-9 h-9 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center">{i + 1}</span>
                <h3 className="mt-4 font-semibold text-lg text-gray-900">{s.t}</h3>
                <p className="mt-1.5 text-[15px] leading-6 text-gray-600">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Popular services with real starting prices */}
      {services.length > 0 && (
        <section className="py-20 bg-gray-50">
          <div className="max-w-6xl mx-auto px-4">
            <SectionTitle eyebrow="Послуги" title="Що найчастіше замовляють" sub="Ціни — з реальних пропозицій експертів на платформі." />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {services.slice(0, 9).map(s => (
                <Link key={s.code} href={`/services/${s.slug}`}
                  className="group flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-gray-100 hover:ring-teal-300 hover:shadow-lg transition-all">
                  <span className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><ServiceIcon slug={s.slug} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-gray-900 group-hover:text-teal-700">{s.name}</span>
                    <span className="block text-[13px] text-gray-500">{s.experts} {s.experts % 10 === 1 && s.experts % 100 !== 11 ? 'експерт' : 'експертів'}</span>
                  </span>
                  {s.price_from ? <span className="text-right shrink-0"><span className="block text-[12px] text-gray-400">від</span><span className="font-bold text-gray-900 whitespace-nowrap">{s.price_from.toLocaleString('uk-UA')} ₴</span></span> : null}
                </Link>
              ))}
            </div>
            <div className="text-center mt-10">
              <Link href="/services" className="inline-flex items-center gap-2 text-teal-700 font-semibold hover:underline">Усі 55+ типів робіт →</Link>
            </div>
          </div>
        </section>
      )}

      {/* Guarantees */}
      <section className="bg-[#0F3D3A] text-white py-20">
        <div className="max-w-6xl mx-auto px-4">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-teal-300 uppercase tracking-wider">Безпечна угода</p>
            <h2 className="mt-2 font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight">Ризикуєте лише часом на опис завдання</h2>
          </div>
          <div className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { t: 'Оплата після приймання', d: 'Експерт отримує гроші лише тоді, коли ви прийняли роботу.' },
              { t: '10 днів гарантії', d: 'Час на перевірку викладачем і безкоштовні правки в межах завдання.' },
              { t: 'Повернення коштів', d: 'Робота не відповідає завданню — перерахунок або повне повернення на баланс.' },
              { t: 'Підтримка в чаті', d: 'Не домовилися з експертом — адміністратор підключиться до вашого чату.' },
            ].map(g => (
              <div key={g.t} className="rounded-2xl bg-white/5 ring-1 ring-white/10 p-6">
                <h3 className="font-semibold text-lg">{g.t}</h3>
                <p className="mt-2 text-[15px] leading-6 text-teal-100/80">{g.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Real reviews */}
      {showcase.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-6xl mx-auto px-4">
            <SectionTitle eyebrow="Відгуки" title="Що пишуть замовники"
              sub={summary ? `${summary.average_rating.toFixed(1)} з 5 · ${summary.total_reviews.toLocaleString('uk-UA')} оцінок після приймання робіт · ${Math.round(summary.recommend_rate)}% рекомендують експерта` : undefined} />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {showcase.map(r => <ReviewCard key={r.id} r={r} />)}
            </div>
            <div className="text-center mt-10">
              <Link href="/reviews" className="inline-flex items-center gap-2 text-teal-700 font-semibold hover:underline">Усі відгуки →</Link>
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="py-20 bg-gray-50">
        <div className="max-w-3xl mx-auto px-4">
          <SectionTitle eyebrow="Питання" title="Часті запитання" />
          <div className="space-y-3">
            {FAQ.map(f => (
              <details key={f.q} className="group rounded-2xl bg-white ring-1 ring-gray-100 p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex items-center justify-between gap-4 cursor-pointer font-semibold text-gray-900 list-none">
                  {f.q}
                  <svg className="w-5 h-5 text-gray-400 transition-transform group-open:rotate-180 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                </summary>
                <p className="mt-3 text-[15px] leading-6 text-gray-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Blog */}
      {posts.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-6xl mx-auto px-4">
            <SectionTitle eyebrow="Блог" title="Корисне для навчання" />
            <div className="grid md:grid-cols-3 gap-5">
              {posts.map(p => (
                <Link key={p.slug} href={`/blog/${p.slug}`} className="group rounded-2xl ring-1 ring-gray-100 p-6 hover:ring-teal-300 hover:shadow-lg transition-all">
                  <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">{p.category}</span>
                  <h3 className="mt-3 font-semibold text-lg text-gray-900 group-hover:text-teal-700">{p.title}</h3>
                  <p className="mt-2 text-sm text-gray-500 line-clamp-2">{p.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Final call to action */}
      <section className="hero-gradient text-white py-20">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <h2 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight">Розкажіть, що потрібно</h2>
          <p className="mt-3 text-gray-300 text-lg">Експерти побачать завдання й запропонують ціну — а ви оберете найкращого.</p>
          <div className="mt-8 text-left"><QuickTask cta="Почати" id="quick-task-bottom" /></div>
        </div>
      </section>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }} />
    </>
  );
}
