'use client';

import { useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth';

type Words = { add: string[]; remove: string[] };

function WordList({ id, label, hint, words, onChange, tone, example }: {
  id: string; label: string; hint: string; words: string[]; onChange: (w: string[]) => void; tone: 'accent' | 'muted'; example: string;
}) {
  const [draft, setDraft] = useState('');
  function commit() {
    const fresh = draft.toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter(Boolean).filter(w => !words.includes(w));
    if (fresh.length) onChange([...words, ...fresh]);
    setDraft('');
  }
  return (
    <div>
      <label htmlFor={id} className="block text-[15px] font-semibold text-[var(--dash-text)]">{label}</label>
      <p className="mt-0.5 text-[13px] text-[var(--dash-text-muted)]">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {words.map(w => (
          <span key={w} className={`inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded-full text-sm ${tone === 'accent' ? 'bg-[var(--dash-accent-bg)] text-[var(--dash-accent-hover)]' : 'bg-slate-100 text-[var(--dash-text)]'}`}>
            {w}
            <button type="button" onClick={() => onChange(words.filter(x => x !== w))} aria-label={`Прибрати «${w}»`}
              className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/70">
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" /></svg>
            </button>
          </span>
        ))}
        <input id={id} value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); commit(); } }} onBlur={commit}
          placeholder={words.length ? 'Ще слово…' : example} className="cab-input !h-8 !rounded-full !px-3 text-sm w-44" />
      </div>
    </div>
  );
}

/** Which new orders come to the executor in Telegram, as "Предмети 🗄" in the bot. */
export default function NotifyWords() {
  const [saved, setSaved] = useState<Words | null>(null);
  const [words, setWords] = useState<Words>({ add: [], remove: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchAuth<Words>('/clients/tags/').then(d => { if (d) { setSaved(d); setWords(d); } }).catch(() => {});
  }, []);

  const changed = !!saved && (saved.add.join(' ') !== words.add.join(' ') || saved.remove.join(' ') !== words.remove.join(' '));

  async function save() {
    setBusy(true);
    setMessage('');
    try {
      const d = await fetchAuth<Words>('/clients/tags/', { method: 'POST', body: JSON.stringify(words) });
      if (d) { setSaved(d); setWords(d); }
      setMessage('Збережено');
    } catch (e: unknown) {
      setMessage(e instanceof Error ? e.message : 'Не вдалося зберегти');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="keywords" className="cab-card p-6 sm:p-7 space-y-5 scroll-mt-24" aria-labelledby="notify-h">
      <div>
        <h2 id="notify-h" className="font-semibold text-lg text-[var(--dash-text)]">Мої предмети</h2>
        <p className="mt-1 text-[14px] leading-[20px] text-[var(--dash-text-muted)] max-w-2xl">
          Бот надішле завдання, у темі чи описі якого є одне з ваших слів, а на біржі вони будуть у вкладці «За моїми предметами». Додайте предмети й типи робіт, які берете: «економіка», «курсова», «excel».
        </p>
      </div>
      {!saved ? <div className="skeleton h-20 rounded-xl" /> : (
        <>
          <WordList id="words-add" label="Надсилати завдання зі словами" hint="Enter або кома — додати слово" words={words.add}
            onChange={add => setWords(w => ({ ...w, add }))} tone="accent" example="наприклад, економіка" />
          <WordList id="words-remove" label="Не надсилати, якщо є слово" hint="Наприклад, типи робіт, яких ви не берете" words={words.remove}
            onChange={remove => setWords(w => ({ ...w, remove }))} tone="muted" example="наприклад, диплом" />
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={save} disabled={!changed || busy} className="cab-btn cab-btn-primary">{busy ? 'Зберігаємо…' : 'Зберегти слова'}</button>
            {message && <p role="status" className="text-sm text-[var(--dash-text-muted)]">{message}</p>}
          </div>
        </>
      )}
    </section>
  );
}
