import { Radio, RefreshCw, WifiOff } from 'lucide-react';
import type { WsConnectionStatus } from '../types/cricket';

interface LiveIndicatorProps {
  status: WsConnectionStatus;
  compact?: boolean;
}

const STATUS_CONFIG: Record<
  WsConnectionStatus,
  { label: string; classes: string; dotClasses: string }
> = {
  live: {
    label: 'LIVE',
    classes: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    dotClasses: 'bg-emerald-400 animate-pulse motion-reduce:animate-none',
  },
  connecting: {
    label: 'CONNECTING',
    classes: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
    dotClasses: 'bg-sky-400',
  },
  reconnecting: {
    label: 'RECONNECTING',
    classes: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
    dotClasses: 'bg-amber-400 animate-pulse motion-reduce:animate-none',
  },
  disconnected: {
    label: 'DISCONNECTED',
    classes: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    dotClasses: 'bg-rose-400',
  },
};

export function LiveIndicator({ status, compact = false }: LiveIndicatorProps) {
  const cfg = STATUS_CONFIG[status];

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide ${cfg.classes}`}
    >
      {status === 'live' && (
        <>
          <span className={`h-2 w-2 rounded-full ${cfg.dotClasses}`} aria-hidden="true" />
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        </>
      )}
      {(status === 'connecting' || status === 'reconnecting') && (
        <RefreshCw
          className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      )}
      {status === 'disconnected' && <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />}
      {!compact && <span>{cfg.label}</span>}
      {compact && <span className="sr-only">{cfg.label}</span>}
    </span>
  );
}
