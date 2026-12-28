import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const PUZZLES = [
  {
    given: [
      5, 3, 0, 0, 7, 0, 0, 0, 0,
      6, 0, 0, 1, 9, 5, 0, 0, 0,
      0, 9, 8, 0, 0, 0, 0, 6, 0,
      8, 0, 0, 0, 6, 0, 0, 0, 3,
      4, 0, 0, 8, 0, 3, 0, 0, 1,
      7, 0, 0, 0, 2, 0, 0, 0, 6,
      0, 6, 0, 0, 0, 0, 2, 8, 0,
      0, 0, 0, 4, 1, 9, 0, 0, 5,
      0, 0, 0, 0, 8, 0, 0, 7, 9,
    ],
    solution: [
      5, 3, 4, 6, 7, 8, 9, 1, 2,
      6, 7, 2, 1, 9, 5, 3, 4, 8,
      1, 9, 8, 3, 4, 2, 5, 6, 7,
      8, 5, 9, 7, 6, 1, 4, 2, 3,
      4, 2, 6, 8, 5, 3, 7, 9, 1,
      7, 1, 3, 9, 2, 4, 8, 5, 6,
      9, 6, 1, 5, 3, 7, 2, 8, 4,
      2, 8, 7, 4, 1, 9, 6, 3, 5,
      3, 4, 5, 2, 8, 6, 1, 7, 9,
    ],
  },
  {
    given: [
      0, 2, 0, 6, 0, 8, 0, 0, 0,
      5, 8, 0, 0, 0, 9, 7, 0, 0,
      0, 0, 0, 0, 4, 0, 0, 0, 0,
      3, 7, 0, 0, 0, 0, 5, 0, 0,
      6, 0, 0, 0, 0, 0, 0, 0, 4,
      0, 0, 8, 0, 0, 0, 0, 1, 3,
      0, 0, 0, 0, 2, 0, 0, 0, 0,
      0, 0, 9, 8, 0, 0, 0, 3, 6,
      0, 0, 0, 3, 0, 6, 0, 9, 0,
    ],
    solution: [
      1, 2, 3, 6, 7, 8, 9, 4, 5,
      5, 8, 4, 2, 3, 9, 7, 6, 1,
      9, 6, 7, 1, 4, 5, 3, 2, 8,
      3, 7, 2, 4, 6, 1, 5, 8, 9,
      6, 9, 1, 5, 8, 3, 2, 7, 4,
      4, 5, 8, 7, 9, 2, 6, 1, 3,
      8, 3, 6, 9, 2, 4, 1, 5, 7,
      2, 1, 9, 8, 5, 7, 4, 3, 6,
      7, 4, 5, 3, 1, 6, 8, 9, 2,
    ],
  },
];

export const SudokuGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [board, setBoard] = useState<number[]>(() => [...PUZZLES[0].given]);
  const [selected, setSelected] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [seconds, setSeconds] = useState(0);

  const startGame = useCallback((idx = 0) => {
    setPuzzleIdx(idx);
    setBoard([...PUZZLES[idx].given]);
    setSelected(null);
    setMistakes(0);
    setSeconds(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame((puzzleIdx + 1) % PUZZLES.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [gameState]);

  const enterNum = (n: number) => {
    if (selected === null || PUZZLES[puzzleIdx].given[selected] !== 0) return;
    const sol = PUZZLES[puzzleIdx].solution;
    const next = [...board];
    if (n === 0) {
      next[selected] = 0;
      setBoard(next);
      return;
    }
    if (sol[selected] !== n) {
      sound.error();
      setMistakes((m) => m + 1);
      return;
    }
    sound.pop();
    next[selected] = n;
    setBoard(next);
    const filled = next.filter((v, i) => v !== 0 && PUZZLES[puzzleIdx].given[i] === 0).length;
    onScoreUpdate?.(filled * 10);

    if (next.every((v, i) => v === sol[i])) {
      const pts = Math.max(100, 500 - seconds - mistakes * 25);
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(pts, true);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">سودوكو</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            املأ الشبكة بالأرقام من ١ إلى ٩ بحيث لا يتكرر أي رقم في نفس الصف أو العمود أو المربع الصغير.
          </p>
          <button
            type="button"
            onClick={() => startGame(0)}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ التحدي
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  const given = PUZZLES[puzzleIdx].given;

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col items-center justify-between gap-4 relative">
      <div className="w-full max-w-md flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-slate-300">الزمن: {toArabicDigits(seconds)} ث</span>
        <span className="text-rose-400">الأخطاء: {toArabicDigits(mistakes)}</span>
      </div>

      <div dir="ltr" className="grid grid-cols-9 w-full max-w-[380px] aspect-square border-2 border-[#D99B26] bg-[#0B1117]">
        {board.map((val, idx) => {
          const r = Math.floor(idx / 9);
          const c = idx % 9;
          const isGiven = given[idx] !== 0;
          const isSel = selected === idx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelected(idx)}
              className={`border border-white/10 flex items-center justify-center font-mono text-base sm:text-lg font-bold transition-colors ${
                c % 3 === 2 && c !== 8 ? 'border-r-2 border-r-[#D99B26]/60' : ''
              } ${r % 3 === 2 && r !== 8 ? 'border-b-2 border-b-[#D99B26]/60' : ''} ${
                isSel ? 'bg-[#D99B26]/30 text-white' : isGiven ? 'bg-[#1A2430] text-white' : 'text-[#E9AE3B]'
              }`}
            >
              {val ? toArabicDigits(val) : ''}
            </button>
          );
        })}
      </div>

      <div dir="ltr" className="flex flex-wrap items-center justify-center gap-1.5 max-w-md">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => enterNum(n)}
            className="w-9 h-10 sm:w-10 sm:h-11 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/12 font-mono font-bold text-white transition-colors"
          >
            {toArabicDigits(n)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => enterNum(0)}
          className="px-3 h-10 sm:h-11 rounded-lg bg-rose-900/40 border border-rose-500/40 text-xs font-bold text-rose-200"
        >
          مسح
        </button>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أكملت السودوكو!</h3>
            <p className="text-sm text-slate-300 tabular-nums">الزمن: {toArabicDigits(seconds)} ثانية</p>
            <button
              type="button"
              onClick={() => startGame((puzzleIdx + 1) % PUZZLES.length)}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              لغز جديد
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
