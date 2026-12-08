const STATUS_STYLES = {
  lost: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  found: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  open: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  matched: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  verifying: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  flagged_admin: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  verified_pending_recovery: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  recovered: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  potential: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  verification_in_progress: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  flagged_for_admin_review: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  verification_failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  sample: 'bg-indigo-500/15 text-indigo-300 border-indigo-400/30',
};

const STATUS_LABELS = {
  lost: 'Lost',
  found: 'Found',
  open: 'Open',
  matched: 'Matched',
  verifying: 'Verifying',
  flagged_admin: 'Admin Review',
  verified_pending_recovery: 'Verified • Ready for Handoff',
  recovered: 'Recovered',
  rejected: 'Rejected',
  potential: 'Potential Match',
  verification_in_progress: 'Verification Active',
  flagged_for_admin_review: 'Flagged for Admin',
  verification_failed: 'Verification Failed',
  sample: 'Sample Demo Data',
};

export default function StatusBadge({ status, label, className = '' }) {
  const key = (status || 'open').toLowerCase();
  const style = STATUS_STYLES[key] || 'bg-slate-700/40 text-slate-300 border-slate-600/40';
  const text = label || STATUS_LABELS[key] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85" />
      {text}
    </span>
  );
}
