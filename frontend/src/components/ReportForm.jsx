import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload,
  Lock,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Loader2,
  X,
} from 'lucide-react';
import {
  ITEM_CATEGORIES,
  CAMPUS_LOCATIONS,
  validateReportForm,
  validateImageFile,
} from '../lib/validation';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function ReportForm({ reportType }) {
  const isLost = reportType === 'lost';
  const navigate = useNavigate();
  const { user, setAuthModalOpen } = useAuth();

  const idempotencyKey = useMemo(() => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `rep-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }, []);

  const [values, setValues] = useState({
    item_name: '',
    category: 'Electronics',
    description: '',
    color: '',
    identifying_characteristics: '',
    private_identifying_details: '',
    location: CAMPUS_LOCATIONS[0],
    event_datetime: new Date(Date.now() - 3600 * 1000).toISOString().slice(0, 16),
    contact_name: user?.name || '',
    contact_email: user?.email || '',
    contact_phone: '',
  });

  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleImagePick = (file) => {
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setErrors((prev) => ({ ...prev, image: err }));
      return;
    }
    setErrors((prev) => {
      const next = { ...prev };
      delete next.image;
      return next;
    });
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    const validationErrors = validateReportForm(values, imageFile, reportType);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('report_type', reportType);
      Object.entries(values).forEach(([k, v]) => {
        if (v !== undefined && v !== null) {
          formData.append(k, String(v));
        }
      });
      formData.append('idempotency_key', idempotencyKey);
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const res = await api.createItem(formData);
      setSubmittedResult(res);
    } catch (err) {
      setSubmitError(err.message || 'Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    const { item, matches_found = 0 } = submittedResult;
    return (
      <div className="glass-card rounded-2xl p-8 max-w-2xl mx-auto text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8 text-emerald-400" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">
            {isLost ? 'Lost Item Report Submitted' : 'Found Item Report Submitted'}
          </h2>
          <p className="text-sm text-slate-300 mt-2">
            Findora AI analyzed <span className="font-semibold text-white">{item.item_name}</span> and ran candidate matching across active reports.
          </p>
        </div>

        <div className="p-4 rounded-xl bg-violet-500/10 border border-violet-500/25 text-sm text-violet-100">
          <strong>{matches_found}</strong> potential {matches_found === 1 ? 'match' : 'matches'} detected automatically!
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(`/items/${item.id}`)}
            className="btn-primary px-5 py-2.5 rounded-xl text-sm cursor-pointer"
          >
            View Workflow &amp; AI Analysis
          </button>
          {matches_found > 0 && (
            <button
              type="button"
              onClick={() => navigate('/matches')}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-violet-500/40 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20 cursor-pointer"
            >
              Inspect AI Matches
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
      {!user && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-200">
            Please sign in before submitting a report so Findora AI can track ownership verification and send you notifications.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="btn-primary px-4 py-2 rounded-xl text-xs cursor-pointer"
          >
            Sign In Now
          </button>
        </div>
      )}

      {submitError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Item Name *
          </label>
          <input
            type="text"
            value={values.item_name}
            onChange={(e) => handleChange('item_name', e.target.value)}
            placeholder={isLost ? 'e.g. Space Gray MacBook Pro 14"' : 'e.g. Black Leather Bi-fold Wallet'}
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.item_name && <p className="text-xs text-rose-400 mt-1">{errors.item_name}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Category *
          </label>
          <select
            value={values.category}
            onChange={(e) => handleChange('category', e.target.value)}
            className="input-field w-full px-3.5 py-2.5 text-sm"
          >
            {ITEM_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          {errors.category && <p className="text-xs text-rose-400 mt-1">{errors.category}</p>}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
          Detailed Description *
        </label>
        <textarea
          rows={3}
          value={values.description}
          onChange={(e) => handleChange('description', e.target.value)}
          placeholder="Describe brand, model, condition, accessories, or where exactly it was left/found..."
          className="input-field w-full px-3.5 py-2.5 text-sm"
        />
        {errors.description && <p className="text-xs text-rose-400 mt-1">{errors.description}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Primary Color(s) *
          </label>
          <input
            type="text"
            value={values.color}
            onChange={(e) => handleChange('color', e.target.value)}
            placeholder="e.g. Matte Black with Silver trim"
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.color && <p className="text-xs text-rose-400 mt-1">{errors.color}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Visible Identifying Characteristics *
          </label>
          <input
            type="text"
            value={values.identifying_characteristics}
            onChange={(e) => handleChange('identifying_characteristics', e.target.value)}
            placeholder="e.g. Scratched corner, NASA sticker, fabric strap"
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.identifying_characteristics && (
            <p className="text-xs text-rose-400 mt-1">{errors.identifying_characteristics}</p>
          )}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-violet-950/25 border border-violet-500/25 space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-200">
          <Lock className="w-3.5 h-3.5 text-violet-400" />
          Private Verification Detail (Hidden from Public)
        </label>
        <input
          type="text"
          value={values.private_identifying_details}
          onChange={(e) => handleChange('private_identifying_details', e.target.value)}
          placeholder={
            isLost
              ? 'e.g. Lock screen wallpaper is a golden retriever; last 4 serial digits 8821'
              : 'e.g. Contains a blue metro card and handwritten note inside pocket (kept private!)'
          }
          className="input-field w-full px-3.5 py-2.5 text-sm"
        />
        <p className="text-[11px] text-slate-400">
          Used exclusively by our Ownership Verification Agent and Admins to challenge claimants. Never shown publicly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
            Location *
          </label>
          <input
            list="findora-locations"
            value={values.location}
            onChange={(e) => handleChange('location', e.target.value)}
            placeholder="Enter building, street, or zone"
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          <datalist id="findora-locations">
            {CAMPUS_LOCATIONS.map((loc) => (
              <option key={loc} value={loc} />
            ))}
          </datalist>
          {errors.location && <p className="text-xs text-rose-400 mt-1">{errors.location}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Date &amp; Approximate Time *
          </label>
          <input
            type="datetime-local"
            value={values.event_datetime}
            onChange={(e) => handleChange('event_datetime', e.target.value)}
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.event_datetime && (
            <p className="text-xs text-rose-400 mt-1">{errors.event_datetime}</p>
          )}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
          Item Image {isLost ? '(Recommended — JPG, PNG, WebP up to 5 MB)' : '* (Required for Found Items)'}
        </label>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleImagePick(e.dataTransfer.files?.[0]);
          }}
          className="border-2 border-dashed border-slate-700 hover:border-violet-500/60 rounded-2xl p-5 text-center bg-slate-950/50 transition-colors"
        >
          {previewUrl ? (
            <div className="relative inline-block">
              <img
                src={previewUrl}
                alt="Preview"
                className="max-h-52 rounded-xl object-contain mx-auto border border-slate-700"
              />
              <button
                type="button"
                onClick={() => {
                  setImageFile(null);
                  setPreviewUrl(null);
                }}
                className="absolute -top-2 -right-2 p-1 rounded-full bg-rose-600 text-white hover:bg-rose-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="cursor-pointer flex flex-col items-center gap-2">
              <div className="w-11 h-11 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
                <Upload className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-slate-200">
                Drag &amp; drop an image or click to upload
              </span>
              <span className="text-xs text-slate-400">
                Gemini Vision extracts item type, colors, shape &amp; visible traits automatically
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleImagePick(e.target.files?.[0])}
              />
            </label>
          )}
        </div>
        {errors.image && <p className="text-xs text-rose-400 mt-1">{errors.image}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-slate-800/80">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Contact Name *
          </label>
          <input
            type="text"
            value={values.contact_name}
            onChange={(e) => handleChange('contact_name', e.target.value)}
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.contact_name && <p className="text-xs text-rose-400 mt-1">{errors.contact_name}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Contact Email *
          </label>
          <input
            type="email"
            value={values.contact_email}
            onChange={(e) => handleChange('contact_email', e.target.value)}
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.contact_email && <p className="text-xs text-rose-400 mt-1">{errors.contact_email}</p>}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            Phone (Optional, Masked)
          </label>
          <input
            type="tel"
            value={values.contact_phone}
            onChange={(e) => handleChange('contact_phone', e.target.value)}
            placeholder="+1 555 234 5678"
            className="input-field w-full px-3.5 py-2.5 text-sm"
          />
          {errors.contact_phone && <p className="text-xs text-rose-400 mt-1">{errors.contact_phone}</p>}
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing &amp; Matching...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              {isLost ? 'Submit Lost Report & Run AI Match' : 'Submit Found Report & Run AI Match'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
