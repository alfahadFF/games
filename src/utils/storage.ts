import { GameMeta, UserProgress } from '../types/game';

const STORAGE_KEY = 'alfa_games_progress_v2';
const SOUND_OPTIN_MIGRATION_KEY = 'alfa_sound_optin_reset_v2';

const DEFAULT_PROGRESS: UserProgress = {
  stats: {},
  favorites: [],
  recentIds: [],
  muted: true,
  coins: 0,
  dailyCompletedDates: [],
  dailyStreak: 0,
  timeChallengeWins: 0,
  aiChallengeWins: 0,
  brainBlitzWins: 0,
  bestBrainBlitzScore: 0,
  masteredRuleIds: [],
  badges: [],
  xp: 0,
  gameXp: {},
};

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_PROGRESS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const migratedSilent = window.localStorage.getItem(SOUND_OPTIN_MIGRATION_KEY) === '1';
    if (!migratedSilent) {
      window.localStorage.setItem(SOUND_OPTIN_MIGRATION_KEY, '1');
    }
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      stats: parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {},
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      recentIds: Array.isArray(parsed.recentIds) ? parsed.recentIds : [],
      // A saved boolean is an explicit user choice. Never overwrite it during
      // the one-time silent-default migration; only missing/corrupt data defaults
      // to muted. This preserves both an intentional mute and an intentional
      // unmute across reloads.
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : true,
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates)
        ? parsed.dailyCompletedDates
        : [],
      dailyStreak: typeof parsed.dailyStreak === 'number' ? parsed.dailyStreak : 0,
      timeChallengeWins: typeof parsed.timeChallengeWins === 'number' ? parsed.timeChallengeWins : 0,
      aiChallengeWins: typeof parsed.aiChallengeWins === 'number' ? parsed.aiChallengeWins : 0,
      brainBlitzWins: typeof parsed.brainBlitzWins === 'number' ? parsed.brainBlitzWins : 0,
      bestBrainBlitzScore:
        typeof parsed.bestBrainBlitzScore === 'number' ? parsed.bestBrainBlitzScore : 0,
      masteredRuleIds: Array.isArray(parsed.masteredRuleIds) ? parsed.masteredRuleIds : [],
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      gameXp: parsed.gameXp && typeof parsed.gameXp === 'object' ? parsed.gameXp : {},
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearProgress(): UserProgress {
  const fresh: UserProgress = {
    ...DEFAULT_PROGRESS,
    stats: {},
    favorites: [],
    recentIds: [],
    dailyCompletedDates: [],
    brainBlitzWins: 0,
    bestBrainBlitzScore: 0,
    masteredRuleIds: [],
    badges: [],
    xp: 0,
    gameXp: {},
  };
  saveProgress(fresh);
  return fresh;
}

export function getTodayDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return getTodayDateKey(prev);
}

export function getDailyChallengeGame(games: GameMeta[], dateKey = getTodayDateKey()): GameMeta {
  // Deterministic hash from YYYY-MM-DD so all users get a rotating game every day
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const index = Math.abs(hash) % games.length;
  return games[index] ?? games[0];
}

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}
