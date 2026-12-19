// Las tres cosas de Listopic, siempre con el mismo emoji, color y nombre para que
// se distingan de un vistazo en toda la app:
//  - Lista: el ranking de un plato («Las mejores bravas»).
//  - Sitio: un bar o restaurante.
//  - Plato: lo que se valora, en un sitio y dentro de una lista.
// Colores fijos (no dependen del tema): fondo sólido con texto oscuro, se leen en claro y en oscuro.

export type EntityKind = 'list' | 'place' | 'dish' | 'review' | 'search';

export interface EntityKindMeta {
    emoji: string;
    label: string;
    /** Plural para cabeceras de sección. */
    plural: string;
    /** Qué es, en una frase corta para recién llegados. */
    hint: string;
    color: string;
}

export const ENTITY_KINDS: Record<EntityKind, EntityKindMeta> = {
    list: { emoji: '🏆', label: 'Lista', plural: 'Listas', hint: 'El ranking de un plato, de mejor a peor', color: '#c4b5fd' },
    place: { emoji: '📍', label: 'Sitio', plural: 'Sitios', hint: 'Un bar o restaurante y sus platos con nota', color: '#7dd3fc' },
    dish: { emoji: '🍽️', label: 'Plato', plural: 'Platos', hint: 'Un plato de un sitio y lo que opina la gente', color: '#fcd34d' },
    review: { emoji: '⭐', label: 'Reseña', plural: 'Reseñas', hint: 'La nota de alguien a un plato', color: '#f9a8d4' },
    search: { emoji: '🔎', label: 'Buscar', plural: 'Buscar', hint: 'Encuentra listas, sitios y platos', color: '#86efac' },
};

/** Texto oscuro sobre el color del tipo. */
export const KIND_INK = '#1c1917';
