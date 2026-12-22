/** Categoría de comida («Hmm...»): sus elementos son platos. */
export const FOOD_CATEGORY_ID = 'comida_hmm';

/**
 * Qué se valora en una Lista: el sitio entero (una playa, un mirador) o algo
 * del sitio (un plato). Lo decide la lista (`ratedSubject`); si no lo dice, la
 * categoría: Hmm... (y las antiguas sin categoría) → algo del sitio; el resto → el sitio.
 */
export type RatedSubject = 'place' | 'item';

export function defaultRatedSubject(categoryId: string | null | undefined): RatedSubject {
    return categoryId && categoryId !== FOOD_CATEGORY_ID ? 'place' : 'item';
}

export function listRatedSubject(list: { ratedSubject?: unknown; categoryId?: unknown } | null | undefined): RatedSubject {
    if (list?.ratedSubject === 'place' || list?.ratedSubject === 'item') return list.ratedSubject;
    return defaultRatedSubject(typeof list?.categoryId === 'string' ? list.categoryId : null);
}

/** En estas listas el sitio es el elemento: una sola página, la del sitio. */
export function listRatesWholePlace(list: { ratedSubject?: unknown; categoryId?: unknown } | null | undefined): boolean {
    return listRatedSubject(list) === 'place';
}

/**
 * Cómo se llama lo que hay en una Lista: platos en las que valoran algo del
 * sitio y sitios en las que valoran el sitio entero (Playas…) o cuando se
 * agrupa por sitio.
 */
export function listItemNoun(subject: RatedSubject, count: number, grouping: 'dish' | 'place' = 'dish'): string {
    const isPlace = grouping === 'place' || subject === 'place';
    if (isPlace) return count === 1 ? 'sitio' : 'sitios';
    return count === 1 ? 'plato' : 'platos';
}
