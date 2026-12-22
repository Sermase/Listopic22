import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { AlertTriangle, Send, MapPin, AlertCircle, FileText, List, Users, ShieldCheck, Loader2 } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { Modal } from './ui/Modal';
import { Select, type SelectOption } from './ui/Select';
import { useAuthPrompt } from '../context/AuthPromptContext';

export type ReportTargetType = 'place' | 'review' | 'list' | 'group' | 'user' | 'other';

interface ReportModalProps {
    isOpen: boolean;
    onClose: () => void;
    targetId: string;
    targetName: string;
    targetType: ReportTargetType;
    targetOwnerId?: string;
    itemName?: string;
    /** Reseñas: el sitio, para que «ha cerrado» y «ya no lo sirven» vayan al sitio o al plato. */
    placeId?: string;
}

export const ReportModal: React.FC<ReportModalProps> = ({ isOpen, onClose, targetId, targetName, targetType, targetOwnerId, itemName, placeId }) => {
    const { user } = useAuth();
    const { openAuthPrompt } = useAuthPrompt();
    const { showToast } = useToast();
    const [issueType, setIssueType] = useState('inappropriate');
    const [description, setDescription] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [alreadyReported, setAlreadyReported] = useState(false);
    useBodyScrollLock(isOpen);

    // Anti-self-report: user cannot report their own content
    // Desde una reseña, «ha cerrado» y «ya no lo sirven» hablan del sitio o del plato,
    // no de la reseña: se reportan ahí (y así Developer puede marcarlo con un toque).
    const redirect = targetType === 'review' && placeId
        ? (issueType === 'place_closed'
            ? { targetId: placeId, targetName: itemName || targetName, targetType: 'place' as const, targetOwnerId: null, itemName: null }
            : issueType === 'item_not_available' || issueType === 'item_missing'
                ? { targetId: `${placeId}_${targetName}`, targetName, targetType: 'group' as const, targetOwnerId: null, itemName: itemName || null, issueType: 'item_not_available' }
                : null)
        : null;
    const isSelfReport = !redirect && !!user?.uid && !!targetOwnerId && user.uid === targetOwnerId;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!user?.uid) {
            onClose();
            openAuthPrompt('reportar contenido');
            return;
        }
        if (isSelfReport) {
            showToast({ message: 'No puedes reportar tu propio contenido.', variant: 'error' });
            return;
        }
        if (alreadyReported) {
            showToast({ message: 'Ya has reportado este contenido. Estamos revisándolo.', variant: 'info' });
            return;
        }

        setSubmitting(true);
        try {
            const submitReport = httpsCallable(functions, 'submitReport');
            const base = {
                targetId,
                targetName,
                targetType,
                targetOwnerId: targetOwnerId || null,
                itemName: itemName || null,
                issueType,
                description,
            };
            await submitReport({ ...base, ...(redirect || {}) });
            showToast({
                title: '✓ Reporte enviado',
                message: 'Gracias por ayudar a mejorar la comunidad. Lo revisaremos pronto.',
                variant: 'success',
                durationMs: 4000,
            });
            setDescription('');
            setIssueType('inappropriate');
            onClose();
        } catch (error) {
            console.error('Report submission error:', error);
            if (error && typeof error === 'object' && 'code' in error && (error as { code?: unknown }).code === 'functions/already-exists') {
                setAlreadyReported(true);
                showToast({ message: 'Ya has reportado este contenido. Estamos revisándolo.', variant: 'info' });
                return;
            }
            showToast({ message: 'Error al enviar el reporte. Inténtalo de nuevo.', variant: 'error' });
        } finally {
            setSubmitting(false);
        }
    };

    const getIcon = () => {
        const cls = 'w-4 h-4 shrink-0';
        switch (targetType) {
            case 'place': return <MapPin className={`${cls} text-[var(--lt-accent)]`} />;
            case 'review': return <FileText className={`${cls} text-pink-400`} />;
            case 'list': return <List className={`${cls} text-emerald-400`} />;
            case 'group': return <Users className={`${cls} text-amber-400`} />;
            case 'user': return <Users className={`${cls} text-rose-400`} />;
            default: return <AlertCircle className={`${cls} text-gray-400`} />;
        }
    };

    const getTypeLabel = () => {
        switch (targetType) {
            case 'place': return 'Sitio';
            case 'review': return 'Reseña';
            case 'list': return 'Lista';
            case 'group': return 'Grupo';
            case 'user': return 'Usuario';
            default: return 'Contenido';
        }
    };

    const isDisabled = submitting || alreadyReported || isSelfReport;

    const reasons: SelectOption[] = [
        { value: 'inappropriate', label: 'Contenido inapropiado u ofensivo' },
        { value: 'child_safety', label: 'Seguridad infantil' },
        { value: 'spam', label: 'Spam o publicidad' },
        { value: 'fake', label: 'Información falsa o engañosa' },
        ...((targetType === 'place' || targetType === 'review') ? [
            { value: 'place_closed', label: 'El sitio ha cerrado' },
            { value: 'item_missing', label: targetType === 'review' ? 'Ya no sirven este plato' : 'El plato ya no existe' },
            { value: 'duplicate', label: 'Sitio duplicado' },
        ] : []),
        ...(targetType === 'group' ? [
            { value: 'item_not_available', label: 'Ya no sirven este plato' },
            { value: 'place_closed', label: 'El sitio ha cerrado' },
            { value: 'incorrect_info', label: 'Información incorrecta del plato' },
            { value: 'wrong_place', label: 'El plato está en otro sitio' },
        ] : []),
        ...(targetType === 'user' ? [
            { value: 'harassment', label: 'Acoso o intimidación' },
            { value: 'impersonation', label: 'Suplantación de identidad' },
        ] : []),
        { value: 'other', label: 'Otro motivo' },
    ];

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            className="sm:max-w-md"
            title={
                <span className="flex items-center gap-2.5">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--lt-danger-soft)]"><AlertTriangle className="h-4 w-4 text-[var(--lt-danger)]" /></span>
                    Reportar {getTypeLabel().toLowerCase()}
                </span>
            }
            footer={
                <button
                    type="submit"
                    form="report-form"
                    disabled={isDisabled}
                    className="lt-press flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--lt-danger)] py-3.5 font-bold text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Enviando…</> : <><Send className="h-4 w-4" /> Enviar</>}
                </button>
            }
        >
            <p className="mb-4 text-sm text-[var(--lt-text-muted)]">Ayúdanos a mantener la comunidad segura. Lo revisa el equipo de Listopic.</p>

            {isSelfReport && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--lt-warning)]/30 bg-[var(--lt-warning-soft)] p-3">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--lt-warning)]" />
                    <p className="text-sm text-[var(--lt-text)]">No puedes reportar tu propio contenido.</p>
                </div>
            )}
            {alreadyReported && !isSelfReport && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-[var(--lt-accent-border)] bg-[var(--lt-accent-soft)] p-3">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--lt-accent)]" />
                    <p className="text-sm text-[var(--lt-accent)]">Ya lo has reportado. El equipo lo está revisando.</p>
                </div>
            )}

            <div className="mb-5 flex items-center gap-3 rounded-2xl border border-[var(--lt-border)] bg-[var(--lt-glass)] p-3">
                {getIcon()}
                <div className="min-w-0">
                    <p className="line-clamp-1 text-sm font-bold text-[var(--lt-text)]">{targetName}</p>
                    {itemName && <p className="text-xs text-[var(--lt-text-muted)]">{itemName}</p>}
                </div>
            </div>

            <form id="report-form" onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <span className="mb-1.5 block text-[13px] font-bold text-[var(--lt-text)]">Motivo</span>
                    <Select value={issueType} onChange={setIssueType} options={reasons} title="Motivo" ariaLabel="Motivo" disabled={isDisabled} className="w-full px-4 py-3" />
                </div>
                <div>
                    <label htmlFor="report-details" className="mb-1.5 block text-[13px] font-bold text-[var(--lt-text)]">Detalles <span className="font-normal text-[var(--lt-text-muted)]">(opcional)</span></label>
                    <textarea
                        id="report-details"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Cuéntanos qué pasa…"
                        disabled={isDisabled}
                        className="h-24 w-full resize-none rounded-xl border border-[var(--lt-border)] bg-[var(--lt-card)] px-4 py-3 text-[var(--lt-text)] outline-none transition-colors focus:border-[var(--lt-accent-border)] disabled:opacity-40"
                    />
                </div>
            </form>
        </Modal>
    );
};
