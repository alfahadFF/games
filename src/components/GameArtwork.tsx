import React from 'react';
import { GameMeta } from '../types/game';
import { toArabicDigits } from '../utils/storage';

interface GameArtworkProps {
  game: GameMeta;
  className?: string;
}

export const GameArtwork: React.FC<GameArtworkProps> = ({ game, className = '' }) => {
  const numStr = toArabicDigits(game.number);

  const bgGradient =
    game.category === 'cards'
      ? 'from-[#0C3B26] via-[#0A2E1E] to-[#081F15]'
      : game.category === 'board'
        ? 'from-[#2A1D12] via-[#1C140D] to-[#110C08]'
        : game.category === 'family'
          ? 'from-[#331B12] via-[#221411] to-[#120C0D]'
          : game.category === 'kids'
            ? 'from-[#30162B] via-[#1E1426] to-[#110D19]'
            : game.category === 'sports'
              ? 'from-[#0E2C3E] via-[#0B1F2E] to-[#08131E]'
              : 'from-[#221A3B] via-[#17142B] to-[#0E0D1B]';

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${bgGradient} flex items-center justify-center select-none ${className}`}
    >
      {/* Subtle geometric pattern */}
      <svg
        viewBox="0 0 320 180"
        className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id={`pat-${game.id}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="16" cy="16" r="1.2" fill={game.accentHex} fillOpacity="0.45" />
            <path d="M0 16 H32 M16 0 V32" stroke={game.accentHex} strokeOpacity="0.1" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="320" height="180" fill={`url(#pat-${game.id})`} />
        <circle cx="268" cy="36" r="54" fill={game.accentHex} fillOpacity="0.12" />
        <circle cx="48" cy="150" r="42" fill={game.accentHex} fillOpacity="0.09" />
      </svg>

      {/* Center Emblem per Category */}
      <div className="relative z-10 flex flex-col items-center gap-2 text-center px-4">
        {game.category === 'cards' && (
          <div className="flex items-center gap-2 text-2xl font-serif" style={{ color: game.accentHex }}>
            <span>♠</span>
            <span className="text-rose-400">♥</span>
            <span>♣</span>
            <span className="text-rose-400">♦</span>
          </div>
        )}
        {game.category === 'board' && (
          <div className="grid grid-cols-3 gap-1 w-10 h-10 p-1 rounded border border-white/20 bg-black/25">
            {Array.from({ length: 9 }).map((_, i) => (
              <span
                key={i}
                className="rounded-[2px]"
                style={{ backgroundColor: i % 2 === 0 ? game.accentHex : 'rgba(255,255,255,0.18)' }}
              />
            ))}
          </div>
        )}
        {game.category === 'family' && (
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-4 rounded-full bg-[#F97316]" />
            <span className="w-5 h-5 rounded-full bg-[#E9AE3B]" />
            <span className="w-4 h-4 rounded-full bg-[#10B981]" />
          </div>
        )}
        {game.category === 'kids' && (
          <div className="flex items-center gap-2 text-xl" style={{ color: game.accentHex }}>
            <span>★</span>
            <span className="text-amber-300">☀</span>
            <span className="text-sky-300">✿</span>
          </div>
        )}
        {game.category === 'sports' && (
          <div
            className="w-10 h-10 rounded-full border-2 flex items-center justify-center font-mono text-sm font-bold text-white"
            style={{ borderColor: game.accentHex, backgroundColor: 'rgba(0,0,0,0.3)' }}
          >
            {numStr}
          </div>
        )}
        {game.category === 'brain' && (
          <div className="grid grid-cols-2 gap-1 w-9 h-9">
            <span className="rounded-sm bg-violet-400/75" />
            <span className="rounded-sm bg-amber-400/75" />
            <span className="rounded-sm bg-sky-400/75" />
            <span className="rounded-sm bg-emerald-400/75" />
          </div>
        )}
      </div>

      {/* Subtle corner index */}
      <span className="absolute top-3 right-3 font-mono text-xs text-white/60 tabular-nums">
        {numStr}
      </span>
    </div>
  );
};
