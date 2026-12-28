import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const N = 7;
const GEMS = [
  { sym: '◆', color: '#38BDF8' },
  { sym: '♥', color: '#F43F5E' },
  { sym: '★', color: '#FACC15' },
  { sym: '♣', color: '#10B981' },
  { sym: '▲', color: '#A855F7' },
];

function randomGem() {
  return Math.floor(Math.random() * GEMS.length);
}

function findMatches(b: number[][]): boolean[][] {
  const mark: boolean[][] = Array.from({ length: N }, () => Array(N).fill(false));
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N - 2; c++) {
      if (b[r][c] >= 0 && b[r][c] === b[r][c + 1] && b[r][c] === b[r][c + 2]) {
        mark[r][c] = mark[r][c + 1] = mark[r][c + 2] = true;
      }
    }
  }
  for (let c = 0; c < N; c++) {
    for (let r = 0; r < N - 2; r++) {
      if (b[r][c] >= 0 && b[r][c] === b[r + 1][c] && b[r][c] === b[r + 2][c]) {
        mark[r][c] = mark[r + 1][c] = mark[r + 2][c] = true;
      }
    }
  }
  return mark;
}

function makeCleanBoard(): number[][] {
  const b: number[][] = Array.from({ length: N }, () => Array.from({ length: N }, () => randomGem()));
  let safety = 0;
  while (safety++ < 25) {
    const m = findMatches(b);
    let any = false;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (m[r][c]) {
          b[r][c] = randomGem();
          any = true;
        }
      }
    }
    if (!any) break;
  }
  return b;
}

function collapseBoard(input: number[][]): { board: number[][]; cleared: number } {
  const b = input.map((r) => [...r]);
  let totalCleared = 0;
  for (let pass = 0; pass < 8; pass++) {
    const m = findMatches(b);
    let passCount = 0;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (m[r][c]) {
          b[r][c] = -1;
          passCount++;
        }
      }
    }
    if (passCount === 0) break;
    totalCleared += passCount;
    for (let c = 0; c < N; c++) {
      const col: number[] = [];
      for (let r = N - 1; r >= 0; r--) {
        if (b[r][c] >= 0) col.push(b[r][c]);
      }
      while (col.length < N) col.push(randomGem());
      for (let r = 0; r < N; r++) {
        b[N - 1 - r][c] = col[r];
      }
    }
  }
  return { board: b, cleared: totalCleared };
}

export const Match3Game: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [board, setBoard] = useState<number[][]>(() => makeCleanBoard());
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [movesLeft, setMovesLeft] = useState(18);
  const [score, setScore] = useState(0);

  const startGame = useCallback(() => {
    setBoard(makeCleanBoard());
    setSelected(null);
    setMovesLeft(18);
    setScore(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const clickCell = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;
    if (!selected) {
      sound.click();
      setSelected([r, c]);
      return;
    }
    const [sr, sc] = selected;
    if (sr === r && sc === c) {
      setSelected(null);
      return;
    }
    if (Math.abs(sr - r) + Math.abs(sc - c) !== 1) {
      sound.click();
      setSelected([r, c]);
      return;
    }

    const swapped = board.map((row) => [...row]);
    [swapped[sr][sc], swapped[r][c]] = [swapped[r][c], swapped[sr][sc]];
    const { board: after, cleared } = collapseBoard(swapped);
    setSelected(null);

    if (cleared === 0) {
      sound.error();
      return;
    }

    sound.trickWin();
    const ns = score + cleared * 15;
    const rem = movesLeft - 1;
    setBoard(after);
    setScore(ns);
    onScoreUpdate?.(ns);
    setMovesLeft(rem);

    if (rem <= 0) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(ns, ns >= 240);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">مطابقة ثلاثة عناصر</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            بدّل جوهرتين متجاورتين لتكوين صف أو عمود من ٣ جواهر متشابهة أو أكثر خلال ١٨ حركة!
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col items-center justify-between gap-4 relative">
      <div className="w-full max-w-sm flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
        <span className="text-slate-300">الحركات المتبقية: {toArabicDigits(movesLeft)}</span>
      </div>

      <div dir="ltr" className="grid grid-cols-7 gap-1.5 w-full max-w-[360px] aspect-square bg-[#090E14] p-2.5 rounded-xl border border-white/12">
        {board.map((row, r) =>
          row.map((gemIdx, c) => {
            const gem = GEMS[gemIdx] ?? GEMS[0];
            const isSel = selected?.[0] === r && selected?.[1] === c;
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => clickCell(r, c)}
                style={{ color: gem.color }}
                className={`rounded-lg border text-xl sm:text-2xl flex items-center justify-center transition-transform ${
                  isSel
                    ? 'bg-[#1A2430] border-[#E9AE3B] scale-110 ring-2 ring-[#E9AE3B]'
                    : 'bg-[#131B24] border-white/8 hover:border-white/25'
                }`}
              >
                {gem.sym}
              </button>
            );
          })
        )}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">انتهت الحركات!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score)} نقطة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مجدداً
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
