import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPopularServices, getReviews, getWorkTypes, isShowcaseReview, publicName } from '@/lib/api';
import QuickTask from '@/components/landing/QuickTask';

const TELEGRAM_BOT = 'https://t.me/Shpargalochka_bot';

type Props = { params: Promise<{ slug: string }> };

const SERVICE_CONTENT: Record<string, { intro: string; sections: { title: string; text: string }[] }> = {
  'course-works': {
    intro: 'Курсова робота — обов\'язковий елемент навчального плану, який демонструє вміння студента самостійно досліджувати тему. Зазвичай обсяг становить 25–40 сторінок і включає теоретичну та практичну частини.',
    sections: [
      { title: 'Структура курсової роботи', text: 'Типова курсова складається зі вступу (актуальність, мета, завдання, об\'єкт і предмет дослідження), двох-трьох розділів (теоретичний огляд + практичний аналіз), висновків та списку використаних джерел. Кожен розділ ділиться на 2–3 підрозділи.' },
      { title: 'Оформлення за стандартами', text: 'Курсова оформлюється за ДСТУ 3008:2015 або за методичними вказівками вашого ВНЗ. Шрифт Times New Roman 14 pt, міжрядковий інтервал 1.5, поля: ліве — 30 мм, праве — 10 мм, верхнє та нижнє — 20 мм. Нумерація сторінок — у правому верхньому куті.' },
      { title: 'Типові помилки', text: 'Найпоширеніші помилки: копіювання тексту без перефразування (низька унікальність), відсутність власних висновків, невідповідність між метою та висновками, застарілі джерела (старіше 5 років для більшості дисциплін).' },
    ],
  },
  'diploma-works': {
    intro: 'Дипломна робота — підсумковий кваліфікаційний проєкт, від якого залежить успішне завершення навчання. Обсяг бакалаврської зазвичай 50–70 сторінок, спеціаліста — 70–90 сторінок.',
    sections: [
      { title: 'Етапи написання', text: 'Робота починається з вибору теми та наукового керівника. Далі — складання плану, збір літератури, написання теоретичного розділу, проведення дослідження (практична частина), формулювання висновків. Весь процес зазвичай займає 2–4 місяці.' },
      { title: 'Вимоги до практичної частини', text: 'Практична частина повинна містити конкретне дослідження: аналіз підприємства, експеримент, соціологічне опитування або розрахунки. Результати підкріплюються таблицями, графіками та діаграмами з інтерпретацією даних.' },
      { title: 'Підготовка до захисту', text: 'Для захисту потрібні: друкований примірник роботи, рецензія, відгук наукового керівника, презентація (12–15 слайдів) та доповідь на 7–10 хвилин. Комісія оцінює якість дослідження, вміння відповідати на питання та впевненість виступу.' },
    ],
  },
  'reports': {
    intro: 'Реферат — короткий огляд теми на основі аналізу кількох наукових джерел. Типовий обсяг — 10–15 сторінок. Хоча це найпростіший вид академічної роботи, якісний реферат потребує структурованого підходу.',
    sections: [
      { title: 'Як обрати та розкрити тему', text: 'Тему варто звузити до конкретного аспекту. Замість «Екологічні проблеми» краще «Вплив мікропластику на морську екосистему». Використовуйте 5–10 джерел, порівнюйте позиції різних авторів, додавайте власний аналіз.' },
      { title: 'Структура реферату', text: 'Вступ (1 сторінка) — актуальність, мета. Основна частина (8–12 сторінок) — розкриття теми по пунктах. Висновки (1 сторінка) — стисле резюме. Список літератури — мінімум 5 джерел, оформлених за ДСТУ 8302:2015.' },
    ],
  },
  'control-works': {
    intro: 'Контрольна робота перевіряє знання студента з конкретної дисципліни. Може містити теоретичні питання, практичні задачі або їх комбінацію. Часто є обов\'язковою для допуску до екзамену.',
    sections: [
      { title: 'Підходи до розв\'язання', text: 'Теоретичні питання вимагають розгорнутої відповіді з аргументами та прикладами. Практичні задачі — покрокового розв\'язання з формулами та поясненнями. Кожен крок повинен бути обґрунтований.' },
      { title: 'Оформлення контрольної', text: 'Зазвичай контрольна оформлюється в зошиті або друкованому вигляді. Кожне завдання починається з нової сторінки, умова задачі переписується повністю. В кінці — список використаної літератури, якщо є теоретичні питання.' },
    ],
  },
  'masters-works': {
    intro: 'Магістерська робота — це повноцінне наукове дослідження обсягом 80–120 сторінок, яке демонструє здатність до самостійної наукової роботи, критичного аналізу та вирішення складних професійних завдань.',
    sections: [
      { title: 'Відмінності від дипломної', text: 'Магістерська вимагає більш глибокого наукового підходу: обов\'язковий літературний огляд міжнародних джерел, власна методологія дослідження, статистичний аналіз даних. Часто потрібна наукова публікація або апробація результатів на конференції.' },
      { title: 'Методологія дослідження', text: 'Другий розділ описує методи: кількісні (кореляційний, регресійний аналіз), якісні (інтерв\'ю, контент-аналіз) або змішані. Важливо обґрунтувати вибір методів та показати їх відповідність меті дослідження.' },
      { title: 'Наукова новизна', text: 'Магістерська повинна містити елемент наукової новизни: нове трактування, удосконалений метод, результати, що раніше не публікувались. Це головний критерій оцінки на захисті.' },
    ],
  },
  'essays': {
    intro: 'Есе — вільна форма академічного тексту, де автор висловлює власну позицію з аргументацією. Обсяг зазвичай 2–5 сторінок. Цінується оригінальність думки, логіка аргументів та стиль викладу.',
    sections: [
      { title: 'Як побудувати аргументацію', text: 'Сформулюйте тезу — головну думку есе. Підкріпіть її 3–4 аргументами з прикладами (факти, статистика, цитати авторитетних авторів). Розгляньте контраргументи та поясніть, чому ваша позиція сильніша.' },
      { title: 'Стилістика академічного есе', text: 'Уникайте розмовної мови, але зберігайте живість тексту. Використовуйте зв\'язкові слова (по-перше, з іншого боку, отже). Кожен абзац — одна думка. Висновок не повторює вступ, а підсумовує аргументацію.' },
    ],
  },
  'presentations': {
    intro: 'Академічна презентація — візуальний супровід доповіді або захисту роботи. Якісна презентація допомагає структурувати виступ та утримати увагу аудиторії.',
    sections: [
      { title: 'Правила ефективної презентації', text: 'Правило «один слайд — одна думка». Мінімум тексту, максимум візуалізації: графіки, схеми, таблиці. Шрифт не менше 24 pt. 12–15 слайдів для захисту дипломної, 8–10 для курсової.' },
      { title: 'Структура для захисту', text: 'Титульний слайд → актуальність → мета та завдання → об\'єкт і предмет → основні результати (3–5 слайдів) → висновки → рекомендації → «Дякую за увагу». Час виступу — 7–10 хвилин.' },
    ],
  },
  'practice-report': {
    intro: 'Звіт з практики — документ, який підтверджує проходження виробничої, навчальної або переддипломної практики. Описує базу практики, виконану роботу та отримані навички.',
    sections: [
      { title: 'Що включає звіт', text: 'Вступ (мета практики, терміни), характеристика підприємства (історія, структура, показники діяльності), опис виконаних завдань по днях/тижнях, аналіз отриманого досвіду, висновки та рекомендації. Додатки: заповнений щоденник практики, характеристика від керівника.' },
      { title: 'Особливості переддипломної практики', text: 'Переддипломна практика безпосередньо пов\'язана з темою дипломної роботи. Звіт повинен містити збір первинних даних для практичної частини: фінансові показники, результати опитувань, аналіз документації підприємства.' },
    ],
  },
};

function getContent(slug: string, name: string) {
  const custom = SERVICE_CONTENT[slug];
  if (custom) return custom;
  return {
    intro: `${name} — це важливий вид навчальної роботи, який вимагає часу, знань та уважності до деталей. Правильний підхід до структури, оформлення та змісту гарантує високу оцінку.`,
    sections: [
      { title: 'На що звернути увагу', text: `При написанні ${name.toLowerCase()} важливо дотримуватись вимог вашого ВНЗ: оформлення за стандартами, актуальні джерела, логічна структура та обґрунтовані висновки.` },
    ],
  };
}

export async function generateStaticParams() {
  const workTypes = await getWorkTypes().catch(() => []);
  return workTypes.map(wt => ({ slug: wt.slug }));
}

async function serviceFacts(slug: string) {
  const popular = await getPopularServices(20).catch(() => []);
  return popular.find(p => p.slug === slug) ?? null;
}

/** "Курсові роботи" -> "курсову роботу" is not derivable; the plain lower-case name reads fine in titles. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [workTypes, facts] = await Promise.all([getWorkTypes().catch(() => []), serviceFacts(slug)]);
  const wt = workTypes.find(t => t.slug === slug);
  if (!wt) return { title: 'Послуга не знайдена' };
  const price = facts?.price_from ? ` — від ${facts.price_from} ₴` : '';
  return {
    alternates: { canonical: `/services/${slug}` },
    title: `${wt.name} на замовлення${price}`,
    description: `${wt.name} на замовлення від експертів з рейтингом і відгуками${facts?.price_from ? `, ціни від ${facts.price_from} ₴` : ''}. Безпечна угода: оплата після приймання роботи, 10 днів гарантії й безкоштовні правки.`,
    openGraph: { title: `${wt.name} на замовлення | Шпаргалочка` },
  };
}

export default async function ServiceDetailPage({ params }: Props) {
  const { slug } = await params;
  const workTypes = await getWorkTypes().catch(() => []);
  const workType = workTypes.find(t => t.slug === slug);
  if (!workType) notFound();

  const [facts, reviews] = await Promise.all([
    serviceFacts(slug),
    getReviews({ limit: 20, withText: true, quality: true, workType: workType.code }).catch(() => null),
  ]);
  const content = getContent(slug, workType.name);
  const related = workTypes.filter(t => t.slug !== slug).slice(0, 8);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: `${workType.name} на замовлення`,
    serviceType: workType.name,
    description: content.intro,
    areaServed: 'UA',
    provider: { '@type': 'Organization', name: 'Шпаргалочка', url: 'https://shpargalochka.org.ua' },
    url: `https://shpargalochka.org.ua/services/${slug}`,
    ...(facts?.price_from ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'UAH', lowPrice: facts.price_from } } : {}),
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Послуги', item: 'https://shpargalochka.org.ua/services' },
      { '@type': 'ListItem', position: 2, name: workType.name, item: `https://shpargalochka.org.ua/services/${slug}` },
    ],
  };

  return (
    <>
      <section className="hero-gradient text-white">
        <div className="max-w-5xl mx-auto px-4 py-12 sm:py-16">
          <nav className="text-sm text-teal-200/80" aria-label="Навігація"><Link href="/services" className="hover:text-white">Послуги</Link> / <span className="text-white">{workType.name}</span></nav>
          <h1 className="mt-3 font-[family-name:var(--font-heading)] text-3xl sm:text-5xl font-extrabold tracking-tight">{workType.name} на замовлення</h1>
          <p className="mt-4 text-lg text-gray-300 max-w-2xl">Опишіть завдання — експерти, які спеціалізуються на цьому, запропонують ціну. Оплата після приймання роботи.</p>
          {facts && (
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
              {facts.price_from ? <div><dt className="text-[13px] text-gray-400">Ціни</dt><dd className="text-xl font-bold">від {facts.price_from.toLocaleString('uk-UA')} ₴</dd></div> : null}
              <div><dt className="text-[13px] text-gray-400">Експертів</dt><dd className="text-xl font-bold">{facts.experts}</dd></div>
            </dl>
          )}
          <div className="mt-8 max-w-2xl">
            <QuickTask workType={workType.code} placeholder="Тема, обсяг і термін — наприклад: 25 сторінок, до 15 числа" />
            <p className="mt-3 text-sm text-gray-400">Або <a href={TELEGRAM_BOT} target="_blank" rel="noopener noreferrer" className="text-teal-300 hover:underline">замовте через Telegram-бот</a></p>
          </div>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 py-14 grid gap-12 lg:grid-cols-[1fr_300px]">
        <article className="min-w-0">
          <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">Що варто знати</h2>
          <p className="mt-3 text-gray-600 text-lg leading-relaxed">{content.intro}</p>
          <div className="mt-8 space-y-8">
            {content.sections.map((sct, i) => (
              <section key={i}>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{sct.title}</h3>
                <p className="text-gray-600 leading-relaxed">{sct.text}</p>
              </section>
            ))}
          </div>

          {reviews && reviews.reviews.filter(isShowcaseReview).length > 0 && (
            <section className="mt-12">
              <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">Відгуки замовників</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {reviews.reviews.filter(isShowcaseReview).slice(0, 4).map(r => (
                  <figure key={r.id} className="rounded-2xl ring-1 ring-gray-100 p-5">
                    <p className="text-amber-500 text-sm font-semibold">★ {r.rating.toFixed(1)}</p>
                    <blockquote className="mt-2 text-[15px] leading-6 text-gray-700 line-clamp-5">«{(r.text || '').trim()}»</blockquote>
                    <figcaption className="mt-3 text-sm font-semibold text-gray-900">{publicName(r.customer_name)}</figcaption>
                  </figure>
                ))}
              </div>
              <Link href="/reviews" className="mt-4 inline-block text-teal-700 font-semibold hover:underline">Усі відгуки →</Link>
            </section>
          )}
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 self-start">
          <div className="rounded-2xl bg-gray-50 p-6">
            <h2 className="font-semibold text-gray-900">Безпечна угода</h2>
            <ul className="mt-3 space-y-2.5 text-[14px] leading-5 text-gray-600">
              <li>Оплата заморожується й переходить експерту лише після приймання роботи.</li>
              <li>10 днів гарантії: правки в межах завдання безкоштовно.</li>
              <li>Не підійде — перерахунок або повернення коштів на баланс.</li>
              <li>Спілкування в чаті платформи, контакти не передаються.</li>
            </ul>
          </div>
          {related.length > 0 && (
            <div className="rounded-2xl ring-1 ring-gray-100 p-6">
              <h2 className="font-semibold text-gray-900">Інші послуги</h2>
              <ul className="mt-3 space-y-2 text-[14px]">
                {related.map(t => <li key={t.slug}><Link href={`/services/${t.slug}`} className="text-teal-700 hover:underline">{t.name}</Link></li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
    </>
  );
}
