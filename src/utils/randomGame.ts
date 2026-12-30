import { GAMES } from '../data/gamesCatalog';
import type { GameMeta } from '../types/game';

export const LAST_RANDOM_GAME_STORAGE_KEY = 'alfa_last_random_game_v1';

export function getEligibleRandomGames(excludedIds: Array<string | null | undefined> = []): GameMeta[] {
  const excluded = new Set(excludedIds.filter((id): id is string => Boolean(id)));
  return GAMES.filter((game) => game.category !== 'kids' && !excluded.has(game.id));
}

/** Pick a non-kids game, never repeating the supplied current/last games. */
export function pickRandomGame(
  excludedIds: Array<string | null | undefined> = [],
  random: () => number = Math.random
): GameMeta | undefined {
  const pool = getEligibleRandomGames(excludedIds);
  if (pool.length === 0) return undefined;
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

export function loadLastRandomGameId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const id = window.localStorage.getItem(LAST_RANDOM_GAME_STORAGE_KEY);
    return id && GAMES.some((game) => game.id === id) ? id : null;
  } catch {
    return null;
  }
}

export function saveLastRandomGameId(gameId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_RANDOM_GAME_STORAGE_KEY, gameId);
  } catch {
    // A storage restriction must not prevent quick play.
  }
}
