import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeScoreboard, type BallEventData } from '../src/engine/scoreboard.js';

interface StoredBall extends BallEventData {
  _id?: string;
}

const storedMatches = new Map<string, { matchId: string; teams: string[]; status: string; currentInnings: number }>();
const storedBalls: StoredBall[] = [];

vi.mock('../src/models/Match.js', () => ({
  Match: {
    findOneAndUpdate: vi.fn(
      async (
        filter: { matchId: string },
        update: { $setOnInsert: { matchId: string; teams: string[]; status: string; currentInnings: number } },
      ) => {
        if (!storedMatches.has(filter.matchId)) {
          storedMatches.set(filter.matchId, { ...update.$setOnInsert });
        }
        return storedMatches.get(filter.matchId);
      },
    ),
    updateOne: vi.fn(async (filter: { matchId: string }, update: { $set: Record<string, unknown> }) => {
      const m = storedMatches.get(filter.matchId);
      if (m) {
        Object.assign(m, update.$set);
      }
    }),
  },
}));

vi.mock('../src/models/Ball.js', () => ({
  Ball: {
    find: vi.fn((filter: { matchId: string; seq?: { $gt?: number } }) => ({
      sort: () => ({
        lean: async () =>
          storedBalls
            .filter(
              (b) =>
                b.matchId === filter.matchId &&
                (filter.seq?.$gt === undefined || b.seq > filter.seq.$gt),
            )
            .sort((a, b) => a.seq - b.seq),
      }),
    })),
    findOne: vi.fn((filter: { matchId: string; seq: number }) => ({
      lean: async () =>
        storedBalls.find((b) => b.matchId === filter.matchId && b.seq === filter.seq) ?? null,
    })),
    create: vi.fn(async (data: BallEventData) => {
      const dup = storedBalls.some((b) => b.matchId === data.matchId && b.seq === data.seq);
      if (dup) {
        const err = new Error('Duplicate key') as Error & { code: number };
        err.code = 11000;
        throw err;
      }
      const doc: StoredBall = { ...data, createdAt: new Date() };
      storedBalls.push(doc);
      return doc;
    }),
  },
}));

describe('Scoreboard Calculation', () => {
  it('applies cricket rules for legal balls, wides, no-balls, byes, and run rate', () => {
    const balls: BallEventData[] = [
      // Ball 1: 4 runs (legal)
      {
        matchId: 'demo',
        seq: 1,
        innings: 1,
        over: 1,
        ball: 1,
        batter: 'A',
        bowler: 'B',
        runs: 4,
        extras: 0,
        totalRuns: 4,
        isWicket: false,
        isLegal: true,
        commentary: 'FOUR',
      },
      // Ball 2: Wide (illegal, 1 extra, does not increment legalBalls)
      {
        matchId: 'demo',
        seq: 2,
        innings: 1,
        over: 1,
        ball: 2,
        batter: 'A',
        bowler: 'B',
        runs: 0,
        extras: 1,
        totalRuns: 1,
        isWicket: false,
        isLegal: false,
        commentary: 'Wide',
      },
      // Ball 3: Bye (legal, 0 batter runs, 1 extra)
      {
        matchId: 'demo',
        seq: 3,
        innings: 1,
        over: 1,
        ball: 2,
        batter: 'A',
        bowler: 'B',
        runs: 0,
        extras: 1,
        totalRuns: 1,
        isWicket: false,
        isLegal: true,
        commentary: 'Bye',
      },
      // Ball 4: No-ball + 2 runs (illegal)
      {
        matchId: 'demo',
        seq: 4,
        innings: 1,
        over: 1,
        ball: 3,
        batter: 'A',
        bowler: 'B',
        runs: 1,
        extras: 1,
        totalRuns: 2,
        isWicket: false,
        isLegal: false,
        commentary: 'No ball',
      },
      // Ball 5: Wicket (legal)
      {
        matchId: 'demo',
        seq: 5,
        innings: 1,
        over: 1,
        ball: 3,
        batter: 'A',
        bowler: 'B',
        runs: 0,
        extras: 0,
        totalRuns: 0,
        isWicket: true,
        isLegal: true,
        commentary: 'OUT',
      },
    ];

    const state = computeScoreboard('demo', ['Mumbai Strikers', 'Delhi Royals'], balls);

    expect(state.totalRuns).toBe(8); // 4 + 1 + 1 + 2 + 0
    expect(state.wickets).toBe(1);
    expect(state.legalBalls).toBe(3); // 4, Bye, Wicket
    expect(state.overs).toBe('0.3');
    expect(state.runRate).toBe(16); // 8 / (3/6) = 16.00
    expect(state.battingTeam).toBe('Mumbai Strikers');
    expect(state.bowlingTeam).toBe('Delhi Royals');
    expect(state.status).toBe('live');
  });

  it('deduplicates repeated seq events to prevent double-counting', () => {
    const ball: BallEventData = {
      matchId: 'demo',
      seq: 1,
      innings: 1,
      over: 1,
      ball: 1,
      batter: 'A',
      bowler: 'B',
      runs: 6,
      extras: 0,
      totalRuns: 6,
      isWicket: false,
      isLegal: true,
      commentary: 'SIX',
    };

    const state = computeScoreboard('demo', ['Mumbai Strikers', 'Delhi Royals'], [ball, ball]);
    expect(state.totalRuns).toBe(6);
    expect(state.legalBalls).toBe(1);
  });

  it('transitions innings when maxOvers is reached and completes match on chase', () => {
    const balls: BallEventData[] = Array.from({ length: 6 }, (_, i) => ({
      matchId: 'demo',
      seq: i + 1,
      innings: 1,
      over: 1,
      ball: i + 1,
      batter: 'A',
      bowler: 'B',
      runs: 1,
      extras: 0,
      totalRuns: 1,
      isWicket: false,
      isLegal: true,
      commentary: '1 run',
    }));

    const midState = computeScoreboard('demo', ['Mumbai Strikers', 'Delhi Royals'], balls, {
      maxOvers: 1,
      maxWickets: 10,
    });
    expect(midState.currentInnings).toBe(2);
    expect(midState.target).toBe(7);
    expect(midState.battingTeam).toBe('Delhi Royals');
    expect(midState.status).toBe('live');

    // Chasing team scores 7 in innings 2
    const chaseBall: BallEventData = {
      matchId: 'demo',
      seq: 7,
      innings: 2,
      over: 1,
      ball: 1,
      batter: 'C',
      bowler: 'D',
      runs: 6,
      extras: 1,
      totalRuns: 7,
      isWicket: false,
      isLegal: false,
      commentary: 'No ball + 6',
    };

    const endState = computeScoreboard(
      'demo',
      ['Mumbai Strikers', 'Delhi Royals'],
      [...balls, chaseBall],
      { maxOvers: 1, maxWickets: 10 },
    );
    expect(endState.status).toBe('completed');
    expect(endState.totalRuns).toBe(7);
  });
});

describe('MatchSimulator & Persistence', () => {
  beforeEach(() => {
    storedMatches.clear();
    storedBalls.length = 0;
  });

  it('persists balls before broadcasting and preserves seq across restarts', async () => {
    const { MatchSimulator } = await import('../src/engine/simulator.js');
    const broadcastedSeqs: number[] = [];

    const sim1 = new MatchSimulator('demo', {
      maxOvers: 2,
      outcomeGenerator: (batter, bowler) => ({
        runs: 1,
        extras: 0,
        totalRuns: 1,
        isWicket: false,
        isLegal: true,
        description: `${bowler} to ${batter}, 1 run`,
      }),
      onBallPersisted: ({ ball }) => {
        // Ball must already be persisted in MongoDB when broadcast fires
        expect(storedBalls.some((b) => b.seq === ball.seq)).toBe(true);
        broadcastedSeqs.push(ball.seq);
      },
    });

    await sim1.stepOnce();
    await sim1.stepOnce();
    expect(storedBalls.map((b) => b.seq)).toEqual([1, 2]);
    expect(broadcastedSeqs).toEqual([1, 2]);

    // Restart with a fresh simulator instance — seq must continue at 3
    const sim2 = new MatchSimulator('demo', {
      maxOvers: 2,
      outcomeGenerator: (batter, bowler) => ({
        runs: 4,
        extras: 0,
        totalRuns: 4,
        isWicket: false,
        isLegal: true,
        description: `${bowler} to ${batter}, FOUR`,
      }),
    });

    const step3 = await sim2.stepOnce();
    expect(step3?.ball.seq).toBe(3);
    expect(storedBalls.map((b) => b.seq)).toEqual([1, 2, 3]);
    expect(step3?.scoreboard.totalRuns).toBe(6);
  });

  it('handles duplicate delivery retry idempotently without double-counting', async () => {
    const { MatchSimulator } = await import('../src/engine/simulator.js');
    const sim = new MatchSimulator('demo');
    await sim.init();

    const ball: BallEventData = {
      matchId: 'demo',
      seq: 1,
      innings: 1,
      over: 1,
      ball: 1,
      batter: 'A',
      bowler: 'B',
      runs: 4,
      extras: 0,
      totalRuns: 4,
      isWicket: false,
      isLegal: true,
      commentary: 'FOUR',
    };

    const first = await sim.persistBallIdempotent(ball);
    const retry = await sim.persistBallIdempotent(ball);

    expect(first.seq).toBe(1);
    expect(retry.seq).toBe(1);
    expect(storedBalls).toHaveLength(1);
  });

  it('prevents multiple simulator loops for the same matchId and stops cleanly', async () => {
    const { simulatorManager } = await import('../src/engine/simulator.js');

    const simA = await simulatorManager.start('demo', { intervalMs: 25 });
    const simB = await simulatorManager.start('demo', { intervalMs: 25 });

    expect(simA).toBe(simB);
    expect(simA.isRunning()).toBe(true);

    await new Promise((resolve) => setTimeout(resolve, 90));
    simulatorManager.stopAll();

    expect(simA.isRunning()).toBe(false);
    expect(storedBalls.length).toBeGreaterThanOrEqual(1);
  });

  it('replays balls from since=10 onward without gaps or duplicates', async () => {
    const { createApp } = await import('../src/app.js');
    const app = createApp();

    for (let seq = 1; seq <= 14; seq += 1) {
      storedBalls.push({
        matchId: 'demo',
        seq,
        innings: 1,
        over: Math.floor((seq - 1) / 6) + 1,
        ball: ((seq - 1) % 6) + 1,
        batter: 'A',
        bowler: 'B',
        runs: 1,
        extras: 0,
        totalRuns: 1,
        isWicket: false,
        isLegal: true,
        commentary: `Ball ${seq}`,
      });
    }

    const res = await request(app).get('/api/balls/demo?since=10');
    expect(res.status).toBe(200);
    expect(res.body.balls.map((b: BallEventData) => b.seq)).toEqual([11, 12, 13, 14]);

    const invalidRes = await request(app).get('/api/balls/demo?since=-1');
    expect(invalidRes.status).toBe(400);
  });
});
