import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const STAR_POINTS = [
  { n: 1, x: 160, y: 25 },
  { n: 2, x: 192, y: 92 },
  { n: 3, x: 268, y: 100 },
  { n: 4, x: 212, y: 148 },
  { n: 5, x: 230, y: 215 },
  { n: 6, x: 160, y: 178 },
  { n: 7, x: 90, y: 215 },
  { n: 8, x: 108, y: 148 },
  { n: 9, x: 52, y: 100 },
  { n: 10, x: 128, y: 92 },
];

export const ConnectDotsAndCompleteDrawGame: React.FC<GameComponentProps & { mode: 'dots' | 'complete_drawing' }> = ({
  mode,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [nextNum, setNextNum] = useState(1);
  const [connected, setConnected] = useState<number[]>([]);

  // Drawing canvas for complete_drawing
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [strokes, setStrokes] = useState(0);

  const startGame = useCallback(() => {
    setNextNum(1);
    setConnected([]);
    setStrokes(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  useEffect(() => {
    if (mode !== 'complete_drawing' || gameState !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Draw left half template of a butterfly/heart + symmetry guide
    ctx.strokeStyle = 'rgba(217,155,38,0.45)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 16);
    ctx.lineTo(canvas.width / 2, canvas.height - 16);
    ctx.stroke();
    ctx.setLineDash([]);

    // Left completed half
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 65);
    ctx.bezierCurveTo(95, 25, 45, 95, 95, 130);
    ctx.bezierCurveTo(60, 165, 105, 210, canvas.width / 2, 185);
    ctx.stroke();

    // Faint dotted right-half guide
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 65);
    ctx.bezierCurveTo(canvas.width - 95, 25, canvas.width - 45, 95, canvas.width - 95, 130);
    ctx.bezierCurveTo(canvas.width - 60, 165, canvas.width - 105, 210, canvas.width / 2, 185);
    ctx.stroke();
    ctx.setLineDash([]);
  }, [gameState, mode]);

  const hitDot = (n: number) => {
    if (n !== nextNum) {
      sound.error();
      return;
    }
    sound.pop();
    const nextConn = [...connected, n];
    setConnected(nextConn);
    if (n === STAR_POINTS.length) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(150, true);
    } else {
      setNextNum(n + 1);
    }
  };

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const onPtrDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    drawingRef.current = true;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getPos(e);
    ctx.strokeStyle = '#E9AE3B';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const onPtrMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const p = getPos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setStrokes((s) => s + 1);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'dots' ? 'توصيل النقاط' : 'إكمال الرسومات'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'dots'
              ? 'اضغط على الأرقام بالترتيب من ١ إلى ١٠ لتوصيل النقاط وكشف الشكل الكامل!'
              : 'أكمل النصف الثاني من الرسمة المتناظرة بتتبع الخط المنقّط بيدك.'}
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[460px] flex flex-col justify-between gap-4 relative">
      <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3">
        <span className="font-bold text-[#E9AE3B]">
          {mode === 'dots'
            ? `اضغط الرقم التالي: ${toArabicDigits(nextNum)}`
            : 'ارسم النصف الأيمن على الخط المنقط'}
        </span>
        {mode === 'complete_drawing' && (
          <button
            type="button"
            disabled={strokes < 5}
            onClick={() => {
              sound.victory();
              setGameState('GAME_OVER');
              onGameComplete(140, true);
            }}
            className="px-4 py-1.5 bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-45 text-[#0B1117] font-bold rounded-lg text-xs"
          >
            إنهاء الرسمة
          </button>
        )}
      </div>

      {mode === 'dots' ? (
        <div className="max-w-md w-full mx-auto">
          <svg viewBox="0 0 320 240" className="w-full rounded-xl bg-[#0B1117] border border-white/12">
            {connected.length > 1 && (
              <polyline
                fill={connected.length === STAR_POINTS.length ? 'rgba(233,174,59,0.2)' : 'none'}
                stroke="#E9AE3B"
                strokeWidth="3.5"
                points={connected
                  .map((n) => {
                    const pt = STAR_POINTS[n - 1];
                    return `${pt.x},${pt.y}`;
                  })
                  .join(' ') + (connected.length === STAR_POINTS.length ? ` ${STAR_POINTS[0].x},${STAR_POINTS[0].y}` : '')}
              />
            )}
            {STAR_POINTS.map((pt) => {
              const done = connected.includes(pt.n);
              const isNext = pt.n === nextNum;
              return (
                <g key={pt.n} onClick={() => hitDot(pt.n)} className="cursor-pointer">
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isNext ? 14 : 11}
                    fill={done ? '#10B981' : isNext ? '#E9AE3B' : '#1E293B'}
                    stroke="#fff"
                    strokeWidth="2"
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 4}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    fill={done || isNext ? '#0B1117' : '#fff'}
                  >
                    {toArabicDigits(pt.n)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div className="max-w-md w-full mx-auto">
          <canvas
            ref={canvasRef}
            width={360}
            height={240}
            onPointerDown={onPtrDown}
            onPointerMove={onPtrMove}
            onPointerUp={() => { drawingRef.current = false; }}
            onPointerLeave={() => { drawingRef.current = false; }}
            className="w-full rounded-xl bg-[#0B1117] border border-white/12 touch-none cursor-crosshair"
          />
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">عمل فني رائع!</h3>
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
