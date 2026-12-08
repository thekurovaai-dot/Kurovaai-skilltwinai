// POST /functions/v1/billing-cancel
// Cancels the signed-in user's paid plan. A paid period runs to its end; a
// trial (nothing charged yet) ends now, so no charge is ever taken.
import { HttpError, serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { rzp, type RzpSubscription } from '../_shared/razorpay.ts';
import { applySubscription } from '../_shared/billing.ts';

serve(async (req) => {
  const { user } = await userClient(req);
  const admin = adminClient();

  const { data: row, error } = await admin
    .from('subscriptions')
    .select('id, status, provider_subscription_id')
    .eq('user_id', user.id)
    .eq('provider', 'razorpay')
    .in('status', ['active', 'trialing', 'past_due'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  dbError('Could not load your plan', error);
  if (!row?.provider_subscription_id) throw new HttpError(404, 'not_found', 'You do not have a paid plan to cancel.');

  const atCycleEnd = row.status === 'active';
  const sub = await rzp<RzpSubscription>(`/subscriptions/${encodeURIComponent(row.provider_subscription_id)}/cancel`, {
    method: 'POST',
    body: { cancel_at_cycle_end: atCycleEnd ? 1 : 0 },
  });

  if (atCycleEnd) {
    const { error: e } = await admin.from('subscriptions').update({ cancel_at_period_end: true }).eq('id', row.id);
    dbError('Could not save the cancellation', e);
  } else {
    await applySubscription(admin, sub);
  }
  await admin.from('user_activity').insert({ user_id: user.id, event_type: 'subscription_canceled', metadata: { at_period_end: atCycleEnd } });
  return { canceled: true, at_period_end: atCycleEnd };
});
