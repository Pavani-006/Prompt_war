import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin,
  Calendar,
  Tag,
  Sparkles,
  RefreshCw,
  ShieldCheck,
  Lock,
  Mail,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { api, resolveImageUrl } from '../lib/api';
import StatusBadge from '../components/StatusBadge';
import WorkflowStepper from '../components/WorkflowStepper';
import MatchCard from '../components/MatchCard';

export default function ItemDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rematching, setRematching] = useState(false);
  const [error, setError] = useState('');

  const loadItem = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getItem(id);
      setData(res);
    } catch (err) {
      setError(err.message || 'Item not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItem();
  }, [id]);

  const handleRematch = async () => {
    setRematching(true);
    try {
      await api.rematchItem(id);
      await loadItem();
    } catch (err) {
      setError(err.message || 'Failed to re-run matching');
    } finally {
      setRematching(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 flex items-center justify-center gap-2 text-slate-300">
        <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
        <span>Loading item dossier...</span>
      </div>
    );
  }

  if (error || !data?.item) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="glass-card rounded-2xl p-6 text-rose-200 border border-rose-500/30">
          {error || 'Item not found.'}
        </div>
      </div>
    );
  }

  const { item, matches = [] } = data;
  const imgUrl = resolveImageUrl(item.image_url);
  const ai = item.ai_analysis || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/browse" className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-white">
          <ArrowLeft className="w-4 h-4" />
          Back to Browse
        </Link>
        <button
          type="button"
          onClick={handleRematch}
          disabled={rematching}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-violet-500/40 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${rematching ? 'animate-spin' : ''}`} />
          {rematching ? 'Running AI Matcher...' : 'Re-run AI Matching'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card rounded-2xl overflow-hidden">
            {imgUrl && (
              <div className="h-72 sm:h-96 bg-slate-950 flex items-center justify-center overflow-hidden border-b border-slate-800">
                <img src={imgUrl} alt={item.item_name} className="max-h-full w-auto object-contain" />
              </div>
            )}

            <div className="p-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={item.report_type} />
                <StatusBadge status={item.status} />
                {item.is_sample && <StatusBadge status="sample" />}
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">{item.item_name}</h1>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">{item.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <div className="text-xs text-slate-400">Category</div>
                  <div className="text-slate-100 font-medium flex items-center gap-1.5 mt-0.5">
                    <Tag className="w-4 h-4 text-violet-400" />
                    {item.category}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <div className="text-xs text-slate-400">Color &amp; Traits</div>
                  <div className="text-slate-100 font-medium mt-0.5">
                    {item.color} • {item.identifying_characteristics}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <div className="text-xs text-slate-400">Location</div>
                  <div className="text-slate-100 font-medium flex items-center gap-1.5 mt-0.5">
                    <MapPin className="w-4 h-4 text-cyan-400" />
                    {item.location}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
                  <div className="text-xs text-slate-400">Date &amp; Approximate Time</div>
                  <div className="text-slate-100 font-medium flex items-center gap-1.5 mt-0.5">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    {new Date(item.event_datetime).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-violet-950/20 border border-violet-500/25 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-violet-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    Multimodal AI Visual &amp; Attribute Analysis
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {ai.analysis_mode === 'gemini' ? 'Gemini Vision' : 'Structured Text Fallback'}
                  </span>
                </div>
                <p className="text-sm text-slate-200">{ai.summary || 'Analysis completed.'}</p>
                <div className="flex flex-wrap gap-1.5">
                  {ai.item_type && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-xs text-slate-200 border border-slate-700">
                      Type: {ai.item_type}
                    </span>
                  )}
                  {(ai.primary_colors || []).map((c) => (
                    <span key={c} className="px-2.5 py-1 rounded-lg bg-slate-900 text-xs text-violet-200 border border-violet-500/30">
                      Color: {c}
                    </span>
                  ))}
                  {(ai.visible_characteristics || []).map((t) => (
                    <span key={t} className="px-2.5 py-1 rounded-lg bg-slate-900 text-xs text-cyan-200 border border-cyan-500/30">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Mail className="w-4 h-4 text-slate-400" />
                  <span>
                    Contact: <strong className="text-white">{item.masked_contact}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Lock className="w-3.5 h-3.5 text-violet-400" />
                  {item.owner_private_details
                    ? `Your Private Detail: "${item.owner_private_details}"`
                    : 'Private verification traits are protected on the server.'}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-violet-400" />
              Candidate Matches ({matches.length})
            </h2>
            {matches.length === 0 ? (
              <div className="glass-card rounded-2xl p-6 text-sm text-slate-400">
                No candidate matches found yet for this item.
              </div>
            ) : (
              matches.map((m) => <MatchCard key={m.id} match={m} />)
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="glass-card rounded-2xl p-5 space-y-4 sticky top-20">
            <div>
              <h2 className="text-base font-bold text-white">Agentic Workflow Tracker</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Live persisted stages for this item report.
              </p>
            </div>
            <WorkflowStepper stages={item.workflow_stages || []} />
          </div>
        </div>
      </div>
    </div>
  );
}
