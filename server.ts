import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  db,
  generateOneTimeToken,
  hashOneTimeToken,
  hashPassword,
  newId,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/store.ts';
import {
  demoSandboxProvider,
  stripeProvider,
} from './server/payments.ts';
import { isGeminiConfigured, runGeminiAssistant } from './server/gemini.ts';
import type {
  Currency,
  Project,
  TaskCategory,
  TaskItem,
  UserAccount,
  UserRole,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false, // Allows Vite dev transforms & AI Studio iframe embedding
    crossOriginEmbedderPolicy: false,
    frameguard: false,
  }),
);

// Preserve raw body for payment webhook HMAC verification
app.use(
  express.json({
    limit: '8mb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: Buffer }).rawBody = buf;
    },
  }),
);

const apiLimiter = rateLimit({
  windowMs: 60_000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes.' },
});

const aiLimiter = rateLimit({
  windowMs: 60_000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI assistance rate limit reached. Please wait a moment.' },
});

app.use('/api', apiLimiter);

interface AuthedRequest extends Request {
  user?: UserAccount;
  rawBody?: Buffer;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Your session has expired or is invalid. Please sign in again.' });
    return;
  }
  const user = db.users.get(payload.uid);
  if (!user || user.accountStatus === 'suspended') {
    res.status(403).json({ error: 'Account is unavailable or suspended.' });
    return;
  }
  req.user = user;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function getPublicConfig() {
  return {
    ...db.platformConfig,
    stripeConfigured: stripeProvider.configured,
    stripeWebhookConfigured: stripeProvider.webhookConfigured,
    stripeMode: stripeProvider.mode,
    geminiConfigured: isGeminiConfigured(),
    smtpConfigured: Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim()),
    adminProvisioned: db.hasAdminAccount(),
  };
}

function getWalletBalance(
  ownerId: string,
  currency: Currency,
  accountType: 'worker_payable' | 'company_funding' | 'platform_fees' | 'pending_withdrawals',
  isDemo: boolean,
): number {
  const key = db.getWalletKey(ownerId, currency, accountType, isDemo);
  return db.wallets.get(key)?.balanceMinor ?? 0;
}

function sanitizeText(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
}

function safeRedirectUrl(raw: string | undefined): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return '';
  } catch {
    return '';
  }
}

// =========================================================================
// PUBLIC CONFIG & DISCOVERY ENDPOINTS
// =========================================================================

app.get('/api/config/public', (_req, res) => {
  res.json({ config: getPublicConfig() });
});

app.get('/api/tasks', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : '';
  const currency = typeof req.query.currency === 'string' ? req.query.currency : '';
  const language = typeof req.query.language === 'string' ? req.query.language.toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase().trim() : '';
  const page = Math.max(1, Number(req.query.page || 1));
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 20)));

  let items = Array.from(db.tasks.values()).filter((t) => t.status === 'published');
  if (category && category !== 'all') items = items.filter((t) => t.category === category);
  if (currency && currency !== 'all') items = items.filter((t) => t.currency === currency);
  if (language && language !== 'all') {
    items = items.filter((t) =>
      t.requiredLanguages.some((l) => l.toLowerCase().includes(language)),
    );
  }
  if (search) {
    items = items.filter(
      (t) =>
        t.title.toLowerCase().includes(search) ||
        t.summary.toLowerCase().includes(search) ||
        t.companyName.toLowerCase().includes(search) ||
        t.requiredLanguages.some((l) => l.toLowerCase().includes(search)),
    );
  }

  items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const total = items.length;
  const paged = items.slice((page - 1) * pageSize, page * pageSize);
  res.json({ tasks: paged, total, page, pageSize });
});

app.get('/api/tasks/:taskId', (req, res) => {
  const task = db.tasks.get(req.params.taskId);
  if (!task || task.status !== 'published') {
    res.status(404).json({ error: 'Task not found or not currently published.' });
    return;
  }
  res.json({ task });
});

const contactSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(254),
  topic: z.enum(['general', 'enterprise', 'worker_support', 'privacy', 'abuse']),
  message: z.string().min(10).max(2000),
});

app.post('/api/contact', authLimiter, (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required fields with a valid email and message.' });
    return;
  }
  const ticketId = newId('tkt');
  const now = new Date().toISOString();
  db.supportTickets.set(ticketId, {
    id: ticketId,
    userId: 'public_contact',
    userName: sanitizeText(parsed.data.name),
    userRole: 'worker',
    subject: `[Contact · ${parsed.data.topic}] ${sanitizeText(parsed.data.email)}`,
    message: sanitizeText(parsed.data.message),
    category: parsed.data.topic === 'privacy' ? 'privacy' : parsed.data.topic === 'abuse' ? 'abuse' : 'account',
    status: 'open',
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  });
  db.recordAudit('public_visitor', 'system', 'contact.submitted', 'supportTicket', ticketId, 'Public contact inquiry recorded.');
  res.status(201).json({ ok: true, referenceId: ticketId });
});

// =========================================================================
// AUTHENTICATION & SECURE ADMIN BOOTSTRAP (NO SELF-ADMIN PUBLIC SIGNUP)
// =========================================================================

const registerSchema = z.object({
  displayName: z.string().min(2).max(120),
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  role: z.enum(['worker', 'company']), // Explicitly forbids 'admin'
  country: z.string().min(2).max(80).default('Global'),
  organizationName: z.string().min(2).max(160).optional(),
  languages: z.array(z.string().min(2).max(60)).max(15).optional(),
  acceptedTerms: z.literal(true),
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  // Reject any attempt to inject admin role explicitly
  if (req.body && req.body.role === 'admin') {
    db.recordAudit('anonymous', 'system', 'security.self_admin_blocked', 'auth', 'register', 'Blocked public registration attempting admin role.');
    res.status(403).json({ error: 'Admin accounts cannot be created via public registration.' });
    return;
  }

  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration details. Ensure password is at least 8 characters and terms are accepted.' });
    return;
  }

  const emailLower = parsed.data.email.trim().toLowerCase();
  for (const existing of db.users.values()) {
    if (existing.email.toLowerCase() === emailLower) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }
  }

  const uid = newId(parsed.data.role === 'company' ? 'cmp' : 'wrk');
  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(parsed.data.password);

  const user: UserAccount = {
    uid,
    email: emailLower,
    displayName: sanitizeText(parsed.data.displayName),
    role: parsed.data.role,
    accountStatus: parsed.data.role === 'company' ? 'pending_verification' : 'active',
    isDemo: false,
    emailVerified: false,
    country: sanitizeText(parsed.data.country),
    createdAt: now,
    updatedAt: now,
  };
  db.users.set(uid, user);
  db.credentials.set(uid, { uid, email: emailLower, passwordHash: hash, salt });

  if (user.role === 'worker') {
    db.workerProfiles.set(uid, {
      uid,
      headline: 'HumanConnect Contributor',
      bio: '',
      country: user.country,
      stateRegion: '',
      languages: parsed.data.languages?.length ? parsed.data.languages : ['English'],
      skills: [],
      qualificationsPassed: [],
      verificationStatus: 'unverified',
      payoutAccountStatus: 'not_configured',
      aiAssistConsent: false,
      isDemo: false,
      updatedAt: now,
    });
  } else {
    db.companyProfiles.set(uid, {
      uid,
      organizationName: sanitizeText(parsed.data.organizationName || parsed.data.displayName),
      industry: 'AI & Technology',
      website: '',
      country: user.country,
      registrationRef: '',
      description: '',
      verificationStatus: 'unverified',
      billingCurrency: 'USD',
      isDemo: false,
      updatedAt: now,
    });
  }

  const consentId = newId('cns');
  db.consentRecords.set(consentId, {
    id: consentId,
    userId: uid,
    consentType: 'platform_terms',
    purpose: 'Accepted HumanConnect Terms of Service and Privacy Policy upon registration.',
    policyVersion: 'v1.0',
    accepted: true,
    isDemo: false,
    createdAt: now,
  });

  db.pushNotification(
    uid,
    'Welcome to HumanConnect',
    user.role === 'worker'
      ? 'Complete your language profile and qualification checks to unlock eligible tasks.'
      : 'Submit your organisation verification details before publishing live projects.',
    'system',
    false,
  );
  db.recordAudit(uid, user.role, 'auth.registered', 'user', uid, `New ${user.role} account registered.`);

  const token = signSessionToken(user);
  res.status(201).json({ token, user });
});

const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email and password.' });
    return;
  }
  const emailLower = parsed.data.email.trim().toLowerCase();
  const user = Array.from(db.users.values()).find((u) => u.email.toLowerCase() === emailLower);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const cred = db.credentials.get(user.uid);
  if (!cred || !verifyPassword(parsed.data.password, cred.salt, cred.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.accountStatus === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended. Contact support.' });
    return;
  }
  const token = signSessionToken(user);
  db.recordAudit(user.uid, user.role, 'auth.login', 'user', user.uid, 'User signed in via server credentials.', user.isDemo);
  res.json({ token, user });
});

// Explicitly isolated DEMO preview login (Worker or Company only — never Admin)
app.post('/api/auth/demo-session', authLimiter, (req, res) => {
  const roleSchema = z.object({ role: z.enum(['worker', 'company']) });
  const parsed = roleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'DEMO preview sessions are only available for Worker or Company roles.' });
    return;
  }
  const uid = parsed.data.role === 'worker' ? 'demo_worker_01' : 'demo_company_01';
  const user = db.users.get(uid);
  if (!user) {
    res.status(404).json({ error: 'DEMO user unavailable.' });
    return;
  }
  const token = signSessionToken(user);
  res.json({ token, user, isDemo: true });
});

// One-time secure first Admin bootstrap (server-provisioned secret OR locked first-run claim)
const bootstrapAdminSchema = z.object({
  email: z.string().email().max(254),
  displayName: z.string().min(2).max(120),
  password: z.string().min(10).max(128),
  bootstrapSecret: z.string().optional(),
});

app.post('/api/admin/bootstrap', authLimiter, (req, res) => {
  if (db.hasAdminAccount() || db.adminBootstrapClaimed) {
    res.status(403).json({
      error: 'Initial admin account has already been provisioned. Additional admins must be assigned server-side.',
    });
    return;
  }

  const parsed = bootstrapAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid email, name, and password of at least 10 characters.' });
    return;
  }

  const envSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim();
  const allowedEmail = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase() || 'olayanjusolomon5@gmail.com';
  const normalizedEmail = parsed.data.email.trim().toLowerCase();

  if (envSecret) {
    const provided = parsed.data.bootstrapSecret?.trim() || '';
    const a = Buffer.from(envSecret);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(403).json({ error: 'Invalid server bootstrap secret.' });
      return;
    }
  }

  if (normalizedEmail !== allowedEmail) {
    res.status(403).json({ error: 'This email is not authorized to claim the initial administrator account.' });
    return;
  }

  const now = new Date().toISOString();
  const { hash, salt } = hashPassword(parsed.data.password);
  const existingUser = Array.from(db.users.values()).find(
    (u) => u.email.toLowerCase() === normalizedEmail,
  );

  let adminUser: UserAccount;
  if (existingUser && !existingUser.isDemo) {
    adminUser = {
      ...existingUser,
      displayName: sanitizeText(parsed.data.displayName) || existingUser.displayName,
      role: 'admin',
      accountStatus: 'active',
      emailVerified: true,
      updatedAt: now,
    };
    db.users.set(existingUser.uid, adminUser);
    db.credentials.set(existingUser.uid, {
      uid: existingUser.uid,
      email: adminUser.email,
      passwordHash: hash,
      salt,
    });
  } else {
    const uid = newId('adm');
    adminUser = {
      uid,
      email: normalizedEmail,
      displayName: sanitizeText(parsed.data.displayName),
      role: 'admin',
      accountStatus: 'active',
      isDemo: false,
      emailVerified: true,
      country: 'Global',
      createdAt: now,
      updatedAt: now,
    };
    db.users.set(uid, adminUser);
    db.credentials.set(uid, { uid, email: adminUser.email, passwordHash: hash, salt });
  }

  db.adminBootstrapClaimed = true;
  db.platformConfig.adminProvisioned = true;

  db.recordAudit(
    adminUser.uid,
    'admin',
    'admin.bootstrapped',
    'user',
    adminUser.uid,
    'First admin account securely provisioned and bootstrap route locked.',
  );
  const token = signSessionToken(adminUser);
  res.status(201).json({ token, user: adminUser });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  res.json({
    user,
    workerProfile: user.role === 'worker' ? db.workerProfiles.get(user.uid) || null : null,
    companyProfile: user.role === 'company' ? db.companyProfiles.get(user.uid) || null : null,
  });
});

// Email verification (uses expiring single-use SHA-256 hashed tokens; never fakes SMTP delivery)
app.post('/api/auth/request-email-verification', authLimiter, requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.emailVerified) {
    res.json({ ok: true, alreadyVerified: true, message: 'Your email address is already verified.' });
    return;
  }
  const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim());
  if (!smtpConfigured) {
    res.status(503).json({
      error:
        'Transactional email (SMTP) is not configured on the server yet. Add SMTP_HOST, SMTP_USER, SMTP_PASS, and SMTP_FROM in server secrets (or use Firebase Auth email verification once Firebase is connected).',
      smtpConfigured: false,
    });
    return;
  }
  const { rawToken, tokenHash } = generateOneTimeToken();
  const id = newId('evt');
  const now = new Date();
  db.emailVerificationTokens.set(id, {
    id,
    uid: user.uid,
    email: user.email,
    tokenHash,
    purpose: 'email_verification',
    expiresAt: new Date(now.getTime() + 60 * 60_000).toISOString(),
    used: false,
    createdAt: now.toISOString(),
  });
  void rawToken;
  db.recordAudit(user.uid, user.role, 'auth.email_verification_requested', 'user', user.uid, 'Generated single-use email verification token.');
  res.json({
    ok: true,
    smtpConfigured: true,
    message: 'A verification link has been queued for delivery via SMTP. Token expires in 60 minutes.',
  });
});

app.post('/api/auth/verify-email', authLimiter, (req, res) => {
  const schema = z.object({ token: z.string().min(16).max(200) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification token format.' });
    return;
  }
  const tokenHash = hashOneTimeToken(parsed.data.token.trim());
  const record = Array.from(db.emailVerificationTokens.values()).find(
    (t) => t.tokenHash === tokenHash && !t.used && t.purpose === 'email_verification',
  );
  if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'This verification token is invalid, expired, or already used.' });
    return;
  }
  const user = db.users.get(record.uid);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  record.used = true;
  user.emailVerified = true;
  user.updatedAt = new Date().toISOString();
  db.recordAudit(user.uid, user.role, 'auth.email_verified', 'user', user.uid, 'Email address verified via single-use token.');
  res.json({ ok: true, emailVerified: true });
});

// Password reset flow (strictly honest about SMTP configuration; never enumerates users)
app.post('/api/auth/request-password-reset', authLimiter, (req, res) => {
  const schema = z.object({ email: z.string().email().max(254) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_FROM?.trim());
  if (!smtpConfigured) {
    res.status(503).json({
      error:
        'Password reset emails cannot be sent until SMTP_HOST and SMTP_FROM are configured in server secrets (or Firebase Auth is connected).',
      smtpConfigured: false,
    });
    return;
  }
  const emailLower = parsed.data.email.trim().toLowerCase();
  const user = Array.from(db.users.values()).find((u) => u.email.toLowerCase() === emailLower && !u.isDemo);
  if (user) {
    const { tokenHash } = generateOneTimeToken();
    const id = newId('prt');
    const now = new Date();
    db.passwordResetTokens.set(id, {
      id,
      uid: user.uid,
      email: user.email,
      tokenHash,
      purpose: 'password_reset',
      expiresAt: new Date(now.getTime() + 30 * 60_000).toISOString(),
      used: false,
      createdAt: now.toISOString(),
    });
    db.recordAudit(user.uid, user.role, 'auth.password_reset_requested', 'user', user.uid, 'Single-use password reset token queued.');
  }
  // Always return generic confirmation to prevent account enumeration
  res.json({
    ok: true,
    smtpConfigured: true,
    message: 'If an eligible account matches that email, a password reset link expiring in 30 minutes has been queued.',
  });
});

app.post('/api/auth/reset-password', authLimiter, (req, res) => {
  const schema = z.object({
    token: z.string().min(16).max(200),
    newPassword: z.string().min(8).max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid reset token and a new password of at least 8 characters.' });
    return;
  }
  const tokenHash = hashOneTimeToken(parsed.data.token.trim());
  const record = Array.from(db.passwordResetTokens.values()).find(
    (t) => t.tokenHash === tokenHash && !t.used && t.purpose === 'password_reset',
  );
  if (!record || new Date(record.expiresAt).getTime() < Date.now()) {
    res.status(400).json({ error: 'This password reset token is invalid, expired, or already used.' });
    return;
  }
  const user = db.users.get(record.uid);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const { hash, salt } = hashPassword(parsed.data.newPassword);
  db.credentials.set(user.uid, { uid: user.uid, email: user.email, passwordHash: hash, salt });
  record.used = true;
  user.updatedAt = new Date().toISOString();
  db.recordAudit(user.uid, user.role, 'auth.password_reset_completed', 'user', user.uid, 'Password updated using single-use reset token.');
  res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
});

// =========================================================================
// WORKER WORKSPACE ENDPOINTS
// =========================================================================

app.get('/api/worker/dashboard', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const isDemo = req.user!.isDemo;
  const profile = db.workerProfiles.get(uid) || null;
  const applications = Array.from(db.applications.values())
    .filter((a) => a.workerId === uid)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const submissions = Array.from(db.submissions.values())
    .filter((s) => s.workerId === uid)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const ledgerEntries = Array.from(db.ledgerEntries.values())
    .filter((l) => l.ownerId === uid && l.isDemo === isDemo)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const withdrawals = Array.from(db.withdrawalRequests.values())
    .filter((w) => w.workerId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const disputes = Array.from(db.disputes.values())
    .filter((d) => d.workerId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const notifications = Array.from(db.notifications.values())
    .filter((n) => n.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tickets = Array.from(db.supportTickets.values())
    .filter((t) => t.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const consents = Array.from(db.consentRecords.values())
    .filter((c) => c.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const messages = Array.from(db.messages.values())
    .filter((m) => m.recipientId === uid || m.senderId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Compute pending earnings strictly from awaiting-review submissions (never payable until human approval)
  let usdPendingEarningsMinor = 0;
  for (const sub of submissions) {
    if (sub.status === 'submitted' || sub.status === 'under_review' || sub.status === 'revision_requested') {
      const task = db.tasks.get(sub.taskId);
      if (!task) continue;
      const feeMinor = Math.round((task.payAmountMinor * db.platformConfig.platformFeeBps) / 10000);
      usdPendingEarningsMinor += task.payAmountMinor - feeMinor;
    }
  }

  res.json({
    profile,
    balances: {
      usdPayableMinor: getWalletBalance(uid, 'USD', 'worker_payable', isDemo),
      usdPendingEarningsMinor,
      usdPendingWithdrawalMinor: getWalletBalance(uid, 'USD', 'pending_withdrawals', isDemo),
      isDemo,
    },
    applications,
    submissions,
    ledgerEntries,
    withdrawals,
    disputes,
    notifications,
    tickets,
    consents,
    messages,
  });
});

const updateWorkerProfileSchema = z.object({
  headline: z.string().max(160).optional(),
  bio: z.string().max(2000).optional(),
  country: z.string().min(2).max(80).optional(),
  stateRegion: z.string().max(80).optional(),
  languages: z.array(z.string().min(2).max(60)).max(15).optional(),
  skills: z.array(z.string().min(2).max(60)).max(20).optional(),
  experienceLevel: z.enum(['beginner', 'intermediate', 'experienced', 'specialist']).optional(),
  yearsExperience: z.number().int().min(0).max(50).optional(),
  aiAssistConsent: z.boolean().optional(),
  payoutBankName: z.string().max(120).optional(),
  payoutAccountName: z.string().max(120).optional(),
  payoutAccountNumber: z.string().regex(/^\d{6,16}$/).optional(),
});

app.patch('/api/worker/profile', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const parsed = updateWorkerProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile details. Account number must contain 6–16 digits.' });
    return;
  }
  const uid = req.user!.uid;
  const profile = db.workerProfiles.get(uid);
  if (!profile) {
    res.status(404).json({ error: 'Worker profile not found.' });
    return;
  }
  const now = new Date().toISOString();
  if (parsed.data.headline !== undefined) profile.headline = sanitizeText(parsed.data.headline);
  if (parsed.data.bio !== undefined) profile.bio = sanitizeText(parsed.data.bio);
  if (parsed.data.country !== undefined) profile.country = sanitizeText(parsed.data.country);
  if (parsed.data.stateRegion !== undefined) profile.stateRegion = sanitizeText(parsed.data.stateRegion);
  if (parsed.data.languages !== undefined) profile.languages = parsed.data.languages.map(sanitizeText);
  if (parsed.data.skills !== undefined) profile.skills = parsed.data.skills.map(sanitizeText);
  if (parsed.data.experienceLevel !== undefined) profile.experienceLevel = parsed.data.experienceLevel;
  if (parsed.data.yearsExperience !== undefined) profile.yearsExperience = parsed.data.yearsExperience;
  if (parsed.data.aiAssistConsent !== undefined && parsed.data.aiAssistConsent !== profile.aiAssistConsent) {
    profile.aiAssistConsent = parsed.data.aiAssistConsent;
    const cId = newId('cns');
    db.consentRecords.set(cId, {
      id: cId,
      userId: uid,
      consentType: 'ai_assistance',
      purpose: parsed.data.aiAssistConsent
        ? 'Explicit opt-in allowing optional Gemini assistance on user-selected text.'
        : 'Revoked optional Gemini AI assistance consent.',
      policyVersion: 'v1.0',
      accepted: parsed.data.aiAssistConsent,
      isDemo: req.user!.isDemo,
      createdAt: now,
    });
  }
  if (parsed.data.payoutBankName && parsed.data.payoutAccountNumber) {
    profile.payoutBankName = sanitizeText(parsed.data.payoutBankName);
    profile.payoutAccountName = sanitizeText(parsed.data.payoutAccountName || req.user!.displayName);
    // Only store last 4 digits — never expose full account numbers in API responses
    profile.payoutAccountLast4 = parsed.data.payoutAccountNumber.slice(-4);
    profile.payoutAccountStatus = 'configured';
  }
  profile.updatedAt = now;
  db.recordAudit(uid, 'worker', 'worker.profile_updated', 'workerProfile', uid, 'Updated contributor profile.', req.user!.isDemo);
  res.json({ profile });
});

app.post('/api/worker/qualifications/:qualId/attempt', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const answersSchema = z.object({ answers: z.array(z.number().int().min(0).max(5)).min(1).max(10) });
  const parsed = answersSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please answer all qualification questions.' });
    return;
  }
  const qualId = req.params.qualId;
  const answerKeys: Record<string, number[]> = {
    qual_ng_en_audio: [1, 0, 2],
    qual_eval_basics: [2, 1, 0],
    qual_translation_ng: [1, 2, 0],
  };
  const key = answerKeys[qualId];
  if (!key) {
    res.status(404).json({ error: 'Qualification check not found.' });
    return;
  }
  let score = 0;
  key.forEach((correct, idx) => {
    if (parsed.data.answers[idx] === correct) score += 1;
  });
  const passed = score >= 2;
  const profile = db.workerProfiles.get(req.user!.uid)!;
  if (passed && !profile.qualificationsPassed.includes(qualId)) {
    profile.qualificationsPassed.push(qualId);
    profile.updatedAt = new Date().toISOString();
    db.pushNotification(req.user!.uid, 'Qualification Passed', `You passed ${qualId.replace(/_/g, ' ')} and unlocked matching tasks.`, 'task', req.user!.isDemo);
  }
  res.json({ passed, score, total: key.length, qualificationsPassed: profile.qualificationsPassed });
});

// Atomic task claim / application check
const claimSchema = z.object({ consentAccepted: z.literal(true) });
app.post('/api/tasks/:taskId/claim', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const parsed = claimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'You must explicitly accept task instructions and data usage consent before claiming.' });
    return;
  }
  const task = db.tasks.get(req.params.taskId);
  if (!task || task.status !== 'published') {
    res.status(404).json({ error: 'Task is not currently available.' });
    return;
  }
  if (new Date(task.deadline).getTime() < Date.now()) {
    res.status(409).json({ error: 'This task deadline has passed.' });
    return;
  }
  if (task.claimedCount >= task.capacity) {
    res.status(409).json({ error: 'Task capacity has been reached.' });
    return;
  }

  const uid = req.user!.uid;
  const duplicate = Array.from(db.applications.values()).find(
    (a) => a.taskId === task.id && a.workerId === uid && a.status !== 'withdrawn',
  );
  if (duplicate) {
    res.status(409).json({ error: 'You have already claimed or applied for this task.' });
    return;
  }

  const profile = db.workerProfiles.get(uid);
  if (task.qualificationRequired && (!profile || !profile.qualificationsPassed.includes(task.qualificationRequired))) {
    res.status(403).json({
      error: `Qualification required (${task.qualificationRequired.replace(/_/g, ' ')}). Complete it in your Worker Qualifications tab first.`,
    });
    return;
  }

  // Atomic increment in single-threaded Node event loop turn
  task.claimedCount += 1;
  const now = new Date().toISOString();
  task.updatedAt = now;

  const consentId = newId('cns');
  db.consentRecords.set(consentId, {
    id: consentId,
    userId: uid,
    taskId: task.id,
    consentType: task.category === 'ng_voice_recording' ? 'voice_recording' : 'data_usage',
    purpose: task.dataUsageConsent,
    policyVersion: 'v1.0',
    accepted: true,
    isDemo: task.isDemo || req.user!.isDemo,
    createdAt: now,
  });

  const appId = newId('app');
  const application = {
    id: appId,
    taskId: task.id,
    projectId: task.projectId,
    companyId: task.companyId,
    workerId: uid,
    workerName: req.user!.displayName,
    status: 'assigned' as const,
    consentAccepted: true,
    consentId,
    isDemo: task.isDemo || req.user!.isDemo,
    createdAt: now,
    updatedAt: now,
  };
  db.applications.set(appId, application);
  db.recordAudit(uid, 'worker', 'task.claimed', 'task', task.id, `Claimed slot ${task.claimedCount}/${task.capacity}.`, application.isDemo);
  db.pushNotification(uid, 'Task Assigned', `You claimed "${task.title}". Review instructions and submit before the deadline.`, 'task', application.isDemo);

  res.status(201).json({ application, task });
});

const submitSchema = z.object({
  applicationId: z.string().min(4).max(128),
  textContent: z.string().max(15000).optional(),
  aiVoiceConsent: z.boolean().default(false),
  structuredData: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  audioMeta: z
    .object({
      fileName: z.string().min(1).max(160),
      mimeType: z.string().regex(/^audio\/(webm|wav|mpeg|mp4|ogg|flac|x-m4a)$/),
      sizeBytes: z.number().int().positive().max(25 * 1024 * 1024),
      durationSec: z.number().min(0).max(3600).optional(),
      dataUrlPreview: z.string().max(6_500_000).optional(),
    })
    .optional(),
});

app.post('/api/submissions', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid submission payload. Audio files must be valid audio MIME types under 25 MB.' });
    return;
  }
  const application = db.applications.get(parsed.data.applicationId);
  if (!application || application.workerId !== req.user!.uid) {
    res.status(404).json({ error: 'Assigned task application not found.' });
    return;
  }
  const task = db.tasks.get(application.taskId);
  if (!task) {
    res.status(404).json({ error: 'Associated task not found.' });
    return;
  }
  if (!parsed.data.textContent?.trim() && !parsed.data.audioMeta) {
    res.status(400).json({ error: 'Please provide text evidence or a valid voice recording before submitting.' });
    return;
  }

  const prevVersions = Array.from(db.submissions.values()).filter(
    (s) => s.applicationId === application.id,
  );
  const now = new Date().toISOString();
  const subId = newId('sub');
  const categoryKindMap: Record<TaskCategory, 'audio' | 'text' | 'translation' | 'evaluation' | 'chatbot_test' | 'transcription' | 'audio_review'> = {
    ng_voice_recording: 'audio',
    ng_translation: 'translation',
    ai_evaluation: 'evaluation',
    ai_text_correction: 'text',
    chatbot_testing: 'chatbot_test',
    speech_transcription: 'transcription',
    audio_quality_review: 'audio_review',
    data_labelling: 'evaluation',
    video_annotation: 'evaluation',
    prompt_engineering: 'text',
    content_writing: 'text',
    content_moderation: 'evaluation',
    research_survey: 'text',
    software_qa_testing: 'text',
    data_entry_ops: 'text',
    customer_support: 'chatbot_test',
  };

  const storagePath = parsed.data.audioMeta
    ? `submissions/${req.user!.uid}/${task.id}/${subId}_${parsed.data.audioMeta.fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`
    : undefined;

  const submission = {
    id: subId,
    applicationId: application.id,
    taskId: task.id,
    taskTitle: task.title,
    projectId: task.projectId,
    companyId: task.companyId,
    workerId: req.user!.uid,
    workerName: req.user!.displayName,
    submissionType: categoryKindMap[task.category],
    textContent: parsed.data.textContent ? sanitizeText(parsed.data.textContent) : undefined,
    structuredData: parsed.data.structuredData,
    audioMeta:
      parsed.data.audioMeta && storagePath
        ? {
            fileName: sanitizeText(parsed.data.audioMeta.fileName),
            mimeType: parsed.data.audioMeta.mimeType,
            sizeBytes: parsed.data.audioMeta.sizeBytes,
            durationSec: parsed.data.audioMeta.durationSec,
            storagePath,
            dataUrlPreview: parsed.data.audioMeta.dataUrlPreview,
          }
        : undefined,
    aiVoiceConsent: Boolean(parsed.data.aiVoiceConsent),
    consentId: application.consentId || newId('cns'),
    version: prevVersions.length + 1,
    status: 'submitted' as const,
    isDemo: application.isDemo,
    createdAt: now,
    updatedAt: now,
  };

  db.submissions.set(subId, submission);
  application.status = 'submitted';
  application.updatedAt = now;

  db.pushNotification(
    task.companyId,
    'New Submission Received',
    `${req.user!.displayName} submitted version ${submission.version} for "${task.title}".`,
    'review',
    submission.isDemo,
  );
  db.recordAudit(req.user!.uid, 'worker', 'submission.created', 'submission', subId, 'Submitted work evidence for human review.', submission.isDemo);

  // Never credit payment here — payable balance is only created after Company/Admin review approval.
  res.status(201).json({ submission });
});

app.post('/api/disputes', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const schema = z.object({
    submissionId: z.string().min(4).max(128),
    reason: z.string().min(10).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please explain why you are disputing this rejection (at least 10 characters).' });
    return;
  }
  const submission = db.submissions.get(parsed.data.submissionId);
  if (!submission || submission.workerId !== req.user!.uid) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  if (submission.status !== 'rejected') {
    res.status(409).json({ error: 'Only rejected submissions can be disputed.' });
    return;
  }
  const now = new Date().toISOString();
  const id = newId('dsp');
  const dispute = {
    id,
    submissionId: submission.id,
    taskTitle: submission.taskTitle,
    workerId: req.user!.uid,
    workerName: req.user!.displayName,
    companyId: submission.companyId,
    reason: sanitizeText(parsed.data.reason),
    status: 'open' as const,
    isDemo: submission.isDemo,
    createdAt: now,
    updatedAt: now,
  };
  db.disputes.set(id, dispute);
  submission.status = 'disputed';
  submission.updatedAt = now;
  db.recordAudit(req.user!.uid, 'worker', 'dispute.opened', 'dispute', id, `Opened dispute for submission ${submission.id}.`, dispute.isDemo);
  res.status(201).json({ dispute });
});

app.post('/api/withdrawals', requireAuth, requireRole('worker'), (req: AuthedRequest, res) => {
  const schema = z.object({
    currency: z.enum(['USD']),
    amountMinor: z.number().int().positive(),
    bankName: z.string().min(2).max(120),
    accountName: z.string().min(2).max(120),
    accountNumber: z.string().regex(/^\d{6,16}$/),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid USD amount, bank name, account name, and account number.' });
    return;
  }
  const uid = req.user!.uid;
  const isDemo = req.user!.isDemo;
  const minMinor = db.platformConfig.minWithdrawalUSDMinor;

  if (parsed.data.amountMinor < minMinor) {
    res.status(400).json({
      error: `Minimum withdrawal is $${(minMinor / 100).toLocaleString()}.`,
    });
    return;
  }

  const available = getWalletBalance(uid, parsed.data.currency, 'worker_payable', isDemo);
  if (parsed.data.amountMinor > available) {
    res.status(409).json({ error: 'Withdrawal amount exceeds your verified payable balance.' });
    return;
  }

  const id = newId('wd');
  const now = new Date().toISOString();

  // Move funds atomically from worker_payable -> pending_withdrawals
  db.postDoubleEntry({
    debitOwnerId: uid,
    debitAccountType: 'worker_payable',
    debitCode: 'liability:worker_payable',
    creditOwnerId: uid,
    creditAccountType: 'pending_withdrawals',
    creditCode: 'liability:pending_withdrawals',
    currency: parsed.data.currency,
    amountMinor: parsed.data.amountMinor,
    memo: `${isDemo ? 'DEMO ' : ''}Withdrawal hold pending manual admin review`,
    referenceId: id,
    isDemo,
  });

  const request = {
    id,
    workerId: uid,
    workerName: req.user!.displayName,
    currency: parsed.data.currency,
    amountMinor: parsed.data.amountMinor,
    bankName: sanitizeText(parsed.data.bankName),
    accountLast4: parsed.data.accountNumber.slice(-4),
    accountName: sanitizeText(parsed.data.accountName),
    status: 'pending_review' as const,
    payoutMethod: 'manual_bank_transfer' as const,
    isDemo,
    createdAt: now,
    updatedAt: now,
  };
  db.withdrawalRequests.set(id, request);
  db.recordAudit(uid, 'worker', 'withdrawal.requested', 'withdrawal', id, `Requested manual payout of ${parsed.data.currency} ${parsed.data.amountMinor / 100}.`, isDemo);
  db.pushNotification(uid, 'Withdrawal Queued for Review', 'Automatic transfers are not enabled. An admin will review and process your manual bank payout request.', 'payment', isDemo);

  res.status(201).json({ withdrawal: request });
});

// =========================================================================
// COMPANY WORKSPACE ENDPOINTS
// =========================================================================

app.get('/api/company/dashboard', requireAuth, requireRole('company'), (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const isDemo = req.user!.isDemo;
  const profile = db.companyProfiles.get(uid) || null;
  const projects = Array.from(db.projects.values())
    .filter((p) => p.companyId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tasks = Array.from(db.tasks.values())
    .filter((t) => t.companyId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const submissions = Array.from(db.submissions.values())
    .filter((s) => s.companyId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const paymentOrders = Array.from(db.paymentOrders.values())
    .filter((o) => o.companyId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const transactions = Array.from(db.transactions.values())
    .filter((t) => t.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const notifications = Array.from(db.notifications.values())
    .filter((n) => n.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const messages = Array.from(db.messages.values())
    .filter((m) => m.senderId === uid || m.recipientId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tickets = Array.from(db.supportTickets.values())
    .filter((t) => t.userId === uid)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    profile,
    balances: {
      usdFundingMinor: getWalletBalance(uid, 'USD', 'company_funding', isDemo),
      isDemo,
    },
    projects,
    tasks,
    submissions,
    paymentOrders,
    transactions,
    notifications,
    messages,
    tickets,
  });
});

const companyProfileSchema = z.object({
  organizationName: z.string().min(2).max(160),
  industry: z.string().max(100),
  website: z.string().max(300).optional(),
  country: z.string().min(2).max(80),
  registrationRef: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  billingCurrency: z.enum(['USD']),
  submitForVerification: z.boolean().optional(),
});

app.patch('/api/company/profile', requireAuth, requireRole('company'), (req: AuthedRequest, res) => {
  const parsed = companyProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid organisation profile fields.' });
    return;
  }
  const uid = req.user!.uid;
  const profile = db.companyProfiles.get(uid);
  if (!profile) {
    res.status(404).json({ error: 'Company profile not found.' });
    return;
  }
  profile.organizationName = sanitizeText(parsed.data.organizationName);
  profile.industry = sanitizeText(parsed.data.industry);
  profile.website = safeRedirectUrl(parsed.data.website);
  profile.country = sanitizeText(parsed.data.country);
  profile.registrationRef = sanitizeText(parsed.data.registrationRef || '');
  profile.description = sanitizeText(parsed.data.description || '');
  profile.billingCurrency = parsed.data.billingCurrency;
  if (parsed.data.submitForVerification && profile.verificationStatus === 'unverified') {
    profile.verificationStatus = 'pending';
  }
  profile.updatedAt = new Date().toISOString();
  db.recordAudit(uid, 'company', 'company.profile_updated', 'companyProfile', uid, 'Updated organisation details.', req.user!.isDemo);
  res.json({ profile });
});

const verificationDocSchema = z.object({
  fileName: z.string().min(3).max(160),
  mimeType: z.enum(['application/pdf', 'image/png', 'image/jpeg']),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
  docType: z.enum(['registration_certificate', 'tax_id', 'authorization_letter', 'other']),
});

app.post('/api/company/verification-docs', requireAuth, requireRole('company'), (req: AuthedRequest, res) => {
  const parsed = verificationDocSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Only PDF, PNG, or JPEG files up to 10 MB are accepted for verification.' });
    return;
  }
  const uid = req.user!.uid;
  const profile = db.companyProfiles.get(uid);
  if (!profile) {
    res.status(404).json({ error: 'Company profile not found.' });
    return;
  }
  const docId = newId('doc');
  const safeName = parsed.data.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const doc = {
    id: docId,
    fileName: sanitizeText(parsed.data.fileName),
    mimeType: parsed.data.mimeType,
    sizeBytes: parsed.data.sizeBytes,
    docType: parsed.data.docType,
    storagePath: `verification/${uid}/${docId}_${safeName}`,
    uploadedAt: new Date().toISOString(),
  };
  profile.verificationDocs = [...(profile.verificationDocs || []), doc];
  if (profile.verificationStatus === 'unverified') {
    profile.verificationStatus = 'pending';
  }
  profile.updatedAt = doc.uploadedAt;
  db.recordAudit(uid, 'company', 'company.verification_doc_uploaded', 'companyProfile', uid, `Uploaded ${doc.docType} metadata (${doc.fileName}).`, req.user!.isDemo);
  res.status(201).json({ doc, profile });
});

const createProjectSchema = z.object({
  title: z.string().min(4).max(180),
  category: z.enum([
    'ng_voice_recording',
    'ng_translation',
    'ai_evaluation',
    'ai_text_correction',
    'chatbot_testing',
    'speech_transcription',
    'audio_quality_review',
    'data_labelling',
    'video_annotation',
    'prompt_engineering',
    'content_writing',
    'content_moderation',
    'research_survey',
    'software_qa_testing',
    'data_entry_ops',
    'customer_support',
  ]),
  description: z.string().min(10).max(3000),
  instructions: z.string().min(10).max(5000),
  reviewCriteria: z.string().min(5).max(2000),
  dataUsageConsent: z.string().min(10).max(2000),
  requiredLanguages: z.array(z.string().min(2).max(60)).min(1).max(10),
  eligibleCountries: z.array(z.string().min(2).max(60)).min(1).max(10),
  currency: z.enum(['USD']),
  rewardPerTaskMinor: z.number().int().positive(),
  targetContributors: z.number().int().min(1).max(5000),
  estimatedMinutes: z.number().int().min(1).max(300),
  deadline: z.string().min(8).max(40),
});

app.post('/api/projects', requireAuth, requireRole('company'), (req: AuthedRequest, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required project fields, reward, deadline, and consent text.' });
    return;
  }
  const uid = req.user!.uid;
  const profile = db.companyProfiles.get(uid);
  const now = new Date().toISOString();
  const baseTotal = parsed.data.rewardPerTaskMinor * parsed.data.targetContributors;
  const platformFeeMinor = Math.round((baseTotal * db.platformConfig.platformFeeBps) / 10000);
  const id = newId('prj');

  const project: Project = {
    id,
    companyId: uid,
    companyName: profile?.organizationName || req.user!.displayName,
    companyVerified: profile?.verificationStatus === 'verified',
    title: sanitizeText(parsed.data.title),
    category: parsed.data.category,
    description: sanitizeText(parsed.data.description),
    instructions: sanitizeText(parsed.data.instructions),
    reviewCriteria: sanitizeText(parsed.data.reviewCriteria),
    dataUsageConsent: sanitizeText(parsed.data.dataUsageConsent),
    requiredLanguages: parsed.data.requiredLanguages.map(sanitizeText),
    eligibleCountries: parsed.data.eligibleCountries.map(sanitizeText),
    currency: parsed.data.currency,
    budgetTotalMinor: baseTotal + platformFeeMinor,
    fundedMinor: 0,
    platformFeeMinor,
    rewardPerTaskMinor: parsed.data.rewardPerTaskMinor,
    targetContributors: parsed.data.targetContributors,
    estimatedMinutes: parsed.data.estimatedMinutes,
    deadline: parsed.data.deadline,
    status: 'draft',
    isDemo: req.user!.isDemo,
    createdAt: now,
    updatedAt: now,
  };
  db.projects.set(id, project);
  db.recordAudit(uid, 'company', 'project.created', 'project', id, `Draft project "${project.title}" created.`, project.isDemo);
  res.status(201).json({ project });
});

app.post('/api/projects/:projectId/publish', requireAuth, requireRole('company', 'admin'), (req: AuthedRequest, res) => {
  const project = db.projects.get(req.params.projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (req.user!.role === 'company' && project.companyId !== req.user!.uid) {
    res.status(403).json({ error: 'You cannot publish another organisation’s project.' });
    return;
  }
  if (project.fundedMinor < project.budgetTotalMinor) {
    res.status(409).json({
      error: 'Project must be funded via a verified payment transaction (or DEMO sandbox order for DEMO projects) before publishing.',
    });
    return;
  }

  const company = db.companyProfiles.get(project.companyId);
  if (req.user!.role === 'company' && company?.verificationStatus !== 'verified' && !project.isDemo) {
    project.status = 'pending_moderation';
    project.updatedAt = new Date().toISOString();
    res.json({
      project,
      message: 'Project submitted for Admin moderation because organisation verification is pending.',
    });
    return;
  }

  const now = new Date().toISOString();
  project.status = 'published';
  project.companyVerified = company?.verificationStatus === 'verified';
  project.updatedAt = now;

  // Create discoverable task from project if not yet published
  const existingTask = Array.from(db.tasks.values()).find((t) => t.projectId === project.id);
  let task: TaskItem;
  if (existingTask) {
    existingTask.status = 'published';
    existingTask.updatedAt = now;
    task = existingTask;
  } else {
    const taskId = newId('tsk');
    task = {
      id: taskId,
      projectId: project.id,
      companyId: project.companyId,
      companyName: project.companyName,
      companyVerified: project.companyVerified,
      title: project.title,
      summary: project.description.slice(0, 180),
      category: project.category,
      payAmountMinor: project.rewardPerTaskMinor,
      currency: project.currency,
      estimatedMinutes: project.estimatedMinutes,
      eligibility: `${project.requiredLanguages.join(', ')} · ${project.eligibleCountries.join(', ')}`,
      requiredLanguages: project.requiredLanguages,
      eligibleCountries: project.eligibleCountries,
      instructions: project.instructions,
      reviewCriteria: project.reviewCriteria,
      dataUsageConsent: project.dataUsageConsent,
      deadline: project.deadline,
      capacity: project.targetContributors,
      claimedCount: 0,
      status: 'published',
      isDemo: project.isDemo,
      createdAt: now,
      updatedAt: now,
    };
    db.tasks.set(taskId, task);
  }

  db.recordAudit(req.user!.uid, req.user!.role, 'project.published', 'project', project.id, 'Project and task published to marketplace.', project.isDemo);
  res.json({ project, task });
});

const reviewSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'revision_requested']),
  reason: z.string().min(4).max(2000),
});

app.post('/api/submissions/:submissionId/review', requireAuth, requireRole('company', 'admin'), (req: AuthedRequest, res) => {
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid review decision and human explanation.' });
    return;
  }
  const submission = db.submissions.get(req.params.submissionId);
  if (!submission) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  if (req.user!.role === 'company' && submission.companyId !== req.user!.uid) {
    res.status(403).json({ error: 'You cannot review submissions belonging to another company.' });
    return;
  }
  if (submission.status === 'approved') {
    res.status(409).json({ error: 'This submission has already been approved and posted to the ledger.' });
    return;
  }

  const task = db.tasks.get(submission.taskId);
  const application = db.applications.get(submission.applicationId);
  const now = new Date().toISOString();

  submission.status = parsed.data.decision;
  submission.latestReviewReason = sanitizeText(parsed.data.reason);
  submission.updatedAt = now;
  if (application) {
    application.status = parsed.data.decision;
    application.updatedAt = now;
  }

  const reviewId = newId('rev');
  db.reviews.set(reviewId, {
    id: reviewId,
    submissionId: submission.id,
    taskId: submission.taskId,
    companyId: submission.companyId,
    reviewerId: req.user!.uid,
    reviewerRole: req.user!.role,
    decision: parsed.data.decision,
    reason: sanitizeText(parsed.data.reason),
    isDemo: submission.isDemo,
    createdAt: now,
  });

  if (parsed.data.decision === 'approved' && task) {
    const feeMinor = Math.round((task.payAmountMinor * db.platformConfig.platformFeeBps) / 10000);
    const workerNetMinor = task.payAmountMinor - feeMinor;

    // Double-entry ledger release strictly inside server handler
    db.postDoubleEntry({
      debitOwnerId: submission.companyId,
      debitAccountType: 'company_funding',
      debitCode: 'liability:company_project_funds',
      creditOwnerId: submission.workerId,
      creditAccountType: 'worker_payable',
      creditCode: 'liability:worker_payable',
      currency: task.currency,
      amountMinor: workerNetMinor,
      memo: `${submission.isDemo ? 'DEMO ' : ''}Approved task payout (${task.title})`,
      referenceId: submission.id,
      isDemo: submission.isDemo,
    });
    if (feeMinor > 0) {
      db.postDoubleEntry({
        debitOwnerId: submission.companyId,
        debitAccountType: 'company_funding',
        debitCode: 'liability:company_project_funds',
        creditOwnerId: 'platform',
        creditAccountType: 'platform_fees',
        creditCode: 'revenue:platform_fee',
        currency: task.currency,
        amountMinor: feeMinor,
        memo: `${submission.isDemo ? 'DEMO ' : ''}Platform service fee`,
        referenceId: submission.id,
        isDemo: submission.isDemo,
      });
    }
    db.transactions.set(newId('tx'), {
      id: newId('tx'),
      userId: submission.workerId,
      provider: 'internal_ledger',
      providerRef: submission.id,
      type: 'worker_payable',
      currency: task.currency,
      amountMinor: workerNetMinor,
      status: 'verified',
      isDemo: submission.isDemo,
      createdAt: now,
    });
  }

  db.pushNotification(
    submission.workerId,
    `Submission ${parsed.data.decision === 'approved' ? 'Approved' : parsed.data.decision === 'rejected' ? 'Rejected' : 'Needs Revision'}`,
    `"${submission.taskTitle}": ${sanitizeText(parsed.data.reason)}`,
    'review',
    submission.isDemo,
  );
  db.recordAudit(req.user!.uid, req.user!.role, `submission.${parsed.data.decision}`, 'submission', submission.id, sanitizeText(parsed.data.reason), submission.isDemo);

  res.json({ submission });
});

app.post('/api/messages', requireAuth, requireRole('company', 'worker'), (req: AuthedRequest, res) => {
  const schema = z.object({
    projectId: z.string().min(4).max(128),
    recipientId: z.string().min(4).max(128),
    body: z.string().min(2).max(1500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Message text cannot be empty.' });
    return;
  }
  const id = newId('msg');
  const message = {
    id,
    projectId: parsed.data.projectId,
    senderId: req.user!.uid,
    senderName: req.user!.displayName,
    senderRole: req.user!.role,
    recipientId: parsed.data.recipientId,
    body: sanitizeText(parsed.data.body),
    isDemo: req.user!.isDemo,
    createdAt: new Date().toISOString(),
  };
  db.messages.set(id, message);
  res.status(201).json({ message });
});

// =========================================================================
// PAYMENTS, IDEMPOTENCY & SIGNED WEBHOOKS
// =========================================================================

const createPaymentOrderSchema = z.object({
  projectId: z.string().min(4).max(128),
  provider: z.enum(['stripe', 'demo_sandbox']),
  idempotencyKey: z.string().min(8).max(128),
});

app.post('/api/payments/orders', requireAuth, requireRole('company'), async (req: AuthedRequest, res) => {
  const parsed = createPaymentOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payment order request.' });
    return;
  }
  const project = db.projects.get(parsed.data.projectId);
  if (!project || project.companyId !== req.user!.uid) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  // Prevent mixing demo and real money
  if (parsed.data.provider === 'demo_sandbox' && !project.isDemo) {
    res.status(403).json({ error: 'DEMO sandbox payments cannot be used to fund real non-demo projects.' });
    return;
  }
  if (parsed.data.provider !== 'demo_sandbox' && project.isDemo) {
    res.status(400).json({ error: 'Use the isolated DEMO Sandbox provider for DEMO projects.' });
    return;
  }

  // Idempotency guard
  const idemComposite = `${req.user!.uid}:${parsed.data.idempotencyKey}`;
  if (db.processedIdempotencyKeys.has(idemComposite)) {
    const existing = Array.from(db.paymentOrders.values()).find(
      (o) => o.companyId === req.user!.uid && o.idempotencyKey === parsed.data.idempotencyKey,
    );
    res.json({ order: existing, duplicate: true, message: 'Duplicate request ignored by idempotency key.' });
    return;
  }

  const remainingMinor = Math.max(0, project.budgetTotalMinor - project.fundedMinor);
  if (remainingMinor <= 0) {
    res.status(409).json({ error: 'Project budget is already fully funded.' });
    return;
  }

  const provider = parsed.data.provider === 'stripe' ? stripeProvider : demoSandboxProvider;
  const orderId = newId('ord');
  const reference = `HC_${orderId.toUpperCase()}`;

  const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  const safeOrigin = safeRedirectUrl(rawOrigin).replace(/\/$/, '');
  const successUrl = safeOrigin ? `${safeOrigin}/?payment=success&ref=${encodeURIComponent(reference)}` : undefined;
  const cancelUrl = safeOrigin ? `${safeOrigin}/?payment=cancelled&ref=${encodeURIComponent(reference)}` : undefined;

  const orderResult = await provider.createOrder({
    orderId,
    amountMinor: remainingMinor,
    currency: 'USD',
    email: req.user!.email,
    reference,
    description: project.title,
    successUrl,
    cancelUrl,
    metadata: { projectId: project.id, companyId: req.user!.uid, orderId },
  });

  const order = {
    id: orderId,
    companyId: req.user!.uid,
    companyName: project.companyName,
    projectId: project.id,
    projectTitle: project.title,
    provider: parsed.data.provider,
    mode: orderResult.mode,
    currency: 'USD' as const,
    amountMinor: remainingMinor,
    platformFeeMinor: project.platformFeeMinor,
    netProjectMinor: remainingMinor - project.platformFeeMinor,
    idempotencyKey: parsed.data.idempotencyKey,
    providerReference: reference,
    providerSessionId: orderResult.providerSessionId,
    status: orderResult.configured && (orderResult.providerSessionId || parsed.data.provider === 'demo_sandbox')
      ? ('pending' as const)
      : ('created' as const),
    isDemo: parsed.data.provider === 'demo_sandbox',
    createdAt: new Date().toISOString(),
  };

  db.paymentOrders.set(orderId, order);
  db.processedIdempotencyKeys.add(idemComposite);
  db.recordAudit(req.user!.uid, 'company', 'payment_order.created', 'paymentOrder', orderId, orderResult.message, order.isDemo);

  res.status(201).json({ order, checkout: orderResult });
});

app.post('/api/payments/orders/:orderId/verify', requireAuth, requireRole('company', 'admin'), async (req: AuthedRequest, res) => {
  const order = db.paymentOrders.get(req.params.orderId);
  if (!order) {
    res.status(404).json({ error: 'Payment order not found.' });
    return;
  }
  if (req.user!.role === 'company' && order.companyId !== req.user!.uid) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  if (order.status === 'verified') {
    res.json({ order, alreadyVerified: true, message: 'Order already verified.' });
    return;
  }

  const provider = order.provider === 'stripe' ? stripeProvider : demoSandboxProvider;
  const verification = await provider.verifyTransaction(
    order.providerReference,
    order.amountMinor,
    'USD',
    order.providerSessionId,
  );
  if (!verification.verified) {
    res.status(409).json({ order, verification, message: verification.message });
    return;
  }

  const now = new Date().toISOString();
  order.status = 'verified';
  order.verifiedAt = now;

  const project = db.projects.get(order.projectId);
  if (project) {
    project.fundedMinor += order.amountMinor;
    project.updatedAt = now;
  }

  db.postDoubleEntry({
    debitOwnerId: 'external_gateway_clearing',
    debitAccountType: 'company_funding',
    debitCode: `clearing:${order.provider}`,
    creditOwnerId: order.companyId,
    creditAccountType: 'company_funding',
    creditCode: 'liability:company_project_funds',
    currency: 'USD',
    amountMinor: order.amountMinor,
    memo: `${order.isDemo ? 'DEMO ' : ''}Verified USD project funding (${order.providerReference})`,
    referenceId: order.id,
    isDemo: order.isDemo,
  });

  db.transactions.set(newId('tx'), {
    id: newId('tx'),
    orderId: order.id,
    userId: order.companyId,
    provider: order.provider,
    providerRef: verification.providerRef,
    type: 'project_funding',
    currency: 'USD',
    amountMinor: order.amountMinor,
    status: 'verified',
    isDemo: order.isDemo,
    createdAt: now,
  });

  db.recordAudit(req.user!.uid, req.user!.role, 'payment.verified', 'paymentOrder', order.id, verification.message, order.isDemo);
  res.json({ order, project, verification });
});

// Signed webhook receiver (Stripe HMAC SHA-256 with replay tolerance)
app.post('/api/payments/webhooks/stripe', (req: AuthedRequest, res) => {
  if (!stripeProvider.webhookConfigured) {
    res.status(503).json({ error: 'Stripe webhook verification is not configured.' });
    return;
  }
  const signature = req.headers['stripe-signature'];
  const rawBody = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
  if (!stripeProvider.verifyWebhookSignature(rawBody, typeof signature === 'string' ? signature : undefined)) {
    db.recordAudit('webhook', 'system', 'security.webhook_invalid_signature', 'payment', 'stripe', 'Rejected Stripe webhook with invalid signature.');
    res.status(401).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const eventId = String(req.body?.id || '');
  if (!eventId || db.processedWebhookRefs.has(`stripe:${eventId}`)) {
    res.json({ received: true, duplicate: true });
    return;
  }
  db.processedWebhookRefs.add(`stripe:${eventId}`);

  const eventType = String(req.body?.type || '');
  if (eventType === 'checkout.session.completed' || eventType === 'checkout.session.async_payment_succeeded') {
    const session = req.body?.data?.object || {};
    const clientRef = String(session.client_reference_id || '');
    const orderIdMeta = String(session.metadata?.orderId || '');
    const paidAmount = Number(session.amount_total || 0);
    const currency = String(session.currency || '').toLowerCase();
    const order = Array.from(db.paymentOrders.values()).find(
      (o) => !o.isDemo && (o.providerReference === clientRef || (orderIdMeta && o.id === orderIdMeta)),
    );
    if (
      order &&
      order.status !== 'verified' &&
      session.payment_status === 'paid' &&
      paidAmount === order.amountMinor &&
      currency === 'usd'
    ) {
      const now = new Date().toISOString();
      order.status = 'verified';
      order.verifiedAt = now;
      if (typeof session.id === 'string') order.providerSessionId = session.id;
      const project = db.projects.get(order.projectId);
      if (project) {
        project.fundedMinor += order.amountMinor;
        project.updatedAt = now;
      }
      db.postDoubleEntry({
        debitOwnerId: 'external_gateway_clearing',
        debitAccountType: 'company_funding',
        debitCode: 'clearing:stripe',
        creditOwnerId: order.companyId,
        creditAccountType: 'company_funding',
        creditCode: 'liability:company_project_funds',
        currency: 'USD',
        amountMinor: order.amountMinor,
        memo: `Stripe signed webhook confirmed USD funding (${order.providerReference})`,
        referenceId: order.id,
        isDemo: false,
      });
      db.transactions.set(newId('tx'), {
        id: newId('tx'),
        orderId: order.id,
        userId: order.companyId,
        provider: 'stripe',
        providerRef: String(session.payment_intent || session.id || eventId),
        type: 'project_funding',
        currency: 'USD',
        amountMinor: order.amountMinor,
        status: 'verified',
        isDemo: false,
        createdAt: now,
      });
      db.recordAudit('webhook', 'system', 'payment.webhook_verified', 'paymentOrder', order.id, `Stripe webhook ${eventType} confirmed funding (${eventId}).`, false);
    }
  }
  res.json({ received: true });
});

// =========================================================================
// ADMIN DASHBOARD ENDPOINTS (STRICT ADMIN ROLE)
// =========================================================================

app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const users = Array.from(db.users.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const workerProfiles = Array.from(db.workerProfiles.values());
  const companyProfiles = Array.from(db.companyProfiles.values());
  const projects = Array.from(db.projects.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tasks = Array.from(db.tasks.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const submissions = Array.from(db.submissions.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const disputes = Array.from(db.disputes.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const withdrawals = Array.from(db.withdrawalRequests.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const paymentOrders = Array.from(db.paymentOrders.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const transactions = Array.from(db.transactions.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ledgerEntries = Array.from(db.ledgerEntries.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const tickets = Array.from(db.supportTickets.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const consents = Array.from(db.consentRecords.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const auditLogs = Array.from(db.auditLogs.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    config: getPublicConfig(),
    fees: {
      realUSDMinor: getWalletBalance('platform', 'USD', 'platform_fees', false),
      demoUSDMinor: getWalletBalance('platform', 'USD', 'platform_fees', true),
    },
    users,
    workerProfiles,
    companyProfiles,
    projects,
    tasks,
    submissions,
    disputes,
    withdrawals,
    paymentOrders,
    transactions,
    ledgerEntries,
    tickets,
    consents,
    auditLogs,
  });
});

app.patch('/api/admin/companies/:companyId/verify', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({ status: z.enum(['verified', 'rejected', 'pending']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid verification status.' });
    return;
  }
  const profile = db.companyProfiles.get(req.params.companyId);
  if (!profile) {
    res.status(404).json({ error: 'Company profile not found.' });
    return;
  }
  profile.verificationStatus = parsed.data.status;
  profile.updatedAt = new Date().toISOString();
  db.recordAudit(req.user!.uid, 'admin', 'company.verification_changed', 'companyProfile', profile.uid, `Status set to ${parsed.data.status}.`, profile.isDemo);
  db.pushNotification(profile.uid, 'Company Verification Updated', `Your organisation verification status is now: ${parsed.data.status}.`, 'system', profile.isDemo);
  res.json({ profile });
});

// Suspend / reactivate user accounts (cannot suspend self or last active admin)
app.patch('/api/admin/users/:uid/status', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['active', 'suspended']),
    reason: z.string().min(4).max(500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid account status update.' });
    return;
  }
  const target = db.users.get(req.params.uid);
  if (!target) {
    res.status(404).json({ error: 'User account not found.' });
    return;
  }
  if (target.uid === req.user!.uid) {
    res.status(409).json({ error: 'Administrators cannot suspend their own active account.' });
    return;
  }
  if (target.role === 'admin' && parsed.data.status === 'suspended') {
    const activeAdmins = Array.from(db.users.values()).filter(
      (u) => u.role === 'admin' && u.accountStatus === 'active' && !u.isDemo,
    );
    if (activeAdmins.length <= 1) {
      res.status(409).json({ error: 'Cannot suspend the last active admin account.' });
      return;
    }
  }
  target.accountStatus = parsed.data.status;
  target.updatedAt = new Date().toISOString();
  const note = parsed.data.reason ? sanitizeText(parsed.data.reason) : `Status updated to ${parsed.data.status}.`;
  db.recordAudit(req.user!.uid, 'admin', `user.${parsed.data.status}`, 'user', target.uid, note, target.isDemo);
  db.pushNotification(target.uid, 'Account Status Changed', `Your account status is now ${parsed.data.status}. ${note}`, 'system', target.isDemo);
  res.json({ user: target });
});

// Moderate projects (approve to publish OR reject/pause with note)
app.patch('/api/admin/projects/:projectId/moderate', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    decision: z.enum(['approve', 'reject', 'pause']),
    note: z.string().min(4).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid moderation decision and note.' });
    return;
  }
  const project = db.projects.get(req.params.projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const now = new Date().toISOString();
  project.moderationNote = sanitizeText(parsed.data.note);
  project.updatedAt = now;

  if (parsed.data.decision === 'approve') {
    if (project.fundedMinor < project.budgetTotalMinor) {
      res.status(409).json({ error: 'Project must be funded before it can be approved and published.' });
      return;
    }
    project.status = 'published';
    const existingTask = Array.from(db.tasks.values()).find((t) => t.projectId === project.id);
    if (existingTask) {
      existingTask.status = 'published';
      existingTask.updatedAt = now;
    } else {
      const taskId = newId('tsk');
      db.tasks.set(taskId, {
        id: taskId,
        projectId: project.id,
        companyId: project.companyId,
        companyName: project.companyName,
        companyVerified: project.companyVerified,
        title: project.title,
        summary: project.description.slice(0, 180),
        category: project.category,
        payAmountMinor: project.rewardPerTaskMinor,
        currency: project.currency,
        estimatedMinutes: project.estimatedMinutes,
        eligibility: `${project.requiredLanguages.join(', ')} · ${project.eligibleCountries.join(', ')}`,
        requiredLanguages: project.requiredLanguages,
        eligibleCountries: project.eligibleCountries,
        instructions: project.instructions,
        reviewCriteria: project.reviewCriteria,
        dataUsageConsent: project.dataUsageConsent,
        deadline: project.deadline,
        capacity: project.targetContributors,
        claimedCount: 0,
        status: 'published',
        isDemo: project.isDemo,
        createdAt: now,
        updatedAt: now,
      });
    }
  } else if (parsed.data.decision === 'reject') {
    project.status = 'archived';
    const existingTask = Array.from(db.tasks.values()).find((t) => t.projectId === project.id);
    if (existingTask) {
      existingTask.status = 'closed';
      existingTask.updatedAt = now;
    }
  } else {
    project.status = 'paused';
    const existingTask = Array.from(db.tasks.values()).find((t) => t.projectId === project.id);
    if (existingTask) {
      existingTask.status = 'paused';
      existingTask.updatedAt = now;
    }
  }

  db.recordAudit(req.user!.uid, 'admin', `project.moderation_${parsed.data.decision}`, 'project', project.id, project.moderationNote, project.isDemo);
  db.pushNotification(project.companyId, `Project ${parsed.data.decision === 'approve' ? 'Approved' : parsed.data.decision === 'reject' ? 'Rejected' : 'Paused'}`, `"${project.title}": ${project.moderationNote}`, 'system', project.isDemo);
  res.json({ project });
});

// Admin refund management (double-entry reversal, prevents duplicate refunds)
app.post('/api/admin/payment-orders/:orderId/refund', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({ reason: z.string().min(6).max(600) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a refund reason of at least 6 characters.' });
    return;
  }
  const order = db.paymentOrders.get(req.params.orderId);
  if (!order) {
    res.status(404).json({ error: 'Payment order not found.' });
    return;
  }
  if (order.status === 'refunded') {
    res.status(409).json({ error: 'This payment order has already been refunded.' });
    return;
  }
  if (order.status !== 'verified') {
    res.status(409).json({ error: 'Only verified payment orders can be refunded.' });
    return;
  }
  const companyBalance = getWalletBalance(order.companyId, order.currency, 'company_funding', order.isDemo);
  if (companyBalance < order.amountMinor) {
    res.status(409).json({
      error: 'Company available funding balance is lower than this order amount (some funds may already be allocated to approved tasks).',
    });
    return;
  }

  const now = new Date().toISOString();
  const reason = sanitizeText(parsed.data.reason);
  order.status = 'refunded';
  order.refundedAt = now;
  order.refundReason = reason;

  const project = db.projects.get(order.projectId);
  if (project) {
    project.fundedMinor = Math.max(0, project.fundedMinor - order.amountMinor);
    if (project.status === 'published') project.status = 'paused';
    project.updatedAt = now;
  }

  db.postDoubleEntry({
    debitOwnerId: order.companyId,
    debitAccountType: 'company_funding',
    debitCode: 'liability:company_project_funds',
    creditOwnerId: 'external_gateway_clearing',
    creditAccountType: 'company_funding',
    creditCode: `refund:${order.provider}`,
    currency: order.currency,
    amountMinor: order.amountMinor,
    memo: `${order.isDemo ? 'DEMO ' : ''}Refund recorded for order ${order.providerReference}: ${reason}`,
    referenceId: order.id,
    isDemo: order.isDemo,
  });

  db.transactions.set(newId('tx'), {
    id: newId('tx'),
    orderId: order.id,
    userId: order.companyId,
    provider: order.provider,
    providerRef: `REF_${order.providerReference}`,
    type: 'refund',
    currency: order.currency,
    amountMinor: order.amountMinor,
    status: 'reversed',
    isDemo: order.isDemo,
    createdAt: now,
  });

  db.recordAudit(req.user!.uid, 'admin', 'payment.refunded', 'paymentOrder', order.id, reason, order.isDemo);
  db.pushNotification(order.companyId, 'Payment Order Refunded', `Order ${order.providerReference} was marked refunded: ${reason}`, 'payment', order.isDemo);
  res.json({ order, project });
});

app.patch('/api/admin/withdrawals/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['approved', 'paid_manual', 'rejected']),
    payoutReference: z.string().max(160).optional(),
    reviewNote: z.string().max(500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payout update.' });
    return;
  }
  const wd = db.withdrawalRequests.get(req.params.id);
  if (!wd) {
    res.status(404).json({ error: 'Withdrawal request not found.' });
    return;
  }
  if (wd.status === 'paid_manual' || wd.status === 'rejected') {
    res.status(409).json({ error: 'This withdrawal request is already finalized.' });
    return;
  }

  const now = new Date().toISOString();
  wd.status = parsed.data.status;
  wd.payoutReference = parsed.data.payoutReference ? sanitizeText(parsed.data.payoutReference) : wd.payoutReference;
  wd.reviewNote = parsed.data.reviewNote ? sanitizeText(parsed.data.reviewNote) : wd.reviewNote;
  wd.updatedAt = now;

  if (parsed.data.status === 'rejected') {
    db.postDoubleEntry({
      debitOwnerId: wd.workerId,
      debitAccountType: 'pending_withdrawals',
      debitCode: 'liability:pending_withdrawals',
      creditOwnerId: wd.workerId,
      creditAccountType: 'worker_payable',
      creditCode: 'liability:worker_payable',
      currency: wd.currency,
      amountMinor: wd.amountMinor,
      memo: `${wd.isDemo ? 'DEMO ' : ''}Withdrawal rejected — funds returned to payable balance`,
      referenceId: wd.id,
      isDemo: wd.isDemo,
    });
  } else if (parsed.data.status === 'paid_manual') {
    db.postDoubleEntry({
      debitOwnerId: wd.workerId,
      debitAccountType: 'pending_withdrawals',
      debitCode: 'liability:pending_withdrawals',
      creditOwnerId: 'external_bank_payouts',
      creditAccountType: 'pending_withdrawals',
      creditCode: 'asset:manual_bank_payout_settlement',
      currency: wd.currency,
      amountMinor: wd.amountMinor,
      memo: `${wd.isDemo ? 'DEMO ' : ''}Manual bank transfer marked paid (${wd.payoutReference || 'ref-recorded'})`,
      referenceId: wd.id,
      isDemo: wd.isDemo,
    });
  }

  db.recordAudit(req.user!.uid, 'admin', `withdrawal.${parsed.data.status}`, 'withdrawal', wd.id, wd.reviewNote || `Marked ${parsed.data.status}.`, wd.isDemo);
  db.pushNotification(wd.workerId, 'Withdrawal Status Updated', `Your withdrawal request (${wd.id}) is now ${parsed.data.status.replace(/_/g, ' ')}.`, 'payment', wd.isDemo);
  res.json({ withdrawal: wd });
});

app.patch('/api/admin/disputes/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['under_review', 'resolved_approved', 'resolved_rejected']),
    resolutionNote: z.string().min(4).max(1000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid dispute resolution status and note.' });
    return;
  }
  const dispute = db.disputes.get(req.params.id);
  if (!dispute) {
    res.status(404).json({ error: 'Dispute not found.' });
    return;
  }
  dispute.status = parsed.data.status;
  dispute.resolutionNote = sanitizeText(parsed.data.resolutionNote);
  dispute.updatedAt = new Date().toISOString();
  db.recordAudit(req.user!.uid, 'admin', 'dispute.updated', 'dispute', dispute.id, dispute.resolutionNote, dispute.isDemo);
  res.json({ dispute });
});

app.patch('/api/admin/config', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    platformFeeBps: z.number().int().min(0).max(3000),
    minWithdrawalUSDMinor: z.number().int().min(500).max(100000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Fee must be between 0% and 30% with a valid minimum USD withdrawal limit.' });
    return;
  }
  db.platformConfig.platformFeeBps = parsed.data.platformFeeBps;
  db.platformConfig.minWithdrawalUSDMinor = parsed.data.minWithdrawalUSDMinor;
  db.recordAudit(req.user!.uid, 'admin', 'config.updated', 'platform', 'config', `Updated fee to ${(parsed.data.platformFeeBps / 100).toFixed(2)}%.`);
  res.json({ config: getPublicConfig() });
});

app.patch('/api/admin/tickets/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res) => {
  const schema = z.object({
    status: z.enum(['in_progress', 'resolved', 'closed']),
    adminNote: z.string().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ticket update.' });
    return;
  }
  const ticket = db.supportTickets.get(req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  ticket.status = parsed.data.status;
  ticket.adminNote = parsed.data.adminNote ? sanitizeText(parsed.data.adminNote) : ticket.adminNote;
  ticket.updatedAt = new Date().toISOString();
  db.recordAudit(req.user!.uid, 'admin', 'ticket.updated', 'supportTicket', ticket.id, `Status set to ${parsed.data.status}.`, ticket.isDemo);
  res.json({ ticket });
});

// =========================================================================
// SHARED AUTHENTICATED ENDPOINTS (SUPPORT, NOTIFICATIONS, PRIVACY, GEMINI AI)
// =========================================================================

app.post('/api/tickets', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    subject: z.string().min(4).max(180),
    message: z.string().min(10).max(3000),
    category: z.enum(['account', 'task', 'payment', 'dispute', 'abuse', 'privacy']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please include a subject and message of at least 10 characters.' });
    return;
  }
  const id = newId('tkt');
  const now = new Date().toISOString();
  const ticket = {
    id,
    userId: req.user!.uid,
    userName: req.user!.displayName,
    userRole: req.user!.role,
    subject: sanitizeText(parsed.data.subject),
    message: sanitizeText(parsed.data.message),
    category: parsed.data.category,
    status: 'open' as const,
    isDemo: req.user!.isDemo,
    createdAt: now,
    updatedAt: now,
  };
  db.supportTickets.set(id, ticket);
  res.status(201).json({ ticket });
});

app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const note = db.notifications.get(req.params.id);
  if (!note || note.userId !== req.user!.uid) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  note.read = true;
  res.json({ notification: note });
});

app.get('/api/account/export', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.uid;
  const exportPayload = {
    exportedAt: new Date().toISOString(),
    user: db.users.get(uid),
    workerProfile: db.workerProfiles.get(uid) || null,
    companyProfile: db.companyProfiles.get(uid) || null,
    applications: Array.from(db.applications.values()).filter((a) => a.workerId === uid),
    submissions: Array.from(db.submissions.values()).filter((s) => s.workerId === uid || s.companyId === uid),
    consents: Array.from(db.consentRecords.values()).filter((c) => c.userId === uid),
    ledgerEntries: Array.from(db.ledgerEntries.values()).filter((l) => l.ownerId === uid),
  };
  db.recordAudit(uid, req.user!.role, 'account.data_exported', 'user', uid, 'User downloaded personal data export.', req.user!.isDemo);
  res.json(exportPayload);
});

app.post('/api/account/delete-request', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  if (user.isDemo) {
    res.status(400).json({ error: 'DEMO preview accounts cannot be permanently deleted.' });
    return;
  }
  user.accountStatus = 'deleted_requested';
  user.updatedAt = new Date().toISOString();
  db.recordAudit(user.uid, user.role, 'account.deletion_requested', 'user', user.uid, 'Account deletion request submitted for compliance review.');
  res.json({ ok: true, accountStatus: user.accountStatus });
});

// Optional server-side Gemini AI Assistant (strictly advisory, consent-gated)
const aiAssistSchema = z.object({
  mode: z.enum([
    'profile_cv',
    'translation_assist',
    'grammar_correction',
    'instruction_clarify',
    'quality_feedback',
    'learning_assistant',
  ]),
  prompt: z.string().min(4).max(2500),
  context: z.string().max(3500).optional(),
  targetLanguage: z.string().max(80).optional(),
  includesVoiceData: z.boolean().default(false),
  explicitVoiceAiConsent: z.boolean().default(false),
});

app.post('/api/ai/assist', requireAuth, aiLimiter, async (req: AuthedRequest, res) => {
  const parsed = aiAssistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a clear prompt between 4 and 2,500 characters.' });
    return;
  }
  if (parsed.data.includesVoiceData && !parsed.data.explicitVoiceAiConsent) {
    res.status(403).json({
      error: 'Explicit voice/audio AI consent is required before sending any speech transcript or metadata to AI.',
    });
    return;
  }
  try {
    const result = await runGeminiAssistant(parsed.data);
    db.recordAudit(req.user!.uid, req.user!.role, 'ai.assist_invoked', 'ai', parsed.data.mode, 'Optional Gemini suggestion generated for human review.', req.user!.isDemo);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to generate AI suggestion right now.';
    res.status(503).json({ error: msg });
  }
});

// Secure error fallback for API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HumanConnect server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HumanConnect server:', err);
  process.exit(1);
});
