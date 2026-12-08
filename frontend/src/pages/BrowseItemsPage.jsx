import { useEffect, useState, useCallback } from 'react';
import { Search, Filter, Loader2, Inbox } from 'lucide-react';
import { api } from '../lib/api';
import { ITEM_CATEGORIES } from '../lib/validation';
import ItemCard from '../components/ItemCard';

export default function BrowseItemsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [reportType, setReportType] = useState('all');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [includeSample, setIncludeSample] = useState(true);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listItems({
        search: search.trim(),
        report_type: reportType,
        category,
        status,
        include_sample: includeSample,
      });
      setItems(res.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load items');
    } finally {
      setLoading(false);
    }
  }, [search, reportType, category, status, includeSample]);

  useEffect(() => {
    const t = setTimeout(loadItems, 200);
    return () => clearTimeout(t);
  }, [loadItems]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Browse Lost &amp; Found Items</h1>
          <p className="text-sm text-slate-400 mt-1">
            Filter active reports by category, location, status, or keywords. Sample demo records are clearly badged.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-300 px-3 py-2 rounded-xl border border-slate-700/70 bg-slate-900/60 cursor-pointer">
          <input
            type="checkbox"
            checked={includeSample}
            onChange={(e) => setIncludeSample(e.target.checked)}
            className="accent-violet-500"
          />
          Show clearly badged Sample Demo Data
        </label>
      </div>

      <div className="glass-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item name, color, location, traits..."
            className="input-field w-full pl-10 pr-3.5 py-2 text-sm"
          />
        </div>

        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          className="input-field px-3 py-2 text-sm"
        >
          <option value="all">All Types (Lost &amp; Found)</option>
          <option value="lost">Lost Only</option>
          <option value="found">Found Only</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="input-field px-3 py-2 text-sm"
        >
          <option value="all">All Categories</option>
          {ITEM_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <div className="relative flex items-center">
          <Filter className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field w-full pl-9 pr-3 py-2 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="matched">Matched</option>
            <option value="verifying">Verifying</option>
            <option value="verified_pending_recovery">Verified</option>
            <option value="recovered">Recovered</option>
          </select>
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
          <span>Searching items...</span>
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center space-y-2">
          <Inbox className="w-10 h-10 text-slate-500 mx-auto" />
          <h3 className="text-base font-semibold text-white">No matching items found</h3>
          <p className="text-sm text-slate-400">
            Try clearing your search filters or toggle Sample Demo Data.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
