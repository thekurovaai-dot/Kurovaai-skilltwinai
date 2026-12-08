// Keeps our subscriptions table in step with Razorpay. Used by the checkout
// verification, the webhook and cancellation, always with the service-role
// client (subscriptions are written only by trusted server code).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';
import { mapStatus, rzp, toIso, type RzpSubscription } from './razorpay.ts';

const LIVE = ['active', 'trialing', 'past_due'];

/** Writes Razorpay's view of a subscription into our row, keeping exactly one live plan per user. */
export async function applySubscription(admin: SupabaseClient, sub: RzpSubscription) {
  const { data: row, error } = await admin
    .from('subscriptions')
    .select('id, user_id, plan_id, status')
    .eq('provider', 'razorpay')
    .eq('provider_subscription_id', sub.id)
    .maybeSingle();
  if (error) throw new HttpError(500, 'database_error', error.message);
  if (!row) {
    console.warn('Razorpay subscription without a row', sub.id);
    return null;
  }

  const status = mapStatus(sub);
  const becomingLive = LIVE.includes(status) && status !== 'past_due';
  if (becomingLive) {
    // The free plan (or any older plan) steps aside for the paid one.
    const { error: e } = await admin
      .from('subscriptions')
      .update({ status: 'canceled' })
      .eq('user_id', row.user_id)
      .neq('id', row.id)
      .in('status', LIVE);
    if (e) throw new HttpError(500, 'database_error', e.message);
  }

  const trial = status === 'trialing';
  const { error: upErr } = await admin
    .from('subscriptions')
    .update({
      status,
      provider_customer_id: sub.customer_id ?? null,
      current_period_start: toIso(sub.current_start) ?? (trial ? new Date().toISOString() : undefined),
      current_period_end: toIso(sub.current_end) ?? (trial ? toIso(sub.start_at) : null),
      trial_end: trial ? toIso(sub.start_at) : undefined,
      // A scheduled cancellation stays flagged until the plan actually ends.
      ...(status === 'canceled' || status === 'expired' ? { cancel_at_period_end: false } : {}),
    })
    .eq('id', row.id);
  if (upErr) throw new HttpError(500, 'database_error', upErr.message);

  // A paid plan that has ended returns the user to Free.
  if ((status === 'canceled' || status === 'expired') && LIVE.includes(row.status)) await ensureFree(admin, row.user_id);
  return { id: row.id, user_id: row.user_id, status };
}

export async function ensureFree(admin: SupabaseClient, userId: string) {
  const { data: live } = await admin.from('subscriptions').select('id').eq('user_id', userId).in('status', LIVE).limit(1);
  if (live && live.length) return;
  const { data: plan } = await admin.from('subscription_plans').select('id').eq('is_default', true).maybeSingle();
  if (!plan) return;
  await admin.from('subscriptions').insert({ user_id: userId, plan_id: plan.id, status: 'active', provider: 'internal' });
}

export async function fetchSubscription(id: string) {
  return await rzp<RzpSubscription>(`/subscriptions/${encodeURIComponent(id)}`);
}

type RzpPayment = { id: string; amount: number; currency: string; status: string; description?: string | null };

/** Records a payment once (unique on provider + payment id). */
export async function recordPayment(admin: SupabaseClient, userId: string, subscriptionRowId: string | null, p: RzpPayment) {
  const status = p.status === 'captured' || p.status === 'authorized' ? 'succeeded' : p.status === 'refunded' ? 'refunded' : p.status === 'failed' ? 'failed' : 'pending';
  const { error } = await admin.from('payment_transactions').upsert(
    {
      user_id: userId,
      subscription_id: subscriptionRowId,
      provider: 'razorpay',
      provider_payment_id: p.id,
      amount_minor: p.amount,
      currency: (p.currency || 'INR').toUpperCase(),
      status,
      description: p.description ?? null,
    },
    { onConflict: 'provider,provider_payment_id' },
  );
  if (error) console.error('payment record failed', error.message);
}
