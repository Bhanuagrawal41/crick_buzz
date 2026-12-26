import { LogIn, LogOut, User, type LucideIcon } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface MobileNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

interface MobileNavigationProps {
  navItems: MobileNavItem[];
  onClose: () => void;
}

export function MobileNavigation({ navItems, onClose }: MobileNavigationProps) {
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <div className="border-t border-slate-800 bg-slate-950 px-4 py-4 md:hidden">
      <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-slate-800 text-emerald-400'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-slate-800 pt-4">
        {isAuthenticated && user ? (
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-200">
              <User className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>{user.name}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                logout();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-900 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              to="/login"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-900"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>Login</span>
            </Link>
            <Link
              to="/signup"
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
