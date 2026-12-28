import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const BLOCK_TYPES = [
  { id: 'wall', label: 'حائط', hex: '#D97706' },
  { id: 'tower', label: 'برج', hex: '#2563EB' },
  { id: 'garden', label: 'حديقة', hex: '#16A34A' },
  { id: 'roof', label: 'سقف', hex: '#DC2626' },
];

export const KidsBlockAndTreasureGame: React.FC<GameComponentProps & { mode: 'blocks' | 'treasure' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Blocks mode: 6x6 build grid
  const [grid, setGrid] = useState<(string | null)[][]>(() => Array.from({ length: 6 }, () => Array(6).fill(null)));
  const [brush, setBrush] = useState(BLOCK_TYPES[0]);

  // Treasure mode: 6x6 hot/cold compass hunt
  const [treasurePos, setTreasurePos] = useState<{ r: number; c: number }>({ r: 2, c: 3 });
  const [dug, setDug] = useState<Record<string, string>>({});
  const [tries, setTries] = useState(0);
  const [hint, setHint] = useState('اضغط أي مربع للحفر والبحث عن الصندوق الذهبي');

  const startGame = useCallback(() => {
    setGrid(Array.from({ length: 6 }, () => Array(6).fill(null)));
    setBrush(BLOCK_TYPES[0]);
    setTreasurePos({ r: Math.floor(Math.random() * 6), c: Math.floor(Math.random() * 6) });
    setDug({});
    setTries(0);
    setHint('اضغط أي مربع للحفر والبحث عن الصندوق الذهبي');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const placeBlock = (r: number, c: number) => {
    sound.pop();
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = next[r][c] === brush.hex ? null : brush.hex;
      const count = next.flat().filter(Boolean).length;
      onScoreUpdate?.(count * 10);
      return next;
    });
  };

  const digCell = (r: number, c: number) => {
    const key = `${r}-${c}`;
    if (dug[key]) return;
    const nt = tries + 1;
    setTries(nt);

    if (r === treasurePos.r && c === treasurePos.c) {
      sound.victory();
      setDug((prev) => ({ ...prev, [key]: '★' }));
      setHint('وجدتما الكنز الذهبي!');
      setGameState('GAME_OVER');
      onGameComplete(Math.max(80, 220 - nt * 12), true);
      return;
    }

    const dist = Math.abs(r - treasurePos.r) + Math.abs(c - treasurePos.c);
    const label = dist === 1 ? 'ساخن جداً!' : dist <= 3 ? 'دافئ' : 'بارد';
    sound.click();
    setDug((prev) => ({ ...prev, [key]: label }));
    setHint(`النتيجة: ${label} — استمرا في التعاون!`);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'blocks' ? 'بناء المكعبات' : 'البحث عن الكنز'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'blocks'
              ? 'صمّما معاً قلعة أو بيتاً ملوناً برص المكعبات الهندسية على لوحة البناء!'
              : 'احفر في الخريطة واتبع إشارات (ساخن / دافئ / بارد) لتحديد مكان الكنز المدفون.'}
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

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-4 relative">
      {mode === 'blocks' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex flex-wrap gap-2">
              {BLOCK_TYPES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => { sound.click(); setBrush(b); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 border ${
                    brush.id === b.id ? 'border-white bg-[#1A2430] text-white' : 'border-white/10 text-slate-300'
                  }`}
                >
                  <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: b.hex }} />
                  {b.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                const count = grid.flat().filter(Boolean).length;
                sound.victory();
                setGameState('GAME_OVER');
                onGameComplete(60 + count * 10, true);
              }}
              className="px-4 py-1.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg text-xs"
            >
              حفظ البناء
            </button>
          </div>
          <div className="grid grid-cols-6 gap-2 max-w-sm w-full mx-auto">
            {grid.map((row, r) =>
              row.map((cell, c) => (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => placeBlock(r, c)}
                  style={cell ? { backgroundColor: cell } : undefined}
                  className={`aspect-square rounded-lg border transition-transform hover:scale-105 ${
                    cell ? 'border-white/40 shadow-md' : 'bg-[#0B1117] border-white/12'
                  }`}
                />
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
            <span className="text-[#E9AE3B] font-bold">{hint}</span>
            <span className="text-slate-300">المحاولات: {toArabicDigits(tries)}</span>
          </div>
          <div className="grid grid-cols-6 gap-2 max-w-sm w-full mx-auto">
            {Array.from({ length: 6 }, (_, r) =>
              Array.from({ length: 6 }, (_, c) => {
                const key = `${r}-${c}`;
                const val = dug[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => digCell(r, c)}
                    className={`aspect-square rounded-lg border text-[10px] font-bold flex items-center justify-center ${
                      val === '★'
                        ? 'bg-[#D99B26] text-[#0B1117] border-white text-xl'
                        : val === 'ساخن جداً!'
                          ? 'bg-rose-600/40 border-rose-400 text-rose-200'
                          : val === 'دافئ'
                            ? 'bg-amber-600/35 border-amber-400 text-amber-200'
                            : val === 'بارد'
                              ? 'bg-sky-900/40 border-sky-400/40 text-sky-200'
                              : 'bg-[#1A2430] border-white/15 hover:border-[#D99B26] text-slate-400'
                    }`}
                  >
                    {val ?? '؟'}
                  </button>
                );
              })
            )}
          </div>
        </>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {mode === 'blocks' ? 'بناء مبدع!' : 'عثرتما على الكنز!'}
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
