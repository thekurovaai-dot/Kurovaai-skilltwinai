// POST /functions/v1/billing-verify
//   { razorpay_payment_id, razorpay_subscription_id, razorpay_signature }
// Called by the browser after Razorpay Checkout succeeds. The signature proves
// the result came from Razorpay; the plan is then read back from Razorpay
// itself, never from the browser.
import { z } from 'npm:zod@4';
import { badRequest, HttpError, serve } from '../_shared/http.ts';
import { adminClient, dbError, userClient } from '../_shared/supabase.ts';
import { razorpayConfig, rzp, verifyCheckoutSignature } from '../_shared/razorpay.ts';
import { applySubscription, fetchSubscription, recordPayment } from '../_shared/billing.ts';

const Body = z.object({
  razorpay_payment_id: z.string().min(4).max(64),
  razorpay_subscription_id: z.string().min(4).max(64),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/i),
});

serve(async (req, body) => {
  const parsed = Body.safeParse(body);
  if (!parsed.success) badRequest('Missing payment confirmation.');
  const { razorpay_payment_id: paymentId, razorpay_subscription_id: subId, razorpay_signature: signature } = parsed.data;
  const { keySecret } = razorpayConfig();
  const { user } = await userClient(req);
  const admin = adminClient();

  if (!(await verifyCheckoutSignature(paymentId, subId, signature, keySecret))) {
    throw new HttpError(400, 'bad_signature', 'We could not confirm this payment. If you were charged, it will be reconciled automatically.');
  }

  const { data: row, error } = await admin
    .from('subscriptions')
    .select('id, user_id')
    .eq('provider', 'razorpay')
    .eq('provider_subscription_id', subId)
    .maybeSingle();
  dbError('Could not load the subscription', error);
  if (!row || row.user_id !== user.id) throw new HttpError(404, 'not_found', 'That subscription is not on your account.');

  const sub = await fetchSubscription(subId);
  const result = await applySubscription(admin, sub);
  const payment = await rzp<{ id: string; amount: number; currency: string; status: string; description?: string }>(`/payments/${encodeURIComponent(paymentId)}`);
  await recordPayment(admin, user.id, row.id, payment);

  await admin.from('user_activity').insert({ user_id: user.id, event_type: 'subscription_started', metadata: { status: result?.status ?? null } });
  return { status: result?.status ?? 'incomplete' };
});
