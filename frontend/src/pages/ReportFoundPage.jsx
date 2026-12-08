import ReportForm from '../components/ReportForm';

export default function ReportFoundPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          Found Item Intake
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-2">Report a Found Item</h1>
        <p className="text-sm text-slate-400 mt-1">
          Upload a clear photo and keep one hidden detail private so our Verification Agent can confirm the rightful owner safely.
        </p>
      </div>
      <ReportForm reportType="found" />
    </div>
  );
}
