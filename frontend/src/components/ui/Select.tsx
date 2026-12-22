import React from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Modal } from './Modal';

export interface SelectOption {
  value: string;
  label: string;
  /** Opciones con el mismo grupo van juntas bajo ese título. */
  group?: string;
  hint?: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Título de la hoja (y nombre accesible si no hay ariaLabel). */
  title: string;
  ariaLabel?: string;
  /** Texto del botón cuando el valor no está entre las opciones. */
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** Contenido propio del botón (si no, la etiqueta elegida y una flecha). */
  children?: React.ReactNode;
}

/**
 * Desplegable propio: un botón que abre una hoja con las opciones (igual en
 * todos los móviles, se cierra arrastrando o con «atrás»). Sustituye a <select>.
 */
export const Select: React.FC<SelectProps> = ({ value, onChange, options, title, ariaLabel, placeholder, className, disabled, children }) => {
  const [open, setOpen] = React.useState(false);
  const close = React.useCallback(() => setOpen(false), []);
  const current = options.find((o) => o.value === value);

  const groups: Array<{ name?: string; items: SelectOption[] }> = [];
  for (const option of options) {
    const last = groups[groups.length - 1];
    if (last && last.name === option.group) last.items.push(option);
    else groups.push({ name: option.group, items: [option] });
  }

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        data-value={value}
        aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}: ${current?.label ?? placeholder ?? ''}` : undefined}
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className={cn(
          children ? '' : 'inline-flex min-w-0 items-center justify-between gap-1.5 rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] px-3 py-2 text-sm font-semibold text-[var(--lt-text)] transition-colors hover:border-[var(--lt-accent-border)] disabled:opacity-40',
          className,
        )}
      >
        {children ?? (
          <>
            <span className="min-w-0 truncate">{current?.label ?? placeholder ?? title}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--lt-text-muted)]" aria-hidden />
          </>
        )}
      </button>
      <Modal isOpen={open} onClose={close} title={title} onTop className="sm:max-w-md" bodyClassName="p-2">
        <div role="listbox" aria-label={ariaLabel ?? title}>
          {groups.map((group, gi) => (
            <div key={`${group.name ?? ''}-${gi}`} className={gi > 0 ? 'mt-2' : ''}>
              {group.name && <p className="px-3 pb-1 pt-2 text-xs font-bold text-[var(--lt-text-muted)]">{group.name}</p>}
              {group.items.map((option) => {
                const selected = option.value === value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    data-value={option.value}
                    aria-selected={selected}
                    onClick={() => { onChange(option.value); close(); }}
                    className={cn(
                      'lt-press flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition-colors',
                      selected ? 'bg-[var(--lt-accent-soft)] font-bold text-[var(--lt-text)]' : 'text-[var(--lt-text)] hover:bg-[var(--lt-glass)]',
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.hint && <span className="mt-0.5 block text-xs font-normal text-[var(--lt-text-muted)]">{option.hint}</span>}
                    </span>
                    {selected && <Check className="h-4 w-4 shrink-0 text-[var(--lt-accent)]" aria-hidden />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
};
