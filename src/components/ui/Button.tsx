import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ai' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const base =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,border-color,color,transform,box-shadow] duration-200 ease-out disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]';

const variants: Record<Variant, string> = {
  primary:
    'bg-ember text-void hover:bg-ember-soft shadow-[0_0_0_1px_rgb(242_166_90/0.4),0_8px_30px_-10px_rgb(242_166_90/0.6)]',
  secondary: 'border border-line-strong text-ink hover:border-white/40 hover:bg-white/[0.04]',
  ai: 'bg-lumen/15 text-lumen-soft border border-lumen/35 hover:bg-lumen/25 hover:border-lumen/60',
  ghost: 'text-fog hover:text-ink hover:bg-white/[0.05]',
  danger: 'border border-danger/40 text-danger hover:bg-danger/10',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-sm',
  md: 'h-11 px-5 text-sm rounded-md',
  lg: 'h-13 px-7 text-base rounded-md',
};

type CommonProps = {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  className?: string;
  children?: ReactNode;
};

export type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement>;

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, iconRight, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(base, variants[variant], sizes[size], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  );
});

type LinkButtonProps = CommonProps & {
  to: string;
  external?: boolean;
  onClick?: () => void;
  'aria-label'?: string;
};

export function LinkButton({ to, external, variant = 'primary', size = 'md', icon, iconRight, className, children, ...rest }: LinkButtonProps) {
  const cls = cn(base, variants[variant], sizes[size], className);
  if (external) {
    return (
      <a href={to} className={cls} target="_blank" rel="noopener noreferrer" {...rest}>
        {icon}
        {children}
        {iconRight}
      </a>
    );
  }
  return (
    <Link to={to} className={cls} {...rest}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}
