import { Link } from 'react-router-dom';
import { MapPin, Calendar, Tag, Sparkles, Image as ImageIcon } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { resolveImageUrl } from '../lib/api';

export default function ItemCard({ item }) {
  const imageUrl = resolveImageUrl(item.image_url);

  return (
    <Link
      to={`/items/${item.id}`}
      className="glass-card glass-card-hover rounded-2xl overflow-hidden flex flex-col group"
    >
      <div className="relative h-44 bg-slate-950/70 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={item.item_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-600 gap-2">
            <ImageIcon className="w-8 h-8" />
            <span className="text-xs">No image uploaded</span>
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <StatusBadge status={item.report_type} />
          <StatusBadge status={item.status} />
        </div>

        {item.is_sample && (
          <div className="absolute top-3 right-3">
            <StatusBadge status="sample" />
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold text-white group-hover:text-violet-300 transition-colors line-clamp-1">
              {item.item_name}
            </h3>
            <span className="text-xs text-slate-400 shrink-0 font-mono">{item.color}</span>
          </div>
          <p className="text-xs text-slate-300/90 mt-1.5 line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-800/70 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate">{item.category}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="truncate">{item.location}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              {new Date(item.event_datetime).toLocaleDateString()}
            </span>
            {item.ai_analysis?.summary && (
              <span className="inline-flex items-center gap-1 text-[11px] text-violet-300">
                <Sparkles className="w-3 h-3" />
                AI Analyzed
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
