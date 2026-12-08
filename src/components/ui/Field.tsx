import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Select } from './Select';

const control =
  'w-full rounded-md border border-line-strong bg-white/[0.03] px-3.5 text-sm text-ink placeholder:text-mist transition-colors hover:border-white/25 focus:border-ember/70 focus:bg-white/[0.05] focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-danger/70';

type FieldShellProps = {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  id: string;
  children: ReactNode;
  className?: string;
};

function FieldShell({ label, hint, error, required, id, children, className }: FieldShellProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-white/90">
        {label}
        {required && (
          <span className="ml-0.5 text-ember" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-mist">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type BaseProps = { label: string; hint?: ReactNode; error?: string; wrapperClassName?: string };

export const TextField = forwardRef<HTMLInputElement, BaseProps & InputHTMLAttributes<HTMLInputElement>>(function TextField(
  { label, hint, error, wrapperClassName, className, id, required, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} id={fid} className={wrapperClassName}>
      <input
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cn(control, 'h-11', className)}
        {...rest}
      />
    </FieldShell>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { label, hint, error, wrapperClassName, className, id, required, ...rest },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} id={fid} className={wrapperClassName}>
      <textarea
        ref={ref}
        id={fid}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cn(control, 'min-h-28 resize-y py-3 leading-relaxed', className)}
        {...rest}
      />
    </FieldShell>
  );
});

/**
 * Select with the app's own dark listbox (see ./Select). Same props as a
 * native select: <option> children and onChange with e.target.value.
 */
export const SelectField = forwardRef<HTMLButtonElement, BaseProps & SelectHTMLAttributes<HTMLSelectElement>>(function SelectField(
  { label, hint, error, wrapperClassName, className, id, required, children, value, onChange, name, disabled },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} hint={hint} error={error} required={required} id={fid} className={wrapperClassName}>
      <Select
        id={fid}
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        disabled={disabled}
        invalid={!!error}
        describedBy={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={className}
        triggerRef={ref}
      >
        {children}
      </Select>
    </FieldShell>
  );
});
