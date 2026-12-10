'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface ChatFile { id: number; url: string | null; thumbnail_url?: string | null; name: string | null; type: 'photo' | 'document' }

export interface ChatMessage {
  id: number;
  sender_id: number | null;
  sender_type?: string | null;
  sender_name?: string | null;
  content: string | null;
  file: ChatFile | null;
  created_at: string;
}

interface ChatPanelProps {
  /** Re-mounts the panel when it changes (another chat). */
  chatKey: string | number;
  load: () => Promise<ChatMessage[]>;
  send: (text: string) => Promise<void>;
  upload?: (file: File) => Promise<void>;
  isMine: (m: ChatMessage) => boolean;
  /** Label for messages that are neither mine nor the peer's (an admin in the order chat). */
  thirdPartyLabel?: (m: ChatMessage) => string | null;
  onRead?: () => void;
  readOnly?: string | null;
  emptyText: string;
  safetyNote?: boolean;
}

const POLL_MS = 5000;

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
}

/** The order chat stores one row per recipient; with an admin invited the sender sees each message twice. */
function dedupe(list: ChatMessage[]): ChatMessage[] {
  const seen = new Set<string>();
  return list.filter(m => {
    const key = `${m.sender_id}|${m.content ?? ''}|${m.file?.id ?? ''}|${m.created_at.slice(0, 19)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Chat with polling: messages written in the bot arrive within a few seconds. */
export default function ChatPanel({ chatKey, load, send, upload, isMine, thirdPartyLabel, onRead, readOnly, emptyText, safetyNote = true }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastIdRef = useRef<number | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    const list = dedupe(await loadRef.current());
    setMessages(list);
    const last = list.at(-1)?.id ?? null;
    if (last !== lastIdRef.current) {
      lastIdRef.current = last;
      // Scroll only the message list: scrollIntoView would also move the whole page on phones.
      setTimeout(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, 30);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    setMessages(null);
    lastIdRef.current = null;
    refresh().then(() => alive && onRead?.()).catch(() => alive && setError('Не вдалося завантажити листування'));
    const timer = setInterval(() => { if (document.visibilityState === 'visible') refresh().catch(() => {}); }, POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [chatKey, refresh, onRead]);

  async function submit() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      await send(body);
      setText('');
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error && e.message ? e.message : 'Повідомлення не надіслано. Спробуйте ще раз.');
    } finally {
      setSending(false);
    }
  }

  async function attach(file: File) {
    if (!upload) return;
    setSending(true);
    setError('');
    try {
      await upload(file);
      await refresh();
    } catch {
      setError('Файл не завантажено. Максимум 20 МБ.');
    } finally {
      setSending(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  let lastDay = '';
  return (
    <div className="flex flex-col h-full min-h-0">
      <div ref={listRef} className="flex-1 overflow-y-auto chat-scroll px-4 sm:px-6 py-4 space-y-3 bg-white" aria-live="polite">
        {safetyNote && (
          <div className="mx-auto max-w-md rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-[13px] leading-[18px] text-amber-900">
            <strong className="block mb-0.5">Не передавайте контакти і не платіть напряму</strong>
            Гарантію повернення коштів і безкоштовні правки ми даємо лише для угод на платформі.
          </div>
        )}
        {messages === null ? (
          <div className="space-y-3 pt-2">{[0, 1, 2].map(i => <div key={i} className={`skeleton h-12 rounded-2xl w-2/3 ${i % 2 ? 'ml-auto' : ''}`} />)}</div>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-[var(--dash-text-muted)] pt-6">{emptyText}</p>
        ) : messages.map(m => {
          const mine = isMine(m);
          const third = !mine && thirdPartyLabel ? thirdPartyLabel(m) : null;
          const day = dayLabel(m.created_at);
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={m.id}>
              {showDay && <p className="text-center text-xs text-[var(--dash-text-muted)] my-3">{day}</p>}
              <div className={`flex ${mine ? 'justify-end' : third ? 'justify-center' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-[21px] ${mine ? 'bg-[var(--dash-accent)] text-white rounded-br-md' : third ? 'bg-indigo-50 text-indigo-950 border border-indigo-100' : 'bg-slate-100 text-[var(--dash-text)] rounded-bl-md'}`}>
                  {third && <p className="text-xs font-semibold text-indigo-700 mb-0.5">{third}</p>}
                  {m.file?.url && (
                    m.file.type === 'photo' ? (
                      <a href={m.file.url} target="_blank" rel="noopener noreferrer" className="block mb-1">
                        <img src={m.file.thumbnail_url || m.file.url} alt={m.file.name || 'Зображення'} className="rounded-xl max-h-56" />
                      </a>
                    ) : (
                      <a href={m.file.url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-2 mb-1 underline break-all ${mine ? 'text-white' : 'text-[var(--dash-accent)]'}`}>
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5z" strokeLinejoin="round" /><path d="M14 3v5h5" strokeLinejoin="round" /></svg>
                        {m.file.name || 'Файл'}
                      </a>
                    )
                  )}
                  {m.content && !m.content.startsWith('[файл]') && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                  <span className={`block text-right text-[11px] mt-0.5 ${mine ? 'text-white/70' : 'text-[var(--dash-text-muted)]'}`}>{clock(m.created_at)}</span>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <p role="alert" className="px-4 sm:px-6 py-2 text-sm text-red-600 bg-red-50">{error}</p>}

      {readOnly ? (
        <p className="border-t border-[var(--dash-border)] px-4 sm:px-6 py-4 text-sm text-center text-[var(--dash-text-muted)] bg-white">{readOnly}</p>
      ) : (
        <form className="border-t border-[var(--dash-border)] p-3 sm:p-4 flex items-end gap-2 bg-white" onSubmit={e => { e.preventDefault(); submit(); }}>
          {upload && (
            <>
              <input ref={fileRef} type="file" className="hidden" onChange={e => e.target.files?.[0] && attach(e.target.files[0])} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={sending}
                className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--dash-text-muted)] hover:bg-slate-100" aria-label="Прикріпити файл">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
            </>
          )}
          <label htmlFor={`chat-input-${chatKey}`} className="sr-only">Ваше повідомлення</label>
          <textarea id={`chat-input-${chatKey}`} value={text} onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
            rows={1} placeholder="Ваше повідомлення"
            className="flex-1 resize-none max-h-32 rounded-2xl border border-[var(--dash-border)] px-4 py-2.5 text-[15px] focus:outline-none focus:border-[var(--dash-accent)]" />
          <button type="submit" disabled={!text.trim() || sending} className="cab-btn cab-btn-primary !h-11 !px-4" aria-label="Надіслати">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </form>
      )}
    </div>
  );
}
