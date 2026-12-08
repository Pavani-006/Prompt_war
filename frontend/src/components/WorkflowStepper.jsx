import { CheckCircle2, Clock, AlertTriangle, CircleDashed, Sparkles } from 'lucide-react';

const DEFAULT_STAGES = [
  { key: 'report_submitted', label: 'Report Submitted' },
  { key: 'ai_analysis', label: 'AI Analysis' },
  { key: 'candidate_matching', label: 'Candidate Matching' },
  { key: 'ownership_verification', label: 'Ownership Verification' },
  { key: 'user_notification', label: 'User Notification' },
  { key: 'admin_review', label: 'Admin Review' },
  { key: 'recovery_confirmation', label: 'Recovery Confirmation' },
];

export default function WorkflowStepper({ stages = [], compact = false }) {
  const stageMap = new Map(stages.map((s) => [s.stage || s.key, s]));

  const resolved = DEFAULT_STAGES.map((def) => {
    const found = stageMap.get(def.key);
    return {
      ...def,
      status: found?.status || 'pending',
      note: found?.note || '',
      updated_at: found?.updated_at || null,
    };
  });

  const renderIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'in_progress':
        return <Sparkles className="w-4 h-4 text-violet-400 animate-pulse shrink-0" />;
      case 'attention_needed':
        return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'skipped':
        return <CircleDashed className="w-4 h-4 text-slate-500 shrink-0" />;
      default:
        return <Clock className="w-4 h-4 text-slate-600 shrink-0" />;
    }
  };

  const badgeTone = (status) => {
    switch (status) {
      case 'completed':
        return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200';
      case 'in_progress':
        return 'border-violet-500/40 bg-violet-500/15 text-violet-200';
      case 'attention_needed':
        return 'border-amber-500/40 bg-amber-500/15 text-amber-200';
      case 'skipped':
        return 'border-slate-700/50 bg-slate-800/30 text-slate-400';
      default:
        return 'border-slate-800 bg-slate-900/40 text-slate-500';
    }
  };

  if (compact) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {resolved.map((step, idx) => (
          <div
            key={step.key}
            title={`${step.label}: ${step.status}${step.note ? ` — ${step.note}` : ''}`}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border ${badgeTone(step.status)}`}
          >
            <span className="font-mono opacity-70">{idx + 1}.</span>
            {renderIcon(step.status)}
            <span>{step.label}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {resolved.map((step, idx) => (
        <div
          key={step.key}
          className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${badgeTone(step.status)}`}
        >
          <div className="mt-0.5">{renderIcon(step.status)}</div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">
                {idx + 1}. {step.label}
              </span>
              <span className="text-[11px] uppercase tracking-wider font-mono opacity-80">
                {step.status.replace('_', ' ')}
              </span>
            </div>
            {step.note && <p className="text-xs opacity-80 mt-0.5 leading-relaxed">{step.note}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
