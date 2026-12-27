import { api } from '../lib/api';
import type { AskMatchResponse } from '../types/cricket';

export async function askMatchQuestion(
  matchId: string,
  question: string,
): Promise<AskMatchResponse> {
  const { data } = await api.post<AskMatchResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/ask`,
    { question },
  );
  return {
    answer: data.answer,
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}
