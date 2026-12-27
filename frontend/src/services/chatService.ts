import { api } from '../lib/api';
import type { ChatHistoryResponse, ChatMessage } from '../types/cricket';

export async function fetchChatHistory(
  matchId: string,
  before?: string | null,
  limit = 30,
): Promise<ChatHistoryResponse> {
  const params: Record<string, string | number> = { limit };
  if (before) {
    params.before = before;
  }

  const { data } = await api.get<ChatHistoryResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`,
    { params },
  );

  return {
    messages: Array.isArray(data?.messages) ? data.messages : [],
    hasMore: Boolean(data?.hasMore),
    nextCursor: data?.nextCursor ?? null,
  };
}

export async function sendChatMessage(matchId: string, text: string): Promise<ChatMessage> {
  const { data } = await api.post<{ message: ChatMessage }>(
    `/api/matches/${encodeURIComponent(matchId)}/chat`,
    { text },
  );
  return data.message;
}

/**
 * Deduplicates chat messages by `id` and preserves chronological order.
 */
export function mergeChatMessages(
  existing: ChatMessage[],
  incoming: ChatMessage[],
): ChatMessage[] {
  if (incoming.length === 0) return existing;

  const byId = new Map<string, ChatMessage>();
  for (const m of existing) {
    byId.set(m.id, m);
  }

  let changed = false;
  for (const m of incoming) {
    if (!byId.has(m.id)) {
      byId.set(m.id, m);
      changed = true;
    }
  }

  if (!changed) return existing;
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}
