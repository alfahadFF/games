import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  potted: boolean;
  isCue?: boolean;
  isBlack?: boolean;
  isNine?: boolean;
}

const W = 560;
const H = 300;
const R = 10;
const POCKETS = [
  { x: 16, y: 16 },
  { x: W / 2, y: 12 },
  { x: W - 16, y: 16 },
  { x: 16, y: H - 16 },
  { x: W / 2, y: H - 12 },
  { x: W - 16, y: H - 16 },
];

function createBalls(variant: '8ball' | '9ball'): Ball[] {
  const balls: Ball[] = [
    { id: 0, x: 145, y: H / 2, vx: 0, vy: 0, color: '#FAF8F3', potted: false, isCue: true },
  ];
  const palette = ['#FACC15', '#2563EB', '#DC2626', '#7C3AED', '#F97316', '#16A34A', '#991B1B', '#111827', '#EAB308'];
  if (variant === '8ball') {
    const startX = 390;
    let id = 1;
    for (let col = 0; col < 4; col++) {
      for (let row = 0; row <= col; row++) {
        if (id > 9) break;
        const x = startX + col * (R * 1.9);
        const y = H / 2 + (row - col / 2) * (R * 2.15);
        const isBlack = id === 8;
        balls.push({
          id,
          x,
          y,
          vx: 0,
          vy: 0,
          color: palette[(id - 1) % palette.length],
          potted: false,
          isBlack,
        });
        id++;
      }
    }
  } else {
    // 9-ball diamond rack
    const spots = [
      [380, 0],
      [399, -11], [399, 11],
      [418, -22], [418, 0], [418, 22],
      [437, -11], [437, 11],
      [456, 0],
    ];
    spots.forEach(([x, dy], idx) => {
      const id = idx === 4 ? 9 : idx >= 4 ? idx : idx + 1;
      balls.push({
        id,
        x,
        y: H / 2 + dy,
        vx: 0,
        vy: 0,
        color: palette[(id - 1) % palette.length],
        potted: false,
        isNine: id === 9,
      });
    });
  }
  return balls;
}

export const BilliardsGame: React.FC<GameComponentProps & { variant: '8ball' | '9ball' }> = ({
  variant,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [shots, setShots] = useState(0);
  const [pottedCount, setPottedCount] = useState(0);
  const [status, setStatus] = useState('اسحب للخلف من الكرة البيضاء للتصويب والإطلاق');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ballsRef = useRef<Ball[]>(createBalls(variant));
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const movingRef = useRef(false);
  const scoreRef = useRef(0);

  const startGame = useCallback(() => {
    ballsRef.current = createBalls(variant);
    dragRef.current = { active: false, x: 0, y: 0 };
    movingRef.current = false;
    scoreRef.current = 0;
    setScore(0);
    setShots(0);
    setPottedCount(0);
    setStatus(variant === '8ball' ? 'اسحب الكرة البيضاء لتسديد الكرات ثم الكرة السوداء ٨' : 'أدخل الكرات حتى الكرة الذهبية ٩');
    setGameState('PLAYING');
    sound.click();
  }, [variant]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    let raf = 0;
    const step = () => {
      const balls = ballsRef.current;
      let anyMoving = false;

      // Move & wall bounce
      for (const b of balls) {
        if (b.potted) continue;
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.985;
        b.vy *= 0.985;
        if (Math.hypot(b.vx, b.vy) < 0.08) {
          b.vx = 0;
          b.vy = 0;
        } else {
          anyMoving = true;
        }
        if (b.x < 16 + R) { b.x = 16 + R; b.vx = Math.abs(b.vx) * 0.9; }
        if (b.x > W - 16 - R) { b.x = W - 16 - R; b.vx = -Math.abs(b.vx) * 0.9; }
        if (b.y < 16 + R) { b.y = 16 + R; b.vy = Math.abs(b.vy) * 0.9; }
        if (b.y > H - 16 - R) { b.y = H - 16 - R; b.vy = -Math.abs(b.vy) * 0.9; }
      }

      // Elastic collisions
      for (let i = 0; i < balls.length; i++) {
        for (let j = i + 1; j < balls.length; j++) {
          const a = balls[i];
          const b = balls[j];
          if (a.potted || b.potted) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0 && dist < R * 2) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = R * 2 - dist;
            a.x -= (nx * overlap) / 2;
            a.y -= (ny * overlap) / 2;
            b.x += (nx * overlap) / 2;
            b.y += (ny * overlap) / 2;
            const dvx = a.vx - b.vx;
            const dvy = a.vy - b.vy;
            const dot = dvx * nx + dvy * ny;
            if (dot > 0) {
              a.vx -= dot * nx;
              a.vy -= dot * ny;
              b.vx += dot * nx;
              b.vy += dot * ny;
              sound.cardPlay();
            }
          }
        }
      }

      // Pocket checks
      for (const b of balls) {
        if (b.potted) continue;
        for (const p of POCKETS) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < 16) {
            if (b.isCue) {
              b.x = 145;
              b.y = H / 2;
              b.vx = 0;
              b.vy = 0;
              sound.error();
              setStatus('سقطت الكرة البيضاء — أُعيدت لموضعها');
            } else {
              b.potted = true;
              b.vx = 0;
              b.vy = 0;
              sound.coin();
              scoreRef.current += 25;
              setScore(scoreRef.current);
              onScoreUpdate?.(scoreRef.current);
              setPottedCount(balls.filter((x) => !x.isCue && x.potted).length);
              const targetDone =
                variant === '9ball'
                  ? b.isNine
                  : balls.filter((x) => !x.isCue && !x.potted).length === 0;
              if (targetDone) {
                sound.victory();
                setGameState('GAME_OVER');
                onGameComplete(scoreRef.current + 60, true);
              }
            }
            break;
          }
        }
      }

      movingRef.current = anyMoving;

      // Render canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#5C3A21';
          ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#0F5132';
          ctx.fillRect(14, 14, W - 28, H - 28);

          // Pockets
          ctx.fillStyle = '#090D12';
          for (const p of POCKETS) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
            ctx.fill();
          }

          // Aim guide
          const cue = balls[0];
          if (!anyMoving && dragRef.current.active) {
            const dx = cue.x - dragRef.current.x;
            const dy = cue.y - dragRef.current.y;
            ctx.strokeStyle = 'rgba(233,174,59,0.85)';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(cue.x, cue.y);
            ctx.lineTo(cue.x + dx * 1.8, cue.y + dy * 1.8);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Balls
          for (const b of balls) {
            if (b.potted) continue;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(b.x, b.y, R, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 1;
            ctx.stroke();
            if (!b.isCue) {
              ctx.fillStyle = '#FFFFFF';
              ctx.font = 'bold 9px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(String(b.id), b.x, b.y);
            }
          }
        }
      }

      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [gameState, onGameComplete, onScoreUpdate, variant]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * W) / rect.width,
      y: ((e.clientY - rect.top) * H) / rect.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (movingRef.current || gameState !== 'PLAYING') return;
    const pt = getCanvasPoint(e);
    dragRef.current = { active: true, x: pt.x, y: pt.y };
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const pt = getCanvasPoint(e);
    dragRef.current.x = pt.x;
    dragRef.current.y = pt.y;
  };

  const onUp = () => {
    if (!dragRef.current.active) return;
    const cue = ballsRef.current[0];
    const dx = cue.x - dragRef.current.x;
    const dy = cue.y - dragRef.current.y;
    dragRef.current.active = false;
    const mag = Math.hypot(dx, dy);
    if (mag < 6) return;
    const power = Math.min(14, mag * 0.14);
    cue.vx = (dx / mag) * power;
    cue.vy = (dy / mag) * power;
    setShots((s) => s + 1);
    sound.cardPlay();
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="felt-surface wood-rim rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {variant === '8ball' ? 'بلياردو 8 Ball' : 'بلياردو 9 Ball'}
          </h2>
          <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed">
            {variant === '8ball'
              ? 'اسحب للخلف للتصويب وإطلاق الكرة البيضاء لإدخال الكرات في الحفر الست!'
              : 'أصب الكرات المتتالية وصولاً إلى الكرة رقم ٩ الذهبية للفوز بالطاولة.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ اللعب
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-emerald-200/75 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[480px] flex flex-col justify-between gap-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
        <span className="text-slate-300">الكرات المسجلة: {toArabicDigits(pottedCount)} / ٩ · الضربات: {toArabicDigits(shots)}</span>
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        dir="ltr"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
        className="w-full max-w-[640px] mx-auto rounded-xl border-2 border-[#D99B26]/50 shadow-2xl touch-none cursor-crosshair"
      />

      <p className="text-center text-xs text-slate-400">{status}</p>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أنهيت الطاولة بنجاح!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score + 60)} نقطة</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              طاولة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
