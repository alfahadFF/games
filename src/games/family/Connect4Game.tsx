import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const ROWS = 6;
const COLS = 7;
type Cell = 0 | 1 | 2;

function checkWin(board: Cell[][], p: Cell): boolean {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (c + 3 < COLS && [0, 1, 2, 3].every((k) => board[r][c + k] === p)) return true;
      if (r + 3 < ROWS && [0, 1, 2, 3].every((k) => board[r + k][c] === p)) return true;
      if (r + 3 < ROWS && c + 3 < COLS && [0, 1, 2, 3].every((k) => board[r + k][c + k] === p)) return true;
      if (r + 3 < ROWS && c - 3 >= 0 && [0, 1, 2, 3].every((k) => board[r + k][c - k] === p)) return true;
    }
  }
  return false;
}

function dropRow(board: Cell[][], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

export const Connect4Game: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [board, setBoard] = useState<Cell[][]>(() => Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
  const [turn, setTurn] = useState<1 | 2>(1);
  const [winner, setWinner] = useState<0 | 1 | 2 | 'draw'>(0);
  const [moves, setMoves] = useState(0);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setBoard(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
    setTurn(1);
    setWinner(0);
    setMoves(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const makeDrop = useCallback(
    (col: number, player: 1 | 2) => {
      const r = dropRow(board, col);
      if (r < 0) return;
      const next = board.map((row) => [...row]);
      next[r][col] = player;
      setBoard(next);
      setMoves((m) => m + 1);
      sound.tileMerge();

      if (checkWin(next, player)) {
        setWinner(player);
        setGameState('GAME_OVER');
        const won = player === 1;
        if (won) sound.victory();
        else sound.gameOver();
        onGameComplete(won ? Math.max(80, 220 - moves * 4) : 25, won);
        return;
      }
      if (next[0].every((c) => c !== 0)) {
        setWinner('draw');
        setGameState('GAME_OVER');
        onGameComplete(50, false);
        return;
      }
      setTurn(player === 1 ? 2 : 1);
    },
    [board, moves, onGameComplete]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 2) return;
    timerRef.current = window.setTimeout(() => {
      const validCols = Array.from({ length: COLS }, (_, c) => c).filter((c) => dropRow(board, c) >= 0);
      if (validCols.length === 0) return;
      // Win if possible, else block player 1, else center preference
      for (const c of validCols) {
        const r = dropRow(board, c);
        const test = board.map((row) => [...row]);
        test[r][c] = 2;
        if (checkWin(test, 2)) { makeDrop(c, 2); return; }
      }
      for (const c of validCols) {
        const r = dropRow(board, c);
        const test = board.map((row) => [...row]);
        test[r][c] = 1;
        if (checkWin(test, 1)) { makeDrop(c, 2); return; }
      }
      const pref = [3, 2, 4, 1, 5, 0, 6].filter((c) => validCols.includes(c));
      makeDrop(pref[0] ?? validCols[0], 2);
    }, 450);
    return () => { if (timerRef.current) window.clearTimeout(timerRef.current); };
  }, [board, gameState, makeDrop, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">أربعة على التوالي</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            أسقط أقراصك الذهبية في الأعمدة السبعة وحاول وصل ٤ أقراص أفقياً أو عمودياً أو قطرياً قبل الكمبيوتر!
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col items-center justify-center gap-5 relative">
      <div className="flex items-center justify-between w-full max-w-md text-xs sm:text-sm">
        <span className={`font-bold ${turn === 1 ? 'text-[#E9AE3B]' : 'text-slate-400'}`}>
          {turn === 1 ? 'دورك (الذهبي)' : 'دور الكمبيوتر (الأحمر)...'}
        </span>
        <span className="text-slate-400 tabular-nums">الحركات: {toArabicDigits(moves)}</span>
      </div>

      <div className="bg-[#1D4ED8] p-3 rounded-2xl border-2 border-blue-400/30 shadow-2xl">
        <div className="grid grid-cols-7 gap-2">
          {board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                disabled={turn !== 1 || gameState !== 'PLAYING' || dropRow(board, c) < 0}
                onClick={() => makeDrop(c, 1)}
                aria-label={`العمود ${c + 1}`}
                className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#0B1117] flex items-center justify-center p-1 hover:ring-2 hover:ring-[#E9AE3B]/60 transition-all"
              >
                {cell !== 0 && (
                  <span
                    className={`w-full h-full rounded-full animate-disc-drop ${
                      cell === 1 ? 'bg-[#E9AE3B] shadow-inner' : 'bg-[#DC2626] shadow-inner'
                    }`}
                  />
                )}
              </button>
            ))
          )}
        </div>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 1 ? 'رائع! أربعة على التوالي!' : winner === 2 ? 'فاز الكمبيوتر هذه المرة' : 'تعادل كامل!'}
            </h3>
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
