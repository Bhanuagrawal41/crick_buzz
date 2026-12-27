import { useCallback, useEffect, useState } from 'react';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { extractApiError } from '../lib/api';
import { fetchMatches } from '../services/matchService';
import { fetchMatchLeaderboard } from '../services/predictionService';
import type { LeaderboardEntry, MatchSummary } from '../types/cricket';

export function LeaderboardPage() {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<string>('demo');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async (matchId: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMatchLeaderboard(matchId);
      setEntries(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load leaderboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMatches()
      .then((list) => {
        setMatches(list);
        if (list.length > 0 && !list.some((m) => m.matchId === 'demo')) {
          setSelectedMatchId(list[0].matchId);
        }
      })
      .catch(() => {
        // Fallback to demo matchId
      });
  }, []);

  useEffect(() => {
    void loadLeaderboard(selectedMatchId);
  }, [selectedMatchId, loadLeaderboard]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Match Leaderboard
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Ranked by prediction points, exact matches, and fewest submissions.
          </p>
        </div>

        {matches.length > 0 && (
          <div>
            <label htmlFor="leaderboard-match" className="sr-only">
              Select match
            </label>
            <select
              id="leaderboard-match"
              value={selectedMatchId}
              onChange={(e) => setSelectedMatchId(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {matches.map((m) => (
                <option key={m.matchId} value={m.matchId}>
                  {m.teams.join(' vs ')} ({m.matchId})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <LeaderboardTable
        entries={entries}
        loading={loading}
        error={error}
        onRetry={() => void loadLeaderboard(selectedMatchId)}
      />
    </section>
  );
}
