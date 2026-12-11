'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="max-w-lg mx-auto px-4 py-32 text-center">
      <h1 className="text-2xl font-bold mb-3">Что-то пошло не так</h1>
      <p className="text-gray-500 mb-8">Страница не загрузилась до конца. Попробуйте ещё раз — ваши данные сохранены.</p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <button type="button" onClick={reset} className="bg-teal-700 hover:bg-teal-800 text-white px-6 py-3 rounded-lg font-semibold transition-colors">Попробовать ещё раз</button>
        <Link href="/ru" className="border border-gray-200 hover:border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-semibold transition-colors">На главную</Link>
      </div>
    </div>
  );
}
