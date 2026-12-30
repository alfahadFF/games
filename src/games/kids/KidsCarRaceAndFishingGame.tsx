import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface Entity {
  id: number;
  lane: number; // 0..2 for cars, x% for fish
  y: number;
  kind: 'star' | 'cone' | 'goldfish' | 'bluefish' | 'boot';
  dir?: 1 | -1;
}

export const KidsCarRaceAndFishingGame: React.FC<GameComponentProps & { mode: 'cars' | 'fishing' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [carLane, setCarLane] = useState(1);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [entities, setEntities] = useState<Entity[]>([]);
  const nextId = useRef(1);
  const carLaneRef = useRef(1);
  const scoreRef = useRef(0);
  const entitiesRef = useRef<Entity[]>([]);
  carLaneRef.current = carLane;

  const updateScore = useCallback((nextScore: number) => {
    scoreRef.current = nextScore;
    setScore(nextScore);
    onScoreUpdate?.(nextScore);
  }, [onScoreUpdate]);

  const commitEntities = useCallback((next: Entity[]) => {
    entitiesRef.current = next;
    setEntities(next);
  }, []);

  const startGame = useCallback(() => {
    setCarLane(1);
    carLaneRef.current = 1;
    scoreRef.current = 0;
    entitiesRef.current = [];
    setScore(0);
    setTimeLeft(30);
    setEntities([]);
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
    const loop = window.setInterval(() => {
      const prev = entitiesRef.current;
      if (mode === 'cars') {
        const moved: Entity[] = [];
        for (const e of prev) {
          const ny = e.y + 4.5;
          if (ny >= 74 && ny <= 90 && e.lane === carLaneRef.current) {
            if (e.kind === 'star') {
              sound.coin();
              updateScore(scoreRef.current + 20);
            } else {
              sound.error();
              updateScore(Math.max(0, scoreRef.current - 10));
            }
            continue;
          }
          if (ny < 105) moved.push({ ...e, y: ny });
        }
        if (moved.length < 5 && Math.random() < 0.25) {
          moved.push({
            id: nextId.current++,
            lane: Math.floor(Math.random() * 3),
            y: -8,
            kind: Math.random() > 0.4 ? 'star' : 'cone',
          });
        }
        commitEntities(moved);
      } else {
        const moved = prev
          .map((e) => {
            let nx = e.lane + (e.dir ?? 1) * 1.8;
            let nd = e.dir ?? 1;
            if (nx > 90) { nx = 90; nd = -1; }
            if (nx < 10) { nx = 10; nd = 1; }
            return { ...e, lane: nx, dir: nd };
          });
        if (moved.length < 6 && Math.random() < 0.35) {
          const r = Math.random();
          moved.push({
            id: nextId.current++,
            lane: 15 + Math.random() * 70,
            y: 20 + Math.random() * 68,
            kind: r < 0.3 ? 'goldfish' : r < 0.8 ? 'bluefish' : 'boot',
            dir: Math.random() > 0.5 ? 1 : -1,
          });
        }
        commitEntities(moved);
      }
    }, 65);
    return () => window.clearInterval(loop);
  }, [gameState, mode, updateScore, commitEntities]);

  useEffect(() => {
    if (gameState !== 'PLAYING' || mode !== 'cars') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setCarLane((l) => Math.max(0, l - 1));
      else if (e.key === 'ArrowRight') setCarLane((l) => Math.min(2, l + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [gameState, mode]);

  const catchFish = (e: Entity) => {
    commitEntities(entitiesRef.current.filter((item) => item.id !== e.id));
    if (e.kind === 'boot') {
      sound.error();
      updateScore(Math.max(0, scoreRef.current - 10));
    } else {
      sound.pop();
      const delta = e.kind === 'goldfish' ? 30 : 15;
      updateScore(scoreRef.current + delta);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'cars' ? 'سباق السيارات' : 'صيد الأسماك'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'cars'
              ? 'وجّه سيارة السباق بين المسارات الثلاثة لجمع النجوم الذهبية وتجنب الحواجز!'
              : 'اصطد الأسماك الملونة بسرعة بالتعاون مع والديك وتجنب الأحذية القديمة في البحيرة.'}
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col gap-4 relative">
      <div className="flex items-center justify-between bg-[#0B1117] border border-white/10 rounded-lg px-4 py-2.5 text-sm tabular-nums">
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
        <span className="font-mono text-slate-300">{toArabicDigits(timeLeft)} ث</span>
      </div>

      {mode === 'cars' ? (
        <div className="flex-1 flex flex-col items-center gap-3">
          <div
            dir="ltr"
            className="w-full max-w-sm h-[340px] bg-[#1E293B] border-x-4 border-[#D99B26]/60 rounded-xl relative overflow-hidden grid grid-cols-3"
          >
            {[0, 1, 2].map((lane) => (
              <button
                key={lane}
                type="button"
                onClick={() => setCarLane(lane)}
                aria-label={`مسار ${lane + 1}`}
                className="border-x border-dashed border-white/15 h-full relative"
              />
            ))}
            {entities.map((e) => (
              <div
                key={e.id}
                style={{ left: `${(e.lane + 0.5) * 33.33}%`, top: `${e.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center font-bold pointer-events-none ${
                  e.kind === 'star' ? 'bg-[#E9AE3B] text-[#0B1117]' : 'bg-rose-600 text-white'
                }`}
              >
                {e.kind === 'star' ? '★' : '▲'}
              </div>
            ))}
            {/* Player Car */}
            <div
              style={{ left: `${(carLane + 0.5) * 33.33}%`, top: '82%' }}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-16 rounded-xl bg-sky-500 border-2 border-white shadow-xl flex flex-col items-center justify-center pointer-events-none transition-all duration-150"
            >
              <div className="w-8 h-4 bg-sky-200 rounded-sm mb-1" />
              <div className="w-8 h-1.5 bg-white/80 rounded" />
            </div>
          </div>
          <div dir="ltr" className="flex gap-3">
            <button type="button" onClick={() => setCarLane((l) => Math.max(0, l - 1))} className="px-6 py-2 bg-[#1A2430] border border-white/15 rounded-lg text-white font-bold">يسار ←</button>
            <button type="button" onClick={() => setCarLane((l) => Math.min(2, l + 1))} className="px-6 py-2 bg-[#1A2430] border border-white/15 rounded-lg text-white font-bold">→ يمين</button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-[360px] rounded-xl bg-gradient-to-b from-[#0C4A6E] to-[#082F49] border border-white/12 relative overflow-hidden">
          {entities.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => catchFish(e)}
              style={{ left: `${e.lane}%`, top: `${e.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-full border-2 shadow-md font-bold text-xs transition-transform hover:scale-110 ${
                e.kind === 'goldfish'
                  ? 'bg-amber-400 border-amber-100 text-[#0B1117]'
                  : e.kind === 'bluefish'
                    ? 'bg-cyan-400 border-white text-[#0B1117]'
                    : 'bg-stone-700 border-stone-400 text-stone-200'
              }`}
            >
              {e.kind === 'goldfish' ? 'سمكة ذهبية +٣٠' : e.kind === 'bluefish' ? 'سمكة +١٥' : 'حذاء قديم'}
            </button>
          ))}
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">انتهت الجولة!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">رصيدكم: {toArabicDigits(score)} نقطة</p>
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
