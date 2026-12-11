import type { Metadata } from 'next';
import Link from 'next/link';
import QuickTask from '@/components/landing/QuickTask';
import { getServiceFacts, getWorkTypes, type ServiceFacts } from '@/lib/api';
import { alternates, lp, type Locale } from '@/lib/i18n';

/** Work types on the price table, in the order students look for them. */
const PRICE_TYPES = ['course-works', 'diploma-works', 'masters-works', 'bachelor-work', 'essays', 'presentations', 'reports', 'laboratory-works',
  'control-works', 'practice-report', 'course-project', 'scientific-article', 'thesis', 'report', 'problem-solving', 'tests'];

const fmt = (n: number) => n.toLocaleString('uk-UA').replace(/ /g, ' ');

const PRICES = {
  uk: {
    title: 'Ціни на курсові, дипломні та інші студентські роботи',
    description: 'Скільки коштує курсова, дипломна, есе чи презентація: реальні ціни з пропозицій експертів за рік і від чого залежить вартість роботи.',
    h1: 'Ціни на студентські роботи',
    lead: 'Ціну пропонують самі експерти у відгуках на ваше завдання. Нижче — що вони пропонували за останні 12 місяців: від нижньої чверті до складних і термінових замовлень.',
    th: ['Тип роботи', 'Від', 'Зазвичай', 'Складні й термінові'], note: 'Ціни оновлюються автоматично з пропозицій експертів на платформі.',
    factorsTitle: 'Від чого залежить ціна',
    factors: [
      { t: 'Обсяг і тип роботи', d: 'Есе на 3–5 сторінок і магістерська на 90 сторінок — різні за часом задачі. Чим більше розділів, розрахунків і джерел, тим вища ціна.' },
      { t: 'Термін', d: 'Запас у тиждень-два дає більше пропозицій і нижчі ціни. Термінові замовлення можливі, якщо експерт погодиться, але коштують дорожче.' },
      { t: 'Предмет і складність', d: 'Вузькі технічні й економічні дисципліни з розрахунками, кресленнями чи програмами зазвичай дорожчі за гуманітарні.' },
      { t: 'Вимоги кафедри', d: 'Методичка, конкретні джерела, оформлення за ДСТУ, практична частина на даних підприємства — усе це варто вказати одразу, щоб ціна була точною.' },
    ],
    payTitle: 'Що входить у вартість і як оплатити',
    pay: [
      'На картці відгуку ви бачите ціну експерта. Комісію сервісу видно у вікні вибору експерта ще до оплати.',
      'Оплатити можна з балансу на платформі або карткою через LiqPay — при оплаті карткою платіжна система додає свою комісію.',
      'Гроші заморожуються на платформі й переходять експерту лише після того, як ви приймете роботу. Правки в межах завдання — безкоштовні.',
    ],
    ctaTitle: 'Дізнайтеся ціну саме для вашої роботи', ctaText: 'Опишіть завдання — експерти надішлють свої ціни, і ви оберете. Це безкоштовно.',
    howLink: 'Як це працює →',
  },
  ru: {
    title: 'Цены на курсовые, дипломные и другие студенческие работы',
    description: 'Сколько стоит курсовая, дипломная, эссе или презентация: реальные цены из предложений экспертов за год и от чего зависит стоимость работы.',
    h1: 'Цены на студенческие работы',
    lead: 'Цену предлагают сами эксперты в откликах на ваше задание. Ниже — что они предлагали за последние 12 месяцев: от нижней четверти до сложных и срочных заказов.',
    th: ['Вид работы', 'От', 'Обычно', 'Сложные и срочные'], note: 'Цены обновляются автоматически из предложений экспертов на платформе.',
    factorsTitle: 'От чего зависит цена',
    factors: [
      { t: 'Объём и вид работы', d: 'Эссе на 3–5 страниц и магистерская на 90 страниц — разные по времени задачи. Чем больше разделов, расчётов и источников, тем выше цена.' },
      { t: 'Срок', d: 'Запас в неделю-две даёт больше предложений и ниже цены. Срочные заказы возможны, если эксперт согласится, но стоят дороже.' },
      { t: 'Предмет и сложность', d: 'Узкие технические и экономические дисциплины с расчётами, чертежами или программами обычно дороже гуманитарных.' },
      { t: 'Требования кафедры', d: 'Методичка, конкретные источники, оформление по ДСТУ, практическая часть на данных предприятия — всё это стоит указать сразу, чтобы цена была точной.' },
    ],
    payTitle: 'Что входит в стоимость и как оплатить',
    pay: [
      'На карточке отклика вы видите цену эксперта. Комиссию сервиса видно в окне выбора эксперта ещё до оплаты.',
      'Оплатить можно с баланса на платформе или картой через LiqPay — при оплате картой платёжная система добавляет свою комиссию.',
      'Деньги замораживаются на платформе и переходят эксперту только после того, как вы примете работу. Правки в рамках задания — бесплатно.',
    ],
    ctaTitle: 'Узнайте цену именно для вашей работы', ctaText: 'Опишите задание — эксперты пришлют свои цены, и вы выберете. Это бесплатно.',
    howLink: 'Как это работает →',
  },
};

export const pricesMetadata = (locale: Locale): Metadata => ({ title: PRICES[locale].title, description: PRICES[locale].description, alternates: alternates(locale, '/prices') });

export async function PricesPage({ locale }: { locale: Locale }) {
  const t = PRICES[locale];
  const workTypes = await getWorkTypes().catch(() => []);
  const rows = (await Promise.all(PRICE_TYPES.map(async slug => {
    const w = workTypes.find(x => x.slug === slug);
    if (!w) return null;
    const f: ServiceFacts | null = await getServiceFacts(w.code).catch(() => null);
    return f?.prices ? { slug, name: locale === 'ru' && w.name_ru ? w.name_ru : w.name, p: f.prices } : null;
  }))).filter((r): r is NonNullable<typeof r> => !!r);
  const offerLd = {
    '@context': 'https://schema.org', '@type': 'OfferCatalog', name: t.h1,
    itemListElement: rows.map(r => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: r.name }, priceSpecification: { '@type': 'PriceSpecification', priceCurrency: 'UAH', minPrice: r.p.from } })),
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{t.h1}</h1>
      <p className="mt-3 text-lg text-gray-600 max-w-3xl">{t.lead}</p>
      {rows.length > 0 && (
        <div className="mt-8 overflow-x-auto rounded-2xl ring-1 ring-gray-100">
          <table className="w-full min-w-[560px] text-left text-[15px]">
            <thead className="bg-gray-50 text-gray-500 text-sm">
              <tr>{t.th.map((h, i) => <th key={h} scope="col" className={`px-4 py-3 font-medium ${i ? 'text-right' : ''}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map(r => (
                <tr key={r.slug}>
                  <th scope="row" className="px-4 py-1.5 font-medium"><Link href={lp(locale, `/services/${r.slug}`)} className="inline-block py-1.5 text-teal-700 hover:underline">{r.name}</Link></th>
                  <td className="px-4 py-3 text-right font-semibold text-gray-900 whitespace-nowrap">{fmt(r.p.from)} ₴</td>
                  <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">{fmt(r.p.median)} ₴</td>
                  <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">{fmt(r.p.p75)} ₴+</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-sm text-gray-400">{t.note}</p>

      <section className="mt-12">
        <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.factorsTitle}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {t.factors.map(f => (
            <div key={f.t} className="rounded-2xl bg-gray-50 p-5">
              <h3 className="font-semibold text-gray-900">{f.t}</h3>
              <p className="mt-1.5 text-[15px] leading-6 text-gray-600">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.payTitle}</h2>
        <ul className="mt-4 list-disc pl-6 space-y-2 text-[17px] leading-7 text-gray-700 marker:text-teal-600">{t.pay.map(p => <li key={p}>{p}</li>)}</ul>
        <Link href={lp(locale, '/how-it-works')} className="mt-4 inline-block text-teal-700 font-semibold hover:underline">{t.howLink}</Link>
      </section>

      <section className="mt-12 rounded-3xl bg-teal-50 p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold text-gray-900">{t.ctaTitle}</h2>
        <p className="mt-2 text-gray-600">{t.ctaText}</p>
        <div className="mt-5"><QuickTask tone="light" id="quick-task-prices" locale={locale} /></div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(offerLd) }} />
    </div>
  );
}

const HOW = {
  uk: {
    title: 'Як це працює: замовлення роботи через безпечну угоду',
    description: 'Як замовити курсову чи іншу роботу на Шпаргалочці: завдання, пропозиції експертів, оплата через безпечну угоду, 10 днів на перевірку, правки й повернення коштів.',
    h1: 'Як це працює',
    lead: 'Шпаргалочка — біржа, де студенти публікують завдання, а експерти з рейтингом пропонують ціну. Ви обираєте самі, а гроші захищені до приймання роботи.',
    steps: [
      { t: 'Створіть завдання', d: 'Вкажіть тип роботи, предмет, тему, термін і вимоги, прикріпіть методичку чи файли. Бюджет — за бажанням. Це безкоштовно. Модератор перевіряє завдання й публікує його на біржі.' },
      { t: 'Отримайте пропозиції', d: 'Експерти, які працюють з вашим предметом, надсилають ціну й коментар. У кожного — профіль з рейтингом, відгуками й кількістю виконаних робіт. Поставте уточнювальні питання в чаті ще до вибору.' },
      { t: 'Оберіть експерта й оплатіть', d: 'Оплатіть з балансу або карткою через LiqPay. Гроші заморожуються на платформі — експерт їх не отримує, доки ви не приймете роботу. Експерт підтверджує старт протягом 12 годин.' },
      { t: 'Спілкуйтеся в чаті', d: 'Файли, проміжні частини й уточнення — у чаті замовлення на сайті або в Telegram-боті. Контакти не передаються: так угоду захищає гарантія.' },
      { t: 'Перевірте й прийміть роботу', d: 'Після терміну здачі у вас є 10 днів, щоб перевірити роботу й показати викладачу. Правки в межах завдання — безкоштовні. Нові вимоги оформлюються як доопрацювання за доплату.' },
      { t: 'Залиште відгук', d: 'Після приймання експерт отримує оплату, а ви оцінюєте якість, швидкість, оформлення, ввічливість і вчасність. Саме з цих оцінок складається рейтинг.' },
    ],
    safeTitle: 'Що, якщо щось пішло не так',
    safe: [
      { t: 'Експерт не підтвердив старт', d: 'Завдання повертається на біржу, а гроші — на ваш баланс. Можна обрати іншого експерта.' },
      { t: 'Робота не відповідає завданню', d: 'Попросіть правки або запропонуйте перерахунок — повернення частини оплати. Якщо не домовилися, покличте адміністратора в чат.' },
      { t: 'Потрібно більше, ніж було в завданні', d: 'Експерт може запропонувати доопрацювання за доплату. Ви погоджуєтеся або ні — без цього нічого не змінюється.' },
    ],
    notifyTitle: 'Сповіщення', notify: 'Про нові пропозиції, повідомлення й здачу роботи ми повідомляємо на сайті, поштою або в Telegram — канали ви обираєте в налаштуваннях.',
    ctaTitle: 'Почніть з опису завдання', ctaText: 'Це безкоштовно й ні до чого не зобов’язує.', prices: 'Ціни на роботи →',
  },
  ru: {
    title: 'Как это работает: заказ работы через безопасную сделку',
    description: 'Как заказать курсовую или другую работу на Шпаргалочке: задание, предложения экспертов, оплата через безопасную сделку, 10 дней на проверку, правки и возврат.',
    h1: 'Как это работает',
    lead: 'Шпаргалочка — биржа, где студенты публикуют задания, а эксперты с рейтингом предлагают цену. Вы выбираете сами, а деньги защищены до приёмки работы.',
    steps: [
      { t: 'Создайте задание', d: 'Укажите вид работы, предмет, тему, срок и требования, приложите методичку или файлы. Бюджет — по желанию. Это бесплатно. Модератор проверяет задание и публикует его на бирже.' },
      { t: 'Получите предложения', d: 'Эксперты, которые работают с вашим предметом, присылают цену и комментарий. У каждого — профиль с рейтингом, отзывами и числом выполненных работ. Задайте уточняющие вопросы в чате ещё до выбора.' },
      { t: 'Выберите эксперта и оплатите', d: 'Оплатите с баланса или картой через LiqPay. Деньги замораживаются на платформе — эксперт их не получает, пока вы не примете работу. Эксперт подтверждает старт в течение 12 часов.' },
      { t: 'Общайтесь в чате', d: 'Файлы, промежуточные части и уточнения — в чате заказа на сайте или в Telegram-боте. Контакты не передаются: так сделку защищает гарантия.' },
      { t: 'Проверьте и примите работу', d: 'После срока сдачи у вас есть 10 дней, чтобы проверить работу и показать преподавателю. Правки в рамках задания — бесплатно. Новые требования оформляются как доработка за доплату.' },
      { t: 'Оставьте отзыв', d: 'После приёмки эксперт получает оплату, а вы оцениваете качество, скорость, оформление, вежливость и пунктуальность. Из этих оценок и складывается рейтинг.' },
    ],
    safeTitle: 'Что, если что-то пошло не так',
    safe: [
      { t: 'Эксперт не подтвердил старт', d: 'Задание возвращается на биржу, а деньги — на ваш баланс. Можно выбрать другого эксперта.' },
      { t: 'Работа не соответствует заданию', d: 'Попросите правки или предложите перерасчёт — возврат части оплаты. Если не договорились, позовите администратора в чат.' },
      { t: 'Нужно больше, чем было в задании', d: 'Эксперт может предложить доработку за доплату. Вы соглашаетесь или нет — без этого ничего не меняется.' },
    ],
    notifyTitle: 'Уведомления', notify: 'О новых предложениях, сообщениях и сдаче работы мы сообщаем на сайте, по почте или в Telegram — каналы вы выбираете в настройках.',
    ctaTitle: 'Начните с описания задания', ctaText: 'Это бесплатно и ни к чему не обязывает.', prices: 'Цены на работы →',
  },
};

export const howMetadata = (locale: Locale): Metadata => ({ title: HOW[locale].title, description: HOW[locale].description, alternates: alternates(locale, '/how-it-works') });

export function HowItWorksPage({ locale }: { locale: Locale }) {
  const t = HOW[locale];
  const howLd = { '@context': 'https://schema.org', '@type': 'HowTo', name: t.h1, description: t.lead, step: t.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.t, text: s.d })) };
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="font-[family-name:var(--font-heading)] text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">{t.h1}</h1>
      <p className="mt-3 text-lg text-gray-600">{t.lead}</p>
      <ol className="mt-10 space-y-5">
        {t.steps.map((s, i) => (
          <li key={s.t} className="flex gap-4">
            <span className="w-10 h-10 shrink-0 rounded-full bg-teal-700 text-white font-bold flex items-center justify-center">{i + 1}</span>
            <div>
              <h2 className="text-xl font-bold text-gray-900">{s.t}</h2>
              <p className="mt-1 text-[17px] leading-7 text-gray-700">{s.d}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className="mt-12">
        <h2 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold text-gray-900">{t.safeTitle}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {t.safe.map(s => (
            <div key={s.t} className="rounded-2xl bg-gray-50 p-5">
              <h3 className="font-semibold text-gray-900">{s.t}</h3>
              <p className="mt-1.5 text-[15px] leading-6 text-gray-600">{s.d}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="mt-12">
        <h2 className="text-xl font-bold text-gray-900">{t.notifyTitle}</h2>
        <p className="mt-2 text-[17px] leading-7 text-gray-700">{t.notify}</p>
        <Link href={lp(locale, '/prices')} className="mt-4 inline-block text-teal-700 font-semibold hover:underline">{t.prices}</Link>
      </section>
      <section className="mt-12 rounded-3xl bg-teal-50 p-6 sm:p-8">
        <h2 className="text-2xl font-extrabold text-gray-900">{t.ctaTitle}</h2>
        <p className="mt-2 text-gray-600">{t.ctaText}</p>
        <div className="mt-5"><QuickTask tone="light" id="quick-task-how" locale={locale} /></div>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(howLd) }} />
    </div>
  );
}
