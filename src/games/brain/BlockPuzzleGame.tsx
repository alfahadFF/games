import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const G = 8;
const SHAPES: number[][][] = [
  [[1, 1], [1, 1]],
  [[1, 1, 1]],
  [[1], [1], [1]],
  [[1, 0], [1, 1]],
  [[1, 1, 1, 1]],
  [[1]],
  [[0, 1], [1, 1], [1, 0]],
];

function randomShapes(): number[][][] {
  return [0, 1, 2].map(() => SHAPES[Math.floor(Math.random() * SHAPES.length)]);
}

function canPlace(board: boolean[][], shape: number[][], sr: number, sc: number): boolean {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (shape[r][c]) {
        if (sr + r >= G || sc + c >= G || board[sr + r][sc + c]) return false;
      }
    }
  }
  return true;
}

export const BlockPuzzleGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [board, setBoard] = useState<boolean[][]>(() => Array.from({ length: G }, () => Array(G).fill(false)));
  const [tray, setTray] = useState<(number[][] | null)[]>(() => randomShapes());
  const [picked, setPicked] = useState<number | null>(0);
  const [score, setScore] = useState(0);

  const startGame = useCallback(() => {
    setBoard(Array.from({ length: G }, () => Array(G).fill(false)));
    setTray(randomShapes());
    setPicked(0);
    setScore(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const placeAt = (sr: number, sc: number) => {
    if (picked === null || !tray[picked] || gameState !== 'PLAYING') return;
    const shape = tray[picked]!;
    if (!canPlace(board, shape, sr, sc)) {
      sound.error();
      return;
    }

    const next = board.map((r) => [...r]);
    let cellsPlaced = 0;
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c]) {
          next[sr + r][sc + c] = true;
          cellsPlaced++;
        }
      }
    }

    // Check full rows and columns
    const fullRows: number[] = [];
    const fullCols: number[] = [];
    for (let r = 0; r < G; r++) {
      if (next[r].every(Boolean)) fullRows.push(r);
    }
    for (let c = 0; c < G; c++) {
      if (next.every((row) => row[c])) fullCols.push(c);
    }
    fullRows.forEach((r) => next[r].fill(false));
    fullCols.forEach((c) => next.forEach((row) => { row[c] = false; }));

    const cleared = fullRows.length + fullCols.length;
    const ns = score + cellsPlaced * 5 + cleared * 40;
    setBoard(next);
    setScore(ns);
    onScoreUpdate?.(ns);
    if (cleared > 0) sound.trickWin();
    else sound.tileMerge();

    let nextTray = tray.map((t, i) => (i === picked ? null : t));
    if (nextTray.every((t) => t === null)) {
      nextTray = randomShapes();
    }
    setTray(nextTray);
    const firstAvail = nextTray.findIndex((t) => t !== null);
    setPicked(firstAvail >= 0 ? firstAvail : null);

    // Check if any remaining piece fits anywhere
    const anyFits = nextTray.some((sh) => {
      if (!sh) return false;
      for (let r = 0; r < G; r++) {
        for (let c = 0; c < G; c++) {
          if (canPlace(next, sh, r, c)) return true;
        }
      }
      return false;
    });

    if (!anyFits) {
      sound.gameOver();
      setGameState('GAME_OVER');
      onGameComplete(ns, ns >= 200);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">المكعبات</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            اختر قطعة مكعبات من الأسفل وضعها على اللوحة لإكمال صفوف أو أعمدة كاملة ومضاعفة نقاطك!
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
        <span className="text-xs text-slate-400">اختر قطعة ثم اضغط موضع البداية</span>
      </div>

      <div dir="ltr" className="grid grid-cols-8 gap-1 w-full max-w-[330px] aspect-square bg-[#090E14] p-2 rounded-xl border border-white/12">
        {board.map((row, r) =>
          row.map((filled, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => placeAt(r, c)}
              className={`rounded-sm border transition-colors ${
                filled
                  ? 'bg-[#D99B26] border-[#FDE68A]/60 shadow-inner'
                  : 'bg-[#131B24] hover:bg-[#1E2A38] border-white/8'
              }`}
            />
          ))
        )}
      </div>

      {/* Piece Tray */}
      <div dir="ltr" className="flex items-center justify-center gap-4">
        {tray.map((shape, idx) => (
          <button
            key={idx}
            type="button"
            disabled={!shape}
            onClick={() => { sound.click(); setPicked(idx); }}
            className={`p-3 rounded-xl border-2 min-w-[76px] min-h-[68px] flex items-center justify-center ${
              !shape
                ? 'opacity-15 border-white/5 bg-[#0B1117]'
                : picked === idx
                  ? 'border-[#E9AE3B] bg-[#1A2430]'
                  : 'border-white/12 bg-[#0B1117]'
            }`}
          >
            {shape && (
              <div className="flex flex-col gap-1">
                {shape.map((row, r) => (
                  <div key={r} className="flex gap-1">
                    {row.map((v, c) => (
                      <span
                        key={c}
                        className={`w-3.5 h-3.5 rounded-[2px] ${v ? 'bg-[#E9AE3B]' : 'bg-transparent'}`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            )}
          </button>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">لا توجد مساحة متاحة!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score)} نقطة</p>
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
