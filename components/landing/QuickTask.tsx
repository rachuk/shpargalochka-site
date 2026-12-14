'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { lp, type Locale } from '@/lib/i18n';

const COPY = {
  uk: { cta: 'Отримати пропозиції', label: 'Опишіть завдання', placeholder: 'Наприклад: курсова з економіки, 30 сторінок, здати до 20 грудня', note: 'Безкоштовно і ні до чого не зобов’язує' },
  ru: { cta: 'Получить предложения', label: 'Опишите задание', placeholder: 'Например: курсовая по экономике, 30 страниц, сдать до 20 декабря', note: 'Бесплатно и ни к чему не обязывает' },
};

/** The first step of an order right on the landing: the text goes to the order form. */
export default function QuickTask({ tone = 'dark', cta, id = 'quick-task', workType, subject, placeholder, locale = 'uk' }: {
  tone?: 'dark' | 'light'; cta?: string; id?: string; workType?: string; subject?: string; placeholder?: string; locale?: Locale;
}) {
  const c = COPY[locale];
  const [text, setText] = useState('');
  const router = useRouter();
  const ready = text.trim().length >= 10;

  function go(e: React.FormEvent) {
    e.preventDefault();
    const q = new URLSearchParams();
    if (text.trim()) q.set('desc', text.trim());
    if (workType) q.set('type', workType);
    if (subject) q.set('subject', subject);
    router.push(`${lp(locale, '/order')}${q.size ? `?${q}` : ''}`);
  }

  const dark = tone === 'dark';
  return (
    <form onSubmit={go} className={`rounded-2xl p-2 ${dark ? 'bg-white/10 ring-1 ring-white/15 backdrop-blur' : 'bg-white ring-1 ring-gray-200 shadow-lg'}`}>
      <label htmlFor={id} className="sr-only">{c.label}</label>
      <textarea id={id} value={text} onChange={e => setText(e.target.value)} rows={2} maxLength={500}
        placeholder={placeholder ?? c.placeholder}
        className={`w-full resize-none rounded-xl px-4 py-3 text-[16px] leading-6 focus:outline-none ${dark ? 'bg-white text-gray-900 placeholder:text-gray-400' : 'bg-gray-50 text-gray-900 placeholder:text-gray-400 focus:bg-white'}`} />
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-1 pt-2 pb-1">
        <p className={`text-[13px] sm:flex-1 ${dark ? 'text-teal-100/80' : 'text-gray-500'}`}>{c.note}</p>
        <button type="submit" className={`inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl font-semibold text-[15px] transition-colors ${ready ? 'bg-amber-400 hover:bg-amber-300 text-gray-900' : 'bg-amber-400/90 hover:bg-amber-300 text-gray-900'}`}>
          {cta ?? c.cta}
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" /></svg>
        </button>
      </div>
    </form>
  );
}
