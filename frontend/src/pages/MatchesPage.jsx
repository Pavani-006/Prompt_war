import { useEffect, useState, useCallback } from 'react';
import { Sparkles, Loader2, SlidersHorizontal, Inbox } from 'lucide-react';
import { api } from '../lib/api';
import MatchCard from '../components/MatchCard';

export default function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [weights, setWeights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [minScore, setMinScore] = useState(0.3);
  const [includeSample, setIncludeSample] = useState(true);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listMatches({
        min_score: minScore,
        include_sample: includeSample,
      });
      setMatches(res.matches || []);
      setWeights(res.weights || null);
    } catch (err) {
      setError(err.message || 'Failed to fetch AI matches');
    } finally {
      setLoading(false);
    }
  }, [minScore, includeSample]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-violet-400" />
            AI Candidate Matches
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Transparent weighted matching across visual details, descriptions, categories, locations, and timestamps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-700/70 bg-slate-900/60 text-xs text-slate-300">
            <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
            <span>Min Score: {Math.round(minScore * 100)}%</span>
            <input
              type="range"
              min="0.2"
              max="0.9"
              step="0.05"
              value={minScore}
              onChange={(e) => setMinScore(parseFloat(e.target.value))}
              className="accent-violet-500 w-24"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-300 px-3 py-2 rounded-xl border border-slate-700/70 bg-slate-900/60 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSample}
              onChange={(e) => setIncludeSample(e.target.checked)}
              className="accent-violet-500"
            />
            Show Sample Matches
          </label>
        </div>
      </div>

      {weights && (
        <div className="glass-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <span className="font-semibold text-violet-200">Active Modular Weights:</span>
          <div className="flex flex-wrap gap-3 font-mono">
            <span>Visual: {Math.round(weights.visual * 100)}%</span>
            <span>Text: {Math.round(weights.text * 100)}%</span>
            <span>Category: {Math.round(weights.category * 100)}%</span>
            <span>Location: {Math.round(weights.location * 100)}%</span>
            <span>Date: {Math.round(weights.date * 100)}%</span>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-violet-400" />
          <span>Evaluating match candidates...</span>
        </div>
      ) : matches.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center space-y-2">
          <Inbox className="w-10 h-10 text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-white">No candidate matches above {Math.round(minScore * 100)}%</h3>
          <p className="text-sm text-slate-400">
            Lower the confidence threshold or submit new lost/found reports.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((match) => (
            <MatchCard key={match.id} match={match} />
          ))}
        </div>
      )}
    </div>
  );
}
