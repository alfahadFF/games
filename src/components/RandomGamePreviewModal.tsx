import React from 'react';
import { Play, RefreshCw, X } from 'lucide-react';
import type { GameMeta } from '../types/game';
import { toArabicDigits } from '../utils/storage';
import { GameArtwork } from './GameArtwork';

interface RandomGamePreviewModalProps {
  game: GameMeta;
  onClose: () => void;
  onStart: () => void;
  onReroll: () => void;
}

/** A confirmation step so quick play never starts a game before the choice is seen. */
export const RandomGamePreviewModal: React.FC<RandomGamePreviewModalProps> = ({
  game,
  onClose,
  onStart,
  onReroll,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="random-game-preview-title"
      data-testid="random-game-preview"
      data-game-id={game.id}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E5B44D]/55 bg-[#151B22] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          aria-label="إغلاق المعاينة"
          onClick={onClose}
          className="absolute left-3 top-3 z-10 rounded-full bg-black/55 p-2 text-white hover:bg-black/80"
        >
          <X className="w-4 h-4" />
        </button>
        <GameArtwork game={game} vibrant className="h-48 w-full" />
        <div className="p-5 text-right space-y-4">
          <div>
            <p className="text-xs font-bold text-[#F3CB6E]">اختيار عشوائي من الألعاب المتاحة</p>
            <h2 id="random-game-preview-title" className="mt-1 text-2xl font-extrabold text-white">
              {game.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">{game.subtitle}</p>
            <p className="mt-2 text-xs text-slate-400">رقم اللعبة: {toArabicDigits(game.number)}</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              data-testid="start-random-game"
              onClick={onStart}
              className="pro-gold-btn inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-extrabold"
            >
              <Play className="w-4 h-4" />
              ابدأ اللعب
            </button>
            <button
              type="button"
              data-testid="reroll-random-game"
              onClick={onReroll}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-white hover:bg-white/10"
            >
              <RefreshCw className="w-4 h-4" />
              جرّب لعبة أخرى
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
