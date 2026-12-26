import type { MatchSummary, ScoreboardState, WsConnectionStatus } from '../types/cricket';
import { LiveIndicator } from './LiveIndicator';

interface MatchDetailsProps {
  match: MatchSummary;
  scoreboard: ScoreboardState;
  wsStatus: WsConnectionStatus;
  lastSeq: number;
}

export function MatchDetails({ match, scoreboard, wsStatus, lastSeq }: MatchDetailsProps) {
  return (
    <aside
      aria-label="Match information"
      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 space-y-4"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
        Match Information
      </h2>

      <dl className="space-y-3 text-sm">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
          <dt className="text-slate-400">Match ID</dt>
          <dd className="font-mono text-slate-200">{match.matchId}</dd>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
          <dt className="text-slate-400">Status</dt>
          <dd className="font-medium uppercase text-slate-200">{scoreboard.status}</dd>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
          <dt className="text-slate-400">Current Innings</dt>
          <dd className="font-medium text-slate-200">{scoreboard.currentInnings}</dd>
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
          <dt className="text-slate-400">Feed Connection</dt>
          <dd>
            <LiveIndicator status={wsStatus} />
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="text-slate-400">Last Sequence</dt>
          <dd className="font-mono text-slate-300 tabular-nums">#{lastSeq}</dd>
        </div>
      </dl>
    </aside>
  );
}
