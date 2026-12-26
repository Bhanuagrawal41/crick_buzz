import bcrypt from 'bcrypt';
import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-vitest';

interface StoredUser {
  _id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'fan' | 'admin';
  createdAt: Date;
}

const inMemoryUsers: StoredUser[] = [];
let idCounter = 1;

vi.mock('../src/models/User.js', () => {
  return {
    User: {
      findOne: vi.fn(async (query: { email?: string }) => {
        if (!query.email) return null;
        return inMemoryUsers.find((u) => u.email === query.email) ?? null;
      }),
      create: vi.fn(
        async (data: {
          name: string;
          email: string;
          passwordHash: string;
          role?: 'fan' | 'admin';
        }) => {
          const exists = inMemoryUsers.some((u) => u.email === data.email);
          if (exists) {
            const err = new Error('Duplicate key') as Error & { code: number };
            err.code = 11000;
            throw err;
          }
          const user: StoredUser = {
            _id: String(idCounter++),
            name: data.name,
            email: data.email,
            passwordHash: data.passwordHash,
            role: data.role ?? 'fan',
            createdAt: new Date(),
          };
          inMemoryUsers.push(user);
          return user;
        },
      ),
    },
  };
});

vi.mock('../src/engine/simulator.js', () => ({
  DEMO_MATCH_ID: 'demo',
  simulatorManager: {
    start: vi.fn(async (matchId: string) => ({
      isRunning: () => true,
      getScoreboard: () => ({ matchId, status: 'live' }),
    })),
    stop: vi.fn(() => true),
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
  inMemoryUsers.length = 0;
  idCounter = 1;
});

describe('Authentication & Authorization', () => {
  it('allows successful signup, hashes password, and enforces fan role', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Virat Fan',
      email: 'fan@example.com',
      password: 'Password123!',
      role: 'admin', // Attempted privilege escalation must be ignored
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toMatchObject({
      name: 'Virat Fan',
      email: 'fan@example.com',
      role: 'fan',
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    // Verify password hashing in storage
    expect(inMemoryUsers).toHaveLength(1);
    const stored = inMemoryUsers[0];
    expect(stored.passwordHash).not.toBe('Password123!');
    expect(stored.passwordHash.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare('Password123!', stored.passwordHash)).toBe(true);
  });

  it('rejects duplicate email signup with 409', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/signup').send({
      name: 'Second User',
      email: 'dup@example.com',
      password: 'Password456!',
    });

    expect(res.status).toBe(409);
    expect(res.body.error).toBeDefined();
  });

  it('allows successful login and omits passwordHash', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'SecretPassword1!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'SecretPassword1!',
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toMatchObject({
      name: 'Login User',
      email: 'login@example.com',
      role: 'fan',
    });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects invalid password on login with 401', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Wrong Pass User',
      email: 'wrongpass@example.com',
      password: 'CorrectPassword1!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'wrongpass@example.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
  });

  it('rejects missing and invalid JWT tokens with 401', async () => {
    const missingRes = await request(app).get('/api/predictions/match-1');
    expect(missingRes.status).toBe(401);

    const invalidRes = await request(app)
      .get('/api/predictions/match-1')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalidRes.status).toBe(401);
  });

  it('enforces fan vs admin role authorization', async () => {
    const fanToken = signToken({ sub: 'user-fan-1', role: 'fan' });
    const adminToken = signToken({ sub: 'user-admin-1', role: 'admin' });

    // Fan token can access authenticated fan route (reaches 501 stub, not 401/403)
    const fanPredRes = await request(app)
      .get('/api/predictions/match-1')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(fanPredRes.status).toBe(501);

    // Fan token is forbidden from admin routes
    const fanAdminRes = await request(app)
      .post('/api/admin/simulation/start')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(fanAdminRes.status).toBe(403);

    // Admin token passes role authorization
    const adminRes = await request(app)
      .post('/api/admin/simulation/start')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.running).toBe(true);
  });
});
