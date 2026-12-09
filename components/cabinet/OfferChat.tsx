'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchAuth, getAccessToken } from '@/lib/auth';

interface ChatFile { id: number; url: string | null; thumbnail_url?: string | null; name: string | null; type: 'photo' | 'document'; }

interface PreviewMessage {
  id: number;
  sender_id: number | null;
  sender_type: 'customer' | 'executor' | null;
  content: string | null;
  file: ChatFile | null;
  created_at: string;
}

interface OfferChatProps {
  feedbackId: number;
  /** Role of the person looking at the chat; their messages go on the right. */
  myRole: 'customer' | 'executor';
  /** Called after the chat loads, so the caller can clear its unread counter. */
  onRead?: () => void;
}

const POLL_MS = 5000;

function dayLabel(iso: string) {
  return new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });
}

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
}

/** Pre-selection chat with one candidate. Messages written in the bot arrive by polling. */
export default function OfferChat({ feedbackId, myRole, onRead }: OfferChatProps) {
  const [messages, setMessages] = useState<PreviewMessage[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastIdRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    const data = await fetchAuth<{ results: PreviewMessage[] }>(`/feedbacks/${feedbackId}/messages/`);
    const list = data.results || [];
    setMessages(list);
    const last = list.at(-1)?.id ?? null;
    if (last !== lastIdRef.current) {
      lastIdRef.current = last;
      setTimeout(() => endRef.current?.scrollIntoView({ block: 'end' }), 30);
    }
  }, [feedbackId]);

  useEffect(() => {
    let alive = true;
    setMessages(null);
    lastIdRef.current = null;
    load().then(() => alive && onRead?.()).catch(() => alive && setError('Не вдалося завантажити листування'));
    const timer = setInterval(() => { if (document.visibilityState === 'visible') load().catch(() => {}); }, POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [load, onRead]);

  async function send() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      await fetchAuth(`/feedbacks/${feedbackId}/messages/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: body }) });
      setText('');
      await load();
    } catch {
      setError('Повідомлення не надіслано. Спробуйте ще раз.');
    } finally {
      setSending(false);
    }
  }

  async function upload(file: File) {
    setSending(true);
    setError('');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`/miniapp/api/v1/feedbacks/${feedbackId}/messages/upload/`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
        body: form,
      });
      if (!res.ok) throw new Error(String(res.status));
      await load();
    } catch {
      setError('Файл не завантажено. Максимум 50 МБ.');
    } finally {
      setSending(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  let lastDay = '';
  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 overflow-y-auto chat-scroll px-4 sm:px-6 py-4 space-y-3 bg-white">
        <div className="mx-auto max-w-md rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-[13px] leading-[18px] text-amber-900">
          <strong className="block mb-0.5">Не передавайте контакти і не платіть напряму</strong>
          Гарантію повернення коштів і безкоштовні правки ми даємо лише для угод на платформі.
        </div>

        {messages === null ? (
          <div className="space-y-3 pt-2">{[0, 1, 2].map(i => <div key={i} className={`skeleton h-12 rounded-2xl w-2/3 ${i % 2 ? 'ml-auto' : ''}`} />)}</div>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-[var(--dash-text-muted)] pt-6">Напишіть експерту: уточніть деталі, терміни або ціну.</p>
        ) : messages.map(m => {
          const mine = m.sender_type === myRole;
          const day = dayLabel(m.created_at);
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={m.id}>
              {showDay && <p className="text-center text-xs text-[var(--dash-text-muted)] my-3">{day}</p>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-[21px] ${mine ? 'bg-[var(--dash-accent)] text-white rounded-br-md' : 'bg-slate-100 text-[var(--dash-text)] rounded-bl-md'}`}>
                  {m.file?.url && (
                    m.file.type === 'photo' ? (
                      <a href={m.file.url} target="_blank" rel="noopener noreferrer" className="block mb-1">
                        <img src={m.file.thumbnail_url || m.file.url} alt={m.file.name || 'Зображення'} className="rounded-xl max-h-56" />
                      </a>
                    ) : (
                      <a href={m.file.url} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-2 mb-1 underline ${mine ? 'text-white' : 'text-[var(--dash-accent)]'}`}>
                        📎 {m.file.name || 'Файл'}
                      </a>
                    )
                  )}
                  {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                  <span className={`block text-right text-[11px] mt-0.5 ${mine ? 'text-white/70' : 'text-[var(--dash-text-muted)]'}`}>{clock(m.created_at)}</span>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <p className="px-4 sm:px-6 py-2 text-sm text-red-600 bg-red-50">{error}</p>}

      <form
        className="border-t border-[var(--dash-border)] p-3 sm:p-4 flex items-end gap-2 bg-white"
        onSubmit={e => { e.preventDefault(); send(); }}
      >
        <input ref={fileRef} type="file" className="hidden" onChange={e => e.target.files?.[0] && upload(e.target.files[0])} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={sending}
          className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[var(--dash-text-muted)] hover:bg-slate-100" aria-label="Прикріпити файл">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <label htmlFor={`chat-input-${feedbackId}`} className="sr-only">Ваше повідомлення</label>
        <textarea
          id={`chat-input-${feedbackId}`}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
          rows={1}
          placeholder="Ваша відповідь"
          className="flex-1 resize-none max-h-32 rounded-2xl border border-[var(--dash-border)] px-4 py-2.5 text-[15px] focus:outline-none focus:border-[var(--dash-accent)]"
        />
        <button type="submit" disabled={!text.trim() || sending} className="cab-btn cab-btn-primary !h-11 !px-4" aria-label="Надіслати">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </form>
    </div>
  );
}
