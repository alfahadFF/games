import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const SHAPES = [
  { id: 'circle', label: 'دائرة' },
  { id: 'square', label: 'مربع' },
  { id: 'triangle', label: 'مثلث' },
  { id: 'star', label: 'نجمة' },
];
const COLORS = [
  { id: 'red', label: 'حمراء', hex: '#EF4444' },
  { id: 'blue', label: 'زرقاء', hex: '#3B82F6' },
  { id: 'green', label: 'خضراء', hex: '#10B981' },
  { id: 'gold', label: 'صفراء', hex: '#F59E0B' },
];

interface Item {
  shape: typeof SHAPES[number];
  color: typeof COLORS[number];
}

function renderShape(shapeId: string, hex: string) {
  return (
    <svg viewBox="0 0 60 60" className="w-12 h-12">
      {shapeId === 'circle' && <circle cx="30" cy="30" r="22" fill={hex} />}
      {shapeId === 'square' && <rect x="10" y="10" width="40" height="40" rx="5" fill={hex} />}
      {shapeId === 'triangle' && <polygon points="30,8 52,50 8,50" fill={hex} />}
      {shapeId === 'star' && <polygon points="30,6 37,22 54,22 40,33 45,50 30,40 15,50 20,33 6,22 23,22" fill={hex} />}
    </svg>
  );
}

export const ShapeColorMatchGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [target, setTarget] = useState<Item>({ shape: SHAPES[0], color: COLORS[0] });
  const [choices, setChoices] = useState<Item[]>([]);
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);

  const nextRound = useCallback((r: number, curScore: number) => {
    const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    const ans: Item = { shape: s, color: c };
    const pool: Item[] = [ans];
    while (pool.length < 6) {
      const rs = SHAPES[Math.floor(Math.random() * SHAPES.length)];
      const rc = COLORS[Math.floor(Math.random() * COLORS.length)];
      if (!pool.some((p) => p.shape.id === rs.id && p.color.id === rc.id)) {
        pool.push({ shape: rs, color: rc });
      }
    }
    setTarget(ans);
    setChoices(pool.sort(() => Math.random() - 0.5));
    setRound(r);
    setScore(curScore);
  }, []);

  const startGame = useCallback(() => {
    nextRound(1, 0);
    setGameState('PLAYING');
    sound.click();
  }, [nextRound]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const pick = (item: Item) => {
    const ok = item.shape.id === target.shape.id && item.color.id === target.color.id;
    if (ok) {
      sound.success();
      const ns = score + 20;
      onScoreUpdate?.(ns);
      if (round >= 8) {
        sound.victory();
        setScore(ns);
        setGameState('GAME_OVER');
        onGameComplete(ns, true);
      } else {
        nextRound(round + 1, ns);
      }
    } else {
      sound.error();
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">مطابقة الأشكال والألوان</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            اقرأ المطلوب مع طفلك واختر البطاقة التي تجمع الشكل واللون الصحيحين معاً!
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 min-h-[460px] flex flex-col justify-between gap-6 relative">
      <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span>الجولة {toArabicDigits(round)} / ٨</span>
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
      </div>

      <div className="text-center space-y-2">
        <p className="text-xs text-slate-400">ابحثا معاً عن:</p>
        <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
          {target.shape.label} {target.color.label}
        </h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-w-lg w-full mx-auto">
        {choices.map((item, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => pick(item)}
            className="p-5 rounded-xl bg-[#0B1117] border border-white/12 hover:border-[#D99B26] flex items-center justify-center transition-transform hover:scale-105"
          >
            {renderShape(item.shape.id, item.color.hex)}
          </button>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنتما!</h3>
            <p className="text-sm text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score)} نقطة</p>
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
