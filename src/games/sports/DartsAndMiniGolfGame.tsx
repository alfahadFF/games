import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

export const DartsAndMiniGolfGame: React.FC<GameComponentProps & { mode: 'darts' | 'minigolf' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Darts state
  const [dartsLeft, setDartsLeft] = useState(9);
  const [dartScore, setDartScore] = useState(0);
  const [lastHit, setLastHit] = useState<{ x: number; y: number; pts: number }[]>([]);

  // Mini Golf state
  const [hole, setHole] = useState(1);
  const [strokes, setStrokes] = useState(0);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const golfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const golfBallRef = useRef({ x: 60, y: 120, vx: 0, vy: 0 });
  const holePos = hole === 1 ? { x: 400, y: 120 } : hole === 2 ? { x: 410, y: 65 } : { x: 415, y: 185 };

  const startGame = useCallback(() => {
    setDartsLeft(9);
    setDartScore(0);
    setLastHit([]);
    setHole(1);
    setStrokes(0);
    const initB = { x: 60, y: 120, vx: 0, vy: 0 };
    golfBallRef.current = initB;
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const throwDart = (e: React.MouseEvent<SVGSVGElement>) => {
    if (dartsLeft <= 0 || gameState !== 'PLAYING') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) * 260) / rect.width;
    const y = ((e.clientY - rect.top) * 260) / rect.height;
    // Slight realistic hand tremor
    const tx = x + (Math.random() - 0.5) * 12;
    const ty = y + (Math.random() - 0.5) * 12;
    const dist = Math.hypot(tx - 130, ty - 130);
    const pts = dist < 14 ? 50 : dist < 38 ? 30 : dist < 72 ? 20 : dist < 105 ? 10 : 0;

    if (pts > 0) sound.coin();
    else sound.error();

    const ns = dartScore + pts;
    setDartScore(ns);
    onScoreUpdate?.(ns);
    setLastHit((prev) => [...prev, { x: tx, y: ty, pts }]);
    const rem = dartsLeft - 1;
    setDartsLeft(rem);
    if (rem === 0) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(ns, ns >= 180);
    }
  };

  useEffect(() => {
    if (mode !== 'minigolf' || gameState !== 'PLAYING') return;
    let raf = 0;
    const W = 480;
    const H = 240;

    const loop = () => {
      const b = golfBallRef.current;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.975;
      b.vy *= 0.975;
      if (Math.hypot(b.vx, b.vy) < 0.08) {
        b.vx = 0;
        b.vy = 0;
      }

      if (b.x < 16) { b.x = 16; b.vx = Math.abs(b.vx) * 0.85; }
      if (b.x > W - 16) { b.x = W - 16; b.vx = -Math.abs(b.vx) * 0.85; }
      if (b.y < 16) { b.y = 16; b.vy = Math.abs(b.vy) * 0.85; }
      if (b.y > H - 16) { b.y = H - 16; b.vy = -Math.abs(b.vy) * 0.85; }

      // Obstacle barrier in center
      if (hole >= 2 && b.x > 225 && b.x < 245 && b.y > 70 && b.y < 175) {
        b.vx = -b.vx;
        b.x += b.vx * 2;
        sound.click();
      }

      // Hole check
      if (Math.hypot(b.x - holePos.x, b.y - holePos.y) < 15) {
        sound.coin();
        if (hole >= 3) {
          sound.victory();
          setGameState('GAME_OVER');
          onGameComplete(Math.max(80, 240 - strokes * 15), true);
          return;
        } else {
          const nextH = hole + 1;
          setHole(nextH);
          const resetB = { x: 60, y: 120, vx: 0, vy: 0 };
          golfBallRef.current = resetB;
        }
      }

      const canvas = golfCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0F5132';
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = '#D99B26';
          ctx.lineWidth = 6;
          ctx.strokeRect(4, 4, W - 8, H - 8);

          if (hole >= 2) {
            ctx.fillStyle = '#78350F';
            ctx.fillRect(225, 70, 20, 105);
          }

          ctx.fillStyle = '#090D12';
          ctx.beginPath();
          ctx.arc(holePos.x, holePos.y, 13, 0, Math.PI * 2);
          ctx.fill();

          if (dragRef.current.active) {
            ctx.strokeStyle = '#E9AE3B';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(b.x, b.y);
            ctx.lineTo(b.x + (b.x - dragRef.current.x), b.y + (b.y - dragRef.current.y));
            ctx.stroke();
            ctx.setLineDash([]);
          }

          ctx.fillStyle = '#FAF8F3';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [gameState, hole, holePos.x, holePos.y, mode, onGameComplete, strokes]);

  const getGolfPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = golfCanvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 480) / r.width, y: ((e.clientY - r.top) * 240) / r.height };
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'darts' ? 'رمي السهام' : 'ميني غولف'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'darts'
              ? 'صوّب سهامك التسعة نحو مركز اللوحة الذهبي (٥٠ نقطة) وحقق أعلى مجموع!'
              : 'اسحب الكرة البيضاء للخلف ثم أطلقها لتدخل الحفرة عبر ٣ ملاعب متدرجة الصعوبة.'}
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-4 relative">
      {mode === 'darts' ? (
        <>
          <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
            <span>الأسهم المتبقية: {toArabicDigits(dartsLeft)}</span>
            <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(dartScore)}</span>
          </div>
          <div className="max-w-[280px] w-full mx-auto">
            <svg viewBox="0 0 260 260" onClick={throwDart} className="w-full cursor-crosshair">
              <circle cx="130" cy="130" r="115" fill="#111827" stroke="#D99B26" strokeWidth="4" />
              <circle cx="130" cy="130" r="105" fill="#1E293B" />
              <circle cx="130" cy="130" r="72" fill="#0F5132" />
              <circle cx="130" cy="130" r="38" fill="#E9AE3B" />
              <circle cx="130" cy="130" r="14" fill="#DC2626" />
              {lastHit.map((h, i) => (
                <circle key={i} cx={h.x} cy={h.y} r="4.5" fill="#38BDF8" stroke="#fff" strokeWidth="1.5" />
              ))}
            </svg>
          </div>
          <p className="text-center text-xs text-slate-400">اضغط على اللوحة لرمي السهم</p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
            <span>الحفرة {toArabicDigits(hole)} / ٣</span>
            <span className="text-[#E9AE3B] font-bold">الضربات: {toArabicDigits(strokes)}</span>
          </div>
          <canvas
            ref={golfCanvasRef}
            width={480}
            height={240}
            dir="ltr"
            onPointerDown={(e) => {
              if (Math.hypot(golfBallRef.current.vx, golfBallRef.current.vy) > 0.1) return;
              const p = getGolfPt(e);
              dragRef.current = { active: true, x: p.x, y: p.y };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return;
              const p = getGolfPt(e);
              dragRef.current.x = p.x;
              dragRef.current.y = p.y;
            }}
            onPointerUp={() => {
              if (!dragRef.current.active) return;
              const b = golfBallRef.current;
              const dx = b.x - dragRef.current.x;
              const dy = b.y - dragRef.current.y;
              dragRef.current.active = false;
              const mag = Math.hypot(dx, dy);
              if (mag < 5) return;
              const pwr = Math.min(11, mag * 0.12);
              b.vx = (dx / mag) * pwr;
              b.vy = (dy / mag) * pwr;
              setStrokes((s) => s + 1);
              sound.cardPlay();
            }}
            className="w-full max-w-[540px] mx-auto rounded-xl border border-white/15 touch-none cursor-crosshair"
          />
          <p className="text-center text-xs text-slate-400">اسحب من الكرة وأفلت للتسديد نحو الحفرة</p>
        </>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنت التصويب!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">
              {mode === 'darts'
                ? `المجموع: ${toArabicDigits(dartScore)} نقطة`
                : `أنهيت الحفر بـ ${toArabicDigits(strokes)} ضربة`}
            </p>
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
