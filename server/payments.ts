import crypto from 'crypto';
import type { Currency } from '../src/types.ts';

export interface CreateOrderInput {
  orderId: string;
  amountMinor: number;
  currency: Currency;
  email: string;
  reference: string;
  description: string;
  successUrl?: string;
  cancelUrl?: string;
  metadata: Record<string, string>;
}

export interface CreateOrderResult {
  configured: boolean;
  provider: 'stripe' | 'demo_sandbox';
  mode: 'test' | 'live' | 'demo';
  reference: string;
  providerSessionId?: string;
  authorizationUrl?: string;
  message: string;
}

export interface VerifyPaymentResult {
  verified: boolean;
  status: 'verified' | 'pending' | 'failed';
  amountMinor?: number;
  currency?: Currency;
  providerRef: string;
  message: string;
}

export interface PaymentProvider {
  readonly id: 'stripe' | 'demo_sandbox';
  readonly configured: boolean;
  readonly mode: 'test' | 'live' | 'demo';
  createOrder(input: CreateOrderInput): Promise<CreateOrderResult>;
  verifyTransaction(
    reference: string,
    expectedAmountMinor: number,
    currency: Currency,
    providerSessionId?: string,
  ): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean;
}

const STRIPE_WEBHOOK_TOLERANCE_SECONDS = 300;

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function isSafeHttpUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export class StripeProvider implements PaymentProvider {
  readonly id = 'stripe' as const;
  private readonly secretKey = process.env.STRIPE_SECRET_KEY?.trim() || '';
  private readonly webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim() || '';
  readonly mode: 'test' | 'live' =
    process.env.STRIPE_MODE === 'live' && !this.secretKey.startsWith('sk_test_') && this.secretKey.startsWith('sk_live_')
      ? 'live'
      : 'test';

  get configured(): boolean {
    return this.secretKey.length > 0;
  }

  get webhookConfigured(): boolean {
    return this.webhookSecret.length > 0;
  }

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    if (!this.configured) {
      return {
        configured: false,
        provider: this.id,
        mode: this.mode,
        reference: input.reference,
        message:
          'Stripe is not configured on the server yet. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in server Secrets to enable USD card checkout.',
      };
    }

    const baseSuccess = isSafeHttpUrl(process.env.STRIPE_CHECKOUT_SUCCESS_URL)
      ? process.env.STRIPE_CHECKOUT_SUCCESS_URL
      : isSafeHttpUrl(input.successUrl)
        ? input.successUrl
        : isSafeHttpUrl(process.env.APP_URL)
          ? `${process.env.APP_URL.replace(/\/$/, '')}/?payment=success&ref=${encodeURIComponent(input.reference)}`
          : '';
    const baseCancel = isSafeHttpUrl(process.env.STRIPE_CHECKOUT_CANCEL_URL)
      ? process.env.STRIPE_CHECKOUT_CANCEL_URL
      : isSafeHttpUrl(input.cancelUrl)
        ? input.cancelUrl
        : isSafeHttpUrl(process.env.APP_URL)
          ? `${process.env.APP_URL.replace(/\/$/, '')}/?payment=cancelled&ref=${encodeURIComponent(input.reference)}`
          : '';

    if (!baseSuccess || !baseCancel) {
      return {
        configured: true,
        provider: this.id,
        mode: this.mode,
        reference: input.reference,
        message:
          'Set APP_URL or STRIPE_CHECKOUT_SUCCESS_URL / STRIPE_CHECKOUT_CANCEL_URL in server Secrets before launching Stripe Checkout.',
      };
    }

    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('client_reference_id', input.reference);
    form.set('customer_email', input.email);
    form.set('success_url', baseSuccess);
    form.set('cancel_url', baseCancel);
    form.set('line_items[0][quantity]', '1');
    form.set('line_items[0][price_data][currency]', input.currency.toLowerCase());
    form.set('line_items[0][price_data][unit_amount]', String(input.amountMinor));
    form.set('line_items[0][price_data][product_data][name]', 'HumanConnect Project Funding');
    form.set('line_items[0][price_data][product_data][description]', input.description.slice(0, 400));
    form.set('payment_intent_data[metadata][orderId]', input.orderId);
    form.set('payment_intent_data[metadata][reference]', input.reference);
    for (const [k, v] of Object.entries(input.metadata)) {
      form.set(`metadata[${k}]`, v);
    }

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `hc_${input.orderId}`,
      },
      body: form.toString(),
    });

    if (!res.ok) {
      return {
        configured: true,
        provider: this.id,
        mode: this.mode,
        reference: input.reference,
        message: 'Stripe could not create a Checkout session. Verify STRIPE_SECRET_KEY and account status.',
      };
    }

    const data = (await res.json()) as { id?: string; url?: string };
    return {
      configured: true,
      provider: this.id,
      mode: this.mode,
      reference: input.reference,
      providerSessionId: data.id,
      authorizationUrl: isSafeHttpUrl(data.url) ? data.url : undefined,
      message: `Stripe (${this.mode} mode) Checkout session created.`,
    };
  }

  async verifyTransaction(
    reference: string,
    expectedAmountMinor: number,
    currency: Currency,
    providerSessionId?: string,
  ): Promise<VerifyPaymentResult> {
    if (!this.configured) {
      return {
        verified: false,
        status: 'pending',
        providerRef: reference,
        message: 'Stripe verification is unavailable until STRIPE_SECRET_KEY is configured.',
      };
    }

    if (!providerSessionId) {
      return {
        verified: false,
        status: 'pending',
        providerRef: reference,
        message: 'No Stripe Checkout session is linked to this order yet.',
      };
    }

    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(providerSessionId)}`, {
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
      },
    });

    if (!res.ok) {
      return {
        verified: false,
        status: 'failed',
        providerRef: reference,
        message: 'Unable to verify Checkout session with Stripe.',
      };
    }

    const session = (await res.json()) as {
      id?: string;
      status?: string;
      payment_status?: string;
      amount_total?: number;
      currency?: string;
      client_reference_id?: string;
      payment_intent?: string;
    };

    const matchesRef = !session.client_reference_id || session.client_reference_id === reference;
    const matchesAmount = session.amount_total === expectedAmountMinor;
    const matchesCurrency = (session.currency || '').toLowerCase() === currency.toLowerCase();

    if (session.payment_status === 'paid' && matchesRef && matchesAmount && matchesCurrency) {
      return {
        verified: true,
        status: 'verified',
        amountMinor: session.amount_total,
        currency,
        providerRef: session.payment_intent || session.id || reference,
        message: `Stripe (${this.mode} mode) USD payment verified server-side.`,
      };
    }

    return {
      verified: false,
      status: session.status === 'expired' ? 'failed' : 'pending',
      providerRef: reference,
      message: 'Stripe Checkout session is not yet paid with matching USD amount.',
    };
  }

  /**
   * Verifies Stripe's `Stripe-Signature` header (`t=<ts>,v1=<hmac_sha256>`)
   * using constant-time comparison and a 5-minute replay tolerance window.
   */
  verifyWebhookSignature(rawBody: Buffer, signatureHeader: string | undefined): boolean {
    if (!this.webhookSecret || !signatureHeader) return false;

    const parts = signatureHeader.split(',').map((p) => p.trim());
    let timestamp = '';
    const v1Signatures: string[] = [];

    for (const part of parts) {
      const idx = part.indexOf('=');
      if (idx === -1) continue;
      const key = part.slice(0, idx);
      const val = part.slice(idx + 1);
      if (key === 't') timestamp = val;
      if (key === 'v1' && val) v1Signatures.push(val);
    }

    if (!timestamp || !/^\d+$/.test(timestamp) || v1Signatures.length === 0) {
      return false;
    }

    const tsNum = Number(timestamp);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > STRIPE_WEBHOOK_TOLERANCE_SECONDS) {
      return false;
    }

    const signedPayload = `${timestamp}.${rawBody.toString('utf8')}`;
    const expected = crypto.createHmac('sha256', this.webhookSecret).update(signedPayload).digest('hex');

    return v1Signatures.some((sig) => safeTimingEqual(expected, sig));
  }
}

export class DemoSandboxProvider implements PaymentProvider {
  readonly id = 'demo_sandbox' as const;
  readonly configured = true;
  readonly mode = 'demo' as const;

  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    return {
      configured: true,
      provider: this.id,
      mode: this.mode,
      reference: input.reference,
      message: 'DEMO sandbox order created. No real funds are charged or held.',
    };
  }

  async verifyTransaction(
    reference: string,
    expectedAmountMinor: number,
    currency: Currency,
  ): Promise<VerifyPaymentResult> {
    return {
      verified: true,
      status: 'verified',
      amountMinor: expectedAmountMinor,
      currency,
      providerRef: reference,
      message: 'DEMO sandbox transaction marked verified strictly inside isolated DEMO ledger.',
    };
  }

  verifyWebhookSignature(_rawBody: Buffer, _signatureHeader: string | undefined): boolean {
    // Demo webhooks are never accepted through external public webhook endpoints.
    return false;
  }
}

export const stripeProvider = new StripeProvider();
export const demoSandboxProvider = new DemoSandboxProvider();
