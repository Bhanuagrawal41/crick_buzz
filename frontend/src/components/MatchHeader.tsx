import type { MatchSummary, ScoreboardState, WsConnectionStatus } from '../types/cricket';
import { LiveIndicator } from './LiveIndicator';
import { getTeamAbbreviation } from './MatchCard';

interface MatchHeaderProps {
  match: MatchSummary;
  scoreboard: ScoreboardState;
  wsStatus: WsConnectionStatus;
}

export function MatchHeader({ match, scoreboard, wsStatus }: MatchHeaderProps) {
  const teamA = match.teams[0] ?? scoreboard.battingTeam;
  const teamB = match.teams[1] ?? scoreboard.bowlingTeam;

  return (
    <section
      aria-label="Match header"
      className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-slate-300">
            ID: {match.matchId}
          </span>
          <span>&bull;</span>
          <span className="font-medium uppercase tracking-wide text-slate-300">
            Innings {scoreboard.currentInnings}
          </span>
          <span>&bull;</span>
          <span className="uppercase tracking-wide text-slate-300">{scoreboard.status}</span>
        </div>

        <LiveIndicator status={wsStatus} />
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-sm font-bold text-emerald-300">
              {getTeamAbbreviation(teamA)}
            </span>
            <div>
              <p className="text-base font-bold text-white sm:text-lg">{teamA}</p>
              <p className="text-xs text-slate-400">{getTeamAbbreviation(teamA)}</p>
            </div>
          </div>

          <span className="px-1 text-xs font-semibold uppercase text-slate-500">vs</span>

          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-sm font-bold text-slate-200">
              {getTeamAbbreviation(teamB)}
            </span>
            <div>
              <p className="text-base font-bold text-white sm:text-lg">{teamB}</p>
              <p className="text-xs text-slate-400">{getTeamAbbreviation(teamB)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
