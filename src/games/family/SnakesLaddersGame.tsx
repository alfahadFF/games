import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const LADDERS: Record<number, number> = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92 };
const SNAKES: Record<number, number> = { 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 };

function cellToCoord(num: number): { r: number; c: number } {
  const zero = num - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colRaw = zero % 10;
  const c = rowFromBottom % 2 === 0 ? colRaw : 9 - colRaw;
  const r = 9 - rowFromBottom;
  return { r, c };
}

export const SnakesLaddersGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [pos, setPos] = useState<[number, number]>([1, 1]);
  const [turn, setTurn] = useState<0 | 1>(0);
  const [dice, setDice] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [winner, setWinner] = useState<0 | 1 | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => { if (timerRef.current) window.clearTimeout(timerRef.current); }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPos([1, 1]);
    setTurn(0);
    setDice(null);
    setWinner(null);
    setStatus('دورك — ارمِ النرد للتقدم نحو الخانة ١٠٠');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const roll = useCallback(
    (p: 0 | 1) => {
      if (gameState !== 'PLAYING' || turn !== p) return;
      const d = 1 + Math.floor(Math.random() * 6);
      setDice(d);
      sound.dice();
      let target = pos[p] + d;
      if (target > 100) target = pos[p];
      let msg = `${p === 0 ? 'أنت' : 'المنافس'} رمى ${toArabicDigits(d)} وتقدم إلى ${toArabicDigits(target)}`;

      if (LADDERS[target]) {
        target = LADDERS[target];
        sound.jump();
        msg = `سلّم! صعد ${p === 0 ? 'أنت' : 'المنافس'} إلى ${toArabicDigits(target)}`;
      } else if (SNAKES[target]) {
        target = SNAKES[target];
        sound.error();
        msg = `ثعبان! تراجع ${p === 0 ? 'أنت' : 'المنافس'} إلى ${toArabicDigits(target)}`;
      }

      const next: [number, number] = [...pos] as [number, number];
      next[p] = target;
      setPos(next);
      setStatus(msg);

      if (target === 100) {
        setWinner(p);
        setGameState('GAME_OVER');
        if (p === 0) sound.victory();
        else sound.gameOver();
        onGameComplete(p === 0 ? 180 : 40, p === 0);
        return;
      }
      setTurn(p === 0 ? 1 : 0);
    },
    [gameState, onGameComplete, pos, turn]
  );

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 1) return;
    timerRef.current = window.setTimeout(() => roll(1), 700);
    return () => { if (timerRef.current) window.clearTimeout(timerRef.current); };
  }, [gameState, roll, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">السلم والثعبان</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            تسابق نحو المربع ١٠٠! اصعد السلالم الذهبية للاختصار وتجنب لدغات الثعابين في طريقك.
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
        </div>
      </div>
    );
  }

  const cells: number[] = [];
  for (let r = 0; r < 10; r++) {
    const rowBottom = 9 - r;
    for (let c = 0; c < 10; c++) {
      const col = rowBottom % 2 === 0 ? c : 9 - c;
      cells.push(rowBottom * 10 + col + 1);
    }
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[520px] grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-6 items-center relative">
      <div className="w-full max-w-[460px] mx-auto aspect-square relative rounded-xl overflow-hidden border-2 border-[#D99B26]/50 bg-[#0B1117]">
        <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
          {cells.map((n) => {
            const isLadder = Boolean(LADDERS[n]);
            const isSnake = Boolean(SNAKES[n]);
            return (
              <div
                key={n}
                className={`border border-white/8 flex flex-col items-center justify-center text-[10px] font-mono select-none ${
                  n === 100
                    ? 'bg-[#D99B26]/30 text-[#E9AE3B] font-bold'
                    : isLadder
                      ? 'bg-emerald-900/40 text-emerald-300'
                      : isSnake
                        ? 'bg-rose-900/40 text-rose-300'
                        : n % 2 === 0
                          ? 'bg-[#131B24] text-slate-400'
                          : 'bg-[#1A2430] text-slate-300'
                }`}
              >
                <span>{toArabicDigits(n)}</span>
                {isLadder && <span className="text-[8px]">↑{toArabicDigits(LADDERS[n])}</span>}
                {isSnake && <span className="text-[8px]">↓{toArabicDigits(SNAKES[n])}</span>}
              </div>
            );
          })}
        </div>

        {/* SVG overlay for ladders and snakes */}
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none">
          {Object.entries(LADDERS).map(([from, to]) => {
            const a = cellToCoord(Number(from));
            const b = cellToCoord(to);
            return (
              <line
                key={`l-${from}`}
                x1={a.c * 10 + 5}
                y1={a.r * 10 + 5}
                x2={b.c * 10 + 5}
                y2={b.r * 10 + 5}
                stroke="#10B981"
                strokeWidth="1.2"
                strokeDasharray="2 1.2"
                opacity="0.7"
              />
            );
          })}
          {Object.entries(SNAKES).map(([from, to]) => {
            const a = cellToCoord(Number(from));
            const b = cellToCoord(to);
            return (
              <line
                key={`s-${from}`}
                x1={a.c * 10 + 5}
                y1={a.r * 10 + 5}
                x2={b.c * 10 + 5}
                y2={b.r * 10 + 5}
                stroke="#F43F5E"
                strokeWidth="1.2"
                opacity="0.7"
              />
            );
          })}
        </svg>

        {/* Tokens */}
        {pos.map((pNum, idx) => {
          const { r, c } = cellToCoord(pNum);
          return (
            <div
              key={idx}
              style={{
                top: `${(r + 0.5) * 10}%`,
                left: `${(c + 0.5) * 10 + (idx === 0 ? -1.4 : 1.4)}%`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 w-[5.5%] h-[5.5%] rounded-full border-2 border-white shadow-lg transition-all duration-300 ${
                idx === 0 ? 'bg-[#E9AE3B] z-20' : 'bg-[#38BDF8] z-10'
              }`}
            />
          );
        })}
      </div>

      <div className="bg-[#0B1117] border border-white/10 rounded-xl p-5 flex flex-col items-center gap-4 text-center">
        <div className="w-full space-y-2 text-xs">
          <div className="flex justify-between px-3 py-2 rounded-lg bg-[#131B24] border border-white/8">
            <span className="text-[#E9AE3B] font-bold">أنت (الذهبي)</span>
            <span className="font-mono">{toArabicDigits(pos[0])} / ١٠٠</span>
          </div>
          <div className="flex justify-between px-3 py-2 rounded-lg bg-[#131B24] border border-white/8">
            <span className="text-sky-400 font-bold">المنافس (الأزرق)</span>
            <span className="font-mono">{toArabicDigits(pos[1])} / ١٠٠</span>
          </div>
        </div>
        <div className="w-16 h-16 rounded-xl bg-[#FAF8F3] border-2 border-[#D99B26] flex items-center justify-center font-mono text-3xl font-extrabold text-[#111827]">
          {dice ? toArabicDigits(dice) : '؟'}
        </div>
        <p className="text-xs text-slate-300 min-h-[2.5rem]">{status}</p>
        <button
          type="button"
          disabled={turn !== 0 || gameState !== 'PLAYING'}
          onClick={() => roll(0)}
          className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-45 text-[#0B1117] font-bold rounded-lg"
        >
          {turn === 0 ? 'ارمِ النرد' : 'دور المنافس...'}
        </button>
      </div>

      {gameState === 'GAME_OVER' && winner !== null && (
        <div className="absolute inset-0 bg-[#0B1117]/90 flex items-center justify-center p-4 z-30 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 0 ? 'وصلت إلى ١٠٠! مبروك الفوز' : 'سبقك المنافس إلى ١٠٠'}
            </h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
