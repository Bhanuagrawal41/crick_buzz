import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AskMatchPanel } from '../src/components/AskMatchPanel';
import { BallTimeline } from '../src/components/BallTimeline';
import { ChatPanel } from '../src/components/ChatPanel';
import { EmptyState } from '../src/components/EmptyState';
import { ErrorState } from '../src/components/ErrorState';
import { LeaderboardTable } from '../src/components/LeaderboardTable';
import { LiveIndicator } from '../src/components/LiveIndicator';
import { LoadingState } from '../src/components/LoadingState';
import { PredictionPanel } from '../src/components/PredictionPanel';
import { RecentBalls } from '../src/components/RecentBalls';
import { Scoreboard } from '../src/components/Scoreboard';
import { AuthProvider } from '../src/context/AuthContext';
import { LoginPage } from '../src/pages/LoginPage';
import { SignupPage } from '../src/pages/SignupPage';
import { mergeChatMessages } from '../src/services/chatService';
import {
  applyBallCommentary,
  getLastSeq,
  mergeBalls,
  shouldAcceptScoreboard,
} from '../src/services/matchState';
import { buildWebSocketUrl, getReconnectDelayMs } from '../src/services/wsClient';
import type { BallEvent, ScoreboardState } from '../src/types/cricket';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const sampleBall = (seq: number, overrides: Partial<BallEvent> = {}): BallEvent => ({
  matchId: 'demo',
  seq,
  innings: 1,
  over: Math.floor((seq - 1) / 6) + 1,
  ball: ((seq - 1) % 6) + 1,
  batter: 'R. Sharma',
  bowler: 'M. Starc',
  runs: 1,
  extras: 0,
  totalRuns: 1,
  isWicket: false,
  isLegal: true,
  commentary: `Delivery ${seq}`,
  ...overrides,
});

const sampleScoreboard = (lastSeq = 1): ScoreboardState => ({
  matchId: 'demo',
  status: 'live',
  currentInnings: 1,
  currentOver: 1,
  totalRuns: 45,
  wickets: 2,
  legalBalls: 24,
  overs: '4.0',
  runRate: 11.25,
  battingTeam: 'Mumbai Strikers',
  bowlingTeam: 'Delhi Royals',
  target: null,
  innings1: {
    innings: 1,
    battingTeam: 'Mumbai Strikers',
    bowlingTeam: 'Delhi Royals',
    runs: 45,
    wickets: 2,
    legalBalls: 24,
    overs: '4.0',
    runRate: 11.25,
  },
  innings2: null,
  lastBall: sampleBall(lastSeq),
});

describe('Match State & WebSocket Helpers', () => {
  it('merges balls in ascending seq order and ignores duplicates', () => {
    const initial = [sampleBall(1), sampleBall(2)];
    const merged = mergeBalls(initial, [sampleBall(2), sampleBall(4), sampleBall(3)]);
    expect(merged.map((b) => b.seq)).toEqual([1, 2, 3, 4]);
    expect(getLastSeq(merged)).toBe(4);
  });

  it('prevents stale REST scoreboard from overwriting newer live WebSocket state', () => {
    const newerLive = sampleScoreboard(10);
    const staleRest = sampleScoreboard(6);
    expect(shouldAcceptScoreboard(newerLive, staleRest)).toBe(false);
    expect(shouldAcceptScoreboard(staleRest, newerLive)).toBe(true);
  });

  it('builds WebSocket URL with matchId and since and computes exponential backoff', () => {
    expect(buildWebSocketUrl('demo', 10, 'http://localhost:5000')).toBe(
      'ws://localhost:5000/ws?matchId=demo&since=10',
    );
    expect(buildWebSocketUrl('demo', 5, 'https://api.krikbuzz.live')).toBe(
      'wss://api.krikbuzz.live/ws?matchId=demo&since=5',
    );
    expect(getReconnectDelayMs(0)).toBe(1000);
    expect(getReconnectDelayMs(1)).toBe(2000);
    expect(getReconnectDelayMs(10)).toBe(30000);
  });
});

describe('Match Centre UI Components', () => {
  it('renders Scoreboard, RecentBalls, BallTimeline pagination, and LiveIndicator', () => {
    const balls = Array.from({ length: 35 }, (_, i) =>
      sampleBall(i + 1, {
        runs: i === 34 ? 4 : 1,
        totalRuns: i === 34 ? 4 : 1,
      }),
    );

    render(
      <>
        <LiveIndicator status="live" />
        <Scoreboard scoreboard={sampleScoreboard(35)} />
        <RecentBalls balls={balls} />
        <BallTimeline balls={balls} />
      </>,
    );

    expect(screen.getByText('LIVE')).toBeInTheDocument();
    expect(screen.getByText('45/2')).toBeInTheDocument();
    expect(screen.getByText('(4.0 ov)')).toBeInTheDocument();
    expect(screen.getByText('11.25')).toBeInTheDocument();
    expect(screen.getByText('Latest')).toBeInTheDocument();
    expect(screen.getByText(/Show earlier deliveries \(5 remaining\)/)).toBeInTheDocument();
  });

  it('renders loading, error, and empty states cleanly', () => {
    const retry = vi.fn();
    render(
      <>
        <LoadingState message="Loading match demo..." />
        <ErrorState message="Network failure" onRetry={retry} />
        <EmptyState title="No matches" message="Check back soon." />
      </>,
    );

    expect(screen.getByText('Loading match demo...')).toBeInTheDocument();
    expect(screen.getByText('Network failure')).toBeInTheDocument();
    expect(screen.getByText('No matches')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('Auth Forms Validation', () => {
  it('validates login and signup inputs before calling backend', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);
    });
  });
});

describe('Phase 5: PredictionPanel & LeaderboardTable', () => {
  it('renders PredictionPanel buckets when authenticated and LeaderboardTable with user highlight', () => {
    localStorage.setItem('krikbuzz_token', 'fake-jwt');
    localStorage.setItem(
      'krikbuzz_user',
      JSON.stringify({
        id: 'user-2',
        name: 'Bob',
        email: 'bob@example.com',
        role: 'fan',
        createdAt: new Date().toISOString(),
      }),
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <PredictionPanel
            matchId="demo"
            scoreboard={sampleScoreboard(24)}
            balls={[sampleBall(1)]}
            predictions={[]}
            onPredictionSubmitted={vi.fn()}
          />
          <LeaderboardTable
            entries={[
              {
                rank: 1,
                userId: 'user-2',
                name: 'Bob',
                totalPoints: 10,
                correctPredictions: 1,
                totalPredictions: 1,
              },
            ]}
            loading={false}
            error={null}
          />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByRole('radio', { name: /0–5 runs/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /6–10 runs/i })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /11\+ runs/i })).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
  });
});

describe('Phase 6: ChatPanel & Duplicate Prevention', () => {
  it('deduplicates chat messages by id and renders ChatPanel safely', () => {
    const msg1 = {
      id: 'c1',
      user: { name: 'Aarav' },
      text: '<script>alert(1)</script> Go Mumbai!',
      createdAt: '2026-12-26T10:00:00.000Z',
    };
    const merged = mergeChatMessages([msg1], [msg1]);
    expect(merged).toHaveLength(1);

    render(
      <AuthProvider>
        <MemoryRouter>
          <ChatPanel
            matchId="demo"
            messages={merged}
            loading={false}
            error={null}
            hasMore={false}
            loadingMore={false}
            wsStatus="live"
            onLoadMore={vi.fn()}
            onRetry={vi.fn()}
            onMessageSent={vi.fn()}
          />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText('Aarav')).toBeInTheDocument();
    expect(screen.getByText('<script>alert(1)</script> Go Mumbai!')).toBeInTheDocument();
    expect(screen.getByText(/Sign in to join the live fan chat/i)).toBeInTheDocument();
  });
});

describe('Phase 7: AI Commentary & AskMatchPanel', () => {
  it('updates commentary for matching seq without duplicating balls and renders AskMatchPanel', () => {
    const balls = [sampleBall(1), sampleBall(2)];
    const updated = applyBallCommentary(balls, 2, 'Driven crisply through extra cover!');

    expect(updated).toHaveLength(2);
    expect(updated[0].commentary).toBe('Delivery 1');
    expect(updated[1].commentary).toBe('Driven crisply through extra cover!');

    render(
      <AuthProvider>
        <MemoryRouter>
          <AskMatchPanel matchId="demo" />
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(screen.getByText('Ask the Match')).toBeInTheDocument();
    expect(screen.getByText(/Sign in to ask questions/i)).toBeInTheDocument();
  });
});
