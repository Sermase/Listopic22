import React from 'react';
import { cn } from '../../lib/utils';
import { ENTITY_KINDS, KIND_INK, type EntityKind } from '../../lib/entityKinds';

interface KindTagProps {
    kind: EntityKind;
    /** Texto en lugar del nombre del tipo («Plato de Casa Pepe»). */
    label?: string;
    size?: 'sm' | 'md';
    className?: string;
}

/** Etiqueta de tipo: «🏆 Lista», «📍 Sitio», «🍽️ Plato». Mismo color en toda la app. */
export const KindTag: React.FC<KindTagProps> = ({ kind, label, size = 'sm', className }) => {
    const meta = ENTITY_KINDS[kind];
    return (
        <span
            className={cn(
                'inline-flex max-w-full shrink-0 items-center gap-1 rounded-full font-sans font-black uppercase tracking-wide',
                size === 'sm' ? 'px-1.5 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[11px]',
                className,
            )}
            style={{ backgroundColor: meta.color, color: KIND_INK }}
        >
            <span aria-hidden="true" className="normal-case">{meta.emoji}</span>
            <span className="truncate">{label ?? meta.label}</span>
        </span>
    );
};

interface PageKindProps {
    kind: EntityKind;
    /** Contexto tras el tipo: «en Casa Pepe», «12 platos». */
    context?: React.ReactNode;
    /** Explicación corta; por defecto la del tipo. Con null no se muestra. */
    hint?: string | null;
    className?: string;
}

/** Cabecera de página: deja claro qué estás viendo («📍 SITIO · Un bar o restaurante…»). */
export const PageKind: React.FC<PageKindProps> = ({ kind, context, hint, className }) => {
    const meta = ENTITY_KINDS[kind];
    const text = hint === undefined ? meta.hint : hint;
    return (
        <div data-kind={kind} className={cn('lt-rise mb-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1', className)}>
            <KindTag kind={kind} size="md" />
            {context && <span className="min-w-0 truncate text-xs font-bold text-[var(--lt-hero-text,var(--lt-text))]">{context}</span>}
            {text && <span className="min-w-0 text-xs font-medium text-[var(--lt-hero-text,var(--lt-text-muted))] opacity-80">{text}</span>}
        </div>
    );
};
