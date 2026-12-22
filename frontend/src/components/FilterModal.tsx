import React from 'react';
import { SlidersHorizontal, ChevronDown } from 'lucide-react';
import type { FilterState } from '../pages/ListPage';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { Modal } from './ui/Modal';
import { useAuth } from '../context/AuthContext';
import { HelpTip } from './HelpTip';
import type { ContestShow } from '../lib/contest';

const ACCESSIBILITY_FILTER_LABELS: Record<string, string> = {
    wheelchairAccessibleEntrance: 'Entrada accesible',
    wheelchairAccessibleSeating: 'Asientos accesibles',
    wheelchairAccessibleParking: 'Parking accesible',
    wheelchairAccessibleRestroom: 'Baño accesible',
    hearingLoop: 'Bucle auditivo',
};

type SortMode = 'rating' | 'newest' | 'oldest' | 'count';

const SORT_OPTIONS: Array<{ id: SortMode; label: string }> = [
    { id: 'rating', label: 'Mejor nota' },
    { id: 'count', label: 'Más reseñas' },
    { id: 'newest', label: 'Lo más nuevo' },
    { id: 'oldest', label: 'Lo más antiguo' },
];

interface FilterModalProps {
    isOpen: boolean;
    onClose: () => void;
    filters: FilterState;
    setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
    criteriaDefinition?: Record<string, { label: string; min?: number; max?: number; step?: number }>;
    sortMode: SortMode;
    setSortMode: (mode: SortMode) => void;
    availableTags: string[];
    selectedTags: string[];
    setSelectedTags: (tags: string[]) => void;
    showUnavailable?: boolean;
    setShowUnavailable?: (v: boolean) => void;
    showBotReviews?: boolean;
    setShowBotReviews?: (v: boolean) => void;
    criticOnly?: boolean;
    setCriticOnly?: (v: boolean) => void;
    groupByPlace?: boolean;
    setGroupByPlace?: (v: boolean) => void;
    /** Resultados con los filtros actuales (para el botón «Ver N»). */
    resultCount?: number;
    /** Concurso: qué aspirantes ver (todos, con nota o los que nadie ha valorado). */
    contest?: { show: ContestShow; setShow: (v: ContestShow) => void; unratedCount: number };
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h3 className="mb-2 px-1 text-[13px] font-bold text-[var(--lt-text)]">{children}</h3>
);

/** Grupo de filas con separadores finos, como los ajustes del móvil. */
const Group: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <div className="divide-y divide-[var(--lt-border)] overflow-hidden rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)]">{children}</div>
);

/** Interruptor con una línea de explicación debajo cuando la opción puede despistar. */
const ToggleRow: React.FC<{ label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }> = ({ label, hint, checked, onChange }) => (
    <label className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-3 transition-colors active:bg-white/5">
        <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--lt-text)]">{label}</span>
            {hint && <span className="mt-0.5 block text-xs leading-snug text-[var(--lt-text-muted)]">{hint}</span>}
        </span>
        <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span aria-hidden="true" className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-300 ${checked ? 'bg-[var(--lt-accent)]' : 'bg-[var(--lt-border)]'}`}>
            <span className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow transition-transform duration-300 [transition-timing-function:var(--lt-spring)] ${checked ? 'translate-x-[21px]' : 'translate-x-[3px]'}`} />
        </span>
    </label>
);

const chipClass = (active: boolean) => `lt-press rounded-full border px-3.5 py-2 text-xs font-bold transition-colors ${active
    ? 'border-transparent bg-[var(--lt-accent)] lt-on-accent shadow-md shadow-[var(--lt-accent-shadow)]'
    : 'border-[var(--lt-border)] bg-[var(--lt-glass)] text-[var(--lt-text-muted)] hover:text-[var(--lt-text)]'}`;

/** Control segmentado: una pista con la opción elegida resaltada. */
const segClass = (active: boolean) => `lt-press rounded-xl px-2 py-2 text-xs font-bold transition-colors ${active
    ? 'bg-[var(--lt-card-strong)] text-[var(--lt-text)] shadow-sm ring-1 ring-[var(--lt-accent-border)]'
    : 'text-[var(--lt-text-muted)] hover:text-[var(--lt-text)]'}`;

const MIN_RATING_STEPS = [0, 6, 7, 8, 9];

/**
 * Hoja de filtros de una Lista: todo en una sola pantalla que se desplaza, lo
 * habitual arriba y lo fino (criterios, accesibilidad) en desplegables.
 */
export const FilterModal: React.FC<FilterModalProps> = ({
    isOpen,
    onClose,
    filters,
    setFilters,
    criteriaDefinition,
    sortMode,
    setSortMode,
    availableTags,
    selectedTags,
    setSelectedTags,
    showUnavailable,
    setShowUnavailable,
    showBotReviews,
    setShowBotReviews,
    criticOnly,
    setCriticOnly,
    groupByPlace,
    setGroupByPlace,
    resultCount,
    contest,
}) => {
    useBodyScrollLock(isOpen);
    const { user } = useAuth();

    const handleCriterionChange = (key: string, value: number) => {
        setFilters(prev => ({ ...prev, criteriaMin: { ...prev.criteriaMin, [key]: value } }));
    };

    const clearFilters = () => {
        setFilters({
            minRating: 0,
            hasPhoto: false,
            glutenFree: false,
            petFriendly: false,
            visited: false,
            accessibility: {},
            criteriaMin: {}
        });
        setSelectedTags([]);
        setShowBotReviews?.(false);
        setCriticOnly?.(false);
        setGroupByPlace?.(false);
        setShowUnavailable?.(false);
        contest?.setShow('all');
    };

    const toggleTag = (tag: string) => {
        setSelectedTags(selectedTags.includes(tag) ? selectedTags.filter(t => t !== tag) : [...selectedTags, tag]);
    };

    const criteriaActive = Object.values(filters.criteriaMin || {}).filter(v => v > 0).length;
    const accessibilityActive = Object.values(filters.accessibility || {}).filter(Boolean).length;

    const activeCount = (filters.minRating > 0 ? 1 : 0)
        + [filters.hasPhoto, filters.glutenFree, filters.petFriendly, filters.visited, showBotReviews, criticOnly, groupByPlace, showUnavailable].filter(Boolean).length
        + selectedTags.length + criteriaActive + accessibilityActive
        + (contest && contest.show !== 'all' ? 1 : 0);

    const moreActive = [filters.petFriendly, filters.visited, criticOnly, showBotReviews, showUnavailable].filter(Boolean).length;
    const detailsClass = 'group overflow-hidden rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)]';
    const summaryClass = 'flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 text-sm font-semibold text-[var(--lt-text)]';

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="md"
            className="sm:max-w-md"
            title={
                <span className="flex items-center gap-2 text-lg">
                    <SlidersHorizontal className="h-5 w-5 text-[var(--lt-accent)]" /> Filtros
                    {activeCount > 0 && <span className="rounded-full bg-[var(--lt-accent)] px-2 py-0.5 text-[11px] font-black lt-on-accent">{activeCount}</span>}
                    <HelpTip topic="filtros" />
                </span>
            }
            bodyClassName="space-y-6"
            footer={
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={clearFilters}
                        disabled={activeCount === 0}
                        className="lt-press rounded-xl px-4 py-3 text-sm font-bold text-[var(--lt-text-muted)] underline-offset-4 transition-colors enabled:hover:text-[var(--lt-text)] enabled:hover:underline disabled:opacity-40"
                    >
                        Limpiar
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="lt-press flex-1 rounded-2xl px-6 py-3.5 text-center font-bold lt-on-accent shadow-lg shadow-[var(--lt-accent-shadow)]"
                        style={{ backgroundImage: 'var(--lt-accent-grad)' }}
                    >
                        {typeof resultCount === 'number' ? `Ver ${resultCount} ${resultCount === 1 ? 'resultado' : 'resultados'}` : 'Ver resultados'}
                    </button>
                </div>
            }
        >
                    {contest && (
                        <div>
                            <SectionTitle>Aspirantes del concurso</SectionTitle>
                            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--lt-glass)] p-1 ring-1 ring-[var(--lt-border)]" role="radiogroup" aria-label="Qué aspirantes ver">
                                {([
                                    ['all', 'Todos'],
                                    ['rated', 'Con nota'],
                                    ['pending', `Sin valorar${contest.unratedCount ? ` (${contest.unratedCount})` : ''}`],
                                ] as const).map(([value, label]) => (
                                    <button key={value} type="button" role="radio" aria-checked={contest.show === value} onClick={() => contest.setShow(value)} className={segClass(contest.show === value)}>
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <SectionTitle>Ordenar por</SectionTitle>
                        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[var(--lt-glass)] p-1 ring-1 ring-[var(--lt-border)]">
                            {SORT_OPTIONS.map(option => (
                                <button key={option.id} type="button" aria-pressed={sortMode === option.id} onClick={() => setSortMode(option.id)} className={segClass(sortMode === option.id)}>
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div>
                        <SectionTitle>Nota mínima</SectionTitle>
                        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Nota mínima">
                            {MIN_RATING_STEPS.map(step => {
                                const active = step === 0 ? filters.minRating === 0 : filters.minRating === step;
                                return (
                                    <button key={step} type="button" role="radio" aria-checked={active} onClick={() => setFilters(prev => ({ ...prev, minRating: step }))} className={chipClass(active)}>
                                        {step === 0 ? 'Cualquiera' : `${step}+`}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {availableTags && availableTags.length > 0 && (
                        <div>
                            <SectionTitle>Etiquetas</SectionTitle>
                            <div className="flex flex-wrap gap-2">
                                {availableTags.map(tag => (
                                    <button key={tag} type="button" aria-pressed={selectedTags.includes(tag)} onClick={() => toggleTag(tag)} className={chipClass(selectedTags.includes(tag))}>
                                        {tag}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <SectionTitle>Lo más usado</SectionTitle>
                        <Group>
                            <ToggleRow label="Con fotos" checked={filters.hasPhoto} onChange={(v) => setFilters(prev => ({ ...prev, hasPhoto: v }))} />
                            {setGroupByPlace && (
                                <ToggleRow label="Agrupar por sitio" hint="Junta en una fila los platos de un mismo sitio." checked={!!groupByPlace} onChange={setGroupByPlace} />
                            )}
                            <ToggleRow label="Sin gluten" hint="Según lo que marca la gente: no es una garantía para alérgicos." checked={filters.glutenFree} onChange={(v) => setFilters(prev => ({ ...prev, glutenFree: v }))} />
                        </Group>
                    </div>

                    <details className={detailsClass} open={moreActive > 0}>
                        <summary className={summaryClass}>
                            <span>Más opciones {moreActive > 0 && <span className="text-[var(--lt-accent)]">· {moreActive}</span>}
                                <span className="mt-0.5 block text-xs font-normal text-[var(--lt-text-muted)]">Mascotas, críticos, bots, no disponibles…</span>
                            </span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--lt-text-muted)] transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="divide-y divide-[var(--lt-border)] border-t border-[var(--lt-border)]">
                            <ToggleRow label="Admite mascotas" checked={filters.petFriendly} onChange={(v) => setFilters(prev => ({ ...prev, petFriendly: v }))} />
                            {/* Sin cuenta no hay reseñas propias: el filtro no podría funcionar. */}
                            {(user || filters.visited) && (
                                <ToggleRow label="Donde ya he estado" hint="Solo lo que tú ya has reseñado." checked={filters.visited} onChange={(v) => setFilters(prev => ({ ...prev, visited: v }))} />
                            )}
                            {setCriticOnly && (
                                <ToggleRow label="Solo críticos" hint="Solo reseñas de gente con la insignia de crítico." checked={!!criticOnly} onChange={setCriticOnly} />
                            )}
                            {setShowBotReviews && (
                                <ToggleRow label="Incluir reseñas de bots" hint="Reseñas automáticas para arrancar; por defecto no se ven." checked={!!showBotReviews} onChange={setShowBotReviews} />
                            )}
                            {setShowUnavailable && (
                                <ToggleRow label="Incluir no disponibles" hint="Platos retirados y sitios cerrados." checked={!!showUnavailable} onChange={setShowUnavailable} />
                            )}
                        </div>
                    </details>

                    {criteriaDefinition && Object.keys(criteriaDefinition).length > 0 && (
                        <details className={detailsClass} open={criteriaActive > 0}>
                            <summary className={summaryClass}>
                                <span>
                                    Afinar por criterio {criteriaActive > 0 && <span className="text-[var(--lt-accent)]">· {criteriaActive}</span>}
                                    <span className="mt-0.5 block text-xs font-normal text-[var(--lt-text-muted)]">Nota mínima en cada cosa que puntúa esta lista.</span>
                                </span>
                                <ChevronDown className="h-4 w-4 shrink-0 text-[var(--lt-text-muted)] transition-transform group-open:rotate-180" />
                            </summary>
                            <div className="space-y-4 px-3.5 pb-3.5">
                                {Object.entries(criteriaDefinition).map(([key, def]) => {
                                    const currentVal = filters.criteriaMin[key] || 0;
                                    const min = def.min ?? 0;
                                    const max = def.max ?? 10;
                                    return (
                                        <div key={key}>
                                            <div className="mb-1 flex items-center justify-between">
                                                <span className="text-sm text-[var(--lt-text)]">{def.label}</span>
                                                <span className={`text-xs font-bold ${currentVal > min ? 'text-[var(--lt-accent)]' : 'text-[var(--lt-text-muted)]'}`}>
                                                    {currentVal > min ? `≥ ${currentVal}` : 'Cualquiera'}
                                                </span>
                                            </div>
                                            <input
                                                type="range"
                                                min={min}
                                                max={max}
                                                step={def.step ?? 0.5}
                                                value={currentVal}
                                                aria-label={`Mínimo en ${def.label}`}
                                                onChange={(e) => handleCriterionChange(key, parseFloat(e.target.value))}
                                                className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[var(--lt-border)] accent-[var(--lt-accent)]"
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </details>
                    )}

                    <details className={detailsClass} open={accessibilityActive > 0}>
                        <summary className={summaryClass}>
                            <span>Accesibilidad {accessibilityActive > 0 && <span className="text-[var(--lt-accent)]">· {accessibilityActive}</span>}</span>
                            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--lt-text-muted)] transition-transform group-open:rotate-180" />
                        </summary>
                        <div className="flex flex-wrap gap-2 px-3.5 pb-3.5">
                            {Object.entries(ACCESSIBILITY_FILTER_LABELS).map(([key, label]) => {
                                const active = Boolean(filters.accessibility?.[key]);
                                return (
                                    <button
                                        type="button"
                                        key={key}
                                        aria-pressed={active}
                                        onClick={() => setFilters(prev => ({ ...prev, accessibility: { ...(prev.accessibility || {}), [key]: !active } }))}
                                        className={chipClass(active)}
                                    >
                                        {label}
                                    </button>
                                );
                            })}
                        </div>
                    </details>
        </Modal>
    );
};
