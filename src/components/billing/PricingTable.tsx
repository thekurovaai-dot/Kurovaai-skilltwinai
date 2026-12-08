import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { asArray, usageLabels, type PlanLimits } from '@/features/skilltwin/types';
import { formatInr, type Plan } from '@/features/billing/api';
import { Button, LinkButton } from '@/components/ui/Button';

type Props = {
  plans: Plan[];
  /** Plan id the visitor is on now, if signed in. */
  currentPlanId?: string | null;
  /** Signed in: paid buttons start checkout. Signed out: they go to sign-in first. */
  onChoose?: (planId: string) => void;
  busyPlanId?: string | null;
  signedIn: boolean;
};

const TIER_ORDER = ['free', 'pro', 'premium'] as const;

/** Free, Pro and Premium side by side, with a monthly/yearly switch. */
export function PricingTable({ plans, currentPlanId, onChoose, busyPlanId, signedIn }: Props) {
  const [yearly, setYearly] = useState(false);

  const columns = useMemo(
    () =>
      TIER_ORDER.map((tier) => {
        const options = plans.filter((p) => p.tier === tier);
        const plan = tier === 'free' ? options[0] : options.find((p) => p.billing_interval === (yearly ? 'year' : 'month'));
        const monthly = options.find((p) => p.billing_interval === 'month');
        return { tier, plan, monthly };
      }).filter((c): c is { tier: (typeof TIER_ORDER)[number]; plan: Plan; monthly: Plan | undefined } => !!c.plan),
    [plans, yearly],
  );

  return (
    <div>
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-full border border-line-strong p-1">
          {[
            { v: false, label: 'Monthly' },
            { v: true, label: 'Yearly, 2 months free' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={yearly === o.v}
              onClick={() => setYearly(o.v)}
              className={cn('rounded-full px-4 py-1.5 text-sm transition-colors', yearly === o.v ? 'bg-white/10 text-ink' : 'text-fog hover:text-ink')}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-3">
        {columns.map(({ tier, plan, monthly }) => {
          const featured = tier === 'pro';
          const current = currentPlanId === plan.id;
          const limits = (plan.limits ?? {}) as PlanLimits;
          const perMonthOnYearly = plan.billing_interval === 'year' ? Math.round(plan.price_minor / 12) : null;
          return (
            <article
              key={tier}
              className={cn(
                'relative flex flex-col rounded-xl border p-7',
                featured ? 'border-teal-300/40 bg-teal-300/[0.04] shadow-[0_0_60px_-20px_rgb(45_212_191/0.45)]' : 'border-line bg-surface/60',
              )}
            >
              {featured && <p className="absolute -top-3 left-7 rounded-full bg-teal-300 px-3 py-0.5 text-xs font-medium text-black">Most popular</p>}
              <h3 className="font-display text-xl font-medium">{plan.name}</h3>
              <p className="mt-1 text-sm text-fog">{tier === 'free' ? 'Every feature, with monthly AI credits.' : plan.description}</p>
              <p className="mt-6 flex items-baseline gap-1.5">
                <span className="font-display text-4xl font-semibold tracking-[-0.03em]">{plan.price_minor ? formatInr(plan.price_minor) : '₹0'}</span>
                <span className="text-sm text-fog">{plan.price_minor ? (plan.billing_interval === 'year' ? '/ year' : '/ month') : 'forever'}</span>
              </p>
              <p className="mt-1 h-5 text-xs text-mist">
                {perMonthOnYearly ? `${formatInr(perMonthOnYearly)} a month, billed yearly` : monthly && plan.trial_days ? `${plan.trial_days}-day free trial` : ''}
              </p>

              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {asArray<string>(plan.features).map((f) => (
                  <li key={f} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden />
                    <span className="text-white/85">{f}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-6 space-y-1.5 border-t border-line pt-5 text-xs">
                {Object.entries(limits).map(([feature, rule]) => (
                  <div key={feature} className="flex justify-between gap-3">
                    <dt className="text-fog">{usageLabels[feature] ?? feature}</dt>
                    <dd className="tabular-nums text-white/85">
                      {rule.limit.toLocaleString('en-IN')} / {rule.period}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-7">
                {current ? (
                  <p className="rounded-md border border-line py-2.5 text-center text-sm text-fog">Your current plan</p>
                ) : tier === 'free' ? (
                  signedIn ? (
                    <p className="rounded-md border border-line py-2.5 text-center text-sm text-fog">Included</p>
                  ) : (
                    <LinkButton to="/skilltwin/signup" variant="secondary" className="w-full">
                      Create a free account
                    </LinkButton>
                  )
                ) : signedIn ? (
                  <Button
                    className="w-full"
                    variant={featured ? 'primary' : 'secondary'}
                    loading={busyPlanId === plan.id}
                    disabled={!!busyPlanId}
                    onClick={() => onChoose?.(plan.id)}
                  >
                    {plan.trial_days ? `Start ${plan.trial_days}-day free trial` : `Choose ${plan.name}`}
                  </Button>
                ) : (
                  <LinkButton to={`/skilltwin/signin?next=${encodeURIComponent(`/app/billing?plan=${plan.id}`)}`} variant={featured ? 'primary' : 'secondary'} className="w-full">
                    {plan.trial_days ? `Start ${plan.trial_days}-day free trial` : `Choose ${plan.name}`}
                  </LinkButton>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-mist">
        Prices in Indian rupees, inclusive of applicable taxes. Credits reset on the 1st of each month. During the 7-day free trial you get a quarter of the plan’s monthly credits. Payments are processed securely by Razorpay. Cancel anytime from the Billing page.
      </p>
    </div>
  );
}
