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
  Building2,
  ClipboardCheck,
  CreditCard,
  Download,
  FolderPlus,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Sparkles,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  CATEGORY_GROUPS,
  CATEGORY_MAP,
  TASK_CATEGORIES,
  formatMoney,
  formatShortDate,
  humanStatus,
  type CompanyProfile,
  type Currency,
  type MessageItem,
  type NotificationItem,
  type PaymentOrder,
  type PlatformConfig,
  type Project,
  type Submission,
  type SupportTicket,
  type TaskCategory,
  type TaskItem,
  type TransactionRecord,
  type UserAccount,
} from '../types.ts';
import { AiAssistantPanel } from './AiAssistantPanel.tsx';

interface CompanyDashboardProps {
  user: UserAccount;
  config: PlatformConfig | null;
  onSignOut: () => void;
  onTasksChanged: () => void;
}

type CompanyTab = 'overview' | 'projects' | 'reviews' | 'billing' | 'messages' | 'organization';

interface CompanyData {
  profile: CompanyProfile | null;
  balances: {
    usdFundingMinor: number;
    isDemo: boolean;
  };
  projects: Project[];
  tasks: TaskItem[];
  submissions: Submission[];
  paymentOrders: PaymentOrder[];
  transactions: TransactionRecord[];
  notifications: NotificationItem[];
  messages: MessageItem[];
  tickets: SupportTicket[];
}

const TEMPLATES: { label: string; category: TaskCategory; title: string; instructions: string; criteria: string }[] = [
  {
    label: 'Multilingual Voice Recording',
    category: 'ng_voice_recording',
    title: 'Global Speech Prompts Collection',
    instructions: 'Record clear indoor speech clips (15–35 sec) matching each provided prompt with no background fan or traffic noise.',
    criteria: 'Natural delivery, intelligible SNR, zero clipping, exact script alignment.',
  },
  {
    label: 'Multilingual Translation & Localization',
    category: 'ng_translation',
    title: 'Multilingual Localization & Tone Check',
    instructions: 'Translate all source sentences into natural target prose while keeping placeholders and currency symbols unchanged.',
    criteria: 'Semantic accuracy, correct diacritics, natural register.',
  },
  {
    label: 'AI Response Evaluation',
    category: 'ai_evaluation',
    title: 'Side-by-Side Response Quality Rubric',
    instructions: 'Compare both candidate model answers on factuality, cultural context, and safety, then provide a concise justification.',
    criteria: 'Evidence-backed scoring and clear rationale.',
  },
  {
    label: 'Data Labelling & Annotation',
    category: 'data_labelling',
    title: 'Sentiment & Intent Text Labelling Batch',
    instructions: 'Assign the most accurate intent label and sentiment tag to each short customer message following the provided taxonomy.',
    criteria: 'Consistent tag accuracy (>= 95%) and zero skipped items.',
  },
  {
    label: 'Prompt Writing & Red-Teaming',
    category: 'prompt_engineering',
    title: 'Domain Prompt & Safety Edge-Case Suite',
    instructions: 'Draft realistic, diverse prompts covering everyday global scenarios to test AI accuracy and safety guardrails.',
    criteria: 'Original prompts, clear expected behaviour, zero duplicate phrasing.',
  },
  {
    label: 'Content Writing & Editing',
    category: 'content_writing',
    title: 'Product Help-Centre Articles & Editing',
    instructions: 'Write clear, plain-English guides structured with concise headings and practical user steps.',
    criteria: 'Accuracy, readability, consistent tone, zero plagiarism.',
  },
  {
    label: 'Content Moderation & Safety',
    category: 'content_moderation',
    title: 'Community Safety & Policy Review Queue',
    instructions: 'Classify each user-submitted message against our harassment, spam, and misinformation policy guide.',
    criteria: 'Accurate policy citations and fair, unbiased decisions.',
  },
  {
    label: 'Software & App QA Testing',
    category: 'software_qa_testing',
    title: 'Android & Web Checkout Flow QA Audit',
    instructions: 'Execute the provided user journey on a real device and report bugs with reproduction steps, device model, and severity.',
    criteria: 'Clear reproducible steps and accurate severity classification.',
  },
  {
    label: 'Data Entry & Virtual Assistance',
    category: 'data_entry_ops',
    title: 'Structured Catalogue Verification & Entry',
    instructions: 'Verify business listings, standardize formatting, and populate missing metadata fields cleanly.',
    criteria: 'Exact field formatting and verified source accuracy.',
  },
];

export function CompanyDashboard({ user, config, onSignOut, onTasksChanged }: CompanyDashboardProps) {
  const [tab, setTab] = useState<CompanyTab>('overview');
  const [data, setData] = useState<CompanyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  // Project form
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('ng_voice_recording');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('');
  const [reviewCriteria, setReviewCriteria] = useState('');
  const [dataUsageConsent, setDataUsageConsent] = useState('Contributors retain privacy opt-out rights. Recordings are stored privately and never shared publicly without consent.');
  const [languages, setLanguages] = useState('English');
  const [countries, setCountries] = useState('Global');
  const [currency] = useState<Currency>('USD');
  const [rewardMajor, setRewardMajor] = useState('12');
  const [targetContributors, setTargetContributors] = useState('20');
  const [estimatedMinutes, setEstimatedMinutes] = useState('15');
  const [deadline, setDeadline] = useState(new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10));
  const [checkoutLink, setCheckoutLink] = useState<{ reference: string; url: string; projectTitle: string } | null>(null);

  // Review state
  const [reviewSub, setReviewSub] = useState<Submission | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'approved' | 'rejected' | 'revision_requested'>('approved');
  const [reviewReason, setReviewReason] = useState('');

  // Organisation form
  const [orgName, setOrgName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [orgCountry, setOrgCountry] = useState('');
  const [regRef, setRegRef] = useState('');
  const [orgDesc, setOrgDesc] = useState('');

  // Messaging
  const [msgText, setMsgText] = useState('');

  // Verification doc upload
  const [docType, setDocType] = useState<'registration_certificate' | 'tax_id' | 'authorization_letter' | 'other'>('registration_certificate');
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Optional AI quality check
  const [aiOpen, setAiOpen] = useState(false);
  const [aiContext, setAiContext] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<CompanyData>('/api/company/dashboard');
      setData(res);
      if (res.profile) {
        setOrgName(res.profile.organizationName);
        setIndustry(res.profile.industry);
        setWebsite(res.profile.website);
        setOrgCountry(res.profile.country);
        setRegRef(res.profile.registrationRef);
        setOrgDesc(res.profile.description);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load company workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const chartData = useMemo(() => {
    if (!data) return [];
    return data.tasks.slice(0, 6).map((t) => ({
      name: t.title.slice(0, 18),
      claimed: t.claimedCount,
      remaining: Math.max(0, t.capacity - t.claimedCount),
    }));
  }, [data]);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/projects', {
        method: 'POST',
        body: {
          title,
          category,
          description,
          instructions,
          reviewCriteria,
          dataUsageConsent,
          requiredLanguages: languages.split(',').map((s) => s.trim()).filter(Boolean),
          eligibleCountries: countries.split(',').map((s) => s.trim()).filter(Boolean),
          currency,
          rewardPerTaskMinor: Math.round(Number(rewardMajor) * 100),
          targetContributors: Number(targetContributors),
          estimatedMinutes: Number(estimatedMinutes),
          deadline: new Date(deadline).toISOString(),
        },
      });
      showToast('Draft project created. Fund it via a verified payment order before publishing.');
      setShowCreate(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create project.');
    }
  };

  const handleFundProject = async (
    project: Project,
    provider: 'stripe' | 'demo_sandbox',
  ) => {
    try {
      const idemKey = `fund_${project.id}_${Date.now()}`;
      const res = await apiRequest<{
        order: PaymentOrder;
        checkout: { configured: boolean; message: string; authorizationUrl?: string };
      }>('/api/payments/orders', {
        method: 'POST',
        body: { projectId: project.id, provider, idempotencyKey: idemKey },
      });

      if (provider === 'demo_sandbox') {
        await apiRequest(`/api/payments/orders/${res.order.id}/verify`, { method: 'POST' });
        showToast('DEMO sandbox funding verified inside isolated DEMO ledger.');
      } else if (!res.checkout.configured) {
        showToast(res.checkout.message);
      } else if (res.checkout.authorizationUrl && /^https?:\/\//i.test(res.checkout.authorizationUrl)) {
        setCheckoutLink({
          reference: res.order.providerReference,
          url: res.checkout.authorizationUrl,
          projectTitle: project.title,
        });
        showToast(`Stripe Checkout ready for order ${res.order.providerReference}.`);
      } else {
        showToast(`Order ${res.order.providerReference} created. ${res.checkout.message}`);
      }
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create funding order.');
    }
  };

  const handleUploadVerificationDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) {
      showToast('Upload a PDF, PNG, or JPEG file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Verification document must be 10 MB or smaller.');
      return;
    }
    setUploadingDoc(true);
    try {
      await apiRequest('/api/company/verification-docs', {
        method: 'POST',
        body: {
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          docType,
        },
      });
      showToast(`Uploaded verification document metadata (${file.name}). Admin review queued.`);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to attach verification document.');
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleExportInvoicesCsv = () => {
    if (!data) return;
    const header = ['Reference', 'Project', 'Provider', 'Mode', 'Status', 'Currency', 'Amount', 'CreatedAt'];
    const rows = data.paymentOrders.map((o) => [
      o.providerReference,
      `"${o.projectTitle.replace(/"/g, '""')}"`,
      o.provider,
      o.mode,
      o.status,
      o.currency,
      (o.amountMinor / 100).toFixed(2),
      o.createdAt,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `humanconnect-invoices-${user.uid}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Invoice CSV downloaded.');
  };

  const handlePublish = async (projectId: string) => {
    try {
      const res = await apiRequest<{ project: Project; message?: string }>(`/api/projects/${projectId}/publish`, {
        method: 'POST',
      });
      showToast(res.message || 'Project published to the marketplace.');
      await loadAll();
      onTasksChanged();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Publish rejected.');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewSub) return;
    try {
      await apiRequest(`/api/submissions/${reviewSub.id}/review`, {
        method: 'POST',
        body: { decision: reviewDecision, reason: reviewReason },
      });
      showToast(
        reviewDecision === 'approved'
          ? 'Submission approved and balanced ledger payout posted.'
          : `Submission marked ${humanStatus(reviewDecision)}.`,
      );
      setReviewSub(null);
      setReviewReason('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Review submission failed.');
    }
  };

  const navItems: { id: CompanyTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Analytics', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects & Tasks', icon: FolderPlus },
    { id: 'reviews', label: 'Review Queue', icon: ClipboardCheck },
    { id: 'billing', label: 'Funding & Invoices', icon: CreditCard },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'organization', label: 'Verification Profile', icon: Building2 },
  ];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 flex flex-col lg:flex-row">
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-200 space-y-1">
          <div className="text-xs font-semibold text-blue-700">
            Company Console{user.isDemo ? ' · DEMO' : ''}
          </div>
          <div className="font-semibold text-slate-950 truncate">{data?.profile?.organizationName || user.displayName}</div>
          <div className="text-xs text-slate-500">
            Verification: {humanStatus(data?.profile?.verificationStatus || 'unverified')}
          </div>
        </div>
        <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible hc-scroll" aria-label="Company sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md whitespace-nowrap min-h-[40px] ${
                  tab === item.id ? 'bg-slate-950 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="hidden lg:block mt-auto p-3 border-t border-slate-200">
          <button type="button" onClick={onSignOut} className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full space-y-6">
        {user.isDemo && (
          <div className="text-xs text-slate-700 bg-white border border-slate-300 rounded-lg px-4 py-2.5">
            <strong>DEMO Organisation:</strong> Not a real verified company. Funding orders use the isolated DEMO sandbox and never charge real cards or banks.
          </div>
        )}

        {toast && (
          <div className="text-sm text-white bg-slate-950 rounded-lg px-4 py-3 flex items-center justify-between gap-4" role="status">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="text-xs text-slate-300 hover:text-white">Dismiss</button>
          </div>
        )}

        {loading && !data ? (
          <div className="h-64 bg-slate-200/70 rounded-xl animate-pulse" />
        ) : data ? (
          <>
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Project Analytics</h1>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('projects');
                      setShowCreate(true);
                    }}
                    className="px-4 py-2 text-sm font-medium text-white bg-slate-950 rounded-md hover:bg-blue-800"
                  >
                    Create Project
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: `Funding Balance USD${user.isDemo ? ' (DEMO)' : ''}`, value: formatMoney(data.balances.usdFundingMinor, 'USD') },
                    { label: 'Active Projects', value: String(data.projects.length) },
                    { label: 'Pending Reviews', value: String(data.submissions.filter((s) => s.status === 'submitted').length) },
                  ].map((kpi) => (
                    <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">{kpi.label}</div>
                      <div className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">{kpi.value}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-sm font-semibold text-slate-950">Task slot utilization</h2>
                  {chartData.length === 0 ? (
                    <p className="text-sm text-slate-500 py-8 text-center">Publish a task to monitor contributor claim velocity.</p>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                          <Tooltip />
                          <Bar dataKey="claimed" stackId="a" fill="#1d4ed8" name="Claimed slots" />
                          <Bar dataKey="remaining" stackId="a" fill="#cbd5e1" name="Open slots" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'projects' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Projects &amp; Task Templates</h1>
                  <button
                    type="button"
                    onClick={() => setShowCreate((v) => !v)}
                    className="px-4 py-2 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800"
                  >
                    {showCreate ? 'Close Form' : 'New Draft Project'}
                  </button>
                </div>

                {showCreate && (
                  <form onSubmit={handleCreateProject} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
                      <span className="text-xs font-semibold text-slate-500 mr-1">Quick templates:</span>
                      {TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => {
                            setCategory(tpl.category);
                            setTitle(tpl.title);
                            setInstructions(tpl.instructions);
                            setReviewCriteria(tpl.criteria);
                          }}
                          className="px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-md"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Project title</label>
                        <input required minLength={4} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                        <select
                          value={category}
                          onChange={(e) => setCategory(e.target.value as TaskCategory)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-violet-600"
                        >
                          {CATEGORY_GROUPS.map((group) => (
                            <optgroup key={group.id} label={group.label}>
                              {TASK_CATEGORIES.filter((c) => c.group === group.id).map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.label}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                      <textarea required rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Contributor instructions</label>
                        <textarea required rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Review criteria</label>
                        <textarea required rows={3} value={reviewCriteria} onChange={(e) => setReviewCriteria(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Data usage consent statement</label>
                      <textarea required rows={2} value={dataUsageConsent} onChange={(e) => setDataUsageConsent(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Pay / task (USD)</label>
                        <input type="number" required min="1" step="0.5" value={rewardMajor} onChange={(e) => setRewardMajor(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Contributors</label>
                        <input type="number" required min="1" max="5000" value={targetContributors} onChange={(e) => setTargetContributors(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Est. min</label>
                        <input type="number" required min="1" value={estimatedMinutes} onChange={(e) => setEstimatedMinutes(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline</label>
                        <input type="date" required value={deadline} onChange={(e) => setDeadline(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Required languages (comma-separated)</label>
                        <input required value={languages} onChange={(e) => setLanguages(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Eligible countries (comma-separated)</label>
                        <input required value={countries} onChange={(e) => setCountries(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                      </div>
                    </div>

                    <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800">
                      Save Draft Project
                    </button>
                  </form>
                )}

                {checkoutLink && (
                  <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm text-blue-950">
                      <span className="font-semibold">Stripe Checkout ready</span> for <span className="font-medium">{checkoutLink.projectTitle}</span> (ref <span className="font-mono text-xs">{checkoutLink.reference}</span>).
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={checkoutLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
                      >
                        Open Stripe Checkout
                      </a>
                      <button
                        type="button"
                        onClick={() => setCheckoutLink(null)}
                        className="px-3 py-2 text-xs font-medium text-blue-900 border border-blue-200 rounded-md hover:bg-blue-100"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {data.projects.map((p) => {
                    const fundedEnough = p.fundedMinor >= p.budgetTotalMinor;
                    const linkedTask = data.tasks.find((t) => t.projectId === p.id);
                    const claimed = linkedTask?.claimedCount || 0;
                    const capacity = linkedTask?.capacity || p.targetContributors;
                    const claimPct = capacity > 0 ? Math.min(100, Math.round((claimed / capacity) * 100)) : 0;
                    const fundPct = p.budgetTotalMinor > 0 ? Math.min(100, Math.round((p.fundedMinor / p.budgetTotalMinor) * 100)) : 0;
                    const approvedCount = data.submissions.filter((s) => s.projectId === p.id && s.status === 'approved').length;
                    return (
                      <article key={p.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="text-xs text-slate-500">
                              {CATEGORY_MAP[p.category]?.shortLabel} · {humanStatus(p.status)} · Due {formatShortDate(p.deadline)}
                            </div>
                            <h2 className="text-lg font-bold text-slate-950">{p.title}</h2>
                            <div className="text-xs text-slate-500">
                              Languages: {p.requiredLanguages.join(', ')} · {approvedCount} approved
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="text-sm font-bold text-slate-950">{formatMoney(p.fundedMinor, p.currency)} / {formatMoney(p.budgetTotalMinor, p.currency)}</div>
                            <div className="text-xs text-slate-500">Funded (incl. fee)</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div className="space-y-1">
                            <div className="flex justify-between text-slate-600">
                              <span>Funding progress</span>
                              <span className="font-mono tabular-nums">{fundPct}%</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-[#0B1426] transition-all" style={{ width: `${fundPct}%` }} />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-slate-600">
                              <span>Contributor slots ({claimed}/{capacity})</span>
                              <span className="font-mono tabular-nums">{claimPct}%</span>
                            </div>
                            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-violet-600 transition-all" style={{ width: `${claimPct}%` }} />
                            </div>
                          </div>
                        </div>

                        {p.moderationNote && (
                          <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-2.5">
                            <strong>Moderation note:</strong> {p.moderationNote}
                          </p>
                        )}

                        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                          {!fundedEnough && p.isDemo && (
                            <button
                              type="button"
                              onClick={() => handleFundProject(p, 'demo_sandbox')}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-violet-700 rounded-md hover:bg-violet-800"
                            >
                              Fund via DEMO Sandbox
                            </button>
                          )}
                          {!fundedEnough && !p.isDemo && (
                            <button
                              type="button"
                              onClick={() => handleFundProject(p, 'stripe')}
                              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800"
                            >
                              Pay with Stripe ({config?.stripeMode || 'test'} · USD)
                            </button>
                          )}
                          {p.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => handlePublish(p.id)}
                              className="px-3.5 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-md hover:bg-slate-50"
                            >
                              Publish Task
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'reviews' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Submission Review Queue</h1>
                {data.submissions.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                    No contributor submissions received yet.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.submissions.map((s) => (
                      <article key={s.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="text-xs text-slate-500">{s.workerName} · v{s.version} · {formatShortDate(s.updatedAt)}</div>
                            <h2 className="font-bold text-slate-950 mt-0.5">{s.taskTitle}</h2>
                          </div>
                          <span className="text-xs font-semibold text-slate-800">{humanStatus(s.status)}</span>
                        </div>
                        {s.textContent && (
                          <div className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3.5 whitespace-pre-wrap">
                            {s.textContent}
                          </div>
                        )}
                        {s.audioMeta && (
                          <div className="space-y-2">
                            <div className="text-xs font-mono text-slate-600">{s.audioMeta.fileName} ({(s.audioMeta.sizeBytes / 1024).toFixed(0)} KB)</div>
                            {s.audioMeta.dataUrlPreview && <audio controls src={s.audioMeta.dataUrlPreview} className="w-full h-9" />}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                          {s.status !== 'approved' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewSub(s);
                                  setReviewDecision('approved');
                                  setReviewReason('Meets published instructions and review criteria.');
                                }}
                                className="px-3 py-2 text-xs font-semibold text-white bg-slate-950 rounded-md hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewSub(s);
                                  setReviewDecision('revision_requested');
                                  setReviewReason('');
                                }}
                                className="px-3 py-2 text-xs font-medium text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50"
                              >
                                Request Revision
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewSub(s);
                                  setReviewDecision('rejected');
                                  setReviewReason('');
                                }}
                                className="px-3 py-2 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {s.textContent && (
                            <button
                              type="button"
                              onClick={() => {
                                setAiContext(s.textContent || '');
                                setAiOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-violet-800 bg-violet-50 border border-violet-200 rounded-md hover:bg-violet-100"
                            >
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              Advisory AI Feedback
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {tab === 'billing' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Payment Orders &amp; Invoices</h1>
                  {data.paymentOrders.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportInvoicesCsv}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 border border-slate-300 bg-white rounded-md hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      Download CSV Invoice Log
                    </button>
                  )}
                </div>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="py-3 px-5 font-semibold">Reference</th>
                        <th className="py-3 px-4 font-semibold">Project</th>
                        <th className="py-3 px-4 font-semibold">Provider / Mode</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-5 font-semibold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.paymentOrders.length === 0 ? (
                        <tr><td colSpan={5} className="p-8 text-center text-slate-500">No funding orders recorded yet.</td></tr>
                      ) : (
                        data.paymentOrders.map((o) => (
                          <tr key={o.id}>
                            <td className="py-3.5 px-5 font-mono text-slate-800">{o.providerReference}</td>
                            <td className="py-3.5 px-4 text-slate-700">{o.projectTitle}</td>
                            <td className="py-3.5 px-4 text-slate-600">{o.provider} · {o.mode}</td>
                            <td className="py-3.5 px-4 font-medium text-slate-900">{humanStatus(o.status)}</td>
                            <td className="py-3.5 px-5 text-right font-mono font-semibold tabular-nums">{formatMoney(o.amountMinor, o.currency)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'messages' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Contributor Messages</h1>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const firstSub = data.submissions[0];
                    if (!firstSub || !msgText.trim()) return;
                    await apiRequest('/api/messages', {
                      method: 'POST',
                      body: { projectId: firstSub.projectId, recipientId: firstSub.workerId, body: msgText },
                    });
                    setMsgText('');
                    showToast('Message sent to contributor.');
                    await loadAll();
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex gap-3"
                >
                  <input
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Send a clarification note to active contributors..."
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                  <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800">
                    Send
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {data.messages.map((m) => (
                    <div key={m.id} className="p-5 space-y-1">
                      <div className="text-xs text-slate-500">{m.senderName} · {formatShortDate(m.createdAt)}</div>
                      <p className="text-sm text-slate-800">{m.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'organization' && (
              <div className="space-y-6 max-w-2xl">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      await apiRequest('/api/company/profile', {
                        method: 'PATCH',
                        body: {
                          organizationName: orgName,
                          industry,
                          website,
                          country: orgCountry,
                          registrationRef: regRef,
                          description: orgDesc,
                          billingCurrency: currency,
                          submitForVerification: true,
                        },
                      });
                      showToast('Organisation profile updated and queued for verification.');
                      await loadAll();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Update failed.');
                    }
                  }}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Organisation Profile &amp; Verification</h1>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Organisation name</label>
                    <input required value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                      <input value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                      <input required value={orgCountry} onChange={(e) => setOrgCountry(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
                      <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Registration reference (e.g. CAC / EIN)</label>
                      <input value={regRef} onChange={(e) => setRegRef(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Organisation description</label>
                    <textarea rows={3} value={orgDesc} onChange={(e) => setOrgDesc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md" />
                  </div>
                  <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-violet-700">
                    Save &amp; Request Verification
                  </button>
                </form>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-950">Verification Documents (Private Storage)</h2>
                    <p className="text-xs text-slate-500 mt-1">
                      Attach business registration or tax documents (PDF, PNG, or JPEG up to 10 MB). Stored under private admin-only verification paths.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <select
                      value={docType}
                      onChange={(e) => setDocType(e.target.value as typeof docType)}
                      className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value="registration_certificate">Registration Certificate (CAC/Inc)</option>
                      <option value="tax_id">Tax Identification</option>
                      <option value="authorization_letter">Authorization Letter</option>
                      <option value="other">Other Supporting Document</option>
                    </select>
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-violet-700 rounded-md hover:bg-violet-800 cursor-pointer">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      {uploadingDoc ? 'Uploading...' : 'Attach Document'}
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                        onChange={handleUploadVerificationDoc}
                        disabled={uploadingDoc}
                        className="sr-only"
                      />
                    </label>
                  </div>
                  {data.profile?.verificationDocs && data.profile.verificationDocs.length > 0 && (
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                      {data.profile.verificationDocs.map((doc) => (
                        <div key={doc.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                          <div>
                            <div className="font-medium text-slate-900">{doc.fileName}</div>
                            <div className="text-slate-500">{humanStatus(doc.docType)} · {(doc.sizeBytes / 1024).toFixed(0)} KB</div>
                          </div>
                          <span className="font-mono text-slate-400">{formatShortDate(doc.uploadedAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        ) : null}
      </main>

      {reviewSub && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReview} className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-950">Human Review Decision</h2>
            <p className="text-xs text-slate-600">{reviewSub.taskTitle} · {reviewSub.workerName}</p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Decision</label>
              <select
                value={reviewDecision}
                onChange={(e) => setReviewDecision(e.target.value as typeof reviewDecision)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="approved">Approve (posts payable ledger entry)</option>
                <option value="revision_requested">Request revision</option>
                <option value="rejected">Reject with reason (worker may dispute)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Explanation</label>
              <textarea
                rows={4}
                required
                minLength={4}
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
                placeholder="Reference the specific review criteria..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setReviewSub(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-md">Cancel</button>
              <button type="submit" className="px-5 py-2 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800">
                Confirm Decision
              </button>
            </div>
          </form>
        </div>
      )}

      <AiAssistantPanel
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        defaultMode="quality_feedback"
        context={aiContext}
        geminiConfigured={Boolean(config?.geminiConfigured)}
      />
    </div>
  );
}
