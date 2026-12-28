import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

// 9x9 procedural DFS maze
const SIZE = 9;

interface Cell {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

function buildMaze(): Cell[][] {
  const grid: Cell[][] = Array.from({ length: SIZE }, () =>
    Array.from({ length: SIZE }, () => ({ top: true, right: true, bottom: true, left: true }))
  );
  const vis: boolean[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));

  function carve(r: number, c: number) {
    vis[r][c] = true;
    const dirs = [
      { dr: -1, dc: 0, w: 'top' as const, opp: 'bottom' as const },
      { dr: 0, dc: 1, w: 'right' as const, opp: 'left' as const },
      { dr: 1, dc: 0, w: 'bottom' as const, opp: 'top' as const },
      { dr: 0, dc: -1, w: 'left' as const, opp: 'right' as const },
    ].sort(() => Math.random() - 0.5);

    for (const d of dirs) {
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && !vis[nr][nc]) {
        grid[r][c][d.w] = false;
        grid[nr][nc][d.opp] = false;
        carve(nr, nc);
      }
    }
  }
  carve(0, 0);
  return grid;
}

export const MazeRaceGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [maze, setMaze] = useState<Cell[][]>(() => buildMaze());
  const [player, setPlayer] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);

  const startGame = useCallback(() => {
    setMaze(buildMaze());
    setPlayer({ r: 0, c: 0 });
    setMoves(0);
    setSeconds(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [gameState]);

  const move = useCallback(
    (dir: 'up' | 'down' | 'left' | 'right') => {
      if (gameState !== 'PLAYING') return;
      const cell = maze[player.r][player.c];
      let nr = player.r;
      let nc = player.c;
      if (dir === 'up' && !cell.top) nr--;
      else if (dir === 'down' && !cell.bottom) nr++;
      else if (dir === 'right' && !cell.right) nc++;
      else if (dir === 'left' && !cell.left) nc--;
      else {
        sound.error();
        return;
      }

      sound.click();
      setPlayer({ r: nr, c: nc });
      const nm = moves + 1;
      setMoves(nm);

      if (nr === SIZE - 1 && nc === SIZE - 1) {
        const pts = Math.max(80, 250 - seconds * 3 - nm);
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(pts, true);
      }
    },
    [gameState, maze, moves, onGameComplete, player, seconds]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING') return;
      if (e.key === 'ArrowUp') { e.preventDefault(); move('up'); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); move('down'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); move('right'); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); move('left'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, move]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">سباق المتاهات</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            أرشد النجم الذهبي من زاوية البداية إلى نجمة الهدف في الزاوية المقابلة عبر ممرات المتاهة المتجددة!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ السباق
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
      <div className="w-full flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">الوقت: {toArabicDigits(seconds)} ث</span>
        <span className="text-slate-300">الخطوات: {toArabicDigits(moves)}</span>
      </div>

      <div
        dir="ltr"
        className="w-full max-w-[360px] aspect-square bg-[#0B1117] p-2 rounded-xl border border-white/15 grid grid-cols-9"
      >
        {maze.map((row, r) =>
          row.map((cell, c) => {
            const isPlayer = player.r === r && player.c === c;
            const isGoal = r === SIZE - 1 && c === SIZE - 1;
            return (
              <div
                key={`${r}-${c}`}
                style={{
                  borderTop: cell.top ? '2px solid #D99B26' : '2px solid transparent',
                  borderRight: cell.right ? '2px solid #D99B26' : '2px solid transparent',
                  borderBottom: cell.bottom ? '2px solid #D99B26' : '2px solid transparent',
                  borderLeft: cell.left ? '2px solid #D99B26' : '2px solid transparent',
                }}
                className="flex items-center justify-center relative"
              >
                {isGoal && !isPlayer && <span className="text-emerald-400 text-lg">★</span>}
                {isPlayer && (
                  <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#E9AE3B] border-2 border-white shadow" />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Touch / Click Arrows */}
      <div dir="ltr" className="grid grid-cols-3 gap-2 w-40">
        <div />
        <button type="button" onClick={() => move('up')} className="py-2.5 bg-[#1A2430] hover:bg-[#243140] rounded-lg font-bold text-white border border-white/10">↑</button>
        <div />
        <button type="button" onClick={() => move('left')} className="py-2.5 bg-[#1A2430] hover:bg-[#243140] rounded-lg font-bold text-white border border-white/10">←</button>
        <button type="button" onClick={() => move('down')} className="py-2.5 bg-[#1A2430] hover:bg-[#243140] rounded-lg font-bold text-white border border-white/10">↓</button>
        <button type="button" onClick={() => move('right')} className="py-2.5 bg-[#1A2430] hover:bg-[#243140] rounded-lg font-bold text-white border border-white/10">→</button>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">وصلتما للنهاية!</h3>
            <p className="text-sm text-slate-300 tabular-nums">
              الزمن: {toArabicDigits(seconds)} ثانية · الخطوات: {toArabicDigits(moves)}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              متاهة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
