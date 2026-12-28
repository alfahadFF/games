import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type PuzzleMode = 'jigsaw' | 'geometry';

const JIGSAW_TILES = [
  { id: 0, label: 'سماء', sym: '☀', bg: '#0284C7' },
  { id: 1, label: 'سحاب', sym: '☁', bg: '#0EA5E9' },
  { id: 2, label: 'هلال', sym: '☾', bg: '#0369A1' },
  { id: 3, label: 'سقف', sym: '▲', bg: '#DC2626' },
  { id: 4, label: 'برج', sym: '⌂', bg: '#D97706' },
  { id: 5, label: 'شجرة', sym: '✿', bg: '#16A34A' },
  { id: 6, label: 'طريق', sym: '═', bg: '#475569' },
  { id: 7, label: 'باب', sym: '▯', bg: '#92400E' },
  { id: 8, label: 'حديقة', sym: '❀', bg: '#15803D' },
];

const GEO_PIECES = [
  { id: 'tri', name: 'مثلث', svg: <polygon points="40,12 70,68 10,68" fill="#F59E0B" /> },
  { id: 'sq', name: 'مربع', svg: <rect x="16" y="16" width="48" height="48" fill="#3B82F6" /> },
  { id: 'cir', name: 'دائرة', svg: <circle cx="40" cy="40" r="26" fill="#10B981" /> },
  { id: 'hex', name: 'سداسي', svg: <polygon points="40,10 66,25 66,55 40,70 14,55 14,25" fill="#EC4899" /> },
  { id: 'star', name: 'نجمة', svg: <polygon points="40,8 49,30 72,30 53,45 60,68 40,54 20,68 27,45 8,30 31,30" fill="#A855F7" /> },
  { id: 'dia', name: 'معين', svg: <polygon points="40,8 68,40 40,72 12,40" fill="#EF4444" /> },
];

export const KidsPuzzleShapesGame: React.FC<GameComponentProps & { mode: PuzzleMode }> = ({
  mode,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [order, setOrder] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);

  // Geometry mode state
  const [placedGeo, setPlacedGeo] = useState<string[]>([]);
  const [activeGeo, setActiveGeo] = useState<string | null>(null);

  const startGame = useCallback(() => {
    setMoves(0);
    setSelected(null);
    setPlacedGeo([]);
    setActiveGeo(null);
    if (mode === 'jigsaw') {
      const shuffled = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5);
      if (shuffled.every((v, i) => v === i)) [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      setOrder(shuffled);
    }
    setGameState('PLAYING');
    sound.click();
  }, [mode]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const handleTileClick = (pos: number) => {
    if (selected === null) {
      sound.click();
      setSelected(pos);
      return;
    }
    if (selected === pos) {
      setSelected(null);
      return;
    }
    const next = [...order];
    [next[selected], next[pos]] = [next[pos], next[selected]];
    setOrder(next);
    setSelected(null);
    const nextMoves = moves + 1;
    setMoves(nextMoves);
    sound.tileMerge();

    if (next.every((v, i) => v === i)) {
      const pts = Math.max(80, 200 - nextMoves * 6);
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(pts, true);
    }
  };

  const handleGeoSlot = (slotId: string) => {
    if (!activeGeo) return;
    setMoves((m) => m + 1);
    if (activeGeo === slotId) {
      sound.success();
      const next = [...placedGeo, slotId];
      setPlacedGeo(next);
      setActiveGeo(null);
      if (next.length === GEO_PIECES.length) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(Math.max(100, 180 - moves * 5), true);
      }
    } else {
      sound.error();
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'jigsaw' ? 'تركيب الصور المشترك' : 'تركيب الأشكال الهندسية'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'jigsaw'
              ? 'بدّل القطع التسع في مواضعها الصحيحة من ١ إلى ٩ لإكمال المشهد بالتعاون مع والديك.'
              : 'اختر الشكل الهندسي الملون ثم ضعه داخل ظله المطابق على اللوحة.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-5 relative">
      <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="font-bold text-[#E9AE3B]">
          {mode === 'jigsaw' ? 'اضغط قطعتين لتبديلهما حتى يكتمل المشهد' : 'اختر شكلاً من الأسفل وضعه في مكانه'}
        </span>
        <span className="text-slate-300">الحركات: {toArabicDigits(moves)}</span>
      </div>

      {mode === 'jigsaw' ? (
        <div className="grid grid-cols-3 gap-2 max-w-sm w-full mx-auto">
          {order.map((tileId, pos) => {
            const tile = JIGSAW_TILES[tileId];
            const isCorrect = tileId === pos;
            return (
              <button
                key={pos}
                type="button"
                onClick={() => handleTileClick(pos)}
                style={{ backgroundColor: tile.bg }}
                className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center text-white transition-all ${
                  selected === pos
                    ? 'border-white ring-3 ring-[#E9AE3B] scale-105'
                    : isCorrect
                      ? 'border-emerald-300'
                      : 'border-white/25'
                }`}
              >
                <span className="text-3xl">{tile.sym}</span>
                <span className="text-xs font-bold mt-1">
                  {toArabicDigits(tileId + 1)} · {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6 max-w-xl w-full mx-auto">
          <div className="grid grid-cols-3 gap-3">
            {GEO_PIECES.map((piece) => {
              const done = placedGeo.includes(piece.id);
              return (
                <button
                  key={piece.id}
                  type="button"
                  disabled={done}
                  onClick={() => handleGeoSlot(piece.id)}
                  className={`p-3 rounded-xl border-2 flex flex-col items-center justify-center gap-1 transition-all ${
                    done
                      ? 'bg-[#1A2430] border-emerald-400'
                      : activeGeo
                        ? 'bg-[#0B1117] border-dashed border-[#E9AE3B]/60 hover:bg-[#1A2430]'
                        : 'bg-[#0B1117] border-white/15'
                  }`}
                >
                  <svg viewBox="0 0 80 80" className={`w-16 h-16 ${done ? '' : 'opacity-20 grayscale'}`}>
                    {piece.svg}
                  </svg>
                  <span className="text-xs text-slate-300 font-bold">{piece.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-3 border-t border-white/10">
            {GEO_PIECES.filter((p) => !placedGeo.includes(p.id)).map((piece) => (
              <button
                key={piece.id}
                type="button"
                onClick={() => {
                  sound.click();
                  setActiveGeo(piece.id);
                }}
                className={`p-2 rounded-xl border-2 transition-transform ${
                  activeGeo === piece.id
                    ? 'bg-[#1A2430] border-[#E9AE3B] scale-110'
                    : 'bg-[#0B1117] border-white/15 hover:border-white/40'
                }`}
              >
                <svg viewBox="0 0 80 80" className="w-12 h-12">{piece.svg}</svg>
              </button>
            ))}
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">عمل ممتاز!</h3>
            <p className="text-sm text-slate-300">تم التركيب بنجاح خلال {toArabicDigits(moves)} حركة.</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              جولة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
