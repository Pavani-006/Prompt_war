import { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Sliders,
  Database,
  CheckCircle2,
  XCircle,
  Loader2,
  LogIn,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';

export default function AdminDashboardPage() {
  const { user, setAuthModalOpen } = useAuth();
  const [overview, setOverview] = useState(null);
  const [weights, setWeights] = useState(null);
  const [adminNotes, setAdminNotes] = useState({});
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const res = await api.getAdminOverview();
      setOverview(res);
      setWeights(res.weights);
    } catch (err) {
      setError(err.message || 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleDecision = async (verificationId, decision) => {
    setError('');
    setActionMsg('');
    try {
      await api.submitAdminDecision(verificationId, {
        decision,
        admin_notes: (adminNotes[verificationId] || '').trim(),
      });
      setActionMsg(`Verification ${verificationId} ${decision === 'approve' ? 'approved' : 'rejected'}.`);
      await loadOverview();
    } catch (err) {
      setError(err.message || 'Failed to submit decision');
    }
  };

  const handleSaveWeights = async (e) => {
    e.preventDefault();
    setError('');
    setActionMsg('');
    try {
      const res = await api.updateWeights(weights);
      setWeights(res.weights);
      setActionMsg('Modular matching weights updated (normalized automatically).');
    } catch (err) {
      setError(err.message || 'Failed to update weights');
    }
  };

  const handleSeedSample = async () => {
    setError('');
    try {
      const res = await api.seedSampleData();
      setActionMsg(res.message || 'Sample demo data refreshed.');
      await loadOverview();
    } catch (err) {
      setError(err.message || 'Failed to seed sample data');
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div className="glass-card rounded-2xl p-10 text-center space-y-4 border border-cyan-500/25">
          <ShieldCheck className="w-10 h-10 text-cyan-400 mx-auto" />
          <h1 className="text-2xl font-bold text-white">Admin Access Required</h1>
          <p className="text-sm text-slate-400">
            Sign in with an <code className="font-mono text-cyan-300">admin</code> account (or use the Demo Admin quick button in Dev Auth mode) to adjudicate flagged ownership cases and tune matching weights.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Sign In as Admin
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-cyan-400" />
            Admin Adjudication &amp; Engine Control
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Review uncertain ownership claims against private verification traits and tune modular AI weights.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSeedSample}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-500/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25 cursor-pointer"
        >
          <Database className="w-4 h-4" />
          Seed Sample Demo Dataset
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          {error}
        </div>
      )}
      {actionMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-sm">
          {actionMsg}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
          <span>Loading admin workbench...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              Flagged &amp; Uncertain Verification Cases ({overview?.flagged_cases?.length || 0})
            </h2>

            {!overview?.flagged_cases?.length ? (
              <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-400">
                No cases currently flagged for admin review.
              </div>
            ) : (
              overview.flagged_cases.map((vc) => (
                <div key={vc.id} className="glass-card rounded-2xl p-5 space-y-4 border border-amber-500/25">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-mono text-slate-400">Case {vc.id}</span>
                      <h3 className="text-base font-bold text-white">
                        {vc.lost_item_name} ↔ {vc.found_item_name}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={vc.status} />
                      <span className="text-xs font-mono text-amber-300">
                        Agent Score: {Math.round((vc.evaluation_score || 0) * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2 text-xs">
                    <div className="text-violet-300 font-semibold">
                      Confidential Expected Traits (Visible to Admin Only):
                    </div>
                    <p className="text-slate-200">{vc.private_reference_summary || 'None recorded'}</p>
                    <div className="text-cyan-300 font-semibold pt-2">Claimant Submitted Answers:</div>
                    <ul className="space-y-1 text-slate-200 list-disc pl-4">
                      {(vc.submitted_answers || []).map((a, idx) => (
                        <li key={idx}>
                          <span className="text-slate-400">{a.question_prompt}:</span> {a.answer}
                        </li>
                      ))}
                    </ul>
                    {vc.evaluation_summary && (
                      <p className="text-amber-200 pt-1">Agent Note: {vc.evaluation_summary}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      value={adminNotes[vc.id] || ''}
                      onChange={(e) => setAdminNotes((prev) => ({ ...prev, [vc.id]: e.target.value }))}
                      placeholder="Optional admin note explaining your decision..."
                      className="input-field w-full px-3.5 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecision(vc.id, 'approve')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve Ownership
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(vc.id, 'reject')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/20 border border-rose-500/40 text-rose-200 hover:bg-rose-500/30 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject Claim
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-4">
            <div className="glass-card rounded-2xl p-5 space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-violet-400" />
                Modular Matching Weights
              </h2>
              {weights && (
                <form onSubmit={handleSaveWeights} className="space-y-3">
                  {['visual', 'text', 'category', 'location', 'date'].map((key) => (
                    <div key={key}>
                      <div className="flex justify-between text-xs text-slate-300 mb-1">
                        <span className="capitalize">{key}</span>
                        <span className="font-mono">{Number(weights[key]).toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={weights[key]}
                        onChange={(e) =>
                          setWeights((prev) => ({ ...prev, [key]: parseFloat(e.target.value) }))
                        }
                        className="w-full accent-violet-500"
                      />
                    </div>
                  ))}
                  <button type="submit" className="btn-primary w-full py-2.5 rounded-xl text-xs cursor-pointer">
                    Save &amp; Normalize Weights
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
