import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

// Points 0..23: White (player) moves 0 -> 23 -> Bear off (24); Black (bot) moves 23 -> 0 -> Bear off (-1)
// Positive count = White checkers, Negative count = Black checkers
function initBackgammon(): number[] {
  const pts = Array(24).fill(0);
  pts[0] = 2;
  pts[11] = 5;
  pts[16] = 3;
  pts[18] = 5;
  pts[23] = -2;
  pts[12] = -5;
  pts[7] = -3;
  pts[5] = -5;
  return pts;
}

function canWhiteBearOff(pts: number[], barW: number): boolean {
  if (barW > 0) return false;
  for (let i = 0; i < 18; i++) if (pts[i] > 0) return false;
  return true;
}

function canBlackBearOff(pts: number[], barB: number): boolean {
  if (barB > 0) return false;
  for (let i = 6; i < 24; i++) if (pts[i] < 0) return false;
  return true;
}

export const BackgammonGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [points, setPoints] = useState<number[]>(initBackgammon);
  const [bar, setBar] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const [off, setOff] = useState<{ w: number; b: number }>({ w: 0, b: 0 });
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [diceMoves, setDiceMoves] = useState<number[]>([]);
  const [selectedPt, setSelectedPt] = useState<number | 'bar' | null>(null);
  const [status, setStatus] = useState('ارمِ النرد لبدء طاولة الزهر');
  const [winner, setWinner] = useState<'w' | 'b' | null>(null);

  const timerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
  }, []);

  const startGame = useCallback(() => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setPoints(initBackgammon());
    setBar({ w: 0, b: 0 });
    setOff({ w: 0, b: 0 });
    setTurn('w');
    setDiceMoves([]);
    setSelectedPt(null);
    setWinner(null);
    setStatus('دورك (الأبيض) — ارمِ النرد');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartKey]);

  const legalWhiteTargets = useCallback(
    (from: number | 'bar', pts: number[], barW: number, moves: number[]): { to: number | 'off'; die: number }[] => {
      if (barW > 0 && from !== 'bar') return [];
      const out: { to: number | 'off'; die: number }[] = [];
      const uniq = Array.from(new Set(moves));
      for (const d of uniq) {
        const target = from === 'bar' ? d - 1 : from + d;
        if (target < 24) {
          if (pts[target] >= -1) out.push({ to: target, die: d });
        } else if (canWhiteBearOff(pts, barW)) {
          out.push({ to: 'off', die: d });
        }
      }
      return out;
    },
    []
  );

  const hasAnyWhiteMove = useCallback(
    (pts: number[], barW: number, moves: number[]) => {
      if (barW > 0) return legalWhiteTargets('bar', pts, barW, moves).length > 0;
      for (let i = 0; i < 24; i++) {
        if (pts[i] > 0 && legalWhiteTargets(i, pts, barW, moves).length > 0) return true;
      }
      return false;
    },
    [legalWhiteTargets]
  );

  const rollFor = useCallback(
    (who: 'w' | 'b', pts = points, curBar = bar) => {
      sound.dice();
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const moves = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
      setDiceMoves(moves);

      if (who === 'w') {
        if (!hasAnyWhiteMove(pts, curBar.w, moves)) {
          setStatus(`رميت ${toArabicDigits(d1)} و ${toArabicDigits(d2)} — لا توجد حركة متاحة`);
          timerRef.current = window.setTimeout(() => {
            setDiceMoves([]);
            setTurn('b');
          }, 700);
        } else {
          setStatus(`رميت ${toArabicDigits(d1)} و ${toArabicDigits(d2)} — اختر قطعة لتحريكها`);
          if (curBar.w > 0) setSelectedPt('bar');
        }
      }
    },
    [bar, hasAnyWhiteMove, points]
  );

  const executeWhiteMove = (from: number | 'bar', to: number | 'off', die: number) => {
    const nextPts = [...points];
    const nextBar = { ...bar };
    const nextOff = { ...off };

    if (from === 'bar') nextBar.w -= 1;
    else nextPts[from] -= 1;

    if (to === 'off') {
      nextOff.w += 1;
      sound.trickWin();
    } else {
      if (nextPts[to] === -1) {
        nextPts[to] = 1;
        nextBar.b += 1;
        sound.pop();
      } else {
        nextPts[to] += 1;
        sound.cardPlay();
      }
    }

    const idx = diceMoves.indexOf(die);
    const remMoves = diceMoves.filter((_, i) => i !== idx);
    setPoints(nextPts);
    setBar(nextBar);
    setOff(nextOff);
    setSelectedPt(nextBar.w > 0 ? 'bar' : null);
    setDiceMoves(remMoves);

    if (nextOff.w >= 15) {
      setWinner('w');
      setGameState('GAME_OVER');
      sound.victory();
      onGameComplete(350);
      return;
    }

    if (remMoves.length === 0 || !hasAnyWhiteMove(nextPts, nextBar.w, remMoves)) {
      setDiceMoves([]);
      setSelectedPt(null);
      setTurn('b');
      setStatus('دور الخصم...');
    }
  };

  // Bot turn
  useEffect(() => {
    if (gameState !== 'PLAYING' || turn !== 'b') return;
    timerRef.current = window.setTimeout(() => {
      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const moves = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
      const nextPts = [...points];
      const nextBar = { ...bar };
      const nextOff = { ...off };

      for (const d of moves) {
        if (nextBar.b > 0) {
          const target = 24 - d;
          if (nextPts[target] <= 1) {
            nextBar.b -= 1;
            if (nextPts[target] === 1) {
              nextPts[target] = -1;
              nextBar.w += 1;
            } else nextPts[target] -= 1;
          }
          continue;
        }
        let moved = false;
        for (let i = 23; i >= 0; i--) {
          if (nextPts[i] >= 0) continue;
          const target = i - d;
          if (target >= 0 && nextPts[target] <= 1) {
            nextPts[i] += 1;
            if (nextPts[target] === 1) {
              nextPts[target] = -1;
              nextBar.w += 1;
            } else nextPts[target] -= 1;
            moved = true;
            break;
          } else if (target < 0 && canBlackBearOff(nextPts, nextBar.b)) {
            nextPts[i] += 1;
            nextOff.b += 1;
            moved = true;
            break;
          }
        }
        if (!moved) break;
      }

      setPoints(nextPts);
      setBar(nextBar);
      setOff(nextOff);
      sound.cardPlay();

      if (nextOff.b >= 15) {
        setWinner('b');
        setGameState('GAME_OVER');
        sound.gameOver();
        return;
      }
      setTurn('w');
      setStatus(`الخصم رمى ${toArabicDigits(d1)} و ${toArabicDigits(d2)} · دورك — ارمِ النرد`);
    }, 680);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [bar, gameState, off, points, turn]);

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[500px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl font-extrabold text-white">طاولة الزهر (المحبوسة)</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            حرّك أقراصك الـ ١٥ عبر المثلثات الـ ٢٤ إلى ربع بيتك ثم أخرجها بالكامل قبل الخصم!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
          >
            ابدأ اللعب
          </button>
        </div>
      </div>
    );
  }

  const targets =
    turn === 'w' && selectedPt !== null && diceMoves.length > 0
      ? legalWhiteTargets(selectedPt, points, bar.w, diceMoves)
      : [];

  const renderPoint = (ptIdx: number, topRow: boolean) => {
    const val = points[ptIdx];
    const count = Math.abs(val);
    const isWhite = val > 0;
    const isSel = selectedPt === ptIdx;
    const targetHit = targets.find((t) => t.to === ptIdx);

    return (
      <button
        key={ptIdx}
        type="button"
        onClick={() => {
          if (turn !== 'w' || diceMoves.length === 0) return;
          if (targetHit && selectedPt !== null) {
            executeWhiteMove(selectedPt, targetHit.to, targetHit.die);
          } else if (val > 0 && bar.w === 0) {
            sound.click();
            setSelectedPt(ptIdx);
          }
        }}
        className={`relative h-36 sm:h-44 flex flex-col ${
          topRow ? 'justify-start' : 'justify-end'
        } items-center p-0.5 border-x border-black/15 ${
          ptIdx % 2 === 0 ? 'bg-[#3C2415]' : 'bg-[#6F4428]'
        } ${isSel ? 'ring-2 ring-inset ring-[#E9AE3B]' : ''} ${
          targetHit ? 'ring-2 ring-inset ring-emerald-400 bg-emerald-900/40' : ''
        }`}
      >
        <div className={`flex flex-col ${topRow ? '' : 'flex-col-reverse'} items-center -space-y-1.5`}>
          {Array.from({ length: Math.min(5, count) }, (_, i) => (
            <span
              key={i}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 shadow text-[9px] font-bold flex items-center justify-center ${
                isWhite
                  ? 'bg-[#FAF8F3] border-[#D99B26] text-[#0B1117]'
                  : 'bg-[#111827] border-slate-500 text-white'
              }`}
            >
              {i === 4 && count > 5 ? count : ''}
            </span>
          ))}
        </div>
      </button>
    );
  };

  const bearOffTarget = targets.find((t) => t.to === 'off');

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 space-y-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm tabular-nums">
        <span>خارج اللوح (أنت): <strong className="text-[#E9AE3B]">{toArabicDigits(off.w)} / ١٥</strong></span>
        <span className="text-slate-200 font-medium">{status}</span>
        <span>خارج اللوح (الخصم): <strong className="text-white">{toArabicDigits(off.b)} / ١٥</strong></span>
      </div>

      {/* Wooden Board */}
      <div dir="ltr" className="bg-[#23140B] border-4 border-[#5C3A21] rounded-xl p-2 sm:p-3 space-y-3">
        {/* Top half: points 12..23 */}
        <div className="grid grid-cols-12 gap-0.5">
          {Array.from({ length: 12 }, (_, i) => renderPoint(12 + i, true))}
        </div>

        {/* Center Bar & Dice Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#150C06] rounded-lg px-4 py-2.5 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-300">المضروب (أنت): <strong className="text-[#E9AE3B]">{toArabicDigits(bar.w)}</strong></span>
            <span className="text-slate-300">المضروب (خصم): <strong>{toArabicDigits(bar.b)}</strong></span>
          </div>

          <div className="flex items-center gap-2">
            {diceMoves.map((d, i) => (
              <span key={i} className="w-8 h-8 rounded-md bg-[#FAF8F3] text-[#111827] font-mono font-extrabold text-base flex items-center justify-center">
                {d}
              </span>
            ))}
            {turn === 'w' && diceMoves.length === 0 && gameState === 'PLAYING' && (
              <button
                type="button"
                onClick={() => rollFor('w')}
                className="px-4 py-2 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
              >
                ارمِ النرد
              </button>
            )}
            {bearOffTarget && selectedPt !== null && (
              <button
                type="button"
                onClick={() => executeWhiteMove(selectedPt, 'off', bearOffTarget.die)}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#0B1117] font-bold rounded-lg"
              >
                إخراج القرص
              </button>
            )}
          </div>
        </div>

        {/* Bottom half: points 11..0 */}
        <div className="grid grid-cols-12 gap-0.5">
          {Array.from({ length: 12 }, (_, i) => renderPoint(11 - i, false))}
        </div>
      </div>

      {gameState === 'GAME_OVER' && winner && (
        <div className="absolute inset-0 bg-[#0B1117]/88 backdrop-blur-xs rounded-xl flex items-center justify-center p-4 z-20">
          <div className="bg-[#131B24] border border-white/12 rounded-xl p-6 max-w-sm w-full text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">
              {winner === 'w' ? 'مبروك! فزت بطاولة الزهر' : 'فاز الخصم هذه الجولة'}
            </h3>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              العب مرة أخرى
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
