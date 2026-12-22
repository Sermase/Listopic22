import React from 'react';
import { cn } from '../../lib/utils';
import { ENTITY_KINDS } from '../../lib/entityKinds';
import type { RatedSubject } from '../../lib/listNoun';

const OPTIONS: { value: RatedSubject; title: string; hint: string; kind: 'place' | 'dish' }[] = [
    { value: 'place', title: 'El sitio entero', hint: 'Playas, miradores… Una sola página: la del sitio.', kind: 'place' },
    { value: 'item', title: 'Algo del sitio', hint: 'Bravas, pizzas… Cada sitio tiene sus platos.', kind: 'dish' },
];

interface RatedSubjectPickerProps {
    value: RatedSubject;
    onChange: (value: RatedSubject) => void;
    /** Aviso bajo las opciones (p. ej. al editar una lista con reseñas). */
    note?: React.ReactNode;
}

/** «¿Qué se valora aquí?»: el sitio entero o algo del sitio. */
export const RatedSubjectPicker: React.FC<RatedSubjectPickerProps> = ({ value, onChange, note }) => (
    <div role="radiogroup" aria-label="¿Qué se valora aquí?">
        <span className="mb-2 block text-sm font-medium text-gray-400">¿Qué se valora aquí?</span>
        <div className="grid grid-cols-2 gap-2">
            {OPTIONS.map((opt) => {
                const active = value === opt.value;
                const meta = ENTITY_KINDS[opt.kind];
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            'lt-press rounded-xl border p-3 text-left transition-colors',
                            active
                                ? 'border-[var(--lt-accent-border)] bg-[var(--lt-accent-soft)]'
                                : 'border-white/10 bg-[var(--lt-bg)] hover:border-white/20',
                        )}
                    >
                        <span className="flex items-center gap-1.5 text-sm font-bold text-[var(--lt-text)]">
                            <span aria-hidden="true">{meta.emoji}</span>
                            {opt.title}
                        </span>
                        <span className="mt-1 block text-[11px] leading-snug text-[var(--lt-text-muted)]">{opt.hint}</span>
                    </button>
                );
            })}
        </div>
        {note && <p className="mt-2 text-xs text-[var(--lt-text-muted)]">{note}</p>}
    </div>
);
