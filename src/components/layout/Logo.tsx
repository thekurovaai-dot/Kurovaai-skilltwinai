import { useId } from 'react';
import { cn } from '@/lib/utils';
import {
  BRAND,
  MARK_CHEVRON,
  MARK_FACET,
  MARK_STROKE,
  MARK_VIEWBOX,
  WORDMARK,
  WORDMARK_AI,
  WORDMARK_AI_VIEWBOX,
  WORDMARK_VIEWBOX,
} from '@/components/brand/logoPaths';

/**
 * `dark` is for dark backgrounds (the site default): the navy chevron of the
 * original logo is reversed to a light tone so it stays visible.
 * `light` reproduces the original colours for light backgrounds.
 */
export type LogoTone = 'dark' | 'light';

const chevronFill = (tone: LogoTone) => (tone === 'dark' ? '#EEF2F7' : BRAND.navy);
const wordFill = (tone: LogoTone) => (tone === 'dark' ? '#FFFFFF' : BRAND.ink);
const aiFill = (tone: LogoTone) => (tone === 'dark' ? BRAND.teal : BRAND.aiOnLight);

function useGradientId() {
  return `kurova-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/** The Kurova "K" mark on its own. */
export function LogoMark({ className, tone = 'dark' }: { className?: string; tone?: LogoTone }) {
  const id = useGradientId();
  return (
    <svg viewBox={MARK_VIEWBOX} className={cn('h-7 w-auto shrink-0', className)} aria-hidden focusable="false">
      <defs>
        <linearGradient id={id} x1="330" y1="20" x2="0" y2="415" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={BRAND.tealLight} />
          <stop offset="0.38" stopColor={BRAND.teal} />
          <stop offset="0.75" stopColor={BRAND.tealMid} />
          <stop offset="1" stopColor={BRAND.tealDeep} />
        </linearGradient>
      </defs>
      <path d={MARK_STROKE} fill={`url(#${id})`} />
      <path d={MARK_FACET} fill="#000" fillOpacity="0.12" />
      <path d={MARK_CHEVRON} fill={chevronFill(tone)} />
    </svg>
  );
}

/** "KUROVA" + "AI" set on one line, baselines aligned. Height follows `className`. */
export function Wordmark({ className, tone = 'dark' }: { className?: string; tone?: LogoTone }) {
  return (
    <span className={cn('inline-flex h-[0.8em] items-end gap-[0.42em]', className)} aria-hidden>
      <svg viewBox={WORDMARK_VIEWBOX} className="h-full w-auto" focusable="false">
        <path d={WORDMARK} fill={wordFill(tone)} fillRule="evenodd" />
      </svg>
      <svg viewBox={WORDMARK_AI_VIEWBOX} className="h-[96.5%] w-auto" focusable="false">
        <path d={WORDMARK_AI} fill={aiFill(tone)} fillRule="evenodd" />
      </svg>
    </span>
  );
}

/** Horizontal lockup used in the navigation, footer and app chrome. */
export function Logo({ className, product, tone = 'dark' }: { className?: string; product?: string; tone?: LogoTone }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark tone={tone} />
      <Wordmark tone={tone} className="text-[1.05rem]" />
      <span className="sr-only">Kurova AI</span>
      {product && (
        <>
          <span className="h-4 w-px bg-line-strong" aria-hidden />
          <span className="font-display text-[0.95rem] font-medium text-lumen-soft">{product}</span>
        </>
      )}
    </span>
  );
}

/** The original stacked lockup: mark, then KUROVA, then AI, centred. */
export function LogoStacked({ className, tone = 'dark' }: { className?: string; tone?: LogoTone }) {
  return (
    <span className={cn('inline-flex flex-col items-center', className)}>
      <LogoMark tone={tone} className="h-[3.4em]" />
      <svg viewBox={WORDMARK_VIEWBOX} className="mt-[0.55em] h-[0.66em] w-auto" aria-hidden focusable="false">
        <path d={WORDMARK} fill={wordFill(tone)} fillRule="evenodd" />
      </svg>
      <svg viewBox={WORDMARK_AI_VIEWBOX} className="mt-[0.26em] h-[0.64em] w-auto" aria-hidden focusable="false">
        <path d={WORDMARK_AI} fill={aiFill(tone)} fillRule="evenodd" />
      </svg>
      <span className="sr-only">Kurova AI</span>
    </span>
  );
}
