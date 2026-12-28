import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const PENALTY_ZONES = [
  { id: 'tl', label: 'أعلى اليسار' },
  { id: 'tc', label: 'الوسط العلوي' },
  { id: 'tr', label: 'أعلى اليمين' },
  { id: 'bl', label: 'أسفل اليسار' },
  { id: 'bc', label: 'الوسط' },
  { id: 'br', label: 'أسفل اليمين' },
];

export const PenaltyAndBowlingGame: React.FC<GameComponentProps & { mode: 'penalty' | 'bowling' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  bestScore,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');

  // Penalty state
  const [kickNum, setKickNum] = useState(1);
  const [goals, setGoals] = useState(0);
  const [keeperPos, setKeeperPos] = useState<string | null>(null);
  const [kickMsg, setKickMsg] = useState('اختر زاوية التسديد!');

  // Bowling state
  const [frame, setFrame] = useState(1);
  const [pins, setPins] = useState<boolean[]>(Array(10).fill(true));
  const [aim, setAim] = useState(50);
  const [bowlScore, setBowlScore] = useState(0);
  const [bowlMsg, setBowlMsg] = useState('حرّك المؤشر واضغط لإطلاق الكرة');

  const startGame = useCallback(() => {
    setKickNum(1);
    setGoals(0);
    setKeeperPos(null);
    setKickMsg('اختر زاوية التسديد!');
    setFrame(1);
    setPins(Array(10).fill(true));
    setAim(50);
    setBowlScore(0);
    setBowlMsg('حرّك المؤشر واضغط لإطلاق الكرة');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const shootPenalty = (zoneId: string) => {
    if (keeperPos) return;
    const dive = PENALTY_ZONES[Math.floor(Math.random() * PENALTY_ZONES.length)].id;
    setKeeperPos(dive);
    const scored = dive !== zoneId;
    const ng = goals + (scored ? 1 : 0);
    setGoals(ng);
    onScoreUpdate?.(ng * 35);
    if (scored) {
      sound.coin();
      setKickMsg('هدف رائع في المرمى!');
    } else {
      sound.error();
      setKickMsg('تصدى الحارس للكرة!');
    }

    window.setTimeout(() => {
      if (kickNum >= 6) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(ng * 40, ng >= 3);
      } else {
        setKickNum((k) => k + 1);
        setKeeperPos(null);
        setKickMsg('استعد للركلة التالية');
      }
    }, 850);
  };

  const rollBowling = () => {
    const accuracy = Math.max(0, 1 - Math.abs(aim - 50) / 48);
    const maxDrop = Math.max(2, Math.round(accuracy * 10 + (Math.random() * 2 - 0.5)));
    let dropped = 0;
    const nextPins = pins.map((standing) => {
      if (!standing) return false;
      if (dropped < maxDrop && Math.random() < 0.85) {
        dropped++;
        return false;
      }
      return true;
    });
    if (accuracy > 0.88) {
      nextPins.fill(false);
      dropped = 10;
    }
    const ns = bowlScore + dropped * 10;
    setBowlScore(ns);
    onScoreUpdate?.(ns);
    sound.dice();
    setBowlMsg(dropped === 10 ? 'سترايك! أسقطت كل القوارير!' : `أسقطت ${toArabicDigits(dropped)} قوارير`);

    window.setTimeout(() => {
      if (frame >= 5) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(ns, ns >= 250);
      } else {
        setFrame((f) => f + 1);
        setPins(Array(10).fill(true));
      }
    }, 850);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'penalty' ? 'ركلات الجزاء' : 'بولينغ'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'penalty'
              ? 'اختر زاوية التسديد الذكية في مرمى الحارس خلال ٦ ركلات حاسمة!'
              : 'صوّب بالكرة نحو منتصف المسار لتحقيق الضربة القاضية وإسقاط القوارير العشر.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ المنافسة
          </button>
          {bestScore > 0 && (
            <p className="text-xs text-slate-400 tabular-nums">أفضل نتيجة: {toArabicDigits(bestScore)} نقطة</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-5 relative">
      {mode === 'penalty' ? (
        <>
          <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
            <span>الركلة {toArabicDigits(kickNum)} / ٦</span>
            <span className="text-[#E9AE3B] font-bold">الأهداف: {toArabicDigits(goals)}</span>
          </div>
          <div className="bg-gradient-to-b from-[#0E4A2E] to-[#14532D] border-4 border-white/75 rounded-t-2xl p-5 max-w-lg w-full mx-auto space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {PENALTY_ZONES.map((z) => {
                const isKeeper = keeperPos === z.id;
                return (
                  <button
                    key={z.id}
                    type="button"
                    disabled={Boolean(keeperPos)}
                    onClick={() => shootPenalty(z.id)}
                    className={`h-20 rounded-xl border-2 border-dashed flex items-center justify-center text-xs font-bold transition-all ${
                      isKeeper
                        ? 'bg-rose-600/60 border-rose-300 text-white'
                        : 'bg-[#082517]/50 border-white/30 hover:border-[#E9AE3B] hover:bg-[#D99B26]/20 text-white'
                    }`}
                  >
                    {isKeeper ? 'الحارس' : z.label}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-center text-sm font-bold text-slate-200">{kickMsg}</p>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
            <span>الجولة {toArabicDigits(frame)} / ٥</span>
            <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(bowlScore)}</span>
          </div>
          <div className="max-w-md w-full mx-auto bg-[#291E14] border-x-4 border-[#D99B26]/50 rounded-xl p-6 space-y-6 text-center">
            <div className="flex flex-col items-center gap-2">
              <div className="flex gap-3">{[6, 7, 8, 9].map((i) => <span key={i} className={`w-5 h-5 rounded-full border ${pins[i] ? 'bg-white border-rose-500' : 'opacity-20 bg-slate-600'}`} />)}</div>
              <div className="flex gap-3">{[3, 4, 5].map((i) => <span key={i} className={`w-5 h-5 rounded-full border ${pins[i] ? 'bg-white border-rose-500' : 'opacity-20 bg-slate-600'}`} />)}</div>
              <div className="flex gap-3">{[1, 2].map((i) => <span key={i} className={`w-5 h-5 rounded-full border ${pins[i] ? 'bg-white border-rose-500' : 'opacity-20 bg-slate-600'}`} />)}</div>
              <div><span className={`inline-block w-5 h-5 rounded-full border ${pins[0] ? 'bg-white border-rose-500' : 'opacity-20 bg-slate-600'}`} /></div>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-slate-300 block">اتجاه الرمية (الوسط = ٥٠ لأفضل دقة)</label>
              <input
                type="range"
                min={5}
                max={95}
                value={aim}
                onChange={(e) => setAim(Number(e.target.value))}
                className="w-full accent-[#E9AE3B]"
              />
            </div>

            <button
              type="button"
              onClick={rollBowling}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              إطلاق الكرة
            </button>
            <p className="text-xs text-emerald-200">{bowlMsg}</p>
          </div>
        </>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">انتهت المنافسة!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">
              {mode === 'penalty'
                ? `سجلت ${toArabicDigits(goals)} من ٦ أهداف`
                : `رصيد البولينغ: ${toArabicDigits(bowlScore)} نقطة`}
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
