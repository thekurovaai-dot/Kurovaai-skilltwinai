// Razorpay API client and signature checks for SkillTwin AI billing.
//
// Secrets (set in Supabase → Edge Functions → Secrets, never in code):
//   RAZORPAY_KEY_ID        rzp_test_... or rzp_live_...
//   RAZORPAY_KEY_SECRET
//   RAZORPAY_WEBHOOK_SECRET (the secret typed when creating the webhook)
import { HttpError } from './http.ts';

const API = 'https://api.razorpay.com/v1';

export type RzpMode = 'test' | 'live';

export function razorpayConfig(env: (name: string) => string | undefined = (n) => Deno.env.get(n)) {
  const keyId = env('RAZORPAY_KEY_ID');
  const keySecret = env('RAZORPAY_KEY_SECRET');
  if (!keyId || !keySecret) {
    throw new HttpError(503, 'billing_not_configured', 'Payments are not set up yet. Add the Razorpay keys to the server secrets.');
  }
  const mode: RzpMode = keyId.startsWith('rzp_live_') ? 'live' : 'test';
  return { keyId, keySecret, mode };
}

export async function rzp<T = Record<string, unknown>>(path: string, init: { method?: string; body?: unknown } = {}, fetchImpl: typeof fetch = fetch): Promise<T> {
  const { keyId, keySecret } = razorpayConfig();
  let res: Response;
  try {
    res = await fetchImpl(`${API}${path}`, {
      method: init.method ?? 'GET',
      headers: { Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}`, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new HttpError(502, 'billing_unreachable', 'Could not reach the payment provider. Try again.');
  }
  const body = (await res.json().catch(() => ({}))) as { error?: { description?: string } } & T;
  if (!res.ok) {
    console.error('Razorpay error', res.status, body?.error?.description);
    if (res.status === 401) throw new HttpError(503, 'billing_auth_failed', 'The payment provider rejected the server keys. Check the Razorpay secrets.');
    throw new HttpError(502, 'billing_error', body?.error?.description || 'The payment provider returned an error. Try again.');
  }
  return body;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Checkout success handler: HMAC_SHA256(payment_id + "|" + subscription_id, key_secret). */
export async function verifyCheckoutSignature(paymentId: string, subscriptionId: string, signature: string, keySecret: string) {
  return safeEqual(await hmacHex(keySecret, `${paymentId}|${subscriptionId}`), signature.toLowerCase());
}

/** Webhook: HMAC_SHA256(raw body, webhook secret) in the X-Razorpay-Signature header. */
export async function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string) {
  return safeEqual(await hmacHex(webhookSecret, rawBody), signature.toLowerCase());
}

export type RzpSubscription = {
  id: string;
  plan_id: string;
  status: 'created' | 'authenticated' | 'active' | 'pending' | 'halted' | 'cancelled' | 'completed' | 'expired' | 'paused';
  current_start: number | null;
  current_end: number | null;
  start_at: number | null;
  charge_at: number | null;
  ended_at: number | null;
  customer_id: string | null;
  notes: Record<string, string> | [];
};

export type OurStatus = 'incomplete' | 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired';

/** Razorpay subscription status → ours. "authenticated" with a future start is a trial. */
export function mapStatus(s: Pick<RzpSubscription, 'status' | 'start_at'>, nowSec = Math.floor(Date.now() / 1000)): OurStatus {
  switch (s.status) {
    case 'created':
      return 'incomplete';
    case 'authenticated':
      return s.start_at && s.start_at > nowSec ? 'trialing' : 'active';
    case 'active':
      return 'active';
    case 'pending':
    case 'halted':
    case 'paused':
      return 'past_due';
    case 'cancelled':
      return 'canceled';
    case 'completed':
    case 'expired':
      return 'expired';
    default:
      return 'incomplete';
  }
}

export const toIso = (sec: number | null | undefined) => (sec ? new Date(sec * 1000).toISOString() : null);
