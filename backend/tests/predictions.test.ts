import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { calculatePredictionPoints, scoreCompletedOver } from '../src/engine/predictions.js';
import type { PredictionBucket } from '../src/models/Prediction.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-vitest';

interface StoredPrediction {
  _id: string;
  userId: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  points: number;
  scored: boolean;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  createdAt: Date;
}

interface StoredBall {
  matchId: string;
  innings: number;
  over: number;
  totalRuns: number;
  isLegal: boolean;
}

const storedMatches = new Map<string, { matchId: string; status: string; currentInnings: number }>();
const storedBalls: StoredBall[] = [];
const storedPredictions: StoredPrediction[] = [];
const storedUsers = new Map<string, { _id: string; name: string }>();
let predIdCounter = 1;

vi.mock('../src/models/Match.js', () => ({
  Match: {
    findOne: vi.fn((filter: { matchId: string }) => ({
      lean: async () => storedMatches.get(filter.matchId) ?? null,
    })),
  },
}));

vi.mock('../src/models/Ball.js', () => ({
  Ball: {
    exists: vi.fn(async (filter: { matchId: string; innings: number; over: number }) => {
      const found = storedBalls.some(
        (b) =>
          b.matchId === filter.matchId &&
          b.innings === filter.innings &&
          b.over === filter.over,
      );
      return found ? { _id: 'ball-exists' } : null;
    }),
    find: vi.fn((filter: { matchId: string; innings: number; over: number }) => ({
      select: () => ({
        lean: async () =>
          storedBalls.filter(
            (b) =>
              b.matchId === filter.matchId &&
              b.innings === filter.innings &&
              b.over === filter.over,
          ),
      }),
    })),
  },
}));

vi.mock('../src/models/Prediction.js', () => ({
  Prediction: {
    findOne: vi.fn(
      (filter: { userId: string; matchId: string; innings: number; over: number }) => ({
        lean: async () =>
          storedPredictions.find(
            (p) =>
              p.userId === filter.userId &&
              p.matchId === filter.matchId &&
              p.innings === filter.innings &&
              p.over === filter.over,
          ) ?? null,
      }),
    ),
    create: vi.fn(
      async (data: {
        userId: string;
        matchId: string;
        innings: number;
        over: number;
        bucket: PredictionBucket;
        points?: number;
        scored?: boolean;
      }) => {
        const dup = storedPredictions.some(
          (p) =>
            p.userId === data.userId &&
            p.matchId === data.matchId &&
            p.innings === data.innings &&
            p.over === data.over,
        );
        if (dup) {
          const err = new Error('Duplicate key') as Error & { code: number };
          err.code = 11000;
          throw err;
        }
        const doc: StoredPrediction = {
          _id: `pred-${predIdCounter++}`,
          userId: data.userId,
          matchId: data.matchId,
          innings: data.innings,
          over: data.over,
          bucket: data.bucket,
          points: data.points ?? 0,
          scored: data.scored ?? false,
          actualRuns: null,
          actualBucket: null,
          createdAt: new Date(),
        };
        storedPredictions.push(doc);
        return doc;
      },
    ),
    find: vi.fn((filter: { matchId: string; innings?: number; over?: number; scored?: boolean; userId?: string }) => {
      const results = storedPredictions.filter(
        (p) =>
          p.matchId === filter.matchId &&
          (filter.innings === undefined || p.innings === filter.innings) &&
          (filter.over === undefined || p.over === filter.over) &&
          (filter.scored === undefined || p.scored === filter.scored) &&
          (filter.userId === undefined || p.userId === filter.userId),
      );
      return {
        select: () => ({
          lean: async () => results,
        }),
        sort: () => ({
          lean: async () => results,
        }),
      };
    }),
    updateOne: vi.fn(
      async (
        filter: { _id: string; scored: boolean },
        update: { $set: Partial<StoredPrediction> },
      ) => {
        const target = storedPredictions.find(
          (p) => p._id === filter._id && p.scored === filter.scored,
        );
        if (!target) {
          return { modifiedCount: 0 };
        }
        Object.assign(target, update.$set);
        return { modifiedCount: 1 };
      },
    ),
    countDocuments: vi.fn(async (filter: { matchId: string }) => {
      return storedPredictions.filter((p) => p.matchId === filter.matchId).length;
    }),
    aggregate: vi.fn(async () => {
      const byUser = new Map<
        string,
        { _id: string; name: string; totalPoints: number; correctPredictions: number; totalPredictions: number }
      >();

      for (const p of storedPredictions) {
        if (p.matchId !== 'demo') continue;
        const user = storedUsers.get(p.userId);
        if (!user) continue;
        const existing = byUser.get(p.userId) ?? {
          _id: p.userId,
          name: user.name,
          totalPoints: 0,
          correctPredictions: 0,
          totalPredictions: 0,
        };
        existing.totalPoints += p.points;
        if (p.points === 10) existing.correctPredictions += 1;
        existing.totalPredictions += 1;
        byUser.set(p.userId, existing);
      }

      return Array.from(byUser.values()).sort((a, b) => {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        if (b.correctPredictions !== a.correctPredictions)
          return b.correctPredictions - a.correctPredictions;
        if (a.totalPredictions !== b.totalPredictions)
          return a.totalPredictions - b.totalPredictions;
        if (a.name !== b.name) return a.name.localeCompare(b.name);
        return a._id.localeCompare(b._id);
      });
    }),
  },
}));

let app: ReturnType<typeof import('../src/app.js').createApp>;
let signToken: typeof import('../src/utils/jwt.js').signToken;

beforeAll(async () => {
  const appModule = await import('../src/app.js');
  const jwtModule = await import('../src/utils/jwt.js');
  app = appModule.createApp();
  signToken = jwtModule.signToken;
});

beforeEach(() => {
  storedMatches.clear();
  storedBalls.length = 0;
  storedPredictions.length = 0;
  storedUsers.clear();
  predIdCounter = 1;

  storedMatches.set('demo', { matchId: 'demo', status: 'live', currentInnings: 1 });
  storedUsers.set('user-1', { _id: 'user-1', name: 'Alice' });
  storedUsers.set('user-2', { _id: 'user-2', name: 'Bob' });
  storedUsers.set('user-3', { _id: 'user-3', name: 'Charlie' });
});

describe('Phase 5: Predictions & Leaderboard', () => {
  it('1. allows authenticated prediction submission', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: '6-10' });

    expect(res.status).toBe(201);
    expect(res.body.prediction).toMatchObject({
      userId: 'user-1',
      matchId: 'demo',
      innings: 1,
      over: 2,
      bucket: '6-10',
      points: 0,
      scored: false,
    });
  });

  it('2. rejects unauthenticated prediction submission with 401', async () => {
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .send({ innings: 1, over: 2, bucket: '6-10' });

    expect(res.status).toBe(401);
  });

  it('3. rejects invalid bucket with 400', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: '15-20' });

    expect(res.status).toBe(400);
  });

  it('4. rejects duplicate prediction for same match, innings, and over with 409', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: '0-5' });

    const dupRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 2, bucket: '11+' });

    expect(dupRes.status).toBe(409);
  });

  it('5. rejects prediction after target over has started with 409', async () => {
    storedBalls.push({
      matchId: 'demo',
      innings: 1,
      over: 1,
      totalRuns: 1,
      isLegal: true,
    });

    const token = signToken({ sub: 'user-1', role: 'fan' });
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${token}`)
      .send({ innings: 1, over: 1, bucket: '6-10' });

    expect(res.status).toBe(409);
  });

  it('6, 7, 8. awards 10 pts for exact, 3 pts for adjacent, and 0 pts for incorrect buckets', () => {
    // Exact
    expect(calculatePredictionPoints('0-5', 3)).toBe(10);
    expect(calculatePredictionPoints('6-10', 8)).toBe(10);
    expect(calculatePredictionPoints('11+', 14)).toBe(10);

    // Adjacent
    expect(calculatePredictionPoints('0-5', 7)).toBe(3);
    expect(calculatePredictionPoints('6-10', 4)).toBe(3);
    expect(calculatePredictionPoints('6-10', 12)).toBe(3);
    expect(calculatePredictionPoints('11+', 9)).toBe(3);

    // Incorrect (non-adjacent)
    expect(calculatePredictionPoints('0-5', 11)).toBe(0);
    expect(calculatePredictionPoints('11+', 5)).toBe(0);
  });

  it('9. scores completed over once (including extras) and skips incomplete overs', async () => {
    storedPredictions.push({
      _id: 'pred-1',
      userId: 'user-1',
      matchId: 'demo',
      innings: 1,
      over: 1,
      bucket: '6-10',
      points: 0,
      scored: false,
      actualRuns: null,
      actualBucket: null,
      createdAt: new Date(),
    });

    // Only 5 legal balls + 1 wide (illegal) -> incomplete over
    for (let i = 0; i < 5; i++) {
      storedBalls.push({ matchId: 'demo', innings: 1, over: 1, totalRuns: 1, isLegal: true });
    }
    storedBalls.push({ matchId: 'demo', innings: 1, over: 1, totalRuns: 2, isLegal: false });

    const incomplete = await scoreCompletedOver('demo', 1, 1);
    expect(incomplete.completed).toBe(false);
    expect(incomplete.scoredCount).toBe(0);
    expect(storedPredictions[0].scored).toBe(false);

    // 6th legal ball: totalRuns = 5 + 2 + 1 = 8 (bucket '6-10' -> exact match 10 pts)
    storedBalls.push({ matchId: 'demo', innings: 1, over: 1, totalRuns: 1, isLegal: true });

    const firstScore = await scoreCompletedOver('demo', 1, 1);
    expect(firstScore.completed).toBe(true);
    expect(firstScore.actualRuns).toBe(8);
    expect(firstScore.actualBucket).toBe('6-10');
    expect(firstScore.scoredCount).toBe(1);
    expect(storedPredictions[0].points).toBe(10);
    expect(storedPredictions[0].scored).toBe(true);

    // Re-running scoring (e.g. after server restart) must not score again
    const secondScore = await scoreCompletedOver('demo', 1, 1);
    expect(secondScore.scoredCount).toBe(0);
    expect(storedPredictions[0].points).toBe(10);
  });

  it('10. ranks leaderboard by points desc with deterministic tie-breaking', async () => {
    // Alice: 10 pts (1 correct, 2 total)
    // Bob: 10 pts (1 correct, 1 total) -> Bob beats Alice on fewer totalPredictions
    // Charlie: 3 pts (0 correct, 1 total)
    storedPredictions.push(
      {
        _id: 'p1',
        userId: 'user-1',
        matchId: 'demo',
        innings: 1,
        over: 1,
        bucket: '6-10',
        points: 10,
        scored: true,
        actualRuns: 8,
        actualBucket: '6-10',
        createdAt: new Date(),
      },
      {
        _id: 'p2',
        userId: 'user-1',
        matchId: 'demo',
        innings: 1,
        over: 2,
        bucket: '0-5',
        points: 0,
        scored: true,
        actualRuns: 12,
        actualBucket: '11+',
        createdAt: new Date(),
      },
      {
        _id: 'p3',
        userId: 'user-2',
        matchId: 'demo',
        innings: 1,
        over: 1,
        bucket: '6-10',
        points: 10,
        scored: true,
        actualRuns: 8,
        actualBucket: '6-10',
        createdAt: new Date(),
      },
      {
        _id: 'p4',
        userId: 'user-3',
        matchId: 'demo',
        innings: 1,
        over: 1,
        bucket: '0-5',
        points: 3,
        scored: true,
        actualRuns: 8,
        actualBucket: '6-10',
        createdAt: new Date(),
      },
    );

    const res = await request(app).get('/api/matches/demo/leaderboard');
    expect(res.status).toBe(200);
    expect(res.body.leaderboard).toEqual([
      {
        rank: 1,
        userId: 'user-2',
        name: 'Bob',
        totalPoints: 10,
        correctPredictions: 1,
        totalPredictions: 1,
      },
      {
        rank: 2,
        userId: 'user-1',
        name: 'Alice',
        totalPoints: 10,
        correctPredictions: 1,
        totalPredictions: 2,
      },
      {
        rank: 3,
        userId: 'user-3',
        name: 'Charlie',
        totalPoints: 3,
        correctPredictions: 0,
        totalPredictions: 1,
      },
    ]);
  });
});
