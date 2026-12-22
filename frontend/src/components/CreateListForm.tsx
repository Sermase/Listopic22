import { defaultRatedSubject, type RatedSubject } from '../lib/listNoun';
import { RatedSubjectPicker } from './list/RatedSubjectPicker';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { collection, addDoc, serverTimestamp, getDocs, Timestamp, doc, getDoc } from 'firebase/firestore';
import { dayToDate } from '../lib/contest';
import { db } from '../firebase';
import { useQueryClient } from '@tanstack/react-query';
import { Save, Loader, Image as ImageIcon, X, Smile } from 'lucide-react';
import { TagEmojiPicker, splitTagEmoji, buildTagString } from './TagEmojiPicker';
import { CriteriaBuilder, type Criterion } from './CriteriaBuilder';
import { type ListEntity } from '../hooks/useLists';
import { isInlineImage, uploadListCover } from '../lib/listCover';
import { orderedCriteriaEntries, weightsFromCriteria } from '../lib/criteria';
import { writeWithOptionalFields } from '../lib/optionalFields';
import { deriveScoringWeights } from '../lib/scoring';
import { categoryFixedTags, dietFixedTags, isDefaultVegetarian, tagKey, withCategoryTags } from '../lib/categoryTags';

type CriteriaDefinitionValue = {
    type?: string;
    label?: string;
    min?: number;
    max?: number;
    labelMin?: string;
    labelMax?: string;
    ponderable?: boolean;
    step?: number;
    order?: number;
};

type CriteriaDefinitionMap = Record<string, CriteriaDefinitionValue>;

interface CategoryDoc {
    id: string;
    name?: string;
    'fixed-tags'?: string[];
    defaultCriteria?: CriteriaDefinitionMap;
}

const isSliderCriterion = (value: unknown): value is CriteriaDefinitionValue => {
    return Boolean(value && typeof value === 'object' && (value as CriteriaDefinitionValue).type === 'slider');
};

interface CreateListFormProps {
    parentListId?: string; // If creating a sublist
    parentListName?: string; // Name of parent list for display
    parentListImage?: string; // Image of parent list for display
    parentCriteria?: CriteriaDefinitionMap; // Criteria from parent list
    parentScoringWeights?: Record<string, number>; // Pesos de la madre (se heredan tal cual)
    parentIsPublic?: boolean; // Madre privada → la Minilista solo puede ser privada
    parentTags?: string[]; // Tags from parent list
    /** La Minilista hereda la categoría de su madre (sin elegirla otra vez). */
    parentCategoryId?: string;
    /** …y lo que se valora (sitio entero o algo del sitio). */
    parentRatedSubject?: RatedSubject;
    initialData?: Partial<ListEntity>; // For editing in the future
    onSuccess: (newListId: string, options?: { contest: boolean }) => void;
    onCancel: () => void;
}

export const CreateListForm: React.FC<CreateListFormProps> = ({ parentListId, parentListName, parentListImage, parentCriteria, parentScoringWeights, parentIsPublic = true, parentTags, parentCategoryId, parentRatedSubject, initialData, onSuccess, onCancel }) => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const queryClient = useQueryClient();

    // State
    const [name, setName] = useState(initialData?.name || '');
    const [description, setDescription] = useState(initialData?.description || '');
    // Una Minilista nunca es más pública que su madre (también lo exigen las reglas).
    const publicLocked = Boolean(parentListId) && !parentIsPublic;
    const [isPublic, setIsPublic] = useState(publicLocked ? false : (initialData?.isPublic ?? true));
    const [publicAccess, setPublicAccess] = useState<'reader' | 'writer'>(initialData?.publicAccess || 'reader');
    // We construct the categoryId if needed, but for now let's just use empty or what's passed
    // NOTE: In the original page, categoryId helps prefill tags/criteria.
    const [categoryId, setCategoryId] = useState('');
    const [categories, setCategories] = useState<CategoryDoc[]>([]);
    // «¿Qué se valora aquí?»: null = lo que diga la categoría (Hmm... → algo del sitio; el resto → el sitio).
    const [ratedSubjectChoice, setRatedSubjectChoice] = useState<RatedSubject | null>(null);
    const ratedSubject: RatedSubject = parentListId
        ? (parentRatedSubject ?? defaultRatedSubject(parentCategoryId))
        : (ratedSubjectChoice ?? defaultRatedSubject(categoryId));
    // Modo concurso (solo Minilistas): se despliegan las fechas; los aspirantes van después en su ventana.
    const [contestOn, setContestOn] = useState(false);
    const [contestStart, setContestStart] = useState('');
    const [contestEnd, setContestEnd] = useState('');

    // Image
    const [imagePreview, setImagePreview] = useState<string | null>(initialData?.photoUrl || initialData?.mainImageUrl || null);
    // Archivo elegido: se sube a Storage tras crear la lista (nunca en base64 en el documento).
    const [imageFile, setImageFile] = useState<File | null>(null);

    // Advanced
    // Advanced
    const [criteria, setCriteria] = useState<Criterion[]>(() => {
        if (parentCriteria) {
            // Convert parent map to array
            const inherited: Criterion[] = [];
            orderedCriteriaEntries(parentCriteria).forEach(([key, val]) => {
                if (isSliderCriterion(val)) {
                    inherited.push({
                        id: key,
                        label: val.label || key,
                        minLabel: val.labelMin || 'Malo',
                        maxLabel: val.labelMax || 'Excelente',
                        isPonderable: val.ponderable !== false,
                        weight: typeof parentScoringWeights?.[key] === 'number' ? parentScoringWeights[key] : undefined,
                        step: val.step ?? 0.5
                    });
                }
            });
            return inherited;
        }
        return [
            { id: 'calidad', label: 'Calidad General', minLabel: 'Malo', maxLabel: 'Excelente', isPonderable: true }
        ];
    });

    // Calculate locked IDs
    const lockedCriteriaIds = useMemo(() => {
        return parentCriteria ? Object.keys(parentCriteria) : [];
    }, [parentCriteria]);

    const [customTags, setCustomTags] = useState<string[]>(initialData?.availableTags || []);
    const [tagIcon, setTagIcon] = useState('');
    const [showTagEmojiPicker, setShowTagEmojiPicker] = useState(false);
    const [fixedTags] = useState<string[]>(parentTags || initialData?.fixedTags || []);
    const [tagInput, setTagInput] = useState('');

    const [loading, setLoading] = useState(false);

    // Fetch Categories
    useEffect(() => {
        const fetchCategories = async () => {
            try {
                const snapshot = await getDocs(collection(db, 'categories'));
                if (!snapshot.empty) {
                    setCategories(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as CategoryDoc)));
                }
            } catch (e) {
                console.error("Error fetching categories", e);
            }
        };
        fetchCategories();
    }, []);

    // Handle Category Selection -> Prefill defaults
    useEffect(() => {
        if (!categoryId) return;
        const selectedCat = categories.find(c => c.id === categoryId);
        if (selectedCat) {
            // 1. Las etiquetas fijas de la categoría van aparte (categoryTags) y no se quitan.

            // 2. Prefill Criteria
            if (selectedCat.defaultCriteria) {
                const newCriteria: Criterion[] = [];
                orderedCriteriaEntries(selectedCat.defaultCriteria).forEach(([key, val]) => {
                    // Skip 'like'/'dislike' non-slider keys if present
                    if (isSliderCriterion(val)) {
                        newCriteria.push({
                            id: key,
                            label: val.label || key,
                            minLabel: val.labelMin || 'Mina',
                            maxLabel: val.labelMax || 'Max',
                            isPonderable: val.ponderable !== false // default true
                        });
                    }
                });
                if (newCriteria.length > 0) {
                    setCriteria(newCriteria);
                }
            }
        }
    }, [categoryId, categories]);

    // Fijas de la categoría (en «Hmm...»: Vegetariano, Sin gluten…): siempre en la lista.
    const categoryTags = useMemo(
        () => categoryFixedTags(categories.find(c => c.id === categoryId)),
        [categories, categoryId],
    );
    // «Casi todo es vegetariano» (tortillas, bravas, tartas…): sin «Vegetariano», con «🥩 Lleva carne o pescado».
    const [vegetarianByDefault, setVegetarianByDefault] = useState(() => isDefaultVegetarian(initialData));
    const lockedTags = useMemo(() => {
        const merged = withCategoryTags(dietFixedTags(categoryTags, vegetarianByDefault), fixedTags);
        return vegetarianByDefault ? merged.filter((tag) => !tagKey(tag).includes('vegetarian')) : merged;
    }, [categoryTags, fixedTags, vegetarianByDefault]);
    const lockedTagKeys = useMemo(() => new Set(lockedTags.map(tagKey)), [lockedTags]);

    // Image Handlers
    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setImagePreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    // Tag Handlers
    const addTag = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && tagInput.trim()) {
            e.preventDefault();
            const val = buildTagString(tagIcon, tagInput);
            if (val && !customTags.includes(val) && !lockedTagKeys.has(tagKey(val))) {
                setCustomTags([...customTags, val]);
            }
            setTagInput('');
            setTagIcon('');
        }
    };

    const commitAddTag = () => {
        const val = buildTagString(tagIcon, tagInput);
        if (val && !customTags.includes(val) && !lockedTagKeys.has(tagKey(val))) {
            setCustomTags([...customTags, val]);
        }
        setTagInput('');
        setTagIcon('');
    };

    const removeTag = (tag: string) => {
        setCustomTags(customTags.filter(t => t !== tag));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user) return;
        const contestStartsAt = parentListId && contestOn && contestStart ? dayToDate(contestStart, 'start') : null;
        const contestEndsAt = parentListId && contestOn && contestEnd ? dayToDate(contestEnd, 'end') : null;
        if (contestStartsAt && contestEndsAt && contestStartsAt > contestEndsAt) {
            showToast({ variant: 'error', message: 'La fecha de fin del concurso va antes que la de inicio.' });
            return;
        }
        setLoading(true);

        try {
            // La vista previa puede ser base64: solo se guarda una URL real.
            const finalPhotoUrl = imagePreview && !isInlineImage(imagePreview) ? imagePreview : '';

            // Transform criteria array back to Map/Object for DB. Una Minilista hereda
            // SIEMPRE todos los criterios de su madre (también los de otros tipos).
            const criteriaDefinitionMap: CriteriaDefinitionMap = { ...(parentCriteria || {}) };
            criteria.forEach((c, index) => {
                criteriaDefinitionMap[c.id] = {
                    order: index,
                    type: 'slider',
                    label: c.label,
                    min: 0,
                    max: 10,
                    step: c.step ?? 0.5,
                    labelMin: c.minLabel,
                    labelMax: c.maxLabel,
                    ponderable: c.isPonderable
                };
            });

            const finalListTags = withCategoryTags(lockedTags, vegetarianByDefault ? customTags.filter((tag) => !tagKey(tag).includes('vegetarian')) : customTags);

            // Legacy Structure Match
            const authorUsername = await getDoc(doc(db, 'users', user.uid)).then((s) => { const u = s.data()?.username; return typeof u === 'string' && u.trim() ? u.trim() : null; }).catch(() => null);
            const newListData = {
                name,
                description,
                categoryId: categoryId || (parentListId ? parentCategoryId || '' : ''), // "comida_hmm" etc
                userId: user.uid,
                isPublic,
                visibility: isPublic ? 'public' : 'private',
                publicAccess: isPublic ? publicAccess : 'reader', // Reset to reader if private just in case
                parentListId: parentListId || null,

                // Fields expected by new UI / legacy UI
                authorName: authorUsername || user.displayName || 'Anónimo',
                mainImageUrl: finalPhotoUrl, // Legacy name "mainImageUrl", new might use "photoUrl" - let's save both or align
                photoUrl: finalPhotoUrl,

                criteriaDefinition: criteriaDefinitionMap,
                availableTags: finalListTags, // Combined tags
                fixedTags: lockedTags,

                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),

                // Counters
                itemCount: 0,
                groupedItemsCount: 0,
                viewCount: 0,
                likes: 0,
                followersCount: 0,
                commentsCount: 0,
                reviewCount: 0,
                averageRating: 0, // Initial average

                // New fields for schema alignment
                criteriaAverages: {},
                criteriaAveragesUpdatedAt: serverTimestamp(),
                reactions: {},
                ...(parentListId && contestOn ? {
                    contest: {
                        closed: true,
                        startsAt: contestStartsAt ? Timestamp.fromDate(contestStartsAt) : null,
                        endsAt: contestEndsAt ? Timestamp.fromDate(contestEndsAt) : null,
                    },
                    candidates: [],
                    candidateKeys: [],
                } : {}),
            };

            // scoringWeights: el peso elegido (×0–×3); los heredados, iguales que en la madre.
            const scoringWeights = {
                ...deriveScoringWeights(criteriaDefinitionMap, weightsFromCriteria(criteria)),
                ...(parentCriteria ? deriveScoringWeights(parentCriteria, parentScoringWeights ?? null) : {}),
            };
            const docRef = await writeWithOptionalFields((includeWeights) => addDoc(
                collection(db, 'lists'),
                includeWeights ? { ...newListData, scoringWeights, defaultDiet: vegetarianByDefault ? 'vegetarian' : 'none', ratedSubject } : newListData,
            ));

            if (imageFile) {
                try {
                    await uploadListCover(docRef.id, imageFile);
                } catch (coverError) {
                    console.error('Error uploading list cover:', coverError);
                    showToast({ variant: 'error', message: 'La lista se creó, pero no se pudo subir la portada. Puedes añadirla al editarla.' });
                }
            }

            // El contador de listas del usuario lo mantiene Cloud Functions
            // (updateUserStatsOnListChange).

            queryClient.invalidateQueries({ queryKey: ['lists'] });
            showToast({
                variant: 'success',
                title: parentListId ? 'Minilista creada' : 'Lista creada',
                message: parentListId
                    ? 'Tu minilista ya está lista para recibir comparaciones finas.'
                    : 'Lista publicada. El orden acaba de ganar otra batalla.',
            });
            onSuccess(docRef.id, { contest: Boolean(parentListId && contestOn) });
        } catch (error) {
            console.error("Error creating list:", error);
            showToast({
                variant: 'error',
                title: 'No se pudo crear la lista',
                message: 'No conseguimos guardar la lista. Prueba otra vez en un momento.',
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="lt-stagger space-y-6">
            {/* Basic Info */}
            {parentListId && parentListName ? (
                <div className="flex items-center gap-4 mb-2">
                    <div className="w-12 h-12 rounded-lg overflow-hidden border border-white/10 shrink-0">
                        {parentListImage ? (
                            <img src={parentListImage} className="w-full h-full object-cover opacity-80" alt={parentListName} />
                        ) : (
                            <div className="w-full h-full bg-[var(--lt-accent-soft)] flex items-center justify-center text-[var(--lt-accent)] font-bold text-xs">
                                {parentListName[0]}
                            </div>
                        )}
                    </div>
                    <div>
                        <h2 className="text-xl font-bold font-display text-white">Nueva Minilista</h2>
                        <p className="text-gray-400 text-sm">Basada en <span className="text-[var(--lt-accent)]">{parentListName}</span></p>
                    </div>
                </div>
            ) : null}

            <div className="glass-card p-6 space-y-6">
                {!parentListId && <h2 className="text-xl font-bold text-white mb-4">Información Básica</h2>}

                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Nombre de la Lista</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--lt-accent-border)]"
                        placeholder={parentListId ? "Ej: Sushi (Minilista)" : "Ej: Mejores Ramen de Madrid"}
                        required
                    />
                </div>

                {!parentListId && (
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Categoría</label>
                    <select
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--lt-accent-border)]"
                        required={!parentListId} // Maybe optional for sublists? But let's keep it required for consistency
                    >
                        <option value="">Selecciona una categoría</option>
                        {categories.map(cat => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                    </select>
                </div>
                )}

                {!parentListId && categoryId && (
                    <RatedSubjectPicker value={ratedSubject} onChange={setRatedSubjectChoice} />
                )}

                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Descripción</label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--lt-accent-border)] min-h-[100px]"
                        placeholder="¿De qué trata esta lista?"
                    />
                </div>

                {/* Image Upload */}
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Portada de la Lista</label>
                    <div className="border-2 border-dashed border-white/10 rounded-xl p-6 text-center hover:bg-white/5 transition-colors relative group">
                        {imagePreview ? (
                            <div className="relative h-48 w-full rounded-lg overflow-hidden">
                                <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                                <button
                                    type="button"
                                    aria-label="Eliminar imagen"
                                    onClick={() => { setImagePreview(null); }}
                                    className="absolute top-2 right-2 p-1 bg-black/50 rounded-full text-white hover:bg-red-500 transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        ) : (
                            <>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageChange}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                                <ImageIcon className="w-12 h-12 text-gray-600 mx-auto mb-3 group-hover:text-[var(--lt-accent)] transition-colors" />
                                <p className="text-gray-400 text-sm">Arrastra una imagen o haz clic para subir</p>
                                <p className="text-gray-600 text-xs mt-1">PNG, JPG hasta 5MB</p>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* Criteria & Tags */}
            <div className="glass-card p-6 space-y-8">
                {/* Criteria Builder Component */}
                <CriteriaBuilder criteria={criteria} onChange={setCriteria} lockedIds={lockedCriteriaIds} />

                <div className="border-t border-white/5 pt-6"></div>

                {/* Tags */}
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-2.5">
                    <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--lt-text)]">🥔 Casi todo es vegetariano</span>
                        <span className="mt-0.5 block text-xs leading-snug text-[var(--lt-text-muted)]">Para tortillas, bravas, tartas de queso… Todo cuenta como vegetariano salvo lo marcado con 🥩. Si no lo activas, solo cuenta lo que lleve la etiqueta «Vegetariano».</span>
                    </span>
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--lt-accent)]" checked={vegetarianByDefault} onChange={(e) => setVegetarianByDefault(e.target.checked)} />
                </label>

                <div>
                    <h3 className="text-lg font-bold text-white mb-2">Etiquetas (Tags)</h3>
                    <p className="text-sm text-gray-400 mb-4">
                        Ayuda a otros a filtrar tu lista.
                        {categoryTags.length > 0 && (
                            <span className="text-[var(--lt-accent)] ml-1">Las de la categoría van siempre; añade las que quieras.</span>
                        )}
                    </p>

                    <div className="flex flex-wrap gap-2 mb-3">
                        {lockedTags.map(tag => (
                            <span key={`fixed-${tag}`} className="bg-gray-700/50 text-gray-300 px-3 py-1 rounded-full text-sm flex items-center gap-1 border border-white/5 cursor-not-allowed">
                                {tag}
                            </span>
                        ))}
                        {customTags.filter(tag => !lockedTagKeys.has(tagKey(tag))).map(tag => {
                            const { icon, label } = splitTagEmoji(tag);
                            return (
                                <span key={tag} className="bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] px-3 py-1 rounded-full text-sm flex items-center gap-1.5">
                                    {icon && <span>{icon}</span>}
                                    <span>{label || tag}</span>
                                    <button type="button" aria-label={`Eliminar etiqueta ${tag}`} onClick={() => removeTag(tag)} className="hover:text-white"><X className="w-3 h-3" /></button>
                                </span>
                            );
                        })}
                    </div>

                    <div className="relative flex gap-2">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => setShowTagEmojiPicker(p => !p)}
                                className="h-full px-3 bg-[var(--lt-bg)] border border-white/10 rounded-lg text-lg hover:bg-white/5 transition-colors flex items-center"
                                aria-label="Elegir icono para el tag"
                            >
                                {tagIcon || <Smile className="w-4 h-4 text-gray-500" />}
                            </button>
                            {showTagEmojiPicker && (
                                <TagEmojiPicker
                                    onSelect={e => { setTagIcon(e); setShowTagEmojiPicker(false); }}
                                    onClose={() => setShowTagEmojiPicker(false)}
                                />
                            )}
                        </div>
                        <input
                            type="text"
                            value={tagInput}
                            onChange={e => setTagInput(e.target.value)}
                            onKeyDown={addTag}
                            placeholder="Nombre del tag y Enter para añadir..."
                            className="flex-1 bg-[var(--lt-bg)] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--lt-accent-border)]"
                        />
                        {tagInput.trim() && (
                            <button
                                type="button"
                                onClick={commitAddTag}
                                className="px-4 py-3 bg-[var(--lt-accent)] hover:bg-[var(--lt-accent)] rounded-lg text-white text-sm font-bold transition-colors"
                            >
                                Añadir
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Visibility */}
            <div className="glass-card p-4 flex items-center gap-3">
                <input
                    type="checkbox"
                    id="isPublic"
                    checked={isPublic}
                    disabled={publicLocked}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="w-5 h-5 rounded border-gray-600 text-[var(--lt-accent)] focus:ring-[var(--lt-accent)] bg-[var(--lt-bg)] disabled:opacity-50"
                />
                <label htmlFor="isPublic" className="text-sm cursor-pointer">
                    <span className="block font-medium text-white">Lista Pública</span>
                    <span className="block text-xs text-gray-500">
                        {publicLocked
                            ? 'La Lista madre es privada: esta Minilista también lo será.'
                            : 'Visible en tu perfil y resultados de búsqueda.'}
                    </span>
                </label>
            </div>

            {/* Public Access Level */}
            {isPublic && (
                <div className="glass-card p-4 animate-fade-in">
                    <label className="block text-sm font-medium text-gray-400 mb-3">Permisos Públicos</label>
                    <div className="space-y-3">
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="radio"
                                name="publicAccess"
                                value="reader"
                                checked={publicAccess === 'reader'}
                                onChange={() => setPublicAccess('reader')}
                                className="w-4 h-4 text-[var(--lt-accent)] focus:ring-[var(--lt-accent)] bg-[var(--lt-bg)] border-gray-600"
                            />
                            <div>
                                <span className="block text-sm font-medium text-white">Solo Lectura</span>
                                <span className="block text-xs text-gray-500">Los visitantes pueden ver la lista pero solo tú (y editores) pueden añadir reseñas.</span>
                            </div>
                        </label>
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input
                                type="radio"
                                name="publicAccess"
                                value="writer"
                                checked={publicAccess === 'writer'}
                                onChange={() => setPublicAccess('writer')}
                                className="w-4 h-4 text-[var(--lt-accent)] focus:ring-[var(--lt-accent)] bg-[var(--lt-bg)] border-gray-600"
                            />
                            <div>
                                <span className="block text-sm font-medium text-white">Colaborativa (Escritura)</span>
                                <span className="block text-xs text-gray-500">Cualquier usuario puede añadir sus propias reseñas a esta lista.</span>
                            </div>
                        </label>
                    </div>
                </div>
            )}

            {parentListId && (
                <div className="glass-card p-5">
                    <label className="flex items-start gap-3 cursor-pointer">
                        <input type="checkbox" checked={contestOn} onChange={(e) => setContestOn(e.target.checked)} className="mt-1 w-4 h-4 accent-[var(--lt-accent)]" />
                        <span>
                            <span className="block text-sm font-bold text-white">🏆 Modo concurso</span>
                            <span className="block text-xs text-gray-400">Solo se valoran los aspirantes que apuntes, y solo entre las fechas.</span>
                        </span>
                    </label>
                    {contestOn && (
                        <div className="mt-4 grid grid-cols-2 gap-3">
                            <label className="text-xs text-gray-400">Desde
                                <input type="date" value={contestStart} onChange={(e) => setContestStart(e.target.value)} className="mt-1 w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-2 py-2 text-sm text-white" />
                            </label>
                            <label className="text-xs text-gray-400">Hasta (incluido)
                                <input type="date" value={contestEnd} onChange={(e) => setContestEnd(e.target.value)} className="mt-1 w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-2 py-2 text-sm text-white" />
                            </label>
                            <p className="col-span-2 text-[11px] text-gray-500">Al crearla se abre la ventana para apuntar los aspirantes (sitio + plato).</p>
                        </div>
                    )}
                </div>
            )}

            <div className="flex gap-4">
                <button
                    type="button"
                    onClick={onCancel}
                    className="btn-glass flex-1 py-4 text-base"
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={loading}
                    className="btn-primary lt-press w-full flex-1 py-4 text-base disabled:opacity-70 disabled:cursor-not-allowed"
                >
                    {loading ? <Loader className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {loading ? 'Guardando...' : parentListId ? 'Crear Minilista' : 'Guardar Lista'}
                </button>
            </div>
        </form>
    );
};
