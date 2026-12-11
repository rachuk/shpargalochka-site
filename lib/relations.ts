'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { fetchAuth } from '@/lib/auth';

/** The customer's own marks on an expert: favourite, hidden («не показувати») and a private note. */
export interface Relation { expert_id: number; favorite: boolean; blocked: boolean; note: string }

const EMPTY: Record<number, Relation> = {};
let state: Record<number, Relation> = EMPTY;
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit(next: Record<number, Relation>) {
  state = next;
  listeners.forEach(l => l());
}

function load() {
  if (loaded || loading) return loading;
  loading = fetchAuth<{ items: Relation[] }>('/experts/relations/')
    .then(d => {
      loaded = true;
      emit(Object.fromEntries((d?.items ?? []).map(r => [r.expert_id, r])));
    })
    .catch(() => {})
    .finally(() => { loading = null; });
  return loading;
}

/** All marks, loaded once per page and shared by every card and drawer. */
export function useRelations() {
  useEffect(() => { load(); }, []);
  return useSyncExternalStore(
    cb => { listeners.add(cb); return () => listeners.delete(cb); },
    () => state,
    () => EMPTY,
  );
}

export function relationOf(map: Record<number, Relation>, expertId: number): Relation {
  return map[expertId] ?? { expert_id: expertId, favorite: false, blocked: false, note: '' };
}

/** Save a change; the store updates at once and rolls back if the server refuses. */
export async function saveRelation(expertId: number, patch: Partial<Pick<Relation, 'favorite' | 'blocked' | 'note'>>) {
  const before = state;
  const cur = relationOf(state, expertId);
  const next = { ...cur, ...patch };
  if (patch.blocked) next.favorite = false;
  if (patch.favorite) next.blocked = false;
  emit({ ...state, [expertId]: next });
  try {
    const saved = await fetchAuth<Relation>(`/experts/${expertId}/relation/`, { method: 'POST', body: JSON.stringify(patch) });
    if (saved) emit({ ...state, [expertId]: saved });
    return saved;
  } catch (e) {
    emit(before);
    throw e;
  }
}
