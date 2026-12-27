import { computeScoreboard, type BallEventData, type ScoreboardState } from '../engine/scoreboard.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';

export interface BatterStat {
  batter: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
}

export interface OverSummary {
  innings: number;
  over: number;
  runs: number;
  wickets: number;
  legalBalls: number;
}

export interface MatchContext {
  matchId: string;
  teams: string[];
  scoreboard: ScoreboardState;
  totalDeliveries: number;
  fours: number;
  sixes: number;
  batterStats: BatterStat[];
  overSummaries: OverSummary[];
  recentBalls: BallEventData[];
}

export async function getMatchContext(matchId: string): Promise<MatchContext | null> {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    return null;
  }

  const balls = await Ball.find({ matchId }).sort({ seq: 1 }).lean<BallEventData[]>();
  const scoreboard = computeScoreboard(match.matchId, match.teams, balls);

  let fours = 0;
  let sixes = 0;
  const batterMap = new Map<string, BatterStat>();
  const overMap = new Map<string, OverSummary>();

  for (const b of balls) {
    if (b.isLegal && b.runs === 4) fours += 1;
    if (b.isLegal && b.runs === 6) sixes += 1;

    const existingBatter = batterMap.get(b.batter) ?? {
      batter: b.batter,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
    };
    existingBatter.runs += b.runs;
    if (b.isLegal) existingBatter.balls += 1;
    if (b.isLegal && b.runs === 4) existingBatter.fours += 1;
    if (b.isLegal && b.runs === 6) existingBatter.sixes += 1;
    if (b.isWicket) existingBatter.out = true;
    batterMap.set(b.batter, existingBatter);

    const overKey = `${b.innings}:${b.over}`;
    const existingOver = overMap.get(overKey) ?? {
      innings: b.innings,
      over: b.over,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
    };
    existingOver.runs += b.totalRuns;
    if (b.isWicket) existingOver.wickets += 1;
    if (b.isLegal) existingOver.legalBalls += 1;
    overMap.set(overKey, existingOver);
  }

  const batterStats = Array.from(batterMap.values()).sort((a, b) => {
    if (b.runs !== a.runs) return b.runs - a.runs;
    return a.balls - b.balls;
  });

  const overSummaries = Array.from(overMap.values()).sort((a, b) =>
    a.innings !== b.innings ? a.innings - b.innings : a.over - b.over,
  );

  return {
    matchId: match.matchId,
    teams: match.teams,
    scoreboard,
    totalDeliveries: balls.length,
    fours,
    sixes,
    batterStats,
    overSummaries,
    recentBalls: balls.slice(-12),
  };
}
