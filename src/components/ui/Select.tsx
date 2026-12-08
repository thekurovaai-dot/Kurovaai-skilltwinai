import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  useImperativeHandle,
} from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Floating } from './Floating';

type Opt = { value: string; label: string; disabled: boolean };

/** Reads <option> children (as written for a native select) into a list. */
function readOptions(children: ReactNode): Opt[] {
  const out: Opt[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ value?: string | number; children?: ReactNode; disabled?: boolean }>;
    if (el.type === 'option') {
      const label = Children.toArray(el.props.children).join('');
      out.push({ value: String(el.props.value ?? label), label, disabled: !!el.props.disabled });
    } else if (el.props.children) {
      out.push(...readOptions(el.props.children));
    }
  });
  return out;
}

export type SelectProps = {
  id: string;
  name?: string;
  value?: string | number | readonly string[];
  onChange?: (e: ChangeEvent<HTMLSelectElement>) => void;
  children: ReactNode;
  required?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  labelledBy?: string;
  className?: string;
  triggerRef?: Ref<HTMLButtonElement>;
};

/**
 * The app's select: a dark, accessible listbox in place of the browser's
 * native menu (which draws its own white list and ignores the theme).
 * Same API as a native select (<option> children, onChange with
 * e.target.value), keyboard support, type-to-jump, and a search box for long
 * lists. A hidden native select carries the value for forms.
 */
export function Select({ id, name, value, onChange, children, required, disabled, invalid, describedBy, labelledBy, className, triggerRef }: SelectProps) {
  const options = useMemo(() => readOptions(children), [children]);
  const current = String(value ?? '');
  const selected = options.find((o) => o.value === current) ?? null;
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  useImperativeHandle(triggerRef, () => trigger.current as HTMLButtonElement);
  const list = useRef<HTMLUListElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);
  const native = useRef<HTMLSelectElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const typed = useRef({ text: '', at: 0 });
  const searchable = options.length > 10;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  // Open on the selected option; keep the active option in view.
  useEffect(() => {
    if (!open) return;
    const i = shown.findIndex((o) => o.value === current);
    setActive(i >= 0 ? i : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, shown]);
  useEffect(() => {
    if (open && searchable) requestAnimationFrame(() => searchBox.current?.focus());
    if (!open) setQuery('');
  }, [open, searchable]);

  // Close on a click outside the trigger and the list.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (trigger.current?.contains(t) || list.current?.parentElement?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => document.removeEventListener('pointerdown', onDown, true);
  }, [open]);

  function choose(o: Opt) {
    if (o.disabled) return;
    setOpen(false);
    trigger.current?.focus();
    if (o.value === current) return;
    const el = native.current;
    if (el) el.value = o.value;
    // Same shape as a native change event: e.target.value / e.currentTarget.value.
    const target = el ?? ({ value: o.value, name } as HTMLSelectElement);
    onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLSelectElement>);
  }

  function move(delta: number) {
    if (!shown.length) return;
    let i = active;
    for (let n = 0; n < shown.length; n++) {
      i = (i + delta + shown.length) % shown.length;
      if (!shown[i]!.disabled) break;
    }
    setActive(i);
  }

  function onKey(e: KeyboardEvent) {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
        return;
      }
      // Type to jump, like a native select
      if (e.key.length === 1 && /\S/.test(e.key)) {
        const now = Date.now();
        typed.current.text = now - typed.current.at < 700 ? typed.current.text + e.key.toLowerCase() : e.key.toLowerCase();
        typed.current.at = now;
        const hit = options.find((o) => !o.disabled && o.label.toLowerCase().startsWith(typed.current.text));
        if (hit) choose(hit);
      }
      return;
    }
    if (e.key === 'ArrowDown') (e.preventDefault(), move(1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), move(-1));
    else if (e.key === 'Home') (e.preventDefault(), setActive(0));
    else if (e.key === 'End') (e.preventDefault(), setActive(Math.max(0, shown.length - 1)));
    else if (e.key === 'Enter' || (e.key === ' ' && !searchable)) {
      e.preventDefault();
      const o = shown[active];
      if (o) choose(o);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === 'Tab') setOpen(false);
  }

  return (
    <div className="relative">
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onKey}
        className={cn(
          'flex h-11 w-full items-center justify-between gap-2 rounded-md border border-line-strong bg-white/[0.03] px-3.5 text-left text-sm text-ink transition-colors hover:border-white/25 focus:border-ember/70 focus:bg-white/[0.05] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger/70',
          open && 'border-ember/70 bg-white/[0.05]',
          className,
        )}
      >
        <span className={cn('truncate', !selected?.value && 'text-mist')}>{selected?.label ?? 'Select…'}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-mist transition-transform duration-200', open && 'rotate-180')} aria-hidden />
      </button>

      {/* Carries the value for forms and native validation; never shown. */}
      <select
        ref={native}
        name={name}
        value={current}
        required={required}
        onChange={() => {}}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-1/2 h-px w-px opacity-0"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>

      <Floating anchor={trigger} open={open} maxHeight={searchable ? 360 : 300}>
        {searchable && (
          <div className="flex items-center gap-2 border-b border-line px-3">
            <Search className="size-4 shrink-0 text-mist" aria-hidden />
            <input
              ref={searchBox}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKey}
              placeholder="Search"
              aria-label="Search options"
              aria-controls={listId}
              className="h-10 w-full bg-transparent text-sm text-ink placeholder:text-mist focus:outline-none"
            />
          </div>
        )}
        <ul ref={list} id={listId} role="listbox" aria-labelledby={labelledBy} className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
          {shown.map((o, i) => {
            const isSel = o.value === current;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSel}
                aria-disabled={o.disabled || undefined}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
                onPointerMove={() => setActive(i)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-sm transition-colors',
                  i === active ? 'bg-white/[0.07] text-ink' : 'text-fog',
                  isSel && 'text-ink',
                  o.disabled && 'cursor-not-allowed opacity-40',
                )}
              >
                <span className={cn('truncate', !o.value && 'text-mist')}>{o.label}</span>
                {isSel && <Check className="size-4 shrink-0 text-ember" aria-hidden />}
              </li>
            );
          })}
          {shown.length === 0 && <li className="px-3.5 py-3 text-sm text-mist">No matches for “{query}”</li>}
        </ul>
      </Floating>
    </div>
  );
}
