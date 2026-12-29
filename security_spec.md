# HumanConnect Security Specification

## 1. Core Data Invariants
- Users cannot assign or escalate their own role to `admin`.
- Admin privileges are provisioned strictly server-side (`ADMIN_BOOTSTRAP_SECRET` + allowlisted email) or via `/admins/{uid}`.
- A task can only be published if its parent project has verified funding (`fundedMinor >= required`) and required moderation approval.
- Task claiming checks eligibility, deadline, and capacity atomically.
- Approved work creates a balanced double-entry journal (`platform_liability` / `project_funded` -> `worker_payable` + `platform_fee`) strictly on the server.
- No worker payment is ever released from browser claims of task completion.
- Demo records (`isDemo: true`) are strictly segregated from real balances (`isDemo: false`).
- Private audio recordings and submissions are inaccessible to unrelated users.
- Payment webhooks require HMAC signature verification and idempotency key deduplication.

## 2. Negative Test Payloads ("Dirty Dozen")
1. **Self-Admin Registration**: `POST /api/auth/register { role: "admin" }` -> Rejected (`403` / validation error).
2. **Client-Side Wallet Forgery**: Firestore write to `/wallets/{uid}` with `{ balanceMinor: 99999999 }` -> `PERMISSION_DENIED`.
3. **Client-Side Ledger Injection**: Firestore write to `/ledgerEntries/{id}` -> `PERMISSION_DENIED`.
4. **Unfunded Project Publication**: `POST /api/projects/:id/publish` when `fundedMinor === 0` -> Rejected (`409`).
5. **Cross-Tenant Submission Read**: Worker A requesting Worker B's submission via `GET /api/submissions/:id` -> Rejected (`403`).
6. **Unauthorized Admin Approval**: Worker calling `POST /api/admin/withdrawals/:id/review` -> Rejected (`403`).
7. **Duplicate Webhook Replay**: Sending the same `x-idempotency-key` or Paystack event reference twice -> Processed once, second returns `{ duplicate: true }` with no double credit.
8. **Invalid Webhook Signature**: Sending `POST /api/payments/webhooks/paystack` with bad `x-paystack-signature` -> Rejected (`401`).
9. **Task Capacity Overflow**: Two concurrent claims for a task with `capacity - claimedCount === 1` -> Exactly one succeeds, second returns `409`.
10. **AI Audio Consent Bypass**: Requesting AI assistance on voice data when `aiAssistConsent !== true` -> Rejected (`403`).
11. **Oversized Upload**: Audio upload exceeding 25MB or disallowed MIME type -> Rejected (`400`/`413`).
12. **Withdrawal Exceeding Payable Balance**: Requesting payout greater than verified `worker_payable` balance -> Rejected (`409`).
