import { Fragment } from 'react';
import { cn } from '@/lib/utils';

/**
 * Renders text as words wrapped in overflow-clipped spans so GSAP can
 * animate each word. Screen readers still read the sentence normally.
 */
export function SplitWords({ text, className, wordClassName, clip = true }: { text: string; className?: string; wordClassName?: string; clip?: boolean }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span className={className}>
      {words.map((w, i) => (
        <Fragment key={`${w}-${i}`}>
          <span className={cn('inline-block align-bottom', clip && 'overflow-hidden pb-[0.08em] -mb-[0.08em]')}>
            <span data-word className={cn('inline-block will-change-transform', wordClassName)}>
              {w}
            </span>
          </span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </span>
  );
}
