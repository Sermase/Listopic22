import React from 'react';
import { ENTITY_KINDS, type EntityKind } from '../lib/entityKinds';

interface PlacePhotoPlaceholderProps {
    className?: string;
    compact?: boolean;
    variant?: 'place' | 'group' | 'review';
}

const KIND_BY_VARIANT: Record<NonNullable<PlacePhotoPlaceholderProps['variant']>, EntityKind> = {
    place: 'place',
    group: 'dish',
    review: 'review',
};

const LABELS = { place: 'Sin foto del sitio', group: 'Sin foto del plato', review: 'Sin foto' };

/** Sin foto: el color y el emoji de su tipo (sitio, plato, reseña) sobre un degradado suave. */
export const PlacePhotoPlaceholder: React.FC<PlacePhotoPlaceholderProps> = ({ className = '', compact = false, variant = 'place' }) => {
    const kind = ENTITY_KINDS[KIND_BY_VARIANT[variant]];
    return (
        <div
            role="img"
            aria-label={LABELS[variant]}
            className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-[var(--lt-card-strong)] ${className}`}
            style={{ backgroundImage: `radial-gradient(120% 90% at 30% 20%, ${kind.color}33 0%, transparent 60%), radial-gradient(90% 80% at 85% 100%, ${kind.color}1f 0%, transparent 70%)` }}
        >
            <span aria-hidden="true" className={`select-none leading-none opacity-80 drop-shadow-sm ${compact ? 'text-3xl' : 'text-5xl'}`}>{kind.emoji}</span>
            {!compact && (
                <span className="absolute bottom-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--lt-text-muted)]">{LABELS[variant]}</span>
            )}
        </div>
    );
};
