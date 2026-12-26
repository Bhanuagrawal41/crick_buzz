import { ArrowRight, Radio } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { MatchSummary } from '../types/cricket';

export function getTeamAbbreviation(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 3).toUpperCase();
}

interface MatchCardProps {
  match: MatchSummary;
}

export function MatchCard({ match }: MatchCardProps) {
  const teamA = match.teams[0] ?? 'Team A';
  const teamB = match.teams[1] ?? 'Team B';
  const isLive = match.status === 'live';

  return (
    <Link
      to={`/matches/${encodeURIComponent(match.matchId)}`}
      className="group block rounded-xl border border-slate-800 bg-slate-900/60 p-5 transition hover:border-emerald-500/40 hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          Match #{match.matchId}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
            isLive
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
              : match.status === 'completed'
                ? 'border-slate-700 bg-slate-800 text-slate-300'
                : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
          }`}
        >
          {isLive && <Radio className="h-3 w-3" aria-hidden="true" />}
          <span>{match.status}</span>
        </span>
      </div>

      <div className="mt-4 space-y-2.5">
        {[teamA, teamB].map((team) => (
          <div key={team} className="flex items-center gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-xs font-bold text-emerald-400">
              {getTeamAbbreviation(team)}
            </span>
            <span className="truncate text-base font-semibold text-white">{team}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
        <span>Innings {match.currentInnings}</span>
        <span className="inline-flex items-center gap-1 font-medium text-emerald-400 group-hover:translate-x-0.5 transition-transform motion-reduce:transform-none">
          <span>Open Match Centre</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
