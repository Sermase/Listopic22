import React from 'react';
import { MapPin, ChevronDown } from 'lucide-react';
import { Select, type SelectOption } from './ui/Select';
import { RANGE_STEPS_KM } from '../context/FilterContext';
import { distanceLabel, geoAreaLabel, LOCAL_LEVELS, nearestLabel, reachableRangeSteps, type AreaOption, type GeoLevel } from '../lib/geoAreas';

const GROUP_LABELS: Record<GeoLevel, string> = {
    city: 'Ciudad',
    province: 'Provincia',
    region: 'Comunidad autónoma',
    country: 'País',
};

interface AreaSelectProps {
    /** 'r:5' | 'r:all' | 'city:Valladolid' | … */
    value: string;
    range: number | null;
    options: Record<GeoLevel, AreaOption[]>;
    onChange: (value: string) => void;
    /**
     * 'local' (Lista y Home): radios y, en un grupo «Donde estás», tu ciudad,
     * tu comunidad y tu país. 'explore' (Buscar): todas las zonas por nivel.
     */
    mode?: 'local' | 'explore';
    /** En modo local, última opción: «Explorar otra zona en Buscar…». */
    onExplore?: () => void;
    /** Km hasta el elemento más cercano: no se ofrecen radios que no lleguen a él. */
    nearestKm?: number | null;
    /** 'pill' (botón con borde) o 'inline' (texto dentro de una frase, como un enlace). */
    variant?: 'pill' | 'inline';
}

export const EXPLORE_OPTION_VALUE = 'explore';

/**
 * Selector de zona. Primero, los radios de distancia de siempre; después, en la
 * Lista y la Home, solo lo que rodea a la persona (su ciudad, su comunidad y su
 * país). Otras zonas se exploran en Buscar.
 */
export const AreaSelect: React.FC<AreaSelectProps> = ({ value, range, options, onChange, mode = 'local', onExplore, nearestKm = null, variant = 'pill' }) => {
    const reachable = reachableRangeSteps(RANGE_STEPS_KM, nearestKm);
    const steps = range !== null && !reachable.includes(range) ? [range, ...reachable].sort((a, b) => a - b) : reachable;
    const levels: GeoLevel[] = ['city', 'province', 'region', 'country'];
    const isNear = value.startsWith('r:');
    const isFiltering = value !== 'r:all';
    const distanceGroup = nearestKm !== null ? `Distancia · lo más cerca está ${nearestLabel(nearestKm)}` : 'Distancia';

    const choices: SelectOption[] = [
        ...steps.map((km) => ({ value: `r:${km}`, label: distanceLabel(km), group: distanceGroup })),
        { value: 'r:all', label: 'Sin límite de distancia', group: distanceGroup },
        ...(mode === 'local'
            ? LOCAL_LEVELS.flatMap((level) => options[level].map((option) => ({
                value: `${level}:${option.value}`, label: `${option.label} (${option.count})`, group: 'Donde estás',
            })))
            : levels.flatMap((level) => options[level].map((option) => ({
                value: `${level}:${option.value}`, label: `${option.label} (${option.count})`, group: GROUP_LABELS[level],
            })))),
        ...(mode === 'local' && onExplore ? [{ value: EXPLORE_OPTION_VALUE, label: 'Explorar otra zona en Buscar…', group: 'Otras zonas' }] : []),
    ];
    const handleChange = (next: string) => {
        if (next === EXPLORE_OPTION_VALUE) { onExplore?.(); return; }
        onChange(next);
    };
    const ariaLabel = isNear ? 'Distancia o zona' : 'Zona';
    const colon = value.indexOf(':');
    const currentLabel = value === 'r:all'
        ? 'Sin límite de distancia'
        : isNear
            ? distanceLabel(Number(value.slice(2)))
            : geoAreaLabel(value.slice(0, colon) as GeoLevel, value.slice(colon + 1));

    if (variant === 'inline') {
        // Se ve la frase («a menos de 200 km ▾») y abre la hoja de zonas.
        const label = value === 'r:all' ? 'sin límite de distancia' : isNear ? currentLabel.toLowerCase() : `en ${currentLabel}`;
        return (
            <Select value={value} onChange={handleChange} options={choices} title="Distancia o zona" ariaLabel={ariaLabel}
                className="relative inline-flex items-center gap-0.5 font-bold text-[var(--lt-accent)] cursor-pointer">
                <MapPin className="w-3 h-3 shrink-0" aria-hidden />
                <span className="underline decoration-dotted underline-offset-2">{label}</span>
                <ChevronDown className="w-3 h-3 shrink-0" aria-hidden />
            </Select>
        );
    }

    return (
        <Select value={value} onChange={handleChange} options={choices} title="Distancia o zona" ariaLabel={ariaLabel}
            className={`relative inline-flex items-center gap-1.5 pl-3 pr-2.5 py-1.5 rounded-full text-xs font-bold border min-w-0 max-w-full cursor-pointer transition-colors ${isFiltering
                ? 'bg-[var(--lt-accent)] border-[var(--lt-accent-border)] text-[#fff] shadow-lg'
                : 'bg-[var(--lt-bg)] border-[var(--lt-border-strong)] text-[var(--lt-text-muted)]'}`}>
            <MapPin className="w-3 h-3 shrink-0" aria-hidden />
            <span className="min-w-0 max-w-[11rem] truncate">{currentLabel}</span>
            <ChevronDown className="w-3 h-3 shrink-0" aria-hidden />
        </Select>
    );
};
