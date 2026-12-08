import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Send,
  PackageCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';

export default function VerificationPage() {
  const { matchId } = useParams();
  const { user, setAuthModalOpen } = useAuth();

  const [session, setSession] = useState(null);
  const [match, setMatch] = useState(null);
  const [answers, setAnswers] = useState({});
  const [claimantNote, setClaimantNote] = useState('');
  const [recoveryNote, setRecoveryNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [error, setError] = useState('');

  const loadVerification = async () => {
    setLoading(true);
    setError('');
    try {
      const [matchRes, verRes] = await Promise.all([
        api.getMatch(matchId),
        api.getVerification(matchId),
      ]);
      setMatch(matchRes.match);
      setSession(verRes.verification);
    } catch (err) {
      setError(err.message || 'Unable to load verification session');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVerification();
  }, [matchId]);

  useEffect(() => {
    if (match?.status === 'verified_pending_recovery' || match?.status === 'recovered') {
      setError('');
    }
  }, [match?.status]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const formatted = (session?.questions || []).map((q) => ({
        question_id: q.id,
        answer: (answers[q.id] || '').trim(),
      }));
      if (formatted.some((a) => !a.answer)) {
        setError('Please answer all verification questions before submitting.');
        setSubmitting(false);
        return;
      }
      const res = await api.submitVerification(matchId, {
        answers: formatted,
        claimant_note: claimantNote.trim(),
      });
      setSession(res.verification);
      setMatch(res.match);
      setActionMsg('Verification answers submitted and evaluated by the Ownership Verification Agent.');
    } catch (err) {
      setError(err.message || 'Verification submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRecovery = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.requestRecovery(matchId, {
        handoff_note:
          recoveryNote.trim() || 'Ready to meet at Campus Security Desk / Lost & Found Office.',
      });
      setMatch(res.match);
      setActionMsg('Recovery request sent! The finder/owner has been notified.');
    } catch (err) {
      setError(err.message || 'Could not request recovery');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRecovery = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await api.confirmRecovery(matchId, {
        confirmation_note:
          recoveryNote.trim() || `Item returned and confirmed by ${user.name}.`,
      });
      setMatch(res.match);
      setRecoveryNote('');
      setActionMsg('Recovery confirmed! Both items are now marked Recovered.');
    } catch (err) {
      setError(err.message || 'Could not confirm recovery');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 flex items-center justify-center gap-2 text-slate-300">
        <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
        <span>Preparing Ownership Verification Agent...</span>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <ShieldCheck className="w-7 h-7 text-violet-400" />
            Ownership Verification Agent
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            AI match confidence alone never grants ownership. Answer the generated challenge questions below.
          </p>
        </div>
        {match && <StatusBadge status={match.status} />}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {actionMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {match && (
            <div className="glass-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-rose-500/20">
                <div className="text-[11px] uppercase font-semibold text-rose-300">Lost Item</div>
                <Link to={`/items/${match.lost_item?.id}`} className="text-base font-bold text-white hover:underline">
                  {match.lost_item?.item_name}
                </Link>
                <p className="text-xs text-slate-400 mt-1">{match.lost_item?.location}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/60 border border-emerald-500/20">
                <div className="text-[11px] uppercase font-semibold text-emerald-300">Found Item</div>
                <Link to={`/items/${match.found_item?.id}`} className="text-base font-bold text-white hover:underline">
                  {match.found_item?.item_name}
                </Link>
                <p className="text-xs text-slate-400 mt-1">{match.found_item?.location}</p>
              </div>
            </div>
          )}

          <div className="glass-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
                <Lock className="w-4 h-4 text-violet-400" />
                Confidential Ownership Challenge
              </div>
              <span className="text-xs text-slate-400">Hidden answers never exposed</span>
            </div>

            {session?.status === 'pending_answers' ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                {(session?.questions || []).map((q, idx) => (
                  <div key={q.id} className="space-y-1.5">
                    <label className="block text-sm font-medium text-white">
                      {idx + 1}. {q.prompt}
                    </label>
                    <input
                      type="text"
                      required
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Enter your specific answer..."
                      className="input-field w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                ))}

                <div>
                  <label className="block text-sm font-medium text-white mb-1.5">
                    Additional Proof / Note (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={claimantNote}
                    onChange={(e) => setClaimantNote(e.target.value)}
                    placeholder="Any extra context that helps verify you own this item..."
                    className="input-field w-full px-3.5 py-2.5 text-sm"
                  />
                </div>

                {!user && (
                  <p className="text-xs text-amber-300">
                    Sign in is required to submit verification answers.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Evaluating Answers...' : 'Submit Verification Answers'}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">Verification Status</span>
                    <StatusBadge status={session?.status} />
                  </div>
                  {session?.evaluation_summary && (
                    <p className="text-sm text-slate-300">{session.evaluation_summary}</p>
                  )}
                  {session?.admin_notes && (
                    <p className="text-xs text-cyan-200">
                      Admin Note{session.reviewed_by_name ? ` (${session.reviewed_by_name})` : ''}:{' '}
                      {session.admin_notes}
                    </p>
                  )}
                  {typeof session?.evaluation_score === 'number' && (
                    <div className="text-xs font-mono text-violet-300">
                      Agent Verification Alignment: {Math.round(session.evaluation_score * 100)}%
                    </div>
                  )}
                </div>

                {match?.status === 'verified_pending_recovery' && (
                  <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30 space-y-3">
                    <h3 className="text-sm font-bold text-cyan-200 flex items-center gap-2">
                      <PackageCheck className="w-4 h-4" />
                      Ownership Verified — Coordinate Recovery
                    </h3>
                    <input
                      type="text"
                      value={recoveryNote}
                      onChange={(e) => setRecoveryNote(e.target.value)}
                      placeholder="Optional handoff or recovery confirmation note..."
                      className="input-field w-full px-3.5 py-2 text-xs"
                    />
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={handleRequestRecovery}
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl text-xs font-semibold border border-cyan-400/40 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30 cursor-pointer disabled:opacity-50"
                      >
                        Request Handoff / Recovery
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmRecovery}
                        disabled={submitting}
                        className="btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer"
                      >
                        Confirm Item Recovered
                      </button>
                    </div>
                  </div>
                )}

                {match?.status === 'recovered' && (
                  <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-100 space-y-1.5">
                    <div className="text-sm font-semibold">
                      Case Closed: Item recovery has been confirmed!
                    </div>
                    {match.recovery_confirmed_by_name && (
                      <div className="text-xs text-emerald-200/90">
                        Confirmed by <strong>{match.recovery_confirmed_by_name}</strong>
                        {match.recovery_confirmed_at
                          ? ` on ${new Date(match.recovery_confirmed_at).toLocaleString()}`
                          : ''}
                      </div>
                    )}
                    {match.recovery_confirmation_note && (
                      <div className="text-xs text-emerald-200/80">
                        Note: {match.recovery_confirmation_note}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 space-y-4 h-fit">
          <h2 className="text-base font-bold text-white">Workflow Progress</h2>
          <WorkflowStepper stages={match?.lost_item?.workflow_stages || []} />
        </div>
      </div>
    </div>
  );
}
