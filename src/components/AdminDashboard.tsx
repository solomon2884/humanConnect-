import { useCallback, useEffect, useState } from 'react';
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
  AlertTriangle,
  Building2,
  ClipboardList,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import {
  formatMoney,
  formatShortDate,
  humanStatus,
  type AuditLog,
  type CompanyProfile,
  type ConsentRecord,
  type DisputeRecord,
  type LedgerEntry,
  type PaymentOrder,
  type PlatformConfig,
  type Project,
  type Submission,
  type SupportTicket,
  type TaskItem,
  type TransactionRecord,
  type UserAccount,
  type WithdrawalRequest,
  type WorkerProfile,
} from '../types.ts';

interface AdminDashboardProps {
  user: UserAccount;
  onSignOut: () => void;
  onConfigUpdated: (cfg: PlatformConfig) => void;
}

type AdminTab =
  | 'overview'
  | 'verifications'
  | 'moderation'
  | 'submissions'
  | 'payouts'
  | 'disputes'
  | 'ledger'
  | 'audit'
  | 'config';

interface AdminOverviewData {
  config: PlatformConfig;
  fees: {
    realUSDMinor: number;
    demoUSDMinor: number;
  };
  users: UserAccount[];
  workerProfiles: WorkerProfile[];
  companyProfiles: CompanyProfile[];
  projects: Project[];
  tasks: TaskItem[];
  submissions: Submission[];
  disputes: DisputeRecord[];
  withdrawals: WithdrawalRequest[];
  paymentOrders: PaymentOrder[];
  transactions: TransactionRecord[];
  ledgerEntries: LedgerEntry[];
  tickets: SupportTicket[];
  consents: ConsentRecord[];
  auditLogs: AuditLog[];
}

export function AdminDashboard({ user, onSignOut, onConfigUpdated }: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [feePctInput, setFeePctInput] = useState('10');
  const [minUSDInput, setMinUSDInput] = useState('25');
  const [payoutRefMap, setPayoutRefMap] = useState<Record<string, string>>({});
  const [subStatusFilter, setSubStatusFilter] = useState<string>('all');
  const [modNoteMap, setModNoteMap] = useState<Record<string, string>>({});
  const [refundReasonMap, setRefundReasonMap] = useState<Record<string, string>>({});

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 5000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverviewData>('/api/admin/overview');
      setData(res);
      setFeePctInput(String(res.config.platformFeeBps / 100));
      setMinUSDInput(String(res.config.minWithdrawalUSDMinor / 100));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Analytics', icon: LayoutDashboard },
    { id: 'verifications', label: 'Users & Companies', icon: Building2 },
    { id: 'moderation', label: 'Projects & Tasks', icon: ShieldCheck },
    { id: 'submissions', label: 'Submissions', icon: ClipboardList },
    { id: 'payouts', label: 'Withdrawals & Payouts', icon: Landmark },
    { id: 'disputes', label: 'Disputes & Tickets', icon: AlertTriangle },
    { id: 'ledger', label: 'Orders, Refunds & Ledger', icon: FileText },
    { id: 'audit', label: 'Audit & Consents', icon: ScrollText },
    { id: 'config', label: 'Configuration', icon: Settings },
  ];

  const statsChart = data
    ? [
        { label: 'Users', count: data.users.length },
        { label: 'Projects', count: data.projects.length },
        { label: 'Tasks', count: data.tasks.length },
        { label: 'Submissions', count: data.submissions.length },
        { label: 'Disputes', count: data.disputes.length },
        { label: 'Tickets', count: data.tickets.length },
      ]
    : [];

  return (
    <div className="min-h-[calc(100vh-64px)] bg-slate-50 flex flex-col lg:flex-row">
      <aside className="lg:w-64 shrink-0 bg-slate-950 text-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-800 space-y-1">
          <div className="text-xs font-semibold text-blue-300">Admin Console</div>
          <div className="font-semibold text-white truncate">{user.displayName}</div>
          <div className="text-xs text-slate-400 truncate">{user.email}</div>
        </div>
        <nav className="p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible hc-scroll">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md whitespace-nowrap min-h-[40px] ${
                  tab === item.id ? 'bg-violet-700 text-white' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="hidden lg:block mt-auto p-3 border-t border-slate-800">
          <button type="button" onClick={onSignOut} className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 rounded-md">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full space-y-6">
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
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Platform Overview</h1>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { label: 'Real Platform Fees (USD)', value: formatMoney(data.fees.realUSDMinor, 'USD') },
                    { label: 'DEMO Fees Isolated (USD)', value: formatMoney(data.fees.demoUSDMinor, 'USD') },
                    { label: 'Pending Withdrawals', value: String(data.withdrawals.filter((w) => w.status === 'pending_review').length) },
                  ].map((k) => (
                    <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-5">
                      <div className="text-xs text-slate-500">{k.label}</div>
                      <div className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">{k.value}</div>
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-sm font-semibold text-slate-950">Records across collections</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statsChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#0f172a" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {tab === 'verifications' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Users &amp; Company Verification</h1>
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">Company Verification Queue</div>
                  <div className="divide-y divide-slate-200">
                    {data.companyProfiles.map((c) => (
                      <div key={c.uid} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-semibold text-slate-950">
                            {c.organizationName} {c.isDemo ? '· DEMO' : ''}
                          </div>
                          <div className="text-xs text-slate-500">
                            {c.country} · Ref: {c.registrationRef || 'None'} · Status: {humanStatus(c.verificationStatus)}
                          </div>
                          {c.verificationDocs && c.verificationDocs.length > 0 && (
                            <div className="text-[11px] text-slate-600 pt-1 space-y-0.5">
                              {c.verificationDocs.map((doc) => (
                                <div key={doc.id} className="font-mono">
                                  Doc: {doc.fileName} ({humanStatus(doc.docType)}, {(doc.sizeBytes / 1024).toFixed(0)} KB)
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex gap-2 shrink-0">
                          {(['verified', 'rejected'] as const).map((status) => (
                            <button
                              key={status}
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/admin/companies/${c.uid}/verify`, {
                                  method: 'PATCH',
                                  body: { status },
                                });
                                showToast(`Company marked ${status}.`);
                                await loadAll();
                              }}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${
                                status === 'verified'
                                  ? 'bg-slate-950 text-white border-slate-950 hover:bg-blue-800'
                                  : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                              }`}
                            >
                              {status === 'verified' ? 'Verify' : 'Reject'}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950 flex items-center gap-2">
                    <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    Registered Accounts ({data.users.length})
                  </div>
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-3 px-5 font-semibold">Name</th>
                        <th className="py-3 px-4 font-semibold">Email</th>
                        <th className="py-3 px-4 font-semibold">Role</th>
                        <th className="py-3 px-4 font-semibold">Mode</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.users.map((u) => {
                        const isSelf = u.uid === user.uid;
                        const isSuspended = u.accountStatus === 'suspended';
                        return (
                          <tr key={u.uid}>
                            <td className="py-3 px-5 font-medium text-slate-900">{u.displayName}</td>
                            <td className="py-3 px-4 text-slate-600">{u.email}</td>
                            <td className="py-3 px-4 font-semibold text-slate-800">{humanStatus(u.role)}</td>
                            <td className="py-3 px-4 text-slate-500">{u.isDemo ? 'DEMO' : 'Standard'}</td>
                            <td className="py-3 px-4 text-slate-700">{humanStatus(u.accountStatus)}</td>
                            <td className="py-3 px-5 text-right">
                              {!isSelf && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await apiRequest(`/api/admin/users/${u.uid}/status`, {
                                        method: 'PATCH',
                                        body: {
                                          status: isSuspended ? 'active' : 'suspended',
                                          reason: isSuspended ? 'Reactivated by administrator.' : 'Suspended pending compliance review.',
                                        },
                                      });
                                      showToast(`Account ${isSuspended ? 'reactivated' : 'suspended'}.`);
                                      await loadAll();
                                    } catch (err) {
                                      showToast(err instanceof Error ? err.message : 'Unable to update account status.');
                                    }
                                  }}
                                  className={`px-2.5 py-1 text-[11px] font-semibold rounded border ${
                                    isSuspended
                                      ? 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                                      : 'border-red-200 text-red-700 hover:bg-red-50'
                                  }`}
                                >
                                  {isSuspended ? 'Reactivate' : 'Suspend'}
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              </div>
            )}

            {tab === 'moderation' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Project Moderation &amp; Tasks</h1>
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {data.projects.map((p) => (
                    <div key={p.id} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="font-semibold text-slate-950">{p.title}</div>
                          <div className="text-xs text-slate-500">
                            {p.companyName} · {humanStatus(p.status)} · Funded {formatMoney(p.fundedMinor, p.currency)} / {formatMoney(p.budgetTotalMinor, p.currency)}
                          </div>
                          {p.moderationNote && (
                            <div className="text-xs text-slate-600">Last note: {p.moderationNote}</div>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                        <input
                          type="text"
                          placeholder="Moderation note / reason..."
                          value={modNoteMap[p.id] || ''}
                          onChange={(e) => setModNoteMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                        />
                        {p.status !== 'published' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/admin/projects/${p.id}/moderate`, {
                                  method: 'PATCH',
                                  body: { decision: 'approve', note: modNoteMap[p.id] || 'Approved for marketplace publication.' },
                                });
                                showToast('Project approved and published.');
                                await loadAll();
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Unable to approve project.');
                              }
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-950 rounded-md hover:bg-violet-700"
                          >
                            Approve &amp; Publish
                          </button>
                        )}
                        {p.status === 'published' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/admin/projects/${p.id}/moderate`, {
                                  method: 'PATCH',
                                  body: { decision: 'pause', note: modNoteMap[p.id] || 'Paused for quality/compliance check.' },
                                });
                                showToast('Project paused.');
                                await loadAll();
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Unable to pause project.');
                              }
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50"
                          >
                            Pause
                          </button>
                        )}
                        {p.status !== 'archived' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRequest(`/api/admin/projects/${p.id}/moderate`, {
                                  method: 'PATCH',
                                  body: { decision: 'reject', note: modNoteMap[p.id] || 'Rejected during admin moderation review.' },
                                });
                                showToast('Project rejected and closed.');
                                await loadAll();
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Unable to reject project.');
                              }
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'submissions' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Task Submissions Oversight</h1>
                  <select
                    value={subStatusFilter}
                    onChange={(e) => setSubStatusFilter(e.target.value)}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="all">All statuses</option>
                    <option value="submitted">Submitted</option>
                    <option value="revision_requested">Revision requested</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="disputed">Disputed</option>
                  </select>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Task</th>
                        <th className="py-3 px-4 font-semibold">Worker</th>
                        <th className="py-3 px-4 font-semibold">Type</th>
                        <th className="py-3 px-4 font-semibold">Status</th>
                        <th className="py-3 px-4 font-semibold">Mode</th>
                        <th className="py-3 px-4 font-semibold text-right">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.submissions
                        .filter((s) => subStatusFilter === 'all' || s.status === subStatusFilter)
                        .map((s) => (
                          <tr key={s.id}>
                            <td className="py-3 px-4 font-medium text-slate-900">{s.taskTitle} (v{s.version})</td>
                            <td className="py-3 px-4 text-slate-700">{s.workerName}</td>
                            <td className="py-3 px-4 text-slate-600">{humanStatus(s.submissionType)}</td>
                            <td className="py-3 px-4 font-semibold text-slate-800">{humanStatus(s.status)}</td>
                            <td className="py-3 px-4 text-slate-500">{s.isDemo ? 'DEMO' : 'Standard'}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">{formatShortDate(s.updatedAt)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'payouts' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Withdrawal Approvals &amp; Manual Payouts</h1>
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {data.withdrawals.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">No withdrawal requests in queue.</div>
                  ) : (
                    data.withdrawals.map((w) => (
                      <div key={w.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="font-semibold text-slate-950">
                              {w.workerName} · {formatMoney(w.amountMinor, w.currency)} {w.isDemo ? '(DEMO)' : ''}
                            </div>
                            <div className="text-xs text-slate-500">
                              {w.bankName} · ••••{w.accountLast4} · Status: {humanStatus(w.status)}
                              {w.payoutReference ? ` · Ref: ${w.payoutReference}` : ''}
                            </div>
                          </div>
                        </div>
                        {w.status !== 'paid_manual' && w.status !== 'rejected' && (
                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                            <input
                              type="text"
                              placeholder="Bank transfer reference..."
                              value={payoutRefMap[w.id] || ''}
                              onChange={(e) => setPayoutRefMap((prev) => ({ ...prev, [w.id]: e.target.value }))}
                              className="px-3 py-1.5 text-xs border border-slate-300 rounded-md font-mono"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/admin/withdrawals/${w.id}`, {
                                  method: 'PATCH',
                                  body: { status: 'paid_manual', payoutReference: payoutRefMap[w.id] || 'MANUAL_REF', reviewNote: 'Settled via manual bank transfer.' },
                                });
                                showToast('Marked paid via manual transfer.');
                                await loadAll();
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800"
                            >
                              Mark Paid (Manual)
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiRequest(`/api/admin/withdrawals/${w.id}`, {
                                  method: 'PATCH',
                                  body: { status: 'rejected', reviewNote: 'Returned to worker payable balance.' },
                                });
                                showToast('Withdrawal rejected and funds restored.');
                                await loadAll();
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                            >
                              Reject &amp; Restore
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === 'disputes' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Disputes &amp; Support / Abuse Reports</h1>
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  <div className="px-5 py-4 text-sm font-semibold text-slate-950">Disputes</div>
                  {data.disputes.map((d) => (
                    <div key={d.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-950 text-sm">{d.taskTitle} · {humanStatus(d.status)}</div>
                        <p className="text-xs text-slate-600">{d.reason}</p>
                      </div>
                      {d.status === 'open' && (
                        <div className="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/disputes/${d.id}`, {
                                method: 'PATCH',
                                body: { status: 'resolved_approved', resolutionNote: 'Dispute upheld on human review.' },
                              });
                              showToast('Dispute resolved (upheld).');
                              await loadAll();
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-950 rounded-md"
                          >
                            Uphold
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/disputes/${d.id}`, {
                                method: 'PATCH',
                                body: { status: 'resolved_rejected', resolutionNote: 'Original rejection upheld.' },
                              });
                              showToast('Dispute resolved (rejected).');
                              await loadAll();
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-md"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  <div className="px-5 py-4 text-sm font-semibold text-slate-950">Support &amp; Abuse Tickets</div>
                  {data.tickets.map((t) => (
                    <div key={t.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-950 text-sm">{t.subject}</div>
                        <p className="text-xs text-slate-600">{t.message}</p>
                        <div className="text-xs text-slate-400">{t.userName} · {t.category} · {humanStatus(t.status)}</div>
                      </div>
                      {t.status !== 'resolved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/tickets/${t.id}`, {
                              method: 'PATCH',
                              body: { status: 'resolved', adminNote: 'Reviewed by platform operations.' },
                            });
                            showToast('Ticket marked resolved.');
                            await loadAll();
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-slate-900 border border-slate-300 rounded-md shrink-0"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'ledger' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Payment Orders, Refunds &amp; Double-Entry Ledger</h1>

                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">
                    Payment Orders &amp; Refund Management ({data.paymentOrders.length})
                  </div>
                  {data.paymentOrders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">No payment orders recorded yet.</div>
                  ) : (
                    <div className="divide-y divide-slate-200">
                      {data.paymentOrders.map((o) => (
                        <div key={o.id} className="p-5 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="font-mono text-xs font-semibold text-slate-900">
                                {o.providerReference} · {o.provider} ({o.mode}) {o.isDemo ? '· DEMO' : ''}
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                {o.companyName} — {o.projectTitle} · Status: <strong>{humanStatus(o.status)}</strong>
                              </div>
                              {o.refundReason && (
                                <div className="text-xs text-red-700 mt-0.5">Refund note: {o.refundReason}</div>
                              )}
                            </div>
                            <div className="font-mono font-bold text-slate-950 tabular-nums">
                              {formatMoney(o.amountMinor, o.currency)}
                            </div>
                          </div>
                          {o.status === 'verified' && (
                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                              <input
                                type="text"
                                placeholder="Refund reason (min 6 chars)..."
                                value={refundReasonMap[o.id] || ''}
                                onChange={(e) => setRefundReasonMap((prev) => ({ ...prev, [o.id]: e.target.value }))}
                                className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await apiRequest(`/api/admin/payment-orders/${o.id}/refund`, {
                                      method: 'POST',
                                      body: { reason: refundReasonMap[o.id] || 'Approved refund reversal recorded by admin.' },
                                    });
                                    showToast('Refund reversal posted to double-entry ledger.');
                                    await loadAll();
                                  } catch (err) {
                                    showToast(err instanceof Error ? err.message : 'Unable to process refund.');
                                  }
                                }}
                                className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded-md hover:bg-red-50"
                              >
                                Process Refund Reversal
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">Double-Entry Ledger</div>
                  <table className="w-full text-left text-xs min-w-[700px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Journal</th>
                        <th className="py-3 px-4 font-semibold">Account</th>
                        <th className="py-3 px-4 font-semibold">Dir</th>
                        <th className="py-3 px-4 font-semibold">Mode</th>
                        <th className="py-3 px-4 font-semibold text-right">Amount</th>
                        <th className="py-3 px-4 font-semibold">Memo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.ledgerEntries.map((l) => (
                        <tr key={l.id}>
                          <td className="py-2.5 px-4 font-mono text-slate-500">{l.journalGroupId}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-800">{l.accountCode}</td>
                          <td className="py-2.5 px-4 uppercase font-semibold">{l.direction}</td>
                          <td className="py-2.5 px-4 text-slate-500">{l.isDemo ? 'DEMO' : 'REAL'}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">{formatMoney(l.amountMinor, l.currency)}</td>
                          <td className="py-2.5 px-4 text-slate-600">{l.memo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'audit' && (
              <div className="space-y-6">
                <h1 className="font-display text-2xl font-bold text-slate-950 tracking-tight">Audit Logs &amp; Consent Records</h1>
                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[680px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Time</th>
                        <th className="py-3 px-4 font-semibold">Actor</th>
                        <th className="py-3 px-4 font-semibold">Action</th>
                        <th className="py-3 px-4 font-semibold">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {data.auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">{formatShortDate(log.createdAt)}</td>
                          <td className="py-2.5 px-4 text-slate-700">{log.actorRole}</td>
                          <td className="py-2.5 px-4 font-mono text-slate-900">{log.action}</td>
                          <td className="py-2.5 px-4 text-slate-600">{log.summary}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-950">Consent Records ({data.consents.length})</div>
                  <div className="divide-y divide-slate-200">
                    {data.consents.map((c) => (
                      <div key={c.id} className="p-4 text-xs flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-semibold text-slate-900">{humanStatus(c.consentType)}</span> · {c.purpose}
                        </div>
                        <span className="font-mono text-slate-500">{c.policyVersion} · {formatShortDate(c.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'config' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    try {
                      const res = await apiRequest<{ config: PlatformConfig }>('/api/admin/config', {
                        method: 'PATCH',
                        body: {
                          platformFeeBps: Math.round(Number(feePctInput) * 100),
                          minWithdrawalUSDMinor: Math.round(Number(minUSDInput) * 100),
                        },
                      });
                      onConfigUpdated(res.config);
                      showToast('Platform economics updated.');
                      await loadAll();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : 'Unable to save settings.');
                    }
                  }}
                  className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <h2 className="text-base font-bold text-slate-950">Fees &amp; Withdrawal Limits</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Platform fee (%)</label>
                    <input type="number" step="0.5" min="0" max="30" value={feePctInput} onChange={(e) => setFeePctInput(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Min Withdrawal (USD)</label>
                    <input type="number" min="5" value={minUSDInput} onChange={(e) => setMinUSDInput(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono" />
                  </div>
                  <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-950 rounded-md hover:bg-blue-800">
                    Save Configuration
                  </button>
                </form>

                <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-sm">
                  <h2 className="text-base font-bold text-slate-950">Integration Readiness</h2>
                  <div className="divide-y divide-slate-200">
                    {[
                      ['Firebase Auth / Firestore', data.config.firebaseConfigured ? 'Configured' : 'Pending setup'],
                      [`Stripe Checkout (${data.config.stripeMode})`, data.config.stripeConfigured ? 'Configured (USD)' : 'Disabled — set STRIPE_SECRET_KEY'],
                      ['Stripe Webhook Signature', data.config.stripeWebhookConfigured ? 'Configured' : 'Disabled — set STRIPE_WEBHOOK_SECRET'],
                      ['Email (SMTP Verification/Reset)', data.config.smtpConfigured ? 'Configured' : 'Disabled — set SMTP_HOST / SMTP_FROM'],
                      ['Gemini AI Assistant (6 modes)', data.config.geminiConfigured ? 'Configured' : 'Disabled — set GEMINI_API_KEY'],
                      ['Payout Transfer Mode', 'Manual admin-reviewed USD payout'],
                    ].map(([k, v]) => (
                      <div key={k} className="py-3 flex items-center justify-between gap-4">
                        <span className="text-slate-600">{k}</span>
                        <span className="font-mono text-xs text-slate-900 text-right">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}
