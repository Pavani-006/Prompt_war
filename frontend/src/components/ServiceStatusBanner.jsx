import { Cpu, Database, HardDrive, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ServiceStatusBanner() {
  const { health } = useAuth();
  if (!health?.services) return null;

  const { auth, database, storage, ai } = health.services;

  const items = [
    {
      label: 'AI Engine',
      value: ai === 'gemini' ? `Gemini (${health.gemini_model || 'Multimodal'})` : 'Deterministic Fallback',
      connected: ai === 'gemini',
      icon: Cpu,
    },
    {
      label: 'Database',
      value: database === 'firestore' ? 'Cloud Firestore' : 'Local SQLite Fallback',
      connected: database === 'firestore',
      icon: Database,
    },
    {
      label: 'Storage',
      value: storage === 'firebase_storage' ? 'Firebase Storage' : 'Local Disk Fallback',
      connected: storage === 'firebase_storage',
      icon: HardDrive,
    },
    {
      label: 'Auth',
      value: auth === 'firebase' ? 'Firebase Auth' : 'Local Dev Auth',
      connected: auth === 'firebase',
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="glass-card rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-2 text-slate-300 font-medium">
        <span className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
        <span>System Connectivity</span>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                item.connected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/25 bg-amber-500/10 text-amber-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="text-slate-400">{item.label}:</span>
              <span className="font-medium">{item.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
