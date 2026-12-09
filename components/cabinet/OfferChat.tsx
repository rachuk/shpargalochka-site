'use client';

import { useCallback } from 'react';
import { fetchAuth, getAccessToken } from '@/lib/auth';
import ChatPanel, { type ChatMessage } from './ChatPanel';

interface OfferChatProps {
  feedbackId: number;
  /** Role of the person looking at the chat; their messages go on the right. */
  myRole: 'customer' | 'executor';
  onRead?: () => void;
  emptyText?: string;
}

export async function uploadTo(path: string, file: File, extra: Record<string, string> = {}) {
  const form = new FormData();
  form.append('file', file);
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  const res = await fetch(`/miniapp/api/v1${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getAccessToken() ?? ''}` },
    body: form,
  });
  if (!res.ok) throw new Error(String(res.status));
}

/** Pre-selection chat with one candidate (Preview_message). */
export default function OfferChat({ feedbackId, myRole, onRead, emptyText }: OfferChatProps) {
  const load = useCallback(
    () => fetchAuth<{ results: ChatMessage[] }>(`/feedbacks/${feedbackId}/messages/`).then(d => d.results || []),
    [feedbackId]);
  const send = useCallback(async (text: string) => {
    await fetchAuth(`/feedbacks/${feedbackId}/messages/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text }),
    });
  }, [feedbackId]);
  const upload = useCallback((file: File) => uploadTo(`/feedbacks/${feedbackId}/messages/upload/`, file), [feedbackId]);
  const isMine = useCallback((m: ChatMessage) => m.sender_type === myRole, [myRole]);

  return (
    <ChatPanel chatKey={`offer-${feedbackId}`} load={load} send={send} upload={upload} isMine={isMine}
      onRead={onRead} emptyText={emptyText ?? "Напишіть експерту: уточніть деталі, терміни або ціну."} />
  );
}
