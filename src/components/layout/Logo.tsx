import { cn } from '@/lib/utils';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7', className)} aria-hidden>
      <circle cx="16" cy="16" r="13.5" fill="none" stroke="#A78BFA" strokeOpacity="0.55" strokeWidth="1.2" />
      <ellipse cx="16" cy="16" rx="14.5" ry="5.2" fill="none" stroke="#F2A65A" strokeOpacity="0.85" strokeWidth="1.2" transform="rotate(-28 16 16)" />
      <circle cx="16" cy="16" r="5.4" fill="#F2A65A" />
      <circle cx="16" cy="16" r="2.4" fill="#0B0C10" fillOpacity="0.35" />
      <circle cx="28.2" cy="9.4" r="1.6" fill="#A78BFA" />
    </svg>
  );
}

export function Logo({ className, product }: { className?: string; product?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span className="font-display text-[1.05rem] font-semibold tracking-[0.08em] text-ink">
        KUROVA<span className="ml-1 font-medium text-fog">AI</span>
      </span>
      {product && (
        <>
          <span className="h-4 w-px bg-line-strong" aria-hidden />
          <span className="font-display text-[0.95rem] font-medium text-lumen-soft">{product}</span>
        </>
      )}
    </span>
  );
}
