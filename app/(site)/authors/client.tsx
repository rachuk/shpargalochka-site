'use client';

import { useCallback, useState } from 'react';
import type { StatsData } from '@/lib/api';
import { Hero } from '@/components/Hero';
import { Benefits } from '@/components/Benefits';
import { HowItWorks } from '@/components/HowItWorks';
import { Stats } from '@/components/Stats';
import { RegistrationForm } from '@/components/RegistrationForm';

export function AuthorsClient({ stats }: { stats: StatsData | null }) {
  const [showForm, setShowForm] = useState(false);
  // The hero button opens the form far below: take the person there.
  const apply = useCallback(() => {
    setShowForm(true);
    setTimeout(() => document.getElementById('register')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  }, []);

  return (
    <>
      <Hero onApply={apply} />
      <Benefits />
      <Stats stats={stats} />
      <HowItWorks />
      <section id="register" className="py-20 bg-gray-50 scroll-mt-16">
        <div className="max-w-3xl mx-auto px-4">
          {showForm ? (
            <RegistrationForm />
          ) : (
            <div className="text-center">
              <h2 className="text-3xl font-bold mb-4">Готові почати?</h2>
              <p className="text-gray-600 mb-8 text-lg">Заповніть коротку анкету: предмети, типи робіт, досвід. Це займе 5 хвилин.</p>
              <button onClick={() => setShowForm(true)}
                className="bg-teal-700 hover:bg-teal-800 text-white px-10 py-4 rounded-xl text-lg font-semibold transition-colors cursor-pointer">
                Заповнити анкету
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
