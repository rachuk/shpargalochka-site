'use client';

import Link from 'next/link';
import { useEffect } from 'react';

// Keeps the cabinet menu on screen when one page breaks, so the user can carry on elsewhere.
export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="cab-card p-8 sm:p-10 max-w-xl mx-auto text-center">
      <h1 className="font-[family-name:var(--font-heading)] text-2xl font-bold text-[var(--dash-text)]">Сторінка не завантажилася</h1>
      <p className="mt-2 text-[15px] leading-[22px] text-[var(--dash-text-muted)]">Ваші завдання, гроші й листування в безпеці. Спробуйте ще раз або перейдіть на головну кабінету.</p>
      <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
        <button type="button" onClick={reset} className="cab-btn cab-btn-primary">Спробувати ще раз</button>
        <Link href="/dashboard" className="cab-btn cab-btn-soft">На головну кабінету</Link>
      </div>
    </div>
  );
}
