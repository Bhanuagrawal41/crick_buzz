import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
}

export function LoadingState({ message = 'Loading...' }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-6 py-12 text-center"
    >
      <Loader2
        className="h-6 w-6 animate-spin text-emerald-400 motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-sm text-slate-300">{message}</p>
    </div>
  );
}
