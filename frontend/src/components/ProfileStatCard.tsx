import React from 'react';

interface ProfileStatCardProps {
    label: string;
    value: number | string;
    accent?: 'default';
    onClick: () => void;
}

export const ProfileStatCard: React.FC<ProfileStatCardProps> = ({ label, value, onClick }) => (
    <button
        type="button"
        onClick={onClick}
        className="lt-stat-card lt-press group relative flex min-h-[68px] sm:min-h-[96px] min-w-0 flex-col items-center justify-center rounded-2xl border border-white/10 bg-[var(--lt-card-strong)]/80 px-1 py-2 text-center hover:border-[var(--lt-accent-border)] hover:bg-[var(--lt-card)] sm:px-3 sm:py-3"
    >
        <span className="text-lg font-black leading-none text-[var(--lt-text)] tabular-nums sm:text-2xl md:text-3xl">
            {value}
        </span>
        <span className="lt-stat-label mt-1.5 max-w-full truncate text-[11px] font-bold leading-tight text-gray-500 group-hover:text-gray-300 sm:text-xs sm:uppercase sm:tracking-[0.18em]">
            {label}
        </span>
    </button>
);
