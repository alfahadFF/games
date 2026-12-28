export type GameCategoryId =
  | 'cards'
  | 'board'
  | 'family'
  | 'kids'
  | 'sports'
  | 'brain';

export type FilterId = 'all' | 'favorites' | GameCategoryId;

export type LaunchMode =
  | 'standard'
  | 'daily'
  | 'time_challenge'
  | 'brain_blitz'
  | 'ai_challenge'
  | 'learning';

export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'ROUND_SUMMARY'
  | 'GAME_OVER';

export interface GameComponentProps {
  onScoreUpdate?: (score: number) => void;
  onGameComplete: (finalScore: number, won?: boolean) => void;
  bestScore: number;
  restartKey: number;
}

export interface GameMeta {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  category: GameCategoryId;
  playersLabel: string;
  durationLabel: string;
  scoreUnit: string;
  accentHex: string;
  instructions: string[];
  featured?: boolean;
}

export interface CategoryMeta {
  id: GameCategoryId;
  indexLabel: string;
  title: string;
  shortLabel: string;
  description: string;
  accentHex: string;
}

export interface GameStats {
  bestScore: number;
  plays: number;
  lastPlayed: number;
  xp?: number;
}

export interface UserProgress {
  stats: Record<string, GameStats>;
  favorites: string[];
  recentIds: string[];
  muted: boolean;
  coins: number;
  dailyCompletedDates: string[];
  dailyStreak: number;
  timeChallengeWins: number;
  aiChallengeWins: number;
  brainBlitzWins?: number;
  bestBrainBlitzScore?: number;
  masteredRuleIds: string[];
  badges: string[];
  xp: number;
  gameXp: Record<string, number>;
}
