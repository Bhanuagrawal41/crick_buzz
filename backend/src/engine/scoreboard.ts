export interface BallEventData {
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
  createdAt?: Date;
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
  status: 'upcoming' | 'live' | 'completed';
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
  lastBall: BallEventData | null;
}

export interface ScoreboardOptions {
  maxOvers?: number;
  maxWickets?: number;
}

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInOver = legalBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function calculateRunRate(totalRuns: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  const overs = legalBalls / 6;
  return Number((totalRuns / overs).toFixed(2));
}

export function computeScoreboard(
  matchId: string,
  teams: [string, string] | string[],
  balls: BallEventData[],
  options: ScoreboardOptions = {},
): ScoreboardState {
  const maxOvers = options.maxOvers ?? 20;
  const maxWickets = options.maxWickets ?? 10;
  const teamA = teams[0] ?? 'Team A';
  const teamB = teams[1] ?? 'Team B';

  // Deduplicate by seq and sort ascending to prevent double-counting on retries
  const dedupedMap = new Map<number, BallEventData>();
  for (const b of balls) {
    if (!dedupedMap.has(b.seq)) {
      dedupedMap.set(b.seq, b);
    }
  }
  const sortedBalls = Array.from(dedupedMap.values()).sort((a, b) => a.seq - b.seq);

  const innings1: InningsSummary = {
    innings: 1,
    battingTeam: teamA,
    bowlingTeam: teamB,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
  };

  let innings2: InningsSummary | null = null;

  for (const ball of sortedBalls) {
    if (ball.innings === 1) {
      innings1.runs += ball.totalRuns;
      if (ball.isWicket) innings1.wickets += 1;
      if (ball.isLegal) innings1.legalBalls += 1;
    } else if (ball.innings === 2) {
      if (!innings2) {
        innings2 = {
          innings: 2,
          battingTeam: teamB,
          bowlingTeam: teamA,
          runs: 0,
          wickets: 0,
          legalBalls: 0,
          overs: '0.0',
          runRate: 0,
        };
      }
      innings2.runs += ball.totalRuns;
      if (ball.isWicket) innings2.wickets += 1;
      if (ball.isLegal) innings2.legalBalls += 1;
    }
  }

  innings1.overs = formatOvers(innings1.legalBalls);
  innings1.runRate = calculateRunRate(innings1.runs, innings1.legalBalls);

  if (innings2) {
    innings2.overs = formatOvers(innings2.legalBalls);
    innings2.runRate = calculateRunRate(innings2.runs, innings2.legalBalls);
  }

  const innings1Complete =
    innings1.wickets >= maxWickets || innings1.legalBalls >= maxOvers * 6;

  const target = innings1Complete || innings2 !== null ? innings1.runs + 1 : null;

  const innings2Complete =
    innings2 !== null &&
    (innings2.wickets >= maxWickets ||
      innings2.legalBalls >= maxOvers * 6 ||
      (target !== null && innings2.runs >= target));

  let status: 'upcoming' | 'live' | 'completed' = 'upcoming';
  if (sortedBalls.length > 0) {
    status = innings2Complete ? 'completed' : 'live';
  }

  const activeInnings =
    innings2 !== null || innings1Complete
      ? (innings2 ?? {
          innings: 2,
          battingTeam: teamB,
          bowlingTeam: teamA,
          runs: 0,
          wickets: 0,
          legalBalls: 0,
          overs: '0.0',
          runRate: 0,
        })
      : innings1;

  const currentOver =
    activeInnings.legalBalls >= maxOvers * 6
      ? maxOvers
      : Math.floor(activeInnings.legalBalls / 6) + 1;

  return {
    matchId,
    status,
    currentInnings: activeInnings.innings,
    currentOver,
    totalRuns: activeInnings.runs,
    wickets: activeInnings.wickets,
    legalBalls: activeInnings.legalBalls,
    overs: activeInnings.overs,
    runRate: activeInnings.runRate,
    battingTeam: activeInnings.battingTeam,
    bowlingTeam: activeInnings.bowlingTeam,
    target,
    innings1,
    innings2,
    lastBall: sortedBalls.length > 0 ? sortedBalls[sortedBalls.length - 1] : null,
  };
}
