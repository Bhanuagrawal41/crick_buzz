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

export type WsIncomingMessage =
  | { type: 'connected' }
  | { type: 'replay'; matchId: string; payload: { balls: BallEvent[] } }
  | { type: 'ball'; matchId: string; payload: { ball: BallEvent; scoreboard: ScoreboardState } };
