# HumanConnect — Setup, Security & Deployment Guide

## 1. Architecture Overview
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, responsive mobile-first workspace.
- **Backend**: Express + TypeScript (`server.ts`) with Helmet headers, rate limiting, Zod validation, scrypt password hashing, HMAC-signed in-memory session tokens, idempotent payment orders, signed webhook verification, and an isolated double-entry ledger.
- **Firebase Assets**: `firebase-blueprint.json`, `firestore.rules`, `storage.rules`, `firestore.indexes.json`, and `src/lib/firebase.ts`.
- **Optional AI**: Server-side `@google/genai` integration (`server/gemini.ts`) using `gemini-helium` for optional human-reviewed suggestions only.

## 2. Environment Variables
Copy `.env.example` to your server environment secrets (never commit real secrets):
- `GEMINI_API_KEY`: Optional server-side Gemini key.
- `VITE_FIREBASE_*`: Optional Firebase Web SDK client configuration.
- `ADMIN_BOOTSTRAP_SECRET` & `INITIAL_ADMIN_EMAIL`: Secures the one-time first admin provisioning endpoint (`POST /api/admin/bootstrap`).
- `STRIPE_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CHECKOUT_SUCCESS_URL`, `STRIPE_CHECKOUT_CANCEL_URL`: Enable Stripe Checkout (USD) and HMAC SHA-256 `Stripe-Signature` webhook verification (`POST /api/payments/webhooks/stripe`).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Enable transactional email delivery for email verification and password reset links.
- `GEMINI_API_KEY`: Enables all 6 optional server-side advisory AI modes (`profile_cv`, `translation_assist`, `grammar_correction`, `instruction_clarify`, `quality_feedback`, `learning_assistant`).

## 3. Provisioning the First Admin
1. Public registration (`POST /api/auth/register`) explicitly blocks `role: "admin"`.
2. Navigate to **Admin Console** (linked in the footer) and submit the one-time setup form using the designated administrator email (`olayanjusolomon5@gmail.com`, unless overridden by `INITIAL_ADMIN_EMAIL` in server Secrets).
3. Choose a strong password (10+ characters). It is hashed server-side with `scrypt`. If `ADMIN_BOOTSTRAP_SECRET` is configured on the server, matching it is strictly enforced. Once claimed, the one-time setup endpoint permanently locks.

## 4. Deploying Firebase Security Rules & Indexes
Once a Firebase project is provisioned (note: if automatic provisioning returns a precondition error, create/select a Firebase project in the Firebase Console and deploy rules directly):
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage:rules
```
Review `firestore.rules` and `storage.rules` before accepting live user traffic.

## 5. Build & Run
```bash
npm install
npm run build
npm run dev
```
For production hosting, configure `NODE_ENV=production` and start with a TypeScript-capable runtime (`npx tsx server.ts` or compile `server.ts` with `esbuild`).

## 6. Demo Data & Payment Safety
- All seeded users (`Adaeze Okafor (DEMO)`, `Kestrel Language Lab (DEMO)`), projects, tasks, orders, and balances carry `isDemo: true`.
- Demo sandbox orders cannot fund non-demo projects and never mix with real wallet balances.
- Withdrawals default to manual admin-reviewed bank transfer payouts until automated transfer approvals are configured.
