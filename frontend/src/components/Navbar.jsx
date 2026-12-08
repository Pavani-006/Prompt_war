import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  SearchCode,
  Menu,
  X,
  LayoutDashboard,
  Search,
  Sparkles,
  FileText,
  ShieldCheck,
  PlusCircle,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/browse', label: 'Browse Items', icon: Search },
  { to: '/matches', label: 'AI Matches', icon: Sparkles },
  { to: '/my-reports', label: 'My Reports', icon: FileText },
];

export default function Navbar() {
  const { user, setAuthModalOpen, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-violet-500/15 bg-[#060914]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-lg shadow-violet-600/30 group-hover:scale-105 transition-transform">
            <SearchCode className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight text-white">Findora AI</span>
            <span className="hidden sm:block text-[10px] uppercase tracking-widest text-violet-300/80 font-semibold -mt-0.5">
              Lost &amp; Found Detective
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-violet-600/20 text-violet-200 border border-violet-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/50'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/30'
                    : 'text-cyan-300/80 hover:text-cyan-200 hover:bg-slate-800/50'
                }`
              }
            >
              <ShieldCheck className="w-4 h-4" />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            to="/report-lost"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report Lost
          </Link>
          <Link
            to="/report-found"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 transition-colors"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report Found
          </Link>

          <NotificationBell />

          {user ? (
            <div className="flex items-center gap-2 pl-1">
              <div className="hidden md:block text-right">
                <div className="text-xs font-semibold text-white leading-tight">{user.name}</div>
                <div className="text-[10px] uppercase tracking-wider text-violet-300">{user.role}</div>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Sign out"
                className="p-2 rounded-xl border border-slate-700/60 bg-slate-900/70 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl border border-slate-700/60 text-slate-300 hover:text-white cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-800 bg-[#070b19] px-4 py-3 space-y-1.5">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                    isActive ? 'bg-violet-600/20 text-violet-200' : 'text-slate-300 hover:bg-slate-800/60'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            );
          })}
          {user?.role === 'admin' && (
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-cyan-300 hover:bg-slate-800/60"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Dashboard
            </NavLink>
          )}
          <div className="grid grid-cols-2 gap-2 pt-2">
            <Link
              to="/report-lost"
              onClick={() => setMobileOpen(false)}
              className="text-center py-2 rounded-xl text-xs font-semibold border border-rose-500/35 bg-rose-500/10 text-rose-200"
            >
              + Report Lost
            </Link>
            <Link
              to="/report-found"
              onClick={() => setMobileOpen(false)}
              className="text-center py-2 rounded-xl text-xs font-semibold border border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
            >
              + Report Found
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
