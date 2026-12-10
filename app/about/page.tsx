import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { alternates: { canonical: '/about' }, title: 'Про нас', description: 'Шпаргалочка — платформа, де студенти обирають автора за рейтингом, відгуками та ціною. Прозоро, надійно, зручно.' };

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8">Про Шпаргалочку</h1>
      <section className="mb-10">
        <h2 className="text-xl font-bold mb-3">Наша місія</h2>
        <p className="text-gray-700 leading-relaxed mb-4">Шпаргалочка — це платформа, де студенти самостійно обирають автора для своєї навчальної роботи. Ви порівнюєте рейтинги, читаєте реальні відгуки, бачите ціни — і приймаєте рішення на основі прозорої інформації.</p>
        <p className="text-gray-700 leading-relaxed">Ми не призначаємо виконавця за вас. Наша задача — дати інструменти для усвідомленого вибору: рейтингова система, відгуки після кожного виконаного завдання та чат на сайті й у Telegram-боті.</p>
      </section>
      <section className="mb-10">
        <h2 className="text-xl font-bold mb-3">Чому саме ми</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { title: 'Прозорі рейтинги', desc: 'Рейтинг кожного автора формується з реальних відгуків. Ви бачите якість до того, як зробите вибір.' },
            { title: 'Порівняння цін', desc: 'Автори самі пропонують ціну та терміни. Ви обираєте оптимальний варіант для себе.' },
            { title: 'Реальні відгуки', desc: 'Усі відгуки залишають реальні замовники після отримання роботи. Без накруток.' },
            { title: 'Безпечна оплата й правки', desc: 'Гроші заморожені, поки ви не приймете роботу. Після здачі є 10 днів: правки в межах завдання — безкоштовно.' },
          ].map(item => (
            <div key={item.title} className="p-5 rounded-xl border border-gray-100">
              <h3 className="font-semibold mb-1">{item.title}</h3>
              <p className="text-sm text-gray-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
      <div className="bg-teal-50 rounded-2xl p-8 text-center">
        <h2 className="text-xl font-bold mb-3">Готові обрати автора?</h2>
        <p className="text-gray-600 mb-6">Опишіть завдання — експерти запропонують ціну, а ви оберете за рейтингом і відгуками.</p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link href="/dashboard/orders/new" className="bg-teal-700 hover:bg-teal-800 text-white px-8 py-3 rounded-xl font-semibold transition-colors">Створити завдання</Link>
          <Link href="/helpers" className="border-2 border-teal-700 text-teal-700 px-8 py-3 rounded-xl font-semibold hover:bg-teal-50 transition-colors">Переглянути експертів</Link>
        </div>
      </div>
    </div>
  );
}
