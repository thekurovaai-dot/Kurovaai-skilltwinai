// POST /functions/v1/billing-checkout  { plan_id: 'pro-monthly' | 'pro-yearly' | 'premium-monthly' | 'premium-yearly' }
// Starts a Razorpay subscription for the signed-in user and returns what the
// browser's Razorpay Checkout needs. Nothing is charged here: the visitor
// authorises the payment in Checkout, then billing-verify confirms it.
import { z } from 'npm:zod@4';
import { badRequest, HttpError, serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { razorpayConfig, rzp, type RzpSubscription } from '../_shared/razorpay.ts';

const Body = z.object({ plan_id: z.string().regex(/^[a-z0-9_-]{2,32}$/) });

type Plan = {
  id: string;
  name: string;
  description: string;
  price_minor: number;
  currency: string;
  billing_interval: 'month' | 'year' | 'lifetime';
  tier: string;
  trial_days: number;
  razorpay_plan_ids: Record<string, string>;
};

serve(async (req, body) => {
  const parsed = Body.safeParse(body);
  if (!parsed.success) badRequest('Choose a plan.');
  const { keyId, mode } = razorpayConfig();
  const { user } = await userClient(req);
  const admin = adminClient();

  const { data: plan, error: planErr } = await admin.from('subscription_plans').select('*').eq('id', parsed.data.plan_id).eq('is_active', true).maybeSingle();
  dbError('Could not load the plan', planErr);
  const p = plan as Plan | null;
  if (!p || p.tier === 'free' || p.price_minor <= 0 || p.billing_interval === 'lifetime') throw new HttpError(404, 'not_found', 'That plan is not available.');

  // One paid plan at a time.
  const { data: live } = await admin
    .from('subscriptions')
    .select('id, plan_id, status')
    .eq('user_id', user.id)
    .eq('provider', 'razorpay')
    .in('status', ['active', 'trialing', 'past_due']);
  if (live && live.length) {
    throw new HttpError(409, 'already_subscribed', 'You already have a paid plan. Cancel it on the Billing page before choosing another.');
  }

  // Reuse a checkout started in the last hour for the same plan (a closed or reloaded Checkout).
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data: pending } = await admin
    .from('subscriptions')
    .select('provider_subscription_id, trial_end')
    .eq('user_id', user.id)
    .eq('provider', 'razorpay')
    .eq('plan_id', p.id)
    .eq('status', 'incomplete')
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let subscriptionId = pending?.provider_subscription_id ?? null;
  let trialDays = 0;

  if (!subscriptionId) {
    const rzpPlanId = await ensureRazorpayPlan(admin, p, mode);

    // The trial is for a first paid plan only.
    const { count } = await admin
      .from('subscriptions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('provider', 'razorpay')
      .neq('status', 'incomplete');
    trialDays = (count ?? 0) === 0 ? p.trial_days : 0;
    const startAt = trialDays > 0 ? Math.floor(Date.now() / 1000) + trialDays * 86400 : undefined;

    const sub = await rzp<RzpSubscription>('/subscriptions', {
      method: 'POST',
      body: {
        plan_id: rzpPlanId,
        total_count: p.billing_interval === 'year' ? 10 : 120,
        quantity: 1,
        customer_notify: 1,
        ...(startAt ? { start_at: startAt } : {}),
        notes: { user_id: user.id, plan_id: p.id, app: 'skilltwin' },
      },
    });
    subscriptionId = sub.id;

    const { error } = await admin.from('subscriptions').insert({
      user_id: user.id,
      plan_id: p.id,
      status: 'incomplete',
      provider: 'razorpay',
      provider_subscription_id: sub.id,
      trial_end: startAt ? new Date(startAt * 1000).toISOString() : null,
    });
    dbError('Could not save the checkout', error);
  } else if (pending?.trial_end) {
    trialDays = Math.max(0, Math.round((new Date(pending.trial_end).getTime() - Date.now()) / 86400000));
  }

  const name = (user.user_metadata?.full_name as string | undefined) ?? '';
  return {
    key_id: keyId,
    subscription_id: subscriptionId,
    plan: { id: p.id, name: p.name, interval: p.billing_interval, amount_minor: p.price_minor, currency: p.currency },
    trial_days: trialDays,
    prefill: { name, email: user.email ?? '' },
  };
});

/** Creates the Razorpay plan for this key mode on first use and remembers its id. */
async function ensureRazorpayPlan(admin: ReturnType<typeof adminClient>, p: Plan, mode: string): Promise<string> {
  const existing = p.razorpay_plan_ids?.[mode];
  if (existing) return existing;
  const created = await rzp<{ id: string }>('/plans', {
    method: 'POST',
    body: {
      period: p.billing_interval === 'year' ? 'yearly' : 'monthly',
      interval: 1,
      item: { name: `SkillTwin AI ${p.name} (${p.billing_interval === 'year' ? 'yearly' : 'monthly'})`, amount: p.price_minor, currency: p.currency, description: p.description },
      notes: { plan_id: p.id },
    },
  });
  const ids = { ...(p.razorpay_plan_ids ?? {}), [mode]: created.id };
  const { error } = await admin.from('subscription_plans').update({ razorpay_plan_ids: ids }).eq('id', p.id);
  dbError('Could not save the plan', error);
  return created.id;
}
