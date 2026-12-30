import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const W = 520;
const H = 300;
const WIN_GOALS = 5;

const roundedRectPath = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
};

export const AirHockeyAndPingPongGame: React.FC<GameComponentProps & { mode: 'air_hockey' | 'ping_pong' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const stateRef = useRef({
    puckX: W / 2,
    puckY: H / 2,
    vx: 4.5,
    vy: 2.8,
    playerY: H / 2,
    aiY: H / 2,
    s0: 0,
    s1: 0,
  });

  const startGame = useCallback(() => {
    stateRef.current = {
      puckX: W / 2,
      puckY: H / 2,
      vx: Math.random() > 0.5 ? 4.4 : -4.4,
      vy: (Math.random() - 0.5) * 4.5,
      playerY: H / 2,
      aiY: H / 2,
      s0: 0,
      s1: 0,
    };
    setScores([0, 0]);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    let raf = 0;

    const loop = () => {
      const st = stateRef.current;
      st.puckX += st.vx;
      st.puckY += st.vy;

      // Top & bottom wall bounce
      if (st.puckY < 10) { st.puckY = 10; st.vy = Math.abs(st.vy); sound.click(); }
      if (st.puckY > H - 10) { st.puckY = H - 10; st.vy = -Math.abs(st.vy); sound.click(); }

      // AI tracking
      const aiSpeed = mode === 'air_hockey' ? 3.2 : 3.6;
      if (st.aiY < st.puckY - 6) st.aiY = Math.min(H - 36, st.aiY + aiSpeed);
      else if (st.aiY > st.puckY + 6) st.aiY = Math.max(36, st.aiY - aiSpeed);

      // Left paddle (Player at x=28) & Right paddle (AI at x=W-28)
      const paddleHalf = 34;
      if (st.puckX <= 36 && st.puckX >= 18 && Math.abs(st.puckY - st.playerY) < paddleHalf + 8) {
        st.puckX = 37;
        st.vx = Math.abs(st.vx) * 1.04;
        st.vy += (st.puckY - st.playerY) * 0.1;
        sound.cardPlay();
      }
      if (st.puckX >= W - 36 && st.puckX <= W - 18 && Math.abs(st.puckY - st.aiY) < paddleHalf + 8) {
        st.puckX = W - 37;
        st.vx = -Math.abs(st.vx) * 1.04;
        st.vy += (st.puckY - st.aiY) * 0.1;
        sound.cardPlay();
      }

      // Clamp speed
      st.vx = Math.max(-9, Math.min(9, st.vx));
      st.vy = Math.max(-7, Math.min(7, st.vy));

      // Goal checks
      const inGoalWindow = mode === 'ping_pong' || (st.puckY > 85 && st.puckY < H - 85);
      if (st.puckX < 6) {
        if (inGoalWindow) {
          st.s1 += 1;
          setScores([st.s0, st.s1]);
          sound.error();
          st.puckX = W / 2;
          st.puckY = H / 2;
          st.vx = 4.2;
          st.vy = (Math.random() - 0.5) * 4;
        } else {
          st.puckX = 10;
          st.vx = Math.abs(st.vx);
        }
      } else if (st.puckX > W - 6) {
        if (inGoalWindow) {
          st.s0 += 1;
          setScores([st.s0, st.s1]);
          onScoreUpdate?.(st.s0 * 30);
          sound.coin();
          st.puckX = W / 2;
          st.puckY = H / 2;
          st.vx = -4.2;
          st.vy = (Math.random() - 0.5) * 4;
        } else {
          st.puckX = W - 10;
          st.vx = -Math.abs(st.vx);
        }
      }

      if (st.s0 >= WIN_GOALS || st.s1 >= WIN_GOALS) {
        const won = st.s0 >= WIN_GOALS;
        if (won) sound.victory();
        else sound.gameOver();
        setGameState('GAME_OVER');
        onGameComplete(st.s0 * 40 + (won ? 50 : 0), won);
        return;
      }

      // Draw a lit table while leaving the simulation above untouched.
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const tableGradient = ctx.createLinearGradient(0, 0, W, H);
          if (mode === 'air_hockey') {
            tableGradient.addColorStop(0, '#163b55');
            tableGradient.addColorStop(0.48, '#0c1a2b');
            tableGradient.addColorStop(1, '#071321');
          } else {
            tableGradient.addColorStop(0, '#17633f');
            tableGradient.addColorStop(0.48, '#0e4a2e');
            tableGradient.addColorStop(1, '#062b1d');
          }
          ctx.fillStyle = tableGradient;
          ctx.fillRect(0, 0, W, H);

          const tableGlow = ctx.createRadialGradient(W / 2, H / 2, 8, W / 2, H / 2, W * 0.62);
          tableGlow.addColorStop(0, mode === 'air_hockey' ? 'rgba(56,189,248,0.16)' : 'rgba(74,222,128,0.14)');
          tableGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = tableGlow;
          ctx.fillRect(0, 0, W, H);

          // Subtle markings make the playing surface read as a real table.
          ctx.strokeStyle = 'rgba(255,255,255,0.18)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, 46, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([6, 7]);
          ctx.beginPath();
          ctx.moveTo(W / 2, 0);
          ctx.lineTo(W / 2, H);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = mode === 'air_hockey' ? 'rgba(246,200,95,0.10)' : 'rgba(255,255,255,0.07)';
          ctx.fillRect(0, 0, 18, H);
          ctx.fillRect(W - 18, 0, 18, H);

          if (mode === 'air_hockey') {
            ctx.save();
            ctx.strokeStyle = '#F6C85F';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.shadowColor = 'rgba(246,200,95,0.48)';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(3, 85);
            ctx.lineTo(3, H - 85);
            ctx.moveTo(W - 3, 85);
            ctx.lineTo(W - 3, H - 85);
            ctx.stroke();
            ctx.restore();
          }

          const drawPaddle = (x: number, y: number, light: string, dark: string, glow: string) => {
            ctx.save();
            ctx.shadowColor = glow;
            ctx.shadowBlur = 16;
            const paddleGradient = ctx.createLinearGradient(x, 0, x + 12, 0);
            paddleGradient.addColorStop(0, dark);
            paddleGradient.addColorStop(0.45, light);
            paddleGradient.addColorStop(1, dark);
            ctx.fillStyle = paddleGradient;
            roundedRectPath(ctx, x, y - paddleHalf, 12, paddleHalf * 2, 6);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.strokeStyle = 'rgba(255,255,255,0.62)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
          };

          drawPaddle(20, st.playerY, '#FFF0B0', '#B77A18', 'rgba(246,200,95,0.58)');
          drawPaddle(W - 32, st.aiY, '#FECACA', '#9F1239', 'rgba(244,63,94,0.52)');

          const radius = mode === 'air_hockey' ? 10 : 7;
          ctx.save();
          ctx.shadowColor = mode === 'air_hockey' ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.48)';
          ctx.shadowBlur = 18;
          const puckGradient = ctx.createRadialGradient(
            st.puckX - radius * 0.35,
            st.puckY - radius * 0.4,
            1,
            st.puckX,
            st.puckY,
            radius,
          );
          puckGradient.addColorStop(0, '#FFFFFF');
          puckGradient.addColorStop(0.55, mode === 'air_hockey' ? '#E0F2FE' : '#F0FDF4');
          puckGradient.addColorStop(1, mode === 'air_hockey' ? '#7DD3FC' : '#86EFAC');
          ctx.fillStyle = puckGradient;
          ctx.beginPath();
          ctx.arc(st.puckX, st.puckY, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,255,0.78)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [gameState, mode, onGameComplete, onScoreUpdate]);

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = ((e.clientY - rect.top) * H) / rect.height;
    stateRef.current.playerY = Math.max(36, Math.min(H - 36, y));
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'air_hockey' ? 'هوكي هوائي' : 'تنس الطاولة'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            حرّك مضربك الذهبي بالفأرة أو اللمس لصد القرص وتسجيل ٥ أهداف قبل المنافس!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ المباراة
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[480px] flex flex-col justify-between gap-4 relative">
      <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">أنت: {toArabicDigits(scores[0])}</span>
        <span className="text-slate-400 text-xs">أول من يصل إلى ٥</span>
        <span className="text-rose-400 font-bold">المنافس: {toArabicDigits(scores[1])}</span>
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        dir="ltr"
        onPointerMove={onMove}
        onPointerDown={onMove}
        className="w-full max-w-[600px] mx-auto rounded-xl border-2 border-[#D99B26]/50 touch-none cursor-ns-resize"
      />

      <p className="text-center text-xs text-slate-400">حرّك للأعلى والأسفل على اللوحة للتحكم بالمضرب الذهبي</p>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {scores[0] >= WIN_GOALS ? 'فوز مستحق!' : 'فاز المنافس'}
            </h3>
            <p className="text-sm text-slate-300 tabular-nums">
              {toArabicDigits(scores[0])} — {toArabicDigits(scores[1])}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              مباراة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
