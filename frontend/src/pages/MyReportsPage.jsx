import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Loader2, PlusCircle, LogIn } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';

export default function MyReportsPage() {
  const { user, setAuthModalOpen } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError('');
    api
      .listItems({ mine: true, include_sample: true })
      .then((res) => setItems(res.items || []))
      .catch((err) => setError(err.message || 'Failed to load your reports'))
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="glass-card rounded-2xl p-10 text-center space-y-4">
          <FileText className="w-10 h-10 text-violet-400 mx-auto" />
          <h1 className="text-2xl font-bold text-white">Sign in to track your reports</h1>
          <p className="text-sm text-slate-400">
            View live workflow stages, candidate matches, and ownership verification requests for items you reported.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">My Reports &amp; Workflow Status</h1>
          <p className="text-sm text-slate-400 mt-1">
            Track every stage of your submitted lost and found reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/report-lost"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-rose-500/35 bg-rose-500/10 text-rose-200"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report Lost
          </Link>
          <Link
            to="/report-found"
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            Report Found
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
          <span>Loading your reports...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-500 mx-auto" />
          <h2 className="text-lg font-semibold text-white">You haven&apos;t submitted any reports yet</h2>
          <p className="text-sm text-slate-400">
            Report a lost or found item to activate AI analysis and candidate matching.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div key={item.id} className="glass-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={item.report_type} />
                    <StatusBadge status={item.status} />
                    {item.is_sample && <StatusBadge status="sample" />}
                  </div>
                  <Link
                    to={`/items/${item.id}`}
                    className="text-lg font-bold text-white hover:text-violet-300 block mt-1.5"
                  >
                    {item.item_name}
                  </Link>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {item.location} • {new Date(item.event_datetime).toLocaleString()}
                  </p>
                </div>

                <Link
                  to={`/items/${item.id}`}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-violet-500/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20"
                >
                  Open Details &amp; Matches
                </Link>
              </div>

              <WorkflowStepper stages={item.workflow_stages || []} compact />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
