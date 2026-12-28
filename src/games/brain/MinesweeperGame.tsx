import React, { useState, useEffect, useCallback } from 'react';
import { Flag } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const ROWS = 9;
const COLS = 9;
const MINES = 10;

interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adj: number;
}

function createBoard(): Cell[][] {
  const b: Cell[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ mine: false, revealed: false, flagged: false, adj: 0 }))
  );
  let placed = 0;
  while (placed < MINES) {
    const r = Math.floor(Math.random() * ROWS);
    const c = Math.floor(Math.random() * COLS);
    if (!b[r][c].mine) {
      b[r][c].mine = true;
      placed++;
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (b[r][c].mine) continue;
      let cnt = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && b[nr][nc].mine) cnt++;
        }
      }
      b[r][c].adj = cnt;
    }
  }
  return b;
}

export const MinesweeperGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [board, setBoard] = useState<Cell[][]>(() => createBoard());
  const [flagMode, setFlagMode] = useState(false);
  const [won, setWon] = useState(false);

  const startGame = useCallback(() => {
    setBoard(createBoard());
    setFlagMode(false);
    setWon(false);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const reveal = (r: number, c: number) => {
    if (gameState !== 'PLAYING') return;
    const next = board.map((row) => row.map((cell) => ({ ...cell })));
    const target = next[r][c];

    if (flagMode) {
      if (!target.revealed) {
        target.flagged = !target.flagged;
        sound.click();
        setBoard(next);
      }
      return;
    }

    if (target.revealed || target.flagged) return;

    if (target.mine) {
      for (const row of next) {
        for (const cell of row) {
          if (cell.mine) cell.revealed = true;
        }
      }
      setBoard(next);
      setWon(false);
      setGameState('GAME_OVER');
      sound.error();
      onGameComplete(20, false);
      return;
    }

    const queue: [number, number][] = [[r, c]];
    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      const cur = next[cr][cc];
      if (cur.revealed || cur.flagged) continue;
      cur.revealed = true;
      if (cur.adj === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !next[nr][nc].revealed) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }

    sound.pop();
    setBoard(next);
    const revealedSafe = next.flat().filter((x) => x.revealed && !x.mine).length;
    onScoreUpdate?.(revealedSafe * 5);

    if (revealedSafe === ROWS * COLS - MINES) {
      setWon(true);
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(300, true);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">كانسة الألغام</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            افتح جميع المربعات الآمنة دون لمس الألغام العشرة! استخدم الأرقام لتحديد مواقع الألغام وضع عليها الأعلام.
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ الكشف
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  const flagsCount = board.flat().filter((c) => c.flagged).length;

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[480px] flex flex-col items-center justify-between gap-4 relative">
      <div className="w-full max-w-sm flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">الألغام: {toArabicDigits(MINES - flagsCount)}</span>
        <button
          type="button"
          onClick={() => setFlagMode((m) => !m)}
          className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1.5 border ${
            flagMode ? 'bg-[#D99B26] text-[#0B1117] border-[#E9AE3B]' : 'bg-[#0B1117] text-slate-300 border-white/15'
          }`}
        >
          <Flag className="w-3.5 h-3.5" />
          <span>{flagMode ? 'وضع العلم مفعّل' : 'تفعيل وضع العلم'}</span>
        </button>
      </div>

      <div dir="ltr" className="grid grid-cols-9 gap-1 w-full max-w-[360px] aspect-square bg-[#0B1117] p-2 rounded-xl border border-white/12">
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => reveal(r, c)}
              onContextMenu={(e) => {
                e.preventDefault();
                if (!cell.revealed && gameState === 'PLAYING') {
                  const next = board.map((rw) => rw.map((cl) => ({ ...cl })));
                  next[r][c].flagged = !next[r][c].flagged;
                  setBoard(next);
                }
              }}
              className={`rounded-md font-mono font-bold text-sm flex items-center justify-center border transition-colors ${
                cell.revealed
                  ? cell.mine
                    ? 'bg-rose-600 text-white border-rose-300'
                    : 'bg-[#1A2430] border-white/5 text-sky-300'
                  : 'bg-[#263445] hover:bg-[#324459] border-white/15 text-[#E9AE3B]'
              }`}
            >
              {cell.revealed
                ? cell.mine
                  ? '✸'
                  : cell.adj > 0
                    ? toArabicDigits(cell.adj)
                    : ''
                : cell.flagged
                  ? '⚑'
                  : ''}
            </button>
          ))
        )}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {won ? 'كشفت جميع الألغام بنجاح!' : 'انفجر لغم!'}
            </h3>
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
