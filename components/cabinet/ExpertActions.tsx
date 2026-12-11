'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { fetchAuth } from '@/lib/auth';
import { relationOf, saveRelation, useRelations } from '@/lib/relations';
import { shortName } from '@/lib/cabinet';

function StarGlyph({ filled, className = 'w-5 h-5' }: { filled: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9L12 3.5z" strokeLinejoin="round" />
    </svg>
  );
}

/** The customer's private note on an expert, shown on cards. */
export function NoteLine({ text, className = '' }: { text: string; className?: string }) {
  return (
    <p className={`flex items-start gap-1.5 text-[12px] leading-4 text-amber-900 bg-amber-50 rounded-md px-2 py-1 ${className}`} title="Ваша нотатка — бачите лише ви">
      <svg className="w-3.5 h-3.5 shrink-0 mt-px" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" strokeLinejoin="round" /></svg>
      <span className="line-clamp-2 break-words min-w-0"><span className="sr-only">Ваша нотатка: </span>{text}</span>
    </p>
  );
}

/** ☆ on a card: adds the expert to «Обрані» in one tap. */
export function FavoriteButton({ expertId, name, className = '' }: { expertId: number; name: string; className?: string }) {
  const rel = relationOf(useRelations(), expertId);
  const [busy, setBusy] = useState(false);
  const label = rel.favorite ? `Прибрати ${shortName(name)} з обраних` : `Додати ${shortName(name)} в обрані`;
  return (
    <button type="button" disabled={busy} aria-pressed={rel.favorite} aria-label={label} title={rel.favorite ? 'В обраних' : 'Додати в обрані'}
      onClick={async () => { setBusy(true); try { await saveRelation(expertId, { favorite: !rel.favorite }); } catch { /* rolled back */ } finally { setBusy(false); } }}
      className={`w-9 h-9 shrink-0 rounded-full inline-flex items-center justify-center transition-colors ${rel.favorite ? 'text-amber-500 hover:bg-amber-50' : 'text-[var(--dash-text-muted)] hover:bg-slate-100 hover:text-amber-500'} ${className}`}>
      <StarGlyph filled={rel.favorite} />
    </button>
  );
}

interface OpenTask { id: number; subject: string; raw_status?: string; executor_id: number | null; deadline: string | null }

/** Ask an expert to make an offer on one of the customer's open tasks, as A24's «Пригласить в задание». */
export function InviteButton({ expertId, name, className = 'cab-btn cab-btn-outline' }: { expertId: number; name: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [tasks, setTasks] = useState<OpenTask[] | null>(null);
  const [sent, setSent] = useState<Record<number, string>>({});
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    fetchAuth<OpenTask[]>('/tasks/my_tasks/?lite=1')
      .then(d => setTasks((Array.isArray(d) ? d : []).filter(t => (t.raw_status ?? '') === 'published' && !t.executor_id)))
      .catch(() => setTasks([]));
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    dialog.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  async function invite(taskId: number) {
    setError('');
    setSent(s => ({ ...s, [taskId]: 'busy' }));
    try {
      const r = await fetchAuth<{ invited: boolean; already: boolean }>(`/tasks/${taskId}/invite/`, { method: 'POST', body: JSON.stringify({ expert_id: expertId }) });
      setSent(s => ({ ...s, [taskId]: r?.already ? 'already' : 'sent' }));
    } catch (e: unknown) {
      setSent(s => { const n = { ...s }; delete n[taskId]; return n; });
      setError(e instanceof Error ? e.message : 'Не вдалося надіслати запрошення');
    }
  }

  const who = shortName(name);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>Запросити в завдання</button>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby={`inv-h-${expertId}`}
          onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div ref={dialog} tabIndex={-1} className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 sm:p-7 outline-none">
            <h2 id={`inv-h-${expertId}`} className="font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--dash-text)]">Запросити {who}</h2>
            <p className="mt-1 text-[14px] leading-5 text-[var(--dash-text-muted)]">
              Експерт отримає повідомлення на сайті й у Telegram і зможе запропонувати ціну. Обрати когось ви вирішите самі.
            </p>
            {tasks === null ? (
              <div className="mt-5 space-y-2">{[0, 1].map(i => <div key={i} className="skeleton h-14 rounded-xl" />)}</div>
            ) : tasks.length === 0 ? (
              <div className="mt-5 rounded-2xl bg-slate-50 p-5 text-[15px] leading-[22px] text-[var(--dash-text)]">
                Зараз немає завдань, де ви обираєте експерта. Створіть завдання — і запросіть {who} одразу після публікації.
                <Link href="/dashboard/orders/new" className="cab-btn cab-btn-primary w-full mt-4">Створити завдання</Link>
              </div>
            ) : (
              <ul className="mt-5 space-y-2">
                {tasks.map(t => {
                  const st = sent[t.id];
                  return (
                    <li key={t.id} className="flex items-center gap-3 rounded-xl border border-[var(--dash-border)] p-3 pl-4">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-medium text-[var(--dash-text)] line-clamp-2 break-words">{t.subject || `Завдання №${t.id}`}</span>
                        <span className="text-xs text-[var(--dash-text-muted)]">№{t.id}</span>
                      </span>
                      {st === 'sent' || st === 'already' ? (
                        <span className="shrink-0 text-sm font-semibold text-emerald-700">{st === 'sent' ? 'Запрошено ✓' : 'Уже запрошено'}</span>
                      ) : (
                        <button type="button" disabled={st === 'busy'} onClick={() => invite(t.id)} className="cab-btn cab-btn-soft !h-10 shrink-0">
                          {st === 'busy' ? 'Надсилаємо…' : 'Запросити'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 text-red-700 text-sm p-3">{error}</p>}
            <button type="button" onClick={() => setOpen(false)} className="cab-btn cab-btn-soft w-full mt-5">Готово</button>
          </div>
        </div>
      )}
    </>
  );
}

/** In the expert's profile drawer: favourite, invite, a private note and «не показувати». */
export function RelationPanel({ expertId, name, onHidden }: { expertId: number; name: string; onHidden?: () => void }) {
  const rel = relationOf(useRelations(), expertId);
  const [note, setNote] = useState<string | null>(null);
  const [noteState, setNoteState] = useState('');
  const [confirmHide, setConfirmHide] = useState(false);
  const [error, setError] = useState('');
  const who = shortName(name);
  const draft = note ?? rel.note;

  async function run(patch: Parameters<typeof saveRelation>[1], after?: () => void) {
    setError('');
    try { await saveRelation(expertId, patch); after?.(); } catch (e: unknown) { setError(e instanceof Error ? e.message : 'Не вдалося зберегти'); }
  }

  async function saveNote() {
    if (note === null || note === rel.note) return;
    setNoteState('Зберігаємо…');
    try { await saveRelation(expertId, { note }); setNoteState('Збережено'); setNote(null); } catch { setNoteState('Не вдалося зберегти'); }
  }

  if (rel.blocked) {
    return (
      <section className="mx-6 sm:mx-10 mb-6 rounded-2xl bg-slate-100 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
        <p className="flex-1 text-[14px] leading-5 text-[var(--dash-text)]">
          <strong className="block">Ви приховали {who}</strong>
          Відгуки цього експерта на ваші завдання не показуються, а ваших нових завдань експерт не бачить.
        </p>
        <button type="button" onClick={() => run({ blocked: false })} className="cab-btn cab-btn-outline shrink-0">Показувати знову</button>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>
    );
  }

  return (
    <section className="mx-6 sm:mx-10 mb-6 rounded-2xl border border-[var(--dash-border)] p-4 sm:p-5 space-y-4" aria-label="Ваші позначки">
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={rel.favorite} onClick={() => run({ favorite: !rel.favorite })}
          className={`cab-btn ${rel.favorite ? 'cab-btn-soft !text-amber-600' : 'cab-btn-soft'}`}>
          <StarGlyph filled={rel.favorite} className="w-[18px] h-[18px]" />
          {rel.favorite ? 'В обраних' : 'Додати в обрані'}
        </button>
        <InviteButton expertId={expertId} name={name} className="cab-btn cab-btn-soft" />
      </div>
      <label className="block">
        <span className="block text-sm font-semibold text-[var(--dash-text)]">Нотатка</span>
        <span className="block text-xs text-[var(--dash-text-muted)]">Бачите лише ви. Наприклад: «добре пише курсові з права».</span>
        <textarea value={draft} maxLength={2000} rows={2} onChange={e => { setNote(e.target.value); setNoteState(''); }} onBlur={saveNote}
          placeholder="Додайте нотатку про експерта" className="cab-input mt-2 w-full !h-auto py-2.5 resize-y min-h-[64px]" />
        {noteState && <span role="status" className="block mt-1 text-xs text-[var(--dash-text-muted)]">{noteState}</span>}
      </label>
      {!confirmHide ? (
        <button type="button" onClick={() => setConfirmHide(true)} className="text-sm text-[var(--dash-text-muted)] hover:text-red-600 underline underline-offset-2">
          Не показувати цього експерта
        </button>
      ) : (
        <div className="rounded-xl bg-red-50 p-4 text-[14px] leading-5 text-[var(--dash-text)]">
          <strong className="block">Приховати {who}?</strong>
          Відгуки цього експерта на ваші завдання зникнуть, а ваших нових завдань експерт не побачить. Повернути можна в розділі «Експерти» → «Приховані».
          <div className="mt-3 flex flex-col min-[400px]:flex-row gap-2">
            <button type="button" onClick={() => run({ blocked: true }, () => { setConfirmHide(false); onHidden?.(); })} className="cab-btn !bg-red-600 !text-white hover:!bg-red-700">Приховати</button>
            <button type="button" onClick={() => setConfirmHide(false)} className="cab-btn cab-btn-soft">Скасувати</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
