import { GameMeta } from '../types/game';

export type DifficultyFilterId = 'all' | 'easy' | 'medium' | 'hard';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type CatalogSortId = 'default' | 'popular' | 'difficulty_asc' | 'difficulty_desc' | 'best_score';

export interface GameCatalogProfile {
  difficulty: DifficultyLevel;
  difficultyLabel: string;
  difficultyScore: 1 | 2 | 3;
  difficultyTextClass: string;
  popularity: number; // 1 - 100
}

const HARD_IDS = new Set([
  'baloot',
  'tarneeb-41',
  'trix',
  'trix-complex',
  'pinochle',
  'concan',
  'chess',
  'backgammon',
  'mahjong',
  'jackaroo',
  'mafia',
  'battleship',
  'sudoku',
  'minesweeper',
  'spider-solitaire',
  'crossword',
  'billiards-9ball',
]);

const EASY_IDS = new Set([
  'tic-tac-toe',
  'snakes-ladders',
  'reaction-reflex',
  'memory-sequence',
  'picture-quiz',
  'proverbs-guess',
  'charades',
  'who-am-i',
  'balloon-pop',
  'coloring-studio',
  'shape-color-match',
  'animal-sounds',
  'guess-animals',
  'connect-dots',
  'complete-drawings',
  'kids-memory',
  'kids-jigsaw',
  'kids-arithmetic',
  'order-letters',
  'kids-build-words',
  'visual-memory',
  'kids-car-race',
  'kids-blocks',
  'kids-fishing',
  'treasure-hunt',
  'story-sequence',
  'flags-quiz',
  'geometry-shapes',
  'coop-adventure',
  'cooking-challenge',
  'shopping-math',
  'coop-farm',
  'coop-city',
  'kids-trivia',
  'match-3',
  'color-sort',
]);

const HIGH_POPULARITY: Record<string, number> = {
  baloot: 99,
  tarneeb: 96,
  jackaroo: 95,
  ludo: 94,
  'uno-colors': 93,
  chess: 92,
  domino: 91,
  trix: 90,
  basra: 89,
  hand: 88,
  'saudi-hand': 87,
  'billiards-8ball': 86,
  backgammon: 85,
  connect4: 84,
  sudoku: 83,
  'game-2048': 82,
  'bank-al-hazz': 81,
  'snakes-ladders': 80,
  'tarneeb-41': 79,
  'trix-complex': 78,
  checkers: 77,
  mafia: 76,
  'penalty-kicks': 75,
  'air-hockey': 74,
};

export function getGameCatalogProfile(game: GameMeta, userPlays = 0): GameCatalogProfile {
  let difficulty: DifficultyLevel = 'medium';
  if (HARD_IDS.has(game.id)) {
    difficulty = 'hard';
  } else if (EASY_IDS.has(game.id) || game.category === 'kids') {
    difficulty = 'easy';
  }

  const difficultyLabel =
    difficulty === 'easy' ? 'سهل' : difficulty === 'medium' ? 'متوسط' : 'متقدم';
  const difficultyScore: 1 | 2 | 3 = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
  const difficultyTextClass =
    difficulty === 'easy'
      ? 'text-emerald-300'
      : difficulty === 'medium'
        ? 'text-sky-300'
        : 'text-rose-300';

  const basePop =
    HIGH_POPULARITY[game.id] ??
    55 + ((game.number * 7) % 23) + (game.featured ? 10 : 0);
  const popularity = Math.min(100, basePop + Math.min(10, userPlays * 2));

  return {
    difficulty,
    difficultyLabel,
    difficultyScore,
    difficultyTextClass,
    popularity,
  };
}
