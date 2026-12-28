import React from 'react';
import { Heart } from 'lucide-react';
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
      style={{ animationDelay: `${Math.min(animationIndex, 8) * 28}ms` }}
      className="ui-3d-card animate-card-enter group relative pro-panel hover:border-[#E5B44D]/65 rounded-xl overflow-hidden flex flex-col"
    >
      <button
        type="button"
        onClick={() => onPlay(game.id)}
        className="block w-full text-right focus:outline-none overflow-hidden relative"
      >
        <div className="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.045]">
          <GameArtwork game={game} className="h-32 sm:h-36 w-full" />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#191B20]/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
        />
      </button>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3.5 sm:gap-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => onPlay(game.id)}
              className="ui-3d-float-z text-right font-display text-lg font-extrabold text-white group-hover:text-[#F3CB6E] transition-colors duration-150"
            >
              {game.title}
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(game.id)}
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              className={`p-1.5 rounded-lg transition-[transform,color,background-color] duration-150 active:scale-90 shrink-0 ${
                isFavorite
                  ? 'text-rose-400 bg-rose-500/12'
                  : 'text-zinc-400 hover:text-white hover:bg-white/6'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">{game.subtitle}</p>
        </div>

        <div className="space-y-3 pt-2.5 border-t border-white/[0.07]">
          {/* Zero-pill unboxed metadata with typographic separators + difficulty + rank */}
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 tabular-nums truncate">
            <span>{cat?.shortLabel}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium ${catalogMeta.difficultyTextClass}`}>
              {catalogMeta.difficultyLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>شعبية {toArabicDigits(catalogMeta.popularity)}٪</span>
            <span aria-hidden="true">·</span>
            <span className={`font-bold ${rank.textClass}`}>{rank.label}</span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-zinc-400 tabular-nums">
              {stats && stats.bestScore > 0
                ? `الأفضل: ${toArabicDigits(stats.bestScore)} ${game.scoreUnit}`
                : game.playersLabel}
            </span>
            <div className="ui-3d-float-z shrink-0">
              <button
                type="button"
                onClick={() => onPlay(game.id)}
                className="pro-gold-btn px-4 py-1.5 text-xs font-extrabold rounded-lg whitespace-nowrap inline-flex items-center gap-1"
              >
                <span>العب الآن</span>
                <span className="transition-transform duration-200 group-hover:-translate-x-0.5">←</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};
