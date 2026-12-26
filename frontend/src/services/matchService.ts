import { api } from '../lib/api';
import type { BallEvent, MatchDetailResponse, MatchSummary } from '../types/cricket';

export async function fetchMatches(): Promise<MatchSummary[]> {
  const { data } = await api.get<{ matches: MatchSummary[] }>('/api/matches');
  if (!Array.isArray(data?.matches)) {
    throw new Error('Invalid matches response from server');
  }
  return data.matches;
}

export async function fetchMatchDetail(matchId: string): Promise<MatchDetailResponse> {
  const { data } = await api.get<MatchDetailResponse>(`/api/matches/${encodeURIComponent(matchId)}`);
  if (!data?.match || !data?.scoreboard) {
    throw new Error('Invalid match detail response from server');
  }
  return data;
}

export async function fetchMatchBalls(matchId: string, since = 0): Promise<BallEvent[]> {
  const { data } = await api.get<{ balls: BallEvent[] }>(
    `/api/matches/${encodeURIComponent(matchId)}/balls`,
    { params: { since } },
  );
  if (!Array.isArray(data?.balls)) {
    throw new Error('Invalid balls response from server');
  }
  return data.balls;
}
