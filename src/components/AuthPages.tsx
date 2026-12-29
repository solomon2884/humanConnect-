import { useState } from 'react';
import { ArrowRight, Check, Loader2, ShieldAlert } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api.ts';
import type { PlatformConfig, UserAccount } from '../types.ts';
import type { PublicRoute } from './Navbar.tsx';
import { isFirebaseConfigured, signInWithFirebaseGoogle } from '../lib/firebase.ts';
import { ImageWithFallback } from './ImageWithFallback.tsx';

interface AuthPagesProps {
  route: 'login' | 'register-worker' | 'register-company' | 'admin-access';
  config: PlatformConfig | null;
  onAuthenticated: (user: UserAccount) => void;
  onNavigate: (route: PublicRoute) => void;
}

export function AuthPages({ route, config, onAuthenticated, onNavigate }: AuthPagesProps) {
  if (route === 'register-worker') {
    return <RegisterView role="worker" onAuthenticated={onAuthenticated} onNavigate={onNavigate} />;
  }
  if (route === 'register-company') {
    return <RegisterView role="company" onAuthenticated={onAuthenticated} onNavigate={onNavigate} />;
  }
  if (route === 'admin-access') {
    return <AdminAccessView config={config} onAuthenticated={onAuthenticated} onNavigate={onNavigate} />;
  }
  return <LoginView onAuthenticated={onAuthenticated} onNavigate={onNavigate} />;
}

function LoginView({
  onAuthenticated,
  onNavigate,
}: {
  onAuthenticated: (user: UserAccount) => void;
  onNavigate: (route: PublicRoute) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState<'worker' | 'company' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState<'none' | 'request' | 'confirm'>('none');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const handlePasswordResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResetNotice(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/request-password-reset', {
        method: 'POST',
        body: { email },
      });
      setResetNotice(res.message);
      setResetMode('confirm');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request password reset.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResetNotice(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token: resetToken, newPassword },
      });
      setResetNotice(res.message);
      setResetMode('none');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: UserAccount }>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const enterDemo = async (role: 'worker' | 'company') => {
    setDemoLoading(role);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: UserAccount }>('/api/auth/demo-session', {
        method: 'POST',
        body: { role },
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start DEMO session.');
    } finally {
      setDemoLoading(null);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    try {
      await signInWithFirebaseGoogle();
      setError('Firebase Google sign-in completed. Connect server token exchange to sync Firestore roles.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Firebase Google sign-in unavailable.');
    }
  };

  return (
    <div className="bg-slate-50/70 min-h-[calc(100vh-68px)] py-14 sm:py-20">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 border border-slate-200 rounded-xl p-8 bg-white hc-soft-shadow space-y-6 flex flex-col justify-center">
          <div>
            <p className="text-xs font-semibold text-blue-700 tracking-wide">Account access</p>
            <h1 className="font-display text-2xl font-bold text-slate-950 tracking-[-0.02em] mt-1">
              Sign in to HumanConnect
            </h1>
            <p className="text-sm text-slate-500 mt-1">Access your Worker, Company, or Admin workspace.</p>
          </div>

          {resetNotice && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md p-3" role="status">
              {resetNotice}
            </p>
          )}

          {resetMode === 'none' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email address</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setResetNotice(null);
                      setResetMode('request');
                    }}
                    className="text-xs font-medium text-violet-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-violet-700 disabled:opacity-50 inline-flex items-center justify-center gap-2 min-h-[46px] transition-colors"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign In
              </button>
            </form>
          )}

          {resetMode === 'request' && (
            <form onSubmit={handlePasswordResetRequest} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Enter your account email. When SMTP or Firebase Auth is configured, a single-use reset link expiring in 30 minutes is sent.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3" role="alert">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-violet-700 disabled:opacity-50 min-h-[44px]"
                >
                  {loading ? 'Sending...' : 'Request Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setResetMode('confirm');
                  }}
                  className="px-3.5 py-2.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Have a token?
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setResetMode('none');
                }}
                className="text-xs text-slate-600 hover:text-slate-900 underline"
              >
                Back to sign in
              </button>
            </form>
          )}

          {resetMode === 'confirm' && (
            <form onSubmit={handlePasswordResetConfirm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Reset token</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">New password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
              {error && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3" role="alert">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-violet-700 disabled:opacity-50 min-h-[44px]"
              >
                {loading ? 'Updating...' : 'Set New Password'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setResetMode('none');
                }}
                className="text-xs text-slate-600 hover:text-slate-900 underline"
              >
                Back to sign in
              </button>
            </form>
          )}

          {isFirebaseConfigured && (
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 text-sm font-medium text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50 min-h-[44px]"
            >
              Continue with Google (Firebase Auth)
            </button>
          )}

          <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button type="button" onClick={() => onNavigate('register-worker')} className="font-semibold text-blue-700 hover:underline">
              Register as Worker
            </button>
            <button type="button" onClick={() => onNavigate('register-company')} className="font-semibold text-blue-700 hover:underline">
              Register as Company
            </button>
            <button type="button" onClick={() => onNavigate('admin-access')} className="text-slate-500 hover:text-slate-900">
              Admin Console
            </button>
          </div>
        </div>

        {/* Visual + Isolated DEMO Sandbox Panel */}
        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-800 bg-[#071021] text-white flex flex-col justify-between hc-frame-shadow">
          <div className="relative h-48 overflow-hidden">
            <ImageWithFallback
              src="/src/assets/images/company_research_lab_1798461209991.jpg"
              alt="AI researchers collaborating on language datasets"
              className="w-full h-full object-cover opacity-85"
              fallbackLabel="HumanConnect Preview"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071021] via-[#071021]/45 to-transparent" />
          </div>

          <div className="p-8 pt-2 space-y-5 flex-1 flex flex-col justify-between">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-blue-300 tracking-wide">Interactive preview · DEMO data only</p>
              <h2 className="font-display text-xl font-bold text-white">Explore isolated DEMO workspaces</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Evaluate task claiming, mobile voice recording, human review, and double-entry ledger updates with clearly labeled DEMO records separated from real funds.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => enterDemo('worker')}
                className="px-4 py-3.5 text-left border border-slate-700 bg-slate-900/90 rounded-lg hover:border-blue-400 transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    {demoLoading === 'worker' ? 'Opening...' : 'DEMO Worker'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Adaeze Okafor · Global</div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={demoLoading !== null}
                onClick={() => enterDemo('company')}
                className="px-4 py-3.5 text-left border border-slate-700 bg-slate-900/90 rounded-lg hover:border-blue-400 transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-semibold text-white">
                    {demoLoading === 'company' ? 'Opening...' : 'DEMO Company'}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">Kestrel Language Lab</div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-slate-800/90 text-xs text-slate-300">
              {[
                'Verified employers and project moderation workflow',
                'USD earnings ledgers powered by Stripe with full audit history',
                'Explicit voice and data-usage consent on every task claim',
              ].map((item) => (
                <div key={item} className="flex items-start gap-2.5">
                  <Check className="h-3.5 w-3.5 text-violet-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function RegisterView({
  role,
  onAuthenticated,
  onNavigate,
}: {
  role: 'worker' | 'company';
  onAuthenticated: (user: UserAccount) => void;
  onNavigate: (route: PublicRoute) => void;
}) {
  const [displayName, setDisplayName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('');
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['English']);
  const [otherLanguages, setOtherLanguages] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const CORE_LANGUAGES = ['English', 'Spanish', 'French', 'Arabic', 'Portuguese', 'Hindi', 'Mandarin', 'Swahili', 'German'];
  const toggleLanguage = (lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((item) => item !== lang) : [...prev, lang],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acceptedTerms) {
      setError('You must accept the Terms of Service and Privacy Policy to continue.');
      return;
    }
    const mergedLanguages = Array.from(
      new Set([
        ...selectedLanguages,
        ...otherLanguages
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ]),
    ).slice(0, 15);
    if (role === 'worker' && mergedLanguages.length === 0) {
      setError('Select at least one language you can work in.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: UserAccount }>('/api/auth/register', {
        method: 'POST',
        body: {
          displayName,
          email,
          password,
          role,
          country,
          organizationName: role === 'company' ? organizationName : undefined,
          languages: role === 'worker' ? mergedLanguages : undefined,
          acceptedTerms: true,
        },
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  const benefits =
    role === 'worker'
      ? [
          'Free contributor profile — zero bidding or signup fees',
          'Access voice recording, translation, and AI evaluation tasks',
          'Work seamlessly from Android, iPhone, tablet, or desktop',
          'Track approved USD balances and request payouts',
        ]
      : [
          'Create an organisation profile and submit verification documents',
          'Publish voice, translation, transcription, and evaluation projects',
          'Set custom compensation, budgets, deadlines, and language filters',
          'Review submissions fairly with clear approve, revise, and reject tools',
        ];

  return (
    <div className="bg-slate-50/70 min-h-[calc(100vh-68px)] py-12 sm:py-18 px-5 sm:px-8">
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 border border-slate-200 rounded-xl p-7 sm:p-9 bg-white hc-soft-shadow space-y-6">
          {/* Interactive role switcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <p className="text-xs font-semibold text-violet-700 tracking-wide">
                {role === 'worker' ? 'Contributor onboarding' : 'Organisation onboarding'}
              </p>
              <h1 className="font-display text-2xl font-bold text-slate-950 tracking-[-0.02em] mt-1">
                {role === 'worker' ? 'Create a Worker account' : 'Create a Company account'}
              </h1>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('register-worker')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                  role === 'worker' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Worker
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register-company')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                  role === 'company' ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                Company
              </button>
            </div>
          </div>

          <p className="text-sm text-slate-600 -mt-2">
            {role === 'worker'
              ? 'Start discovering worldwide voice, translation, remote job, and AI evaluation tasks.'
              : 'Register instantly to prepare projects. Verification applies before live publication.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full name</label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          {role === 'company' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Organisation name</label>
              <input
                type="text"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Country</label>
              <input
                type="text"
                required
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
          </div>

          {role === 'worker' && (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">Languages you speak &amp; write</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CORE_LANGUAGES.map((lang) => {
                  const checked = selectedLanguages.includes(lang);
                  return (
                    <label
                      key={lang}
                      className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer transition-colors min-h-[40px] ${
                        checked
                          ? 'border-violet-600 bg-violet-50 text-violet-950 font-medium'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleLanguage(lang)}
                        className="rounded border-slate-300 accent-violet-700"
                      />
                      <span>{lang}</span>
                    </label>
                  );
                })}
              </div>
              <input
                type="text"
                value={otherLanguages}
                onChange={(e) => setOtherLanguages(e.target.value)}
                placeholder="Additional languages (optional, comma-separated)"
                className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>
          )}

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1 leading-relaxed">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 rounded border-slate-300"
            />
            <span>
              I accept the{' '}
              <button type="button" onClick={() => onNavigate('terms')} className="text-blue-700 underline">
                Terms of Service
              </button>{' '}
              and{' '}
              <button type="button" onClick={() => onNavigate('privacy')} className="text-blue-700 underline">
                Privacy Policy
              </button>
              . Admin privileges cannot be self-assigned during public registration.
            </span>
          </label>

          {error && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#0B1426] via-blue-700 to-violet-700 rounded-md hover:opacity-95 disabled:opacity-50 min-h-[46px] transition-opacity"
          >
            {loading ? 'Creating account...' : `Register as ${role === 'worker' ? 'Worker' : 'Company'}`}
          </button>
        </form>

        <div className="text-xs text-slate-600 pt-4 border-t border-slate-200 text-center">
          Already have an account?{' '}
          <button type="button" onClick={() => onNavigate('login')} className="font-semibold text-violet-700 hover:underline">
            Sign in
          </button>
        </div>
        </div>

        {/* Right visual value panel */}
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-800 bg-[#071021] text-white flex flex-col hc-frame-shadow">
          <div className="relative h-56 sm:h-64 overflow-hidden shrink-0">
            <ImageWithFallback
              src={
                role === 'worker'
                  ? '/src/assets/images/worker_mobile_remote_1798468951731.jpg'
                  : '/src/assets/images/company_enterprise_team_1798468951384.jpg'
              }
              alt={
                role === 'worker'
                  ? 'Remote contributor recording voice data on smartphone and laptop'
                  : 'Global AI team reviewing multilingual evaluation metrics'
              }
              className="w-full h-full object-cover object-top"
              fallbackLabel={role === 'worker' ? 'HumanConnect Workers' : 'HumanConnect Companies'}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#071021] via-[#071021]/35 to-transparent" />
          </div>

          <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-violet-300 tracking-wide">
                Help AI Learn. Get Paid.
              </p>
              <h2 className="font-display text-xl font-bold leading-snug">
                {role === 'worker'
                  ? 'Built for reliable, transparent remote earnings'
                  : 'Scale authentic language data with human accountability'}
              </h2>
              <ul className="space-y-3 text-sm text-slate-300">
                {benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-violet-300 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-800/90 pt-5 text-xs text-slate-400 leading-relaxed">
              Every project on HumanConnect is funded in USD via Stripe and records explicit data-usage consent before work begins.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function AdminAccessView({
  config,
  onAuthenticated,
  onNavigate,
}: {
  config: PlatformConfig | null;
  onAuthenticated: (user: UserAccount) => void;
  onNavigate: (route: PublicRoute) => void;
}) {
  const [displayName, setDisplayName] = useState('Solomon Olayanju');
  const [email, setEmail] = useState('olayanjusolomon5@gmail.com');
  const [password, setPassword] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const alreadyProvisioned = Boolean(config?.adminProvisioned);

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ token: string; user: UserAccount }>('/api/admin/bootstrap', {
        method: 'POST',
        body: { email, displayName, password, bootstrapSecret: bootstrapSecret || undefined },
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to provision admin account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-50/70 min-h-[calc(100vh-68px)] py-14 sm:py-20 px-5">
      <div className="max-w-lg mx-auto border border-slate-200 rounded-xl p-8 bg-white hc-soft-shadow space-y-5">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-slate-900 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h1 className="font-display text-xl font-bold text-slate-950">Admin Console Provisioning</h1>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Admin accounts are never available through public signup. The first admin is claimed once through this server-locked bootstrap process (and requires ADMIN_BOOTSTRAP_SECRET whenever configured in server secrets).
            </p>
          </div>
        </div>

        {alreadyProvisioned ? (
          <div className="space-y-4 pt-3 border-t border-slate-200">
            <p className="text-sm text-slate-700">
              An initial administrator account has already been provisioned. This one-time bootstrap endpoint is permanently locked.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="w-full py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 transition-colors"
            >
              Go to Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleBootstrap} className="space-y-4 pt-3 border-t border-slate-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Admin display name</label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Admin email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Strong password (min 10 chars)</label>
              <input
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Server bootstrap secret (required if set in .env)
              </label>
              <input
                type="password"
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                placeholder="Optional in first-run preview"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            {error && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md p-3" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-semibold text-white bg-[#0B1426] rounded-md hover:bg-blue-700 disabled:opacity-50 min-h-[46px] transition-colors"
            >
              {loading ? 'Provisioning...' : 'Provision Initial Admin'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
