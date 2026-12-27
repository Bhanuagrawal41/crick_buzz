import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AskMatchPanel } from '../components/AskMatchPanel';
import { BallTimeline } from '../components/BallTimeline';
import { ChatPanel } from '../components/ChatPanel';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { LoadingState } from '../components/LoadingState';
import { MatchDetails } from '../components/MatchDetails';
import { MatchHeader } from '../components/MatchHeader';
import { PredictionPanel } from '../components/PredictionPanel';
import { RecentBalls } from '../components/RecentBalls';
import { Scoreboard } from '../components/Scoreboard';
import { extractApiError } from '../lib/api';
import { fetchChatHistory, mergeChatMessages } from '../services/chatService';
import { fetchMatchBalls, fetchMatchDetail } from '../services/matchService';
import {
  applyBallCommentary,
  getLastSeq,
  mergeBalls,
  shouldAcceptScoreboard,
} from '../services/matchState';
import { fetchMatchLeaderboard, fetchMatchPredictions } from '../services/predictionService';
import { MatchWebSocketClient } from '../services/wsClient';
import type {
  BallEvent,
  ChatMessage,
  LeaderboardEntry,
  MatchSummary,
  PredictionRecord,
  ScoreboardState,
  WsConnectionStatus,
} from '../types/cricket';

export function MatchCentrePage() {
  const { id } = useParams<{ id: string }>();
  const matchId = id || 'demo';

  const [match, setMatch] = useState<MatchSummary | null>(null);
  const [scoreboard, setScoreboard] = useState<ScoreboardState | null>(null);
  const [balls, setBalls] = useState<BallEvent[]>([]);
  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatHasMore, setChatHasMore] = useState(false);
  const [chatCursor, setChatCursor] = useState<string | null>(null);
  const [chatLoadingMore, setChatLoadingMore] = useState(false);
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const wsClientRef = useRef<MatchWebSocketClient | null>(null);

  const refreshPredictionsAndLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    setLeaderboardError(null);
    try {
      const [predsRes, lbRes] = await Promise.all([
        fetchMatchPredictions(matchId),
        fetchMatchLeaderboard(matchId),
      ]);
      setPredictions(predsRes.predictions);
      setLeaderboard(lbRes);
    } catch (err) {
      setLeaderboardError(extractApiError(err, 'Failed to load leaderboard'));
    } finally {
      setLeaderboardLoading(false);
    }
  }, [matchId]);

  const loadInitialChat = useCallback(async () => {
    setChatLoading(true);
    setChatError(null);
    try {
      const res = await fetchChatHistory(matchId);
      setChatMessages((prev) => mergeChatMessages(prev, res.messages));
      setChatHasMore(res.hasMore);
      setChatCursor(res.nextCursor);
    } catch (err) {
      setChatError(extractApiError(err, 'Failed to load chat'));
    } finally {
      setChatLoading(false);
    }
  }, [matchId]);

  const loadOlderChat = useCallback(async () => {
    if (!chatCursor || chatLoadingMore) return;
    setChatLoadingMore(true);
    try {
      const res = await fetchChatHistory(matchId, chatCursor);
      setChatMessages((prev) => mergeChatMessages(res.messages, prev));
      setChatHasMore(res.hasMore);
      setChatCursor(res.nextCursor);
    } catch {
      // Ignore transient pagination error
    } finally {
      setChatLoadingMore(false);
    }
  }, [matchId, chatCursor, chatLoadingMore]);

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
      void refreshPredictionsAndLeaderboard();
      void loadInitialChat();

      const initialSince = Math.max(
        getLastSeq(initialBalls),
        detail.scoreboard.lastBall?.seq ?? 0,
      );

      const client = new MatchWebSocketClient(matchId, initialSince, {
        onStatusChange: (status) => setWsStatus(status),
        onReplay: (replayedBalls) => {
          if (replayedBalls.length === 0) return;
          setBalls((prev) => mergeBalls(prev, replayedBalls));
          void refreshPredictionsAndLeaderboard();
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
          if (ball.isLegal && ball.ball === 6) {
            void refreshPredictionsAndLeaderboard();
          }
        },
        onChat: (chatMsg) => {
          setChatMessages((prev) => mergeChatMessages(prev, [chatMsg]));
        },
        onCommentary: (seq, commentary) => {
          setBalls((prev) => applyBallCommentary(prev, seq, commentary));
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
            <div className="space-y-5 lg:col-span-2">
              <PredictionPanel
                matchId={matchId}
                scoreboard={scoreboard}
                balls={balls}
                predictions={predictions}
                onPredictionSubmitted={(created) => {
                  setPredictions((prev) => [...prev, created]);
                  void refreshPredictionsAndLeaderboard();
                }}
              />
              <AskMatchPanel matchId={matchId} />
              <BallTimeline balls={balls} />
            </div>
            <div className="space-y-5">
              <ChatPanel
                matchId={matchId}
                messages={chatMessages}
                loading={chatLoading}
                error={chatError}
                hasMore={chatHasMore}
                loadingMore={chatLoadingMore}
                wsStatus={wsStatus}
                onLoadMore={() => void loadOlderChat()}
                onRetry={() => void loadInitialChat()}
                onMessageSent={(msg) =>
                  setChatMessages((prev) => mergeChatMessages(prev, [msg]))
                }
              />
              <MatchDetails
                match={match}
                scoreboard={scoreboard}
                wsStatus={wsStatus}
                lastSeq={lastSeq}
              />
              <LeaderboardTable
                entries={leaderboard}
                loading={leaderboardLoading}
                error={leaderboardError}
                onRetry={() => void refreshPredictionsAndLeaderboard()}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
