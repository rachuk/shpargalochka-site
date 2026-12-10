'use client';

import Link from 'next/link';
import { useEffect } from 'react';

// Shown instead of a blank "Application error" page when something breaks in the browser.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="max-w-lg mx-auto px-4 py-32 text-center">
      <h1 className="text-2xl font-bold mb-3">Щось пішло не так</h1>
      <p className="text-gray-500 mb-8">Сторінка не завантажилася до кінця. Спробуйте ще раз — ваші дані збережено.</p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <button type="button" onClick={reset} className="bg-teal-700 hover:bg-teal-800 text-white px-6 py-3 rounded-lg font-semibold transition-colors">Спробувати ще раз</button>
        <Link href="/" className="border border-gray-200 hover:border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-semibold transition-colors">На головну</Link>
      </div>
    </div>
  );
}
