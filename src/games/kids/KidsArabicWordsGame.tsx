import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const ALPHABET_CHALLENGES = [
  ['أ', 'ب', 'ت', 'ث'],
  ['ج', 'ح', 'خ', 'د'],
  ['ذ', 'ر', 'ز', 'س'],
  ['ش', 'ص', 'ض', 'ط'],
  ['ع', 'غ', 'ف', 'ق'],
  ['ك', 'ل', 'م', 'ن'],
];

const WORD_PUZZLES = [
  { word: 'قمر', clue: 'ينير السماء ليلاً' },
  { word: 'شمس', clue: 'تشرق كل صباح وتمنحنا الدفء' },
  { word: 'بحر', clue: 'مياهه مالحة وتبحر فيه السفن' },
  { word: 'بيت', clue: 'المكان الدافئ الذي نسكن فيه' },
  { word: 'كتاب', clue: 'نقرأ فيه القصص والمعلومات' },
  { word: 'شجرة', clue: 'تمنحنا الظل والثمار' },
];

export const KidsArabicWordsGame: React.FC<GameComponentProps & { mode: 'order_letters' | 'build_words' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [pool, setPool] = useState<{ id: number; ch: string }[]>([]);
  const [pickedIds, setPickedIds] = useState<number[]>([]);

  const loadRound = useCallback(
    (r: number) => {
      const targetList =
        mode === 'order_letters'
          ? ALPHABET_CHALLENGES[r % ALPHABET_CHALLENGES.length]
          : WORD_PUZZLES[r % WORD_PUZZLES.length].word.split('');
      const shuffled = targetList
        .map((ch, idx) => ({ id: idx, ch }))
        .sort(() => Math.random() - 0.5);
      setPool(shuffled);
      setPickedIds([]);
    },
    [mode]
  );

  const startGame = useCallback(() => {
    setRound(0);
    setScore(0);
    loadRound(0);
    setGameState('PLAYING');
    sound.click();
  }, [loadRound]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const targetLetters =
    mode === 'order_letters'
      ? ALPHABET_CHALLENGES[round % ALPHABET_CHALLENGES.length]
      : WORD_PUZZLES[round % WORD_PUZZLES.length].word.split('');

  const pickLetter = (item: { id: number; ch: string }) => {
    if (pickedIds.includes(item.id)) return;
    const expected = targetLetters[pickedIds.length];
    if (item.ch !== expected) {
      sound.error();
      return;
    }
    sound.pop();
    const next = [...pickedIds, item.id];
    setPickedIds(next);

    if (next.length === targetLetters.length) {
      const ns = score + 30;
      setScore(ns);
      onScoreUpdate?.(ns);
      sound.success();

      window.setTimeout(() => {
        if (round + 1 >= 5) {
          sound.victory();
          setGameState('GAME_OVER');
          onGameComplete(ns, true);
        } else {
          const nr = round + 1;
          setRound(nr);
          loadRound(nr);
        }
      }, 650);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'order_letters' ? 'ترتيب الحروف' : 'تكوين الكلمات للأطفال'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'order_letters'
              ? 'ساعد طفلك في ترتيب الحروف العربية الهجائية بالترتيب الصحيح من اليمين إلى اليسار!'
              : 'اقرأ التلميح مع طفلك ثم اضغط على الحروف بالترتيب لتكوين الكلمة الصحيحة.'}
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
        <span>المرحلة {toArabicDigits(round + 1)} / ٥</span>
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
      </div>

      <div className="max-w-lg w-full mx-auto text-center space-y-6">
        <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4">
          <p className="text-xs text-slate-400">
            {mode === 'order_letters' ? 'رتب هذه الحروف حسب الترتيب الهجائي:' : 'تلميح الكلمة:'}
          </p>
          <h3 className="text-xl font-bold text-white mt-1">
            {mode === 'order_letters'
              ? targetLetters.join(' ← ')
              : WORD_PUZZLES[round % WORD_PUZZLES.length].clue}
          </h3>
        </div>

        {/* Slots */}
        <div className="flex items-center justify-center gap-3">
          {targetLetters.map((_, idx) => {
            const id = pickedIds[idx];
            const item = pool.find((p) => p.id === id);
            return (
              <div
                key={idx}
                className={`w-14 h-14 rounded-xl border-2 flex items-center justify-center text-2xl font-extrabold ${
                  item ? 'bg-emerald-600/25 border-emerald-400 text-white' : 'bg-[#0B1117] border-white/15 text-slate-500'
                }`}
              >
                {item ? item.ch : 'ـ'}
              </div>
            );
          })}
        </div>

        {/* Pickable letters */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {pool.map((item) => {
            const used = pickedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={used}
                onClick={() => pickLetter(item)}
                className={`w-14 h-14 rounded-xl border-2 text-2xl font-extrabold transition-all ${
                  used
                    ? 'opacity-25 border-white/10 bg-[#0B1117]'
                    : 'bg-[#1A2430] border-[#D99B26]/60 hover:border-[#E9AE3B] text-white'
                }`}
              >
                {item.ch}
              </button>
            );
          })}
        </div>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">مبدعون في القراءة!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">الرصيد: {toArabicDigits(score)} نقطة</p>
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
