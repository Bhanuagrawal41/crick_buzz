import { Activity, Radio } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Radio className="h-5 w-5" />
            </span>
            <span>
              Krikbuzz <span className="text-emerald-400">Live</span>
            </span>
          </Link>

          <nav className="flex items-center gap-4 text-sm text-slate-300">
            <Link
              to="/"
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 transition hover:bg-slate-900 hover:text-white"
            >
              <Activity className="h-4 w-4 text-emerald-400" />
              <span>Dashboard</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-800/80 py-4 text-center text-xs text-slate-500">
        Krikbuzz Live &mdash; Real-Time Cricket Platform
      </footer>
    </div>
  );
}
