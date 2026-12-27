import { api } from '../lib/api';
import type {
  LeaderboardEntry,
  LeaderboardResponse,
  PredictionBucket,
  PredictionRecord,
  PredictionsResponse,
} from '../types/cricket';

export async function submitPrediction(
  matchId: string,
  payload: { innings: number; over: number; bucket: PredictionBucket },
): Promise<PredictionRecord> {
  const { data } = await api.post<{ prediction: PredictionRecord }>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
    payload,
  );
  return data.prediction;
}

export async function fetchMatchPredictions(matchId: string): Promise<PredictionsResponse> {
  const { data } = await api.get<PredictionsResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/predictions`,
  );
  return {
    predictions: Array.isArray(data?.predictions) ? data.predictions : [],
    totalCount: typeof data?.totalCount === 'number' ? data.totalCount : 0,
  };
}

export async function fetchMatchLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
  const { data } = await api.get<LeaderboardResponse>(
    `/api/matches/${encodeURIComponent(matchId)}/leaderboard`,
  );
  return Array.isArray(data?.leaderboard) ? data.leaderboard : [];
}
