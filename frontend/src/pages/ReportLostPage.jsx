import ReportForm from '../components/ReportForm';

export default function ReportLostPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
          Lost Item Intake
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-2">Report a Lost Item</h1>
        <p className="text-sm text-slate-400 mt-1">
          Provide accurate details and an optional private verification clue. Findora AI will immediately compare your report against found items.
        </p>
      </div>
      <ReportForm reportType="lost" />
    </div>
  );
}
