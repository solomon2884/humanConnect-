import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Bell,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Download,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Search,
  Sparkles,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  CATEGORY_GROUPS,
  CATEGORY_MAP,
  TASK_CATEGORIES,
  formatMoney,
  formatShortDate,
  humanStatus,
  type Application,
  type ConsentRecord,
  type Currency,
  type DisputeRecord,
  type LedgerEntry,
  type MessageItem,
  type NotificationItem,
  type PlatformConfig,
  type Submission,
  type SupportTicket,
  type TaskCategory,
  type TaskItem,
  type UserAccount,
  type WithdrawalRequest,
  type WorkerProfile,
} from '../types.ts';
import { VoiceRecorder, type CapturedAudioMeta } from './VoiceRecorder.tsx';
import { AiAssistantPanel, type AiMode } from './AiAssistantPanel.tsx';

interface WorkerDashboardProps {
  user: UserAccount;
  config: PlatformConfig | null;
  onSignOut: () => void;
  onTasksChanged: () => void;
}

type WorkerTab =
  | 'overview'
  | 'discover'
  | 'tasks'
  | 'qualifications'
  | 'earnings'
  | 'profile'
  | 'notifications'
  | 'support';

interface WorkerDashboardData {
  profile: WorkerProfile | null;
  balances: {
    usdPayableMinor: number;
    usdPendingEarningsMinor?: number;
    usdPendingWithdrawalMinor: number;
    isDemo: boolean;
  };
  applications: Application[];
  submissions: Submission[];
  ledgerEntries: LedgerEntry[];
  withdrawals: WithdrawalRequest[];
  disputes: DisputeRecord[];
  notifications: NotificationItem[];
  tickets: SupportTicket[];
  consents: ConsentRecord[];
  messages: MessageItem[];
}

const QUALIFICATIONS = [
  {
    id: 'qual_ng_en_audio',
    title: 'Multilingual Voice & Acoustic Standards',
    description: 'Confirm recording hygiene, consent handling, and noise floor expectations.',
    questions: [
      {
        q: 'What should you do if traffic or a loud fan is audible behind your voice?',
        options: ['Speak louder over it', 'Pause and record in a quieter room or off-peak period', 'Add music to mask it'],
      },
      {
        q: 'Should you read your real national ID or bank account number during voice prompts?',
        options: ['Never include personal financial IDs', 'Only if the prompt asks informally', 'Yes, for identity check'],
      },
      {
        q: 'What is the maximum file size allowed per recording upload?',
        options: ['2 GB', '500 MB', '25 MB'],
      },
    ],
  },
  {
    id: 'qual_eval_basics',
    title: 'AI Response Evaluation Fundamentals',
    description: 'Demonstrate rubric adherence, factual skepticism, and clear human rationale.',
    questions: [
      {
        q: 'When two AI responses disagree on a local currency fact, what should you do?',
        options: ['Pick the longer answer', 'Pick the friendlier tone only', 'Flag the factual error clearly in your rationale'],
      },
      {
        q: 'Can AI assistance automatically approve your submission or payout?',
        options: ['Yes, instantly', 'No, final decisions require human review', 'Only for USD tasks'],
      },
      {
        q: 'What makes an evaluation rationale most useful?',
        options: ['Specific evidence linked to the review criteria', 'A single word like Good', 'Copy-pasting the prompt'],
      },
    ],
  },
  {
    id: 'qual_translation_ng',
    title: 'Multilingual Localization Check',
    description: 'Ensure natural register, diacritic preservation, and numerical placeholder fidelity.',
    questions: [
      {
        q: 'How should currency placeholders like $45.00 be handled in localization?',
        options: ['Remove them', 'Keep exact figures and currency unchanged', 'Convert randomly'],
      },
      {
        q: 'How should accents, tone marks, and diacritics be treated?',
        options: ['Always omit them', 'Only mark loan words', 'Preserve accurate marks so meaning stays unambiguous'],
      },
      {
        q: 'Which phrasing is preferred for public-health or banking copy?',
        options: ['Natural, respectful, culturally clear phrasing', 'Awkward word-for-word literal output', 'Heavy slang'],
      },
    ],
  },
];

export function WorkerDashboard({ user, config, onSignOut, onTasksChanged }: WorkerDashboardProps) {
  const [tab, setTab] = useState<WorkerTab>('overview');
  const [data, setData] = useState<WorkerDashboardData | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TaskCategory | 'all'>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');

  // Task claim drawer
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [claimConsent, setClaimConsent] = useState(false);
  const [claiming, setClaiming] = useState(false);

  // Submission composer
  const [activeApp, setActiveApp] = useState<Application | null>(null);
  const [subText, setSubText] = useState('');
  const [subAudio, setSubAudio] = useState<CapturedAudioMeta | null>(null);
  const [subVoiceAiConsent, setSubVoiceAiConsent] = useState(false);
  const [submittingWork, setSubmittingWork] = useState(false);

  // Dispute modal
  const [disputeSub, setDisputeSub] = useState<Submission | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  // Withdrawal form
  const [wdCurrency] = useState<Currency>('USD');
  const [wdAmount, setWdAmount] = useState('');
  const [wdBank, setWdBank] = useState('');
  const [wdAccountName, setWdAccountName] = useState(user.displayName);
  const [wdAccountNum, setWdAccountNum] = useState('');

  // Profile form
  const CORE_LANGUAGES = ['English', 'Spanish', 'French', 'Arabic', 'Portuguese', 'Hindi', 'Mandarin', 'Swahili', 'German'];
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState(user.country);
  const [stateRegion, setStateRegion] = useState('');
  const [selectedLangs, setSelectedLangs] = useState<string[]>(['English']);
  const [languagesInput, setLanguagesInput] = useState('');
  const [skillsInput, setSkillsInput] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<'beginner' | 'intermediate' | 'experienced' | 'specialist'>('intermediate');
  const [yearsExperience, setYearsExperience] = useState('1');
  const [aiOptIn, setAiOptIn] = useState(false);

  // Support ticket form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('task');

  // AI Assistant panel
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState<AiMode>('instruction_clarify');
  const [aiContext, setAiContext] = useState<string | undefined>(undefined);
  const [aiInsertTarget, setAiInsertTarget] = useState<'bio' | 'submission' | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4500);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dash, taskRes] = await Promise.all([
        apiRequest<WorkerDashboardData>('/api/worker/dashboard'),
        apiRequest<{ tasks: TaskItem[] }>('/api/tasks?pageSize=50'),
      ]);
      setData(dash);
      setTasks(taskRes.tasks);
      if (dash.profile) {
        setHeadline(dash.profile.headline);
        setBio(dash.profile.bio);
        setCountry(dash.profile.country);
        setStateRegion(dash.profile.stateRegion);
        const core = dash.profile.languages.filter((l) => CORE_LANGUAGES.includes(l));
        const extra = dash.profile.languages.filter((l) => !CORE_LANGUAGES.includes(l));
        setSelectedLangs(core.length ? core : []);
        setLanguagesInput(extra.join(', '));
        setSkillsInput(dash.profile.skills.join(', '));
        setExperienceLevel(dash.profile.experienceLevel || 'intermediate');
        setYearsExperience(String(dash.profile.yearsExperience ?? 1));
        setAiOptIn(dash.profile.aiAssistConsent);
        if (dash.profile.payoutBankName && !wdBank) setWdBank(dash.profile.payoutBankName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace.');
    } finally {
      setLoading(false);
    }
  }, [wdBank]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (languageFilter !== 'all') {
        const match = t.requiredLanguages.some((l) => l.toLowerCase().includes(languageFilter.toLowerCase()));
        if (!match) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.summary.toLowerCase().includes(q) ||
          t.requiredLanguages.some((l) => l.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [tasks, categoryFilter, languageFilter, search]);

  const activityChartData = useMemo(() => {
    if (!data) return [];
    const statuses = ['assigned', 'submitted', 'revision_requested', 'approved', 'rejected'];
    return statuses.map((st) => ({
      stage: humanStatus(st).replace(' Requested', ''),
      count:
        st === 'assigned'
          ? data.applications.filter((a) => a.status === 'assigned').length
          : data.submissions.filter((s) => s.status === st).length,
    }));
  }, [data]);

  const handleClaimTask = async () => {
    if (!selectedTask || !claimConsent) return;
    setClaiming(true);
    try {
      await apiRequest(`/api/tasks/${selectedTask.id}/claim`, {
        method: 'POST',
        body: { consentAccepted: true },
      });
      showToast(`Claimed "${selectedTask.title}". Ready for submission.`);
      setSelectedTask(null);
      setClaimConsent(false);
      await loadAll();
      onTasksChanged();
      setTab('tasks');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not claim task.');
    } finally {
      setClaiming(false);
    }
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApp) return;
    setSubmittingWork(true);
    try {
      await apiRequest('/api/submissions', {
        method: 'POST',
        body: {
          applicationId: activeApp.id,
          textContent: subText.trim() || undefined,
          audioMeta: subAudio || undefined,
          aiVoiceConsent: subVoiceAiConsent,
        },
      });
      showToast('Submission received for human review. Payment releases only after approval.');
      setActiveApp(null);
      setSubText('');
      setSubAudio(null);
      setSubVoiceAiConsent(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmittingWork(false);
    }
  };

  const handleDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeSub) return;
    try {
      await apiRequest('/api/disputes', {
        method: 'POST',
        body: { submissionId: disputeSub.id, reason: disputeReason },
      });
      showToast('Dispute filed for human admin review.');
      setDisputeSub(null);
      setDisputeReason('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open dispute.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const mergedLangs = Array.from(
      new Set([
        ...selectedLangs,
        ...languagesInput.split(',').map((s) => s.trim()).filter(Boolean),
      ]),
    ).slice(0, 15);
    try {
      await apiRequest('/api/worker/profile', {
        method: 'PATCH',
        body: {
          headline,
          bio,
          country,
          stateRegion,
          languages: mergedLangs,
          skills: skillsInput.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20),
          experienceLevel,
          yearsExperience: Math.max(0, Math.min(50, Number(yearsExperience) || 0)),
          aiAssistConsent: aiOptIn,
        },
      });
      showToast('Profile saved.');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save profile.');
    }
  };

  const handleRequestWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    const major = Number(wdAmount);
    if (!Number.isFinite(major) || major <= 0) {
      showToast('Enter a valid withdrawal amount.');
      return;
    }
    try {
      await apiRequest('/api/withdrawals', {
        method: 'POST',
        body: {
          currency: wdCurrency,
          amountMinor: Math.round(major * 100),
          bankName: wdBank,
          accountName: wdAccountName,
          accountNumber: wdAccountNum,
        },
      });
      showToast('Withdrawal queued for manual admin review.');
      setWdAmount('');
      setWdAccountNum('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Withdrawal request failed.');
    }
  };

  const handleExportData = async () => {
    try {
      const payload = await apiRequest('/api/account/export');
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `humanconnect-export-${user.uid}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Personal data export downloaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const unreadCount = data?.notifications.filter((n) => !n.read).length || 0;

  const navItems: { id: WorkerTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'discover', label: 'Discover Tasks', icon: Search },
    { id: 'tasks', label: 'My Tasks', icon: Briefcase },
    { id: 'qualifications', label: 'Qualifications', icon: BookOpen },
    { id: 'earnings', label: 'Earnings & Payouts', icon: Wallet },
    { id: 'profile', label: 'Profile & Settings', icon: UserIcon },
    { id: 'notifications', label: `Inbox${unreadCount ? ` (${unreadCount})` : ''}`, icon: Bell },
    { id: 'support', label: 'Support', icon: HelpCircle },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-200 space-y-1">
          <div className="text-xs font-semibold text-blue-700">
            Worker Workspace{user.isDemo ? ' · DEMO' : ''}
          </div>
          <div className="font-semibold text-slate-950 truncate">{user.displayName}</div>
          <div className="text-xs text-slate-500 truncate">{user.email}</div>
        </div>

        <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible hc-scroll" aria-label="Worker sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md whitespace-nowrap transition-colors min-h-[40px] ${
                  active ? 'bg-slate-950 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block mt-auto p-3 border-t border-slate-200 space-y-1">
          <button
            type="button"
            onClick={() => {
              setAiMode('learning_assistant');
              setAiContext(undefined);
              setAiInsertTarget(null);
              setAiOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-violet-800 bg-violet-50 border border-violet-200 rounded-md hover:bg-violet-100"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            AI Learning Coach
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full space-y-6">
        {user.isDemo && (
          <div className="text-xs text-slate-700 bg-white border border-slate-300 rounded-lg px-4 py-2.5">
            <strong>DEMO Session Active:</strong> Sample tasks, balances, ledger entries, and payouts are strictly isolated sandbox data and do not represent real funds.
          </div>
        )}

        {!user.emailVerified && !user.isDemo && (
          <div className="text-xs text-violet-950 bg-violet-50 border border-violet-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-violet-700 shrink-0" aria-hidden="true" />
              Your email address is not verified yet. Verify to protect withdrawals and account recovery.
            </span>
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await apiRequest<{ message: string }>('/api/auth/request-email-verification', {
                    method: 'POST',
                  });
                  showToast(res.message);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Email verification unavailable right now.');
                }
              }}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-violet-700 rounded-md hover:bg-violet-800 shrink-0"
            >
              Send Verification Link
            </button>
          </div>
        )}

        {toast && (
          <div className="text-sm text-white bg-slate-950 rounded-lg px-4 py-3 flex items-center justify-between gap-4" role="status">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="text-xs text-slate-300 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="space-y-4">
            <div className="h-24 bg-slate-200/70 rounded-xl animate-pulse" />
            <div className="h-64 bg-slate-200/70 rounded-xl animate-pulse" />
          </div>
        ) : error ? (
          <div className="border border-red-200 bg-red-50 rounded-xl p-6 text-sm text-red-800 space-y-2">
            <p className="font-semibold">Unable to load dashboard</p>
            <p>{error}</p>
            <button type="button" onClick={loadAll} className="px-4 py-2 text-xs font-semibold bg-red-700 text-white rounded-md">
              Retry
            </button>
          </div>
        ) : data ? (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Contributor Overview</h1>
                  <button
                    type="button"
                    onClick={() => setTab('discover')}
                    className="px-4 py-2 text-sm font-medium text-white bg-slate-950 rounded-md hover:bg-blue-800"
                  >
                    Find Tasks
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: `Approved Payable USD${user.isDemo ? ' (DEMO)' : ''}`, value: formatMoney(data.balances.usdPayableMinor, 'USD') },
                    { label: `Pending Review USD${user.isDemo ? ' (DEMO)' : ''}`, value: formatMoney(data.balances.usdPendingEarningsMinor || 0, 'USD') },
                    { label: `Pending Withdrawal USD${user.isDemo ? ' (DEMO)' : ''}`, value: formatMoney(data.balances.usdPendingWithdrawalMinor, 'USD') },
                    { label: 'Active / Approved Tasks', value: `${data.applications.filter((a) => a.status === 'assigned' || a.status === 'revision_requested').length} / ${data.submissions.filter((s) => s.status === 'approved').length}` },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">{kpi.label}</div>
                      <div className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">{kpi.value}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-950">Task pipeline activity</h2>
                    <span className="text-xs text-slate-500">Human-reviewed workflow</span>
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={activityChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="stage" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#5b21b6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-950">Recent submissions</h2>
                    <button type="button" onClick={() => setTab('tasks')} className="text-xs font-medium text-blue-700 hover:underline">
                      View all
                    </button>
                  </div>
                  {data.submissions.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No submissions yet. Claim a task to submit your first recording or translation.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm min-w-[600px]">
                        <thead className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                          <tr>
                            <th className="py-3 px-5 font-semibold">Task</th>
                            <th className="py-3 px-4 font-semibold">Type</th>
                            <th className="py-3 px-4 font-semibold">Status</th>
                            <th className="py-3 px-5 font-semibold text-right">Updated</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {data.submissions.slice(0, 5).map((sub) => (
                            <tr key={sub.id} className="hover:bg-slate-50">
                              <td className="py-3.5 px-5 font-medium text-slate-900">{sub.taskTitle}</td>
                              <td className="py-3.5 px-4 text-xs text-slate-600">{humanStatus(sub.submissionType)}</td>
                              <td className="py-3.5 px-4 text-xs font-medium text-slate-800">{humanStatus(sub.status)}</td>
                              <td className="py-3.5 px-5 text-right font-mono text-xs text-slate-500 tabular-nums">{formatShortDate(sub.updatedAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === 'discover' && (
              <div className="space-y-6">
                <div className="space-y-1">
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Discover Available Tasks</h1>
                  <p className="text-sm text-slate-600">Review compensation, instructions, consent, and criteria before claiming a slot.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, language, or skill..."
                    className="px-3.5 py-2.5 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-violet-600"
                  />
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as TaskCategory | 'all')}
                    className="px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">All categories ({TASK_CATEGORIES.length})</option>
                    {CATEGORY_GROUPS.map((group) => (
                      <optgroup key={group.id} label={group.label}>
                        {TASK_CATEGORIES.filter((c) => c.group === group.id).map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <select
                    value={languageFilter}
                    onChange={(e) => setLanguageFilter(e.target.value)}
                    className="px-3 py-2.5 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">All languages</option>
                    <option value="English">English</option>
                    <option value="Spanish">Spanish</option>
                    <option value="French">French</option>
                    <option value="Arabic">Arabic</option>
                    <option value="Portuguese">Portuguese</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Mandarin">Mandarin</option>
                    <option value="Swahili">Swahili</option>
                    <option value="German">German</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredTasks.map((t) => {
                    const alreadyClaimed = data.applications.some((a) => a.taskId === t.id && a.status !== 'withdrawn');
                    const openSlots = t.capacity - t.claimedCount;
                    return (
                      <article key={t.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-xs text-slate-500">
                              {CATEGORY_MAP[t.category]?.shortLabel} · {t.estimatedMinutes} min
                              {t.isDemo ? ' · DEMO' : ''}
                            </span>
                            <span className="font-mono font-bold text-slate-950 tabular-nums whitespace-nowrap">
                              {formatMoney(t.payAmountMinor, t.currency)}
                            </span>
                          </div>
                          <h2 className="text-base font-bold text-slate-950">{t.title}</h2>
                          <p className="text-sm text-slate-600 leading-relaxed">{t.summary}</p>
                          <div className="text-xs text-slate-500">
                            Languages: {t.requiredLanguages.join(', ')} · {openSlots}/{t.capacity} open · Due {formatShortDate(t.deadline)}
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                          <span className="text-xs text-slate-500 truncate">{t.companyName}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTask(t);
                              setClaimConsent(false);
                            }}
                            disabled={alreadyClaimed || openSlots <= 0}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                          >
                            {alreadyClaimed ? 'Claimed' : openSlots <= 0 ? 'Full' : 'View & Claim'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'tasks' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Assigned Tasks &amp; Submissions</h1>

                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">My Applications &amp; Active Tasks</div>
                  {data.applications.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No claimed tasks yet. Open Discover Tasks to claim your first assignment.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {data.applications.map((app) => {
                        const task = tasks.find((t) => t.id === app.taskId);
                        const canSubmit = app.status === 'assigned' || app.status === 'revision_requested';
                        return (
                          <div key={app.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1">
                              <div className="font-semibold text-slate-950">{task?.title || app.taskId}</div>
                              <div className="text-xs text-slate-500">
                                Status: <span className="font-medium text-slate-800">{humanStatus(app.status)}</span>
                                {task ? ` · ${formatMoney(task.payAmountMinor, task.currency)} · Due ${formatShortDate(task.deadline)}` : ''}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {task && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAiMode('instruction_clarify');
                                    setAiContext(`${task.title}\nInstructions: ${task.instructions}\nCriteria: ${task.reviewCriteria}`);
                                    setAiInsertTarget(null);
                                    setAiOpen(true);
                                  }}
                                  className="px-3 py-2 text-xs font-medium text-violet-800 border border-violet-200 bg-violet-50 rounded-md hover:bg-violet-100"
                                >
                                  Clarify Rules
                                </button>
                              )}
                              {canSubmit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveApp(app);
                                    setSubText('');
                                    setSubAudio(null);
                                  }}
                                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
                                >
                                  {app.status === 'revision_requested' ? 'Submit Revision' : 'Submit Work'}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">Submission History &amp; Disputes</div>
                  {data.submissions.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">No submissions recorded yet.</div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {data.submissions.map((sub) => (
                        <div key={sub.id} className="p-5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-semibold text-slate-950">{sub.taskTitle} (v{sub.version})</div>
                            <span className="text-xs font-semibold text-slate-800">{humanStatus(sub.status)}</span>
                          </div>
                          {sub.textContent && (
                            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3 whitespace-pre-wrap">{sub.textContent}</p>
                          )}
                          {sub.audioMeta && (
                            <div className="text-xs font-mono text-slate-600">
                              Audio clip: {sub.audioMeta.fileName} ({(sub.audioMeta.sizeBytes / 1024).toFixed(0)} KB)
                            </div>
                          )}
                          {sub.latestReviewReason && (
                            <p className="text-xs text-slate-700">
                              <span className="font-semibold">Review note:</span> {sub.latestReviewReason}
                            </p>
                          )}
                          {sub.status === 'rejected' && (
                            <button
                              type="button"
                              onClick={() => setDisputeSub(sub)}
                              className="text-xs font-semibold text-red-700 hover:underline"
                            >
                              Dispute rejection
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {tab === 'qualifications' && (
              <QualificationView
                passedIds={data.profile?.qualificationsPassed || []}
                onPassed={async () => {
                  showToast('Qualification updated.');
                  await loadAll();
                }}
              />
            )}

            {tab === 'earnings' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Earnings Ledger &amp; Withdrawals</h1>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: 'Approved Payable USD', val: formatMoney(data.balances.usdPayableMinor, 'USD') },
                    { label: 'Pending Review USD', val: formatMoney(data.balances.usdPendingEarningsMinor || 0, 'USD') },
                    { label: 'Pending Withdrawal USD', val: formatMoney(data.balances.usdPendingWithdrawalMinor, 'USD') },
                  ].map((c) => (
                    <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">{c.label}{user.isDemo ? ' (DEMO)' : ''}</div>
                      <div className="font-mono text-xl font-bold text-slate-950 tabular-nums mt-1">{c.val}</div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <form onSubmit={handleRequestWithdrawal} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                    <div>
                      <h2 className="text-base font-bold text-slate-950">Request USD Payout</h2>
                      <p className="text-xs text-slate-500 mt-1">
                        Payouts are denominated in USD. Admin reviews and settles approved withdrawal requests manually. Only last 4 digits are retained for display.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Amount (USD)</label>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={wdAmount}
                        onChange={(e) => setWdAmount(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Bank name</label>
                      <input type="text" required value={wdBank} onChange={(e) => setWdBank(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Account holder name</label>
                      <input type="text" required value={wdAccountName} onChange={(e) => setWdAccountName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Account number</label>
                      <input type="text" required pattern="\d{6,16}" value={wdAccountNum} onChange={(e) => setWdAccountNum(e.target.value)} placeholder="0123456789" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                    </div>
                    <button type="submit" className="w-full py-2.5 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800">
                      Submit Withdrawal Request
                    </button>
                  </form>

                  <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">Withdrawal Requests</div>
                    {data.withdrawals.length === 0 ? (
                      <div className="p-8 text-center text-sm text-slate-500">No withdrawal requests yet.</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs min-w-[500px]">
                          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                            <tr>
                              <th className="py-3 px-4 font-semibold">Bank</th>
                              <th className="py-3 px-4 font-semibold">Status</th>
                              <th className="py-3 px-4 font-semibold text-right">Amount</th>
                              <th className="py-3 px-4 font-semibold text-right">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {data.withdrawals.map((w) => (
                              <tr key={w.id}>
                                <td className="py-3 px-4 text-slate-800">{w.bankName} · ••••{w.accountLast4}</td>
                                <td className="py-3 px-4 font-medium text-slate-900">{humanStatus(w.status)}</td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{formatMoney(w.amountMinor, w.currency)}</td>
                                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">{formatShortDate(w.createdAt)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">Double-Entry Ledger History</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[640px]">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <tr>
                          <th className="py-3 px-5 font-semibold">Memo</th>
                          <th className="py-3 px-4 font-semibold">Account</th>
                          <th className="py-3 px-4 font-semibold">Entry</th>
                          <th className="py-3 px-4 font-semibold text-right">Amount</th>
                          <th className="py-3 px-5 font-semibold text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {data.ledgerEntries.map((entry) => (
                          <tr key={entry.id}>
                            <td className="py-3 px-5 text-slate-800">{entry.memo}</td>
                            <td className="py-3 px-4 font-mono text-slate-500">{entry.accountCode}</td>
                            <td className="py-3 px-4 uppercase font-medium text-slate-700">{entry.direction}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">{formatMoney(entry.amountMinor, entry.currency)}</td>
                            <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-500">{formatShortDate(entry.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {tab === 'profile' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Profile, Consent &amp; Account Settings</h1>

                <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-950">Contributor Profile</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setAiMode('profile_cv');
                        setAiContext(`Languages: ${languagesInput}\nSkills: ${skillsInput}\nCountry: ${country}`);
                        setAiInsertTarget('bio');
                        setAiOpen(true);
                      }}
                      className="text-xs font-semibold text-violet-700 hover:underline inline-flex items-center gap-1"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Draft bio with AI (Optional)
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Headline</label>
                    <input type="text" value={headline} onChange={(e) => setHeadline(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Bio</label>
                    <textarea rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                      <input type="text" value={country} onChange={(e) => setCountry(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">State / Region</label>
                      <input type="text" value={stateRegion} onChange={(e) => setStateRegion(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700">Core Languages</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
                      {CORE_LANGUAGES.map((lang) => {
                        const checked = selectedLangs.includes(lang);
                        return (
                          <label
                            key={lang}
                            className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer min-h-[40px] ${
                              checked
                                ? 'border-violet-600 bg-violet-50 text-violet-950 font-medium'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedLangs((prev) =>
                                  prev.includes(lang) ? prev.filter((item) => item !== lang) : [...prev, lang],
                                )
                              }
                              className="rounded border-slate-300 accent-violet-700"
                            />
                            <span>{lang}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Additional Languages (optional)</label>
                      <input type="text" value={languagesInput} onChange={(e) => setLanguagesInput(e.target.value)} placeholder="e.g. French, Swahili" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Skills (comma-separated)</label>
                      <input type="text" value={skillsInput} onChange={(e) => setSkillsInput(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Level</label>
                      <select
                        value={experienceLevel}
                        onChange={(e) => setExperienceLevel(e.target.value as typeof experienceLevel)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                      >
                        <option value="beginner">Beginner</option>
                        <option value="intermediate">Intermediate</option>
                        <option value="experienced">Experienced</option>
                        <option value="specialist">Language / AI Specialist</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Years of Experience</label>
                      <input
                        type="number"
                        min="0"
                        max="50"
                        value={yearsExperience}
                        onChange={(e) => setYearsExperience(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono"
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer pt-1">
                    <input type="checkbox" checked={aiOptIn} onChange={(e) => setAiOptIn(e.target.checked)} className="mt-0.5 rounded border-slate-300" />
                    <span>Opt in to optional Gemini AI text suggestions for profile/translation drafting (never sends voice files automatically).</span>
                  </label>
                  <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800">
                    Save Profile
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-950">Privacy, Data Export &amp; Account Deletion</h2>
                  <p className="text-sm text-slate-600">Download a copy of your account, consent history, submissions, and ledger records, or request account deletion.</p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={handleExportData}
                      className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      Export My Data (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiRequest('/api/account/delete-request', { method: 'POST' });
                          showToast('Account deletion request submitted.');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Request rejected.');
                        }
                      }}
                      className="px-4 py-2 text-sm font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                    >
                      Request Account Deletion
                    </button>
                  </div>
                </div>
              </div>
            )}

            {tab === 'notifications' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Notifications &amp; Messages</h1>
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {data.notifications.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">No notifications yet.</div>
                  ) : (
                    data.notifications.map((n) => (
                      <div key={n.id} className={`p-5 flex items-start justify-between gap-4 ${n.read ? 'opacity-75' : 'bg-blue-50/30'}`}>
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-slate-950">{n.title}</div>
                          <p className="text-xs text-slate-600">{n.body}</p>
                          <div className="text-[11px] font-mono text-slate-400">{formatShortDate(n.createdAt)}</div>
                        </div>
                        {!n.read && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/notifications/${n.id}/read`, { method: 'PATCH' });
                              await loadAll();
                            }}
                            className="text-xs font-medium text-blue-700 hover:underline shrink-0"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {data.messages.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    <div className="px-5 py-4 text-sm font-semibold text-slate-950">Project Messages</div>
                    {data.messages.map((m) => (
                      <div key={m.id} className="p-5 space-y-1">
                        <div className="text-xs text-slate-500 font-medium">{m.senderName} ({m.senderRole}) · {formatShortDate(m.createdAt)}</div>
                        <p className="text-sm text-slate-800">{m.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'support' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await apiRequest('/api/tickets', {
                        method: 'POST',
                        body: { subject: ticketSubject, message: ticketMessage, category: ticketCategory },
                      });
                      setTicketSubject('');
                      setTicketMessage('');
                      showToast('Support ticket submitted.');
                      await loadAll();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Unable to create ticket.');
                    }
                  }}
                  className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <h2 className="text-base font-bold text-slate-950">Open Support Ticket</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                    <select value={ticketCategory} onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white">
                      <option value="task">Task question</option>
                      <option value="payment">Payment / withdrawal</option>
                      <option value="dispute">Dispute follow-up</option>
                      <option value="account">Account &amp; security</option>
                      <option value="privacy">Privacy / data deletion</option>
                      <option value="abuse">Abuse report</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                    <input type="text" required minLength={4} value={ticketSubject} onChange={(e) => setTicketSubject(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
                    <textarea rows={4} required minLength={10} value={ticketMessage} onChange={(e) => setTicketMessage(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <button type="submit" className="w-full py-2.5 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800">
                    Submit Ticket
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  <div className="px-5 py-4 text-sm font-semibold text-slate-950">Your Tickets</div>
                  {data.tickets.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">No support tickets submitted.</div>
                  ) : (
                    data.tickets.map((t) => (
                      <div key={t.id} className="p-5 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-slate-900 text-sm">{t.subject}</div>
                          <span className="text-xs font-medium text-slate-700">{humanStatus(t.status)}</span>
                        </div>
                        <p className="text-xs text-slate-600">{t.message}</p>
                        {t.adminNote && <p className="text-xs text-blue-800">Admin note: {t.adminNote}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </>
        ) : null}
      </main>

      {/* Task Claim Modal */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="border-b border-slate-200 pb-4">
              <div className="text-xs text-slate-500">
                {CATEGORY_MAP[selectedTask.category]?.label} · {selectedTask.estimatedMinutes} min · Due {formatShortDate(selectedTask.deadline)}
              </div>
              <h2 className="text-xl font-bold text-slate-950 mt-1">{selectedTask.title}</h2>
              <div className="font-mono text-lg font-bold text-blue-800 tabular-nums mt-1">
                {formatMoney(selectedTask.payAmountMinor, selectedTask.currency)}
              </div>
            </div>

            <div className="space-y-4 text-sm text-slate-700">
              <div>
                <h3 className="font-semibold text-slate-950 mb-1">Eligibility</h3>
                <p>{selectedTask.eligibility}</p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950 mb-1">Instructions</h3>
                <p className="whitespace-pre-wrap leading-relaxed">{selectedTask.instructions}</p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950 mb-1">Review Criteria</h3>
                <p>{selectedTask.reviewCriteria}</p>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs leading-relaxed">
                <h3 className="font-semibold text-slate-950 mb-1">Data Usage Consent</h3>
                <p>{selectedTask.dataUsageConsent}</p>
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={claimConsent}
                onChange={(e) => setClaimConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>I have read the instructions, review criteria, and data usage consent, and agree to submit original human work.</span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setSelectedTask(null)} className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50">
                Cancel
              </button>
              <button
                type="button"
                disabled={!claimConsent || claiming}
                onClick={handleClaimTask}
                className="px-5 py-2 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800 disabled:opacity-50"
              >
                {claiming ? 'Claiming...' : 'Accept Consent & Claim Task'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Work Submission Composer Modal */}
      {activeApp && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitWork} className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="border-b border-slate-200 pb-3 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-950">Submit Task Evidence</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Payment is never released automatically on submit — a human reviewer verifies quality first.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAiMode('quality_feedback');
                  setAiContext(subText);
                  setAiInsertTarget('submission');
                  setAiOpen(true);
                }}
                className="text-xs font-semibold text-violet-700 hover:underline whitespace-nowrap shrink-0"
              >
                AI Check (Optional)
              </button>
            </div>

            <VoiceRecorder value={subAudio} onChange={setSubAudio} />

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Text response, translation, transcript, evaluation rationale, or chatbot test log
              </label>
              <textarea
                rows={6}
                value={subText}
                onChange={(e) => setSubText(e.target.value)}
                placeholder="Enter your original human work here..."
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={subVoiceAiConsent}
                onChange={(e) => setSubVoiceAiConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>Optional: Allow reviewer to run advisory AI transcription checks on this submission. Leave unchecked to keep strictly human-only.</span>
            </label>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setActiveApp(null)} className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" disabled={submittingWork} className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50">
                {submittingWork ? 'Submitting...' : 'Submit for Human Review'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Dispute Modal */}
      {disputeSub && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleDispute} className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-950">Dispute Rejected Submission</h2>
            <p className="text-xs text-slate-600">{disputeSub.taskTitle}</p>
            <textarea
              rows={4}
              required
              minLength={10}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Explain clearly why your submission meets the published review criteria..."
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setDisputeSub(null)} className="px-4 py-2 text-sm text-slate-700 border border-slate-300 rounded-md">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-red-700 rounded-md hover:bg-red-800">
                File Dispute
              </button>
            </div>
          </form>
        </div>
      )}

      <AiAssistantPanel
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        defaultMode={aiMode}
        context={aiContext}
        geminiConfigured={Boolean(config?.geminiConfigured)}
        onInsertSuggestion={
          aiInsertTarget === 'bio'
            ? (text) => setBio(text)
            : aiInsertTarget === 'submission'
              ? (text) => setSubText((prev) => (prev ? `${prev}\n\n${text}` : text))
              : undefined
        }
      />
    </div>
  );
}

function QualificationView({ passedIds, onPassed }: { passedIds: string[]; onPassed: () => Promise<void> }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<number[]>([0, 0, 0]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const active = QUALIFICATIONS.find((q) => q.id === activeId);

  const submitAttempt = async () => {
    if (!active) return;
    try {
      const res = await apiRequest<{ passed: boolean; score: number; total: number }>(
        `/api/worker/qualifications/${active.id}/attempt`,
        { method: 'POST', body: { answers } },
      );
      setFeedback(`Score: ${res.score}/${res.total} — ${res.passed ? 'Passed! Eligible tasks unlocked.' : 'Please review guidelines and retry.'}`);
      if (res.passed) {
        await onPassed();
        setActiveId(null);
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to grade qualification.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Qualifications</h1>
        <p className="text-sm text-slate-600">Short human-reviewed standards checks unlock specialized voice and evaluation tasks.</p>
      </div>

      {feedback && (
        <div className="text-sm bg-slate-900 text-white rounded-lg px-4 py-3">{feedback}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {QUALIFICATIONS.map((qual) => {
          const passed = passedIds.includes(qual.id);
          return (
            <div key={qual.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className={passed ? 'text-emerald-700 font-semibold inline-flex items-center gap-1' : 'text-slate-500'}>
                    {passed && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    {passed ? 'Passed' : 'Not yet taken'}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-950">{qual.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{qual.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveId(qual.id);
                  setAnswers([0, 0, 0]);
                  setFeedback(null);
                }}
                className="w-full py-2 text-xs font-semibold border border-slate-300 rounded-md hover:bg-slate-50"
              >
                {passed ? 'Retake Check' : 'Start Qualification'}
              </button>
            </div>
          );
        })}
      </div>

      {active && (
        <div className="bg-white border border-slate-300 rounded-xl p-6 space-y-5">
          <h2 className="text-lg font-bold text-slate-950">{active.title}</h2>
          {active.questions.map((item, qIdx) => (
            <fieldset key={item.q} className="space-y-2">
              <legend className="text-sm font-semibold text-slate-900">
                {qIdx + 1}. {item.q}
              </legend>
              <div className="space-y-1.5 pl-1">
                {item.options.map((opt, optIdx) => (
                  <label key={opt} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name={`q_${qIdx}`}
                      checked={answers[qIdx] === optIdx}
                      onChange={() => setAnswers((prev) => prev.map((v, i) => (i === qIdx ? optIdx : v)))}
                    />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="flex justify-end gap-3 pt-2 border-t border-slate-200">
            <button type="button" onClick={() => setActiveId(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-md">Cancel</button>
            <button type="button" onClick={submitAttempt} className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800">
              Submit Answers
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
