import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface Balloon {
  id: number;
  x: number;
  y: number;
  speed: number;
  colorKey: string;
  hex: string;
  label: string;
}

const TARGET_COLORS = [
  { key: 'red', hex: '#EF4444', label: 'الأحمر' },
  { key: 'blue', hex: '#3B82F6', label: 'الأزرق' },
  { key: 'green', hex: '#10B981', label: 'الأخضر' },
  { key: 'gold', hex: '#F59E0B', label: 'الأصفر' },
];

export const BalloonPopGame: React.FC<GameComponentProps> = ({
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [balloons, setBalloons] = useState<Balloon[]>([]);
  const [target, setTarget] = useState(TARGET_COLORS[0]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(35);
  const nextId = useRef(1);

  const startGame = useCallback(() => {
    setBalloons([]);
    setScore(0);
    setTimeLeft(35);
    setTarget(TARGET_COLORS[Math.floor(Math.random() * TARGET_COLORS.length)]);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const t = window.setInterval(() => {
      setTimeLeft((sec) => Math.max(0, sec - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'PLAYING' || timeLeft !== 0) return;
    setGameState('GAME_OVER');
    sound.victory();
    onGameComplete(score, score >= 80);
  }, [gameState, onGameComplete, score, timeLeft]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    const tick = window.setInterval(() => {
      setBalloons((prev) => {
        const moved = prev
          .map((b) => ({ ...b, y: b.y - b.speed }))
          .filter((b) => b.y > -12);
        if (moved.length < 7 && Math.random() < 0.45) {
          const c = TARGET_COLORS[Math.floor(Math.random() * TARGET_COLORS.length)];
          moved.push({
            id: nextId.current++,
            x: 10 + Math.random() * 80,
            y: 105,
            speed: 1.5 + Math.random() * 1.4,
            colorKey: c.key,
            hex: c.hex,
            label: c.label,
          });
        }
        return moved;
      });
    }, 60);
    return () => window.clearInterval(tick);
  }, [gameState]);

  const popBalloon = (b: Balloon) => {
    setBalloons((prev) => prev.filter((item) => item.id !== b.id));
    if (b.colorKey === target.key) {
      const nextScore = score + 15;
      setScore(nextScore);
      onScoreUpdate?.(nextScore);
      sound.pop();
      if (Math.random() < 0.35) {
        setTarget(TARGET_COLORS[Math.floor(Math.random() * TARGET_COLORS.length)]);
      }
    } else {
      setScore((s) => Math.max(0, s - 5));
      sound.error();
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">فقاعات الألوان</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            فجّر الفقاعات التي تطابق اللون المطلوب قبل أن تطير بعيداً، وتحدَّ سرعة الملاحظة مع والديك!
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col gap-4 relative overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1117] border border-white/10 rounded-lg px-4 py-2.5 text-sm tabular-nums">
        <div className="flex items-center gap-2">
          <span className="text-slate-300">المطلوب:</span>
          <span
            className="w-4 h-4 rounded-full inline-block border border-white/40"
            style={{ backgroundColor: target.hex }}
          />
          <strong className="text-white">{target.label}</strong>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
          <span className="text-slate-300 font-mono">{toArabicDigits(timeLeft)} ث</span>
        </div>
      </div>

      <div className="flex-1 min-h-[380px] rounded-xl bg-gradient-to-b from-[#0F2438] to-[#0B1117] border border-white/10 relative overflow-hidden select-none">
        {balloons.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => popBalloon(b)}
            aria-label={`فقاعة ${b.label}`}
            style={{
              left: `${b.x}%`,
              top: `${b.y}%`,
              backgroundColor: b.hex,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2 w-14 h-16 rounded-full border-2 border-white/45 shadow-lg flex items-center justify-center text-[11px] font-bold text-white hover:scale-110 transition-transform"
          >
            {b.label}
          </button>
        ))}
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">انتهى الوقت!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">نقاطك: {toArabicDigits(score)}</p>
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
