import { listRatedSubject, type RatedSubject } from '../lib/listNoun';
import { RatedSubjectPicker } from './list/RatedSubjectPicker';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useUserProfile } from '../hooks/useUserProfile';
import {
    doc,
    getDoc,
    updateDoc,
    deleteDoc,
    collection,
    query,
    where,
    getDocs,
    writeBatch,
    type DocumentData,
    type DocumentReference,
    type QueryDocumentSnapshot,
    type QuerySnapshot
} from 'firebase/firestore';
import { db } from '../firebase';
import { useQueryClient } from '@tanstack/react-query';
import { Save, Loader, X, Smile, Scale } from 'lucide-react';
import { CriteriaBuilder, type Criterion } from './CriteriaBuilder';
import { CriteriaMigrationModal } from './CriteriaMigrationModal';
import { ListCoverField } from './ListCoverField';
import { TagEmojiPicker, splitTagEmoji, buildTagString } from './TagEmojiPicker';
import { useToast } from '../context/ToastContext';
import { useConfirm } from '../context/ConfirmContext';
import { orderedCriteriaEntries, weightsFromCriteria } from '../lib/criteria';
import { deriveScoringWeights } from '../lib/scoring';
import { isPermissionDeniedError, writeWithOptionalFields } from '../lib/optionalFields';
import { listVisibility, syncListReviewVisibility } from '../lib/reviewVisibility';
import { dietFixedTags, isDefaultVegetarian, listTagsWithDiet, lockedCategoryTags } from '../lib/categoryTags';
import { CategoryService } from '../services/CategoryService';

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

interface EditableListData {
    userId?: string;
    name?: string;
    description?: string;
    isPublic?: boolean;
    publicAccess?: 'reader' | 'writer';
    parentListId?: string | null;
    availableTags?: string[];
    categoryId?: string;
    criteriaDefinition?: CriteriaDefinitionMap;
    reviewCount?: number;
    scoringWeights?: Record<string, number>;
    defaultDiet?: 'vegetarian' | 'none';
    ratedSubject?: RatedSubject;
}

interface EditListFormProps {
    listId: string;
    onSuccess: () => void;
    onCancel: () => void;
    onDeleted?: () => void;
    formId?: string;
    onSavingChange?: (saving: boolean) => void;
}

export const EditListForm: React.FC<EditListFormProps> = ({ listId, onSuccess, onCancel, onDeleted, formId, onSavingChange }) => {
    const { user } = useAuth();
    const { showToast } = useToast();
    const confirm = useConfirm();
    const queryClient = useQueryClient();
    const { profile, loading: loadingProfile } = useUserProfile(user?.uid);

    const isJefe = Boolean(profile && (
        (Array.isArray(profile.userType) && profile.userType.includes('jefe')) ||
        profile.userType === 'jefe'
    ));

    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [isPublic, setIsPublic] = useState(true);
    // Minilista de madre privada: solo puede ser privada (también lo exigen las reglas).
    const [parentIsPublic, setParentIsPublic] = useState(true);
    const [initiallyPublic, setInitiallyPublic] = useState(true);
    const [publicAccess, setPublicAccess] = useState<'reader' | 'writer'>('reader');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [parentListId, setParentListId] = useState<string | null>(null);
    const [coverUrl, setCoverUrl] = useState<string | null>(null);

    const [criteria, setCriteria] = useState<Criterion[]>([]);
    const [customTags, setCustomTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState('');
    const [tagIcon, setTagIcon] = useState('');
    const [showTagEmojiPicker, setShowTagEmojiPicker] = useState(false);
    const [editingTag, setEditingTag] = useState<string | null>(null);
    const [editingTagLabel, setEditingTagLabel] = useState('');
    const [editingTagIcon, setEditingTagIcon] = useState('');
    const [showEditEmojiPicker, setShowEditEmojiPicker] = useState(false);
    const [tagRenames, setTagRenames] = useState<Map<string, string>>(new Map());
    const [inheritedCriteriaIds, setInheritedCriteriaIds] = useState<string[]>([]);
    // Con reseñas, los criterios existentes no se quitan ni cambian de peso.
    const [scoringLockedIds, setScoringLockedIds] = useState<string[]>([]);
    const [existingWeights, setExistingWeights] = useState<Record<string, number> | null>(null);
    // Criterios de otro tipo (no deslizador): se conservan tal cual al guardar.
    const [preservedCriteria, setPreservedCriteria] = useState<CriteriaDefinitionMap>({});
    const [inheritedTags, setInheritedTags] = useState<string[]>([]);
    // Fijas de la categoría (Vegetariano, Sin gluten… en «Hmm...»): no se quitan ni se renombran.
    const [categoryLockedTags, setCategoryLockedTags] = useState<string[]>([]);
    const [categoryTags, setCategoryTags] = useState<string[]>([]);
    const [vegetarianByDefault, setVegetarianByDefault] = useState(false);
    const [ratedSubject, setRatedSubject] = useState<RatedSubject>('item');
    const [hasReviews, setHasReviews] = useState(false);
    // Al cambiar la dieta por defecto, las fijas cambian («Vegetariano» ↔ «Lleva carne o pescado»).
    const changeVegetarianByDefault = (on: boolean) => {
        setVegetarianByDefault(on);
        setCustomTags((prev) => listTagsWithDiet(categoryTags, prev.filter((tag) => !categoryLockedTags.includes(tag)), on));
        setCategoryLockedTags(lockedCategoryTags(dietFixedTags(categoryTags, on), customTags));
    };
    const isLockedTag = (tag: string) => inheritedTags.includes(tag) || categoryLockedTags.includes(tag);
    const [showMigration, setShowMigration] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (loadingProfile) return; // wait for profile before checking permissions
        const fetchList = async () => {
            try {
                const docRef = doc(db, 'lists', listId);
                const docSnap = await getDoc(docRef);

                if (!docSnap.exists()) {
                    showToast({ variant: 'error', message: 'Lista no encontrada.' });
                    onCancel();
                    return;
                }

                const data = docSnap.data() as EditableListData;

                // Permission check: jefe can edit any list; for sublists owner can edit
                const isOwner = user && data.userId === user.uid;
                if (!isJefe && !isOwner) {
                    showToast({ variant: 'error', message: 'No tienes permiso para editar esta lista.' });
                    onCancel();
                    return;
                }

                setName(data.name || '');
                setDescription(data.description || '');
                const raw = data as unknown as Record<string, unknown>;
                setCoverUrl(['mainImageUrl', 'photoUrl', 'coverUrl', 'imageUrl'].map((k) => raw[k]).find((v): v is string => typeof v === 'string' && v.length > 0) || null);
                setIsPublic(data.isPublic !== false);
                setInitiallyPublic(data.isPublic !== false);
                setPublicAccess(data.publicAccess || 'reader');
                const pListId = data.parentListId || null;
                setParentListId(pListId);
                const fixedTags = await CategoryService.getFixedTags(data.categoryId);
                const vegDefault = isDefaultVegetarian(data);
                setCategoryTags(fixedTags);
                setVegetarianByDefault(vegDefault);
                setRatedSubject(listRatedSubject(data));
                setHasReviews((data.reviewCount ?? 0) > 0);
                setCustomTags(listTagsWithDiet(fixedTags, data.availableTags, vegDefault));
                setCategoryLockedTags(lockedCategoryTags(dietFixedTags(fixedTags, vegDefault), data.availableTags));

                if (pListId) {
                    try {
                        const parentSnap = await getDoc(doc(db, 'lists', pListId));
                        if (parentSnap.exists()) {
                            const parentData = parentSnap.data() as EditableListData;
                            const parentPublic = listVisibility(parentData) === 'public';
                            setParentIsPublic(parentPublic);
                            if (!parentPublic) setIsPublic(false);
                            if (parentData.availableTags) setInheritedTags(parentData.availableTags);
                            if (parentData.criteriaDefinition) setInheritedCriteriaIds(Object.keys(parentData.criteriaDefinition));
                        }
                    } catch (err) {
                        // Sin permiso para leer la madre = la madre es privada (solo
                        // se leen libremente las públicas): la Minilista, como máximo privada.
                        if (isPermissionDeniedError(err)) {
                            setParentIsPublic(false);
                            setIsPublic(false);
                        } else {
                            console.warn('Failed to fetch parent list', err);
                        }
                    }
                }

                if (data.criteriaDefinition) {
                    const loadedCriteria: Criterion[] = [];
                    const preserved: CriteriaDefinitionMap = {};
                    orderedCriteriaEntries(data.criteriaDefinition).forEach(([key, val]) => {
                        if (val.type && val.type !== 'slider') {
                            preserved[key] = val;
                        } else {
                            loadedCriteria.push({
                                id: key,
                                label: val.label || key,
                                minLabel: val.labelMin || 'Malo',
                                maxLabel: val.labelMax || 'Excelente',
                                // Si la lista ya tiene pesos, mandan ellos (ver lib/scoring).
                                isPonderable: typeof data.scoringWeights?.[key] === 'number'
                                    ? data.scoringWeights[key] > 0
                                    : val.ponderable !== false,
                                weight: typeof data.scoringWeights?.[key] === 'number' ? data.scoringWeights[key] : undefined,
                                step: val.step ?? 0.5
                            });
                        }
                    });
                    setCriteria(loadedCriteria);
                    setPreservedCriteria(preserved);
                    if ((data.reviewCount ?? 0) > 0) {
                        setScoringLockedIds(Object.keys(data.criteriaDefinition));
                        setExistingWeights(data.scoringWeights ?? null);
                    }
                }
            } catch (error) {
                console.error('Error fetching list:', error);
            } finally {
                setLoading(false);
            }
        };
        fetchList();
    }, [listId, loadingProfile, isJefe, onCancel, user, showToast, reloadKey]);

    const addTag = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && tagInput.trim()) {
            e.preventDefault();
            const val = buildTagString(tagIcon, tagInput);
            if (val && !customTags.includes(val)) setCustomTags([...customTags, val]);
            setTagInput('');
            setTagIcon('');
        }
    };

    const commitAddTag = () => {
        const val = buildTagString(tagIcon, tagInput);
        if (val && !customTags.includes(val)) setCustomTags([...customTags, val]);
        setTagInput('');
        setTagIcon('');
    };

    const removeTag = (tag: string) => {
        if (isLockedTag(tag)) return;
        setCustomTags(customTags.filter(t => t !== tag));
        setTagRenames(prev => { const m = new Map(prev); m.delete(tag); return m; });
    };

    const startEditTag = (tag: string) => {
        if (isLockedTag(tag)) return;
        const { icon, label } = splitTagEmoji(tag);
        setEditingTag(tag);
        setEditingTagIcon(icon);
        setEditingTagLabel(label);
    };

    const commitTagEdit = () => {
        if (!editingTag) return;
        const newVal = buildTagString(editingTagIcon, editingTagLabel);
        if (newVal && newVal !== editingTag && !customTags.includes(newVal)) {
            setCustomTags(customTags.map(t => t === editingTag ? newVal : t));
            setTagRenames(prev => {
                const m = new Map(prev);
                const originalKey = [...m.entries()].find(([, v]) => v === editingTag)?.[0] ?? editingTag;
                m.set(originalKey, newVal);
                return m;
            });
        }
        setEditingTag(null);
        setEditingTagLabel('');
        setEditingTagIcon('');
        setShowEditEmojiPicker(false);
    };

    const cancelTagEdit = () => {
        setEditingTag(null);
        setEditingTagLabel('');
        setEditingTagIcon('');
        setShowEditEmojiPicker(false);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        onSavingChange?.(true);

        // Flush any tag text pending in the input
        let finalTags = customTags;
        if (tagInput.trim() && !customTags.includes(tagInput.trim())) {
            finalTags = [...customTags, tagInput.trim()];
            setCustomTags(finalTags);
            setTagInput('');
        }

        try {
            const docRef = doc(db, 'lists', listId);
            const newVisibility = isPublic ? 'public' : 'private';

            const criteriaDefinitionMap: CriteriaDefinitionMap = { ...preservedCriteria };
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

            // Pesos de la nota: ×1 lo que cuenta, ×0 lo que no. Con reseñas se
            // conservan los ya guardados (cambiarlos exige una migración).
            const scoringWeights = deriveScoringWeights(criteriaDefinitionMap, {
                ...weightsFromCriteria(criteria),
                ...(scoringLockedIds.length > 0 ? existingWeights ?? {} : {}),
            });
            await writeWithOptionalFields((includeWeights) => updateDoc(docRef, {
                name,
                description,
                isPublic,
                publicAccess: isPublic ? publicAccess : 'reader',
                visibility: newVisibility,
                criteriaDefinition: criteriaDefinitionMap,
                ...(includeWeights ? { scoringWeights, defaultDiet: vegetarianByDefault ? 'vegetarian' : 'none', ...(parentListId ? {} : { ratedSubject }) } : {}),
                availableTags: finalTags
            }));

            // Propagate tag renames to reviews
            if (tagRenames.size > 0) {
                const renameEntries = Array.from(tagRenames.entries());
                const safeQuery = async (load: () => Promise<QuerySnapshot<DocumentData>>) => {
                    try { return await load(); } catch { return null; }
                };

                const reviewSnapshots = await Promise.all([
                    // En una lista pública, las reglas solo dejan listar las públicas.
                    safeQuery(() => getDocs(isPublic
                        ? query(collection(db, 'lists', listId, 'reviews'), where('visibility', '==', 'public'))
                        : collection(db, 'lists', listId, 'reviews'))),
                    ...(parentListId ? [
                        safeQuery(() => getDocs(query(collection(db, 'lists', parentListId, 'reviews'), where('sublistId', '==', listId))))
                    ] : [])
                ]);

                const reviewDocs = new Map<string, QueryDocumentSnapshot<DocumentData>>();
                reviewSnapshots.forEach(snap => {
                    if (!snap) return;
                    snap.docs.forEach((d) => reviewDocs.set(d.ref.path, d));
                });

                const toUpdate: { ref: DocumentReference<DocumentData>; newTags: string[] }[] = [];
                reviewDocs.forEach((d) => {
                    const data = d.data();
                    const currentTags: string[] = data.tags || data.userTags || [];
                    const updated = [...currentTags];
                    let changed = false;
                    renameEntries.forEach(([oldTag, newTag]) => {
                        const idx = updated.indexOf(oldTag);
                        if (idx !== -1) { updated[idx] = newTag; changed = true; }
                    });
                    if (changed) toUpdate.push({ ref: d.ref, newTags: updated });
                });

                for (let i = 0; i < toUpdate.length; i += 450) {
                    const batch = writeBatch(db);
                    toUpdate.slice(i, i + 450).forEach(({ ref, newTags }) =>
                        batch.update(ref, { tags: newTags })
                    );
                    await batch.commit();
                }
            }

            // Las reseñas siguen la visibilidad de su lista (ver lib/reviewVisibility).
            await syncListReviewVisibility(listId, parentListId, newVisibility);

            queryClient.invalidateQueries({ queryKey: ['listDetails', listId] });
            queryClient.invalidateQueries({ queryKey: ['lists'] });
            queryClient.invalidateQueries({ queryKey: ['doc', 'lists', listId] });
            onSuccess();
        } catch (error) {
            console.error('Error updating list:', error);
            showToast({ variant: 'error', title: 'No se guardaron los cambios', message: 'Revisa tu conexión e inténtalo otra vez.' });
        } finally {
            setSaving(false);
            onSavingChange?.(false);
        }
    };

    const handleDelete = async () => {
        const confirmed = await confirm({
            title: '¿Eliminar esta lista?',
            message: 'Se elimina de forma permanente. Esta acción no se puede deshacer.',
            confirmLabel: 'Eliminar',
            destructive: true,
        });
        if (!confirmed) return;
        setSaving(true);
        try {
            await deleteDoc(doc(db, 'lists', listId));
            queryClient.invalidateQueries({ queryKey: ['listDetails', listId] });
            queryClient.invalidateQueries({ queryKey: ['lists'] });
            (onDeleted || onSuccess)();
        } catch (error) {
            console.error('Error deleting list:', error);
            showToast({ variant: 'error', message: 'No se pudo eliminar la lista.' });
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex justify-center py-12">
                <Loader className="w-8 h-8 text-[var(--lt-accent)] animate-spin" />
            </div>
        );
    }

    return (
        <form id={formId} onSubmit={handleSubmit} className="space-y-6">
            <div className="bg-[var(--lt-card-strong)] p-6 rounded-xl border border-white/10 shadow-xl space-y-6">
                {/* Name */}
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Nombre de la Lista</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--lt-accent-border)] transition-all"
                        required
                    />
                </div>

                {/* Description */}
                <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">Descripción</label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-[var(--lt-bg)] border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--lt-accent-border)] transition-all min-h-[100px]"
                    />
                </div>

                {!loading && (
                    <ListCoverField
                        key={coverUrl || 'sin-portada'}
                        listId={listId}
                        initialUrl={coverUrl}
                        onChanged={() => { void queryClient.invalidateQueries({ queryKey: ['listDetails', listId] }); void queryClient.invalidateQueries({ queryKey: ['doc', 'lists', listId] }); }}
                    />
                )}

                {/* Visibility */}
                <div className="flex items-center gap-3 p-4 bg-[var(--lt-bg)] rounded-lg border border-white/5">
                    <input
                        type="checkbox"
                        id={`isPublic-${listId}`}
                        checked={isPublic}
                        disabled={Boolean(parentListId) && !parentIsPublic}
                        onChange={(e) => setIsPublic(e.target.checked)}
                        className="w-5 h-5 rounded border-gray-600 text-[var(--lt-accent)] focus:ring-[var(--lt-accent)] bg-[var(--lt-card-strong)]"
                    />
                    <label htmlFor={`isPublic-${listId}`} className="text-sm cursor-pointer">
                        <span className="block font-medium text-white">Lista Pública</span>
                        <span className="block text-xs text-gray-500">
                            {parentListId && !parentIsPublic
                                ? 'La Lista madre es privada: esta Minilista también lo es.'
                                : !parentListId && initiallyPublic && !isPublic
                                    ? 'Al guardar, sus Minilistas también pasarán a privadas.'
                                    : 'Visible en el perfil y en búsqueda global.'}
                        </span>
                    </label>
                </div>

                {/* Public Access */}
                {isPublic && (
                    <div className="bg-[var(--lt-bg)] p-4 rounded-xl border border-white/5 space-y-3">
                        <label className="block text-sm font-medium text-gray-400">Permisos Públicos</label>
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input type="radio" name={`publicAccess-${listId}`} value="reader" checked={publicAccess === 'reader'} onChange={() => setPublicAccess('reader')}
                                className="w-4 h-4 text-[var(--lt-accent)] focus:ring-[var(--lt-accent)] bg-[var(--lt-bg)] border-gray-600" />
                            <div>
                                <span className="block text-sm font-medium text-white">Solo Lectura</span>
                                <span className="block text-xs text-gray-500">Los visitantes pueden ver pero solo editores añaden reseñas.</span>
                            </div>
                        </label>
                        <label className="flex items-center gap-3 cursor-pointer">
                            <input type="radio" name={`publicAccess-${listId}`} value="writer" checked={publicAccess === 'writer'} onChange={() => setPublicAccess('writer')}
                                className="w-4 h-4 text-[var(--lt-accent)] focus:ring-[var(--lt-accent)] bg-[var(--lt-bg)] border-gray-600" />
                            <div>
                                <span className="block text-sm font-medium text-white">Colaborativa (Escritura)</span>
                                <span className="block text-xs text-gray-500">Cualquier usuario puede añadir reseñas.</span>
                            </div>
                        </label>
                    </div>
                )}
            </div>

            {/* Criteria & Tags */}
            <div className="bg-[var(--lt-card-strong)] p-6 rounded-xl border border-white/10 shadow-xl space-y-8">
                <CriteriaBuilder criteria={criteria} onChange={setCriteria} lockedIds={inheritedCriteriaIds} scoringLockedIds={scoringLockedIds} />
                {scoringLockedIds.length > 0 && (parentListId ? (
                    <p className="text-xs text-gray-400">Los pesos de los criterios heredados se cambian en la Lista madre.</p>
                ) : (
                    <button
                        type="button"
                        onClick={() => setShowMigration(true)}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--lt-accent)] hover:underline"
                    >
                        <Scale className="w-4 h-4" /> Cambiar pesos o quitar criterios…
                    </button>
                ))}
                {showMigration && (
                    <CriteriaMigrationModal
                        isOpen
                        onClose={() => setShowMigration(false)}
                        listId={listId}
                        criteria={criteria.filter((c) => scoringLockedIds.includes(c.id)).map((c) => ({ id: c.id, label: c.label || c.id }))}
                        currentWeights={weightsFromCriteria(criteria.filter((c) => scoringLockedIds.includes(c.id)))}
                        canApply={isJefe}
                        onApplied={() => {
                            setShowMigration(false);
                            queryClient.invalidateQueries({ queryKey: ['listDetails', listId] });
                            queryClient.invalidateQueries({ queryKey: ['lists'] });
                            // Recarga criterios y pesos: evita volver a guardar los de antes.
                            setLoading(true);
                            setReloadKey((k) => k + 1);
                        }}
                    />
                )}

                <div className="border-t border-white/5 pt-6" />

                {!parentListId && (
                    <RatedSubjectPicker
                        value={ratedSubject}
                        onChange={setRatedSubject}
                        note={hasReviews ? 'Cambiarlo no toca las notas: solo cambia cómo se agrupan y a qué página lleva cada puesto.' : undefined}
                    />
                )}

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--lt-border)] bg-[var(--lt-glass)] px-3 py-2.5">
                    <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--lt-text)]">🥔 Casi todo es vegetariano</span>
                        <span className="mt-0.5 block text-xs leading-snug text-[var(--lt-text-muted)]">Para tortillas, tartas de queso… Se marca solo lo que lleva carne o pescado (🥩) y quien filtra por vegetariano ve el resto. El gluten nunca se da por hecho.</span>
                    </span>
                    <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--lt-accent)]" checked={vegetarianByDefault} onChange={(e) => changeVegetarianByDefault(e.target.checked)} />
                </label>

                <div>
                    <h3 className="text-lg font-bold text-white mb-2">Etiquetas</h3>
                    <p className="text-sm text-gray-400 mb-3">Define qué etiquetas estarán disponibles para clasificar las reseñas.</p>
                    <div className="flex flex-wrap gap-2 mb-3">
                        {customTags.map(tag => {
                            const isLocked = isLockedTag(tag);
                            const { icon, label } = splitTagEmoji(tag);
                            if (editingTag === tag) {
                                return (
                                    <span key={tag} className="relative flex items-center gap-1 bg-[var(--lt-accent-soft)] border border-[var(--lt-accent-border)] rounded-full px-2 py-0.5">
                                        <button
                                            type="button"
                                            onClick={() => setShowEditEmojiPicker(p => !p)}
                                            className="text-base w-6 h-6 flex items-center justify-center hover:bg-white/10 rounded-full transition-colors shrink-0"
                                            aria-label="Elegir icono"
                                        >
                                            {editingTagIcon || <Smile className="w-3.5 h-3.5 text-gray-400" />}
                                        </button>
                                        {showEditEmojiPicker && (
                                            <TagEmojiPicker
                                                onSelect={e => { setEditingTagIcon(e); setShowEditEmojiPicker(false); }}
                                                onClose={() => setShowEditEmojiPicker(false)}
                                            />
                                        )}
                                        <input
                                            autoFocus
                                            type="text"
                                            value={editingTagLabel}
                                            onChange={e => setEditingTagLabel(e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') { e.preventDefault(); commitTagEdit(); }
                                                if (e.key === 'Escape') cancelTagEdit();
                                            }}
                                            onBlur={commitTagEdit}
                                            className="bg-transparent text-white text-sm outline-none w-24"
                                        />
                                    </span>
                                );
                            }
                            return (
                                <span key={tag} className={`px-3 py-1 rounded-full text-sm flex items-center gap-1.5 ${isLocked ? 'bg-[var(--lt-accent-soft)] text-[var(--lt-accent)] border border-[var(--lt-accent-border)]' : 'bg-[var(--lt-accent-soft)] text-[var(--lt-accent)]'}`}>
                                    <button
                                        type="button"
                                        onClick={() => startEditTag(tag)}
                                        disabled={isLocked}
                                        className="flex items-center gap-1.5 disabled:cursor-default"
                                        aria-label={`Editar etiqueta ${tag}`}
                                    >
                                        {icon && <span>{icon}</span>}
                                        <span>{label || tag}</span>
                                    </button>
                                    {!isLocked && (
                                        <button type="button" aria-label={`Eliminar etiqueta ${tag}`} onClick={() => removeTag(tag)} className="hover:text-white"><X className="w-3 h-3" /></button>
                                    )}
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

            {/* Delete (siempre visible en el contenido) */}
            <div className="pt-4 border-t border-white/5 text-center">
                <button
                    type="button"
                    onClick={handleDelete}
                    disabled={saving}
                    className="text-red-400 text-sm hover:underline hover:text-red-300 transition-colors disabled:opacity-50"
                >
                    Eliminar lista permanentemente
                </button>
            </div>

            {/* Actions inline (solo cuando no hay formId externo) */}
            {!formId && (
                <div className="flex gap-4">
                    <button type="button" onClick={onCancel} className="btn-glass flex-1 py-4 text-base">
                        Cancelar
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="flex-1 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-bold rounded-xl shadow-lg transition-transform active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                    >
                        {saving ? <Loader className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                        {saving ? 'Guardando...' : 'Guardar Cambios'}
                    </button>
                </div>
            )}
        </form>
    );
};
