import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, ShieldCheck, Cpu, MapPin, Calendar } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { resolveImageUrl } from '../lib/api';

export default function MatchCard({ match }) {
  const confidencePct = Math.round((match.confidence_score || 0) * 100);
  const lostImg = resolveImageUrl(match.lost_item?.image_url);
  const foundImg = resolveImageUrl(match.found_item?.image_url);
  const breakdown = match.score_breakdown || {};

  const scoreTone =
    confidencePct >= 75
      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15'
      : confidencePct >= 55
      ? 'text-violet-300 border-violet-500/40 bg-violet-500/15'
      : 'text-amber-300 border-amber-500/40 bg-amber-500/15';

  return (
    <div className="glass-card glass-card-hover rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold border ${scoreTone}`}>
            <Sparkles className="w-4 h-4" />
            {confidencePct}% Match Confidence
          </span>
          <StatusBadge status={match.status} />
          {match.is_sample && <StatusBadge status="sample" />}
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-slate-900/80 border border-slate-700/70 text-slate-300">
          <Cpu className="w-3.5 h-3.5 text-violet-400" />
          {match.scoring_mode === 'gemini_multimodal' ? 'Gemini Multimodal' : 'Deterministic Fallback'}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { label: 'Lost Report', item: match.lost_item, img: lostImg, accent: 'border-rose-500/25' },
          { label: 'Found Report', item: match.found_item, img: foundImg, accent: 'border-emerald-500/25' },
        ].map(({ label, item, img, accent }) => (
          <div key={label} className={`p-3.5 rounded-xl bg-slate-950/60 border ${accent} flex gap-3`}>
            <div className="w-20 h-20 rounded-xl bg-slate-900 overflow-hidden shrink-0 flex items-center justify-center text-xs text-slate-600">
              {img ? (
                <img src={img} alt={item?.item_name} className="w-full h-full object-cover" />
              ) : (
                'No Photo'
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">{label}</div>
              <Link
                to={`/items/${item?.id}`}
                className="text-sm font-bold text-white hover:text-violet-300 truncate block mt-0.5"
              >
                {item?.item_name || 'Unknown Item'}
              </Link>
              <div className="text-xs text-slate-400 mt-1 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                {item?.location}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                <Calendar className="w-3 h-3 shrink-0" />
                {item?.event_datetime ? new Date(item.event_datetime).toLocaleDateString() : ''}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="p-3.5 rounded-xl bg-violet-950/20 border border-violet-500/20 space-y-2.5">
        <div className="text-xs font-semibold text-violet-200 uppercase tracking-wider">
          Match Explanation
        </div>
        <p className="text-sm text-slate-200 leading-relaxed">{match.explanation}</p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
          {[
            ['Visual', breakdown.visual],
            ['Text', breakdown.text],
            ['Category', breakdown.category],
            ['Location', breakdown.location],
            ['Date/Time', breakdown.date],
          ].map(([k, val]) => (
            <div key={k} className="px-2.5 py-1.5 rounded-lg bg-slate-900/70 border border-slate-800">
              <div className="text-[11px] text-slate-400">{k}</div>
              <div className="text-xs font-mono font-semibold text-white">
                {Math.round((val || 0) * 100)}%
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="text-xs text-slate-400">
          Ownership is never auto-granted from match score — verification required.
        </span>
        <div className="flex items-center gap-2">
          <Link
            to={`/items/${match.lost_item_id}`}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-700 hover:border-slate-500 text-slate-200 transition-colors"
          >
            Inspect Items
          </Link>
          <Link
            to={`/verify/${match.id}`}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs"
          >
            <ShieldCheck className="w-4 h-4" />
            Verify Ownership
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
