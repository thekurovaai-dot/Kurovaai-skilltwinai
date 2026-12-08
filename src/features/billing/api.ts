import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { db } from '@/lib/supabase';
import { useAuth } from '@/features/auth/AuthProvider';
import { callFunction, qk } from '@/features/skilltwin/api';
import type { PaymentTransactionRow, SubscriptionPlanRow, SubscriptionRow } from '@/types/database';

export type Plan = Pick<
  SubscriptionPlanRow,
  'id' | 'name' | 'description' | 'price_minor' | 'currency' | 'billing_interval' | 'tier' | 'trial_days' | 'features' | 'limits' | 'sort_order'
>;
export type Billing = {
  subscription: (Pick<SubscriptionRow, 'id' | 'status' | 'provider' | 'current_period_end' | 'cancel_at_period_end' | 'trial_end'> & { plan: Plan | null }) | null;
  payments: Pick<PaymentTransactionRow, 'id' | 'provider_payment_id' | 'amount_minor' | 'currency' | 'status' | 'created_at'>[];
};

const PLAN_COLUMNS = 'id, name, description, price_minor, currency, billing_interval, tier, trial_days, features, limits, sort_order';

/** Every active plan, in display order. Public: also shown on the SkillTwin page. */
export function usePlans() {
  return useQuery({
    queryKey: ['plans'],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await db().from('subscription_plans').select(PLAN_COLUMNS).eq('is_active', true).order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []) as Plan[];
    },
  });
}

export function useBilling() {
  const { user } = useAuth();
  const uid = user?.id ?? '';
  return useQuery({
    queryKey: ['billing', uid],
    enabled: !!uid,
    queryFn: async (): Promise<Billing> => {
      const [sub, pays] = await Promise.all([
        db()
          .from('subscriptions')
          .select(`id, status, provider, current_period_end, cancel_at_period_end, trial_end, plan:subscription_plans(${PLAN_COLUMNS})`)
          .eq('user_id', uid)
          .in('status', ['active', 'trialing', 'past_due'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        db()
          .from('payment_transactions')
          .select('id, provider_payment_id, amount_minor, currency, status, created_at')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(12),
      ]);
      if (sub.error) throw new Error(sub.error.message);
      if (pays.error) throw new Error(pays.error.message);
      return { subscription: (sub.data as Billing['subscription']) ?? null, payments: (pays.data ?? []) as Billing['payments'] };
    },
  });
}

// ---------------------------------------------------------------- Razorpay Checkout

type CheckoutStart = {
  key_id: string;
  subscription_id: string;
  plan: { id: string; name: string; interval: string; amount_minor: number; currency: string };
  trial_days: number;
  prefill: { name: string; email: string };
};
type RazorpayResponse = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<void> | null = null;
function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export class CheckoutDismissed extends Error {
  constructor() {
    super('Payment window closed.');
  }
}

/**
 * Starts a subscription: the server creates it at Razorpay, Razorpay Checkout
 * collects the payment method, and the server verifies the result before the
 * plan changes. Resolves with the new status ('trialing' or 'active').
 */
export function useCheckout() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (planId: string) => {
      const [start] = await Promise.all([callFunction<CheckoutStart>('billing-checkout', { plan_id: planId }), loadCheckoutScript()]);
      if (!window.Razorpay) throw new Error('Could not load the payment window.');
      const result = await new Promise<RazorpayResponse>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: start.key_id,
          subscription_id: start.subscription_id,
          name: 'SkillTwin AI',
          description:
            start.trial_days > 0
              ? `${start.plan.name}: ${start.trial_days}-day free trial, then billed ${start.plan.interval === 'year' ? 'yearly' : 'monthly'}`
              : `${start.plan.name}, billed ${start.plan.interval === 'year' ? 'yearly' : 'monthly'}`,
          prefill: start.prefill,
          theme: { color: '#25CBB5' },
          handler: (r: RazorpayResponse) => resolve(r),
          modal: { ondismiss: () => reject(new CheckoutDismissed()), confirm_close: true },
        });
        rzp.on('payment.failed', (r) => reject(new Error(r.error?.description || 'The payment did not go through. No plan was started.')));
        rzp.open();
      });
      return await callFunction<{ status: string }>('billing-verify', result);
    },
    onSettled: () => {
      const uid = user?.id ?? '';
      qc.invalidateQueries({ queryKey: ['billing', uid] });
      qc.invalidateQueries({ queryKey: qk.usage(uid) });
    },
  });
}

export function useCancelPlan() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: () => callFunction<{ canceled: boolean; at_period_end: boolean }>('billing-cancel'),
    onSettled: () => {
      const uid = user?.id ?? '';
      qc.invalidateQueries({ queryKey: ['billing', uid] });
      qc.invalidateQueries({ queryKey: qk.usage(uid) });
    },
  });
}

export const formatInr = (minor: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
