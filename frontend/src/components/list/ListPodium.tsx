import React from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { ProgressiveImage } from '../ProgressiveImage';
import { scoreBadgeStyle } from '../../lib/scoreScale';
import { cn } from '../../lib/utils';

export interface PodiumItem {
    id: string;
    name: string;
    placeId?: string;
    placeName?: string;
    placeCity?: string;
    photoUrl?: string;
    avgRating: number | null;
    reviewCount: number;
    reviewPhotoUrl?: string;
    placeMainImage?: string;
}

interface ListPodiumProps {
    items: PodiumItem[];
    groupingMode: 'dish' | 'place';
    listId?: string;
    /** Con el sitio como título y el plato debajo (como en el resto de la Lista). */
    placeFirst?: boolean;
}

const MEDALS = ['🥇', '🥈', '🥉'];

/**
 * El podio de una Lista: los tres primeros, grandes y con foto, para que se vea de un
 * vistazo que esto es un ranking. El orden del DOM es el del puesto (1, 2, 3).
 */
export const ListPodium: React.FC<ListPodiumProps> = ({ items, groupingMode, listId, placeFirst = false }) => {
    if (!items.length) return null;
    return (
        <ol aria-label="Podio" className={cn('mb-3 grid gap-2 sm:gap-3', items.length === 1 ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3')}>
            {items.map((item, idx) => {
                const rank = idx + 1;
                const swap = Boolean(placeFirst && groupingMode === 'dish' && item.placeName && item.placeName !== item.name);
                const title = swap ? (item.placeName as string) : item.name;
                const subtitle = groupingMode === 'dish'
                    ? (swap ? item.name : item.placeName)
                    : item.placeCity;
                const photo = item.reviewPhotoUrl || item.photoUrl || item.placeMainImage || null;
                const href = item.placeId
                    ? groupingMode === 'dish'
                        ? `/group/${item.placeId}/${encodeURIComponent(item.name)}${listId ? `?listId=${listId}` : ''}`
                        : `/place/${item.placeId}`
                    : null;
                const first = rank === 1;
                const body = (
                    <>
                        {photo ? (
                            <ProgressiveImage
                                src={photo}
                                alt={title}
                                containerClassName="absolute inset-0"
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                                fallback={<div className="flex h-full w-full items-center justify-center bg-[var(--lt-card-strong)]"><Store className="h-8 w-8 text-[var(--lt-text-muted)] opacity-50" /></div>}
                            />
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center bg-[var(--lt-card-strong)]" style={{ backgroundImage: 'radial-gradient(circle at 30% 20%, var(--lt-accent-soft), transparent 70%)' }}>
                                <Store className="h-8 w-8 text-[var(--lt-text-muted)] opacity-50" />
                            </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 pb-2.5 pt-10">
                            <h3 className={cn('font-display font-bold leading-tight text-white line-clamp-2', first ? 'text-lg sm:text-base' : 'text-sm')}>{title}</h3>
                            {subtitle && <p className="mt-0.5 truncate text-[11px] font-medium text-white/75">{subtitle}</p>}
                            {item.reviewCount > 0 && (
                                <p className="mt-0.5 text-[10px] font-semibold text-white/60">{item.reviewCount} {item.reviewCount === 1 ? 'reseña' : 'reseñas'}</p>
                            )}
                        </div>
                        <span className={cn(
                            'absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-black shadow-lg',
                            first ? 'bg-amber-300 text-amber-950' : rank === 2 ? 'bg-slate-200 text-slate-900' : 'bg-orange-300 text-orange-950',
                        )}>
                            <span aria-hidden>{MEDALS[idx]}</span>#{rank}
                        </span>
                        {typeof item.avgRating === 'number' && (
                            <span className={cn('absolute right-2 top-2 rounded-full px-2 py-0.5 font-bold tabular-nums shadow-lg', first ? 'text-sm' : 'text-xs')} style={scoreBadgeStyle(item.avgRating)}>
                                {item.avgRating.toFixed(1)}
                            </span>
                        )}
                    </>
                );
                const cardClass = cn(
                    'lt-media-card group relative isolate block overflow-hidden rounded-2xl border bg-[var(--lt-card-strong)] shadow-lg',
                    first
                        ? 'aspect-[16/10] border-amber-300/70 ring-1 ring-amber-300/40 sm:aspect-[4/5]'
                        : 'aspect-[4/5] border-[var(--lt-border)]',
                );
                return (
                    <li key={item.id} className={cn(first && items.length > 1 && 'col-span-2 sm:col-span-1')}>
                        {href ? (
                            <Link to={href} className={cardClass} data-element-key={item.id}>{body}</Link>
                        ) : (
                            <div className={cardClass} data-element-key={item.id}>{body}</div>
                        )}
                    </li>
                );
            })}
        </ol>
    );
};
