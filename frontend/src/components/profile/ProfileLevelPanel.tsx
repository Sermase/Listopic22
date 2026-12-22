import React from 'react';
import type { GamificationMetrics, LevelInfo } from '../../utils/gamification';
import { levelTitleFor, nextLevelTitle, XP_SOURCES } from '../../lib/levelTitles';
import { BadgeDisplay } from './BadgeDisplay';
import type { BadgeDateValue } from './BadgeInfoModal';

interface ProfileLevelPanelProps {
    levelInfo: LevelInfo;
    metrics: GamificationMetrics;
    earnedBadgeIds: string[];
    badgeDates?: Record<string, BadgeDateValue>;
    isOwnProfile: boolean;
}

/** Pestaña «Nivel» del perfil: en qué nivel está, qué falta, cómo se sube y las medallas. */
export const ProfileLevelPanel: React.FC<ProfileLevelPanelProps> = ({ levelInfo, metrics, earnedBadgeIds, badgeDates, isOwnProfile }) => {
    const title = levelTitleFor(levelInfo.level);
    const next = nextLevelTitle(levelInfo.level);
    const pct = Math.round(levelInfo.progressPercent);
    const counts = [
        { label: 'Reseñas', value: metrics.reviewsCount },
        { label: 'Con foto', value: metrics.photosCount },
        { label: 'Sitios', value: metrics.placeCount },
    ];

    return (
        <div className="lt-stagger space-y-4">
            <section className="lt-level-card relative overflow-hidden rounded-[1.75rem] border border-amber-400/25 bg-gradient-to-br from-[#24160b] via-[#3a210f] to-[#5f310d] p-5">
                <div className="flex items-center gap-4">
                    <div className="lt-pop relative flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-[1.5rem] border border-amber-300/40 bg-black/25 shadow-[0_16px_36px_rgba(245,158,11,0.25)]">
                        <span className="text-3xl leading-none" aria-hidden="true">{title.emoji}</span>
                        <span className="lt-level-value mt-1 text-sm font-black text-amber-100">Nivel {levelInfo.level}</span>
                    </div>
                    <div className="min-w-0">
                        <div className="lt-level-label text-[11px] font-black uppercase tracking-[0.25em] text-amber-100/70">
                            {isOwnProfile ? 'Eres' : 'Es'}
                        </div>
                        <div className="lt-level-value text-2xl font-black leading-tight text-white sm:text-3xl">{title.name}</div>
                        <div className="lt-level-label mt-0.5 text-sm text-amber-100/80">{levelInfo.xp} XP en total</div>
                    </div>
                </div>

                <div className="mt-5">
                    <div className="lt-level-label mb-1.5 flex items-center justify-between text-xs font-bold text-amber-100/80">
                        <span>Hacia el nivel {levelInfo.level + 1}</span>
                        <span className="tabular-nums">{levelInfo.xp - levelInfo.currentLevelBaseXp} / {levelInfo.nextLevelXp - levelInfo.currentLevelBaseXp} XP</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-black/30" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso de nivel">
                        <div className="lt-level-grow h-full rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 shadow-[0_0_12px_rgba(245,158,11,0.45)]" style={{ width: `${Math.max(3, pct)}%` }} />
                    </div>
                    <p className="lt-level-label mt-2 text-xs text-amber-100/75">
                        {isOwnProfile ? 'Te faltan' : 'Le faltan'} <b className="text-amber-100">{levelInfo.remainingXp} XP</b>
                        {next ? <> · en el nivel {next.from} {isOwnProfile ? 'serás' : 'será'} {next.emoji} {next.name}</> : null}
                    </p>
                </div>
            </section>

            <section className="grid grid-cols-3 gap-2">
                {counts.map((c) => (
                    <div key={c.label} className="rounded-2xl border border-white/10 bg-[var(--lt-card-strong)]/70 px-2 py-3 text-center">
                        <div className="text-2xl font-black tabular-nums text-[var(--lt-text)]">{c.value}</div>
                        <div className="mt-0.5 text-[11px] font-bold text-[var(--lt-text-muted)]">{c.label}</div>
                    </div>
                ))}
            </section>

            <details className="group rounded-2xl border border-white/10 bg-[var(--lt-card-strong)]/70 open:pb-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-black text-[var(--lt-text)] [&::-webkit-details-marker]:hidden">
                    <span>✨ ¿Cómo se sube de nivel?</span>
                    <span className="text-[var(--lt-text-muted)] transition-transform group-open:rotate-180">⌄</span>
                </summary>
                <ul className="grid grid-cols-2 gap-2 px-3">
                    {XP_SOURCES.map((s) => (
                        <li key={s.label} className="lt-rise flex items-center gap-2 rounded-xl bg-black/15 px-3 py-2 text-xs font-semibold text-[var(--lt-text-muted)]">
                            <span className="text-base" aria-hidden="true">{s.emoji}</span>
                            <span className="min-w-0 flex-1 truncate">{s.label}</span>
                            <b className="shrink-0 text-[var(--lt-accent)]">{'extra' in s ? '+' : ''}{'approx' in s ? '~' : ''}{s.xp} XP</b>
                        </li>
                    ))}
                </ul>
                <p className="px-4 pt-2 text-[11px] text-[var(--lt-text-muted)]">
                    El nivel es un adorno: no da más peso a tus notas en los rankings.
                </p>
            </details>

            <section>
                <h4 className="mb-3 flex items-center justify-between gap-3 text-base font-black text-[var(--lt-text)]">
                    🏅 Medallas
                    <span className="rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                        {earnedBadgeIds.length} ganadas
                    </span>
                </h4>
                <BadgeDisplay earnedBadgeIds={earnedBadgeIds} earnedDates={badgeDates} metrics={metrics} showLocked variant="detailed" />
            </section>
        </div>
    );
};
