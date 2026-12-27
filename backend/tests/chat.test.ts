import http from 'node:http';
import request from 'supertest';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { moderateChatMessage } from '../src/services/moderationService.js';
import { chatRateLimiter } from '../src/services/rateLimiter.js';
import { attachWebSocketServer, broadcastToMatch } from '../src/ws/server.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-vitest';

interface StoredChat {
  _id: string;
  userId: string;
  matchId: string;
  text: string;
  createdAt: Date;
}

const storedMatches = new Map<string, { matchId: string }>();
const storedUsers = new Map<string, { _id: string; name: string }>();
const storedChats: StoredChat[] = [];
let chatIdCounter = 1;

const broadcastSpy = vi.fn();

vi.mock('../src/models/Match.js', () => ({
  Match: {
    findOne: vi.fn((filter: { matchId: string }) => ({
      lean: async () => storedMatches.get(filter.matchId) ?? null,
    })),
  },
}));

vi.mock('../src/models/User.js', () => ({
  User: {
    findById: vi.fn((id: string) => ({
      select: () => ({
        lean: async () => storedUsers.get(id) ?? null,
      }),
    })),
  },
}));

vi.mock('../src/models/Chat.js', () => ({
  Chat: {
    create: vi.fn(async (data: { userId: string; matchId: string; text: string }) => {
      const doc: StoredChat = {
        _id: `chat-${chatIdCounter++}`,
        userId: data.userId,
        matchId: data.matchId,
        text: data.text,
        createdAt: new Date(Date.now() + chatIdCounter * 1000),
      };
      storedChats.push(doc);
      return doc;
    }),
    find: vi.fn((filter: { matchId: string; createdAt?: { $lt: Date } }) => {
      let limitVal = 30;
      const chain = {
        sort: () => chain,
        limit: (n: number) => {
          limitVal = n;
          return chain;
        },
        populate: () => chain,
        lean: async () => {
          const filtered = storedChats
            .filter(
              (c) =>
                c.matchId === filter.matchId &&
                (!filter.createdAt?.$lt || c.createdAt < filter.createdAt.$lt),
            )
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, limitVal);

          return filtered.map((c) => ({
            ...c,
            userId: { name: storedUsers.get(c.userId)?.name ?? 'Fan' },
          }));
        },
      };
      return chain;
    }),
  },
}));

vi.mock('../src/ws/server.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/ws/server.js')>();
  return {
    ...actual,
    broadcastToMatch: vi.fn((matchId: string, payload: unknown) => {
      broadcastSpy(matchId, payload);
      actual.broadcastToMatch(matchId, payload);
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
  storedUsers.clear();
  storedChats.length = 0;
  chatIdCounter = 1;
  chatRateLimiter.reset();
  broadcastSpy.mockClear();

  storedMatches.set('demo', { matchId: 'demo' });
  storedUsers.set('user-1', { _id: 'user-1', name: 'Aarav' });
  storedUsers.set('user-2', { _id: 'user-2', name: 'Diya' });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Phase 6: Fan Chat, Rate Limiting, Moderation & WS Rooms', () => {
  it('1 & 7. submits authenticated message, persists to DB, and broadcasts', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const res = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: '  What a fantastic shot!  ' });

    expect(res.status).toBe(201);
    expect(res.body.message).toMatchObject({
      user: { name: 'Aarav' },
      text: 'What a fantastic shot!',
    });
    expect(storedChats).toHaveLength(1);
    expect(broadcastSpy).toHaveBeenCalledTimes(1);
    expect(broadcastSpy).toHaveBeenCalledWith(
      'demo',
      expect.objectContaining({
        type: 'chat',
        matchId: 'demo',
      }),
    );
  });

  it('2. rejects unauthenticated submission with 401', async () => {
    const res = await request(app)
      .post('/api/matches/demo/chat')
      .send({ text: 'Hello everyone' });

    expect(res.status).toBe(401);
  });

  it('3. rejects empty and whitespace-only messages with 400', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const emptyRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: '' });
    expect(emptyRes.status).toBe(400);

    const wsRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: '    ' });
    expect(wsRes.status).toBe(400);
  });

  it('4. rejects messages exceeding 500 characters with 400', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const res = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'a'.repeat(501) });

    expect(res.status).toBe(400);
  });

  it('5 & 6. enforces 5 messages per 10s rate limit per user across multiple connections', async () => {
    const tokenTab1 = signToken({ sub: 'user-1', role: 'fan' });
    const tokenTab2 = signToken({ sub: 'user-1', role: 'fan' });

    for (let i = 1; i <= 5; i++) {
      const token = i % 2 === 0 ? tokenTab2 : tokenTab1;
      const res = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${token}`)
        .send({ text: `Cheer ${i}` });
      expect(res.status).toBe(201);
    }

    // 6th message from second tab/token for same user is rejected with 429
    const blocked = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${tokenTab2}`)
      .send({ text: 'Cheer 6' });

    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/rate limit/i);

    // Different user is not affected
    const otherToken = signToken({ sub: 'user-2', role: 'fan' });
    const otherRes = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ text: 'Great bowling!' });
    expect(otherRes.status).toBe(201);
  });

  it('8, 9, 10. blocks abusive message with 422 without persisting or broadcasting', async () => {
    const token = signToken({ sub: 'user-1', role: 'fan' });
    const res = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: 'You are an asshole' });

    expect(res.status).toBe(422);
    expect(res.body.error).toBeDefined();
    expect(storedChats).toHaveLength(0);
    expect(broadcastSpy).not.toHaveBeenCalled();
  });

  it('11. delivers WebSocket chat messages only to clients in the matching match room', async () => {
    const server = http.createServer();
    const wss = attachWebSocketServer(server);

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as { port: number }).port;

    const demoMessages: unknown[] = [];
    const otherMessages: unknown[] = [];

    const wsDemo = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=demo`);
    const wsOther = new WebSocket(`ws://127.0.0.1:${port}/ws?matchId=other-match`);

    await Promise.all([
      new Promise<void>((resolve) => wsDemo.once('open', resolve)),
      new Promise<void>((resolve) => wsOther.once('open', resolve)),
    ]);

    wsDemo.on('message', (raw) => demoMessages.push(JSON.parse(String(raw))));
    wsOther.on('message', (raw) => otherMessages.push(JSON.parse(String(raw))));

    await new Promise((r) => setTimeout(r, 30));

    broadcastToMatch('demo', {
      type: 'chat',
      matchId: 'demo',
      data: { id: 'c1', user: { name: 'Aarav' }, text: 'Go Mumbai!', createdAt: new Date().toISOString() },
    });

    await new Promise((r) => setTimeout(r, 50));

    expect(demoMessages.some((m) => (m as { type?: string }).type === 'chat')).toBe(true);
    expect(otherMessages.some((m) => (m as { type?: string }).type === 'chat')).toBe(false);

    wsDemo.close();
    wsOther.close();
    wss.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('12. returns chat history in chronological order with cursor pagination', async () => {
    for (let i = 1; i <= 5; i++) {
      storedChats.push({
        _id: `chat-${i}`,
        userId: 'user-1',
        matchId: 'demo',
        text: `Msg ${i}`,
        createdAt: new Date(1_700_000_000_000 + i * 1000),
      });
    }

    const page1 = await request(app).get('/api/matches/demo/chat?limit=2');
    expect(page1.status).toBe(200);
    expect(page1.body.messages.map((m: { text: string }) => m.text)).toEqual(['Msg 4', 'Msg 5']);
    expect(page1.body.hasMore).toBe(true);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app).get(
      `/api/matches/demo/chat?limit=2&before=${encodeURIComponent(page1.body.nextCursor)}`,
    );
    expect(page2.status).toBe(200);
    expect(page2.body.messages.map((m: { text: string }) => m.text)).toEqual(['Msg 2', 'Msg 3']);
    expect(page2.body.hasMore).toBe(true);
  });

  it('14. handles AI moderation timeout and provider failure safely', async () => {
    const slowAiClient = {
      chat: {
        completions: {
          create: () =>
            new Promise<{ choices: { message: { content: string } }[] }>((resolve) =>
              setTimeout(
                () => resolve({ choices: [{ message: { content: '{"allowed":true,"reason":null}' } }] }),
                200,
              ),
            ),
        },
      },
    };

    // Clean message passes fallback even on AI timeout
    const cleanOnTimeout = await moderateChatMessage('Great bowling spell!', {
      aiClient: slowAiClient,
      timeoutMs: 20,
    });
    expect(cleanOnTimeout.allowed).toBe(true);

    // Abusive message is still blocked even when AI provider throws
    const failingAiClient = {
      chat: {
        completions: {
          create: async () => {
            throw new Error('Groq 503 Unavailable');
          },
        },
      },
    };
    const abusiveOnFailure = await moderateChatMessage('kill yourself now', {
      aiClient: failingAiClient,
    });
    expect(abusiveOnFailure.allowed).toBe(false);
    expect(abusiveOnFailure.reason).toBeTruthy();
  });
});
