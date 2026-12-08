import { useState } from 'react';
import { X, Shield, UserCheck, Sparkles, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    isFirebaseConfigured,
    loginDev,
    loginFirebaseEmail,
    loginFirebaseGoogle,
  } = useAuth();

  const [email, setEmail] = useState('alex@campus.edu');
  const [name, setName] = useState('Alex Rivera');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const handleDevSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginDev({ email, name, role });
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFirebaseSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginFirebaseEmail(email, password, isRegister);
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  const quickDemoLogin = async (demoUser) => {
    setError('');
    setSubmitting(true);
    try {
      await loginDev(demoUser);
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="glass-card w-full max-w-md rounded-2xl p-6 relative border border-violet-500/30">
        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Sign in to Findora AI</h2>
            <p className="text-xs text-slate-400">
              {isFirebaseConfigured
                ? 'Secured by Firebase Authentication'
                : 'Local Dev Auth Mode (Firebase keys not configured)'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isFirebaseConfigured ? (
          <form onSubmit={handleFirebaseSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field w-full px-3.5 py-2.5 text-sm"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field w-full px-3.5 py-2.5 text-sm"
                placeholder="••••••••"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 rounded-xl text-sm cursor-pointer">
              {submitting ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={loginFirebaseGoogle}
              className="w-full py-2.5 rounded-xl text-sm font-medium border border-slate-700 bg-slate-900/70 hover:bg-slate-800 text-slate-100 cursor-pointer"
            >
              Continue with Google
            </button>
            <p className="text-center text-xs text-slate-400">
              {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
              <button
                type="button"
                onClick={() => setIsRegister((v) => !v)}
                className="text-violet-300 hover:underline cursor-pointer"
              >
                {isRegister ? 'Sign in' : 'Create one'}
              </button>
            </p>
          </form>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200">
              Firebase credentials are not configured in <code className="font-mono">.env</code>. Using local development authentication for testing.
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  quickDemoLogin({ email: 'alex@campus.edu', name: 'Alex Rivera (Owner)', role: 'user' })
                }
                className="p-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 hover:bg-violet-500/20 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-200">
                  <UserCheck className="w-3.5 h-3.5" />
                  Demo User
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">alex@campus.edu</div>
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  quickDemoLogin({ email: 'admin@findora.ai', name: 'Campus Admin', role: 'admin' })
                }
                className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-200">
                  <Shield className="w-3.5 h-3.5" />
                  Demo Admin
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">admin@findora.ai</div>
              </button>
            </div>

            <form onSubmit={handleDevSubmit} className="space-y-3 pt-2 border-t border-slate-800">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-field w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field w-full px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="input-field w-full px-3.5 py-2 text-sm"
                >
                  <option value="user">Standard User (Reporter / Claimant)</option>
                  <option value="admin">Admin Reviewer</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2.5 rounded-xl text-sm cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Continue with Local Session'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
