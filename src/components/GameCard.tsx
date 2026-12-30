import React from 'react';
import { ChevronDown, Heart } from 'lucide-react';
import { CATEGORIES } from '../data/gamesCatalog';
import { GameMeta, GameStats } from '../types/game';
import { getGameCatalogProfile } from '../utils/gameMetadata';
import { getGameRankTier } from '../utils/progression';
import { toArabicDigits } from '../utils/storage';
import { GameArtwork } from './GameArtwork';

interface GameCardProps {
  game: GameMeta;
  stats?: GameStats;
  gameXp?: number;
  isFavorite: boolean;
  animationIndex?: number;
  onPlay: (gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  stats,
  gameXp = 0,
  isFavorite,
  animationIndex = 0,
  onPlay,
  onToggleFavorite,
}) => {
  const cat = CATEGORIES.find((c) => c.id === game.category);
  const rank = getGameRankTier(stats, gameXp);
  const catalogMeta = getGameCatalogProfile(game, stats?.plays ?? 0);

  return (
    <article
      data-category={game.category}
      data-game-id={game.id}
      style={{
        animationDelay: `${Math.min(animationIndex, 8) * 28}ms`,
        '--game-accent': cat?.accentHex ?? game.accentHex,
      } as React.CSSProperties}
      className="game-catalog-card ui-3d-card animate-card-enter group relative pro-panel hover:border-[#E5B44D]/65 rounded-xl overflow-hidden flex flex-row sm:flex-col"
    >
      <span aria-hidden="true" className="game-card-accent-line" />
      <div
        className="game-card-art relative h-32 w-1/2 shrink-0 sm:h-28 sm:w-full"
        style={{ minHeight: '7rem' }}
      >
        <button
          type="button"
          onClick={() => onPlay(game.id)}
          aria-label={`فتح ${game.title}`}
          className="block h-full w-full text-right focus:outline-none overflow-hidden relative"
        >
          <div className="game-card-art-image h-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.035]">
            <GameArtwork game={game} vibrant className="h-full w-full" />
          </div>
          <span
            aria-hidden="true"
            className="game-card-art-shade pointer-events-none absolute inset-0"
          />
          <span className="game-card-caption absolute inset-x-0 bottom-0 px-2 pb-2 pt-4 sm:px-2.5">
            <span className="block text-[8px] font-bold text-white/80 sm:text-[9px] sm:text-[#F3CB6E]/90">
              {cat?.shortLabel}
            </span>
            <span className="game-card-title mt-0.5 block font-display text-xs sm:text-base font-extrabold leading-tight text-white line-clamp-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
              {game.title}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onToggleFavorite(game.id)}
          aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          className={`absolute top-2 left-2 min-w-8 min-h-8 inline-flex items-center justify-center p-1.5 rounded-full border backdrop-blur-sm transition-[transform,color,background-color] duration-150 active:scale-90 ${
            isFavorite
              ? 'text-rose-300 bg-rose-500/20 border-rose-400/40'
              : 'text-zinc-300 bg-black/35 border-white/15 hover:text-white hover:bg-black/55'
          }`}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="game-card-content min-w-0 flex-1 p-2.5 sm:p-3 flex flex-col gap-2">
        <details className="group/details">
          <summary className="flex min-h-7 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-1 py-1 text-[10px] text-zinc-400 transition-colors hover:text-zinc-200">
            <span>تفاصيل وتقدم</span>
            <span className="inline-flex items-center gap-1 shrink-0">
              <span className={`font-bold ${rank.textClass}`}>{rank.label}</span>
              <ChevronDown className="w-3.5 h-3.5 transition-transform group-open/details:rotate-180" />
            </span>
          </summary>
          <div className="mt-1.5 space-y-2 rounded-lg bg-black/15 border border-white/[0.06] p-2 text-[10px] text-zinc-400">
            <p className="leading-relaxed line-clamp-2">{game.subtitle}</p>
            <div className="grid grid-cols-2 gap-x-2 gap-y-1.5">
              <span>الصعوبة: <strong className={catalogMeta.difficultyTextClass}>{catalogMeta.difficultyLabel}</strong></span>
              <span>الشعبية: <strong className="text-zinc-200">{toArabicDigits(catalogMeta.popularity)}٪</strong></span>
              <span>الجولات: <strong className="text-zinc-200">{toArabicDigits(stats?.plays ?? 0)}</strong></span>
              <span>الخبرة: <strong className="text-zinc-200">{toArabicDigits(rank.xp)}</strong></span>
              <span className="col-span-2">
                أفضل نتيجة: <strong className="text-[#F3CB6E]">
                  {stats && stats.bestScore > 0 ? `${toArabicDigits(stats.bestScore)} ${game.scoreUnit}` : 'لم تُسجل بعد'}
                </strong>
              </span>
            </div>
          </div>
        </details>

        <div className="mt-auto flex min-w-0 items-center justify-between gap-2 pt-0.5">
          <span className="min-w-0 text-[10px] text-zinc-500 truncate">{game.playersLabel}</span>
          <button
            type="button"
            onClick={() => onPlay(game.id)}
            className="game-card-play pro-gold-btn min-h-8 px-3 py-1.5 text-[11px] font-extrabold rounded-lg whitespace-nowrap inline-flex items-center gap-1.5 shrink-0"
          >
            <span>العب</span>
            <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-0.5">←</span>
          </button>
        </div>
      </div>
    </article>
  );
};
