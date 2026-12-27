import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { generateRealisticOutcome, type DeliveryOutcome } from './outcomes.js';
import { scoreCompletedOver } from './predictions.js';
import { computeScoreboard, type BallEventData, type ScoreboardState } from './scoreboard.js';

export const DEMO_MATCH_ID = 'demo';
const DEFAULT_TEAMS: [string, string] = ['Mumbai Strikers', 'Delhi Royals'];

const TEAM_LINEUPS: Record<string, { batters: string[]; bowlers: string[] }> = {
  teamA: {
    batters: [
      'R. Sharma',
      'S. Gill',
      'V. Kohli',
      'S. Yadav',
      'K. Rahul',
      'H. Pandya',
      'R. Jadeja',
      'A. Patel',
      'K. Yadav',
      'J. Bumrah',
      'M. Siraj',
    ],
    bowlers: ['M. Starc', 'P. Cummins', 'R. Khan', 'T. Boult', 'A. Zampa'],
  },
  teamB: {
    batters: [
      'D. Warner',
      'T. Head',
      'M. Marsh',
      'S. Smith',
      'G. Maxwell',
      'M. Stoinis',
      'J. Inglis',
      'P. Cummins',
      'M. Starc',
      'A. Zampa',
      'J. Hazlewood',
    ],
    bowlers: ['J. Bumrah', 'M. Siraj', 'H. Pandya', 'R. Jadeja', 'K. Yadav'],
  },
};

export type OutcomeGenerator = (batter: string, bowler: string) => DeliveryOutcome;

export interface SimulatorOptions {
  teams?: [string, string];
  intervalMs?: number;
  maxOvers?: number;
  maxWickets?: number;
  loopForever?: boolean;
  outcomeGenerator?: OutcomeGenerator;
  onBallPersisted?: (event: { ball: BallEventData; scoreboard: ScoreboardState }) => void;
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export class MatchSimulator {
  public readonly matchId: string;
  private readonly teams: [string, string];
  private readonly intervalMs: number;
  private readonly maxOvers: number;
  private readonly maxWickets: number;
  private readonly loopForever: boolean;
  private readonly outcomeGenerator: OutcomeGenerator;
  private readonly onBallPersisted?: (event: {
    ball: BallEventData;
    scoreboard: ScoreboardState;
  }) => void;

  private timer: NodeJS.Timeout | null = null;
  private isStepping = false;
  private initialized = false;
  private balls: BallEventData[] = [];
  private nextSeq = 1;

  // In-innings batter/bowler tracking
  private strikerIdx = 0;
  private nonStrikerIdx = 1;
  private nextBatterIdx = 2;

  constructor(matchId: string, options: SimulatorOptions = {}) {
    this.matchId = matchId;
    this.teams = options.teams ?? DEFAULT_TEAMS;
    this.intervalMs = options.intervalMs ?? 3000;
    this.maxOvers = options.maxOvers ?? 20;
    this.maxWickets = options.maxWickets ?? 10;
    this.loopForever = options.loopForever ?? matchId === DEMO_MATCH_ID;
    this.outcomeGenerator = options.outcomeGenerator ?? generateRealisticOutcome;
    this.onBallPersisted = options.onBallPersisted;
  }

  public isRunning(): boolean {
    return this.timer !== null;
  }

  public async init(): Promise<ScoreboardState> {
    if (this.initialized) {
      return this.getScoreboard();
    }

    await Match.findOneAndUpdate(
      { matchId: this.matchId },
      {
        $setOnInsert: {
          matchId: this.matchId,
          teams: this.teams,
          status: 'upcoming',
          currentInnings: 1,
        },
      },
      { upsert: true, new: true },
    );

    const existingBalls = await Ball.find({ matchId: this.matchId })
      .sort({ seq: 1 })
      .lean<BallEventData[]>();

    this.balls = existingBalls.map((b) => ({
      matchId: b.matchId,
      seq: b.seq,
      innings: b.innings,
      over: b.over,
      ball: b.ball,
      batter: b.batter,
      bowler: b.bowler,
      runs: b.runs,
      extras: b.extras,
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
      isLegal: b.isLegal,
      commentary: b.commentary,
      createdAt: b.createdAt,
    }));

    this.nextSeq = this.balls.length > 0 ? this.balls[this.balls.length - 1].seq + 1 : 1;
    this.rebuildLineupState();
    this.initialized = true;

    return this.getScoreboard();
  }

  private rebuildLineupState(): void {
    const scoreboard = this.getScoreboard();
    const activeInningsBalls = this.balls.filter(
      (b) => b.innings === scoreboard.currentInnings,
    );

    this.strikerIdx = 0;
    this.nonStrikerIdx = 1;
    this.nextBatterIdx = 2;

    let legalInOver = 0;
    for (const b of activeInningsBalls) {
      if (b.isWicket) {
        this.strikerIdx = Math.min(this.nextBatterIdx, 10);
        this.nextBatterIdx = Math.min(this.nextBatterIdx + 1, 11);
      } else if (b.runs % 2 === 1) {
        [this.strikerIdx, this.nonStrikerIdx] = [this.nonStrikerIdx, this.strikerIdx];
      }

      if (b.isLegal) {
        legalInOver += 1;
        if (legalInOver === 6) {
          legalInOver = 0;
          [this.strikerIdx, this.nonStrikerIdx] = [this.nonStrikerIdx, this.strikerIdx];
        }
      }
    }
  }

  public getScoreboard(): ScoreboardState {
    return computeScoreboard(this.matchId, this.teams, this.balls, {
      maxOvers: this.maxOvers,
      maxWickets: this.maxWickets,
    });
  }

  public async start(): Promise<void> {
    if (this.timer !== null) {
      return;
    }

    const state = await this.init();
    if (state.status === 'completed') {
      if (this.loopForever) {
        await this.resetMatchLoop();
      } else {
        return;
      }
    }

    this.timer = setInterval(() => {
      void this.stepOnce().catch((err) => {
        console.error(`[Simulator:${this.matchId}] Error during delivery:`, err);
      });
    }, this.intervalMs);
  }

  private async resetMatchLoop(): Promise<void> {
    await Ball.deleteMany({ matchId: this.matchId });
    this.balls = [];
    this.strikerIdx = 0;
    this.nonStrikerIdx = 1;
    this.nextBatterIdx = 2;
    await Match.updateOne(
      { matchId: this.matchId },
      { $set: { status: 'live', currentInnings: 1 } },
    );
  }

  public stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public async stepOnce(): Promise<{ ball: BallEventData; scoreboard: ScoreboardState } | null> {
    if (this.isStepping) {
      return null;
    }

    this.isStepping = true;
    try {
      const currentState = await this.init();
      if (currentState.status === 'completed') {
        if (this.loopForever) {
          await this.resetMatchLoop();
        } else {
          this.stop();
          return null;
        }
      }

      // Reset lineup indices at start of innings 2
      const activeInningsBalls = this.balls.filter(
        (b) => b.innings === currentState.currentInnings,
      );
      if (activeInningsBalls.length === 0) {
        this.strikerIdx = 0;
        this.nonStrikerIdx = 1;
        this.nextBatterIdx = 2;
      }

      const lineup =
        currentState.currentInnings === 1 ? TEAM_LINEUPS.teamA : TEAM_LINEUPS.teamB;
      const batter = lineup.batters[this.strikerIdx] ?? lineup.batters[0];
      const bowlerIdx = Math.floor(currentState.legalBalls / 6) % lineup.bowlers.length;
      const bowler = lineup.bowlers[bowlerIdx];

      const overNumber = Math.floor(currentState.legalBalls / 6) + 1;
      const ballInOver = (currentState.legalBalls % 6) + 1;

      const outcome = this.outcomeGenerator(batter, bowler);
      const seq = this.nextSeq;

      const ballData: BallEventData = {
        matchId: this.matchId,
        seq,
        innings: currentState.currentInnings,
        over: overNumber,
        ball: ballInOver,
        batter,
        bowler,
        runs: outcome.runs,
        extras: outcome.extras,
        totalRuns: outcome.totalRuns,
        isWicket: outcome.isWicket,
        isLegal: outcome.isLegal,
        commentary: outcome.description,
      };

      const persisted = await this.persistBallIdempotent(ballData);
      this.nextSeq = Math.max(this.nextSeq, persisted.seq + 1);

      if (!this.balls.some((b) => b.seq === persisted.seq)) {
        this.balls.push(persisted);
        this.advanceStrike(persisted);
      }

      const updatedScoreboard = this.getScoreboard();

      await Match.updateOne(
        { matchId: this.matchId },
        {
          $set: {
            status: updatedScoreboard.status,
            currentInnings: updatedScoreboard.currentInnings,
          },
        },
      );

      this.onBallPersisted?.({ ball: persisted, scoreboard: updatedScoreboard });

      if (persisted.isLegal && persisted.ball === 6) {
        await scoreCompletedOver(this.matchId, persisted.innings, persisted.over);
      }

      if (updatedScoreboard.status === 'completed') {
        if (this.loopForever) {
          await this.resetMatchLoop();
        } else {
          this.stop();
        }
      }

      return { ball: persisted, scoreboard: updatedScoreboard };
    } finally {
      this.isStepping = false;
    }
  }

  private advanceStrike(ball: BallEventData): void {
    if (ball.isWicket) {
      this.strikerIdx = Math.min(this.nextBatterIdx, 10);
      this.nextBatterIdx = Math.min(this.nextBatterIdx + 1, 11);
    } else if (ball.runs % 2 === 1) {
      [this.strikerIdx, this.nonStrikerIdx] = [this.nonStrikerIdx, this.strikerIdx];
    }

    if (ball.isLegal && ball.ball === 6) {
      [this.strikerIdx, this.nonStrikerIdx] = [this.nonStrikerIdx, this.strikerIdx];
    }
  }

  public async persistBallIdempotent(ballData: BallEventData): Promise<BallEventData> {
    try {
      const created = await Ball.create(ballData);
      return {
        matchId: created.matchId,
        seq: created.seq,
        innings: created.innings,
        over: created.over,
        ball: created.ball,
        batter: created.batter,
        bowler: created.bowler,
        runs: created.runs,
        extras: created.extras,
        totalRuns: created.totalRuns,
        isWicket: created.isWicket,
        isLegal: created.isLegal,
        commentary: created.commentary,
        createdAt: created.createdAt,
      };
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        const existing = await Ball.findOne({
          matchId: ballData.matchId,
          seq: ballData.seq,
        }).lean<BallEventData | null>();
        if (existing) {
          return existing;
        }
      }
      throw error;
    }
  }
}

class SimulatorManager {
  private readonly simulators = new Map<string, MatchSimulator>();

  public async start(matchId: string, options: SimulatorOptions = {}): Promise<MatchSimulator> {
    let sim = this.simulators.get(matchId);
    if (!sim) {
      sim = new MatchSimulator(matchId, options);
      this.simulators.set(matchId, sim);
    }
    await sim.start();
    return sim;
  }

  public get(matchId: string): MatchSimulator | undefined {
    return this.simulators.get(matchId);
  }

  public stop(matchId: string): boolean {
    const sim = this.simulators.get(matchId);
    if (!sim) return false;
    sim.stop();
    return true;
  }

  public stopAll(): void {
    for (const sim of this.simulators.values()) {
      sim.stop();
    }
    this.simulators.clear();
  }
}

export const simulatorManager = new SimulatorManager();
