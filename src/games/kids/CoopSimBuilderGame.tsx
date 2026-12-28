import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

type PlotStage = 'empty' | 'seed' | 'watered' | 'ready';

const CITY_BUILDINGS = [
  { id: 'home', label: 'منزل', cost: 20, pop: 10, color: '#3B82F6' },
  { id: 'park', label: 'حديقة', cost: 15, pop: 8, color: '#10B981' },
  { id: 'school', label: 'مدرسة', cost: 35, pop: 22, color: '#F59E0B' },
  { id: 'hospital', label: 'مستشفى', cost: 40, pop: 25, color: '#EF4444' },
];

export const CoopSimBuilderGame: React.FC<GameComponentProps & { mode: 'farm' | 'city' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [coins, setCoins] = useState(60);
  const [goalScore, setGoalScore] = useState(0);

  // Farm state: 9 plots
  const [plots, setPlots] = useState<PlotStage[]>(Array(9).fill('empty'));
  // City state: 9 tiles
  const [cityGrid, setCityGrid] = useState<(typeof CITY_BUILDINGS[number] | null)[]>(Array(9).fill(null));
  const [selectedBuilding, setSelectedBuilding] = useState(CITY_BUILDINGS[0]);

  const startGame = useCallback(() => {
    setCoins(60);
    setGoalScore(0);
    setPlots(Array(9).fill('empty'));
    setCityGrid(Array(9).fill(null));
    setSelectedBuilding(CITY_BUILDINGS[0]);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const clickPlot = (idx: number) => {
    const cur = plots[idx];
    const next = [...plots];
    if (cur === 'empty') {
      if (coins < 10) { sound.error(); return; }
      setCoins((c) => c - 10);
      next[idx] = 'seed';
      sound.click();
    } else if (cur === 'seed') {
      next[idx] = 'watered';
      sound.pop();
    } else if (cur === 'watered') {
      next[idx] = 'ready';
      sound.success();
    } else {
      next[idx] = 'empty';
      setCoins((c) => c + 25);
      const ns = goalScore + 25;
      setGoalScore(ns);
      onScoreUpdate?.(ns);
      sound.coin();
      if (ns >= 150) {
        sound.victory();
        setGameState('GAME_OVER');
        onGameComplete(ns, true);
      }
    }
    setPlots(next);
  };

  const placeCityTile = (idx: number) => {
    if (cityGrid[idx]) return;
    if (coins < selectedBuilding.cost) {
      sound.error();
      return;
    }
    const next = [...cityGrid];
    next[idx] = selectedBuilding;
    setCityGrid(next);
    setCoins((c) => c - selectedBuilding.cost + 15); // city tax return
    const ns = goalScore + selectedBuilding.pop;
    setGoalScore(ns);
    onScoreUpdate?.(ns);
    sound.tileMerge();
    if (next.every(Boolean) || ns >= 120) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(ns + 40, true);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[460px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'farm' ? 'المزرعة المشتركة' : 'بناء المدينة المشتركة'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'farm'
              ? 'ازرعا البذور (١٠ عملات)، اسقياها، ثم احصدا المحصول لجمع ١٥٠ نقطة إنتاج!'
              : 'خططا لمدينة متكاملة من المنازل والحدائق والمدارس والمستشفيات للوصول إلى ١٢٠ نسمة.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ المشروع
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-5 sm:p-7 min-h-[480px] flex flex-col justify-between gap-5 relative">
      <div className="flex items-center justify-between text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="text-[#E9AE3B] font-bold">الرصيد: {toArabicDigits(coins)} عملة</span>
        <span className="text-emerald-400 font-bold">
          {mode === 'farm'
            ? `الإنتاج: ${toArabicDigits(goalScore)} / ١٥٠`
            : `السكان: ${toArabicDigits(goalScore)} / ١٢٠`}
        </span>
      </div>

      {mode === 'farm' ? (
        <div className="grid grid-cols-3 gap-3 max-w-md w-full mx-auto">
          {plots.map((stage, i) => (
            <button
              key={i}
              type="button"
              onClick={() => clickPlot(i)}
              className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center text-xs font-bold transition-all ${
                stage === 'empty'
                  ? 'bg-[#291E14] border-amber-900/60 text-amber-200/70'
                  : stage === 'seed'
                    ? 'bg-[#3B2A1A] border-emerald-700 text-emerald-200'
                    : stage === 'watered'
                      ? 'bg-[#14532D] border-emerald-400 text-emerald-100'
                      : 'bg-[#D99B26]/30 border-[#E9AE3B] text-[#FEF3C7]'
              }`}
            >
              <span>
                {stage === 'empty' ? 'ازرع (-١٠)' : stage === 'seed' ? 'اسقِ الماء' : stage === 'watered' ? 'انضج' : 'احصد (+٢٥)'}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-4 max-w-md w-full mx-auto">
          <div className="flex flex-wrap justify-center gap-2">
            {CITY_BUILDINGS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => { sound.click(); setSelectedBuilding(b); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                  selectedBuilding.id === b.id ? 'border-[#E9AE3B] bg-[#1A2430] text-white' : 'border-white/10 text-slate-300'
                }`}
              >
                {b.label} ({toArabicDigits(b.cost)})
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {cityGrid.map((tile, i) => (
              <button
                key={i}
                type="button"
                onClick={() => placeCityTile(i)}
                style={tile ? { backgroundColor: tile.color } : undefined}
                className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center text-xs font-bold text-white ${
                  tile ? 'border-white/40' : 'bg-[#0B1117] border-dashed border-white/15 text-slate-500 hover:border-[#D99B26]'
                }`}
              >
                {tile ? `${tile.label} (+${toArabicDigits(tile.pop)})` : 'أرض فارغة'}
              </button>
            ))}
          </div>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">مشروع ناجح!</h3>
            <p className="text-sm text-slate-300 tabular-nums">الرصيد المحقق: {toArabicDigits(goalScore)}</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              ابدأ من جديد
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
