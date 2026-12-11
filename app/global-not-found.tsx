import type { Metadata } from 'next';
import { Inter, Onest } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-body', display: 'swap' });
const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-heading', display: 'swap' });
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = { title: 'Сторінку не знайдено | Шпаргалочка', robots: { index: false } };

/** Unknown addresses outside both language trees (two root layouts need a global 404). */
export default function GlobalNotFound() {
  return (
    <html lang="uk" className={`${inter.variable} ${onest.variable}`}>
      <body className="min-h-screen bg-white text-gray-900 font-body">
        <div className="max-w-lg mx-auto px-4 py-32 text-center">
          <p className="text-6xl font-bold text-gray-200 mb-4">404</p>
          <h1 className="text-2xl font-bold mb-3">Сторінку не знайдено</h1>
          <p className="text-gray-500 mb-8">Можливо, сторінку було видалено або ви перейшли за невірним посиланням.</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a href={`${BASE}/`} className="bg-teal-700 hover:bg-teal-800 text-white px-6 py-3 rounded-lg font-semibold">На головну</a>
            <a href={`${BASE}/services`} className="border border-gray-200 hover:border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-semibold">Наші послуги</a>
          </div>
        </div>
      </body>
    </html>
  );
}
