import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { LevelInfo } from '../../utils/gamification';
import { levelTitleFor } from '../../lib/levelTitles';

interface LevelStripProps {
    levelInfo: LevelInfo;
    isOwnProfile: boolean;
    onClick: () => void;
}

/** Nivel del perfil en una tira: título, número y lo que falta. Se rellena de oro con el progreso. */
export const LevelStrip: React.FC<LevelStripProps> = ({ levelInfo, isOwnProfile, onClick }) => {
    const title = levelTitleFor(levelInfo.level);
    return (
        <button
            type="button"
            onClick={onClick}
            data-testid="profile-level"
            className="lt-level-card lt-press group relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-amber-400/35 bg-[#110804] px-3 py-2.5 text-left shadow-[0_14px_34px_rgba(245,158,11,0.14)] sm:px-4 sm:py-3"
        >
            <div
                className="lt-level-fill lt-level-grow pointer-events-none absolute inset-y-0 left-0"
                style={{
                    width: `${Math.max(4, levelInfo.progressPercent)}%`,
                    background: 'linear-gradient(90deg, hsla(28, 55%, 20%, .9), hsla(38, 65%, 34%, .95))',
                }}
            />
            <div className="relative z-10 flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border border-amber-300/40 bg-black/30">
                <span className="text-lg leading-none" aria-hidden="true">{title.emoji}</span>
                <span className="lt-level-value mt-0.5 text-[10px] font-black leading-none text-amber-100">{levelInfo.level}</span>
            </div>
            <div className="relative z-10 min-w-0 flex-1">
                <div className="lt-level-value truncate text-sm font-black text-white sm:text-base">
                    Nivel {levelInfo.level} · {title.name}
                </div>
                <div className="lt-level-label truncate text-[11px] font-semibold text-amber-100/85 sm:text-xs">
                    {levelInfo.xp} XP · {isOwnProfile ? 'te faltan' : 'le faltan'} {levelInfo.remainingXp} para el {levelInfo.level + 1}
                </div>
            </div>
            <ChevronRight className="lt-level-label relative z-10 h-4 w-4 shrink-0 text-amber-200/80 transition-transform group-hover:translate-x-0.5" />
        </button>
    );
};
