import React from 'react';
import { GameMeta } from '../types/game';
import { toArabicDigits } from '../utils/storage';

interface GameArtworkProps {
  game: GameMeta;
  className?: string;
  vibrant?: boolean;
}

// These are the original AI-rendered thumbnails generated for the first catalog batch.
// Every other game has a self-contained, original SVG scene in public/game-art.
const AI_RENDERED_ART = new Set([
  'tarneeb',
  'tarneeb-41',
  'trix',
  'trix-complex',
  'hand',
  'saudi-hand',
  'baloot',
  'arbaameya',
  'pinochle',
  'basra',
]);

/** Resolve the same original artwork for catalog cards and stage backdrops. */
export const getGameArtworkSrc = (game: GameMeta): string => {
  const extension = AI_RENDERED_ART.has(game.id) ? 'jpg' : 'svg';
  return `/game-art/${game.id}.${extension}`;
};

export const GameArtwork: React.FC<GameArtworkProps> = ({ game, className = '', vibrant = false }) => {
  const src = getGameArtworkSrc(game);
  const fallbackSrc = `/game-art/${game.id}.svg`;

  return (
    <div
      role="img"
      aria-label={game.title}
      data-category={game.category}
      className={`game-artwork relative overflow-hidden bg-[#151522] select-none ${className}`}
      style={vibrant ? { background: `linear-gradient(135deg, ${game.accentHex}D9 0%, ${game.accentHex}66 48%, #171522 100%)` } : undefined}
    >
      <img
        src={src}
        alt=""
        loading="lazy"
        draggable={false}
        className="game-artwork-image block h-full w-full object-cover"
        onError={(event) => {
          // Keep the catalog usable if a generated JPEG is unavailable.
          if (!event.currentTarget.src.endsWith('.svg')) {
            event.currentTarget.src = fallbackSrc;
          }
        }}
      />
      <span
        aria-hidden="true"
        className="game-artwork-shade pointer-events-none absolute inset-0"
      />
      <span className="game-artwork-number absolute top-3 right-3 font-mono text-xs text-white/80 tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
        {toArabicDigits(game.number)}
      </span>
    </div>
  );
};
