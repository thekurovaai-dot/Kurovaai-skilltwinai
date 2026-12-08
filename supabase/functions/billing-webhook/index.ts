// POST /functions/v1/billing-webhook  (called by Razorpay, not by browsers)
// Keeps subscriptions in step with Razorpay: renewals, failed payments,
// cancellations and expiry. Every request must carry a valid
// X-Razorpay-Signature; each event is processed once.
import { adminClient } from '../_shared/supabase.ts';
import { verifyWebhookSignature, type RzpSubscription } from '../_shared/razorpay.ts';
import { applySubscription, recordPayment } from '../_shared/billing.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
  if (!secret) return json({ error: 'Webhook secret not configured.' }, 503);

  const raw = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  if (!signature || !(await verifyWebhookSignature(raw, signature, secret))) return json({ error: 'Invalid signature.' }, 400);

  let event: {
    event: string;
    payload: {
      subscription?: { entity: RzpSubscription };
      payment?: { entity: { id: string; amount: number; currency: string; status: string; description?: string; subscription_id?: string } };
    };
  };
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: 'Invalid JSON.' }, 400);
  }

  const admin = adminClient();
  const eventId = req.headers.get('x-razorpay-event-id');
  if (eventId) {
    const { error } = await admin.from('billing_events').insert({ id: eventId, event: event.event });
    if (error?.code === '23505') return json({ ok: true, duplicate: true }); // already handled
  }

  try {
    const sub = event.payload.subscription?.entity;
    if (sub && event.event.startsWith('subscription.')) {
      const result = await applySubscription(admin, sub);
      const pay = event.payload.payment?.entity;
      if (result && pay) await recordPayment(admin, result.user_id, result.id, pay);
    } else if (event.event === 'payment.failed') {
      const pay = event.payload.payment?.entity;
      if (pay?.subscription_id) {
        const { data: row } = await admin.from('subscriptions').select('id, user_id').eq('provider_subscription_id', pay.subscription_id).maybeSingle();
        if (row) await recordPayment(admin, row.user_id, row.id, pay);
      }
    }
  } catch (err) {
    console.error('webhook handling failed', event.event, err);
    // Let Razorpay retry: forget the event so the retry is processed.
    if (eventId) await admin.from('billing_events').delete().eq('id', eventId);
    return json({ error: 'Processing failed.' }, 500);
  }
  return json({ ok: true });
});
