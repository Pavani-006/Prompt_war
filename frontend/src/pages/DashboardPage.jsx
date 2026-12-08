import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  PackageSearch,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { api } from '../lib/api';
import ServiceStatusBanner from '../components/ServiceStatusBanner';
import StatusBadge from '../components/StatusBadge';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getDashboardStats()
      .then(setStats)
      .catch((err) => setError(err.message || 'Failed to load dashboard metrics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 flex items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
        <span>Loading Findora AI Command Center...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="glass-card rounded-2xl p-6 border border-rose-500/30 text-rose-200 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  const kpis = [
    {
      label: 'Total Lost Items',
      value: stats?.total_lost ?? 0,
      accent: 'text-rose-300 border-rose-500/25',
      icon: PackageSearch,
    },
    {
      label: 'Total Found Items',
      value: stats?.total_found ?? 0,
      accent: 'text-emerald-300 border-emerald-500/25',
      icon: CheckCircle2,
    },
    {
      label: 'Potential Matches',
      value: stats?.potential_matches ?? 0,
      accent: 'text-violet-300 border-violet-500/25',
      icon: Sparkles,
    },
    {
      label: 'Recovered Items',
      value: stats?.recovered_items ?? 0,
      accent: 'text-cyan-300 border-cyan-500/25',
      icon: ShieldAlert,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Operations Dashboard</h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time overview of lost/found intake, AI match candidates, and recovery progress.
            {stats?.sample_count > 0 && (
              <span className="ml-2 text-indigo-300">
                (Includes {stats.sample_count} clearly labeled sample demo items)
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/report-lost"
            className="px-4 py-2 rounded-xl text-xs font-semibold border border-rose-500/35 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
          >
            + Report Lost
          </Link>
          <Link
            to="/report-found"
            className="btn-primary px-4 py-2 rounded-xl text-xs"
          >
            + Report Found
          </Link>
        </div>
      </div>

      <ServiceStatusBanner />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className={`glass-card rounded-2xl p-5 border ${kpi.accent}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {kpi.label}
                </span>
                <Icon className="w-5 h-5 opacity-85" />
              </div>
              <div className="text-3xl font-extrabold text-white mt-3 font-mono">{kpi.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Recent AI Matches</h2>
            <Link to="/matches" className="text-xs text-violet-300 hover:underline inline-flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {!stats?.recent_matches?.length ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No matches generated yet. Submit a lost or found report to trigger AI matching.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.recent_matches.map((m) => (
                <Link
                  key={m.id}
                  to={`/verify/${m.id}`}
                  className="block p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-violet-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">
                      {m.lost_item?.item_name} ↔ {m.found_item?.item_name}
                    </span>
                    <span className="text-xs font-mono font-bold text-violet-300 shrink-0">
                      {Math.round((m.confidence_score || 0) * 100)}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <StatusBadge status={m.status} />
                    {m.is_sample && <StatusBadge status="sample" />}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Recent Reports</h2>
            <Link to="/browse" className="text-xs text-violet-300 hover:underline inline-flex items-center gap-1">
              Browse all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {!stats?.recent_items?.length ? (
            <p className="text-sm text-slate-400 py-6 text-center">No reports submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.recent_items.map((item) => (
                <Link
                  key={item.id}
                  to={`/items/${item.id}`}
                  className="block p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-violet-500/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-white truncate">{item.item_name}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={item.report_type} />
                      <StatusBadge status={item.status} />
                      {item.is_sample && <StatusBadge status="sample" />}
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 truncate">
                    {item.location} • {new Date(item.event_datetime).toLocaleDateString()}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
