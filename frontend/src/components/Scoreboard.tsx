import type { ScoreboardState } from '../types/cricket';

interface ScoreboardProps {
  scoreboard: ScoreboardState;
}

export function Scoreboard({ scoreboard }: ScoreboardProps) {
  return (
    <section
      aria-label="Live scoreboard"
      className="rounded-xl border border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 p-5 sm:p-6"
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Batting &bull; {scoreboard.battingTeam}
          </p>
          <div className="mt-1 flex items-baseline gap-3">
            <span className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl tabular-nums">
              {scoreboard.totalRuns}/{scoreboard.wickets}
            </span>
            <span className="text-lg font-semibold text-slate-300 tabular-nums">
              ({scoreboard.overs} ov)
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-400">
            Bowling: <span className="font-medium text-slate-200">{scoreboard.bowlingTeam}</span>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-slate-800 pt-4 sm:border-t-0 sm:pt-0 sm:text-right">
          <div className="rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 sm:border-0 sm:bg-transparent sm:p-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Run Rate
            </p>
            <p className="mt-0.5 text-lg font-bold text-white tabular-nums">
              {scoreboard.runRate.toFixed(2)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 sm:border-0 sm:bg-transparent sm:p-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Innings
            </p>
            <p className="mt-0.5 text-lg font-bold text-white tabular-nums">
              {scoreboard.currentInnings}
            </p>
          </div>

          <div className="rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 sm:border-0 sm:bg-transparent sm:p-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              {scoreboard.target !== null ? 'Target' : 'Over'}
            </p>
            <p className="mt-0.5 text-lg font-bold text-emerald-400 tabular-nums">
              {scoreboard.target !== null ? scoreboard.target : scoreboard.currentOver}
            </p>
          </div>
        </div>
      </div>

      {scoreboard.innings2 && (
        <div className="mt-4 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
          1st Innings: <span className="font-medium text-slate-200">{scoreboard.innings1.battingTeam}</span>{' '}
          {scoreboard.innings1.runs}/{scoreboard.innings1.wickets} ({scoreboard.innings1.overs} ov, RR{' '}
          {scoreboard.innings1.runRate.toFixed(2)})
        </div>
      )}
    </section>
  );
}
