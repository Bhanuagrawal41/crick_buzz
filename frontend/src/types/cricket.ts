export type UserRole = 'fan' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export type MatchStatus = 'upcoming' | 'live' | 'completed';

export interface MatchSummary {
  matchId: string;
  teams: string[];
  status: MatchStatus;
  currentInnings: number;
  createdAt: string;
}

export interface BallEvent {
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  isLegal: boolean;
  commentary: string;
  createdAt?: string;
}

export interface InningsSummary {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
}

export interface ScoreboardState {
  matchId: string;
  status: MatchStatus;
  currentInnings: number;
  currentOver: number;
  totalRuns: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  battingTeam: string;
  bowlingTeam: string;
  target: number | null;
  innings1: InningsSummary;
  innings2: InningsSummary | null;
  lastBall: BallEvent | null;
}

export interface MatchDetailResponse {
  match: MatchSummary;
  scoreboard: ScoreboardState;
}

export type WsConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'disconnected';

export interface ChatMessage {
  id: string;
  user: {
    name: string;
  };
  text: string;
  createdAt: string;
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface AskMatchResponse {
  answer: string;
  sources: string[];
}

export type WsIncomingMessage =
  | { type: 'connected' }
  | { type: 'replay'; matchId: string; payload: { balls: BallEvent[] } }
  | { type: 'ball'; matchId: string; payload: { ball: BallEvent; scoreboard: ScoreboardState } }
  | { type: 'chat'; matchId: string; data: ChatMessage }
  | { type: 'commentary'; matchId: string; seq: number; data: { commentary: string } };

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface PredictionRecord {
  id: string;
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  points: number;
  scored: boolean;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  createdAt: string;
}

export interface PredictionsResponse {
  predictions: PredictionRecord[];
  totalCount: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
}

export interface LeaderboardResponse {
  matchId: string;
  leaderboard: LeaderboardEntry[];
}
