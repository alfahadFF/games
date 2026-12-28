import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const W = 520;
const H = 300;
const WIN_GOALS = 5;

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

      // Draw
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = mode === 'air_hockey' ? '#0C1A2B' : '#0E4A2E';
          ctx.fillRect(0, 0, W, H);

          // Center line
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(W / 2, 0);
          ctx.lineTo(W / 2, H);
          ctx.stroke();
          ctx.setLineDash([]);

          if (mode === 'air_hockey') {
            ctx.strokeStyle = '#E9AE3B';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(2, 85); ctx.lineTo(2, H - 85);
            ctx.moveTo(W - 2, 85); ctx.lineTo(W - 2, H - 85);
            ctx.stroke();
          }

          // Paddles
          ctx.fillStyle = '#E9AE3B';
          ctx.fillRect(20, st.playerY - paddleHalf, 12, paddleHalf * 2);
          ctx.fillStyle = '#F43F5E';
          ctx.fillRect(W - 32, st.aiY - paddleHalf, 12, paddleHalf * 2);

          // Puck / Ball
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(st.puckX, st.puckY, mode === 'air_hockey' ? 10 : 7, 0, Math.PI * 2);
          ctx.fill();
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
