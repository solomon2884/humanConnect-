import crypto from 'crypto';
import type {
  Application,
  AuditLog,
  CompanyProfile,
  ConsentRecord,
  Currency,
  DisputeRecord,
  LedgerEntry,
  MessageItem,
  NotificationItem,
  PaymentOrder,
  PlatformConfig,
  Project,
  ReviewRecord,
  Submission,
  SupportTicket,
  TaskItem,
  TransactionRecord,
  UserAccount,
  UserRole,
  WalletAccount,
  WithdrawalRequest,
  WorkerProfile,
} from '../src/types.ts';

export interface StoredCredential {
  uid: string;
  email: string;
  passwordHash: string;
  salt: string;
}

export interface SessionPayload {
  uid: string;
  role: UserRole;
  email: string;
  iat: number;
  exp: number;
}

export interface OneTimeTokenRecord {
  id: string;
  uid: string;
  email: string;
  tokenHash: string;
  purpose: 'email_verification' | 'password_reset';
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

const SESSION_SECRET =
  process.env.SESSION_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function signSessionToken(user: Pick<UserAccount, 'uid' | 'role' | 'email'>): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    uid: user.uid,
    role: user.role,
    email: user.email,
    iat: now,
    exp: now + 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigA = Buffer.from(signature);
  const sigB = Buffer.from(expected);
  if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function hashOneTimeToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOneTimeToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(24).toString('hex');
  return { rawToken, tokenHash: hashOneTimeToken(rawToken) };
}

const nowIso = () => new Date().toISOString();
const plusDaysIso = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();
const minusDaysIso = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

class DataStore {
  users = new Map<string, UserAccount>();
  credentials = new Map<string, StoredCredential>();
  workerProfiles = new Map<string, WorkerProfile>();
  companyProfiles = new Map<string, CompanyProfile>();
  projects = new Map<string, Project>();
  tasks = new Map<string, TaskItem>();
  applications = new Map<string, Application>();
  submissions = new Map<string, Submission>();
  reviews = new Map<string, ReviewRecord>();
  consentRecords = new Map<string, ConsentRecord>();
  paymentOrders = new Map<string, PaymentOrder>();
  transactions = new Map<string, TransactionRecord>();
  wallets = new Map<string, WalletAccount>();
  ledgerEntries = new Map<string, LedgerEntry>();
  withdrawalRequests = new Map<string, WithdrawalRequest>();
  disputes = new Map<string, DisputeRecord>();
  notifications = new Map<string, NotificationItem>();
  supportTickets = new Map<string, SupportTicket>();
  messages = new Map<string, MessageItem>();
  auditLogs = new Map<string, AuditLog>();
  processedIdempotencyKeys = new Set<string>();
  processedWebhookRefs = new Set<string>();
  emailVerificationTokens = new Map<string, OneTimeTokenRecord>();
  passwordResetTokens = new Map<string, OneTimeTokenRecord>();
  adminBootstrapClaimed = false;
  platformConfig: PlatformConfig = {
    platformFeeBps: Number(process.env.PLATFORM_FEE_BPS || 1000),
    minWithdrawalUSDMinor: Number(process.env.MIN_WITHDRAWAL_USD || 25) * 100,
    stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
    stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET?.trim()),
    stripeMode: process.env.STRIPE_MODE || 'test',
    firebaseConfigured: Boolean(
      process.env.VITE_FIREBASE_API_KEY?.trim() && process.env.VITE_FIREBASE_PROJECT_ID?.trim(),
    ),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    smtpConfigured: Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim()),
    adminProvisioned: false,
    payoutMode: 'manual_review',
  };

  constructor() {
    this.seedDemoData();
  }

  getWalletKey(ownerId: string, currency: Currency, accountType: WalletAccount['accountType'], isDemo: boolean): string {
    return `${ownerId}__${currency}__${accountType}__${isDemo ? 'demo' : 'real'}`;
  }

  getOrCreateWallet(
    ownerId: string,
    currency: Currency,
    accountType: WalletAccount['accountType'],
    isDemo: boolean,
  ): WalletAccount {
    const id = this.getWalletKey(ownerId, currency, accountType, isDemo);
    const existing = this.wallets.get(id);
    if (existing) return existing;
    const created: WalletAccount = {
      id,
      ownerId,
      currency,
      accountType,
      balanceMinor: 0,
      isDemo,
      updatedAt: nowIso(),
    };
    this.wallets.set(id, created);
    return created;
  }

  postDoubleEntry(params: {
    debitOwnerId: string;
    debitAccountType: WalletAccount['accountType'];
    debitCode: string;
    creditOwnerId: string;
    creditAccountType: WalletAccount['accountType'];
    creditCode: string;
    currency: Currency;
    amountMinor: number;
    memo: string;
    referenceId?: string;
    isDemo: boolean;
  }): { journalGroupId: string; debit: LedgerEntry; credit: LedgerEntry } {
    const journalGroupId = newId('jrn');
    const createdAt = nowIso();

    const debitWallet = this.getOrCreateWallet(
      params.debitOwnerId,
      params.currency,
      params.debitAccountType,
      params.isDemo,
    );
    const creditWallet = this.getOrCreateWallet(
      params.creditOwnerId,
      params.currency,
      params.creditAccountType,
      params.isDemo,
    );

    // Company funding & worker payable represent liabilities/balances tracked consistently:
    // debit reduces balance on source liability, credit increases balance on destination liability.
    debitWallet.balanceMinor -= params.amountMinor;
    debitWallet.updatedAt = createdAt;
    creditWallet.balanceMinor += params.amountMinor;
    creditWallet.updatedAt = createdAt;

    const debit: LedgerEntry = {
      id: newId('ldg'),
      journalGroupId,
      accountCode: params.debitCode,
      ownerId: params.debitOwnerId,
      direction: 'debit',
      currency: params.currency,
      amountMinor: params.amountMinor,
      memo: params.memo,
      referenceId: params.referenceId,
      isDemo: params.isDemo,
      createdAt,
    };
    const credit: LedgerEntry = {
      id: newId('ldg'),
      journalGroupId,
      accountCode: params.creditCode,
      ownerId: params.creditOwnerId,
      direction: 'credit',
      currency: params.currency,
      amountMinor: params.amountMinor,
      memo: params.memo,
      referenceId: params.referenceId,
      isDemo: params.isDemo,
      createdAt,
    };

    this.ledgerEntries.set(debit.id, debit);
    this.ledgerEntries.set(credit.id, credit);
    return { journalGroupId, debit, credit };
  }

  recordAudit(
    actorId: string,
    actorRole: UserRole | 'system',
    action: string,
    resourceType: string,
    resourceId: string,
    summary: string,
    isDemo = false,
  ): AuditLog {
    const entry: AuditLog = {
      id: newId('aud'),
      actorId,
      actorRole,
      action,
      resourceType,
      resourceId,
      summary,
      isDemo,
      createdAt: nowIso(),
    };
    this.auditLogs.set(entry.id, entry);
    return entry;
  }

  pushNotification(
    userId: string,
    title: string,
    body: string,
    category: NotificationItem['category'],
    isDemo = false,
  ): NotificationItem {
    const note: NotificationItem = {
      id: newId('ntf'),
      userId,
      title,
      body,
      category,
      read: false,
      isDemo,
      createdAt: nowIso(),
    };
    this.notifications.set(note.id, note);
    return note;
  }

  hasAdminAccount(): boolean {
    for (const user of this.users.values()) {
      if (user.role === 'admin' && !user.isDemo) return true;
    }
    return false;
  }

  seedDemoData() {
    // 1. Demo Worker Account
    const demoWorker: UserAccount = {
      uid: 'demo_worker_01',
      email: 'adaeze.demo@humanconnect.example',
      displayName: 'Adaeze Okafor (DEMO)',
      role: 'worker',
      accountStatus: 'active',
      isDemo: true,
      emailVerified: true,
      country: 'Global',
      createdAt: minusDaysIso(42),
      updatedAt: minusDaysIso(2),
    };
    this.users.set(demoWorker.uid, demoWorker);

    this.workerProfiles.set(demoWorker.uid, {
      uid: demoWorker.uid,
      headline: 'Multilingual Voice & AI Evaluation Contributor (DEMO)',
      bio: 'Sample contributor profile focusing on conversational English and Spanish recordings, multilingual localization, and structured chatbot quality reviews.',
      country: 'Global',
      stateRegion: 'Remote',
      languages: ['English', 'Spanish', 'French'],
      skills: ['Voice Recording', 'Translation', 'Speech Transcription', 'AI Evaluation'],
      experienceLevel: 'experienced',
      yearsExperience: 3,
      qualificationsPassed: ['qual_ng_en_audio', 'qual_eval_basics'],
      verificationStatus: 'pending',
      payoutAccountStatus: 'configured',
      payoutBankName: 'DEMO Bank PLC',
      payoutAccountLast4: '4821',
      payoutAccountName: 'Adaeze Okafor (DEMO)',
      aiAssistConsent: false,
      isDemo: true,
      updatedAt: minusDaysIso(2),
    });

    // 2. Demo Company Account
    const demoCompany: UserAccount = {
      uid: 'demo_company_01',
      email: 'research.demo@kestrel-labs.example',
      displayName: 'Kestrel Language Lab (DEMO)',
      role: 'company',
      accountStatus: 'active',
      isDemo: true,
      emailVerified: true,
      country: 'United Kingdom',
      createdAt: minusDaysIso(60),
      updatedAt: minusDaysIso(1),
    };
    this.users.set(demoCompany.uid, demoCompany);

    this.companyProfiles.set(demoCompany.uid, {
      uid: demoCompany.uid,
      organizationName: 'Kestrel Language Lab (DEMO)',
      industry: 'Speech & Multilingual AI Research',
      website: 'https://example.org',
      country: 'United Kingdom',
      registrationRef: 'DEMO-REG-2026-014',
      description: 'Sample research organisation used strictly to demonstrate project creation, funding, task review, and payout workflows. Not a real verified company.',
      verificationStatus: 'pending',
      billingCurrency: 'USD',
      isDemo: true,
      updatedAt: minusDaysIso(3),
    });

    // 3. Seed 3 DEMO Projects & 7 DEMO Tasks across all requested categories
    const projectsData: Project[] = [
      {
        id: 'proj_demo_voice_ng',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Global Conversational English Speech Set',
        category: 'ng_voice_recording',
        description: 'Collect clean short read-aloud and natural dialogue prompts spoken in everyday regional accents worldwide.',
        instructions: 'Record in a quiet indoor room with minimal fan or traffic echo. Speak naturally at a steady pace. Keep each clip between 12 and 25 seconds. No personally identifying names or phone numbers.',
        reviewCriteria: 'Audible clarity without clipping, natural pacing, matches assigned prompt verbatim, zero background TV or siren noise.',
        dataUsageConsent: 'DEMO CONSENT: Sample text illustrating explicit voice data licensing for speech-recognition benchmarking with opt-out deletion rights.',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        currency: 'USD',
        budgetTotalMinor: 55000, // $550
        fundedMinor: 55000,
        platformFeeMinor: 5000, // $50
        rewardPerTaskMinor: 1000, // $10.00
        targetContributors: 50,
        estimatedMinutes: 18,
        deadline: plusDaysIso(14),
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(12),
        updatedAt: minusDaysIso(2),
      },
      {
        id: 'proj_demo_translation',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Civic & Fintech Multilingual Localization Batch',
        category: 'ng_translation',
        description: 'Human translation and diacritic verification for consumer banking, transport, and public-health prompts across global languages.',
        instructions: 'Translate all 12 source sentences naturally without literal word-for-word phrasing. Preserve accents and diacritics where applicable and maintain respectful register.',
        reviewCriteria: 'Semantic accuracy, correct accents/diacritics, natural idiom usage, zero machine-translated artifacts left unedited.',
        dataUsageConsent: 'DEMO CONSENT: Submitted translations are tagged strictly as demo records for workflow evaluation.',
        requiredLanguages: ['Spanish', 'French', 'Arabic', 'Portuguese'],
        eligibleCountries: ['Global'],
        currency: 'USD',
        budgetTotalMinor: 35640, // $356.40
        fundedMinor: 35640,
        platformFeeMinor: 3240,
        rewardPerTaskMinor: 1200, // $12.00
        targetContributors: 27,
        estimatedMinutes: 28,
        deadline: plusDaysIso(18),
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(10),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'proj_demo_eval_usd',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Multilingual Assistant Safety & Factuality Evaluation',
        category: 'ai_evaluation',
        description: 'Global evaluation project comparing two candidate assistant responses across local context and safety rubrics.',
        instructions: 'Read the user prompt and both candidate responses carefully. Score accuracy, cultural relevance, tone, and safety from 1 to 5, then write a concise rationale.',
        reviewCriteria: 'Consistent rubric application, specific citation of factual or safety flaws, clear 2–4 sentence human justification.',
        dataUsageConsent: 'DEMO CONSENT: Evaluation notes are used strictly in this isolated preview marketplace.',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        currency: 'USD',
        budgetTotalMinor: 120000, // $1,200
        fundedMinor: 120000,
        platformFeeMinor: 12000,
        rewardPerTaskMinor: 800, // $8.00
        targetContributors: 135,
        estimatedMinutes: 16,
        deadline: plusDaysIso(21),
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(9),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'proj_demo_ai_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: AI Data Annotation, Prompting & Safety Contract Batch',
        category: 'data_labelling',
        description: 'Multi-week remote contract opportunities for data labellers, visual annotators, prompt writers, and safety reviewers.',
        instructions: 'Follow the attached rubric for each unit. Label objectively without guessing when evidence is ambiguous. Flag unclear items for reviewer follow-up.',
        reviewCriteria: 'Rubric consistency (>= 95% agreement), concise explanations, zero skipped required fields.',
        dataUsageConsent: 'DEMO CONSENT: Contract submissions are isolated strictly inside this preview workspace.',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        currency: 'USD',
        budgetTotalMinor: 240000, // $2,400
        fundedMinor: 240000,
        platformFeeMinor: 24000,
        rewardPerTaskMinor: 1200, // $12.00
        targetContributors: 180,
        estimatedMinutes: 30,
        deadline: plusDaysIso(28),
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(6),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'proj_demo_remote_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Remote Operations, Content, QA & Support Contracts',
        category: 'software_qa_testing',
        description: 'Flexible global remote contract assignments across writing, user research, mobile QA, data operations, and support QA.',
        instructions: 'Complete the scoped deliverable cleanly inside the task form and verify formatting before final submission.',
        reviewCriteria: 'Actionable detail, accurate formatting, reproducible steps where applicable, original human work.',
        dataUsageConsent: 'DEMO CONSENT: Sample remote contract records used purely to preview platform workflows.',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        currency: 'USD',
        budgetTotalMinor: 89100, // $891
        fundedMinor: 89100,
        platformFeeMinor: 8100,
        rewardPerTaskMinor: 1500, // $15.00
        targetContributors: 54,
        estimatedMinutes: 35,
        deadline: plusDaysIso(30),
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(5),
        updatedAt: minusDaysIso(1),
      },
    ];
    projectsData.forEach((p) => this.projects.set(p.id, p));

    const tasksData: TaskItem[] = [
      {
        id: 'task_demo_01',
        projectId: 'proj_demo_voice_ng',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Everyday Banking & Transit Voice Prompts (Set A)',
        summary: 'Record 8 concise English sentences describing everyday mobile banking and commute scenarios.',
        category: 'ng_voice_recording',
        payAmountMinor: 1000,
        currency: 'USD',
        estimatedMinutes: 18,
        eligibility: 'Fluent English speaker worldwide · Quiet room · Mobile mic accepted',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: '1. Confirm microphone permission.\n2. Record one clear take (15–45 seconds) reading the sample transit & banking lines.\n3. Replay your clip before submitting to confirm no clipping or fan hum.\n4. Do not include your real national ID, account number, or address.',
        reviewCriteria: 'SNR clearly intelligible, matches text prompts, zero background speech, single clean upload under 25 MB.',
        dataUsageConsent: 'DEMO notice: Voice clips recorded here remain inside the preview session and are never sent to AI without your explicit opt-in checkbox.',
        deadline: plusDaysIso(14),
        capacity: 50,
        claimedCount: 19,
        qualificationRequired: 'qual_ng_en_audio',
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(11),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_02',
        projectId: 'proj_demo_translation',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Spanish Fintech Glossary & Localization',
        summary: 'Translate 10 mobile-wallet notification strings into natural Spanish with proper accents.',
        category: 'ng_translation',
        payAmountMinor: 1200,
        currency: 'USD',
        estimatedMinutes: 25,
        eligibility: 'Fluent Spanish writer · Accurate accents · Worldwide remote',
        requiredLanguages: ['Spanish', 'English'],
        eligibleCountries: ['Global'],
        instructions: 'Translate each alert clearly so first-time smartphone users immediately understand balances, transfers, and PIN reminders. Keep currency figures unchanged.',
        reviewCriteria: 'Accurate accents, natural polite tone, preserved numerical placeholders.',
        dataUsageConsent: 'DEMO notice: Translations in this sample task are stored strictly as demo data.',
        deadline: plusDaysIso(18),
        capacity: 25,
        claimedCount: 11,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(10),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_03',
        projectId: 'proj_demo_translation',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: French & Arabic Public Health FAQ Localization',
        summary: 'Adapt short clinic scheduling and hydration guidance into natural French or Arabic.',
        category: 'ng_translation',
        payAmountMinor: 1100,
        currency: 'USD',
        estimatedMinutes: 22,
        eligibility: 'Fluent French or Arabic translator · Healthcare familiarity preferred',
        requiredLanguages: ['French', 'Arabic'],
        eligibleCountries: ['Global'],
        instructions: 'State which target language you selected at the top of your translation. Avoid literal phrasing that changes clinical meaning.',
        reviewCriteria: 'Clear medical meaning preserved, respectful idiomatic register, zero omitted safety lines.',
        dataUsageConsent: 'DEMO notice: Sample localization dataset.',
        deadline: plusDaysIso(16),
        capacity: 30,
        claimedCount: 8,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(9),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_04',
        projectId: 'proj_demo_eval_usd',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Side-by-Side AI Response Evaluation (Global Context)',
        summary: 'Compare Response A vs. Response B on factual accuracy, regional currency correctness, and safety.',
        category: 'ai_evaluation',
        payAmountMinor: 800,
        currency: 'USD',
        estimatedMinutes: 16,
        eligibility: 'Strong English reading comprehension · Passed evaluation qualification',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Evaluate both responses without guessing brand names. Flag fabricated phone numbers, outdated rates, or unsafe financial instructions. Write a clear human rationale.',
        reviewCriteria: 'Evidence-backed selection, accurate error spotting, concise neutral reasoning.',
        dataUsageConsent: 'DEMO notice: Sample RLHF evaluation task.',
        deadline: plusDaysIso(21),
        capacity: 60,
        claimedCount: 22,
        qualificationRequired: 'qual_eval_basics',
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(8),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_05',
        projectId: 'proj_demo_eval_usd',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: AI Text Correction — Small Business Invoices & Emails',
        summary: 'Proofread and improve AI-generated customer replies for clarity, tone, and international business etiquette.',
        category: 'ai_text_correction',
        payAmountMinor: 500,
        currency: 'USD',
        estimatedMinutes: 12,
        eligibility: 'Detail-oriented English editor · Global contributors welcome',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Rewrite awkward phrases, remove repetitive hedging, and keep promised timelines unambiguous. Leave a 1-sentence note listing what you changed.',
        reviewCriteria: 'Grammatical precision, natural business tone, zero meaning drift.',
        dataUsageConsent: 'DEMO notice: Edited text is kept only in the demo environment.',
        deadline: plusDaysIso(12),
        capacity: 40,
        claimedCount: 14,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(7),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_06',
        projectId: 'proj_demo_eval_usd',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Multi-Turn Customer Support Chatbot Testing',
        summary: 'Stress-test a simulated delivery assistant across 5 turns including slang and refund edge cases.',
        category: 'chatbot_testing',
        payAmountMinor: 900,
        currency: 'USD',
        estimatedMinutes: 25,
        eligibility: 'Analytical tester · Familiar with informal English, Spanish, or French',
        requiredLanguages: ['English', 'Spanish', 'French'],
        eligibleCountries: ['Global'],
        instructions: 'Log each prompt you tested, the assistant reply, and whether it hallucinated policies or dropped context. Include severity rating (Low / Medium / High).',
        reviewCriteria: 'Reproducible test transcript, realistic edge-case coverage, clear defect classification.',
        dataUsageConsent: 'DEMO notice: Do not enter personal real-world order numbers.',
        deadline: plusDaysIso(19),
        capacity: 25,
        claimedCount: 9,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(6),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_07',
        projectId: 'proj_demo_voice_ng',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Code-Switched Speech Transcription (English / Spanish)',
        summary: 'Transcribe a short conversational dialogue verbatim while preserving speaker tags and pauses.',
        category: 'speech_transcription',
        payAmountMinor: 900,
        currency: 'USD',
        estimatedMinutes: 20,
        eligibility: 'High accuracy typing · Comfortable with bilingual English/Spanish dialogue',
        requiredLanguages: ['English', 'Spanish'],
        eligibleCountries: ['Global'],
        instructions: 'Use [Speaker 1] and [Speaker 2] labels. Mark unintelligible segments as [inaudible]. Preserve natural code-switching rather than translating into one language.',
        reviewCriteria: 'Accurate speaker turns, verbatim fidelity, clean punctuation.',
        dataUsageConsent: 'DEMO notice: Transcripts are demo sample records.',
        deadline: plusDaysIso(11),
        capacity: 35,
        claimedCount: 15,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(5),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_08',
        projectId: 'proj_demo_voice_ng',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Audio Quality Review & Clipping Audit',
        summary: 'Review sample speech metadata for loudness, background noise, clipping, and consent compliance.',
        category: 'audio_quality_review',
        payAmountMinor: 600,
        currency: 'USD',
        estimatedMinutes: 10,
        eligibility: 'Headphones required · Quiet listening environment',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Flag distortion, echo, truncation, or missing script endings using the structured quality checklist.',
        reviewCriteria: 'Accurate pass/fail recommendation and specific timestamped notes.',
        dataUsageConsent: 'DEMO notice: Review logs remain inside demo sandbox.',
        deadline: plusDaysIso(9),
        capacity: 40,
        claimedCount: 17,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(4),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_09',
        projectId: 'proj_demo_ai_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Fintech Sentiment & Intent Data Labelling',
        summary: 'Classify 25 anonymized customer banking messages by intent category, urgency, and sentiment.',
        category: 'data_labelling',
        payAmountMinor: 750,
        currency: 'USD',
        estimatedMinutes: 25,
        eligibility: 'Attention to detail · Comfortable with structured taxonomy guidelines',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Assign exactly one primary intent label and one sentiment tag per sample line. Include a brief note when a message mixes two intents.',
        reviewCriteria: 'Consistent tagging accuracy, zero blank items, concise tie-break reasoning.',
        dataUsageConsent: 'DEMO notice: Sample data-labelling contract kept strictly inside preview.',
        deadline: plusDaysIso(24),
        capacity: 50,
        claimedCount: 12,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(4),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_10',
        projectId: 'proj_demo_ai_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Street Scene Image Captioning & QA',
        summary: 'Write accurate, neutral captions and verify object labels across 15 urban transport frames.',
        category: 'video_annotation',
        payAmountMinor: 1000,
        currency: 'USD',
        estimatedMinutes: 30,
        eligibility: 'Strong visual accuracy · Clear descriptive English · Laptop or tablet recommended',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Describe vehicles, signage, pedestrians, and lighting conditions objectively in 1–2 sentences per frame without guessing personal identities.',
        reviewCriteria: 'Accurate object coverage, neutral language, zero hallucinated details.',
        dataUsageConsent: 'DEMO notice: Sample computer-vision contract record.',
        deadline: plusDaysIso(26),
        capacity: 40,
        claimedCount: 9,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(4),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_11',
        projectId: 'proj_demo_ai_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Multilingual Prompt Writing & Red-Teaming',
        summary: 'Draft 12 realistic domain prompts and edge cases testing AI accuracy on international commerce.',
        category: 'prompt_engineering',
        payAmountMinor: 1400,
        currency: 'USD',
        estimatedMinutes: 35,
        eligibility: 'Strong analytical writer · Original prompt creation (no copy-paste)',
        requiredLanguages: ['English', 'Spanish', 'French'],
        eligibleCountries: ['Global'],
        instructions: 'Write diverse, non-repetitive user prompts across payments, logistics, healthcare, and education. Note what a safe, accurate answer must include.',
        reviewCriteria: 'Originality, realistic user phrasing, clear expected criteria.',
        dataUsageConsent: 'DEMO notice: Sample prompt-engineering contract record.',
        deadline: plusDaysIso(28),
        capacity: 30,
        claimedCount: 7,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(3),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_12',
        projectId: 'proj_demo_remote_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Remote Content Writing (Help-Centre Guides)',
        summary: 'Write two clear, beginner-friendly onboarding guides explaining mobile wallet security.',
        category: 'content_writing',
        payAmountMinor: 2000,
        currency: 'USD',
        estimatedMinutes: 45,
        eligibility: 'Proven English writing & editing clarity · Original human copy only',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Structure each guide (300–450 words) with short headings, clear steps, and zero marketing hype. Avoid giving regulated financial advice.',
        reviewCriteria: 'Clarity, accurate grammar, scannable formatting, zero plagiarism.',
        dataUsageConsent: 'DEMO notice: Sample editorial writing contract record.',
        deadline: plusDaysIso(25),
        capacity: 20,
        claimedCount: 5,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(3),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_13',
        projectId: 'proj_demo_ai_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Online Community Content Moderation Review',
        summary: 'Evaluate 20 sample forum replies for spam, impersonation, harassment, and safe resolution.',
        category: 'content_moderation',
        payAmountMinor: 900,
        currency: 'USD',
        estimatedMinutes: 25,
        eligibility: 'Fair, objective judgment · Familiar with global online slang & community norms',
        requiredLanguages: ['English', 'Spanish', 'Portuguese'],
        eligibleCountries: ['Global'],
        instructions: 'Mark each item Approve, Escalate, or Remove with the matching policy category and a 1-sentence justification.',
        reviewCriteria: 'Policy accuracy, unbiased judgment, clear concise notes.',
        dataUsageConsent: 'DEMO notice: Sample moderation contract record.',
        deadline: plusDaysIso(22),
        capacity: 35,
        claimedCount: 13,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(3),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_14',
        projectId: 'proj_demo_remote_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Mobile Banking Usability Survey & Feedback',
        summary: 'Complete a structured 12-question user research study on everyday digital payment habits.',
        category: 'research_survey',
        payAmountMinor: 800,
        currency: 'USD',
        estimatedMinutes: 15,
        eligibility: 'Active smartphone user · Thoughtful written responses required',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Answer every prompt honestly using general habits. Do not include account numbers, PINs, passwords, or national ID details.',
        reviewCriteria: 'Complete answers, specific real-world reasoning, zero rushed one-word replies.',
        dataUsageConsent: 'DEMO notice: Research feedback stays isolated inside preview.',
        deadline: plusDaysIso(17),
        capacity: 80,
        claimedCount: 31,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(2),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_15',
        projectId: 'proj_demo_remote_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Android & Mobile Web QA Bug Testing',
        summary: 'Test core signup, search, and form flows on Android or iPhone and log reproducible issues.',
        category: 'software_qa_testing',
        payAmountMinor: 1600,
        currency: 'USD',
        estimatedMinutes: 35,
        eligibility: 'Android or iOS smartphone · Clear bug-reporting habits',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Document device model, browser version, steps to reproduce, expected vs. actual result, and severity (Low / Medium / High) for each test case.',
        reviewCriteria: 'Reproducible steps, accurate severity, practical usability observations.',
        dataUsageConsent: 'DEMO notice: QA reports stay inside the preview environment.',
        deadline: plusDaysIso(27),
        capacity: 25,
        claimedCount: 6,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(2),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_16',
        projectId: 'proj_demo_remote_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Product Catalogue Data Entry & Cleanup',
        summary: 'Standardize 30 sample merchant listings with consistent categories, titles, and formatting.',
        category: 'data_entry_ops',
        payAmountMinor: 1000,
        currency: 'USD',
        estimatedMinutes: 30,
        eligibility: 'High accuracy & formatting discipline · Works on tablet or laptop',
        requiredLanguages: ['English'],
        eligibleCountries: ['Global'],
        instructions: 'Clean capitalization, fix obvious typos, remove duplicate lines, and assign each row to one standardized category label.',
        reviewCriteria: 'Zero dropped records, consistent casing, exact schema compliance.',
        dataUsageConsent: 'DEMO notice: Data-entry sample record only.',
        deadline: plusDaysIso(20),
        capacity: 40,
        claimedCount: 16,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(2),
        updatedAt: minusDaysIso(1),
      },
      {
        id: 'task_demo_17',
        projectId: 'proj_demo_remote_contracts',
        companyId: demoCompany.uid,
        companyName: 'Kestrel Language Lab (DEMO)',
        companyVerified: false,
        title: 'DEMO: Contract — Multilingual Customer Support Ticket QA',
        summary: 'Draft empathetic support replies and triage priority tags for 10 sample customer inquiries.',
        category: 'customer_support',
        payAmountMinor: 1400,
        currency: 'USD',
        estimatedMinutes: 30,
        eligibility: 'Strong customer communication · Bilingual English plus Spanish, French, Arabic, or Swahili a plus',
        requiredLanguages: ['English', 'Spanish', 'French'],
        eligibleCountries: ['Global'],
        instructions: 'Write clear, polite replies covering delivery delays, refund questions, and login help. Tag priority (Normal / Urgent / Escalate).',
        reviewCriteria: 'Empathetic tone, accurate policy alignment, zero unverified promises.',
        dataUsageConsent: 'DEMO notice: Support QA sample record only.',
        deadline: plusDaysIso(23),
        capacity: 30,
        claimedCount: 10,
        status: 'published',
        isDemo: true,
        createdAt: minusDaysIso(1),
        updatedAt: minusDaysIso(1),
      },
    ];
    tasksData.forEach((t) => this.tasks.set(t.id, t));

    // 4. Demo Funding Orders + Double-Entry DEMO Ledger (strictly isDemo: true)
    const demoOrderUSD: PaymentOrder = {
      id: 'ord_demo_usd_01',
      companyId: demoCompany.uid,
      companyName: demoCompany.displayName,
      projectId: 'proj_demo_voice_ng',
      projectTitle: 'DEMO: Global Conversational English Speech Set',
      provider: 'demo_sandbox',
      mode: 'demo',
      currency: 'USD',
      amountMinor: 55000,
      platformFeeMinor: 5000,
      netProjectMinor: 50000,
      idempotencyKey: 'idem_demo_seed_usd_001',
      providerReference: 'DEMO_STRIPE_REF_001',
      status: 'verified',
      isDemo: true,
      createdAt: minusDaysIso(12),
      verifiedAt: minusDaysIso(12),
    };
    this.paymentOrders.set(demoOrderUSD.id, demoOrderUSD);

    this.postDoubleEntry({
      debitOwnerId: 'external_gateway_clearing',
      debitAccountType: 'company_funding',
      debitCode: 'clearing:demo_sandbox',
      creditOwnerId: demoCompany.uid,
      creditAccountType: 'company_funding',
      creditCode: 'liability:company_project_funds',
      currency: 'USD',
      amountMinor: 55000,
      memo: 'DEMO sandbox project funding (not real money)',
      referenceId: demoOrderUSD.id,
      isDemo: true,
    });

    // Credit demo worker for a past approved demo task
    const pastApp: Application = {
      id: 'app_demo_past_01',
      taskId: 'task_demo_07',
      projectId: 'proj_demo_voice_ng',
      companyId: demoCompany.uid,
      workerId: demoWorker.uid,
      workerName: demoWorker.displayName,
      status: 'approved',
      consentAccepted: true,
      consentId: 'cns_demo_01',
      isDemo: true,
      createdAt: minusDaysIso(6),
      updatedAt: minusDaysIso(4),
    };
    this.applications.set(pastApp.id, pastApp);

    const pastSub: Submission = {
      id: 'sub_demo_past_01',
      applicationId: pastApp.id,
      taskId: 'task_demo_07',
      taskTitle: 'DEMO: Code-Switched Speech Transcription (English / Spanish)',
      projectId: 'proj_demo_voice_ng',
      companyId: demoCompany.uid,
      workerId: demoWorker.uid,
      workerName: demoWorker.displayName,
      submissionType: 'transcription',
      textContent: '[Speaker 1] Good morning, could you confirm si la transferencia llegó?\n[Speaker 2] Yes, acabo de recibir la confirmación. Thank you so much.',
      aiVoiceConsent: false,
      consentId: 'cns_demo_01',
      version: 1,
      status: 'approved',
      latestReviewReason: 'Accurate verbatim tags and natural code-switching preserved.',
      isDemo: true,
      createdAt: minusDaysIso(5),
      updatedAt: minusDaysIso(4),
    };
    this.submissions.set(pastSub.id, pastSub);

    const pendingSub: Submission = {
      id: 'sub_demo_pending_01',
      applicationId: 'app_demo_pending_01',
      taskId: 'task_demo_02',
      taskTitle: 'DEMO: Spanish Fintech Glossary & Localization',
      projectId: 'proj_demo_translation',
      companyId: demoCompany.uid,
      workerId: demoWorker.uid,
      workerName: demoWorker.displayName,
      submissionType: 'translation',
      textContent: '1. Transfer completed — Transferencia completada.\n2. Keep your PIN private — Mantén tu PIN en privado y no lo compartas con nadie.',
      aiVoiceConsent: false,
      consentId: 'cns_demo_02',
      version: 1,
      status: 'submitted',
      isDemo: true,
      createdAt: minusDaysIso(1),
      updatedAt: minusDaysIso(1),
    };
    this.submissions.set(pendingSub.id, pendingSub);
    this.applications.set('app_demo_pending_01', {
      id: 'app_demo_pending_01',
      taskId: 'task_demo_02',
      projectId: 'proj_demo_translation',
      companyId: demoCompany.uid,
      workerId: demoWorker.uid,
      workerName: demoWorker.displayName,
      status: 'submitted',
      consentAccepted: true,
      consentId: 'cns_demo_02',
      isDemo: true,
      createdAt: minusDaysIso(2),
      updatedAt: minusDaysIso(1),
    });

    // Credit worker payable (90%) + platform fee (10%) for past approved DEMO submission
    this.postDoubleEntry({
      debitOwnerId: demoCompany.uid,
      debitAccountType: 'company_funding',
      debitCode: 'liability:company_project_funds',
      creditOwnerId: demoWorker.uid,
      creditAccountType: 'worker_payable',
      creditCode: 'liability:worker_payable',
      currency: 'USD',
      amountMinor: 810, // $8.10 (DEMO)
      memo: 'DEMO approved task payout (worker net 90%)',
      referenceId: pastSub.id,
      isDemo: true,
    });
    this.postDoubleEntry({
      debitOwnerId: demoCompany.uid,
      debitAccountType: 'company_funding',
      debitCode: 'liability:company_project_funds',
      creditOwnerId: 'platform',
      creditAccountType: 'platform_fees',
      creditCode: 'revenue:platform_fee',
      currency: 'USD',
      amountMinor: 90, // $0.90 (DEMO)
      memo: 'DEMO platform fee (10%)',
      referenceId: pastSub.id,
      isDemo: true,
    });
    // Also add one prior USD DEMO payable balance
    this.postDoubleEntry({
      debitOwnerId: 'external_gateway_clearing',
      debitAccountType: 'company_funding',
      debitCode: 'clearing:demo_sandbox',
      creditOwnerId: demoWorker.uid,
      creditAccountType: 'worker_payable',
      creditCode: 'liability:worker_payable',
      currency: 'USD',
      amountMinor: 2800, // $28.00 (DEMO)
      memo: 'DEMO approved evaluation balance',
      referenceId: 'sub_demo_hist_usd',
      isDemo: true,
    });

    this.transactions.set('tx_demo_01', {
      id: 'tx_demo_01',
      orderId: demoOrderUSD.id,
      userId: demoCompany.uid,
      provider: 'demo_sandbox',
      providerRef: demoOrderUSD.providerReference,
      type: 'project_funding',
      currency: 'USD',
      amountMinor: 55000,
      status: 'verified',
      isDemo: true,
      createdAt: minusDaysIso(12),
    });
    this.transactions.set('tx_demo_02', {
      id: 'tx_demo_02',
      userId: demoWorker.uid,
      provider: 'internal_ledger',
      providerRef: pastSub.id,
      type: 'worker_payable',
      currency: 'USD',
      amountMinor: 810,
      status: 'verified',
      isDemo: true,
      createdAt: minusDaysIso(4),
    });

    // Consent records
    this.consentRecords.set('cns_demo_01', {
      id: 'cns_demo_01',
      userId: demoWorker.uid,
      taskId: 'task_demo_07',
      consentType: 'data_usage',
      purpose: 'DEMO consent accepting sample transcription terms.',
      policyVersion: 'v1.0-demo',
      accepted: true,
      isDemo: true,
      createdAt: minusDaysIso(6),
    });

    // Sample withdrawal request awaiting admin review
    this.withdrawalRequests.set('wd_demo_01', {
      id: 'wd_demo_01',
      workerId: demoWorker.uid,
      workerName: demoWorker.displayName,
      currency: 'USD',
      amountMinor: 2500, // $25.00 DEMO
      bankName: 'DEMO Bank PLC',
      accountLast4: '4821',
      accountName: 'Adaeze Okafor (DEMO)',
      status: 'pending_review',
      payoutMethod: 'manual_bank_transfer',
      isDemo: true,
      createdAt: minusDaysIso(1),
      updatedAt: minusDaysIso(1),
    });

    // Notifications
    this.pushNotification(
      demoWorker.uid,
      'DEMO Submission Approved',
      'Your sample transcription submission was approved inside the DEMO environment.',
      'review',
      true,
    );
    this.pushNotification(
      demoCompany.uid,
      'DEMO Submission Ready for Review',
      'Adaeze Okafor (DEMO) submitted work for Spanish Fintech Glossary & Localization.',
      'review',
      true,
    );

    // Support ticket & dispute examples
    this.supportTickets.set('tkt_demo_01', {
      id: 'tkt_demo_01',
      userId: demoWorker.uid,
      userName: demoWorker.displayName,
      userRole: 'worker',
      subject: 'DEMO: Clarifying manual payout review timeline',
      message: 'Sample ticket asking how many business days manual bank transfer review takes once automatic transfers are disabled.',
      category: 'payment',
      status: 'open',
      isDemo: true,
      createdAt: minusDaysIso(2),
      updatedAt: minusDaysIso(2),
    });

    this.disputes.set('dsp_demo_01', {
      id: 'dsp_demo_01',
      submissionId: 'sub_demo_sample_rej',
      taskTitle: 'DEMO: French Audio Verification Clip',
      workerId: demoWorker.uid,
      workerName: demoWorker.displayName,
      companyId: demoCompany.uid,
      reason: 'DEMO dispute example: Contributor asserts background noise was below threshold and requests a human re-review.',
      status: 'open',
      isDemo: true,
      createdAt: minusDaysIso(3),
      updatedAt: minusDaysIso(3),
    });

    this.messages.set('msg_demo_01', {
      id: 'msg_demo_01',
      projectId: 'proj_demo_translation',
      senderId: demoCompany.uid,
      senderName: demoCompany.displayName,
      senderRole: 'company',
      recipientId: demoWorker.uid,
      body: 'DEMO message: Thank you for checking tone marks on the fintech strings — please keep currency symbols unchanged.',
      isDemo: true,
      createdAt: minusDaysIso(1),
    });

    this.recordAudit(
      'system',
      'system',
      'demo.seeded',
      'platform',
      'demo_dataset',
      'Initialized clearly labeled DEMO records isolated from real balances.',
      true,
    );
  }
}

export const db = new DataStore();
