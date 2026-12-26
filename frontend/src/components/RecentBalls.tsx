import type { BallEvent } from '../types/cricket';

interface RecentBallsProps {
  balls: BallEvent[];
}

function getBallBadge(ball: BallEvent): { label: string; aria: string; classes: string } {
  if (ball.isWicket) {
    return {
      label: 'W',
      aria: 'Wicket',
      classes: 'border-rose-500/60 bg-rose-600 text-white',
    };
  }
  if (!ball.isLegal) {
    const isNoBall = ball.commentary.toLowerCase().includes('no ball');
    const code = isNoBall ? 'Nb' : 'Wd';
    return {
      label: ball.totalRuns > 1 ? `${code}+${ball.totalRuns - 1}` : code,
      aria: isNoBall ? `No ball, ${ball.totalRuns} runs` : `Wide, ${ball.totalRuns} runs`,
      classes: 'border-amber-500/50 bg-amber-500/20 text-amber-200',
    };
  }
  if (ball.runs === 6) {
    return {
      label: '6',
      aria: '6 runs, six',
      classes: 'border-emerald-400/60 bg-emerald-600 text-white',
    };
  }
  if (ball.runs === 4) {
    return {
      label: '4',
      aria: '4 runs, boundary',
      classes: 'border-sky-400/60 bg-sky-600 text-white',
    };
  }
  if (ball.totalRuns === 0) {
    return {
      label: '•',
      aria: 'Dot ball, 0 runs',
      classes: 'border-slate-700 bg-slate-900 text-slate-400',
    };
  }
  return {
    label: String(ball.totalRuns),
    aria: `${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'}`,
    classes: 'border-slate-700 bg-slate-800 text-slate-100',
  };
}

export function RecentBalls({ balls }: RecentBallsProps) {
  const recent = balls.slice(-18);

  return (
    <section
      aria-label="Recent deliveries"
      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Recent Deliveries
        </h2>
        {recent.length > 0 && (
          <span className="text-xs text-slate-400">
            Last {recent.length} {recent.length === 1 ? 'ball' : 'balls'}
          </span>
        )}
      </div>

      {recent.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">Waiting for the first delivery...</p>
      ) : (
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
          {recent.map((ball, index) => {
            const prev = index > 0 ? recent[index - 1] : null;
            const overChanged = prev && (prev.over !== ball.over || prev.innings !== ball.innings);
            const isLatest = index === recent.length - 1;
            const badge = getBallBadge(ball);

            return (
              <div key={ball.seq} className="flex items-center gap-2 shrink-0">
                {overChanged && (
                  <span
                    className="mx-0.5 h-6 w-px bg-slate-700"
                    aria-label={`Over ${ball.over}`}
                  />
                )}
                <span
                  aria-label={`Over ${ball.over}.${ball.ball}: ${badge.aria}${isLatest ? ' (Latest)' : ''}`}
                  title={`Ov ${ball.over}.${ball.ball} — ${ball.commentary}`}
                  className={`flex h-9 min-w-9 items-center justify-center rounded-full border px-2 text-xs font-bold tabular-nums ${badge.classes} ${
                    isLatest ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-slate-950' : ''
                  }`}
                >
                  {badge.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
