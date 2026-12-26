import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BallTimeline } from '../components/BallTimeline';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { MatchDetails } from '../components/MatchDetails';
import { MatchHeader } from '../components/MatchHeader';
import { RecentBalls } from '../components/RecentBalls';
import { Scoreboard } from '../components/Scoreboard';
import { extractApiError } from '../lib/api';
import { fetchMatchBalls, fetchMatchDetail } from '../services/matchService';
import { getLastSeq, mergeBalls, shouldAcceptScoreboard } from '../services/matchState';
import { MatchWebSocketClient } from '../services/wsClient';
import type {
  BallEvent,
  MatchSummary,
  ScoreboardState,
  WsConnectionStatus,
} from '../types/cricket';

export function MatchCentrePage() {
  const { id } = useParams<{ id: string }>();
  const matchId = id || 'demo';

  const [match, setMatch] = useState<MatchSummary | null>(null);
  const [scoreboard, setScoreboard] = useState<ScoreboardState | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const wsClientRef = useRef<MatchWebSocketClient | null>(null);

  const loadAndConnect = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (wsClientRef.current) {
      wsClientRef.current.disconnect();
      wsClientRef.current = null;
    }

    try {
      const [detail, initialBalls] = await Promise.all([
        fetchMatchDetail(matchId),
        fetchMatchBalls(matchId, 0),
      ]);

      setMatch(detail.match);
      setScoreboard((prev) =>
        shouldAcceptScoreboard(prev, detail.scoreboard) ? detail.scoreboard : prev,
      );
      setBalls((prev) => mergeBalls(prev, initialBalls));
      setLoading(false);

      const initialSince = Math.max(
        getLastSeq(initialBalls),
        detail.scoreboard.lastBall?.seq ?? 0,
      );

      const client = new MatchWebSocketClient(matchId, initialSince, {
        onStatusChange: (status) => setWsStatus(status),
        onReplay: (replayedBalls) => {
          if (replayedBalls.length === 0) return;
          setBalls((prev) => mergeBalls(prev, replayedBalls));
          void fetchMatchDetail(matchId)
            .then((fresh) => {
              setScoreboard((prev) =>
                shouldAcceptScoreboard(prev, fresh.scoreboard) ? fresh.scoreboard : prev,
              );
            })
            .catch(() => {
              // Ignore transient refresh failure; next live ball will sync
            });
        },
        onBall: ({ ball, scoreboard: nextScoreboard }) => {
          setBalls((prev) => mergeBalls(prev, [ball]));
          setScoreboard((prev) =>
            shouldAcceptScoreboard(prev, nextScoreboard) ? nextScoreboard : prev,
          );
        },
      });

      wsClientRef.current = client;
      client.connect();
    } catch (err) {
      setError(extractApiError(err, `Failed to load match "${matchId}"`));
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    setMatch(null);
    setScoreboard(null);
    setBalls([]);
    void loadAndConnect();

    return () => {
      if (wsClientRef.current) {
        wsClientRef.current.disconnect();
        wsClientRef.current = null;
      }
    };
  }, [loadAndConnect]);

  const lastSeq = getLastSeq(balls);

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>All matches</span>
        </Link>
      </div>

      {loading && <LoadingState message={`Loading match ${matchId}...`} />}

      {!loading && error && (
        <ErrorState title="Match unavailable" message={error} onRetry={loadAndConnect} />
      )}

      {!loading && !error && (!match || !scoreboard) && (
        <EmptyState
          title="Match not found"
          message={`No match data was returned for "${matchId}".`}
        />
      )}

      {!loading && !error && match && scoreboard && (
        <>
          <MatchHeader match={match} scoreboard={scoreboard} wsStatus={wsStatus} />

          <Scoreboard scoreboard={scoreboard} />

          <RecentBalls balls={balls} />

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <BallTimeline balls={balls} />
            </div>
            <div>
              <MatchDetails
                match={match}
                scoreboard={scoreboard}
                wsStatus={wsStatus}
                lastSeq={lastSeq}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
