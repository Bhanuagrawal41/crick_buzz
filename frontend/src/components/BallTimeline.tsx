import { useMemo, useState } from 'react';
import type { BallEvent } from '../types/cricket';

const PAGE_SIZE = 30;

interface BallTimelineProps {
  balls: BallEvent[];
}

export function BallTimeline({ balls }: BallTimelineProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reverse chronological so the newest delivery is always immediately visible
  const reversed = useMemo(() => [...balls].reverse(), [balls]);
  const visibleBalls = reversed.slice(0, visibleCount);
  const hasMore = reversed.length > visibleCount;

  return (
    <section
      aria-label="Ball-by-ball commentary"
      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Ball-by-Ball Feed
        </h2>
        <span className="text-xs text-slate-400 tabular-nums">{balls.length} deliveries</span>
      </div>

      {visibleBalls.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">No deliveries recorded yet.</p>
      ) : (
        <ol className="mt-4 divide-y divide-slate-800/80">
          {visibleBalls.map((ball, idx) => {
            const isNewest = idx === 0;
            return (
              <li
                key={ball.seq}
                className={`py-3.5 first:pt-0 last:pb-0 ${
                  isNewest
                    ? 'rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-3 mb-2'
                    : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-slate-200 tabular-nums">
                      {ball.over}.{ball.ball}
                    </span>
                    <span className="text-xs text-slate-400">
                      {ball.bowler} to {ball.batter}
                    </span>
                    {isNewest && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        Latest
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {ball.isWicket && (
                      <span className="rounded bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">
                        WICKET
                      </span>
                    )}
                    {!ball.isLegal && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-300">
                        EXTRA +{ball.extras}
                      </span>
                    )}
                    <span className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-xs font-bold text-white tabular-nums">
                      {ball.totalRuns} {ball.totalRuns === 1 ? 'run' : 'runs'}
                    </span>
                  </div>
                </div>

                {ball.commentary && (
                  <p className="mt-1.5 text-sm text-slate-300">{ball.commentary}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {hasMore && (
        <div className="mt-4 border-t border-slate-800 pt-4 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            Show earlier deliveries ({reversed.length - visibleCount} remaining)
          </button>
        </div>
      )}
    </section>
  );
}
