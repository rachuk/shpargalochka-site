import type { Metadata } from 'next';
import Link from 'next/link';
import { alternates, lp, type Locale } from '@/lib/i18n';

const ABOUT = {
  uk: {
    title: 'Про нас', description: 'Шпаргалочка — платформа, де студенти обирають експерта за рейтингом, відгуками та ціною. Безпечна угода, правки й підтримка в чаті.',
    h1: 'Про Шпаргалочку', missionTitle: 'Наша місія',
    mission: ['Шпаргалочка — це платформа, де студенти самостійно обирають експерта для своєї навчальної роботи. Ви порівнюєте рейтинги, читаєте реальні відгуки, бачите ціни — і приймаєте рішення на основі прозорої інформації.', 'Ми не призначаємо виконавця за вас. Наша задача — дати інструменти для усвідомленого вибору: рейтингова система, відгуки після кожного виконаного завдання, безпечна угода та чат на сайті й у Telegram-боті.'],
    whyTitle: 'Чому саме ми',
    why: [
      { t: 'Прозорі рейтинги', d: 'Рейтинг кожного експерта формується з оцінок замовників після приймання роботи.' },
      { t: 'Порівняння цін', d: 'Експерти самі пропонують ціну та терміни. Ви обираєте оптимальний варіант для себе.' },
      { t: 'Реальні відгуки', d: 'Відгук можна залишити лише після отримання роботи, тому всі вони — від справжніх замовників.' },
      { t: 'Безпечна оплата й правки', d: 'Гроші заморожені, поки ви не приймете роботу. Після терміну здачі є 10 днів: правки в межах завдання — безкоштовно.' },
    ],
    ctaTitle: 'Готові обрати експерта?', ctaText: 'Опишіть завдання — експерти запропонують ціну, а ви оберете за рейтингом і відгуками.',
    create: 'Створити завдання', experts: 'Переглянути експертів',
  },
  ru: {
    title: 'О нас', description: 'Шпаргалочка — платформа, где студенты выбирают эксперта по рейтингу, отзывам и цене. Безопасная сделка, правки и поддержка в чате.',
    h1: 'О Шпаргалочке', missionTitle: 'Наша миссия',
    mission: ['Шпаргалочка — это платформа, где студенты сами выбирают эксперта для своей учебной работы. Вы сравниваете рейтинги, читаете реальные отзывы, видите цены — и принимаете решение на основе прозрачной информации.', 'Мы не назначаем исполнителя за вас. Наша задача — дать инструменты для осознанного выбора: рейтинговая система, отзывы после каждого выполненного задания, безопасная сделка и чат на сайте и в Telegram-боте.'],
    whyTitle: 'Почему мы',
    why: [
      { t: 'Прозрачные рейтинги', d: 'Рейтинг каждого эксперта складывается из оценок заказчиков после приёмки работы.' },
      { t: 'Сравнение цен', d: 'Эксперты сами предлагают цену и сроки. Вы выбираете оптимальный вариант.' },
      { t: 'Реальные отзывы', d: 'Отзыв можно оставить только после получения работы, поэтому все они — от настоящих заказчиков.' },
      { t: 'Безопасная оплата и правки', d: 'Деньги заморожены, пока вы не примете работу. После срока сдачи есть 10 дней: правки в рамках задания — бесплатно.' },
    ],
    ctaTitle: 'Готовы выбрать эксперта?', ctaText: 'Опишите задание — эксперты предложат цену, а вы выберете по рейтингу и отзывам.',
    create: 'Создать задание', experts: 'Посмотреть экспертов',
  },
};

export const aboutMetadata = (locale: Locale): Metadata => ({ title: ABOUT[locale].title, description: ABOUT[locale].description, alternates: alternates(locale, '/about') });

export function AboutPage({ locale }: { locale: Locale }) {
  const t = ABOUT[locale];
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">{t.h1}</h1>
      <section className="mb-10">
        <h2 className="text-xl font-bold mb-3">{t.missionTitle}</h2>
        {t.mission.map((p, i) => <p key={i} className="text-gray-700 leading-relaxed mb-4">{p}</p>)}
      </section>
      <section className="mb-10">
        <h2 className="text-xl font-bold mb-3">{t.whyTitle}</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {t.why.map(item => (
            <div key={item.t} className="p-5 rounded-xl border border-gray-100">
              <h3 className="font-semibold mb-1">{item.t}</h3>
              <p className="text-sm text-gray-600">{item.d}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="bg-teal-50 rounded-2xl p-8 text-center">
        <h2 className="text-xl font-bold mb-3">{t.ctaTitle}</h2>
        <p className="text-gray-600 mb-6">{t.ctaText}</p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/dashboard/orders/new" className="bg-teal-700 hover:bg-teal-800 text-white px-8 py-3 rounded-xl font-semibold transition-colors">{t.create}</Link>
          <Link href={lp(locale, '/helpers')} className="border-2 border-teal-700 text-teal-700 px-8 py-3 rounded-xl font-semibold hover:bg-teal-50 transition-colors">{t.experts}</Link>
        </div>
      </div>
    </div>
  );
}

const CONTACTS = {
  uk: {
    title: 'Контакти й підтримка', description: "Як зв'язатися з підтримкою Шпаргалочки, створити завдання на сайті чи в Telegram-боті, і відповіді на часті питання про оплату та гарантії.",
    h1: 'Контакти', tg: 'Telegram-бот', tgText: 'Найшвидший спосіб написати підтримці. Тут також можна створити завдання й стежити за ним.',
    email: 'Email', emailText: 'Для офіційних звернень, пропозицій співпраці та питань щодо партнерства.', faqTitle: 'Часті питання',
    faq: [
      { q: 'Як замовити роботу?', a: 'Створіть завдання на сайті або в Telegram-боті. Експерти запропонують ціну, а ви оберете за рейтингом і відгуками.' },
      { q: 'Скільки коштує робота?', a: 'Ціна залежить від типу роботи, обсягу та термінів. Експерти пропонують ціну після ознайомлення із завданням.' },
      { q: 'Які гарантії?', a: 'Гроші заморожені на платформі, поки ви не приймете роботу. Після терміну здачі є 10 днів, щоб перевірити її й попросити безкоштовні правки в межах завдання.' },
      { q: 'Як стати автором?', a: 'Заповніть анкету на сторінці «Стати автором» — ми напишемо вам з наступними кроками.' },
    ],
  },
  ru: {
    title: 'Контакты и поддержка', description: 'Как связаться с поддержкой Шпаргалочки, создать задание на сайте или в Telegram-боте, и ответы на частые вопросы об оплате и гарантиях.',
    h1: 'Контакты', tg: 'Telegram-бот', tgText: 'Самый быстрый способ написать в поддержку. Здесь же можно создать задание и следить за ним.',
    email: 'Email', emailText: 'Для официальных обращений, предложений сотрудничества и вопросов партнёрства.', faqTitle: 'Частые вопросы',
    faq: [
      { q: 'Как заказать работу?', a: 'Создайте задание на сайте или в Telegram-боте. Эксперты предложат цену, а вы выберете по рейтингу и отзывам.' },
      { q: 'Сколько стоит работа?', a: 'Цена зависит от вида работы, объёма и сроков. Эксперты предлагают цену после знакомства с заданием.' },
      { q: 'Какие гарантии?', a: 'Деньги заморожены на платформе, пока вы не примете работу. После срока сдачи есть 10 дней, чтобы проверить её и попросить бесплатные правки в рамках задания.' },
      { q: 'Как стать автором?', a: 'Заполните анкету на странице «Стать автором» — мы напишем вам о следующих шагах.' },
    ],
  },
};

export const contactsMetadata = (locale: Locale): Metadata => ({ title: CONTACTS[locale].title, description: CONTACTS[locale].description, alternates: alternates(locale, '/contacts') });

const Chat = () => (
  <svg className="w-10 h-10 text-teal-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
  </svg>
);
const Mail = () => (
  <svg className="w-10 h-10 text-teal-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
  </svg>
);

export function ContactsPage({ locale }: { locale: Locale }) {
  const t = CONTACTS[locale];
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">{t.h1}</h1>
      <div className="grid sm:grid-cols-2 gap-6 mb-10">
        <a href="https://t.me/Shpargalochka_bot" target="_blank" rel="noopener noreferrer" className="block p-6 sm:p-8 rounded-2xl border border-gray-100 hover:border-teal-200 hover:shadow-md transition-all text-center">
          <div className="flex justify-center mb-4"><Chat /></div>
          <h2 className="text-xl font-bold mb-2">{t.tg}</h2>
          <p className="text-gray-600 text-sm mb-4">{t.tgText}</p>
          <span className="text-teal-700 font-semibold">@Shpargalochka_bot</span>
        </a>
        <a href="mailto:support@shpargalochka.org.ua" className="block p-6 sm:p-8 rounded-2xl border border-gray-100 hover:border-teal-200 hover:shadow-md transition-all text-center">
          <div className="flex justify-center mb-4"><Mail /></div>
          <h2 className="text-xl font-bold mb-2">{t.email}</h2>
          <p className="text-gray-600 text-sm mb-4">{t.emailText}</p>
          <span className="text-teal-700 font-semibold [overflow-wrap:anywhere]">support@shpargalochka.org.ua</span>
        </a>
      </div>
      <div className="bg-gray-50 rounded-2xl p-8">
        <h2 className="text-xl font-bold mb-4">{t.faqTitle}</h2>
        <div className="space-y-4">
          {t.faq.map(item => (
            <details key={item.q} className="group">
              <summary className="font-semibold text-gray-900 cursor-pointer list-none flex items-center justify-between">
                {item.q}
                <svg className="w-5 h-5 text-gray-400 group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>
              </summary>
              <p className="text-gray-600 text-sm mt-2">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
    </div>
  );
}
