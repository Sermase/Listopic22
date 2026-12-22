// Títulos por nivel: solo adorno para que el número diga algo. No dan nada extra.
export interface LevelTitle {
  from: number;
  emoji: string;
  name: string;
}

export const LEVEL_TITLES: LevelTitle[] = [
  { from: 1, emoji: '🌱', name: 'Recién llegado' },
  { from: 2, emoji: '🥄', name: 'Probador' },
  { from: 4, emoji: '🍷', name: 'Catador' },
  { from: 6, emoji: '👅', name: 'Paladar fino' },
  { from: 9, emoji: '🧑‍🍳', name: 'Gourmet' },
  { from: 13, emoji: '🎩', name: 'Sibarita' },
  { from: 18, emoji: '🏆', name: 'Leyenda' },
];

export const levelTitleFor = (level: number): LevelTitle => {
  let found = LEVEL_TITLES[0];
  for (const title of LEVEL_TITLES) if (level >= title.from) found = title;
  return found;
};

export const nextLevelTitle = (level: number): LevelTitle | null =>
  LEVEL_TITLES.find((title) => title.from > level) ?? null;

// Lo que suma XP (functions/modules/gamification.js, calculateXp). Si cambia allí, cambiar aquí.
export const XP_SOURCES = [
  { emoji: '📝', label: 'Cada reseña', xp: 10 },
  { emoji: '📸', label: 'Con foto', xp: 5, extra: true },
  { emoji: '🏆', label: 'Cada lista creada', xp: 20 },
  { emoji: '🏅', label: 'Cada medalla', xp: 50, approx: true },
] as const;
