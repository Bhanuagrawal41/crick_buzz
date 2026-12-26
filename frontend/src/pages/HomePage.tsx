import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Loader2, Server } from 'lucide-react';
import { api } from '../lib/api';

type HealthState = 'loading' | 'ok' | 'error';

export function HomePage() {
  const [health, setHealth] = useState<HealthState>('loading');

  useEffect(() => {
    let active = true;

    api
      .get<{ status: string }>('/api/health')
      .then((res) => {
        if (active) {
          setHealth(res.data?.status === 'ok' ? 'ok' : 'error');
        }
      })
      .catch(() => {
        if (active) {
          setHealth('error');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Krikbuzz Live
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400 sm:text-base">
          Application shell initialized. Match feeds, live WebSocket updates, and AI commentary
          modules will connect here.
        </p>

        <div className="mt-6 inline-flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 text-sm">
          <Server className="h-4 w-4 text-slate-400" />
          <span className="text-slate-300">Backend API:</span>
          {health === 'loading' && (
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking...
            </span>
          )}
          {health === 'ok' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
              Connected (ok)
            </span>
          )}
          {health === 'error' && (
            <span className="inline-flex items-center gap-1.5 font-medium text-amber-400">
              <AlertCircle className="h-4 w-4" />
              Offline
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
