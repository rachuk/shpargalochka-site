'use client';

import { useEffect, useState } from 'react';
import { fetchAuth } from '@/lib/auth';

/** The executor's keywords (the bot's «ключові слова»): orders whose topic or description
 *  has these words reach «За моїми предметами» on the exchange and the new-order notices. */
export default function KeywordsEditor() {
  const [add, setAdd] = useState<string | null>(null);
  const [remove, setRemove] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState('');

  useEffect(() => {
    fetchAuth<{ add_tags: string; remove_tags: string }>('/clients/tags/')
      .then(d => { setAdd(d?.add_tags ?? ''); setRemove(d?.remove_tags ?? ''); })
      .catch(() => setAdd(''));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSaved('');
    try {
      const d = await fetchAuth<{ add_tags: string; remove_tags: string }>('/clients/tags/', { method: 'POST', body: JSON.stringify({ add_tags: add, remove_tags: remove }) });
      setAdd(d?.add_tags ?? ''); setRemove(d?.remove_tags ?? '');
      setSaved('Збережено');
    } catch (err: unknown) {
      setSaved(err instanceof Error ? err.message : 'Не вдалося зберегти');
    } finally {
      setBusy(false);
    }
  }

  if (add === null) return <div className="skeleton h-40 rounded-[var(--cab-card-radius)]" />;
  return (
    <form id="keywords" onSubmit={save} className="cab-card p-6 sm:p-7 scroll-mt-24">
      <h2 className="font-semibold text-lg text-[var(--dash-text)]">Мої предмети і ключові слова</h2>
      <p className="mt-1 text-[14px] leading-5 text-[var(--dash-text-muted)] max-w-2xl">Завдання, в темі чи описі яких є ці слова, ви бачите на біржі «За моїми предметами» й отримуєте про них сповіщення. Ті самі слова, що й у Telegram-боті.</p>
      <label htmlFor="kw-add" className="mt-5 block text-sm font-semibold text-[var(--dash-text)]">Показувати завдання зі словами</label>
      <textarea id="kw-add" value={add} onChange={e => setAdd(e.target.value)} rows={3} placeholder="маркетинг менеджмент економіка python курсова" className="cab-input mt-2 w-full" />
      <label htmlFor="kw-remove" className="mt-4 block text-sm font-semibold text-[var(--dash-text)]">Не показувати зі словами</label>
      <textarea id="kw-remove" value={remove} onChange={e => setRemove(e.target.value)} rows={2} placeholder="креслення дисертація" className="cab-input mt-2 w-full" />
      <p className="mt-2 text-[13px] text-[var(--dash-text-muted)]">Через пробіл або кому. Порожнє поле «Показувати» — показуємо всі завдання.</p>
      <div className="mt-4 flex items-center gap-3">
        <button type="submit" disabled={busy} className="cab-btn cab-btn-primary">{busy ? 'Зберігаємо…' : 'Зберегти'}</button>
        {saved && <span role="status" className="text-[14px] text-[var(--dash-text-muted)]">{saved}</span>}
      </div>
    </form>
  );
}
