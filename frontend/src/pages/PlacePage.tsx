import React, { useState, useMemo, useEffect } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import {
    MapPin, MessageSquare, List as ListIcon, Share2,
    Bookmark, Heart, Smartphone, Globe, Accessibility, Utensils, ShoppingBag, Bike, Clock, Coffee, Wine, Moon, Star, Plus, AlertTriangle, Image as ImageIcon, ZoomIn, LayoutGrid, Rows3, ChevronUp, ChevronDown, BriefcaseBusiness, Check, Mail, Instagram, CreditCard, CalendarCheck, ExternalLink, X, PawPrint, MoreHorizontal, Baby, Megaphone, BarChart3, ShieldCheck, Info, Maximize2
} from 'lucide-react';
import { LazyShareModal as ShareModal, LazyMapView as MapView, LazyAddReviewForm as AddReviewForm } from '../components/lazy';
import { FullMapModal } from '../components/map/FullMapModal';
import { ProgressiveImage } from '../components/ProgressiveImage';
import { FeaturedQuote } from '../components/FeaturedQuote';
import { SaveToArchiveModal } from '../components/SaveToArchiveModal';
import { usePlaceDetails } from '../hooks/usePlaceDetails';
import { useBackToClose } from '../hooks/useSheetDismiss';
import { PlaceService } from '../services/PlaceService';
import { ReviewCard } from '../components/ReviewCard';
import { ReviewCardList } from '../components/ReviewCardList';
import { useAuth } from '../context/AuthContext';
import { useAuthPrompt } from '../context/AuthPromptContext';
import { collection, doc, getDoc, getDocs, query, setDoc, deleteDoc, serverTimestamp, where } from 'firebase/firestore';
import { db } from '../firebase';
import { ReportModal } from '../components/ReportModal';
import { Lightbox } from '../components/Lightbox';
import { PlacePhotoUploadModal } from '../components/PlacePhotoUploadModal';
import type { ReviewEntity } from '../hooks/useListDetails';
import { EntityHero } from '../components/EntityHero';
import { BusinessClaimModal } from '../components/BusinessClaimModal';
import type { BusinessClaim } from '../services/BusinessClaimService';
import {
    ACCESSIBILITY_GROUPS,
    ALLERGEN_INFO_OPTIONS,
    ALLERGEN_OPTIONS,
    CROSS_CONTAMINATION_OPTIONS,
    CUISINE_OPTIONS,
    DELIVERY_PROVIDER_OPTIONS,
    DIET_OPTIONS,
    FAMILY_OPTIONS,
    GLUTEN_OPTIONS,
    PAYMENT_OPTIONS,
    PET_AMENITY_OPTIONS,
    PET_CONDITION_OPTIONS,
    PET_POLICY_FLAGS,
    PET_POLICY_OPTIONS,
    PRICE_RANGE_OPTIONS,
    RESERVATION_PROVIDER_OPTIONS,
    SERVICE_OPTIONS,
    findLanguageOption,
    findOptionByText,
    findOptionByValue,
} from '../constants/businessInfoOptions';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { allergenLabel, itemDocIdFromName } from '../services/BusinessProService';
import { reviewItemId } from '../lib/placeItems';
import { dietBadges } from '../lib/contest';
import { compareByRank } from '../lib/scoring';
import { PlaceStatsPanel } from '../components/place/PlaceStatsPanel';
import { PlaceSectionHeader } from '../components/place/PlaceSectionHeader';
import { DishRateButton } from '../components/place/DishRateButton';
import { DishQuickSheet, type DishQuickSheetDish } from '../components/place/DishQuickSheet';
import { MarqueeText } from '../components/ui/MarqueeText';
import { KindTag, PageKind } from '../components/ui/KindTag';
import { DishArtTile } from '../components/home/DishArt';
import { PlaceOfferCard } from '../components/business/sponsored/PlaceOfferCard';
import { heroStyleOf } from '../components/business/visual/heroStyles';
import { cn } from '../lib/utils';
import { scoreBadgeStyle, scoreTextColor } from '../lib/scoreScale';
import { todayHours } from '../lib/openingHours';
import { NO_PUBLIC_RATING_LABEL } from '../lib/placeRating';
import { closedStatusKind } from '../utils/placeStatus';
import { usePreferences } from '../context/PreferencesContext';
import { matchingAllergens, userAllergens } from '../lib/allergens';
import { APT_PLACE_KEYS, aptSummary } from '../lib/aptFor';
import { AllergenGuideModal } from '../components/place/AllergenGuideModal';
import { summarizePlaceDishes } from '../lib/chatExtras';
import { haptic } from '../utils/haptics';

type PlaceReview = ReviewEntity & {
    placeMainImage?: string;
};

const instagramHref = (value: string) => (
    value.startsWith('http://') || value.startsWith('https://')
        ? value
        : `https://instagram.com/${value.replace(/^@/, '')}`
);

const splitHoursLine = (line: string) => {
    const separator = line.indexOf(':');
    if (separator < 0) return { day: '', hours: line };
    return {
        day: line.slice(0, separator).trim(),
        hours: line.slice(separator + 1).trim(),
    };
};

// Etiquetas y emoji de la Ficha del negocio: catálogo único en constants/businessInfoOptions.
const providerLabel = (provider?: string) => (
    provider && provider !== 'custom'
        ? findOptionByValue(RESERVATION_PROVIDER_OPTIONS, provider)?.label || 'Reservas'
        : 'Reservas'
);

const deliveryProviderLabel = (provider?: string) => (
    findOptionByValue(DELIVERY_PROVIDER_OPTIONS, provider)?.label || 'Delivery'
);

/** Emoji y etiqueta del catálogo para un texto guardado; si no está, el texto tal cual. */
const storedTextChip = (option: { emoji: string; label: string } | undefined, stored: string, fallbackEmoji?: string) => ({
    emoji: option?.emoji || fallbackEmoji,
    label: option?.label || stored,
});

const languageChip = (language: string) => storedTextChip(findLanguageOption(language), language);

const DIETARY_PUBLIC_FLAGS = [...GLUTEN_OPTIONS, ...DIET_OPTIONS, ...ALLERGEN_INFO_OPTIONS];
const PET_PUBLIC_FLAGS = [...PET_POLICY_FLAGS, ...PET_AMENITY_OPTIONS];

/** Emoji (decorativo) junto a la etiqueta de un chip de la Ficha. */
const EmojiLabel: React.FC<{ emoji?: string; label: string }> = ({ emoji, label }) => (
    <>
        {emoji && <span aria-hidden="true">{emoji} </span>}
        {label}
    </>
);

const nonCommercialServiceLabels = new Set([
    'Opciones vegetarianas',
    'Opciones veganas',
    'Sin gluten',
    'Sin lactosa',
    'Pet friendly',
    'Entrega a domicilio',
    'Recogida en local',
    'Pedidos online',
    'Pago en mesa',
    'Acceso sin escalón',
    'Acceso sin escalÃ³n',
    'Bano adaptado',
    'Baño adaptado',
    'BaÃ±o adaptado',
    'Cambiador para bebés',
    'Cambiador para bebÃ©s',
]);

type RelatedList = {
    id: string;
    name: string;
    description?: string;
    parentListId?: string;
    photoUrl?: string;
    itemCount?: number;
};

type PlaceWithPhotos = {
    photos?: string[];
};

type GalleryPhotoItem = {
    url: string;
    caption?: string;
    source: 'place' | 'review' | 'legacy';
};

const getErrorMessage = (error: unknown, fallback: string): string => {
    if (error && typeof error === 'object') {
        const maybeError = error as { message?: unknown };
        if (typeof maybeError.message === 'string') return maybeError.message;
    }
    return fallback;
};

export const PlacePage: React.FC = () => {
    const { placeId } = useParams<{ placeId: string }>();
    const { place, loading, error, refresh } = usePlaceDetails(placeId);
    const { user } = useAuth();
    const { openAuthPrompt } = useAuthPrompt();

    // OG meta tags for social sharing
    useEffect(() => {
        if (!place) return;
        const title = `${place.name} — Listopic`;
        document.title = title;
        const setMeta = (prop: string, content: string) => {
            let el = document.querySelector(`meta[property="${prop}"]`);
            if (!el) { el = document.createElement('meta'); el.setAttribute('property', prop); document.head.appendChild(el); }
            el.setAttribute('content', content);
        };
        setMeta('og:title', title);
        setMeta('og:description', `${place.reviewCount} reseñas · ${place.address || place.name}`);
        setMeta('og:url', window.location.href);
        setMeta('og:type', 'website');
        if (place.photoUrl) setMeta('og:image', place.photoUrl);
        return () => { document.title = 'Listopic'; };
    }, [place]);
    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const fromListId = searchParams.get('listId');
    const focusedReviewId = searchParams.get('reviewId');

    const [heroReady, setHeroReady] = useState(false);
    // Portada Business Pro que no cargó: se usa la foto del local en su lugar.
    const [failedProHero, setFailedProHero] = useState<string | null>(null);
    const [syncing, setSyncing] = useState(false);
    const [syncError, setSyncError] = useState<string | null>(null);

    const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
    const [isMapFull, setIsMapFull] = useState(false);
    const [quickDish, setQuickDish] = useState<DishQuickSheetDish | null>(null);
    // «Mis preferencias»: alérgenos que pliegan La Carta (se puede quitar un momento).
    const { prefs } = usePreferences();
    const [ignoreMyAllergens, setIgnoreMyAllergens] = useState(false);
    const [allergenGuideOpen, setAllergenGuideOpen] = useState(false);
    const [activeTab, setActiveTab] = useState<'reviews' | 'lists' | 'dishes' | 'photos' | 'stats'>('dishes');
    const [reviewViewMode, setReviewViewMode] = useState<'list' | 'full' | 'gallery'>('list');
    const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);
    const [isLightboxOpen, setIsLightboxOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(0);
    const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
    const [isFollowed, setIsFollowed] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [followLoading, setFollowLoading] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [isPlacePhotoUploadOpen, setIsPlacePhotoUploadOpen] = useState(false);
    const [isBusinessClaimOpen, setIsBusinessClaimOpen] = useState(false);
    const [isReservationOpen, setIsReservationOpen] = useState(false);
    useBackToClose(isReservationOpen, () => setIsReservationOpen(false));
    const [isBusinessDetailsExpanded, setIsBusinessDetailsExpanded] = useState(false);
    const [isAccessibilityExpanded, setIsAccessibilityExpanded] = useState(false);
    const [isFamilyExpanded, setIsFamilyExpanded] = useState(false);
    const [isPetsExpanded, setIsPetsExpanded] = useState(false);
    const [isDietaryExpanded, setIsDietaryExpanded] = useState(false);
    const [isDeliveryExpanded, setIsDeliveryExpanded] = useState(false);
    const [businessClaims, setBusinessClaims] = useState<BusinessClaim[]>([]);
    const [loadingBusinessClaims, setLoadingBusinessClaims] = useState(false);

    // Review Creation State
    const [isFlowOpen, setIsFlowOpen] = useState(false);
    const [selectedListId, setSelectedListId] = useState<string | null>(null);
    const [selectedDishName, setSelectedDishName] = useState<string | null>(null);
    const [editingReviewId, setEditingReviewId] = useState<string | null>(null);

    // Infinite Scroll State
    const [visibleCount, setVisibleCount] = useState(4);
    const loadMoreRef = React.useRef<HTMLDivElement>(null);
    useBodyScrollLock(isReservationOpen);

    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting) {
                setVisibleCount(prev => prev + 5);
            }
        }, { threshold: 0.1 });

        if (loadMoreRef.current) observer.observe(loadMoreRef.current);
        return () => observer.disconnect();
    }, [activeTab, visibleCount]);

    useEffect(() => {
        if (!expandedReviewId) return;
        requestAnimationFrame(() => {
            document
                .getElementById(`expanded-review-${expandedReviewId}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }, [expandedReviewId]);

    useEffect(() => {
        if (!focusedReviewId) return;
        setActiveTab('reviews');
        setReviewViewMode('gallery');
        setExpandedReviewId(focusedReviewId);
    }, [focusedReviewId]);

    useEffect(() => {
        if (!focusedReviewId || !place?.reviews?.length) return;
        const reviewIndex = place.reviews.findIndex((review) => review.id === focusedReviewId);
        if (reviewIndex >= 0) {
            setVisibleCount(prev => Math.max(prev, reviewIndex + 1));
        }
    }, [focusedReviewId, place?.reviews]);

    useEffect(() => {
        if (!user || !placeId) {
            setBusinessClaims([]);
            return;
        }

        let cancelled = false;
        const loadClaims = async () => {
            setLoadingBusinessClaims(true);
            try {
                const snap = await getDocs(query(
                    collection(db, 'businessClaims'),
                    where('userId', '==', user.uid),
                    where('placeId', '==', placeId),
                ));
                if (cancelled) return;
                const claims = snap.docs
                    .map((claimDoc) => ({ id: claimDoc.id, ...(claimDoc.data() as Omit<BusinessClaim, 'id'>) }))
                    .sort((a, b) => {
                        const aSeconds = typeof (a.createdAt as { seconds?: unknown })?.seconds === 'number'
                            ? (a.createdAt as { seconds: number }).seconds
                            : 0;
                        const bSeconds = typeof (b.createdAt as { seconds?: unknown })?.seconds === 'number'
                            ? (b.createdAt as { seconds: number }).seconds
                            : 0;
                        return bSeconds - aSeconds;
                    });
                setBusinessClaims(claims);
            } catch (error) {
                console.warn('Failed to load business claims for place', error);
                if (!cancelled) setBusinessClaims([]);
            } finally {
                if (!cancelled) setLoadingBusinessClaims(false);
            }
        };

        void loadClaims();
        return () => {
            cancelled = true;
        };
    }, [placeId, user]);

    // Compute suggested list IDs where this place is already present
    const suggestedListIds = useMemo(() => {
        if (!place?.relatedLists) return [];
        return place.relatedLists.map(l => l.id);
    }, [place?.relatedLists]);

    const handleEditReview = (review: ReviewEntity) => {
        setEditingReviewId(review.id);
        setIsFlowOpen(true);
    };

    const handleOpenReviewFlow = () => {
        if (!user) {
            openAuthPrompt('añadir una reseña');
            return;
        }
        setSelectedListId(fromListId || null);
        setIsFlowOpen(true);
    };

    const handleOpenPhotoUpload = () => {
        if (!user) {
            openAuthPrompt('añadir fotos');
            return;
        }
        setIsPlacePhotoUploadOpen(true);
    };

    const handleOpenSave = () => {
        if (!user) {
            openAuthPrompt('guardar este sitio');
            return;
        }
        setIsSaveModalOpen(true);
    };

    const handleOpenReport = () => {
        if (!user) {
            openAuthPrompt('reportar este sitio');
            return;
        }
        setShowReportModal(true);
    };

    const handleOpenBusinessClaim = () => {
        if (!user) {
            openAuthPrompt('reclamar este negocio');
            return;
        }
        setIsBusinessClaimOpen(true);
    };

    const [reactionConfig, setReactionConfig] = useState<{ like?: string; dislike?: string } | null>(null);

    // Fetch Category Configuration for Reactions
    useEffect(() => {
        if (!place?.category) return;
        import('../services/CategoryService').then(({ CategoryService }) => {
            CategoryService.getCategory(place.category!).then(cat => {
                setReactionConfig(CategoryService.getReactionConfig(cat));
            });
        });
    }, [place?.category]);

    // ... (rest of the file remains similar until render)


    // Check if place is followed
    useEffect(() => {
        if (!user || !placeId) return;
        const checkFollow = async () => {
            try {
                const docRef = doc(db, 'users', user.uid, 'followingPlaces', placeId);
                const snap = await getDoc(docRef);
                setIsFollowed(snap.exists());
            } catch (e) {
                console.warn("Check follow error", e);
            }
        };
        checkFollow();
    }, [user, placeId]);

    const handleFollowToggle = async () => {
        if (!user) {
            openAuthPrompt('seguir este sitio');
            return;
        }
        if (!placeId) return;
        haptic('medium');

        // Optimistic UI
        const prevState = isFollowed;
        setIsFollowed(!prevState);
        setFollowLoading(true);

        try {
            const followingPlaceRef = doc(db, 'users', user.uid, 'followingPlaces', placeId);

            // Backend Trigger 'onPlaceFollowingWrite' in 'social.js' handles:
            // 1. Updating user.followingPlacesCount
            // 2. Updating place.followersCount (and ensuring place doc exists)

            if (prevState) {
                // Unfollow (Trigger delete)
                await deleteDoc(followingPlaceRef);
            } else {
                // Follow (Trigger create)
                await setDoc(followingPlaceRef, {
                    placeId,
                    followedAt: serverTimestamp(),
                    placeName: place?.name || '',
                    placeAddress: place?.address || '',
                    placePhoto: place?.photoUrl || ''
                });
            }
        } catch (error) {
            console.error("Follow place error:", error);
            setIsFollowed(prevState); // Revert
        } finally {
            setFollowLoading(false);
        }
    };

    // Elementos oficiales de la carta por id (solo con Business Pro activo).
    const officialItemsById = useMemo(
        () => new Map((place?.officialItems || []).map((item) => [item.id, item] as const)),
        [place?.officialItems],
    );

    // --- Dishes Aggregation (Menu Mode: Platos) ---
    const dishes = useMemo(() => {
        if (!place?.reviews) return [];

        // Agrupado por elemento canónico (canonicalItemId o slug del nombre),
        // igual que el backend: así las fusiones y correcciones aprobadas
        // ("reggina rosa" → "regina rossa") se reflejan SIEMPRE, con o sin plan
        // Pro activo — las correcciones son datos comunitarios permanentes.
        // El nombre sale del elemento oficial con ese id si está cargado; si no,
        // del nombre más escrito (el servidor lo reescribe al canónico al curar).
        const dishMap: Record<string, {
            total: number; count: number; photos: string[]; listId?: string;
            nameCounts: Record<string, number>; unavailable: boolean;
        }> = {};

        place.reviews.forEach(r => {
            // Una playa no es un plato: las listas que valoran el sitio entero van aparte.
            if (!r.itemName || r.ratesWholePlace) return;
            const name = r.itemName.trim();
            const key = reviewItemId(r);

            if (!dishMap[key]) {
                dishMap[key] = { total: 0, count: 0, photos: [], listId: r.listId, nameCounts: {}, unavailable: false };
            }
            const dish = dishMap[key];
            if (r.itemUnavailable) dish.unavailable = true;
            dish.total += r.overallRating;
            dish.count += 1;
            dish.nameCounts[name] = (dish.nameCounts[name] || 0) + 1;
            if (r.photoUrl) dish.photos.push(r.photoUrl);
            if (!dish.listId && r.listId) dish.listId = r.listId;
        });

        const rated = Object.entries(dishMap).map(([itemId, d]) => {
            const mostFrequentName = Object.entries(d.nameCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
            return {
                itemId,
                name: officialItemsById.get(itemId)?.name || mostFrequentName,
                avg: d.total / d.count,
                count: d.count,
                photo: d.photos[0],
                listId: d.listId,
                // Ya no lo sirven: atenuado y al final, sin puesto.
                unavailable: d.unavailable,
                contestListId: undefined as string | undefined,
            };
        }).sort((a, b) => Number(a.unavailable) - Number(b.unavailable)
            || compareByRank({ average: a.avg, count: a.count }, { average: b.avg, count: b.count }));
        // Aspirantes de un concurso que nadie ha valorado: también están en la carta, al final.
        const ratedIds = new Set(rated.map((d) => d.itemId));
        const pending = (place?.officialItems || [])
            .filter((item) => item.contestLists && item.reviewCount === 0 && !ratedIds.has(item.id))
            .map((item) => ({
                itemId: item.id,
                name: item.name,
                avg: 0,
                count: 0,
                photo: item.photoUrl,
                listId: undefined as string | undefined,
                unavailable: item.retired === true,
                contestListId: Object.keys(item.contestLists || {})[0],
            }));
        return [...rated, ...pending];
    }, [place, officialItemsById]);

    // Listas que valoran el sitio entero (Playas…): su nota, sin mezclarla con platos.
    const wholePlaceVerdicts = useMemo(() => {
        const byList = new Map<string, { listId: string; listName: string; total: number; count: number }>();
        (place?.reviews || []).forEach((r) => {
            const score = typeof r.listScore === 'number' ? r.listScore : r.overallRating;
            if (!r.ratesWholePlace || !r.listId || typeof score !== 'number' || !Number.isFinite(score)) return;
            const entry = byList.get(r.listId) ?? { listId: r.listId, listName: r.listName || 'Lista', total: 0, count: 0 };
            entry.total += score;
            entry.count += 1;
            byList.set(r.listId, entry);
        });
        return Array.from(byList.values())
            .map((v) => ({ ...v, avg: v.total / v.count }))
            .sort((a, b) => b.count - a.count);
    }, [place?.reviews]);

    // Lista de cada plato (por id canónico y por nombre) para fijarla al valorar desde la carta.
    const dishListIdByKey = useMemo(() => {
        const map = new Map<string, string>();
        dishes.forEach((dish) => {
            if (!dish.listId) return;
            map.set(dish.itemId, dish.listId);
            map.set(dish.name.trim().toLowerCase(), dish.listId);
        });
        return map;
    }, [dishes]);


    // Carta por secciones (Business Pro): items oficiales agrupados por las
    // secciones definidas por el negocio, con foto y nota de la comunidad.
    const sectionedMenu = useMemo(() => {
        if (!place?.hasBusinessPro) return null;
        const officialItems = place.officialItems || [];
        const sections = place.menuSections || [];
        if (officialItems.length === 0) return null;

        // Foto por id del elemento; por nombre solo para datos sin enlazar.
        const photoByItemId = new Map<string, string>();
        const photoByKey = new Map<string, string>();
        dishes.forEach((dish) => {
            if (!dish.photo) return;
            photoByItemId.set(dish.itemId, dish.photo);
            photoByKey.set(dish.name.trim().toLowerCase(), dish.photo);
        });
        const goneIds = new Set(dishes.filter((dish) => dish.unavailable).flatMap((dish) => [dish.itemId, dish.name.trim().toLowerCase()]));
        const withPhoto = officialItems.map((item) => ({
            ...item,
            photo: photoByItemId.get(item.id) || item.keys.map((key) => photoByKey.get(key)).find(Boolean),
            available: item.available !== false && !goneIds.has(item.id) && !item.keys.some((key) => goneIds.has(key)),
        }));

        // Primero el orden que eligió el negocio (menuOrder); el resto, por nota y nombre.
        type MenuRow = { rating: number | null; name: string; menuOrder?: number | null };
        const byName = (a: MenuRow, b: MenuRow) => {
            const aOrdered = typeof a.menuOrder === 'number';
            const bOrdered = typeof b.menuOrder === 'number';
            if (aOrdered !== bOrdered) return aOrdered ? -1 : 1;
            if (aOrdered && bOrdered && a.menuOrder !== b.menuOrder) return (a.menuOrder as number) - (b.menuOrder as number);
            return (b.rating ?? -1) - (a.rating ?? -1) || a.name.localeCompare(b.name, 'es');
        };

        const groups = sections.map((sectionName) => ({
            name: sectionName,
            items: withPhoto.filter((item) => item.group === sectionName).sort(byName),
        })).filter((group) => group.items.length > 0);

        const others = withPhoto.filter((item) => !item.group || !sections.includes(item.group)).sort(byName);

        // Platos valorados por la comunidad que aún no tienen documento de item
        // (reseñas antiguas sin reconstruir): también se muestran en la carta.
        const knownKeys = new Set(withPhoto.flatMap((item) => [...item.keys, item.id]));
        dishes.forEach((dish) => {
            const dishKey = dish.name.trim().toLowerCase();
            if (knownKeys.has(dish.itemId) || knownKeys.has(dishKey) || knownKeys.has(itemDocIdFromName(dish.name))) return;
            others.push({
                id: `dish-${dishKey}`,
                name: dish.name,
                allergens: [],
                available: !dish.unavailable,
                rating: dish.avg,
                reviewCount: dish.count,
                keys: [dishKey],
                photo: dish.photo,
            });
        });
        others.sort(byName);
        if (others.length > 0) groups.push({ name: groups.length > 0 ? 'Otros' : '', items: others });

        return groups.length > 0 ? groups : null;
    }, [place?.hasBusinessPro, place?.officialItems, place?.menuSections, dishes]);

    // Aggregate Photos for Gallery
    const galleryItems = useMemo<GalleryPhotoItem[]>(() => {
        if (!place) return [];
        const items = new Map<string, GalleryPhotoItem>();
        const addPhoto = (url: unknown, item: Omit<GalleryPhotoItem, 'url'>) => {
            if (typeof url !== 'string' || !url.trim()) return;
            const cleanUrl = url.trim();
            if (!items.has(cleanUrl)) items.set(cleanUrl, { url: cleanUrl, ...item });
        };

        place.placePhotos?.forEach(photo => {
            addPhoto(photo.url, {
                caption: photo.caption || (photo.userName ? `Foto de ${photo.userName}` : undefined),
                source: 'place',
            });
        });

        const placeWithPhotos = place as typeof place & PlaceWithPhotos;
        if (placeWithPhotos.photos && Array.isArray(placeWithPhotos.photos)) {
            placeWithPhotos.photos.forEach((p) => addPhoto(p, { source: 'legacy' }));
        } else if (place.photoUrl) {
            addPhoto(place.photoUrl, { source: 'legacy' });
        }

        if (place.reviews) {
            place.reviews.forEach(r => {
                const reviewPhotos = Array.isArray(r.photoUrls) && r.photoUrls.length > 0
                    ? r.photoUrls
                    : [r.photoUrl];
                reviewPhotos.forEach(photoUrl => {
                    addPhoto(photoUrl, {
                        caption: r.itemName || r.authorName || 'Foto de reseña',
                        source: 'review',
                    });
                });
            });
        }

        return Array.from(items.values());
    }, [place]);
    const galleryPhotos = useMemo(() => galleryItems.map(item => item.url), [galleryItems]);
    const latestBusinessClaim = businessClaims[0] || null;
    const isBusinessClaimed = Boolean(place?.businessVerified || place?.businessClaimId);
    const businessClaimStatusLabel: Record<BusinessClaim['status'], string> = {
        pending: 'Pendiente',
        approved: 'Aprobada',
        rejected: 'Rechazada',
    };



    // Helper for Price Level
    const renderPriceLevel = (level?: number) => {
        if (!level && level !== 0) return null;
        // Map 0-4 to € symbols. If string e.g 'PRICE_LEVEL_EXPENSIVE', logic needed. 
        // Assuming number 0-4 or similar.
        const count = typeof level === 'number' ? level : 2;
        return (
            <div className="flex text-emerald-400 font-bold" title="Nivel de precio">
                {[...Array(5)].map((_, i) => (
                    <span key={i} className={i < count ? 'opacity-100' : 'opacity-30 text-gray-500'}>€</span>
                ))}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[var(--lt-bg)] animate-pulse">
                {/* Hero skeleton */}
                <div className="h-[40vh] min-h-[300px] bg-white/5" />
                <div className="max-w-7xl mx-auto px-4 sm:px-8 -mt-16 relative z-10">
                    {/* Title & address */}
                    <div className="h-10 bg-white/10 rounded w-2/3 mb-3" />
                    <div className="h-5 bg-white/5 rounded w-1/3 mb-8" />
                    {/* Stats row */}
                    <div className="flex gap-4 mb-8">
                        <div className="h-16 w-24 bg-white/10 rounded-xl" />
                        <div className="h-16 w-24 bg-white/10 rounded-xl" />
                        <div className="h-16 w-24 bg-white/10 rounded-xl" />
                    </div>
                    {/* Review cards */}
                    <div className="space-y-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-40 bg-white/5 rounded-2xl" />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    const handleSyncFromGoogle = async () => {
        if (!placeId || !user) return;
        setSyncing(true);
        setSyncError(null);
        try {
            const idToken = await user.getIdToken();
            await PlaceService.ensurePlaceSyncedWithBackend(placeId, idToken);
            await refresh();
        } catch (err: unknown) {
            setSyncError(getErrorMessage(err, 'Error al sincronizar con Google'));
        } finally {
            setSyncing(false);
        }
    };

    if (error || !place) {
        return (
            <div className="min-h-screen pt-safe-32 px-4 text-center bg-[var(--lt-bg)]">
                <MapPin className="w-16 h-16 text-white/20 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-white mb-2">Sitio no encontrado</h2>
                <p className="text-gray-400 mb-6 max-w-sm mx-auto text-sm">
                    Este sitio aún no está en Listopic.
                    {user ? ' Puedes sincronizarlo desde Google Maps.' : ' Inicia sesión para añadirlo.'}
                </p>
                {syncError && <p className="text-red-400 text-sm mb-4">{syncError}</p>}
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    {user && (
                        <button
                            onClick={handleSyncFromGoogle}
                            disabled={syncing}
                            className="px-5 py-2 rounded-lg bg-[var(--lt-accent)] hover:bg-[var(--lt-accent)] disabled:opacity-50 text-white font-bold transition-colors flex items-center gap-2 mx-auto"
                        >
                            {syncing ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <MapPin className="w-4 h-4" />}
                            {syncing ? 'Sincronizando...' : 'Sincronizar desde Google'}
                        </button>
                    )}
                    <Link to="/search" className="px-5 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-[var(--lt-accent)] font-bold transition-colors flex items-center gap-2 justify-center">
                        Volver a buscar
                    </Link>
                </div>
            </div>
        );
    }


    // Dynamic Color for Score

    const handleShareClick = () => {
        setIsShareModalOpen(true);
    };

    const reservations = place.resolvedBusinessInfo?.reservations;
    const reservationEnabled = reservations?.enabled === true && Boolean(reservations.embedUrl || reservations.externalUrl);
    const reservationEmbedUrl = reservations?.embedUrl;
    const reservationFallbackUrl = reservations?.externalUrl || place.website || reservations?.embedUrl;
    const reservationButtonText = reservations?.buttonText || 'Reservar mesa';
    const openReservationFallback = () => {
        if (!reservationFallbackUrl) return;
        window.open(reservationFallbackUrl, '_blank', 'noopener,noreferrer');
    };
    const handleReservationClick = () => {
        if (reservationEmbedUrl) {
            setIsReservationOpen(true);
            return;
        }
        openReservationFallback();
    };
    const deliveries = place.resolvedBusinessInfo?.deliveries;
    const deliveryLinks = deliveries?.enabled === true ? (deliveries.links || []).filter((link) => Boolean(link.url)) : [];
    const hasDeliveryInfo = deliveryLinks.length > 0 || Boolean(deliveries?.notes);
    const commercialInfo = place.resolvedBusinessInfo?.commercial;
    const visibleCommercialServices = (commercialInfo?.services || []).filter((service) => !nonCommercialServiceLabels.has(service));
    const hasServiceInfo = Boolean(
        commercialInfo?.priceRange ||
        commercialInfo?.cuisineTypes?.length ||
        visibleCommercialServices.length ||
        place.options?.delivery ||
        place.options?.takeout ||
        place.options?.dineIn ||
        place.options?.reservable ||
        place.options?.servesBreakfast ||
        place.options?.servesLunch ||
        place.options?.servesDinner ||
        place.options?.servesBeer ||
        place.options?.servesWine
    );
    const hasContactInfo = Boolean(place.phone || place.email || place.instagram);
    const todaysHours = todayHours(place.openingHours);
    const dietary = place.resolvedBusinessInfo?.dietary;
    const myAllergens = ignoreMyAllergens ? [] : userAllergens(prefs);
    const officialMenuItems = sectionedMenu ? sectionedMenu.flatMap((section) => section.items) : [];
    const hiddenByAllergens = officialMenuItems.filter((item) => matchingAllergens(item, myAllergens).length > 0);
    const menuHasAllergenData = officialMenuItems.some((item) => item.allergens.length > 0);
    // Solo para quien tiene «Sin gluten»: lo que el local dice del gluten, en una línea.
    const glutenNote = prefs.glutenFree && dietary ? [
        dietary.glutenFreeMenu ? '🌾 Carta sin gluten' : dietary.glutenFreeOptions ? '🌾 Opciones sin gluten' : '',
        dietary.crossContaminationRisk && dietary.crossContaminationRisk !== 'unknown'
            ? (() => {
                const option = findOptionByValue(CROSS_CONTAMINATION_OPTIONS, dietary.crossContaminationRisk);
                return option ? `${option.emoji} ${option.short || option.label}` : '';
            })()
            : '',
    ].filter(Boolean).join(' · ') : '';
    const pets = place.resolvedBusinessInfo?.pets;
    const petOptions = place.petOptions;
    const accessibilityInfo = place.resolvedBusinessInfo?.accessibility;
    const familyInfo = place.resolvedBusinessInfo?.family;
    const languages = place.resolvedBusinessInfo?.identity?.languages?.filter(Boolean) || [];
    const hasPetInfo = Boolean(
        pets?.petFriendly ||
        pets?.allowsDogs ||
        pets?.allowsCats ||
        pets?.terraceOnly ||
        pets?.indoorAllowed ||
        pets?.assistanceDogsOnly ||
        pets?.waterBowls ||
        pets?.treatsAvailable ||
        pets?.petMenu ||
        pets?.sizeRestrictions ||
        pets?.requiresLeash ||
        (pets?.petPolicy && pets.petPolicy !== 'unknown') ||
        pets?.restrictions?.length ||
        pets?.notes ||
        petOptions?.petFriendly ||
        petOptions?.allowsDogs ||
        petOptions?.allowsCats ||
        petOptions?.terraceOnly ||
        petOptions?.indoorAllowed ||
        petOptions?.assistanceDogsOnly ||
        petOptions?.waterBowls ||
        petOptions?.requiresLeash
    );
    const hasDietaryInfo = Boolean(dietary && (
        dietary.glutenFreeOptions ||
        dietary.manyGlutenFreeOptions ||
        dietary.glutenFreeMenu ||
        (dietary.crossContaminationRisk && dietary.crossContaminationRisk !== 'unknown') ||
        dietary.crossContaminationNotes ||
        dietary.vegetarianOptions ||
        dietary.veganOptions ||
        dietary.dairyFreeOptions ||
        dietary.nutFreeOptions ||
        dietary.eggFreeOptions ||
        dietary.allergenMenuAvailable ||
        dietary.staffCanAdviseAllergens ||
        dietary.allergens?.length ||
        dietary.notes
    ));

    const hasOwnAccessibility = Boolean(
        accessibilityInfo && (
            Object.entries(accessibilityInfo).some(([key, value]) => key !== 'notes' && value === true) ||
            (accessibilityInfo.notes && accessibilityInfo.notes.trim().length > 0)
        )
    );
    const googleA11yEquivalents: Partial<Record<keyof NonNullable<typeof accessibilityInfo>, boolean | undefined>> = {
        stepFreeEntrance: place.accessibility?.wheelchairAccessibleEntrance === true,
        accessibleBathroom: place.accessibility?.wheelchairAccessibleRestroom === true,
        wheelchairFriendlyTables: place.accessibility?.wheelchairAccessibleSeating === true,
        accessibleParking: place.accessibility?.wheelchairAccessibleParking === true,
        hearingLoop: place.accessibility?.hearingLoop === true,
    };
    const accessibilityBlocks = ACCESSIBILITY_GROUPS.map((group) => ({
        id: group.id,
        emoji: group.emoji,
        title: group.title,
        active: group.options.filter((flag) => {
            if (hasOwnAccessibility) return Boolean(accessibilityInfo?.[flag.key]);
            return Boolean(googleA11yEquivalents[flag.key]);
        }),
    }));
    const hasAccessibilityRichInfo = accessibilityBlocks.some((block) => block.active.length > 0) || Boolean(accessibilityInfo?.notes);
    const accessibilityFromGoogleOnly = !hasOwnAccessibility && hasAccessibilityRichInfo;

    const activeFamilyEntries = familyInfo
        ? FAMILY_OPTIONS.filter((flag) => Boolean(familyInfo[flag.key]))
        : [];
    const hasFamilyInfo = activeFamilyEntries.length > 0 || Boolean(familyInfo?.notes);

    // Contenido Business Pro (usePlaceDetails ya lo capa por plan activo).
    const proVisual = place.hasBusinessPro ? place.businessProVisual : undefined;
    const proHeroImageUrl = proVisual?.heroImageUrl && proVisual.heroImageUrl !== failedProHero ? proVisual.heroImageUrl : undefined;
    const heroImageUrl = proHeroImageUrl || place.photoUrl;
    // Estilo de portada elegido en 🎨 Imagen ('editorial' = el de siempre).
    const heroStyle = heroStyleOf(proVisual?.visualStyle);
    const activeOffers = place.hasBusinessPro ? (place.businessOffers || []) : [];
    const proAccent = proVisual?.accentColor && /^#[0-9a-fA-F]{6}$/.test(proVisual.accentColor)
        ? proVisual.accentColor
        : undefined;

    const placeMapItems = place?.coords ? [{
        id: place.placeId,
        placeId: place.placeId,
        name: place.name,
        lat: place.coords.lat,
        lng: place.coords.lng,
        photoUrl: place.photoUrl,
        rating: place.avgScore,
        reviewsCount: place.reviewCount,
    }] : [];

    const placeTabClass = (active: boolean) => cn(
        'px-3.5 py-2 text-sm font-bold rounded-full flex items-center gap-1.5 transition-all whitespace-nowrap border [&>svg]:w-4 [&>svg]:h-4',
        active
            ? 'lt-on-accent border-transparent'
            : 'bg-[var(--lt-card)] border-[var(--lt-border)] text-[var(--lt-text-muted)] hover:text-[var(--lt-text)] hover:border-[var(--lt-border-strong)]',
    );
    const activeTabStyle: React.CSSProperties = { backgroundImage: 'var(--lt-accent-grad)', boxShadow: '0 4px 14px 0 var(--lt-accent-shadow)' };
    // Ficha de un plato de la carta oficial (con ingredientes y alérgenos): La Carta y «Sus platos».
    type MenuItem = NonNullable<typeof sectionedMenu>[number]['items'][number];
    const openMenuItemSheet = (item: MenuItem, itemListId: string | undefined) => {
        setQuickDish({
            name: item.name,
            itemIds: [item.id, ...item.keys],
            photo: item.photo,
            rating: item.rating,
            reviewCount: item.reviewCount,
            price: item.price,
            description: item.description,
            ingredients: item.ingredients,
            discount: item.discount,
            available: item.available,
            listId: itemListId,
            allergens: item.allergens.length > 0 ? item.allergens.map((allergen) => (
                <span key={allergen} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-gray-300" title={allergenLabel(allergen)}>
                    <EmojiLabel {...storedTextChip(findOptionByValue(ALLERGEN_OPTIONS, allergen), allergenLabel(allergen))} />
                </span>
            )) : undefined,
        });
    };
    // «Sus platos»: los valorados, con foto, nada más entrar. Abren la misma ficha que La Carta.
    const dishStrip = dishes.filter((dish) => dish.count > 0 && !dish.unavailable).slice(0, 12);
    const openDishSheet = (dish: (typeof dishes)[number]) => {
        // Si está en la carta oficial, la misma ficha que La Carta (no se pierden ingredientes ni alérgenos).
        const menuItem = sectionedMenu?.flatMap((section) => section.items).find((item) => item.id === dish.itemId || item.keys.includes(dish.itemId));
        if (menuItem) {
            openMenuItemSheet(menuItem, dish.listId ?? dishListIdByKey.get(menuItem.id));
            return;
        }
        const official = place.hasBusinessPro
            ? (officialItemsById.get(dish.itemId) ?? place.officialItemData?.[dish.name.trim().toLowerCase()])
            : undefined;
        const contestItem = officialItemsById.get(dish.itemId);
        setQuickDish({
            name: dish.name,
            itemIds: [dish.itemId],
            photo: dish.photo,
            rating: dish.avg,
            reviewCount: dish.count,
            price: official?.price,
            description: official?.description ?? contestItem?.description,
            group: official?.group,
            discount: official?.discount,
            available: dish.unavailable ? false : official?.available,
            listId: dish.listId,
        });
    };

    return (
        <div className="min-h-screen bg-[var(--lt-bg)] pb-24 md:pb-20">
            {/* Hero */}
            <EntityHero
                kind="place"
                imageUrl={heroImageUrl}
                alt={place.name}
                ready={heroReady}
                onImageLoad={() => setHeroReady(true)}
                onImageError={proHeroImageUrl ? () => setFailedProHero(proHeroImageUrl) : undefined}
                className={heroStyle.hero || undefined}
                imageClassName={heroStyle.image || undefined}
            >

                        {/* Title & Info */}
                        <div className="lt-entity-hero-title flex-1">
                            <PageKind kind="place" hint={wholePlaceVerdicts.length > 0 && dishStrip.length === 0 ? 'Aquí se valora el sitio entero: su nota, fotos y reseñas' : 'Un bar o restaurante: aquí ves sus platos con nota'} />
                            <h1 className={cn('text-3xl sm:text-4xl md:text-6xl font-display font-bold text-[var(--lt-hero-title)] mb-2 leading-tight line-clamp-2', heroStyle.title)}>
                                {place.name}
                            </h1>
                            {closedStatusKind(place.closedStatus) && (
                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-bold mb-2 border ${closedStatusKind(place.closedStatus) === 'permanent'
                                        ? 'bg-red-500/20 border-red-500/40 text-red-300'
                                        : 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                                    }`}>
                                    <AlertTriangle className="w-4 h-4" />
                                    {closedStatusKind(place.closedStatus) === 'permanent' ? 'Cerrado permanentemente' : 'Cerrado temporalmente'}
                                </div>
                            )}
                            {place.address && (
                                <p className="text-[var(--lt-hero-text)] flex items-center gap-2 text-sm sm:text-lg max-w-2xl font-light line-clamp-1">
                                    <MapPin className="w-4 h-4 text-[var(--lt-accent)] shrink-0" />
                                    {place.address}
                                </p>
                            )}
                            {proVisual?.heroText && (
                                <p
                                    className={cn('mt-3 max-w-2xl border-l-2 pl-3 text-sm italic leading-relaxed text-gray-100 sm:text-base line-clamp-2', heroStyle.phrase)}
                                    style={{ borderColor: proAccent || 'var(--lt-accent)' }}
                                >
                                    {proVisual.heroText}
                                </p>
                            )}
                        </div>

                        {/* Notas y acción principal: la general con «Valorar» en una fila; la de críticos, aparte debajo */}
                        <div className="flex flex-col items-stretch gap-2 md:items-end">
                            <div className="flex items-center gap-2">
                                {/* Nota Listopic global (provisional) + nº de reseñas */}
                                {place.reviewCount > 0 ? (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab('stats')}
                                        title="Nota Listopic: media de las reseñas públicas (sin bots) en todas sus Listas. Toca para ver el detalle por Lista."
                                        className="flex min-w-0 items-center gap-2 pl-1 pr-3 py-1 rounded-full text-sm font-bold border border-[var(--lt-border-strong)] bg-[var(--lt-glass)] backdrop-blur-md text-[var(--lt-text)]"
                                    >
                                        <span className="inline-flex shrink-0 items-center gap-1 px-2 py-0.5 rounded-full" style={scoreBadgeStyle(place.avgScore)}>
                                            <Star className="w-3.5 h-3.5 fill-current" aria-hidden />
                                            {place.avgScore.toFixed(1)}
                                        </span>
                                        <span className="truncate text-xs font-semibold text-[var(--lt-text-muted)]">
                                            {place.reviewCount} {place.reviewCount === 1 ? 'reseña' : 'reseñas'}
                                        </span>
                                    </button>
                                ) : (
                                    <span
                                        className="px-3 py-1 rounded-full text-xs font-semibold border border-[var(--lt-border-strong)] text-[var(--lt-text-muted)]"
                                        title={place.visibleReviewCount > 0 ? 'Solo tiene reseñas de bots: la nota pública es la de personas.' : undefined}
                                    >
                                        {place.visibleReviewCount > 0 ? NO_PUBLIC_RATING_LABEL : 'Sin reseñas'}
                                    </span>
                                )}
                                <button
                                    onClick={handleOpenReviewFlow}
                                    className="ml-auto shrink-0 px-4 py-2 lt-on-accent text-sm font-bold rounded-xl flex items-center gap-2 hover:scale-105 hover:opacity-95 transition-all md:ml-2"
                                    style={{ backgroundImage: 'var(--lt-accent-grad)', boxShadow: '0 4px 14px 0 var(--lt-accent-shadow)' }}
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Valorar</span>
                                </button>
                            </div>
                            {/* Nota de críticos verificados: aparte, nunca mezclada con la general */}
                            {place.criticRating && (
                                <span
                                    className="flex w-fit items-center gap-2 pl-1 pr-3 py-1 rounded-full text-sm font-bold border border-[var(--lt-border-strong)] bg-[var(--lt-glass)] backdrop-blur-md text-[var(--lt-text)]"
                                    title={place.criticRating.provisional
                                        ? `Provisional: solo ${place.criticRating.count} ${place.criticRating.count === 1 ? 'crítico ha valorado' : 'críticos han valorado'} este sitio.`
                                        : 'Media de los críticos verificados.'}
                                >
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full" style={scoreBadgeStyle(place.criticRating.average)}>
                                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden />
                                        {place.criticRating.average.toFixed(1)}
                                    </span>
                                    <span className="text-xs font-semibold text-[var(--lt-text-muted)]">
                                        {place.criticRating.count} {place.criticRating.count === 1 ? 'crítico' : 'críticos'}{place.criticRating.provisional ? ' · provisional' : ''}
                                    </span>
                                </span>
                            )}
                        </div>
            </EntityHero>

            {/* Main Content: Flex Col on Mobile (Order control), Grid on Desktop */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 relative -mt-8 sm:-mt-12 z-20 flex flex-col lg:grid lg:grid-cols-12 gap-8">

                {/* Playas, miradores…: aquí se valora el sitio entero. Su nota va primero y aparte de los platos. */}
                {wholePlaceVerdicts.length > 0 && (
                    <section aria-label="Su nota" className="order-first min-w-0 lg:col-span-12">
                        <div className="mb-2">
                            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--lt-text)]">
                                <KindTag kind="place" size="md" label="Su nota" />
                            </h2>
                            <p className="mt-0.5 text-xs font-medium text-[var(--lt-text-muted)]">Aquí se valora el sitio entero, no un plato.</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {wholePlaceVerdicts.map((v) => (
                                <Link
                                    key={v.listId}
                                    to={`/list/${v.listId}`}
                                    className="lt-press flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-card-strong)] py-2 pl-2 pr-4 shadow-lg"
                                >
                                    <span className="min-w-[3rem] rounded-xl px-2 py-1.5 text-center font-display text-xl font-bold tabular-nums" style={scoreBadgeStyle(v.avg)}>
                                        {v.avg.toFixed(1)}
                                    </span>
                                    <span className="min-w-0">
                                        <span className="block truncate text-sm font-bold text-[var(--lt-text)]">🏆 {v.listName}</span>
                                        <span className="block text-[11px] font-medium text-[var(--lt-text-muted)]">{v.count} {v.count === 1 ? 'reseña' : 'reseñas'} · Ver el ranking</span>
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}

                {/* Sus platos: lo primero, con foto, para entender de un vistazo qué se come aquí. */}
                {dishStrip.length > 0 && (
                    <section aria-label="Sus platos" className="order-first min-w-0 lg:col-span-12">
                        <div className="mb-2 flex items-end justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[var(--lt-text)]">
                                    <KindTag kind="dish" size="md" label={dishStrip.length === 1 ? 'Su plato' : 'Sus platos'} />
                                    <span className="text-sm font-semibold text-[var(--lt-text-muted)]">{dishStrip.length}</span>
                                </h2>
                                <p className="mt-0.5 text-xs font-medium text-[var(--lt-text-muted)]">Toca uno para ver su nota, fotos y reseñas.</p>
                            </div>
                        </div>
                        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 hide-scrollbar sm:mx-0 sm:px-0">
                            {dishStrip.map((dish) => (
                                <button
                                    key={dish.itemId}
                                    type="button"
                                    onClick={() => openDishSheet(dish)}
                                    className="group w-36 shrink-0 snap-start overflow-hidden rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-card-strong)] text-left shadow-lg transition-transform active:scale-[0.98]"
                                >
                                    <span className="relative block aspect-square overflow-hidden bg-[var(--lt-card)]">
                                        {dish.photo ? (
                                            <ProgressiveImage src={dish.photo} alt="" containerClassName="h-full w-full" className="h-full w-full object-cover" fallback={<DishArtTile names={[dish.name]} />} />
                                        ) : (
                                            <DishArtTile names={[dish.name]} />
                                        )}
                                        <span className="absolute bottom-1.5 right-1.5 min-w-[2.4rem] rounded-full px-2 py-0.5 text-center font-display text-sm font-bold tabular-nums shadow" style={scoreBadgeStyle(dish.avg)}>
                                            {dish.avg.toFixed(1)}
                                        </span>
                                    </span>
                                    <span className="block p-2.5">
                                        <span className="line-clamp-2 text-sm font-bold leading-tight text-[var(--lt-text)]">{dish.name}</span>
                                        <span className="mt-0.5 block text-[11px] font-medium text-[var(--lt-text-muted)]">{dish.count} {dish.count === 1 ? 'reseña' : 'reseñas'}</span>
                                    </span>
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* Sidebar (Right on Desktop, Top on Mobile) */}
                {/* Order-1 on Mobile -> Renders FIRST. lg:order-last -> Renders RIGHT. */}
                <div className="order-1 lg:col-span-4 lg:order-last flex flex-col gap-4 sm:gap-6">

                    {/* 1. Acciones: lo habitual a la vista, el resto en «⋯». En la columna estrecha de escritorio (lg), Compartir va solo con icono y, si aun así no cabe, la fila salta de línea. */}
                    <div className="relative flex flex-wrap items-center gap-2">
                        <button type="button" onClick={handleOpenSave} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[var(--lt-border)] bg-[var(--lt-card)] px-3.5 text-xs font-bold text-[var(--lt-text)] transition-colors hover:border-[var(--lt-accent-border)]">
                            <Bookmark className="h-4 w-4 text-[var(--lt-accent)]" /> Guardar
                        </button>
                        {/* Seguir, a la vista: avisa de reseñas y novedades del sitio. */}
                        <button
                            type="button"
                            onClick={handleFollowToggle}
                            disabled={followLoading}
                            aria-pressed={isFollowed}
                            title="Te avisamos de reseñas y novedades"
                            className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors disabled:opacity-60 ${isFollowed
                                ? 'border-pink-500/40 bg-pink-500/10 text-pink-500'
                                : 'border-[var(--lt-border)] bg-[var(--lt-card)] text-[var(--lt-text)] hover:border-[var(--lt-accent-border)]'}`}
                        >
                            <Heart className={`h-4 w-4 text-pink-500 ${isFollowed ? 'fill-current' : ''}`} /> {isFollowed ? 'Siguiendo' : 'Seguir'}
                        </button>
                        {/* En pantallas estrechas, solo el icono: así caben todos sin encogerse. */}
                        <button type="button" onClick={handleShareClick} aria-label="Compartir" className="inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--lt-border)] bg-[var(--lt-card)] px-3 text-xs font-bold text-[var(--lt-text)] transition-colors hover:border-[var(--lt-accent-border)] active:scale-95 min-[420px]:px-3.5">
                            <Share2 className="h-4 w-4 text-[var(--lt-accent)]" /> <span className="hidden min-[420px]:inline lg:hidden xl:inline">Compartir</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsMoreActionsOpen((v) => !v)}
                            aria-label="Más acciones"
                            aria-expanded={isMoreActionsOpen}
                            className="ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--lt-border)] bg-[var(--lt-card)] text-[var(--lt-text-muted)] transition-colors hover:text-[var(--lt-text)]"
                        >
                            <MoreHorizontal className="h-5 w-5" />
                        </button>
                        {isMoreActionsOpen && (
                            <>
                                <button type="button" aria-label="Cerrar" className="fixed inset-0 z-30 cursor-default" onClick={() => setIsMoreActionsOpen(false)} />
                                <div role="menu" className="absolute right-0 top-12 z-40 w-56 overflow-hidden rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-card-strong)] p-1 shadow-2xl">
                                    <button type="button" role="menuitem" onClick={() => { setIsMoreActionsOpen(false); handleOpenPhotoUpload(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--lt-text)] hover:bg-[var(--lt-glass)]">
                                        <ImageIcon className="h-4 w-4 text-[var(--lt-accent)]" /> Subir fotos del sitio
                                    </button>
                                    {/* Reclamar el negocio: aquí y no en la página, para no cortar la carta ni las reseñas. */}
                                    {!isBusinessClaimed && (latestBusinessClaim && latestBusinessClaim.status !== 'rejected' ? (
                                        <div role="menuitem" aria-disabled="true" className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--lt-text)]">
                                            <BriefcaseBusiness className="h-4 w-4 text-[var(--lt-accent)]" />
                                            <span>Tu solicitud de negocio<span className="block text-xs font-normal text-[var(--lt-text-muted)]">{businessClaimStatusLabel[latestBusinessClaim.status]}</span></span>
                                        </div>
                                    ) : (
                                        <button type="button" role="menuitem" disabled={loadingBusinessClaims} onClick={() => { setIsMoreActionsOpen(false); handleOpenBusinessClaim(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--lt-text)] hover:bg-[var(--lt-glass)]">
                                            <BriefcaseBusiness className="h-4 w-4 text-[var(--lt-accent)]" />
                                            <span>{user ? 'Reclamar negocio' : 'Inicia sesión para reclamar'}<span className="block text-xs font-normal text-[var(--lt-text-muted)]">{latestBusinessClaim?.status === 'rejected' ? 'Tu solicitud anterior fue rechazada' : '¿Lo gestionas? Pide acceso'}</span></span>
                                        </button>
                                    ))}
                                    <button type="button" role="menuitem" onClick={() => { setIsMoreActionsOpen(false); handleOpenReport(); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-[var(--lt-danger)] hover:bg-[var(--lt-danger-soft)]">
                                        <AlertTriangle className="h-4 w-4" /> Reportar
                                    </button>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Una frase de la gente para decidir de un vistazo */}
                    <FeaturedQuote reviews={place.reviews} showItem onSeeAll={() => setActiveTab('reviews')} />

                    {/* Ofertas Business Pro (solo con plan activo, siempre etiquetadas) */}
                    {activeOffers.length > 0 && (
                        <div className="glass-card rounded-2xl p-5 shadow-lg border border-amber-500/20">
                            <PlaceSectionHeader
                                as="h3"
                                className="mb-3"
                                title="Ofertas"
                                icon={<Megaphone />}
                                aside={(
                                    <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                                        Patrocinado
                                    </span>
                                )}
                            />
                            <div className="space-y-3">
                                {activeOffers.map((offer) => (
                                    <PlaceOfferCard key={offer.id} offer={offer} />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 2. Map: pequeño aquí; «Ampliar» lo abre a pantalla completa */}
                    <FullMapModal
                        isOpen={isMapFull}
                        onClose={() => setIsMapFull(false)}
                        title={place.name}
                        subtitle={place.address || place.city || undefined}
                        items={placeMapItems}
                        directionsUrl={place.coords ? `https://www.google.com/maps/dir/?api=1&destination=${place.coords.lat},${place.coords.lng}` : undefined}
                    />
                    {place.coords && (
                        <div className="order-1 lg:order-none glass-card rounded-2xl overflow-hidden shadow-xl relative group">
                            <div className="absolute top-3 left-3 z-10">
                                <a
                                    href={place.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${place.coords.lat},${place.coords.lng}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 bg-black/60 backdrop-blur-md rounded-lg text-[#fff] text-xs font-bold flex items-center gap-2 hover:bg-[var(--lt-accent)] transition-colors border border-white/10"
                                >
                                    <MapPin className="w-3 h-3" />
                                    Abrir en Google Maps
                                </a>
                            </div>
                            <div className="h-40 sm:h-64 relative z-0">
                                <MapView items={placeMapItems} compact />
                                <button
                                    type="button"
                                    onClick={() => setIsMapFull(true)}
                                    aria-label="Ampliar mapa"
                                    className="absolute bottom-3 left-3 z-[500] flex h-9 items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-3 text-xs font-bold text-[#fff] backdrop-blur-md hover:bg-[var(--lt-accent)]"
                                >
                                    <Maximize2 className="h-3.5 w-3.5" /> Ampliar
                                </button>
                            </div>
                        </div>
                    )}

                    {/* 3. Información: lo esencial siempre a la vista; el resto, en «Más información» (en móvil) */}
                    <div className="glass-card p-4 sm:p-5 rounded-2xl space-y-4 shadow-lg border border-[var(--lt-border)]">
                        <PlaceSectionHeader as="h3" title="Información" icon={<Info />} />

                        {(place.businessOpenStatus || todaysHours || place.priceLevel !== undefined) && (
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                                <Clock className="h-4 w-4 shrink-0 text-[var(--lt-accent)]" aria-hidden />
                                {place.businessOpenStatus && (
                                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-black ${place.businessOpenStatus.isOpen
                                        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                                        : 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                                    }`}>
                                        {place.businessOpenStatus.label}
                                    </span>
                                )}
                                {todaysHours ? (
                                    <span className="min-w-0 text-[var(--lt-text)]">
                                        <span className="text-[var(--lt-text-muted)]">Hoy: </span>
                                        <span className="font-semibold">{todaysHours}</span>
                                    </span>
                                ) : !place.businessOpenStatus && (
                                    <span className="text-[var(--lt-text-muted)]">Sin horario</span>
                                )}
                                {place.priceLevel !== undefined && (
                                    <span className="ml-auto" title="Nivel de precio">{renderPriceLevel(place.priceLevel)}</span>
                                )}
                            </div>
                        )}

                        {(place.phone || place.website || place.coords) && (
                            <div className="flex gap-2">
                                {place.phone && (
                                    <a href={`tel:${place.phone}`} className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-1 py-2 text-xs font-bold text-[var(--lt-text)] hover:bg-white/10">
                                        <Smartphone className="h-5 w-5 text-[var(--lt-accent)]" aria-hidden />
                                        <span className="max-w-full truncate">Llamar</span>
                                    </a>
                                )}
                                {place.website && (
                                    <a href={place.website} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-1 py-2 text-xs font-bold text-[var(--lt-text)] hover:bg-white/10">
                                        <Globe className="h-5 w-5 text-[var(--lt-accent)]" aria-hidden />
                                        <span className="max-w-full truncate">Web</span>
                                    </a>
                                )}
                                {place.coords && (
                                    <a
                                        href={place.googleMapsUri || `https://www.google.com/maps/search/?api=1&query=${place.coords.lat},${place.coords.lng}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border border-white/10 bg-white/5 px-1 py-2 text-xs font-bold text-[var(--lt-text)] hover:bg-white/10"
                                    >
                                        <MapPin className="h-5 w-5 text-[var(--lt-accent)]" aria-hidden />
                                        <span className="max-w-full truncate">Cómo llegar</span>
                                    </a>
                                )}
                            </div>
                        )}

                        {reservationEnabled && (
                            <button
                                type="button"
                                onClick={handleReservationClick}
                                className="flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl bg-[var(--lt-accent)] px-4 py-3 text-sm font-black text-white shadow-lg shadow-[var(--lt-accent-shadow)] hover:brightness-110 transition"
                            >
                                <CalendarCheck className="h-5 w-5" />
                                {reservationButtonText}
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => setIsBusinessDetailsExpanded((value) => !value)}
                            aria-expanded={isBusinessDetailsExpanded}
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm font-bold text-[var(--lt-text)] sm:hidden"
                        >
                            {isBusinessDetailsExpanded ? 'Ocultar detalles' : 'Horario completo y más detalles'}
                            <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--lt-text-muted)] transition-transform ${isBusinessDetailsExpanded ? 'rotate-180' : ''}`} />
                        </button>

                        <div className={`${isBusinessDetailsExpanded ? 'block' : 'hidden'} space-y-4 sm:block`}>

                        {place.businessDescription && (
                            <p className="rounded-xl border border-[var(--lt-accent-border)] bg-[var(--lt-accent-soft)] p-3 text-sm leading-relaxed text-[var(--lt-text)]">
                                {place.businessDescription}
                            </p>
                        )}

                        {languages.length > 0 && (
                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                                <h4 className="flex items-center gap-2 text-sm font-black text-[var(--lt-text)]">
                                    <Globe className="h-5 w-5 text-[var(--lt-accent)]" />
                                    Idiomas
                                </h4>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {languages.map((language) => (
                                        <span key={language} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                            <EmojiLabel {...languageChip(language)} />
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="border-b border-white/5 pb-4">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--lt-text-muted)]">
                                    <Clock className="w-4 h-4 text-[var(--lt-accent)]" />
                                    Horario
                                </h4>
                                {place.businessOpenStatus && (
                                    <span className={`rounded-full border px-3 py-1 text-xs font-black ${place.businessOpenStatus.isOpen
                                        ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                                        : 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                                    }`}>
                                        {place.businessOpenStatus.label}
                                        {place.businessOpenStatus.detail ? ` · ${place.businessOpenStatus.detail}` : ''}
                                    </span>
                                )}
                            </div>
                            {place.openingHours?.length ? (
                                <div className="overflow-hidden rounded-xl border border-white/10 bg-black/10">
                                    {place.openingHours.map((line) => {
                                        const parsed = splitHoursLine(line);
                                        return (
                                            <div key={line} className="flex items-center justify-between gap-4 border-b border-white/5 px-3 py-2 last:border-b-0">
                                                <span className="text-xs font-bold text-[var(--lt-text-muted)]">{parsed.day || 'Día'}</span>
                                                <span className="text-sm font-semibold text-[var(--lt-text)]">{parsed.hours}</span>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-white/10 bg-black/10 px-3 py-3 text-sm font-semibold text-[var(--lt-text-muted)]">
                                    Sin horario definido
                                </div>
                            )}
                            {place.resolvedBusinessInfo?.hours?.notes && (
                                <p className="mt-2 text-xs text-[var(--lt-text-muted)]">{place.resolvedBusinessInfo.hours.notes}</p>
                            )}
                        </div>

                        {/* Accesibilidad resumida (si no hay el bloque detallado de abajo) */}
                        {!hasAccessibilityRichInfo && (hasOwnAccessibility || place.accessibility) && (
                        <div className="pb-4 border-b border-white/5">
                            {(() => {
                                const stepFree = hasOwnAccessibility
                                    ? accessibilityInfo?.stepFreeEntrance
                                    : place.accessibility?.wheelchairAccessibleEntrance;
                                const accessibleBath = hasOwnAccessibility
                                    ? accessibilityInfo?.accessibleBathroom
                                    : place.accessibility?.wheelchairAccessibleRestroom;
                                if (!stepFree && !accessibleBath) {
                                    return (
                                        <div>
                                            <span className="text-xs text-gray-500 block mb-1">Accesibilidad</span>
                                            <span className="text-gray-400 text-xs">-</span>
                                        </div>
                                    );
                                }
                                return (
                                    <div>
                                        <span className="text-xs text-gray-500 block mb-1">Accesibilidad</span>
                                        <div className="space-y-1">
                                            {stepFree && (
                                                <div className="flex items-center gap-2 text-[var(--lt-accent)] font-medium text-xs">
                                                    <Accessibility className="w-4 h-4" />
                                                    <span>Entrada sin escalones</span>
                                                </div>
                                            )}
                                            {accessibleBath && (
                                                <div className="flex items-center gap-2 text-[var(--lt-accent)] font-medium text-xs">
                                                    <Accessibility className="w-4 h-4" />
                                                    <span>Baño adaptado</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                        )}
                        {hasServiceInfo && (
                        <div className="space-y-2">
                            <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--lt-text-muted)]">
                                <Check className="w-4 h-4 text-[var(--lt-accent)]" />
                                Servicios
                            </h4>
                            <div className="flex flex-wrap gap-2">
                            {place.resolvedBusinessInfo?.commercial?.priceRange && (
                                <span className="px-3 py-1 bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] border border-[var(--lt-accent-border)] rounded-full text-xs font-bold flex items-center gap-1">
                                    <EmojiLabel {...storedTextChip(findOptionByValue(PRICE_RANGE_OPTIONS, place.resolvedBusinessInfo.commercial.priceRange), place.resolvedBusinessInfo.commercial.priceRange)} />
                                </span>
                            )}
                            {place.resolvedBusinessInfo?.commercial?.cuisineTypes?.slice(0, 6).map((type) => (
                                <span key={type} className="px-3 py-1 bg-white/5 text-[var(--lt-text)] border border-white/10 rounded-full text-xs font-bold flex items-center gap-1">
                                    <EmojiLabel {...storedTextChip(findOptionByText(CUISINE_OPTIONS, type), type, '🍽️')} />
                                </span>
                            ))}
                            {visibleCommercialServices.slice(0, 6).map((service) => (
                                <span key={service} className="px-3 py-1 bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <EmojiLabel {...storedTextChip(findOptionByText(SERVICE_OPTIONS, service), service, '✔️')} />
                                </span>
                            ))}
                            {place.options?.delivery && (
                                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <Bike className="w-3 h-3" /> Delivery
                                </span>
                            )}
                            {place.options?.takeout && (
                                <span className="px-3 py-1 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <ShoppingBag className="w-3 h-3" /> Takeaway
                                </span>
                            )}
                            {place.options?.dineIn && (
                                <span className="px-3 py-1 bg-[var(--lt-accent-soft)] text-[var(--lt-accent-2)] border border-[var(--lt-accent-border)] rounded-full text-xs font-bold flex items-center gap-1">
                                    <Utensils className="w-3 h-3" /> Restaurante
                                </span>
                            )}
                            {place.options?.reservable && (
                                <span className="px-3 py-1 bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] border border-[var(--lt-accent-border)] rounded-full text-xs font-bold flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Reservas
                                </span>
                            )}
                            {place.options?.servesBreakfast && (
                                <span className="px-3 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <Coffee className="w-3 h-3" /> Desayuno
                                </span>
                            )}
                            {place.options?.servesLunch && (
                                <span className="px-3 py-1 bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <Utensils className="w-3 h-3" /> Comida
                                </span>
                            )}
                            {place.options?.servesDinner && (
                                <span className="px-3 py-1 bg-slate-500/10 text-slate-300 border border-slate-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <Moon className="w-3 h-3" /> Cena
                                </span>
                            )}
                            {(place.options?.servesBeer || place.options?.servesWine) && (
                                <span className="px-3 py-1 bg-red-500/10 text-red-400 border border-red-500/20 rounded-full text-xs font-bold flex items-center gap-1">
                                    <Wine className="w-3 h-3" /> Alcohol
                                </span>
                            )}
                            </div>
                        </div>
                        )}

                        {place.resolvedBusinessInfo?.commercial?.paymentMethods?.length ? (
                            <div className="space-y-2 border-t border-white/5 pt-4">
                                <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--lt-text-muted)]">
                                    <CreditCard className="w-4 h-4 text-[var(--lt-accent)]" />
                                    Métodos de pago
                                </h4>
                                <div className="flex flex-wrap gap-2">
                                    {place.resolvedBusinessInfo.commercial.paymentMethods.map((method) => (
                                        <span key={method} className="px-3 py-1 bg-white/5 text-[var(--lt-text)] border border-white/10 rounded-full text-xs font-bold flex items-center gap-1">
                                            <EmojiLabel {...storedTextChip(findOptionByText(PAYMENT_OPTIONS, method), method, '💳')} />
                                        </span>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {hasContactInfo && (
                        <div className="flex flex-col gap-3 border-t border-white/5 pt-4">
                            <h4 className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.14em] text-[var(--lt-text-muted)]">
                                <Globe className="w-4 h-4 text-[var(--lt-accent)]" />
                                Contacto
                            </h4>
                            {place.phone && (
                                <a href={`tel:${place.phone}`} className="text-sm font-semibold text-[var(--lt-text)] hover:underline">
                                    {place.phone}
                                </a>
                            )}
                            {place.email && (
                                <a
                                    href={`mailto:${place.email}`}
                                    className="flex items-center justify-center gap-2 w-full p-3 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white font-bold text-sm transition-all border border-white/10 group"
                                >
                                    <Mail className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                    {place.email}
                                </a>
                            )}
                            {place.instagram && (
                                <a
                                    href={instagramHref(place.instagram)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-2 w-full p-3 rounded-xl bg-pink-500/10 hover:bg-pink-500/15 text-pink-200 font-bold text-sm transition-all border border-pink-500/20 group"
                                >
                                    <Instagram className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                    Instagram
                                </a>
                            )}
                        </div>
                        )}

                        {hasDeliveryInfo && (
                            <div className="rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-4">
                                <button
                                    type="button"
                                    onClick={() => setIsDeliveryExpanded((value) => !value)}
                                    className="flex w-full items-center justify-between gap-3 text-left"
                                >
                                    <div className="flex items-center gap-2">
                                        <h4 className="flex items-center gap-2 text-sm font-black text-[var(--lt-text)]">
                                            <Bike className="h-5 w-5 text-emerald-500" />
                                            Delivery y pedidos
                                        </h4>
                                        {deliveryLinks.length > 0 && (
                                            <span className="rounded-full border border-[var(--lt-accent-border)] bg-[var(--lt-accent-soft)] px-2 py-0.5 text-[10px] font-black text-[var(--lt-accent)]">
                                                {deliveryLinks.length}
                                            </span>
                                        )}
                                    </div>
                                    <ChevronDown className={`h-4 w-4 text-[var(--lt-text-muted)] transition-transform ${isDeliveryExpanded ? 'rotate-180' : ''}`} />
                                </button>
                                {isDeliveryExpanded && (
                                    <div className="mt-3 space-y-3">
                                        {deliveries?.notes && (
                                            <p className="text-xs leading-relaxed text-[var(--lt-text-muted)]">{deliveries.notes}</p>
                                        )}
                                        {deliveryLinks.length > 0 && (
                                            <div className="flex flex-col gap-2">
                                                {deliveryLinks.map((link, index) => (
                                                    <a
                                                        key={`${link.provider || 'delivery'}-${index}`}
                                                        href={link.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] px-4 py-2 text-sm font-black text-[var(--lt-text)] hover:bg-[var(--lt-glass)]"
                                                    >
                                                        <ShoppingBag className="h-4 w-4 text-emerald-500" />
                                                        {link.label || `Pedir en ${deliveryProviderLabel(link.provider)}`}
                                                    </a>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {hasDietaryInfo && (
                            <div className="rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-4">
                                <button
                                    type="button"
                                    onClick={() => setIsDietaryExpanded((value) => !value)}
                                    className="flex w-full items-center justify-between gap-3 text-left"
                                >
                                    <h4 className="flex items-center gap-2 text-sm font-black text-[var(--lt-text)]">
                                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                                        Alérgenos y dietas
                                    </h4>
                                    <ChevronDown className={`h-4 w-4 text-[var(--lt-text-muted)] transition-transform ${isDietaryExpanded ? 'rotate-180' : ''}`} />
                                </button>
                                {isDietaryExpanded && (
                                    <div className="mt-3 space-y-3">
                                        <div className="flex flex-wrap gap-2">
                                            {DIETARY_PUBLIC_FLAGS.filter((flag) => dietary?.[flag.key]).map((flag) => (
                                                <span key={flag.key} className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                                    <EmojiLabel emoji={flag.emoji} label={flag.label} />
                                                </span>
                                            ))}
                                        </div>
                                        {(dietary?.allergens?.length ?? 0) > 0 && (
                                            <div className="space-y-2">
                                                <p className="text-xs font-semibold text-[var(--lt-text-muted)]">
                                                    <span aria-hidden="true">⚠️ </span>En cocina se manejan estos alérgenos:
                                                </p>
                                                <ul className="flex flex-wrap gap-2">
                                                    {dietary?.allergens?.map((allergen) => (
                                                        <li key={allergen} className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                                            <EmojiLabel {...storedTextChip(findOptionByValue(ALLERGEN_OPTIONS, allergen), allergen, '⚠️')} />
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        {dietary?.crossContaminationRisk && dietary.crossContaminationRisk !== 'unknown' && (
                                            <p className="rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] p-3 text-xs font-semibold text-[var(--lt-text)]">
                                                Gluten: <EmojiLabel {...storedTextChip(findOptionByValue(CROSS_CONTAMINATION_OPTIONS, dietary.crossContaminationRisk), dietary.crossContaminationRisk)} />
                                                {dietary.crossContaminationNotes ? ` · ${dietary.crossContaminationNotes}` : ''}
                                            </p>
                                        )}
                                        {dietary?.notes && (
                                            <p className="text-xs leading-relaxed text-[var(--lt-text-muted)]">{dietary.notes}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {hasAccessibilityRichInfo && (
                            <div className="rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-4">
                                <button
                                    type="button"
                                    onClick={() => setIsAccessibilityExpanded((value) => !value)}
                                    className="flex w-full items-center justify-between gap-3 text-left"
                                >
                                    <div className="flex items-center gap-2">
                                        <h4 className="flex items-center gap-2 text-sm font-black text-[var(--lt-text)]">
                                            <Accessibility className="h-5 w-5 text-sky-500" />
                                            Accesibilidad
                                        </h4>
                                        {accessibilityFromGoogleOnly && (
                                            <span className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-card)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--lt-text-muted)]">
                                                Google
                                            </span>
                                        )}
                                    </div>
                                    <ChevronDown className={`h-4 w-4 text-[var(--lt-text-muted)] transition-transform ${isAccessibilityExpanded ? 'rotate-180' : ''}`} />
                                </button>
                                {isAccessibilityExpanded && (
                                    <div className="mt-3 space-y-3">
                                        {accessibilityFromGoogleOnly && (
                                            <p className="text-xs leading-relaxed text-[var(--lt-text-muted)]">
                                                Información sin verificar por el negocio. Los datos provienen de Google Maps y pueden estar desactualizados.
                                            </p>
                                        )}
                                        {accessibilityBlocks.filter((block) => block.active.length > 0).map((block) => (
                                            <div key={block.id} className="rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] p-3">
                                                <p className="text-xs font-black uppercase tracking-[0.14em] text-[var(--lt-text-muted)]">
                                                    <EmojiLabel emoji={block.emoji} label={block.title} />
                                                </p>
                                                <div className="mt-2 flex flex-wrap gap-2">
                                                    {block.active.map((flag) => (
                                                        <span key={flag.key} className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                                            <EmojiLabel emoji={flag.emoji} label={flag.label} />
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        ))}
                                        {accessibilityInfo?.notes && (
                                            <p className="rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] p-3 text-xs leading-relaxed text-[var(--lt-text-muted)]">{accessibilityInfo.notes}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {(() => {
                            const placeApt = place.aptFor?.place || {};
                            const lines = APT_PLACE_KEYS.map((key) => aptSummary(key, placeApt[key])).filter(Boolean);
                            return lines.length > 0 ? (
                                <div className="rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-4 text-xs text-[var(--lt-text)]">
                                    <p className="mb-1.5 font-bold">Según quien ha ido</p>
                                    {lines.map((line) => <p key={line}>{line}</p>)}
                                </div>
                            ) : null;
                        })()}

                        {hasFamilyInfo && (
                            <div className="rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-4">
                                <button
                                    type="button"
                                    onClick={() => setIsFamilyExpanded((value) => !value)}
                                    className="flex w-full items-center justify-between gap-3 text-left"
                                >
                                    <h4 className="flex items-center gap-2 text-sm font-black text-[var(--lt-text)]">
                                        <Baby className="h-5 w-5 text-pink-500" />
                                        Familias
                                    </h4>
                                    <ChevronDown className={`h-4 w-4 text-[var(--lt-text-muted)] transition-transform ${isFamilyExpanded ? 'rotate-180' : ''}`} />
                                </button>
                                {isFamilyExpanded && (
                                    <div className="mt-3 space-y-3">
                                        {activeFamilyEntries.length > 0 && (
                                            <div className="flex flex-wrap gap-2">
                                                {activeFamilyEntries.map((flag) => (
                                                    <span key={flag.key} className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                                        <EmojiLabel emoji={flag.emoji} label={flag.label} />
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                        {familyInfo?.notes && (
                                            <p className="rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] p-3 text-xs leading-relaxed text-[var(--lt-text-muted)]">{familyInfo.notes}</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {hasPetInfo && (
                            <div className="rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-4">
                                <button
                                    type="button"
                                    onClick={() => setIsPetsExpanded((value) => !value)}
                                    className="flex w-full items-center justify-between gap-3 text-left"
                                >
                                    <h4 className="flex items-center gap-2 text-sm font-black text-[var(--lt-text)]">
                                        <PawPrint className="h-5 w-5 text-emerald-500" />
                                        Mascotas
                                    </h4>
                                    <ChevronDown className={`h-4 w-4 text-[var(--lt-text-muted)] transition-transform ${isPetsExpanded ? 'rotate-180' : ''}`} />
                                </button>
                                {isPetsExpanded && (
                                    <div className="mt-3 space-y-3">
                                        <div className="flex flex-wrap gap-2">
                                            {PET_PUBLIC_FLAGS.filter((flag) => pets?.[flag.key] || petOptions?.[flag.key]).map((flag) => (
                                                <span key={flag.key} className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                                    <EmojiLabel emoji={flag.emoji} label={flag.label} />
                                                </span>
                                            ))}
                                        </div>
                                        {pets?.petPolicy && pets.petPolicy !== 'unknown' && (
                                            <p className="rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] p-3 text-xs font-semibold text-[var(--lt-text)]">
                                                <EmojiLabel {...storedTextChip(findOptionByValue(PET_POLICY_OPTIONS, pets.petPolicy), pets.petPolicy)} />
                                                {pets.notes ? ` · ${pets.notes}` : ''}
                                            </p>
                                        )}
                                        {(!pets?.petPolicy || pets.petPolicy === 'unknown') && pets?.notes && (
                                            <p className="rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] p-3 text-xs font-semibold text-[var(--lt-text)]">
                                                {pets.notes}
                                            </p>
                                        )}
                                        {pets?.restrictions?.length ? (
                                            <div className="flex flex-wrap gap-2">
                                                {pets.restrictions.map((restriction) => (
                                                    <span key={restriction} className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-1 text-xs font-bold text-[var(--lt-text)]">
                                                        <EmojiLabel {...storedTextChip(findOptionByText(PET_CONDITION_OPTIONS, restriction), restriction)} />
                                                    </span>
                                                ))}
                                            </div>
                                        ) : null}
                                    </div>
                                )}
                            </div>
                        )}
                        </div>
                    </div>

                </div>

                {/* Left: Content (Tabs) */}
                {/* Order-2 on Mobile -> Renders SECOND. lg:order-first -> Renders LEFT. */}
                <div className="order-2 lg:col-span-8 lg:order-first">
                    {/* Tabs */}
                    <div className="-mx-4 flex gap-2 mb-4 overflow-x-auto hide-scrollbar px-4 py-2 sm:mx-0 sm:px-1">
                        <button
                            onClick={() => setActiveTab('dishes')}
                            className={placeTabClass(activeTab === 'dishes')}
                            style={activeTab === 'dishes' ? activeTabStyle : undefined}
                        >
                            <ListIcon className="w-4 h-4" /> La Carta ({dishes.length || 0})
                        </button>
                        <button
                            onClick={() => setActiveTab('reviews')}
                            className={placeTabClass(activeTab === 'reviews')}
                            style={activeTab === 'reviews' ? activeTabStyle : undefined}
                        >
                            <MessageSquare className="w-4 h-4" /> Reseñas ({place.reviews.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('lists')}
                            className={placeTabClass(activeTab === 'lists')}
                            style={activeTab === 'lists' ? activeTabStyle : undefined}
                        >
                            <Bookmark className="w-4 h-4" /> Listas ({place.relatedLists?.length || 0})
                        </button>
                        <button
                            onClick={() => setActiveTab('photos')}
                            className={placeTabClass(activeTab === 'photos')}
                            style={activeTab === 'photos' ? activeTabStyle : undefined}
                        >
                            <ImageIcon className="w-4 h-4" /> Fotos ({galleryPhotos.length})
                        </button>
                        <button
                            onClick={() => setActiveTab('stats')}
                            className={placeTabClass(activeTab === 'stats')}
                            style={activeTab === 'stats' ? activeTabStyle : undefined}
                        >
                            <BarChart3 className="w-4 h-4" /> Estadísticas
                        </button>
                    </div>
                    {activeTab === 'stats' && (
                        <div className="mt-4">
                            <PlaceStatsPanel
                                placeId={place.placeId}
                                reviews={place.reviews}
                                globalScore={place.reviewCount > 0 ? place.avgScore : null}
                                reviewCount={place.reviewCount}
                            />
                        </div>
                    )}



                    {activeTab === 'reviews' && (
                        <div className="animate-fade-in">
                            {/* Reviews header with view toggle */}
                            <PlaceSectionHeader
                                className="mb-3"
                                title="Reseñas"
                                icon={<MessageSquare />}
                                subtitle={place.reviews.length > 0
                                    ? `${place.reviews.length} ${place.reviews.length === 1 ? 'opinión' : 'opiniones'} de la comunidad`
                                    : 'Nadie ha mojado pan todavía'}
                                aside={place.reviews.length > 0 ? (
                                <div className="flex rounded-xl p-0.5 border border-[var(--lt-border)] bg-[var(--lt-card)]">
                                    <button
                                        onClick={() => setReviewViewMode('list')}
                                        className={`h-8 w-8 flex items-center justify-center rounded-lg transition-all ${reviewViewMode === 'list' ? 'bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] shadow-inner' : 'text-[var(--lt-text-muted)] hover:text-[var(--lt-text)]'}`}
                                        title="Vista lista"
                                    >
                                        <ListIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => setReviewViewMode('full')}
                                        className={`h-8 w-8 flex items-center justify-center rounded-lg transition-all ${reviewViewMode === 'full' ? 'bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] shadow-inner' : 'text-[var(--lt-text-muted)] hover:text-[var(--lt-text)]'}`}
                                        title="Vista detallada"
                                    >
                                        <Rows3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={() => setReviewViewMode('gallery')}
                                        className={`h-8 w-8 flex items-center justify-center rounded-lg transition-all ${reviewViewMode === 'gallery' ? 'bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] shadow-inner' : 'text-[var(--lt-text-muted)] hover:text-[var(--lt-text)]'}`}
                                        title="Vista galería"
                                    >
                                        <LayoutGrid className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                ) : undefined}
                            />

                            {place.reviews.length === 0 && (
                                <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--lt-border-strong)] bg-[var(--lt-card)] px-6 py-10 text-center">
                                    <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lt-accent-soft)] text-[var(--lt-accent)]">
                                        <MessageSquare className="h-6 w-6" />
                                    </span>
                                    <p className="text-sm font-bold text-[var(--lt-text)]">Aún sin reseñas</p>
                                    <p className="mt-1 text-xs text-[var(--lt-text-muted)]">Estrena tú la ficha: la primera opinión siempre se recuerda.</p>
                                    <button
                                        type="button"
                                        onClick={handleOpenReviewFlow}
                                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold lt-on-accent"
                                        style={{ backgroundImage: 'var(--lt-accent-grad)' }}
                                    >
                                        <Plus className="h-4 w-4" /> Valorar
                                    </button>
                                </div>
                            )}

                            {reviewViewMode === 'full' ? (
                                <div className="grid grid-cols-1 gap-6">
                                    {place.reviews.slice(0, visibleCount).map(review => (
                                        <ReviewCard
                                            key={review.id}
                                            review={review}
                                            reactionConfig={reactionConfig || undefined}
                                            onEdit={handleEditReview}
                                            placeClosedStatus={place.closedStatus}
                                        />
                                    ))}
                                    {visibleCount < place.reviews.length && (
                                        <div ref={loadMoreRef} className="py-4 flex justify-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--lt-accent-border)]"></div>
                                        </div>
                                    )}
                                </div>
                            ) : reviewViewMode === 'gallery' ? (
                                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-1 sm:gap-2">
                                    {place.reviews.slice(0, visibleCount).map(review => {
                                        const typedReview = review as PlaceReview;
                                        const score = typedReview.overallRating || 0;
                                        const photoSrc = typedReview.photoUrl || typedReview.placeMainImage || null;
                                        const isPlaceImg = !typedReview.photoUrl && !!typedReview.placeMainImage;
                                        const isExpanded = expandedReviewId === typedReview.id;

                                        if (isExpanded) {
                                            return (
                                                <div id={`expanded-review-${typedReview.id}`} key={typedReview.id} className="col-span-3 sm:col-span-4 lg:col-span-5 scroll-mt-24 mb-4 animate-fade-in flex flex-col">
                                                    <button
                                                        onClick={() => setExpandedReviewId(null)}
                                                        className="self-center mb-3 flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 hover:from-indigo-500/20 hover:to-purple-500/20 text-gray-200 hover:text-white text-sm font-semibold rounded-full transition-all border border-[var(--lt-accent-border)] shadow-[0_0_15px_-3px_rgba(99,102,241,0.2)]"
                                                        aria-label="Plegar reseña"
                                                    >
                                                        <ChevronUp className="w-4 h-4" />
                                                        <span>Cerrar reseña</span>
                                                    </button>
                                                    <ReviewCard
                                                        review={review}
                                                        reactionConfig={reactionConfig || undefined}
                                                        onEdit={handleEditReview}
                                                        placeClosedStatus={place.closedStatus}
                                                    />
                                                </div>
                                            );
                                        }

                                        return (
                                            <div
                                                key={typedReview.id}
                                                onClick={() => setExpandedReviewId(typedReview.id)}
                                                className="lt-media-card group relative aspect-square bg-[var(--lt-card-strong)] rounded-xl overflow-hidden cursor-pointer border border-[var(--lt-border)] hover:border-[var(--lt-accent-border)] transition-colors"
                                            >
                                                {photoSrc ? (
                                                    <ProgressiveImage
                                                        src={photoSrc}
                                                        alt={typedReview.authorName || ''}
                                                        containerClassName="w-full h-full"
                                                        className={`w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ${isPlaceImg ? 'opacity-40 saturate-50' : ''}`}
                                                        fallback={
                                                            <div className="w-full h-full bg-gradient-to-br from-[var(--lt-card-strong)] to-[var(--lt-bg)] flex items-center justify-center">
                                                                <MessageSquare className="w-6 h-6 text-gray-600" />
                                                            </div>
                                                        }
                                                    />
                                                ) : (
                                                    <div className="w-full h-full bg-gradient-to-br from-[var(--lt-card-strong)] to-[var(--lt-bg)] flex items-center justify-center">
                                                        <MessageSquare className="w-6 h-6 text-gray-600" />
                                                    </div>
                                                )}
                                                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-1.5 pt-6">
                                                    <MarqueeText as="p" text={typedReview.authorName || 'Anónimo'} className="text-[10px] sm:text-xs text-white font-bold leading-tight" />
                                                </div>
                                                <span
                                                    className="absolute top-1 right-1 sm:top-1.5 sm:right-1.5 rounded-full px-1.5 py-0.5 text-[10px] sm:text-xs font-bold tabular-nums shadow-lg"
                                                    style={scoreBadgeStyle(score)}
                                                >
                                                    {score.toFixed(1)}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    {visibleCount < place.reviews.length && (
                                        <div ref={loadMoreRef} className="py-4 flex justify-center col-span-3 sm:col-span-4 lg:col-span-5">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--lt-accent-border)]"></div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="flex flex-col gap-3">
                                    {place.reviews.slice(0, visibleCount).map(review => (
                                        <ReviewCardList
                                            key={review.id}
                                            review={review}
                                            onEdit={handleEditReview}
                                            placeClosedStatus={place.closedStatus}
                                            hidePlaceName
                                        />
                                    ))}
                                    {visibleCount < place.reviews.length && (
                                        <div ref={loadMoreRef} className="py-4 flex justify-center">
                                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--lt-accent-border)]"></div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'dishes' && sectionedMenu && (
                        <div className="animate-fade-in">
                            <div className="bg-[var(--lt-card-strong)] border border-[var(--lt-border)] rounded-3xl overflow-hidden shadow-xl">
                                <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--lt-border)] flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <PlaceSectionHeader title="La Carta" icon={<Utensils />} />
                                    <div className="ml-auto flex flex-col items-end">
                                        <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-300">
                                            <Check className="w-3 h-3" />
                                            Carta oficial del negocio
                                        </span>
                                        {place.menuUpdatedAtMs ? (
                                            <span className="text-[10px] text-[var(--lt-text-muted)]">
                                                Actualizada el {new Date(place.menuUpdatedAtMs).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                                            </span>
                                        ) : null}
                                    </div>
                                    {(menuHasAllergenData || myAllergens.length > 0 || glutenNote) && (
                                        <div className="basis-full flex flex-wrap items-center gap-1.5 pt-1.5">
                                            {menuHasAllergenData && (
                                                <button
                                                    type="button"
                                                    onClick={() => setAllergenGuideOpen(true)}
                                                    className="rounded-full border border-[var(--lt-border)] bg-[var(--lt-glass)] px-2.5 py-1 text-xs font-semibold text-[var(--lt-text)] hover:border-[var(--lt-accent-border)]"
                                                >
                                                    Alérgenos
                                                </button>
                                            )}
                                            {myAllergens.length > 0 && (
                                                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--lt-accent-border)] bg-[var(--lt-accent-soft)] py-1 pl-2.5 pr-1 text-xs font-semibold text-[var(--lt-text)]">
                                                    Sin {myAllergens.map((value) => allergenLabel(value).split(' ').slice(1).join(' ').toLowerCase()).join(', ')}
                                                    <button type="button" onClick={() => setIgnoreMyAllergens(true)} aria-label="Ver la carta entera esta vez" className="rounded-full px-1.5 text-[var(--lt-text-muted)] hover:text-[var(--lt-text)]">✕</button>
                                                </span>
                                            )}
                                            {glutenNote && <span className="text-xs text-[var(--lt-text-muted)]">{glutenNote}</span>}
                                        </div>
                                    )}
                                </div>
                                {sectionedMenu.filter((section) => section.items.some((item) => matchingAllergens(item, myAllergens).length === 0)).map((section) => (
                                    <div key={section.name || 'general'}>
                                        {section.name && (
                                            <div className="px-4 sm:px-5 py-2.5 bg-[var(--lt-card)] border-b border-[var(--lt-border)]">
                                                <h3 className="text-xs font-black uppercase tracking-[0.18em]" style={{ color: proAccent || 'var(--lt-accent)' }}>
                                                    {section.name}
                                                </h3>
                                            </div>
                                        )}
                                        <div className="divide-y divide-[var(--lt-border)]">
                                            {section.items.filter((item) => matchingAllergens(item, myAllergens).length === 0).map((item) => {
                                                const unavailable = item.available === false;
                                                const content = (
                                                    <>
                                                        <div className={`w-12 h-12 rounded-xl bg-[var(--lt-card)] border border-[var(--lt-border)] overflow-hidden shrink-0 ${unavailable ? 'opacity-40' : ''}`}>
                                                            {item.photo ? (
                                                                <ProgressiveImage
                                                                    src={item.photo}
                                                                    alt={item.name}
                                                                    containerClassName="w-full h-full"
                                                                    className="w-full h-full object-cover"
                                                                    fallback={<div className="w-full h-full flex items-center justify-center"><Utensils className="w-4 h-4 text-gray-600" /></div>}
                                                                />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center">
                                                                    <Utensils className="w-4 h-4 text-gray-600" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className={`flex-1 min-w-0 ${unavailable ? 'opacity-50' : ''}`}>
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="font-semibold text-[var(--lt-text)] text-sm sm:text-base">{item.name}</span>
                                                                {item.discount && (
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">{item.discount}</span>
                                                                )}
                                                                {unavailable && (
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/25">No disponible</span>
                                                                )}
                                                                {myAllergens.length > 0 && item.allergens.length === 0 && (
                                                                    <span title="El local no ha indicado sus alérgenos" aria-label="Alérgenos sin indicar" className="rounded-full border border-amber-500/30 px-1.5 text-xs font-bold text-amber-400">?</span>
                                                                )}
                                                            </div>
                                                            {/* Descripción, ingredientes y alérgenos, en la ficha rápida del plato. */}
                                                            {item.reviewCount > 0 && item.rating !== null && (
                                                                <span className="mt-0.5 block text-xs font-black tabular-nums" style={{ color: scoreTextColor(item.rating) }}>
                                                                    ★ {item.rating.toFixed(1)}
                                                                    <span className="ml-1 font-normal text-[var(--lt-text-muted)]">({item.reviewCount})</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                        {item.price && (
                                                            <span className={`shrink-0 rounded-full border border-[var(--lt-border)] bg-[var(--lt-card)] px-2.5 py-1 text-sm font-black tabular-nums text-[var(--lt-text)] ${unavailable ? 'opacity-50' : ''}`}>{item.price}</span>
                                                        )}
                                                    </>
                                                );
                                                const itemListId = dishListIdByKey.get(item.id)
                                                    ?? item.keys.map((key) => dishListIdByKey.get(key)).find(Boolean);
                                                return (
                                                    <div key={item.id} className="flex items-center transition-colors hover:bg-[var(--lt-card)]">
                                                        <button
                                                            type="button"
                                                            onClick={() => openMenuItemSheet(item, itemListId)}
                                                            className="flex flex-1 min-w-0 items-center gap-3 sm:gap-4 pl-4 sm:pl-5 pr-2 py-3 text-left"
                                                        >
                                                            {content}
                                                        </button>
                                                        {placeId && (
                                                            <DishRateButton placeId={placeId} itemName={item.name} listId={itemListId} className="mr-4 sm:mr-5" />
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                                {hiddenByAllergens.length > 0 && (
                                    <details className="group border-t border-[var(--lt-border)]">
                                        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 sm:px-5 py-3 text-sm font-semibold text-[var(--lt-text-muted)]">
                                            <span className="flex-1">Ocultos por tus alérgenos ({hiddenByAllergens.length})</span>
                                            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                                        </summary>
                                        <ul className="divide-y divide-[var(--lt-border)] pb-2">
                                            {hiddenByAllergens.map((item) => (
                                                <li key={item.id} className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2 text-sm text-[var(--lt-text-muted)]">
                                                    <span className="min-w-0 truncate">{item.name}</span>
                                                    <span className="shrink-0 text-xs">Lleva {matchingAllergens(item, myAllergens).map((value) => allergenLabel(value)).join(', ')}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </details>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'dishes' && !sectionedMenu && (
                        <div className="animate-fade-in">
                            {dishes && dishes.length > 0 ? (
                                <div className="bg-[var(--lt-card-strong)] border border-[var(--lt-border)] rounded-3xl overflow-hidden shadow-xl">
                                    {/* Menu header */}
                                    <PlaceSectionHeader
                                        className="px-4 sm:px-5 py-3.5 border-b border-[var(--lt-border)]"
                                        title="La Carta"
                                        icon={<Utensils />}
                                        subtitle="Lo que la comunidad ha probado aquí"
                                        aside={(
                                            <span className="rounded-full bg-[var(--lt-accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--lt-accent)]">
                                                {dishes.length} {dishes.length === 1 ? 'plato' : 'platos'}
                                            </span>
                                        )}
                                    />
                                    <div className="divide-y divide-[var(--lt-border)]">
                                        {dishes.map((dish, idx) => {
                                            const isTop = dish.avg >= 8.5 && idx < 3 && !dish.unavailable;
                                            const untried = dish.count === 0;
                                            const official = place.hasBusinessPro
                                                ? (officialItemsById.get(dish.itemId) ?? place.officialItemData?.[dish.name.trim().toLowerCase()])
                                                : undefined;
                                            // Aspirante de un concurso: lo que declaró quien lo apuntó.
                                            const contestItem = officialItemsById.get(dish.itemId);
                                            const declared = dietBadges(contestItem?.diet);
                                            return (
                                                <div key={idx} className="flex items-center hover:bg-[var(--lt-card)] transition-colors">
                                                <button
                                                    type="button"
                                                    onClick={() => setQuickDish({
                                                        name: dish.name,
                                                        itemIds: [dish.itemId],
                                                        photo: dish.photo,
                                                        rating: dish.avg,
                                                        reviewCount: dish.count,
                                                        price: official?.price,
                                                        description: official?.description ?? contestItem?.description,
                                                        group: official?.group,
                                                        discount: official?.discount,
                                                        available: dish.unavailable ? false : official?.available,
                                                        listId: dish.listId,
                                                    })}
                                                    className={`flex flex-1 min-w-0 items-center gap-3 sm:gap-4 pl-4 sm:pl-5 pr-2 py-3 sm:py-4 group text-left ${dish.unavailable ? 'opacity-50' : ''}`}
                                                >
                                                    {/* Rank */}
                                                    <span className={`w-5 shrink-0 text-center font-display text-sm font-bold tabular-nums ${idx < 3 ? 'text-[var(--lt-accent)]' : 'text-[var(--lt-text-muted)]'}`}>{dish.unavailable || untried ? '·' : idx + 1}</span>

                                                    {/* Photo thumbnail */}
                                                    <div className="w-12 h-12 rounded-xl bg-[var(--lt-card)] border border-[var(--lt-border)] overflow-hidden shrink-0">
                                                        {dish.photo ? (
                                                            <ProgressiveImage
                                                                src={dish.photo}
                                                                alt={dish.name}
                                                                containerClassName="w-full h-full"
                                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                                                fallback={
                                                                    <div className="w-full h-full flex items-center justify-center">
                                                                        <Utensils className="w-4 h-4 text-gray-600" />
                                                                    </div>
                                                                }
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center">
                                                                <Utensils className="w-4 h-4 text-gray-600" />
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Name + meta */}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex min-w-0 items-center gap-2">
                                                            <MarqueeText text={dish.name} className="flex-1 font-semibold text-[var(--lt-text)] group-hover:text-[var(--lt-accent)] transition-colors text-sm sm:text-base" />
                                                            {isTop && (
                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">★ Top</span>
                                                            )}
                                                            {dish.unavailable ? (
                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-[var(--lt-border)] bg-[var(--lt-card-strong)] text-[var(--lt-text-muted)] shrink-0">🚫 Ya no lo sirven</span>
                                                            ) : official && official.available === false && (
                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/25 shrink-0">No disponible</span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="text-xs text-[var(--lt-text-muted)]">{untried ? '🏆 Sin valorar' : `${dish.count} ${dish.count === 1 ? 'reseña' : 'reseñas'}`}</span>
                                                            {declared.map((badge) => (
                                                                <span key={badge} className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-[var(--lt-border)] bg-[var(--lt-card)] text-[var(--lt-text-muted)]">{badge}</span>
                                                            ))}
                                                            {official?.discount && (
                                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">{official.discount}</span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Precio oficial (ficha del negocio) */}
                                                    {official?.price && (
                                                        <span className="shrink-0 text-xs sm:text-sm font-bold text-[var(--lt-text)]">{official.price}</span>
                                                    )}

                                                    {/* Score */}
                                                    {untried ? null : (
                                                        <span
                                                            className="min-w-[2.6rem] shrink-0 rounded-full px-2 py-1 text-center font-display text-sm font-bold tabular-nums"
                                                            style={scoreBadgeStyle(dish.avg)}
                                                        >
                                                            {dish.avg.toFixed(1)}
                                                        </span>
                                                    )}
                                                </button>
                                                {/* Aspirante: se valora dentro de su concurso (con sus fechas y reglas). */}
                                                {untried && dish.contestListId ? (
                                                    <Link to={`/list/${dish.contestListId}`} className="mr-4 sm:mr-5 shrink-0 rounded-full border border-[var(--lt-accent-border)] bg-[var(--lt-accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--lt-accent)]">Concurso</Link>
                                                ) : placeId && (
                                                    <DishRateButton placeId={placeId} itemName={dish.name} listId={dish.listId} className="mr-4 sm:mr-5" />
                                                )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--lt-border-strong)] bg-[var(--lt-card)] px-6 py-10 text-center">
                                    <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lt-accent-soft)] text-[var(--lt-accent)]">
                                        <Utensils className="h-6 w-6" />
                                    </span>
                                    <p className="text-sm font-bold text-[var(--lt-text)]">La carta está por escribir</p>
                                    <p className="mt-1 text-xs text-[var(--lt-text-muted)]">No hay suficientes datos para mostrar la carta. Valora un plato y abre tú el menú.</p>
                                    <button
                                        type="button"
                                        onClick={handleOpenReviewFlow}
                                        className="mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold lt-on-accent"
                                        style={{ backgroundImage: 'var(--lt-accent-grad)' }}
                                    >
                                        <Plus className="h-4 w-4" /> Valorar un plato
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === 'lists' && (
                        <div className="space-y-8 animate-fade-in">
                            {(() => {
                                const mainLists = (place.relatedLists?.filter(l => !l.parentListId) || []) as RelatedList[];
                                const subLists = (place.relatedLists?.filter(l => !!l.parentListId) || []) as RelatedList[];

                                if (mainLists.length === 0 && subLists.length === 0) {
                                    return (
                                        <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--lt-border-strong)] bg-[var(--lt-card)] px-6 py-10 text-center">
                                            <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lt-accent-soft)] text-[var(--lt-accent)]">
                                                <Bookmark className="h-6 w-6" />
                                            </span>
                                            <p className="text-sm font-bold text-[var(--lt-text)]">Sin listas por ahora</p>
                                            <p className="mt-1 text-xs text-[var(--lt-text-muted)]">Este sitio aún no está en otras listas públicas.</p>
                                        </div>
                                    );
                                }

                                return (
                                    <>
                                        {mainLists.length > 0 && (
                                            <div>
                                                <PlaceSectionHeader
                                                    as="h3"
                                                    className="mb-3"
                                                    title="Listas"
                                                    icon={<ListIcon />}
                                                    subtitle="Donde la comunidad ha colado este sitio"
                                                    aside={<span className="rounded-full bg-[var(--lt-accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--lt-accent)]">{mainLists.length}</span>}
                                                />
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {mainLists.map((list) => (
                                                        <Link key={list.id} to={`/list/${list.id}`} className="lt-media-card group relative block h-44 overflow-hidden rounded-3xl border border-[var(--lt-border)] bg-[var(--lt-card-strong)] shadow-lg transition-transform duration-300 hover:scale-[1.02]">
                                                            <div className="absolute inset-0">
                                                                    {list.photoUrl ? (
                                                                        <ProgressiveImage
                                                                            src={list.photoUrl}
                                                                            alt={list.name}
                                                                            containerClassName="w-full h-full"
                                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                                            fallback={
                                                                                <div className="w-full h-full flex items-center justify-center bg-[var(--lt-card-strong)]">
                                                                                    <ListIcon className="w-10 h-10 text-[var(--lt-text-muted)]" />
                                                                                </div>
                                                                            }
                                                                        />
                                                                    ) : (
                                                                        <div className="w-full h-full flex items-center justify-center bg-[var(--lt-card-strong)]">
                                                                            <ListIcon className="w-10 h-10 text-[var(--lt-text-muted)]" />
                                                                        </div>
                                                                    )}
                                                            </div>
                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                                                            {list.itemCount ? <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-bold text-white">{list.itemCount} {list.itemCount === 1 ? 'lugar' : 'lugares'}</span> : null}
                                                            <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                                                                <MarqueeText as="h3" text={list.name} className="font-display text-lg font-bold leading-tight text-white" />
                                                                {list.description && <p className="mt-0.5 line-clamp-1 text-xs text-gray-300">{list.description}</p>}
                                                                <span className="mt-1.5 inline-block text-xs font-bold text-white/85 group-hover:underline">Ver Lista →</span>
                                                            </div>
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {subLists.length > 0 && (
                                            <div>
                                                <PlaceSectionHeader
                                                    as="h3"
                                                    className="mb-3"
                                                    title="Minilistas"
                                                    icon={<ListIcon />}
                                                    aside={<span className="rounded-full bg-[var(--lt-accent-soft)] px-2.5 py-1 text-xs font-bold text-[var(--lt-accent)]">{subLists.length}</span>}
                                                />
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                    {subLists.map((list) => (
                                                        <Link key={list.id} to={`/list/${list.id}`} className="lt-media-card group relative block h-44 overflow-hidden rounded-3xl border border-[var(--lt-border)] bg-[var(--lt-card-strong)] shadow-lg transition-transform duration-300 hover:scale-[1.02]">
                                                            <div className="absolute inset-0">
                                                                    {list.photoUrl ? (
                                                                        <ProgressiveImage
                                                                            src={list.photoUrl}
                                                                            alt={list.name}
                                                                            containerClassName="w-full h-full"
                                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                                            fallback={
                                                                                <div className="w-full h-full flex items-center justify-center bg-[var(--lt-card-strong)]">
                                                                                    <ListIcon className="w-10 h-10 text-[var(--lt-text-muted)]" />
                                                                                </div>
                                                                            }
                                                                        />
                                                                    ) : (
                                                                        <div className="w-full h-full flex items-center justify-center bg-[var(--lt-card-strong)]">
                                                                            <ListIcon className="w-10 h-10 text-[var(--lt-text-muted)]" />
                                                                        </div>
                                                                    )}
                                                            </div>
                                                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                                                                <span className="absolute top-2.5 left-2.5 z-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Minilista</span>
                                                            {list.itemCount ? <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-bold text-white">{list.itemCount} {list.itemCount === 1 ? 'lugar' : 'lugares'}</span> : null}
                                                            <div className="absolute inset-x-0 bottom-0 z-10 p-4">
                                                                <MarqueeText as="h3" text={list.name} className="font-display text-lg font-bold leading-tight text-white" />
                                                                {list.description && <p className="mt-0.5 line-clamp-1 text-xs text-gray-300">{list.description}</p>}
                                                                <span className="mt-1.5 inline-block text-xs font-bold text-white/85 group-hover:underline">Ver Minilista →</span>
                                                            </div>
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                );
                            })()}
                        </div>
                    )
                    }

                    {
                        activeTab === 'photos' && (
                            <div className="animate-fade-in">
                                {galleryItems.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3">
                                        {galleryItems.map((photo, idx) => (
                                            <div
                                                key={idx}
                                                onClick={() => {
                                                    setLightboxIndex(idx);
                                                    setIsLightboxOpen(true);
                                                }}
                                                className="lt-media-card aspect-square rounded-2xl overflow-hidden bg-[var(--lt-card-strong)] cursor-pointer group relative border border-[var(--lt-border)] hover:border-[var(--lt-accent-border)] transition-all"
                                            >
                                                <ProgressiveImage
                                                    src={photo.url}
                                                    alt="Lugar"
                                                    containerClassName="w-full h-full"
                                                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                                                    fallback={
                                                        <div className="w-full h-full flex items-center justify-center bg-gray-800">
                                                            <ImageIcon className="w-6 h-6 text-gray-600" />
                                                        </div>
                                                    }
                                                />
                                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                                    <div className="bg-black/50 backdrop-blur-sm p-2 rounded-full text-white">
                                                        <ZoomIn className="w-5 h-5" />
                                                    </div>
                                                </div>
                                                {photo.caption && (
                                                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 py-2">
                                                        <p className="text-[11px] text-white font-semibold line-clamp-2">{photo.caption}</p>
                                                    </div>
                                                )}
                                                {photo.source === 'place' && (
                                                    <span className="absolute left-2 top-2 rounded-full bg-[var(--lt-accent)] px-2 py-0.5 text-[9px] font-bold lt-on-accent shadow">
                                                        Lugar
                                                    </span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--lt-border-strong)] bg-[var(--lt-card)] px-6 py-10 text-center">
                                        <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--lt-accent-soft)] text-[var(--lt-accent)]">
                                            <ImageIcon className="h-6 w-6" />
                                        </span>
                                        <h3 className="text-sm font-bold text-[var(--lt-text)]">Sin fotos</h3>
                                        <p className="mt-1 text-xs text-[var(--lt-text-muted)]">Aún no hay fotos de este sitio.</p>
                                        <button
                                            onClick={handleOpenPhotoUpload}
                                            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl lt-on-accent text-sm font-bold"
                                            style={{ backgroundImage: 'var(--lt-accent-grad)' }}
                                        >
                                            <ImageIcon className="h-4 w-4" /> Subir fotos
                                        </button>
                                    </div>
                                )}
                            </div>
                        )
                    }

                    <Lightbox
                        isOpen={isLightboxOpen}
                        onClose={() => setIsLightboxOpen(false)}
                        images={galleryPhotos}
                        initialIndex={lightboxIndex}
                    />
                </div >
            </main>

            {isReservationOpen && reservationEmbedUrl && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) setIsReservationOpen(false);
                    }}
                >
                    <div className="flex h-[min(780px,92vh)] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[var(--lt-card-strong)] shadow-2xl">
                        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                            <div className="min-w-0">
                                <h3 className="truncate text-base font-black text-[var(--lt-text)]">Reserva mesa</h3>
                                <p className="text-xs text-[var(--lt-text-muted)]">{providerLabel(reservations?.provider)} · {place.name}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                {reservationFallbackUrl && reservationFallbackUrl !== reservationEmbedUrl && (
                                    <a
                                        href={reservationFallbackUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-bold text-[var(--lt-text)]"
                                    >
                                        <ExternalLink className="mr-1.5 h-4 w-4" />
                                        Abrir
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setIsReservationOpen(false)}
                                    className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-[var(--lt-text)]"
                                    aria-label="Cerrar reservas"
                                >
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                        <iframe
                            src={reservationEmbedUrl}
                            title={`Reservas en ${place.name}`}
                            className="h-full w-full flex-1 bg-white"
                            loading="lazy"
                            referrerPolicy="strict-origin-when-cross-origin"
                            sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-top-navigation-by-user-activation"
                            onError={openReservationFallback}
                        />
                    </div>
                </div>
            )}

            <SaveToArchiveModal
                isOpen={isSaveModalOpen}
                onClose={() => setIsSaveModalOpen(false)}
                item={{
                    itemId: place.placeId,
                    placeId: place.placeId,
                    type: 'place',
                    name: place.name,
                    subtitle: place.address,
                    route: `/place/${place.placeId}`,
                    photoUrl: place.photoUrl || undefined
                }}
            />

            <PlacePhotoUploadModal
                isOpen={isPlacePhotoUploadOpen}
                placeId={place.placeId}
                placeName={place.name}
                user={user}
                onClose={() => setIsPlacePhotoUploadOpen(false)}
                onUploaded={() => {
                    refresh();
                    setActiveTab('photos');
                }}
            />

            <BusinessClaimModal
                isOpen={isBusinessClaimOpen}
                user={user}
                placeId={place.placeId}
                placeName={place.name}
                placeAddress={place.address}
                onClose={() => setIsBusinessClaimOpen(false)}
                onCreated={(claim) => {
                    setBusinessClaims((prev) => [{ ...claim, userId: user?.uid || '', proofs: claim.proofs || [] } as BusinessClaim, ...prev]);
                }}
            />

            {/* Review Creation Flow */}
            {/* Direct access to Form - internal list selection if needed */}
            {
                isFlowOpen && (
                    <AddReviewForm
                        listId={selectedListId}
                        onListChange={setSelectedListId}
                        prefillPlaceId={place.placeId}
                        prefillItemName={selectedDishName || undefined}
                        editReviewId={editingReviewId || undefined}
                        lockList={false}
                        onClose={() => {
                            setIsFlowOpen(false);
                            setSelectedListId(null);
                            setSelectedDishName(null);
                            setEditingReviewId(null);
                        }}
                        onSuccess={() => {
                            setIsFlowOpen(false);
                            setSelectedListId(null);
                            setSelectedDishName(null);
                            // Maybe refresh reviews? Realtime updates handle it.
                            if (refresh) refresh();
                        }}
                        suggestedListIds={suggestedListIds}
                    />
                )
            }
            {/* Share Modal */}
            <ShareModal
                isOpen={isShareModalOpen}
                onClose={() => setIsShareModalOpen(false)}
                title={`Compartir ${place.name}`}
                place={place}
                inviteTarget={{
                    placeName: place.name,
                    placeId: place.placeId,
                    placeCity: place.city,
                    imageUrl: place.photoUrl,
                    googleMapsUrl: place.googleMapsUri,
                    lat: place.coords?.lat,
                    lng: place.coords?.lng,
                    score: place.avgScore > 0 ? place.avgScore : undefined,
                }}
                inviteDishOptions={summarizePlaceDishes(place.reviews).map(({ itemName, listId }) => ({ itemName, listId }))}
            />

            <ReportModal
                isOpen={showReportModal}
                onClose={() => setShowReportModal(false)}
                targetId={place.placeId}
                targetName={place.name}
                targetType="place"
            />

            {allergenGuideOpen && (
                <AllergenGuideModal
                    dishes={officialMenuItems.map((item) => ({ id: item.id, name: item.name, allergens: item.allergens }))}
                    initialSelected={userAllergens(prefs)}
                    onClose={() => setAllergenGuideOpen(false)}
                />
            )}
            {quickDish && placeId && (
                <DishQuickSheet placeId={placeId} dish={quickDish} reviews={place.reviews} aptFor={place.aptFor} onClose={() => setQuickDish(null)} />
            )}
        </div >
    );
};
