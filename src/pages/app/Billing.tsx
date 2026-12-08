import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';
import { errorMessage } from '@/lib/utils';
import { CheckoutDismissed, formatInr, useBilling, useCancelPlan, useCheckout, usePlans } from '@/features/billing/api';
import { PricingTable } from '@/components/billing/PricingTable';
import { PageHeader, Panel, Chip } from '@/components/skilltwin/Kit';
import { Button } from '@/components/ui/Button';
import { ErrorState, Notice, PanelSkeleton } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toaster';

const dateText = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Plan & billing: the current plan, upgrades through Razorpay, cancellation and payment history. */
export default function Billing() {
  usePageMeta({ title: 'Plan & billing', description: 'Your SkillTwin AI plan, usage limits and payments.' });
  const plans = usePlans();
  const billing = useBilling();
  const checkout = useCheckout();
  const cancel = useCancelPlan();
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const autoStarted = useRef(false);

  const sub = billing.data?.subscription ?? null;
  const plan = sub?.plan ?? null;
  const paid = !!plan && plan.tier !== 'free' && sub?.provider === 'razorpay';

  async function choose(planId: string) {
    setBusy(planId);
    try {
      const r = await checkout.mutateAsync(planId);
      toast({
        tone: 'success',
        title: r.status === 'trialing' ? 'Your free trial has started' : 'Your plan is active',
        body: r.status === 'trialing' ? 'During the trial you get a quarter of the plan’s monthly credits.' : 'Your new monthly credits apply right away.',
      });
    } catch (e) {
      if (!(e instanceof CheckoutDismissed)) toast({ tone: 'error', title: 'The plan was not started', body: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }

  // Arriving from the pricing table on the SkillTwin page (?plan=pro-monthly): open checkout once.
  useEffect(() => {
    const wanted = params.get('plan');
    if (!wanted || autoStarted.current || !billing.isSuccess || !plans.isSuccess) return;
    autoStarted.current = true;
    setParams({}, { replace: true });
    if (!paid && plans.data.some((p) => p.id === wanted && p.tier !== 'free')) void choose(wanted);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, billing.isSuccess, plans.isSuccess]);

  async function doCancel() {
    try {
      const r = await cancel.mutateAsync();
      setConfirmCancel(false);
      toast({
        tone: 'success',
        title: r.at_period_end ? 'Your plan will end at the end of this billing period' : 'Your trial has been cancelled',
        body: r.at_period_end ? 'You keep the higher credits until then. You will not be charged again.' : 'You will not be charged. You are back on Free.',
      });
    } catch (e) {
      toast({ tone: 'error', title: 'Could not cancel', body: errorMessage(e) });
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader title="Plan & billing" description="Choose the monthly AI credits that fit how much you use SkillTwin. Every plan includes every feature." />

      <Panel title="Your plan">
        {billing.isPending ? (
          <PanelSkeleton rows={2} />
        ) : billing.isError ? (
          <ErrorState error={billing.error} onRetry={() => billing.refetch()} />
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="flex items-center gap-3">
                <span className="font-display text-2xl font-medium">{plan?.name ?? 'Free'}</span>
                {sub?.status === 'trialing' && <Chip tone="lumen">Free trial</Chip>}
                {sub?.status === 'past_due' && <Chip tone="ember">Payment due</Chip>}
                {sub?.cancel_at_period_end && <Chip>Ends {dateText(sub.current_period_end)}</Chip>}
              </p>
              <p className="mt-2 text-sm text-fog">
                {!paid
                  ? 'Every feature, with monthly AI credits.'
                  : sub?.status === 'trialing'
                    ? `Trial ends ${dateText(sub.trial_end ?? sub.current_period_end)}. Your first payment of ${formatInr(plan!.price_minor)} is taken then, unless you cancel before. During the trial you get a quarter of the plan’s monthly credits.`
                    : sub?.cancel_at_period_end
                      ? `Cancelled. You keep ${plan!.name} until ${dateText(sub.current_period_end)}, then move to Free.`
                      : sub?.status === 'past_due'
                        ? 'Your last payment did not go through. Razorpay will retry it; until then you have the Free credits.'
                        : `${formatInr(plan!.price_minor)} ${plan!.billing_interval === 'year' ? 'a year' : 'a month'}. Renews ${dateText(sub?.current_period_end)}.`}
              </p>
            </div>
            {paid && !sub?.cancel_at_period_end && (
              <div className="flex flex-col items-end gap-2">
                {confirmCancel ? (
                  <>
                    <p className="max-w-xs text-right text-sm text-fog">
                      {sub?.status === 'trialing' ? 'Cancel the trial now? You will not be charged.' : 'Cancel your plan? It stays active until the end of this period.'}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="secondary" size="sm" onClick={() => setConfirmCancel(false)}>
                        Keep my plan
                      </Button>
                      <Button variant="danger" size="sm" loading={cancel.isPending} onClick={doCancel}>
                        Cancel plan
                      </Button>
                    </div>
                  </>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => setConfirmCancel(true)}>
                    Cancel plan
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </Panel>

      {!paid && (
        <section aria-labelledby="choose-plan">
          <h2 id="choose-plan" className="mb-6 font-display text-xl font-medium">
            Choose a plan
          </h2>
          {plans.isPending ? (
            <PanelSkeleton rows={4} />
          ) : plans.isError ? (
            <ErrorState error={plans.error} onRetry={() => plans.refetch()} />
          ) : (
            <PricingTable plans={plans.data} currentPlanId={plan?.id ?? 'free'} onChoose={choose} busyPlanId={busy} signedIn />
          )}
        </section>
      )}

      {paid && (
        <Notice tone="info">To switch between monthly and yearly or between Pro and Premium, cancel this plan and choose the new one when it ends.</Notice>
      )}

      {!!billing.data?.payments.length && (
        <Panel title="Payments">
          <ul className="divide-y divide-line text-sm">
            {billing.data.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="text-fog">{dateText(p.created_at)}</span>
                <span className="font-mono text-xs text-mist">{p.provider_payment_id}</span>
                <span className="tabular-nums">{formatInr(p.amount_minor)}</span>
                <Chip tone={p.status === 'succeeded' ? 'success' : p.status === 'failed' ? 'ember' : 'neutral'}>{p.status}</Chip>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
