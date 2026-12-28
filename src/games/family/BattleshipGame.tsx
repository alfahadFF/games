import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const SIZE = 8;
const FLEET = [4, 3, 3, 2, 2];

type CellState = 'empty' | 'ship' | 'hit' | 'miss';

function placeRandomFleet(): { grid: CellState[][]; ships: [number, number][][] } {
  const grid: CellState[][] = Array.from({ length: SIZE }, () => Array(SIZE).fill('empty'));
  const ships: [number, number][][] = [];

  for (const len of FLEET) {
    let placed = false;
    while (!placed) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? SIZE : SIZE - len + 1));
      const c = Math.floor(Math.random() * (horiz ? SIZE - len + 1 : SIZE));
      const coords: [number, number][] = [];
      let ok = true;
      for (let k = 0; k < len; k++) {
        const nr = horiz ? r : r + k;
        const nc = horiz ? c + k : c;
        if (grid[nr][nc] !== 'empty') {
          ok = false;
          break;
        }
        coords.push([nr, nc]);
      }
      if (ok) {
        coords.forEach(([nr, nc]) => (grid[nr][nc] = 'ship'));
        ships.push(coords);
        placed = true;
      }
    }
  }
  return { grid, ships };
}

export const BattleshipGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [playerGrid, setPlayerGrid] = useState<CellState[][]>([]);
  const [botGrid, setBotGrid] = useState<CellState[][]>([]);
  const [turn, setTurn] = useState<'player' | 'bot'>('player');
  const [status, setStatus] = useState('');
  const [winner, setWinner] = useState<'player' | 'bot' | null>(null);
  const [shots, setShots] = useState(0);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPlayerGrid(placeRandomFleet().grid);
    setBotGrid(placeRandomFleet().grid);
    setTurn('player');
    setWinner(null);
    setShots(0);
    setStatus('دورك — أطلق صاروخاً على أسطول الخصم');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const countRemainingShips = (g: CellState[][]) => g.flat().filter((c) => c === 'ship').length;

  const fireAtBot = (r: number, c: number) => {
    if (gameState !== 'PLAYING' || turn !== 'player') return;
    const cell = botGrid[r][c];
    if (cell === 'hit' || cell === 'miss') return;

    const next = botGrid.map((row) => [...row]);
    const isHit = cell === 'ship';
    next[r][c] = isHit ? 'hit' : 'miss';
    setBotGrid(next);
    const nextShots = shots + 1;
    setShots(nextShots);

    if (isHit) sound.trickWin();
    else sound.pop();

    if (countRemainingShips(next) === 0) {
      setWinner('player');
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(Math.max(100, 640 - nextShots * 8));
      return;
    }

    setTurn('bot');
    setStatus(isHit ? 'إصابة مباشرة! دور الخصم...' : 'في الماء · دور الخصم...');
  };

  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 'bot') return;
    timerRef.current = window.setTimeout(() => {
      const candidates: [number, number][] = [];
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (playerGrid[r][c] === 'empty' || playerGrid[r][c] === 'ship') candidates.push([r, c]);
        }
      }
      if (candidates.length === 0) return;
      const [r, c] = candidates[Math.floor(Math.random() * candidates.length)];
      const next = playerGrid.map((row) => [...row]);
      const isHit = next[r][c] === 'ship';
      next[r][c] = isHit ? 'hit' : 'miss';
      setPlayerGrid(next);
      if (isHit) sound.error();
      else sound.click();

      if (countRemainingShips(next) === 0) {
        setWinner('bot');
        setGameState('GAME_OVER');
        sound.gameOver();
        return;
      }
      setTurn('player');
      setStatus(isHit ? 'أصاب الخصم إحدى سفنك! دورك للرد' : 'أخطأ الخصم · دورك');
    }, 520);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [gameState, playerGrid, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">حرب السفن البحرية</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            أغرق سفن الخصم الخمس المختبئة في الرادار قبل أن يعثر على أسطولك!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ المعركة البحرية
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 space-y-5 relative">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm tabular-nums">
        <span>أسطولك المتبقي: <strong className="text-emerald-400">{toArabicDigits(countRemainingShips(playerGrid))}</strong></span>
        <span className="font-bold text-[#E9AE3B]">{status}</span>
        <span>أسطول الخصم: <strong className="text-rose-400">{toArabicDigits(countRemainingShips(botGrid))}</strong></span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" dir="ltr">
        {/* Enemy Radar */}
        <div className="space-y-2 text-center">
          <p className="text-xs font-bold text-[#E9AE3B]">رادار الخصم (اضغط للقصف)</p>
          <div className="aspect-square max-w-[340px] mx-auto grid grid-cols-8 gap-1 bg-[#0B1117] p-2 rounded-xl border border-white/10">
            {botGrid.flatMap((row, r) =>
              row.map((cell, c) => (
                <button
                  key={`b-${r}-${c}`}
                  type="button"
                  disabled={turn !== 'player' || cell === 'hit' || cell === 'miss'}
                  onClick={() => fireAtBot(r, c)}
                  className={`rounded-sm flex items-center justify-center text-xs font-bold transition-colors ${
                    cell === 'hit'
                      ? 'bg-rose-600 text-white'
                      : cell === 'miss'
                        ? 'bg-[#1A2838] text-slate-500'
                        : 'bg-[#12263A] hover:bg-[#1E3B58] cursor-crosshair'
                  }`}
                >
                  {cell === 'hit' ? '✕' : cell === 'miss' ? '•' : ''}
                </button>
              ))
            )}
          </div>
        </div>

        {/* Player Fleet */}
        <div className="space-y-2 text-center">
          <p className="text-xs font-bold text-slate-300">أسطولك</p>
          <div className="aspect-square max-w-[340px] mx-auto grid grid-cols-8 gap-1 bg-[#0B1117] p-2 rounded-xl border border-white/10">
            {playerGrid.flatMap((row, r) =>
              row.map((cell, c) => (
                <div
                  key={`p-${r}-${c}`}
                  className={`rounded-sm flex items-center justify-center text-xs font-bold ${
                    cell === 'hit'
                      ? 'bg-rose-600 text-white'
                      : cell === 'ship'
                        ? 'bg-emerald-700/80 border border-emerald-400/50'
                        : cell === 'miss'
                          ? 'bg-[#1A2838] text-slate-500'
                          : 'bg-[#102030]'
                  }`}
                >
                  {cell === 'hit' ? '✕' : cell === 'miss' ? '•' : ''}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {gameState === 'GAME_OVER' && winner && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 'player' ? 'انتصار بحري! أغرقت الأسطول' : 'غرق أسطولك!'}
            </h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              معركة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
