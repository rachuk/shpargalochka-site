import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="max-w-lg mx-auto px-4 py-32 text-center">
      <p className="text-6xl font-bold text-gray-200 mb-4">404</p>
      <h1 className="text-2xl font-bold mb-3">Страница не найдена</h1>
      <p className="text-gray-500 mb-8">Возможно, страницу удалили или вы перешли по неверной ссылке.</p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link href="/ru" className="bg-teal-700 hover:bg-teal-800 text-white px-6 py-3 rounded-lg font-semibold transition-colors">На главную</Link>
        <Link href="/ru/services" className="border border-gray-200 hover:border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-semibold transition-colors">Наши услуги</Link>
      </div>
    </div>
  );
}
