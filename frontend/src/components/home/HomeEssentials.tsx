import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, X } from 'lucide-react';
import { ProgressiveImage } from '../ProgressiveImage';
import { DishArtTile } from './DishArt';
import { scoreBadgeStyle } from '../../lib/scoreScale';
import { ENTITY_KINDS, KIND_INK, type EntityKind } from '../../lib/entityKinds';
import type { RankingRow } from './HomeRanking';
import { saveMenuSource } from '../../lib/themeAmbience';

// Lo esencial de Inicio, en tres bloques que se entienden sin explicación:
// las listas que hay (rankings de platos), los sitios cerca y los mejores platos cerca.
// Cada bloque lleva el color y el emoji de su tipo (lib/entityKinds).

const HOW_KEY = 'listopic_how_it_works_v1';

const readDismissed = () => {
    try { return localStorage.getItem(HOW_KEY) === '1'; } catch { return false; }
};

/** «Así funciona»: de qué va Listopic en tres pasos que se encienden uno tras otro. Se cierra para siempre. */
export const HowItWorks: React.FC = () => {
    const [hidden, setHidden] = useState(readDismissed);
    if (hidden) return null;
    const close = () => {
        setHidden(true);
        try { localStorage.setItem(HOW_KEY, '1'); } catch { /* sin almacenamiento */ }
    };
    const steps: Array<{ kind: EntityKind; title: string; text: string }> = [
        { kind: 'list', title: 'Una lista', text: 'El ranking de un plato: bravas, pizzas, tortilla…' },
        { kind: 'place', title: 'Muchos sitios', text: 'Los bares y restaurantes que lo sirven' },
        { kind: 'dish', title: 'Tu nota', text: 'Valoras su plato y sube o baja en el ranking' },
    ];
    return (
        <section aria-label="Así funciona Listopic" className="lt-rise relative mt-4 overflow-hidden rounded-3xl border border-[var(--lt-border)] bg-[var(--lt-card)] px-4 pb-4 pt-3.5 backdrop-blur-xl">
            <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest text-[var(--lt-accent)]">Así funciona</p>
                    <h2 className="font-display text-base font-bold leading-snug text-[var(--lt-text)]">El ranking de cada plato, sitio a sitio</h2>
                </div>
                <button type="button" onClick={close} className="lt-press shrink-0 rounded-full px-2 py-0.5 text-xs font-bold text-[var(--lt-accent)]">
                    Entendido <X aria-hidden="true" className="inline h-3 w-3" />
                </button>
            </div>
            <ol className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-start gap-1">
                {steps.map(({ kind, title, text }, i) => (
                    <React.Fragment key={kind}>
                        {i > 0 && (
                            <li aria-hidden="true" className="lt-how-arrow flex h-11 items-center text-[var(--lt-text-muted)]" style={{ '--i': i } as React.CSSProperties}>
                                <ChevronRight className="h-4 w-4" />
                            </li>
                        )}
                        <li className="lt-how-step flex min-w-0 flex-col items-center gap-1 text-center" style={{ '--i': i } as React.CSSProperties}>
                            <span
                                aria-hidden="true"
                                className="lt-how-emoji flex h-11 w-11 items-center justify-center rounded-2xl text-xl shadow-lg"
                                style={{ backgroundColor: ENTITY_KINDS[kind].color, color: KIND_INK, boxShadow: `0 10px 22px -12px ${ENTITY_KINDS[kind].color}` }}
                            >
                                {ENTITY_KINDS[kind].emoji}
                            </span>
                            <span className="text-xs font-black text-[var(--lt-text)]">{title}</span>
                            <span className="text-[11px] leading-snug text-[var(--lt-text-muted)]">{text}</span>
                        </li>
                    </React.Fragment>
                ))}
            </ol>
            <p className="lt-how-step mt-3 text-center text-[11px] text-[var(--lt-text-muted)]" style={{ '--i': 3 } as React.CSSProperties}>
                ¿Has probado algo? Pulsa <span className="rounded-full px-1.5 py-0.5 font-black lt-on-accent" style={{ backgroundImage: 'var(--lt-accent-grad)' }}>＋ Valorar</span> y ponle nota.
            </p>
        </section>
    );
};

interface SectionHeaderProps {
    kind: EntityKind;
    title: string;
    subtitle: string;
    to?: string;
    toLabel?: string;
    aside?: React.ReactNode;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({ kind, title, subtitle, to, toLabel = 'Ver todo', aside }) => (
    <div className="mb-2.5 flex items-end justify-between gap-3">
        <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold leading-tight text-[var(--lt-text)] md:text-xl">
                <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-base" style={{ backgroundColor: ENTITY_KINDS[kind].color }}>
                    {ENTITY_KINDS[kind].emoji}
                </span>
                <span className="truncate">{title}</span>
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[var(--lt-text-muted)]">{subtitle}</p>
        </div>
        {aside}
        {to && (
            <Link to={to} className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-[var(--lt-accent)]">
                {toLabel} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
        )}
    </div>
);

export interface HomeListTile {
    id: string;
    name: string;
    imageUrl?: string;
    reviews: number;
}

const ListTile: React.FC<{ list: HomeListTile }> = ({ list }) => (
    <Link
        to={`/list/${list.id}`}
        className="group relative flex h-24 overflow-hidden rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-card)] lt-press lt-lift"
        style={{ boxShadow: `inset 4px 0 0 ${ENTITY_KINDS.list.color}` }}
    >
        <span className="relative ml-1 h-full w-20 shrink-0 overflow-hidden bg-[var(--lt-card-strong)]">
            {list.imageUrl ? (
                <ProgressiveImage src={list.imageUrl} alt="" containerClassName="h-full w-full" className="h-full w-full object-cover" fallback={<DishArtTile names={[list.name]} />} />
            ) : (
                <DishArtTile names={[list.name]} />
            )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col justify-center px-3">
            <span className="line-clamp-2 font-display text-sm font-bold leading-tight text-[var(--lt-text)]">{list.name}</span>
            <span className="mt-1 text-[11px] font-semibold text-[var(--lt-text-muted)]">
                {list.reviews > 0 ? `${list.reviews} ${list.reviews === 1 ? 'reseña' : 'reseñas'}` : 'Estrénala tú'}
            </span>
        </span>
    </Link>
);

const RowCard: React.FC<{ row: RankingRow; kind: 'place' | 'dish' }> = ({ row, kind }) => (
    <Link
        to={row.to}
        className="group block w-40 shrink-0 snap-start overflow-hidden rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-card)] lt-press lt-lift sm:w-48"
    >
        <span className="relative block aspect-[4/3] overflow-hidden bg-[var(--lt-card-strong)]">
            {row.imageUrl ? (
                <ProgressiveImage src={row.imageUrl} alt="" containerClassName="h-full w-full" className="h-full w-full object-cover" fallback={<DishArtTile names={[row.title, row.subtitle]} />} />
            ) : (
                <DishArtTile names={[row.title, row.subtitle]} />
            )}
            <span className="absolute left-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-black uppercase" style={{ backgroundColor: ENTITY_KINDS[kind].color, color: KIND_INK }}>
                {ENTITY_KINDS[kind].emoji} {ENTITY_KINDS[kind].label}
            </span>
            {typeof row.score === 'number' && (
                <span className="absolute bottom-1.5 right-1.5 min-w-[2.4rem] rounded-full px-2 py-0.5 text-center font-display text-sm font-bold tabular-nums shadow" style={scoreBadgeStyle(row.score)}>
                    {row.score.toFixed(1)}
                </span>
            )}
        </span>
        <span className="block p-2.5">
            <span className="block truncate text-sm font-bold text-[var(--lt-text)]">{row.title}</span>
            <span className="block truncate text-[11px] font-medium text-[var(--lt-text-muted)]">
                {[row.subtitle && row.subtitle !== row.title ? (kind === 'dish' ? `en ${row.subtitle}` : row.subtitle) : undefined, row.distanceLabel].filter(Boolean).join(' · ') || ' '}
            </span>
        </span>
    </Link>
);

const SkeletonRow: React.FC = () => (
    <div className="flex gap-3 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 3 }).map((_, i) => <span key={i} className="lt-skeleton block h-44 w-40 shrink-0 rounded-2xl" />)}
    </div>
);

interface HomeEssentialsProps {
    lists: HomeListTile[];
    places: RankingRow[];
    dishes: RankingRow[];
    loading: boolean;
    listsLink: string;
    placesLink: string;
    dishesLink: string;
    /** Selector de zona/distancia junto a «Cerca de ti». */
    areaControl?: React.ReactNode;
    /** Bloque de cerca (p. ej. «Cerca y bueno»): va antes de las listas y sustituye a las filas de sitios y platos. */
    nearBlock?: React.ReactNode;
}

const LISTS_SHOWN = 6;

export const HomeEssentials: React.FC<HomeEssentialsProps> = ({ lists, places, dishes, loading, listsLink, placesLink, dishesLink, areaControl, nearBlock }) => {
    const [allLists, setAllLists] = useState(false);
    // Lo mejor de aquí cerca es el «Menú del día» que canta la Pizarra en el menú.
    useEffect(() => { saveMenuSource(dishes); }, [dishes]);
    const shownLists = allLists ? lists : lists.slice(0, LISTS_SHOWN);
    return (
        <div className="space-y-8">
            {nearBlock}
            <section aria-label="Listas">
                <SectionHeader kind="list" title="¿Qué te apetece?" subtitle="Elige un plato y mira su ranking." to={listsLink} toLabel="Todas" />
                {loading && lists.length === 0 ? (
                    <div className="grid grid-cols-2 gap-2.5" aria-hidden="true">
                        {Array.from({ length: 4 }).map((_, i) => <span key={i} className="lt-skeleton block h-24 rounded-2xl" />)}
                    </div>
                ) : (
                    <>
                        <div className="lt-stagger grid grid-cols-2 gap-2.5 md:grid-cols-3">
                            {shownLists.map((list) => <ListTile key={list.id} list={list} />)}
                        </div>
                        {lists.length > LISTS_SHOWN && (
                            <button type="button" onClick={() => setAllLists((v) => !v)} className="mt-2.5 w-full rounded-2xl border border-[var(--lt-border)] py-2 text-xs font-bold text-[var(--lt-text-muted)]">
                                {allLists ? 'Ver menos' : `Ver ${lists.length - LISTS_SHOWN} más`}
                            </button>
                        )}
                    </>
                )}
            </section>

            {!nearBlock && (<>
            <section aria-label="Sitios cerca de ti">
                <SectionHeader kind="place" title="Sitios cerca de ti" subtitle="Bares y restaurantes con mejor nota." to={placesLink} />
                {areaControl && <div className="-mt-1 mb-2.5 flex justify-start">{areaControl}</div>}
                {loading && places.length === 0 ? <SkeletonRow /> : places.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-[var(--lt-border)] px-4 py-5 text-center text-sm text-[var(--lt-text-muted)]">Aún no hay sitios valorados aquí. Amplía la distancia o estrena tú el primero.</p>
                ) : (
                    <div className="lt-stagger -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 hide-scrollbar">
                        {places.slice(0, 10).map((row) => <RowCard key={row.key} row={row} kind="place" />)}
                    </div>
                )}
            </section>

            {(loading || dishes.length > 0) && (
                <section aria-label="Platos top cerca">
                    <SectionHeader kind="dish" title="Los mejores platos cerca" subtitle="Lo que más nota saca a tu alrededor." to={dishesLink} />
                    {loading && dishes.length === 0 ? <SkeletonRow /> : (
                        <div className="lt-stagger -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 hide-scrollbar">
                            {dishes.slice(0, 10).map((row) => <RowCard key={row.key} row={row} kind="dish" />)}
                        </div>
                    )}
                </section>
            )}
            </>)}
        </div>
    );
};
