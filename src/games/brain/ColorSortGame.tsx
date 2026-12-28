import React, { useState, useEffect, useCallback } from 'react';
import { RotateCcw } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const TUBE_COLORS = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B'];

function buildTubes(level: number): string[][] {
  const count = Math.min(4, 3 + Math.floor(level / 2));
  const pool: string[] = [];
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 4; k++) pool.push(TUBE_COLORS[i]);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const tubes: string[][] = [];
  for (let i = 0; i < count; i++) {
    tubes.push(pool.slice(i * 4, (i + 1) * 4));
  }
  tubes.push([], []); // 2 empty helper tubes
  return tubes;
}

function isSolved(tubes: string[][]): boolean {
  return tubes.every((t) => t.length === 0 || (t.length === 4 && t.every((c) => c === t[0])));
}

export const ColorSortGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [level, setLevel] = useState(1);
  const [tubes, setTubes] = useState<string[][]>(() => buildTubes(1));
  const [history, setHistory] = useState<string[][][]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);

  const startLevel = useCallback((lvl: number) => {
    setLevel(lvl);
    setTubes(buildTubes(lvl));
    setHistory([]);
    setSelected(null);
    setMoves(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startLevel(1);
  }, [restartKey, startLevel]);

  const clickTube = (idx: number) => {
    if (gameState !== 'PLAYING') return;
    if (selected === null) {
      if (tubes[idx].length === 0) return;
      sound.click();
      setSelected(idx);
      return;
    }
    if (selected === idx) {
      setSelected(null);
      return;
    }

    const src = tubes[selected];
    const dst = tubes[idx];
    const topColor = src[src.length - 1];
    if (dst.length >= 4 || (dst.length > 0 && dst[dst.length - 1] !== topColor)) {
      sound.error();
      setSelected(null);
      return;
    }

    // Pour consecutive matching colors while space exists
    const snapshot = tubes.map((t) => [...t]);
    const next = tubes.map((t) => [...t]);
    while (
      next[selected].length > 0 &&
      next[selected][next[selected].length - 1] === topColor &&
      next[idx].length < 4
    ) {
      next[idx].push(next[selected].pop()!);
    }

    setHistory((h) => [...h.slice(-10), snapshot]);
    setTubes(next);
    setSelected(null);
    const nm = moves + 1;
    setMoves(nm);
    sound.pop();
    onScoreUpdate?.(level * 80);

    if (isSolved(next)) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(Math.max(100, level * 100 - nm * 2), true);
    }
  };

  const undo = () => {
    if (history.length === 0) return;
    sound.click();
    setTubes(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setSelected(null);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">فرز الألوان</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            انقل الكرات الملونة بين الأنابيب الزجاجية حتى يجتمع كل لون واحد في أنبوب مستقل!
          </p>
          <button
            type="button"
            onClick={() => startLevel(1)}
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-6 relative">
      <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">المرحلة {toArabicDigits(level)} · الحركات: {toArabicDigits(moves)}</span>
        <button
          type="button"
          disabled={history.length === 0}
          onClick={undo}
          className="px-3 py-1.5 rounded-lg bg-[#1A2430] border border-white/12 text-slate-200 disabled:opacity-40 inline-flex items-center gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>تراجع</span>
        </button>
      </div>

      <div className="flex flex-wrap items-end justify-center gap-4 sm:gap-6 py-4">
        {tubes.map((tube, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => clickTube(idx)}
            className={`w-14 sm:w-16 h-48 rounded-b-3xl rounded-t-lg border-2 p-2 flex flex-col-reverse items-center gap-1.5 transition-all ${
              selected === idx
                ? 'border-[#E9AE3B] -translate-y-2 bg-[#1A2430]'
                : 'border-white/25 bg-[#0B1117] hover:border-white/50'
            }`}
          >
            {tube.map((color, bIdx) => (
              <span
                key={bIdx}
                style={{ backgroundColor: color }}
                className="w-9 h-9 rounded-full border border-white/30 shadow-inner shrink-0"
              />
            ))}
          </button>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أتممت فرز الألوان!</h3>
            <p className="text-sm text-slate-300 tabular-nums">أنهيت المرحلة في {toArabicDigits(moves)} حركة</p>
            <button
              type="button"
              onClick={() => startLevel(level + 1)}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              المرحلة التالية
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
