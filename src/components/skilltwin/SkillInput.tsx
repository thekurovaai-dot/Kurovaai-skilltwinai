import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import type { SkillRow } from '@/types/database';
import { cn } from '@/lib/utils';
import { Floating } from '@/components/ui/Floating';

/** Finds a catalog skill by name or alias (case-insensitive). */
export function matchCatalog(catalog: SkillRow[] | undefined, name: string): SkillRow | undefined {
  const key = name.trim().toLowerCase();
  if (!key || !catalog) return undefined;
  return catalog.find((s) => s.name.toLowerCase() === key || s.aliases.includes(key));
}

/**
 * Text input with catalog suggestions. Free text is allowed: skills that are
 * not in the catalog are still saved, they just don't count toward readiness
 * until they match a role requirement.
 */
export function SkillInput({
  catalog,
  exclude,
  onAdd,
  placeholder = 'Type a skill, e.g. SQL or Figma',
}: {
  catalog: SkillRow[] | undefined;
  exclude: string[];
  onAdd: (skill: { name: string; skill_id: string | null }) => void;
  placeholder?: string;
}) {
  const [value, setValue] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const listId = useId();
  const field = useRef<HTMLInputElement>(null);
  const excluded = useMemo(() => new Set(exclude.map((e) => e.toLowerCase())), [exclude]);

  const suggestions = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q || !catalog) return [];
    return catalog
      .filter((s) => !excluded.has(s.name.toLowerCase()))
      .filter((s) => s.name.toLowerCase().includes(q) || s.aliases.some((a) => a.includes(q)))
      .sort((a, b) => Number(!a.name.toLowerCase().startsWith(q)) - Number(!b.name.toLowerCase().startsWith(q)))
      .slice(0, 6);
  }, [value, catalog, excluded]);

  const commit = (name: string, skillId: string | null) => {
    const clean = name.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (!clean || excluded.has(clean.toLowerCase())) {
      setValue('');
      return;
    }
    const match = skillId ? null : matchCatalog(catalog, clean);
    onAdd({ name: match?.name ?? clean, skill_id: skillId ?? match?.id ?? null });
    setValue('');
    setActive(0);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const s = open ? suggestions[active] : undefined;
      if (s) commit(s.name, s.id);
      else commit(value, null);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <div className="flex gap-2">
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Add a skill"
          aria-activedescendant={open && suggestions[active] ? `${listId}-${active}` : undefined}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={onKeyDown}
          className="h-11 w-full rounded-md border border-line-strong bg-white/[0.03] px-3.5 text-sm text-ink placeholder:text-mist focus:border-ember/70 focus:outline-none"
        />
        <button
          type="button"
          onClick={() => commit(value, null)}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md border border-line-strong px-4 text-sm text-ink hover:bg-white/5"
        >
          <Plus className="size-4" aria-hidden />
          Add
        </button>
      </div>
      <Floating anchor={field} open={open && suggestions.length > 0} maxHeight={280}>
        <ul id={listId} role="listbox" aria-label="Skill suggestions" className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-1">
          {suggestions.map((s, i) => (
            <li
              key={s.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                commit(s.name, s.id);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn('flex cursor-pointer items-center justify-between px-3.5 py-2 text-sm', i === active ? 'bg-white/[0.06] text-ink' : 'text-fog')}
            >
              <span>{s.name}</span>
              <span className="text-xs capitalize text-mist">{s.category}</span>
            </li>
          ))}
        </ul>
      </Floating>
    </div>
  );
}
