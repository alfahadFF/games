import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type Cell = '' | 'X' | 'O';

function checkWinner(board: Cell[], size: number): { winner: Cell; line: number[] } | null {
  // Check rows, cols, diagonals (3 in a row on 3x3, or 3 in a row on 4x4? On 4x4 require 4 in a row)
  const lines: number[][] = [];
  for (let r = 0; r < size; r++) {
    lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  }
  for (let c = 0; c < size; c++) {
    lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  }
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));

  for (const line of lines) {
    const first = board[line[0]];
    if (first && line.every((idx) => board[idx] === first)) {
      return { winner: first, line };
    }
  }
  return null;
}

function minimax3(b: Cell[], isMax: boolean): number {
  const res = checkWinner(b, 3);
  if (res?.winner === 'O') return 10;
  if (res?.winner === 'X') return -10;
  if (b.every(Boolean)) return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (!b[i]) {
      b[i] = isMax ? 'O' : 'X';
      const val = minimax3(b, !isMax);
      b[i] = '';
      best = isMax ? Math.max(best, val) : Math.min(best, val);
    }
  }
  return best;
}

export const TicTacToeGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [size, setSize] = useState<3 | 4>(3);
  const [mode, setMode] = useState<'bot' | 'pvp'>('bot');
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(''));
  const [turn, setTurn] = useState<'X' | 'O'>('X');
  const [winLine, setWinLine] = useState<number[]>([]);
  const [result, setResult] = useState<'X' | 'O' | 'draw' | null>(null);
  const [scores, setScores] = useState({ x: 0, o: 0 });

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startRound = useCallback(
    (s: 3 | 4 = size, m: 'bot' | 'pvp' = mode) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      setSize(s);
      setMode(m);
      setBoard(Array(s * s).fill(''));
      setTurn('X');
      setWinLine([]);
      setResult(null);
      setGameState('PLAYING');
      sound.click();
    },
    [mode, size]
  );

  useEffect(() => {
    if (restartKey > 0) startRound(size, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const placeMark = useCallback(
    (idx: number, who: 'X' | 'O') => {
      if (board[idx] || result) return;
      const next = [...board];
      next[idx] = who;
      setBoard(next);
      sound.cardPlay();

      const w = checkWinner(next, size);
      if (w && (w.winner === 'X' || w.winner === 'O')) {
        setWinLine(w.line);
        setResult(w.winner);
        setGameState('GAME_OVER');
        setScores((prev) => {
          const updated = {
            x: w.winner === 'X' ? prev.x + 1 : prev.x,
            o: w.winner === 'O' ? prev.o + 1 : prev.o,
          };
          if (w.winner === 'X') {
            sound.victory();
            onGameComplete(updated.x * 50);
          } else {
            sound.gameOver();
          }
          return updated;
        });
        return;
      }

      if (next.every(Boolean)) {
        setResult('draw');
        setGameState('GAME_OVER');
        sound.click();
        return;
      }
      setTurn(who === 'X' ? 'O' : 'X');
    },
    [board, onGameComplete, result, size]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'bot' || turn !== 'O' || result) return;
    timerRef.current = window.setTimeout(() => {
      const empty = board.map((v, i) => (v === '' ? i : -1)).filter((i) => i !== -1);
      if (empty.length === 0) return;

      if (size === 3) {
        let bestMove = empty[0];
        let bestVal = -Infinity;
        for (const i of empty) {
          const copy = [...board];
          copy[i] = 'O';
          const v = minimax3(copy, false);
          if (v > bestVal) {
            bestVal = v;
            bestMove = i;
          }
        }
        placeMark(bestMove, 'O');
      } else {
        placeMark(empty[Math.floor(Math.random() * empty.length)], 'O');
      }
    }, 360);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [board, gameState, mode, placeMark, result, size, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">إكس أو (X - O)</h2>
          <p className="text-sm sm:text-base text-slate-300">
            اختر حجم اللوحة (٣×٣ الكلاسيكية أو ٤×٤ الموسّعة) وتحدَّ الذكاء الاصطناعي أو صديقاً.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex p-1 bg-[#0B1117] rounded-lg border border-white/10">
              {([3, 4] as (3 | 4)[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSize(sz)}
                  className={`px-4 py-2 text-xs font-bold rounded-md ${size === sz ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
                >
                  {sz === 3 ? '٣ × ٣' : '٤ × ٤'}
                </button>
              ))}
            </div>
            <div className="inline-flex p-1 bg-[#0B1117] rounded-lg border border-white/10">
              <button
                type="button"
                onClick={() => setMode('bot')}
                className={`px-4 py-2 text-xs font-bold rounded-md ${mode === 'bot' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
              >
                ضد الكمبيوتر
              </button>
              <button
                type="button"
                onClick={() => setMode('pvp')}
                className={`px-4 py-2 text-xs font-bold rounded-md ${mode === 'pvp' ? 'bg-[#D99B26] text-[#0B1117]' : 'text-slate-300'}`}
              >
                لاعبان معاً
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => startRound(size, mode)}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ اللعب
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 flex flex-col items-center gap-5">
      <div className="w-full max-w-[360px] flex items-center justify-between text-xs sm:text-sm tabular-nums">
        <span className="text-[#E9AE3B] font-bold">X: {toArabicDigits(scores.x)}</span>
        <span className="text-white font-bold">
          {result
            ? result === 'draw'
              ? 'تعادل!'
              : `فاز ${result}!`
            : `دور ${turn}`}
        </span>
        <span className="text-sky-400 font-bold">O: {toArabicDigits(scores.o)}</span>
      </div>

      <div
        dir="ltr"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        className="w-full max-w-[360px] aspect-square grid gap-2.5 bg-[#0B1117] p-3 rounded-xl border border-white/10"
      >
        {board.map((val, idx) => (
          <button
            key={idx}
            type="button"
            disabled={Boolean(val) || Boolean(result) || (mode === 'bot' && turn === 'O')}
            onClick={() => placeMark(idx, turn)}
            className={`rounded-xl font-mono text-4xl sm:text-5xl font-extrabold flex items-center justify-center border transition-colors ${
              winLine.includes(idx)
                ? 'bg-emerald-800/60 border-emerald-400'
                : 'bg-[#17212C] hover:bg-[#202E3D] border-white/10'
            } ${val === 'X' ? 'text-[#E9AE3B]' : 'text-sky-400'}`}
          >
            {val}
          </button>
        ))}
      </div>

      {result && (
        <button
          type="button"
          onClick={() => startRound(size, mode)}
          className="px-8 py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
        >
          جولة جديدة
        </button>
      )}
    </div>
  );
};
