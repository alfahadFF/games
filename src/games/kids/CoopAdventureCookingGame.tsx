import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const RECIPES = [
  { dish: 'بيتزا الخضار', steps: ['عجين', 'صلصة طماطم', 'جبن', 'فلفل وزيتون'] },
  { dish: 'سلطة الفواكه', steps: ['تفاح', 'موز', 'فراولة', 'عسل'] },
  { dish: 'شطيرة الصباح', steps: ['خبز طازج', 'جبن أبيض', 'خيار', 'طماطم'] },
];

const INGREDIENTS = ['عجين', 'صلصة طماطم', 'جبن', 'فلفل وزيتون', 'تفاح', 'موز', 'فراولة', 'عسل', 'خبز طازج', 'جبن أبيض', 'خيار', 'طماطم'];

export const CoopAdventureCookingGame: React.FC<GameComponentProps & { mode: 'adventure' | 'cooking' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [score, setScore] = useState(0);

  // Co-op adventure bridge puzzle: Parent + Kid coordinate positions on 5-step path with 2 bridges
  const [kidPos, setKidPos] = useState(0);
  const [parentPos, setParentPos] = useState(0);
  const [bridgeOpen, setBridgeOpen] = useState(false);

  // Cooking state
  const [recipeIdx, setRecipeIdx] = useState(0);
  const [bowl, setBowl] = useState<string[]>([]);

  const startGame = useCallback(() => {
    setScore(0);
    setKidPos(0);
    setParentPos(0);
    setBridgeOpen(false);
    setRecipeIdx(0);
    setBowl([]);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const moveExplorer = (who: 'kid' | 'parent', dir: 1 | -1) => {
    if (who === 'parent') {
      const next = Math.max(0, Math.min(5, parentPos + dir));
      setParentPos(next);
      setBridgeOpen(next === 2 || next === 5);
      sound.click();
      if (next === 5 && kidPos === 5) {
        sound.victory();
        setScore(180);
        setGameState('GAME_OVER');
        onGameComplete(180, true);
      }
    } else {
      const next = Math.max(0, Math.min(5, kidPos + dir));
      if ((next === 3 || next === 4) && !bridgeOpen) {
        sound.error();
        return;
      }
      setKidPos(next);
      sound.jump();
      if (next === 5 && parentPos === 5) {
        sound.victory();
        setScore(180);
        setGameState('GAME_OVER');
        onGameComplete(180, true);
      }
    }
  };

  const addIngredient = (ing: string) => {
    const recipe = RECIPES[recipeIdx];
    const expected = recipe.steps[bowl.length];
    if (ing !== expected) {
      sound.error();
      return;
    }
    sound.pop();
    const nextBowl = [...bowl, ing];
    setBowl(nextBowl);
    if (nextBowl.length === recipe.steps.length) {
      const ns = score + 60;
      setScore(ns);
      onScoreUpdate?.(ns);
      sound.success();
      window.setTimeout(() => {
        if (recipeIdx + 1 >= RECIPES.length) {
          sound.victory();
          setGameState('GAME_OVER');
          onGameComplete(ns, true);
        } else {
          setRecipeIdx((r) => r + 1);
          setBowl([]);
        }
      }, 650);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'adventure' ? 'مغامرات تعاونية' : 'تحدي الطبخ'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'adventure'
              ? 'يقف الأب/الأم على زر الجسر السحري (الخانة ٢) ليعبر الطفل النهر بسلام ثم يصلان معاً إلى الكنز (الخانة ٥)!'
              : 'اقرآ الطلب ثم أضيفا المكونات بالترتيب الصحيح لتحضير أطباق شهية.'}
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
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[460px] flex flex-col justify-between gap-6 relative">
      {mode === 'adventure' ? (
        <div className="space-y-6 max-w-xl w-full mx-auto">
          <div className="text-center text-xs text-slate-300">
            حالة الجسر: <strong className={bridgeOpen ? 'text-emerald-400' : 'text-rose-400'}>{bridgeOpen ? 'مفتوح للعبور' : 'مغلق (يتطلب وقوف الوالد عند الخانة ٢)'}</strong>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-6 gap-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className={`h-14 rounded-lg border flex flex-col items-center justify-center text-xs ${i === 2 ? 'border-[#E9AE3B] bg-[#E9AE3B]/15' : i === 5 ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/10 bg-[#0B1117]'}`}>
                  <span>{parentPos === i ? 'الأب/الأم' : i === 2 ? 'زر الجسر' : i === 5 ? 'الهدف' : toArabicDigits(i)}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-6 gap-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className={`h-14 rounded-lg border flex flex-col items-center justify-center text-xs ${i === 3 || i === 4 ? (bridgeOpen ? 'border-emerald-400/50 bg-emerald-900/25' : 'border-rose-500/50 bg-rose-900/20') : i === 5 ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/10 bg-[#0B1117]'}`}>
                  <span>{kidPos === i ? 'الطفل' : (i === 3 || i === 4) && !bridgeOpen ? 'نهر' : i === 5 ? 'الهدف' : toArabicDigits(i)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3 text-center space-y-2">
              <p className="text-xs font-bold text-[#E9AE3B]">تحكم الوالد</p>
              <div className="flex justify-center gap-2">
                <button type="button" onClick={() => moveExplorer('parent', 1)} className="px-4 py-2 bg-[#1A2430] rounded-lg text-xs font-bold text-white">تقدم +</button>
                <button type="button" onClick={() => moveExplorer('parent', -1)} className="px-4 py-2 bg-[#1A2430] rounded-lg text-xs font-bold text-white">رجوع -</button>
              </div>
            </div>
            <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3 text-center space-y-2">
              <p className="text-xs font-bold text-sky-400">تحكم الطفل</p>
              <div className="flex justify-center gap-2">
                <button type="button" onClick={() => moveExplorer('kid', 1)} className="px-4 py-2 bg-[#1A2430] rounded-lg text-xs font-bold text-white">تقدم +</button>
                <button type="button" onClick={() => moveExplorer('kid', -1)} className="px-4 py-2 bg-[#1A2430] rounded-lg text-xs font-bold text-white">رجوع -</button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5 max-w-xl w-full mx-auto">
          <div className="flex items-center justify-between text-sm border-b border-white/10 pb-3 tabular-nums">
            <span>الطبق {toArabicDigits(recipeIdx + 1)} / {toArabicDigits(RECIPES.length)}: <strong className="text-white">{RECIPES[recipeIdx].dish}</strong></span>
            <span className="text-[#E9AE3B] font-bold">النقاط: {toArabicDigits(score)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {RECIPES[recipeIdx].steps.map((step, i) => {
              const done = i < bowl.length;
              return (
                <span
                  key={step}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    done ? 'bg-emerald-600/30 border-emerald-400 text-emerald-200' : i === bowl.length ? 'bg-[#D99B26]/20 border-[#D99B26] text-[#E9AE3B]' : 'bg-[#0B1117] border-white/10 text-slate-400'
                  }`}
                >
                  {toArabicDigits(i + 1)}. {step}
                </span>
              );
            })}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {INGREDIENTS.map((ing) => (
              <button
                key={ing}
                type="button"
                onClick={() => addIngredient(ing)}
                className="p-3 rounded-xl bg-[#1A2430] hover:border-[#D99B26] border border-white/12 text-xs font-bold text-white"
              >
                {ing}
              </button>
            ))}
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">تعاون مذهل!</h3>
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
