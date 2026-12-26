import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-rose-500/30 bg-rose-950/20 px-6 py-10 text-center"
    >
      <AlertTriangle className="h-6 w-6 text-rose-400" aria-hidden="true" />
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-white">{title}</h2>
        <p className="max-w-md text-sm text-rose-200/90">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}
