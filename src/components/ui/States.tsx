import type { ReactNode } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { cn, errorMessage } from '@/lib/utils';
import { Button } from './Button';

export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <span role="status" className={cn('inline-flex items-center gap-2 text-sm text-fog', className)}>
      <Loader2 className="size-4 animate-spin" aria-hidden />
      <span>{label}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-white/[0.06]', className)} aria-hidden />;
}

export function PanelSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === 0 ? 'w-1/3' : i % 2 ? 'w-full' : 'w-4/5')} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'This could not be loaded' }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-md border border-danger/25 bg-danger/[0.06] p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
        <div>
          <p className="text-sm font-medium text-ink">{title}</p>
          <p className="mt-0.5 text-sm text-fog">{errorMessage(error)}</p>
        </div>
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry} icon={<RefreshCw className="size-3.5" />}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-start gap-3 rounded-md border border-dashed border-line-strong p-6', className)}>
      {icon && <div className="text-fog">{icon}</div>}
      <div>
        <p className="font-display text-base font-medium text-ink">{title}</p>
        {body && <p className="mt-1 max-w-prose text-sm text-fog">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({ tone = 'info', children, className }: { tone?: 'info' | 'warn' | 'success' | 'ai'; children: ReactNode; className?: string }) {
  const tones = {
    info: 'border-line-strong bg-white/[0.03] text-fog',
    warn: 'border-ember/30 bg-ember/[0.07] text-ember-soft',
    success: 'border-success/30 bg-success/[0.07] text-success',
    ai: 'border-lumen/30 bg-lumen/[0.08] text-lumen-soft',
  } as const;
  return <div className={cn('rounded-md border px-4 py-3 text-sm leading-relaxed', tones[tone], className)}>{children}</div>;
}
