import React, { useState, useEffect, useCallback } from 'react';
import { Volume2 } from 'lucide-react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface AnimalItem {
  id: string;
  name: string;
  soundLabel: string;
  clue: string;
  tonePattern: { freq: number; dur: number; type: OscillatorType; delay: number }[];
}

const ANIMALS: AnimalItem[] = [
  {
    id: 'cat',
    name: 'القط',
    soundLabel: 'مواء (مياو)',
    clue: 'حيوان أليف يحب الحليب وله شوارب لطيفة',
    tonePattern: [
      { freq: 620, dur: 0.14, type: 'sine', delay: 0 },
      { freq: 760, dur: 0.18, type: 'sine', delay: 0.12 },
    ],
  },
  {
    id: 'duck',
    name: 'البطة',
    soundLabel: 'بطبطة (كواك كواك)',
    clue: 'طائر يسبح في البحيرة وله منقار عريض',
    tonePattern: [
      { freq: 320, dur: 0.1, type: 'sawtooth', delay: 0 },
      { freq: 310, dur: 0.1, type: 'sawtooth', delay: 0.15 },
    ],
  },
  {
    id: 'bird',
    name: 'العصفور',
    soundLabel: 'تغريد وزقزقة',
    clue: 'طائر صغير يبني عشه على الأشجار ويغرد صباحاً',
    tonePattern: [
      { freq: 1180, dur: 0.08, type: 'sine', delay: 0 },
      { freq: 1420, dur: 0.08, type: 'sine', delay: 0.1 },
      { freq: 1280, dur: 0.1, type: 'sine', delay: 0.2 },
    ],
  },
  {
    id: 'cow',
    name: 'البقرة',
    soundLabel: 'خوار (مووو)',
    clue: 'حيوان مزرعة كبير يعطينا الحليب الطازج',
    tonePattern: [
      { freq: 145, dur: 0.35, type: 'triangle', delay: 0 },
      { freq: 130, dur: 0.3, type: 'triangle', delay: 0.2 },
    ],
  },
  {
    id: 'frog',
    name: 'الضفدع',
    soundLabel: 'نقيق (ريبيت)',
    clue: 'كائن برمائي أخضر يقفز بين أوراق الماء',
    tonePattern: [
      { freq: 210, dur: 0.09, type: 'square', delay: 0 },
      { freq: 280, dur: 0.1, type: 'square', delay: 0.14 },
    ],
  },
  {
    id: 'lion',
    name: 'الأسد',
    soundLabel: 'زئير قوي',
    clue: 'ملك الغابة وله لبدة ذهبية حول رأسه',
    tonePattern: [
      { freq: 110, dur: 0.28, type: 'sawtooth', delay: 0 },
      { freq: 92, dur: 0.32, type: 'sawtooth', delay: 0.18 },
    ],
  },
];

export const AnimalQuizSoundGame: React.FC<GameComponentProps & { mode: 'sounds' | 'animals' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [deck, setDeck] = useState<AnimalItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [options, setOptions] = useState<AnimalItem[]>([]);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const playAnimalSound = useCallback((animal: AnimalItem) => {
    animal.tonePattern.forEach((t) => sound.playTone(t.freq, t.dur, t.type, 0.09, t.delay));
  }, []);

  const setupRound = useCallback(
    (list: AnimalItem[], i: number) => {
      const target = list[i];
      const others = ANIMALS.filter((a) => a.id !== target.id)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3);
      setOptions([target, ...others].sort(() => Math.random() - 0.5));
      setPicked(null);
      if (mode === 'sounds') {
        window.setTimeout(() => playAnimalSound(target), 200);
      }
    },
    [mode, playAnimalSound]
  );

  const startGame = useCallback(() => {
    const shuffled = [...ANIMALS].sort(() => Math.random() - 0.5);
    setDeck(shuffled);
    setIdx(0);
    setScore(0);
    setGameState('PLAYING');
    setupRound(shuffled, 0);
  }, [setupRound]);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const choose = (animal: AnimalItem) => {
    if (picked || !deck[idx]) return;
    setPicked(animal.id);
    const ok = animal.id === deck[idx].id;
    const ns = score + (ok ? 25 : 0);
    setScore(ns);
    onScoreUpdate?.(ns);
    if (ok) sound.success();
    else sound.error();

    window.setTimeout(() => {
      if (idx + 1 >= deck.length) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(ns, ns >= 100);
      } else {
        const nextIdx = idx + 1;
        setIdx(nextIdx);
        setupRound(deck, nextIdx);
      }
    }, 850);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'sounds' ? 'تخمين أصوات الحيوانات' : 'تخمين الحيوانات'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'sounds'
              ? 'استمعوا معاً إلى النغمة المميزة واقرؤوا صوت الحيوان لاختيار الحيوان الصحيح!'
              : 'اقرؤوا اللغز الوصفي عن الحيوان وتعاونوا في تخمين اسمه الصحيح.'}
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

  const current = deck[idx];

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-8 min-h-[460px] flex flex-col justify-between gap-6 relative">
      <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
        <span>السؤال {toArabicDigits(idx + 1)} / {toArabicDigits(deck.length)}</span>
        <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
      </div>

      {current && (
        <div className="max-w-xl w-full mx-auto text-center space-y-6">
          {mode === 'sounds' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => playAnimalSound(current)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold shadow-lg"
              >
                <Volume2 className="w-5 h-5" />
                <span>اسمع الصوت مجدداً</span>
              </button>
              <p className="text-xl font-extrabold text-white pt-2">الصوت: «{current.soundLabel}»</p>
            </div>
          ) : (
            <div className="bg-[#0B1117] border border-white/10 rounded-xl p-5">
              <p className="text-xs text-slate-400 mb-2">من هو هذا الحيوان؟</p>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white leading-relaxed">{current.clue}</h3>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {options.map((opt) => {
              const isCorrect = opt.id === current.id;
              let cls = 'bg-[#1A2430] border-white/12 hover:border-[#D99B26] text-white';
              if (picked) {
                if (isCorrect) cls = 'bg-emerald-600/30 border-emerald-400 text-emerald-200';
                else if (picked === opt.id) cls = 'bg-rose-600/30 border-rose-400 text-rose-200';
                else cls = 'bg-[#1A2430] border-white/5 text-slate-400 opacity-50';
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(picked)}
                  onClick={() => choose(opt)}
                  className={`p-4 rounded-xl border text-lg font-extrabold transition-all ${cls}`}
                >
                  {opt.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">أحسنتم!</h3>
            <p className="text-lg text-[#E9AE3B] font-bold tabular-nums">المجموع: {toArabicDigits(score)} نقطة</p>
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
