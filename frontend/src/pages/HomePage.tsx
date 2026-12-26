import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { LoadingState } from '../components/LoadingState';
import { MatchCard } from '../components/MatchCard';
import { extractApiError } from '../lib/api';
import { fetchMatches } from '../services/matchService';
import type { MatchSummary } from '../types/cricket';

export function HomePage() {
  const [matches, setMatches] = useState<MatchSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMatches();
      setMatches(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load matches'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMatches();
  }, [loadMatches]);

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Live &amp; Recent Matches
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Select a match to open the real-time ball-by-ball Match Centre.
          </p>
        </div>
      </div>

      {loading && <LoadingState message="Loading matches..." />}

      {!loading && error && (
        <ErrorState title="Could not load matches" message={error} onRetry={loadMatches} />
      )}

      {!loading && !error && matches.length === 0 && (
        <EmptyState
          title="No matches available"
          message="There are currently no active or scheduled matches on the server."
        />
      )}

      {!loading && !error && matches.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((match) => (
            <MatchCard key={match.matchId} match={match} />
          ))}
        </div>
      )}
    </section>
  );
}
