import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  message: string;
}

export function EmptyState({ title, message }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/40 px-6 py-12 text-center">
      <Inbox className="h-7 w-7 text-slate-500" aria-hidden="true" />
      <h2 className="text-base font-semibold text-slate-200">{title}</h2>
      <p className="max-w-md text-sm text-slate-400">{message}</p>
    </div>
  );
}
