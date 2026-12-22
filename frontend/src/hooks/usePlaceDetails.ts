/* eslint-disable @typescript-eslint/no-explicit-any */
import { reviewScoreForList } from '../lib/scoring';
import { listRatesWholePlace } from '../lib/listNoun';
import type { AptFor } from '../lib/aptFor';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, collectionGroup, query, where, getDocs, doc, getDoc, getDocFromServer, limit, or, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { type ReviewEntity } from './useListDetails';
import { firstUsablePlaceImage } from '../utils/placeImages';
import { getCachedDocs } from '../lib/queryCache';
import { getBusinessPlanFromPlace } from '../utils/businessPlan';
import type { BusinessHoursInfo, BusinessWeeklyHours, ResolvedBusinessInfo } from '../types/businessInfo';
import { placeRating, type PlaceRating } from '../lib/placeRating';
import { isItemUnavailable } from '../lib/listElements';
import type { BusinessVisualStyle } from '../services/BusinessProService';

const VISUAL_STYLES: BusinessVisualStyle[] = ['editorial', 'clean', 'warm', 'night'];

export interface PlacePhoto {
    id: string;
    url: string;
    caption?: string;
    userId?: string;
    userName?: string;
    userPhoto?: string;
    createdAt?: unknown;
}

export interface PlaceBusinessOffer {
    id: string;
    title: string;
    description?: string;
    conditions?: string;
    ctaUrl?: string;
    startsAt?: string;
    endsAt?: string;
}

export interface PlaceOfficialItemData {
    price?: string;
    group?: string;
    discount?: string;
    description?: string;
    allergens?: string[];
    available?: boolean;
}

export interface PlaceOfficialMenuItem {
    id: string;
    name: string;
    group?: string;
    price?: string;
    discount?: string;
    description?: string;
    allergens: string[];
    available: boolean;
    /** Ingredientes tal y como los escribe el negocio (separados por comas). */
    ingredients?: string;
    /** Posición que eligió el negocio dentro de su sección (antes que la nota). */
    menuOrder?: number | null;
    rating: number | null;
    reviewCount: number;
    /** Nombres normalizados (canónico, aliases y variantes escritas) para emparejar fotos/reseñas. */
    keys: string[];
    /** Aspirante de concursos: { minilista: lista madre } (aunque nadie lo haya valorado). */
    contestLists?: Record<string, string>;
    /** Foto del aspirante (la que puso quien lo apuntó). */
    photoUrl?: string;
    /** El sitio ya no lo sirve (places.unavailableItems). */
    retired?: boolean;
    /** Dieta que declaró quien lo apuntó a un concurso (ids de «Apto para»). */
    diet?: string[];
}

export interface PlaceDetails {
    placeId: string;
    /** «Apto para»: recuento anónimo por elemento y del sitio (lib/aptFor). */
    aptFor?: AptFor;
    name: string;
    photoUrl?: string;
    address?: string;
    city?: string;
    avgScore: number;
    reviewCount: number;
    /** Nota de críticos verificados (aparte de la general); provisional con poca muestra. */
    criticRating: PlaceRating['critic'];
    /** Reseñas públicas también de bots: hay actividad aunque no haya nota pública. */
    visibleReviewCount: number;
    reviews: ReviewEntity[];
    relatedLists: { id: string; name: string; authorName?: string; parentListId?: string; photoUrl?: string; }[];
    coords?: { lat: number; lng: number };
    googleRating?: number;
    googleUserRatingCount?: number;
    website?: string;
    phone?: string;
    email?: string;
    instagram?: string;
    priceLevel?: number;
    googleMapsUri?: string;
    accessibility?: {
        wheelchairAccessibleEntrance?: boolean;
        wheelchairAccessibleRestroom?: boolean;
        wheelchairAccessibleSeating?: boolean;
        wheelchairAccessibleParking?: boolean;
        hearingLoop?: boolean;
    };
    petOptions?: {
        petFriendly?: boolean;
        allowsDogs?: boolean;
        allowsCats?: boolean;
        terraceOnly?: boolean;
        indoorAllowed?: boolean;
        assistanceDogsOnly?: boolean;
        waterBowls?: boolean;
        treatsAvailable?: boolean;
        petMenu?: boolean;
        sizeRestrictions?: boolean;
        requiresLeash?: boolean;
    };
    options?: {
        delivery?: boolean;
        takeout?: boolean;
        dineIn?: boolean;
        reservable?: boolean;
        servesBeer?: boolean;
        servesWine?: boolean;
        servesBreakfast?: boolean;
        servesLunch?: boolean;
        servesDinner?: boolean;
    };
    openingHours?: string[];
    businessOpenStatus?: {
        isOpen: boolean;
        label: string;
        detail?: string;
    };
    businessDescription?: string;
    resolvedBusinessInfo?: ResolvedBusinessInfo;
    category?: string;
    closedStatus?: string;
    googleBusinessStatus?: string;
    businessVerified?: boolean;
    businessClaimId?: string;
    businessOwnerUserId?: string;
    businessManagerIds?: string[];
    placePhotos?: PlacePhoto[];
    // Contenido Business Pro: solo se rellena si el plan está activo. Al
    // caducar/cancelar el plan, los datos siguen en Firestore pero dejan de
    // exponerse aquí (invariante de expiración de contenido Pro).
    hasBusinessPro?: boolean;
    businessProVisual?: {
        accentColor?: string;
        heroText?: string;
        heroImageUrl?: string;
        /** Estilo de portada (PlacePage aplica sus clases; 'editorial' = el de siempre). */
        visualStyle?: BusinessVisualStyle;
    };
    businessOffers?: PlaceBusinessOffer[];
    officialItemData?: Record<string, PlaceOfficialItemData>;
    menuSections?: string[];
    officialItems?: PlaceOfficialMenuItem[];
    /** Última actualización de la carta oficial por el negocio (ms). */
    menuUpdatedAtMs?: number | null;
}

const toMillis = (value: any): number => {
    if (!value) return 0;
    if (typeof value?.toMillis === 'function') return value.toMillis();
    if (typeof value?.seconds === 'number') return value.seconds * 1000;
    return 0;
};

const localized = (value: unknown): string | undefined => {
    if (typeof value === 'string') return value || undefined;
    if (value && typeof value === 'object') {
        const text = value as { es?: unknown; en?: unknown };
        return typeof text.es === 'string' && text.es ? text.es : typeof text.en === 'string' && text.en ? text.en : undefined;
    }
    return undefined;
};

const businessDayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

const parseBusinessDay = (value: unknown, fallbackIndex: number): number => {
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6) return value;
    if (typeof value === 'string') {
        const numeric = Number(value);
        if (Number.isInteger(numeric) && numeric >= 0 && numeric <= 6) return numeric;
        const normalized = value.toLowerCase();
        const namedIndex = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo'].indexOf(normalized);
        if (namedIndex >= 0) return namedIndex;
    }
    return fallbackIndex >= 0 && fallbackIndex <= 6 ? fallbackIndex : 0;
};

const normalizeBusinessWeeklyHours = (hours: BusinessHoursInfo | undefined): BusinessWeeklyHours[] => {
    if (!hours?.weeklySchedule?.length) return [];
    return hours.weeklySchedule
        .map((day, index) => ({
            ...day,
            day: parseBusinessDay(day.day, index),
            periods: day.periods || [],
        }))
        .filter((day) => day.closed === true || Boolean(day.periods?.length))
        .sort((a, b) => a.day - b.day);
};

const timeToMinutes = (value: string | undefined): number | null => {
    if (!value || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
};

const formatBusinessHours = (hours: BusinessHoursInfo | undefined): string[] | undefined => {
    const weeklySchedule = normalizeBusinessWeeklyHours(hours);
    if (!weeklySchedule.length) return undefined;
    const lines = weeklySchedule
        .map((day) => {
            if (day.closed) return `${businessDayNames[day.day] || 'Día'}: Cerrado`;
            const periods = (day.periods || []).map((period) => `${period.open} - ${period.close}`).join(', ');
            return periods ? `${businessDayNames[day.day] || 'Día'}: ${periods}` : '';
        })
        .filter(Boolean);
    return lines.length ? lines : undefined;
};

const getBusinessOpenStatus = (hours: BusinessHoursInfo | undefined) => {
    const weeklySchedule = normalizeBusinessWeeklyHours(hours);
    if (!weeklySchedule.length) return undefined;

    const now = new Date();
    const todayIndex = (now.getDay() + 6) % 7;
    const today = weeklySchedule.find((day) => day.day === todayIndex);
    if (!today) return undefined;
    if (today.closed) return { isOpen: false, label: 'Cerrado ahora', detail: 'Hoy cerrado' };
    if (!today.periods?.length) return undefined;

    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    for (const period of today.periods || []) {
        const open = timeToMinutes(period.open);
        const close = timeToMinutes(period.close);
        if (open === null || close === null) continue;
        const isOpen = close >= open
            ? nowMinutes >= open && nowMinutes < close
            : nowMinutes >= open || nowMinutes < close;
        if (isOpen) {
            return { isOpen: true, label: 'Abierto ahora', detail: `Hasta ${period.close}` };
        }
    }

    const nextPeriod = (today.periods || [])
        .map((period) => ({ period, open: timeToMinutes(period.open) }))
        .filter((item): item is { period: { open: string; close: string }; open: number } => item.open !== null && item.open > nowMinutes)
        .sort((a, b) => a.open - b.open)[0];

    return {
        isOpen: false,
        label: 'Cerrado ahora',
        detail: nextPeriod ? `Abre a las ${nextPeriod.period.open}` : undefined,
    };
};

async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
    const placeRef = doc(db, 'places', placeId);
    const placeDocSnap = await getDocFromServer(placeRef).catch(() => getDoc(placeRef));
    const placeData = placeDocSnap.exists() ? placeDocSnap.data() : null;
    const resolvedBusinessSnapPromise = getDoc(doc(db, 'places', placeId, 'resolvedPublic', 'business')).catch(e => {
        if (e?.code !== 'permission-denied') console.warn('Failed to fetch resolved business info', e);
        return null;
    });

    // Contenido Business Pro: solo se consulta si el plan está activo, para que
    // al caducar/cancelar deje de mostrarse sin borrar nada.
    const businessPlan = getBusinessPlanFromPlace(placeData);
    const businessProPromise = businessPlan.isPro
        ? Promise.all([
            getDoc(doc(db, 'places', placeId, 'businessPro', 'visual')).catch(() => null),
            getDocs(collection(db, 'places', placeId, 'offers')).catch(() => null),
            getDocs(collection(db, 'places', placeId, 'items')).catch(() => null),
            getDoc(doc(db, 'places', placeId, 'businessPro', 'menu')).catch(() => null),
        ])
        : null;
    // Sin Pro, la carta sale de las reseñas; los aspirantes de concursos (sin reseñas aún) se piden aparte.
    const contestItemsPromise = businessPlan.isPro
        ? null
        : getDocs(query(collection(db, 'places', placeId, 'items'), or(where('source', '==', 'contest'), where('inContest', '==', true)), limit(100)))
            .catch(() => null);
    const placePhotosSnapPromise = getDocs(
        query(collection(db, 'places', placeId, 'photos'), orderBy('createdAt', 'desc'), limit(40))
    ).catch(e => {
        console.warn('Failed to fetch place photos', e);
        return { docs: [] };
    });

    // Una sola query de collection group cubre lists/{listId}/reviews y la
    // colección raíz legacy reviews/. Solo se pide contenido público para que
    // la ficha funcione igual con y sin sesión y nunca mezcle reseñas privadas.
    const reviewsSnap = await getDocs(
        query(
            collectionGroup(db, 'reviews'),
            where('placeId', '==', placeId),
            where('visibility', '==', 'public'),
            limit(100),
        )
    ).catch((e: any) => {
        if (e?.code !== 'permission-denied') console.warn('Failed to fetch reviews for place', e);
        return null;
    });

    const placePhotosSnap = await placePhotosSnapPromise;
    const resolvedBusinessSnap = await resolvedBusinessSnapPromise;
    const resolvedBusiness = resolvedBusinessSnap?.exists() ? resolvedBusinessSnap.data() as ResolvedBusinessInfo : undefined;
    const hiddenFields = resolvedBusiness?.hiddenFields || {};

    const [visualSnap, offersSnap, itemsSnap, menuSnap] = businessProPromise ? await businessProPromise : [null, null, null, null];

    const menuData = menuSnap?.exists() ? menuSnap.data() as { sections?: Array<{ name?: unknown; order?: unknown }> } : null;
    const menuSections = (Array.isArray(menuData?.sections) ? menuData!.sections : [])
        .map((section, index) => ({
            name: typeof section.name === 'string' ? section.name : '',
            order: typeof section.order === 'number' ? section.order : index,
        }))
        .filter((section) => section.name)
        .sort((a, b) => a.order - b.order)
        .map((section) => section.name);

    const visualData = visualSnap?.exists() ? visualSnap.data() as Record<string, unknown> : null;
    const businessProVisual = visualData ? {
        accentColor: typeof visualData.accentColor === 'string' ? visualData.accentColor : undefined,
        heroText: typeof visualData.heroText === 'string' ? visualData.heroText : undefined,
        heroImageUrl: typeof visualData.heroImageUrl === 'string' ? visualData.heroImageUrl : undefined,
        visualStyle: VISUAL_STYLES.includes(visualData.visualStyle as BusinessVisualStyle) ? visualData.visualStyle as BusinessVisualStyle : undefined,
    } : undefined;

    const today = new Date().toISOString().slice(0, 10);
    const businessOffers: PlaceBusinessOffer[] = (offersSnap?.docs || [])
        .map((offerDoc): PlaceBusinessOffer | null => {
            const data = offerDoc.data() as Record<string, unknown>;
            if (data.status !== 'active') return null;
            const startsAt = typeof data.startsAt === 'string' ? data.startsAt : '';
            const endsAt = typeof data.endsAt === 'string' ? data.endsAt : '';
            if (startsAt && startsAt > today) return null;
            if (endsAt && endsAt < today) return null;
            const title = typeof data.title === 'string' ? data.title : '';
            if (!title) return null;
            return {
                id: offerDoc.id,
                title,
                description: typeof data.description === 'string' ? data.description : undefined,
                conditions: typeof data.conditions === 'string' ? data.conditions : undefined,
                ctaUrl: typeof data.ctaUrl === 'string' ? data.ctaUrl : undefined,
                startsAt: startsAt || undefined,
                endsAt: endsAt || undefined,
            };
        })
        .filter((offer): offer is PlaceBusinessOffer => offer !== null);

    // Índice de fichas oficiales de items por nombre normalizado (nombre
    // canónico, aliases y nombres de origen) para enriquecer "La Carta", y
    // listado de items oficiales para la carta por secciones.
    const officialItemData: Record<string, PlaceOfficialItemData> = {};
    const officialItems: PlaceOfficialMenuItem[] = [];
    const contestItemsSnap = contestItemsPromise ? await contestItemsPromise : null;
    (itemsSnap?.docs || contestItemsSnap?.docs || []).forEach(itemDoc => {
        const data = itemDoc.data() as Record<string, unknown>;
        if (data.status === 'inactive') return;
        const businessData = (data.businessData || {}) as Record<string, unknown>;
        const stats = (data.stats || {}) as Record<string, unknown>;

        const keys = new Set<string>();
        if (typeof data.canonicalName === 'string') keys.add(data.canonicalName.trim().toLowerCase());
        (Array.isArray(data.aliasesNormalized) ? data.aliasesNormalized : []).forEach((alias) => {
            if (typeof alias === 'string') keys.add(alias.trim().toLowerCase());
        });
        (Array.isArray(data.sourceNames) ? data.sourceNames : []).forEach((source: unknown) => {
            const name = (source as { name?: unknown })?.name;
            if (typeof name === 'string') keys.add(name.trim().toLowerCase());
        });

        officialItems.push({
            id: itemDoc.id,
            name: typeof data.canonicalName === 'string' ? data.canonicalName : itemDoc.id,
            group: typeof businessData.group === 'string' && businessData.group ? businessData.group : undefined,
            price: typeof businessData.price === 'string' && businessData.price ? businessData.price : undefined,
            discount: typeof businessData.discount === 'string' && businessData.discount ? businessData.discount : undefined,
            description: typeof businessData.description === 'string' && businessData.description
                ? businessData.description
                : typeof data.contestDescription === 'string' && data.contestDescription ? data.contestDescription : undefined,
            allergens: Array.isArray(businessData.allergens)
                ? businessData.allergens.filter((entry): entry is string => typeof entry === 'string')
                : [],
            available: businessData.available !== false,
            ingredients: typeof businessData.ingredients === 'string' && businessData.ingredients.trim() ? businessData.ingredients.trim() : undefined,
            menuOrder: typeof businessData.menuOrder === 'number' && Number.isFinite(businessData.menuOrder) ? businessData.menuOrder : null,
            rating: typeof stats.averageRating === 'number' ? stats.averageRating : null,
            reviewCount: typeof stats.reviewCount === 'number' ? stats.reviewCount : 0,
            keys: Array.from(keys).filter(Boolean),
            ...(data.contestLists && typeof data.contestLists === 'object' && Object.keys(data.contestLists).length > 0
                ? { contestLists: data.contestLists as Record<string, string> }
                : {}),
            ...(typeof data.photoUrl === 'string' && data.photoUrl ? { photoUrl: data.photoUrl } : {}),
            ...(isItemUnavailable(placeData, data.canonicalName) ? { retired: true } : {}),
            ...(Array.isArray(data.contestDiet) && data.contestDiet.length > 0 ? { diet: data.contestDiet.filter((d: unknown): d is string => typeof d === 'string') } : {}),
        });

        const entry: PlaceOfficialItemData = {
            price: typeof businessData.price === 'string' && businessData.price ? businessData.price : undefined,
            group: typeof businessData.group === 'string' && businessData.group ? businessData.group : undefined,
            discount: typeof businessData.discount === 'string' && businessData.discount ? businessData.discount : undefined,
            description: typeof businessData.description === 'string' && businessData.description ? businessData.description : undefined,
            allergens: Array.isArray(businessData.allergens)
                ? businessData.allergens.filter((allergen): allergen is string => typeof allergen === 'string')
                : undefined,
            available: businessData.available !== false,
        };
        if (!entry.price && !entry.group && !entry.discount && !entry.description && !entry.allergens?.length) return;
        keys.forEach((key) => {
            if (key) officialItemData[key] = entry;
        });
    });

    // Mientras convivan copia root y anidada de una misma reseña comparten id;
    // preferimos la anidada (canónica).
    const reviewMap = new Map<string, ReviewEntity>();
    (reviewsSnap?.docs || []).forEach(d => {
        const data = d.data() as Record<string, unknown>;
        const pathParts = d.ref.path.split('/');
        const isNested = pathParts[0] === 'lists';
        if (!isNested && reviewMap.has(d.id)) return;
        const listId = isNested ? pathParts[1] : (typeof data.listId === 'string' ? data.listId : undefined);
        reviewMap.set(d.id, { id: d.id, ...data, listId } as ReviewEntity);
    });

    const canViewReview = (review: ReviewEntity) => {
        const r = review as ReviewEntity & { visibility?: string };
        return r.visibility !== 'private';
    };

    const reviews = Array.from(reviewMap.values())
        .filter(canViewReview)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
    const placePhotos = placePhotosSnap.docs
        .map((photoDoc): PlacePhoto | null => {
            const data = photoDoc.data() as Record<string, unknown>;
            const url = firstUsablePlaceImage(data.url);
            if (!url) return null;
            return {
                id: photoDoc.id,
                url,
                caption: typeof data.caption === 'string' ? data.caption : undefined,
                userId: typeof data.userId === 'string' ? data.userId : undefined,
                userName: typeof data.userName === 'string' ? data.userName : undefined,
                userPhoto: typeof data.userPhoto === 'string' ? data.userPhoto : undefined,
                createdAt: data.createdAt,
            };
        })
        .filter((photo): photo is PlacePhoto => photo !== null);

    if (reviews.length === 0 && !placeData) {
        throw new Error('No se encontraron datos para este lugar.');
    }

    const userIds = [...new Set(reviews.map(r => r.userId || r.authorId).filter(Boolean))] as string[];
    const usersMap = await getCachedDocs('publicProfiles', userIds.slice(0, 20), {
        warnLabel: 'usePlaceDetails: failed loading user profiles batch',
    }) as Record<string, any>;

    const listIds = [...new Set(reviews.map(r => r.listId).filter(Boolean))] as string[];
    const listsMap = await getCachedDocs('lists', listIds.slice(0, 20), {
        warnLabel: 'usePlaceDetails: failed loading lists batch',
    }) as Record<string, any>;
    const relatedLists: PlaceDetails['relatedLists'] = [];
    for (const lid of listIds.slice(0, 20)) {
        const d = listsMap[lid];
        if (d && relatedLists.length < 10) {
            relatedLists.push({
                id: lid,
                name: d.name,
                authorName: d.authorName,
                parentListId: d.parentListId,
                photoUrl: d.photoUrl || d.mainImageUrl || d.thumbnailUrl || d.coverUrl || d.imageUrl || undefined,
            });
        }
    }

    const enrichedReviews = reviews.map(r => {
        const uid = r.userId || r.authorId;
        const user = uid ? usersMap[uid] : null;
        const listData = r.listId ? listsMap[r.listId] : undefined;
        return {
            ...r,
            authorName: user?.username || user?.displayName || user?.name || r.authorName || 'Anónimo',
            authorPhoto: user?.photoUrl || user?.photoURL || r.authorPhoto,
            listName: listData?.name || r.listName,
            categoryId: r.categoryId || listData?.categoryId,
            criteriaDefinition: listData?.criteriaDefinition || r.criteriaDefinition,
            placeMainImage: firstUsablePlaceImage(placeData?.userPhotoUrl, placePhotos[0]?.url, placeData?.mainImageUrl, placeData?.photos),
            placeName: placeData?.name || r.placeName,
            placeCity: placeData?.city || r.placeCity,
            placeClosedStatus: placeData?.closedStatus || null,
            itemUnavailable: isItemUnavailable(placeData, r.itemName),
            ratesWholePlace: listData ? listRatesWholePlace(listData) : false,
            // Misma nota que en su ranking (criterios y pesos de la lista madre).
            listScore: listData && listRatesWholePlace(listData) ? reviewScoreForList(r, listData).score : undefined,
        };
    });

    // Nota Listopic del sitio: la del servidor (lib/placeRating), igual que en
    // tarjetas, Home y Buscar: solo reseñas públicas, sin bots, y la de
    // críticos aparte. Nunca la nota de Google.
    const rating = placeRating(placeData);

    let coords: PlaceDetails['coords'];
    if (placeData?.location) {
        coords = { lat: placeData.location.latitude, lng: placeData.location.longitude };
    } else {
        const rWithCoords = reviews.find(r => r.lat && r.lng);
        if (rWithCoords) coords = { lat: rWithCoords.lat!, lng: rWithCoords.lng! };
    }

    const optsSrc = placeData?.serviceOptions || placeData;

    const businessName = localized(resolvedBusiness?.identity?.displayName);
    const businessDescription = localized(resolvedBusiness?.identity?.description);
    const businessHours = formatBusinessHours(resolvedBusiness?.hours);
    const hidesContact = (field: string) => Array.isArray(hiddenFields.contact) && hiddenFields.contact.includes(field);
    const businessAccessibility = resolvedBusiness?.accessibility;
    const hasBusinessAccessibility = Boolean(businessAccessibility && Object.keys(businessAccessibility).length > 0);
    const businessPets = resolvedBusiness?.pets;
    const hasBusinessPets = Boolean(businessPets && Object.keys(businessPets).length > 0);
    const googlePetOptions = placeData?.businessPetOptions || placeData?.petOptions || placeData?.pets;

    return {
        placeId,
        name: businessName || placeData?.name || reviews[0]?.itemName || 'Lugar',
        photoUrl: firstUsablePlaceImage(
            placeData?.userPhotoUrl,
            placePhotos[0]?.url,
            reviews.find(r => r.photoUrl)?.photoUrl,
            placeData?.mainImageUrl,
            placeData?.photos
        ),
        address: placeData?.formattedAddress || placeData?.address,
        city: placeData?.city || reviews.find(r => r.placeCity)?.placeCity,
        avgScore: rating.average ?? 0,
        reviewCount: rating.count,
        criticRating: rating.critic,
        visibleReviewCount: rating.visibleCount,
        reviews: enrichedReviews,
        relatedLists,
        coords,
        website: resolvedBusiness?.contact?.website || (hidesContact('website') ? undefined : placeData?.websiteUri || placeData?.website),
        phone: resolvedBusiness?.contact?.phone || (hidesContact('phone') ? undefined : placeData?.formattedPhoneNumber || placeData?.internationalPhoneNumber),
        email: resolvedBusiness?.contact?.email,
        instagram: resolvedBusiness?.contact?.instagram,
        priceLevel: placeData?.priceLevel,
        googleMapsUri: placeData?.googleMapsUrl || placeData?.googleMapsUri,
        accessibility: hasBusinessAccessibility ? {
            wheelchairAccessibleEntrance: businessAccessibility?.stepFreeEntrance,
            wheelchairAccessibleRestroom: businessAccessibility?.accessibleBathroom,
            wheelchairAccessibleSeating: businessAccessibility?.wheelchairFriendlyTables,
            wheelchairAccessibleParking: businessAccessibility?.accessibleParking,
            hearingLoop: businessAccessibility?.hearingLoop,
        } : placeData?.accessibilityOptions ? {
            wheelchairAccessibleEntrance: placeData.accessibilityOptions.wheelchairAccessibleEntrance,
            wheelchairAccessibleRestroom: placeData.accessibilityOptions.wheelchairAccessibleRestroom,
            wheelchairAccessibleSeating: placeData.accessibilityOptions.wheelchairAccessibleSeating,
            wheelchairAccessibleParking: placeData.accessibilityOptions.wheelchairAccessibleParking,
            hearingLoop: placeData.accessibilityOptions.hearingLoop,
        } : placeData?.accessibility,
        // «Apto para»: recuento anónimo (functions/modules/apt-for.js).
        aptFor: placeData?.aptFor,
        petOptions: hasBusinessPets ? {
            petFriendly: businessPets?.petFriendly || businessPets?.allowsDogs || businessPets?.allowsCats,
            allowsDogs: businessPets?.allowsDogs,
            allowsCats: businessPets?.allowsCats,
            terraceOnly: businessPets?.terraceOnly,
            indoorAllowed: businessPets?.indoorAllowed,
            assistanceDogsOnly: businessPets?.assistanceDogsOnly,
            waterBowls: businessPets?.waterBowls,
            treatsAvailable: businessPets?.treatsAvailable,
            petMenu: businessPets?.petMenu,
            sizeRestrictions: businessPets?.sizeRestrictions,
            requiresLeash: businessPets?.requiresLeash,
        } : googlePetOptions,
        options: {
            delivery: optsSrc?.delivery,
            takeout: optsSrc?.takeout,
            dineIn: optsSrc?.dineIn || optsSrc?.dine_in,
            reservable: optsSrc?.reservable,
            servesBeer: optsSrc?.servesBeer || optsSrc?.serves_beer,
            servesWine: optsSrc?.servesWine || optsSrc?.serves_wine,
            servesBreakfast: optsSrc?.servesBreakfast || optsSrc?.serves_breakfast,
            servesLunch: optsSrc?.servesLunch || optsSrc?.serves_lunch,
            servesDinner: optsSrc?.servesDinner || optsSrc?.serves_dinner,
        },
        openingHours: businessHours || placeData?.currentOpeningHours?.weekdayDescriptions || placeData?.openingHours,
        businessOpenStatus: getBusinessOpenStatus(resolvedBusiness?.hours),
        businessDescription,
        resolvedBusinessInfo: resolvedBusiness,
        googleRating: placeData?.googleRating || placeData?.rating,
        googleUserRatingCount: placeData?.userRatingCount || placeData?.user_ratings_total,
        category: placeData?.category || placeData?.types?.[0],
        closedStatus: placeData?.closedStatus || undefined,
        googleBusinessStatus: placeData?.googleBusinessStatus || undefined,
        businessVerified: placeData?.businessVerified === true,
        businessClaimId: typeof placeData?.businessClaimId === 'string' ? placeData.businessClaimId : undefined,
        businessOwnerUserId: typeof placeData?.businessOwnerUserId === 'string' ? placeData.businessOwnerUserId : undefined,
        businessManagerIds: Array.isArray(placeData?.businessManagerIds) ? placeData.businessManagerIds.filter((id: unknown) => typeof id === 'string') : undefined,
        placePhotos,
        hasBusinessPro: businessPlan.isPro,
        businessProVisual,
        businessOffers,
        officialItemData,
        menuSections,
        officialItems,
        menuUpdatedAtMs: toMillis(placeData?.businessMenuUpdatedAt) || null,
    };
}

export const usePlaceDetails = (placeId: string | undefined) => {
    const qc = useQueryClient();
    const q = useQuery({
        queryKey: ['placeDetails', placeId],
        enabled: !!placeId,
        queryFn: () => fetchPlaceDetails(placeId!),
        staleTime: 0,
        refetchOnMount: 'always',
    });

    return {
        place: q.data ?? null,
        loading: q.isLoading,
        error: q.error ? (q.error as Error).message : null,
        refresh: async () => {
            await qc.invalidateQueries({ queryKey: ['placeDetails', placeId] });
            return q.refetch();
        },
    };
};
