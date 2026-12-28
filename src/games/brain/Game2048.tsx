import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type Grid = number[][];

const TILE_COLORS: Record<number, string> = {
  0: 'bg-[#0B1117] text-transparent',
  2: 'bg-[#1E293B] text-white',
  4: 'bg-[#334155] text-white',
  8: 'bg-[#B45309] text-white',
  16: 'bg-[#D97706] text-white',
  32: 'bg-[#EA580C] text-white',
  64: 'bg-[#DC2626] text-white',
  128: 'bg-[#E9AE3B] text-[#0B1117]',
  256: 'bg-[#F59E0B] text-[#0B1117]',
  512: 'bg-[#10B981] text-white',
  1024: 'bg-[#0EA5E9] text-white',
  2048: 'bg-[#FACC15] text-[#0B1117]',
};

function spawnTile(g: Grid): Grid {
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (g[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return g;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = g.map((row) => [...row]);
  next[r][c] = Math.random() < 0.85 ? 2 : 4;
  return next;
}

function slideRowLeft(row: number[]): { row: number[]; gained: number } {
  const filtered = row.filter((v) => v !== 0);
  let gained = 0;
  for (let i = 0; i < filtered.length - 1; i++) {
    if (filtered[i] === filtered[i + 1]) {
      filtered[i] *= 2;
      gained += filtered[i];
      filtered[i + 1] = 0;
    }
  }
  const compact = filtered.filter((v) => v !== 0);
  while (compact.length < 4) compact.push(0);
  return { row: compact, gained };
}

function canMoveAny(g: Grid): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (g[r][c] === 0) return true;
      if (c < 3 && g[r][c] === g[r][c + 1]) return true;
      if (r < 3 && g[r][c] === g[r + 1][c]) return true;
    }
  }
  return false;
}

export const Game2048: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [grid, setGrid] = useState<Grid>(() => spawnTile(spawnTile(Array.from({ length: 4 }, () => Array(4).fill(0)))));
  const [score, setScore] = useState(0);

  const startGame = useCallback(() => {
    const empty: Grid = Array.from({ length: 4 }, () => Array(4).fill(0));
    setGrid(spawnTile(spawnTile(empty)));
    setScore(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (gameState !== 'PLAYING') return;
      let working = grid.map((r) => [...r]);
      let gained = 0;

      const rotateCW = (m: Grid): Grid =>
        m[0].map((_, c) => m.map((row) => row[c]).reverse());

      if (dir === 'up') working = rotateCW(rotateCW(rotateCW(working)));
      else if (dir === 'right') working = rotateCW(rotateCW(working));
      else if (dir === 'down') working = rotateCW(working);

      const slid = working.map((row) => {
        const res = slideRowLeft(row);
        gained += res.gained;
        return res.row;
      });

      let restored = slid;
      if (dir === 'up') restored = rotateCW(slid);
      else if (dir === 'right') restored = rotateCW(rotateCW(slid));
      else if (dir === 'down') restored = rotateCW(rotateCW(rotateCW(slid)));

      const changed = JSON.stringify(restored) !== JSON.stringify(grid);
      if (!changed) return;

      const spawned = spawnTile(restored);
      setGrid(spawned);
      const ns = score + gained;
      setScore(ns);
      onScoreUpdate?.(ns);
      if (gained > 0) sound.tileMerge();
      else sound.click();

      if (!canMoveAny(spawned)) {
        sound.gameOver();
        setGameState('GAME_OVER');
        onGameComplete(ns, spawned.flat().some((v) => v >= 2048));
      }
    },
    [gameState, grid, onGameComplete, onScoreUpdate, score]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); move('left'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); move('right'); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move('up'); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); move('down'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, move]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-mono">2048</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            حرّك البلاطات في الاتجاهات الأربعة لدمج الأرقام المتطابقة والوصول إلى بلاطة ٢٠٤٨!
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[500px] flex flex-col items-center justify-between gap-4 relative">
      <div className="w-full max-w-sm flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
        <span className="text-slate-400 text-xs">الأسهم أو الأزرار للتحريك</span>
      </div>

      <div dir="ltr" className="grid grid-cols-4 gap-2.5 w-full max-w-[340px] aspect-square bg-[#090E14] p-3 rounded-xl border border-white/12">
        {grid.flat().map((val, i) => (
          <div
            key={i}
            className={`rounded-lg flex items-center justify-center font-mono text-xl sm:text-2xl font-extrabold transition-all ${
              TILE_COLORS[val] ?? 'bg-[#E9AE3B] text-[#0B1117]'
            }`}
          >
            {val > 0 ? toArabicDigits(val) : ''}
          </div>
        ))}
      </div>

      <div dir="ltr" className="grid grid-cols-3 gap-2 w-40">
        <div />
        <button type="button" onClick={() => move('up')} className="py-2 bg-[#1A2430] rounded-lg border border-white/10 text-white font-bold">↑</button>
        <div />
        <button type="button" onClick={() => move('left')} className="py-2 bg-[#1A2430] rounded-lg border border-white/10 text-white font-bold">←</button>
        <button type="button" onClick={() => move('down')} className="py-2 bg-[#1A2430] rounded-lg border border-white/10 text-white font-bold">↓</button>
        <button type="button" onClick={() => move('right')} className="py-2 bg-[#1A2430] rounded-lg border border-white/10 text-white font-bold">→</button>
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
