import { Link } from 'react-router-dom';
import {
  Sparkles,
  ShieldCheck,
  SearchCode,
  BellRing,
  ArrowRight,
  Eye,
  Workflow,
  CheckCircle2,
} from 'lucide-react';
import ServiceStatusBanner from '../components/ServiceStatusBanner';

const WORKFLOW_HIGHLIGHTS = [
  {
    step: '01',
    title: 'Multimodal AI Intake',
    desc: 'Gemini Vision inspects uploaded photos to extract item type, colors, shape, brand clues, and visible marks.',
    icon: Eye,
  },
  {
    step: '02',
    title: 'Weighted Candidate Matching',
    desc: 'Modular scoring combines visual similarity, text semantics, category, location proximity, and timestamps.',
    icon: SearchCode,
  },
  {
    step: '03',
    title: 'Zero-Leak Ownership Verification',
    desc: 'Our Verification Agent generates tailored challenge questions from private traits without ever leaking answers.',
    icon: ShieldCheck,
  },
  {
    step: '04',
    title: 'Agentic Recovery & Admin Guardrail',
    desc: 'Uncertain claims automatically escalate to Admin Review while real-time notifications guide safe handoff.',
    icon: BellRing,
  },
];

export default function LandingPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
      <ServiceStatusBanner />

      <section className="relative rounded-3xl glass-card p-8 sm:p-12 lg:p-16 overflow-hidden border border-violet-500/25">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />

        <div className="relative max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-violet-500/15 border border-violet-400/30 text-violet-200 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-violet-300" />
            PromptWars × NIAT_KKH • Multimodal Agentic Recovery Platform
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
            Findora AI —{' '}
            <span className="bg-gradient-to-r from-violet-400 via-indigo-300 to-cyan-300 bg-clip-text text-transparent">
              The Lost &amp; Found Detective
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
            Reunite lost belongings with their rightful owners using Gemini multimodal vision,
            transparent weighted matching, private ownership verification challenges, and a
            full 7-stage agentic recovery workflow.
          </p>

          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <Link
              to="/report-lost"
              className="btn-primary inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm"
            >
              Report Lost Item
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/report-found"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold border border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 transition-colors"
            >
              Report Found Item
            </Link>
            <Link
              to="/browse"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold border border-slate-700 bg-slate-900/70 text-slate-200 hover:border-violet-500/50 transition-colors"
            >
              Browse Live Reports
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5">
              <Workflow className="w-6 h-6 text-violet-400" />
              How the Agentic Detective Works
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Every report moves through persisted, auditable stages from intake to confirmed return.
            </p>
          </div>
          <Link to="/dashboard" className="text-sm font-semibold text-violet-300 hover:text-violet-200 inline-flex items-center gap-1">
            Open Live Dashboard <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {WORKFLOW_HIGHLIGHTS.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.step} className="glass-card glass-card-hover rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-xs text-slate-500">{card.step}</span>
                </div>
                <h3 className="text-base font-bold text-white">{card.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="glass-card rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <h3 className="text-xl font-bold text-white">Built with Zero-Trust Ownership Rules</h3>
          <ul className="space-y-1.5 text-sm text-slate-300">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              Hidden verification traits never leave the server or appear in claimant views.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              Uncertain verification answers are escalated to Admin Review automatically.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              Sample demo records are explicitly badged and separated from real reports.
            </li>
          </ul>
        </div>
        <Link to="/matches" className="btn-primary px-6 py-3 rounded-xl text-sm shrink-0">
          Inspect AI Matches
        </Link>
      </section>
    </div>
  );
}
