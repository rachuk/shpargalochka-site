'use client';

import { useCallback } from 'react';
import { fetchAuth } from '@/lib/auth';
import ChatPanel, { type ChatMessage } from './ChatPanel';
import { uploadTo } from './OfferChat';

interface OrderChatProps {
  taskId: number;
  myId: number;
  peerId: number | null;
  readOnly?: string | null;
  onRead?: () => void;
  emptyText?: string;
}

/** Chat with the chosen expert. Messages are relayed to the expert's Telegram topic. */
export default function OrderChat({ taskId, myId, peerId, readOnly, onRead, emptyText }: OrderChatProps) {
  const load = useCallback(
    () => fetchAuth<{ results: ChatMessage[] }>(`/chats/${taskId}/messages/?limit=100`).then(d => d.results || []),
    [taskId]);
  const send = useCallback(async (text: string) => {
    await fetchAuth(`/chats/${taskId}/messages/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text }),
    });
  }, [taskId]);
  const upload = useCallback((file: File) => uploadTo(`/chats/${taskId}/messages/upload/`, file), [taskId]);
  const isMine = useCallback((m: ChatMessage) => m.sender_id === myId, [myId]);
  const third = useCallback((m: ChatMessage) => (m.sender_id !== peerId ? 'Адміністратор' : null), [peerId]);
  const markRead = useCallback(() => {
    fetchAuth(`/chats/${taskId}/messages/mark_read/`, { method: 'PATCH' }).then(() => onRead?.()).catch(() => {});
  }, [taskId, onRead]);

  return (
    <ChatPanel chatKey={`order-${taskId}`} load={load} send={send} upload={upload} isMine={isMine}
      thirdPartyLabel={third} readOnly={readOnly} onRead={markRead}
      emptyText={emptyText ?? "Напишіть експерту: уточніть деталі або надішліть додаткові матеріали."} />
  );
}
