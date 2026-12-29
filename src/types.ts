export type UserRole = 'worker' | 'company' | 'admin';

export type AccountStatus = 'active' | 'pending_verification' | 'suspended' | 'deleted_requested';

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export type Currency = 'USD';

export type TaskCategory =
  | 'ng_voice_recording'
  | 'ng_translation'
  | 'ai_evaluation'
  | 'ai_text_correction'
  | 'chatbot_testing'
  | 'speech_transcription'
  | 'audio_quality_review'
  | 'data_labelling'
  | 'video_annotation'
  | 'prompt_engineering'
  | 'content_writing'
  | 'content_moderation'
  | 'research_survey'
  | 'software_qa_testing'
  | 'data_entry_ops'
  | 'customer_support';

export type CategoryGroup = 'speech' | 'language' | 'ai_data' | 'remote_jobs';

export type ProjectStatus =
  | 'draft'
  | 'pending_funding'
  | 'pending_moderation'
  | 'published'
  | 'paused'
  | 'completed'
  | 'archived';

export type TaskStatus = 'draft' | 'published' | 'paused' | 'closed' | 'expired';

export type ApplicationStatus =
  | 'pending'
  | 'assigned'
  | 'submitted'
  | 'approved'
  | 'rejected'
  | 'revision_requested'
  | 'withdrawn';

export type SubmissionStatus =
  | 'submitted'
  | 'under_review'
  | 'revision_requested'
  | 'approved'
  | 'rejected'
  | 'disputed';

export type PaymentOrderStatus = 'created' | 'pending' | 'verified' | 'failed' | 'refunded';

export type WithdrawalStatus =
  | 'pending_review'
  | 'approved'
  | 'processing'
  | 'paid_manual'
  | 'rejected'
  | 'cancelled';

export type DisputeStatus = 'open' | 'under_review' | 'resolved_approved' | 'resolved_rejected';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  accountStatus: AccountStatus;
  isDemo: boolean;
  emailVerified: boolean;
  country: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerProfile {
  uid: string;
  headline: string;
  bio: string;
  country: string;
  stateRegion: string;
  languages: string[];
  skills: string[];
  experienceLevel?: 'beginner' | 'intermediate' | 'experienced' | 'specialist';
  yearsExperience?: number;
  qualificationsPassed: string[];
  verificationStatus: VerificationStatus;
  payoutAccountStatus: 'not_configured' | 'pending_review' | 'configured';
  payoutBankName?: string;
  payoutAccountLast4?: string;
  payoutAccountName?: string;
  aiAssistConsent: boolean;
  isDemo: boolean;
  updatedAt: string;
}

export interface VerificationDoc {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  docType: 'registration_certificate' | 'tax_id' | 'authorization_letter' | 'other';
  uploadedAt: string;
}

export interface CompanyProfile {
  uid: string;
  organizationName: string;
  industry: string;
  website: string;
  country: string;
  registrationRef: string;
  description: string;
  verificationStatus: VerificationStatus;
  verificationDocs?: VerificationDoc[];
  billingCurrency: Currency;
  isDemo: boolean;
  updatedAt: string;
}

export interface Project {
  id: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  title: string;
  category: TaskCategory;
  description: string;
  instructions: string;
  reviewCriteria: string;
  dataUsageConsent: string;
  requiredLanguages: string[];
  eligibleCountries: string[];
  currency: Currency;
  budgetTotalMinor: number;
  fundedMinor: number;
  platformFeeMinor: number;
  rewardPerTaskMinor: number;
  targetContributors: number;
  estimatedMinutes: number;
  deadline: string;
  status: ProjectStatus;
  moderationNote?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  projectId: string;
  companyId: string;
  companyName: string;
  companyVerified: boolean;
  title: string;
  summary: string;
  category: TaskCategory;
  payAmountMinor: number;
  currency: Currency;
  estimatedMinutes: number;
  eligibility: string;
  requiredLanguages: string[];
  eligibleCountries: string[];
  instructions: string;
  reviewCriteria: string;
  dataUsageConsent: string;
  deadline: string;
  capacity: number;
  claimedCount: number;
  qualificationRequired?: string;
  status: TaskStatus;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Application {
  id: string;
  taskId: string;
  projectId: string;
  companyId: string;
  workerId: string;
  workerName: string;
  status: ApplicationStatus;
  consentAccepted: boolean;
  consentId?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Submission {
  id: string;
  applicationId: string;
  taskId: string;
  taskTitle: string;
  projectId: string;
  companyId: string;
  workerId: string;
  workerName: string;
  submissionType:
    | 'audio'
    | 'text'
    | 'translation'
    | 'evaluation'
    | 'chatbot_test'
    | 'transcription'
    | 'audio_review';
  textContent?: string;
  structuredData?: Record<string, string | number | boolean>;
  audioMeta?: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    durationSec?: number;
    storagePath: string;
    dataUrlPreview?: string;
  };
  aiVoiceConsent: boolean;
  consentId: string;
  version: number;
  status: SubmissionStatus;
  latestReviewReason?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRecord {
  id: string;
  submissionId: string;
  taskId: string;
  companyId: string;
  reviewerId: string;
  reviewerRole: UserRole;
  decision: 'approved' | 'rejected' | 'revision_requested';
  reason: string;
  isDemo: boolean;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  userId: string;
  taskId?: string;
  consentType: 'data_usage' | 'voice_recording' | 'ai_assistance' | 'platform_terms';
  purpose: string;
  policyVersion: string;
  accepted: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface PaymentOrder {
  id: string;
  companyId: string;
  companyName: string;
  projectId: string;
  projectTitle: string;
  provider: 'stripe' | 'demo_sandbox';
  mode: 'test' | 'live' | 'demo';
  currency: Currency;
  amountMinor: number;
  platformFeeMinor: number;
  netProjectMinor: number;
  idempotencyKey: string;
  providerReference: string;
  providerSessionId?: string;
  status: PaymentOrderStatus;
  isDemo: boolean;
  createdAt: string;
  verifiedAt?: string;
  refundedAt?: string;
  refundReason?: string;
}

export interface TransactionRecord {
  id: string;
  orderId?: string;
  userId: string;
  provider: string;
  providerRef: string;
  type: 'project_funding' | 'platform_fee' | 'worker_payable' | 'withdrawal_payout' | 'refund';
  currency: Currency;
  amountMinor: number;
  status: 'pending' | 'verified' | 'failed' | 'reversed';
  isDemo: boolean;
  createdAt: string;
}

export interface WalletAccount {
  id: string;
  ownerId: string;
  currency: Currency;
  accountType: 'worker_payable' | 'company_funding' | 'platform_fees' | 'pending_withdrawals';
  balanceMinor: number;
  isDemo: boolean;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  journalGroupId: string;
  accountCode: string;
  ownerId: string;
  direction: 'debit' | 'credit';
  currency: Currency;
  amountMinor: number;
  memo: string;
  referenceId?: string;
  isDemo: boolean;
  createdAt: string;
}

export interface WithdrawalRequest {
  id: string;
  workerId: string;
  workerName: string;
  currency: Currency;
  amountMinor: number;
  bankName: string;
  accountLast4: string;
  accountName: string;
  status: WithdrawalStatus;
  payoutMethod: 'manual_bank_transfer' | 'stripe_payout_pending';
  payoutReference?: string;
  reviewNote?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DisputeRecord {
  id: string;
  submissionId: string;
  taskTitle: string;
  workerId: string;
  workerName: string;
  companyId: string;
  reason: string;
  status: DisputeStatus;
  resolutionNote?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'task' | 'review' | 'payment' | 'system' | 'dispute';
  read: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  subject: string;
  message: string;
  category: 'account' | 'task' | 'payment' | 'dispute' | 'abuse' | 'privacy';
  status: SupportTicketStatus;
  adminNote?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MessageItem {
  id: string;
  projectId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  recipientId: string;
  body: string;
  isDemo: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorRole: UserRole | 'system';
  action: string;
  resourceType: string;
  resourceId: string;
  summary: string;
  isDemo: boolean;
  createdAt: string;
}

export interface PlatformConfig {
  platformFeeBps: number;
  minWithdrawalUSDMinor: number;
  stripeConfigured: boolean;
  stripeWebhookConfigured: boolean;
  stripeMode: string;
  firebaseConfigured: boolean;
  geminiConfigured: boolean;
  smtpConfigured: boolean;
  adminProvisioned: boolean;
  payoutMode: 'manual_review';
}

export interface CategoryMeta {
  id: TaskCategory;
  group: CategoryGroup;
  label: string;
  shortLabel: string;
  description: string;
  typicalPayUSD: string;
  typicalMinutes: string;
  submissionKind: Submission['submissionType'];
}

export const CATEGORY_GROUPS: { id: CategoryGroup; label: string }[] = [
  { id: 'speech', label: 'Speech & Audio' },
  { id: 'language', label: 'Language & Writing' },
  { id: 'ai_data', label: 'AI Data & Safety' },
  { id: 'remote_jobs', label: 'Remote Jobs & Operations' },
];

export const TASK_CATEGORIES: CategoryMeta[] = [
  {
    id: 'ng_voice_recording',
    group: 'speech',
    label: 'Multilingual Voice Recording',
    shortLabel: 'Voice Recording',
    description: 'Read natural scripts or conversational prompts in native accents and global languages under quiet acoustic conditions.',
    typicalPayUSD: '$3 – $15',
    typicalMinutes: '10–25 min',
    submissionKind: 'audio',
  },
  {
    id: 'ng_translation',
    group: 'language',
    label: 'Multilingual Translation & Localization',
    shortLabel: 'Translation',
    description: 'Translate everyday, fintech, health, and technical text across world languages with cultural and grammatical accuracy.',
    typicalPayUSD: '$5 – $20',
    typicalMinutes: '15–40 min',
    submissionKind: 'translation',
  },
  {
    id: 'ai_evaluation',
    group: 'ai_data',
    label: 'AI Response Evaluation',
    shortLabel: 'AI Evaluation',
    description: 'Compare two model outputs side by side on helpfulness, factual grounding, safety, and local nuance.',
    typicalPayUSD: '$3 – $12',
    typicalMinutes: '10–20 min',
    submissionKind: 'evaluation',
  },
  {
    id: 'ai_text_correction',
    group: 'language',
    label: 'AI Text Correction',
    shortLabel: 'Text Correction',
    description: 'Edit and refine machine-generated drafts to fix tone, grammar, idioms, and factual precision.',
    typicalPayUSD: '$2.50 – $9',
    typicalMinutes: '8–20 min',
    submissionKind: 'text',
  },
  {
    id: 'chatbot_testing',
    group: 'ai_data',
    label: 'Chatbot Testing',
    shortLabel: 'Chatbot Testing',
    description: 'Run structured multi-turn stress tests on customer-support and educational assistants and log failure modes.',
    typicalPayUSD: '$5 – $15',
    typicalMinutes: '20–35 min',
    submissionKind: 'chatbot_test',
  },
  {
    id: 'speech_transcription',
    group: 'speech',
    label: 'Speech Transcription',
    shortLabel: 'Transcription',
    description: 'Produce verbatim, timestamp-ready transcripts of short regional audio clips including code-switched speech.',
    typicalPayUSD: '$4 – $12',
    typicalMinutes: '15–30 min',
    submissionKind: 'transcription',
  },
  {
    id: 'audio_quality_review',
    group: 'speech',
    label: 'Audio Quality Review',
    shortLabel: 'Audio Review',
    description: 'Audit speech clips for clipping, background noise, pronunciation alignment, and consent compliance.',
    typicalPayUSD: '$2 – $7',
    typicalMinutes: '8–15 min',
    submissionKind: 'audio_review',
  },
  {
    id: 'data_labelling',
    group: 'ai_data',
    label: 'Data Labelling & Annotation',
    shortLabel: 'Data Labelling',
    description: 'Tag text sentiment, intent categories, entities, and structured attributes for machine learning datasets.',
    typicalPayUSD: '$3 – $12',
    typicalMinutes: '15–30 min',
    submissionKind: 'evaluation',
  },
  {
    id: 'video_annotation',
    group: 'ai_data',
    label: 'Video & Image Annotation',
    shortLabel: 'Video Annotation',
    description: 'Classify scenes, caption images, verify object labels, and review visual frames for computer vision models.',
    typicalPayUSD: '$4 – $15',
    typicalMinutes: '15–35 min',
    submissionKind: 'evaluation',
  },
  {
    id: 'prompt_engineering',
    group: 'ai_data',
    label: 'Prompt Writing & Red-Teaming',
    shortLabel: 'Prompt Writing',
    description: 'Create realistic domain prompts, edge cases, and adversarial safety tests to evaluate AI reliability.',
    typicalPayUSD: '$6 – $20',
    typicalMinutes: '20–45 min',
    submissionKind: 'text',
  },
  {
    id: 'content_writing',
    group: 'language',
    label: 'Content Writing & Editing',
    shortLabel: 'Content Writing',
    description: 'Write and edit articles, product descriptions, help guides, and localized editorial copy for global teams.',
    typicalPayUSD: '$8 – $30',
    typicalMinutes: '30–60 min',
    submissionKind: 'text',
  },
  {
    id: 'content_moderation',
    group: 'ai_data',
    label: 'Content Moderation & Safety',
    shortLabel: 'Content Moderation',
    description: 'Review user-generated posts, replies, and flagged conversations against clear platform safety guidelines.',
    typicalPayUSD: '$4 – $14',
    typicalMinutes: '15–30 min',
    submissionKind: 'evaluation',
  },
  {
    id: 'research_survey',
    group: 'remote_jobs',
    label: 'User Research & Surveys',
    shortLabel: 'User Research',
    description: 'Share authentic product feedback, usability impressions, and structured answers for market research studies.',
    typicalPayUSD: '$2.50 – $12',
    typicalMinutes: '10–25 min',
    submissionKind: 'text',
  },
  {
    id: 'software_qa_testing',
    group: 'remote_jobs',
    label: 'Software & App QA Testing',
    shortLabel: 'QA Testing',
    description: 'Test Android, iOS, and web products on real devices, document reproducible bugs, and verify user flows.',
    typicalPayUSD: '$7 – $25',
    typicalMinutes: '20–50 min',
    submissionKind: 'text',
  },
  {
    id: 'data_entry_ops',
    group: 'remote_jobs',
    label: 'Data Entry & Virtual Assistance',
    shortLabel: 'Data Entry',
    description: 'Organize catalogs, verify structured records, clean spreadsheets, and support accurate remote back-office tasks.',
    typicalPayUSD: '$4 – $15',
    typicalMinutes: '20–45 min',
    submissionKind: 'text',
  },
  {
    id: 'customer_support',
    group: 'remote_jobs',
    label: 'Remote Customer Support',
    shortLabel: 'Customer Support',
    description: 'Draft multilingual support replies, triage help-desk tickets, and review service scripts for global brands.',
    typicalPayUSD: '$5 – $18',
    typicalMinutes: '20–40 min',
    submissionKind: 'chatbot_test',
  },
];

export const CATEGORY_MAP: Record<TaskCategory, CategoryMeta> = TASK_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TaskCategory, CategoryMeta>,
);

export function formatMoney(minor: number, currency: Currency = 'USD'): string {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: major % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `$${major.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function humanStatus(status: string): string {
  return status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function sanitizeUrl(url: string | undefined): string {
  if (!url) return '#';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '#';
}
