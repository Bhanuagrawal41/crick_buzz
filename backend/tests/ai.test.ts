import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BallEventData } from '../src/engine/scoreboard.js';
import { generateAndBroadcastCommentary } from '../src/services/commentaryService.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-vitest';

interface StoredBall extends BallEventData {
  commentaryAiGenerated?: boolean;
}

const storedMatches = new Map<string, { matchId: string; teams: string[]; status: string; currentInnings: number }>();
const storedBalls: StoredBall[] = [];
const broadcastSpy = vi.fn();

vi.mock('../src/models/Match.js', () => ({
  Match: {
    findOne: vi.fn((filter: { matchId: string }) => ({
      lean: async () => storedMatches.get(filter.matchId) ?? null,
    })),
  },
}));

vi.mock('../src/models/Ball.js', () => ({
  Ball: {
    find: vi.fn((filter: { matchId: string }) => ({
      sort: () => ({
        lean: async () =>
          storedBalls
            .filter((b) => b.matchId === filter.matchId)
            .sort((a, b) => a.seq - b.seq),
      }),
    })),
    findOne: vi.fn((filter: { matchId: string; seq: number }) => ({
      select: () => ({
        lean: async () =>
          storedBalls.find((b) => b.matchId === filter.matchId && b.seq === filter.seq) ?? null,
      }),
    })),
    updateOne: vi.fn(
      async (
        filter: { matchId: string; seq: number; commentaryAiGenerated?: { $ne: boolean } },
        update: { $set: { commentary: string; commentaryAiGenerated: boolean } },
      ) => {
        const ball = storedBalls.find((b) => b.matchId === filter.matchId && b.seq === filter.seq);
        if (!ball || ball.commentaryAiGenerated) {
          return { modifiedCount: 0 };
        }
        ball.commentary = update.$set.commentary;
        ball.commentaryAiGenerated = update.$set.commentaryAiGenerated;
        return { modifiedCount: 1 };
      },
    ),
  },
}));

vi.mock('../src/ws/server.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/ws/server.js')>();
  return {
    ...actual,
    broadcastToMatch: vi.fn((matchId: string, payload: unknown) => {
      broadcastSpy(matchId, payload);
    }),
  };
});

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
  broadcastSpy.mockClear();

  storedMatches.set('demo', {
    matchId: 'demo',
    teams: ['Mumbai Strikers', 'Delhi Royals'],
    status: 'live',
    currentInnings: 1,
  });
});

describe('Phase 7: AI Ball Commentary', () => {
  it('generates commentary, saves to exact seq, broadcasts WS event, and prevents duplicates', async () => {
    const ball: StoredBall = {
      matchId: 'demo',
      seq: 15,
      innings: 1,
      over: 3,
      ball: 3,
      batter: 'V. Kohli',
      bowler: 'M. Starc',
      runs: 4,
      extras: 0,
      totalRuns: 4,
      isWicket: false,
      isLegal: true,
      commentary: 'FOUR!',
      commentaryAiGenerated: false,
    };
    storedBalls.push(ball);

    const mockAi = {
      chat: {
        completions: {
          create: vi.fn(async () => ({
            choices: [{ message: { content: 'A powerful drive through the covers for four!' } }],
          })),
        },
      },
    };

    const scoreboard = {
      matchId: 'demo',
      status: 'live' as const,
      currentInnings: 1,
      currentOver: 3,
      totalRuns: 28,
      wickets: 1,
      legalBalls: 15,
      overs: '2.3',
      runRate: 11.2,
      battingTeam: 'Mumbai Strikers',
      bowlingTeam: 'Delhi Royals',
      target: null,
      innings1: {
        innings: 1,
        battingTeam: 'Mumbai Strikers',
        bowlingTeam: 'Delhi Royals',
        runs: 28,
        wickets: 1,
        legalBalls: 15,
        overs: '2.3',
        runRate: 11.2,
      },
      innings2: null,
      lastBall: ball,
    };

    const first = await generateAndBroadcastCommentary(ball, scoreboard, { aiClient: mockAi });
    expect(first).toBe('A powerful drive through the covers for four!');
    expect(storedBalls[0].commentary).toBe('A powerful drive through the covers for four!');
    expect(storedBalls[0].commentaryAiGenerated).toBe(true);
    expect(broadcastSpy).toHaveBeenCalledWith('demo', {
      type: 'commentary',
      matchId: 'demo',
      seq: 15,
      data: { commentary: 'A powerful drive through the covers for four!' },
    });

    // Second call for same seq must not duplicate or overwrite
    const second = await generateAndBroadcastCommentary(ball, scoreboard, { aiClient: mockAi });
    expect(second).toBeNull();
    expect(mockAi.chat.completions.create).toHaveBeenCalledTimes(1);
  });

  it('preserves ball event and does not throw when AI commentary fails or times out', async () => {
    const ball: StoredBall = {
      matchId: 'demo',
      seq: 16,
      innings: 1,
      over: 3,
      ball: 4,
      batter: 'V. Kohli',
      bowler: 'M. Starc',
      runs: 0,
      extras: 0,
      totalRuns: 0,
      isWicket: false,
      isLegal: true,
      commentary: 'Dot ball.',
      commentaryAiGenerated: false,
    };
    storedBalls.push(ball);

    const failingAi = {
      chat: {
        completions: {
          create: async () => {
            throw new Error('Groq 500');
          },
        },
      },
    };

    const res = await generateAndBroadcastCommentary(
      ball,
      {
        matchId: 'demo',
        status: 'live',
        currentInnings: 1,
        currentOver: 3,
        totalRuns: 28,
        wickets: 1,
        legalBalls: 16,
        overs: '2.4',
        runRate: 10.5,
        battingTeam: 'Mumbai Strikers',
        bowlingTeam: 'Delhi Royals',
        target: null,
        innings1: {
          innings: 1,
          battingTeam: 'Mumbai Strikers',
          bowlingTeam: 'Delhi Royals',
          runs: 28,
          wickets: 1,
          legalBalls: 16,
          overs: '2.4',
          runRate: 10.5,
        },
        innings2: null,
        lastBall: ball,
      },
      { aiClient: failingAi },
    );

    expect(res).toBeNull();
    expect(storedBalls[0].commentary).toBe('Dot ball.');
    expect(broadcastSpy).not.toHaveBeenCalled();
  });
});

describe('Phase 7: Ask the Match API', () => {
  beforeEach(() => {
    storedBalls.push(
      {
        matchId: 'demo',
        seq: 1,
        innings: 1,
        over: 1,
        ball: 1,
        batter: 'R. Sharma',
        bowler: 'M. Starc',
        runs: 4,
        extras: 0,
        totalRuns: 4,
        isWicket: false,
        isLegal: true,
        commentary: 'FOUR',
      },
      {
        matchId: 'demo',
        seq: 2,
        innings: 1,
        over: 1,
        ball: 2,
        batter: 'R. Sharma',
        bowler: 'M. Starc',
        runs: 6,
        extras: 0,
        totalRuns: 6,
        isWicket: false,
        isLegal: true,
        commentary: 'SIX',
      },
      {
        matchId: 'demo',
        seq: 3,
        innings: 1,
        over: 1,
        ball: 3,
        batter: 'R. Sharma',
        bowler: 'M. Starc',
        runs: 0,
        extras: 0,
        totalRuns: 0,
        isWicket: true,
        isLegal: true,
        commentary: 'OUT',
      },
    );
  });

  it('rejects unauthenticated requests with 401 and empty questions with 400', async () => {
    const unauth = await request(app)
      .post('/api/matches/demo/ask')
      .send({ question: 'What is the current score?' });
    expect(unauth.status).toBe(401);

    const token = signToken({ sub: 'user-1', role: 'fan' });
    const empty = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: '   ' });
    expect(empty.status).toBe(400);
  });

  it('returns deterministic grounded stats for score, wickets, run rate, top scorer, and boundaries', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });

    const scoreRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'What is the current score?' });
    expect(scoreRes.status).toBe(200);
    expect(scoreRes.body.answer).toContain('10/1');
    expect(scoreRes.body.answer).toContain('0.3');
    expect(scoreRes.body.sources.length).toBeGreaterThan(0);

    const wicketsRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'How many wickets have fallen?' });
    expect(wicketsRes.status).toBe(200);
    expect(wicketsRes.body.answer).toContain('1 wicket');

    const topRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'Who scored the most runs?' });
    expect(topRes.status).toBe(200);
    expect(topRes.body.answer).toContain('R. Sharma');
    expect(topRes.body.answer).toContain('10 runs');

    const boundaryRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'How many boundaries have been hit?' });
    expect(boundaryRes.status).toBe(200);
    expect(boundaryRes.body.answer).toContain('2 boundaries');
    expect(boundaryRes.body.answer).toContain('1 fours and 1 sixes');
  });

  it('returns graceful 503 for natural-language Ask the Match when Groq is unavailable and answers when Groq succeeds', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const unavailableRes = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ question: 'Summarize the match so far.' });

    expect(unavailableRes.status).toBe(503);
    expect(unavailableRes.body.error).toMatch(/unavailable/i);

    const { answerMatchQuestion } = await import('../src/services/askService.js');
    const { getMatchContext } = await import('../src/services/matchContextService.js');
    const ctx = await getMatchContext('demo');
    expect(ctx).not.toBeNull();

    const mockGroq = {
      chat: {
        completions: {
          create: vi.fn(async () => ({
            choices: [
              {
                message: {
                  content: 'Confirmed stats: Mumbai Strikers are 10/1 in 0.3 overs with R. Sharma scoring 10.',
                },
              },
            ],
          })),
        },
      },
    };

    const aiResult = await answerMatchQuestion(ctx!, 'Summarize the match so far.', {
      aiClient: mockGroq,
    });
    expect(aiResult.answer).toContain('Mumbai Strikers');
    expect(mockGroq.chat.completions.create).toHaveBeenCalledTimes(1);
  });
});
