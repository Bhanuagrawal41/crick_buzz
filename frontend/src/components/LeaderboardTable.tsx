import { Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { LeaderboardEntry } from '../types/cricket';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

export function LeaderboardTable({
  entries,
  loading,
  error,
  onRetry,
}: LeaderboardTableProps) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Match leaderboard"
      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center gap-2">
        <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
          Fan Leaderboard
        </h2>
      </div>

      {loading && <LoadingState message="Loading leaderboard..." />}

      {!loading && error && (
        <ErrorState title="Could not load leaderboard" message={error} onRetry={onRetry} />
      )}

      {!loading && !error && entries.length === 0 && (
        <EmptyState
          title="No predictions yet"
          message="Submit an over prediction to appear on the match leaderboard."
        />
      )}

      {!loading && !error && entries.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Rank</th>
                <th className="py-2 pr-3">Fan</th>
                <th className="py-2 pr-3 text-right">Correct</th>
                <th className="py-2 pr-3 text-right">Total</th>
                <th className="py-2 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {entries.map((entry) => {
                const isCurrentUser = Boolean(user && user.id === entry.userId);
                return (
                  <tr
                    key={entry.userId}
                    className={
                      isCurrentUser
                        ? 'bg-emerald-500/10 text-white'
                        : 'text-slate-300 hover:bg-slate-900/70'
                    }
                  >
                    <td className="py-2.5 pr-3 font-mono font-bold tabular-nums text-slate-200">
                      #{entry.rank}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      <span>{entry.name}</span>
                      {isCurrentUser && (
                        <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                          You
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {entry.correctPredictions}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {entry.totalPredictions}
                    </td>
                    <td className="py-2.5 text-right font-bold text-emerald-400 tabular-nums">
                      {entry.totalPoints}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
