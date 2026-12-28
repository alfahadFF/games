import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

interface Hotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
}

const DIFFERENCES: Hotspot[] = [
  { id: 'sun', label: 'لون الشمس', x: 255, y: 42, r: 24 },
  { id: 'cloud', label: 'الغيمة الإضافية', x: 75, y: 46, r: 26 },
  { id: 'window', label: 'نافذة البيت', x: 185, y: 125, r: 20 },
  { id: 'flower', label: 'الزهرة الحمراء', x: 270, y: 185, r: 20 },
  { id: 'bird', label: 'العصفور', x: 155, y: 55, r: 20 },
];

const HIDDEN_ITEMS: (Hotspot & { glyph: string })[] = [
  { id: 'key', label: 'المفتاح الذهبي', x: 48, y: 182, r: 22, glyph: '⚷' },
  { id: 'star', label: 'النجمة المخفية', x: 265, y: 65, r: 22, glyph: '★' },
  { id: 'crown', label: 'التاج الصغير', x: 162, y: 112, r: 22, glyph: '♛' },
  { id: 'gem', label: 'الجوهرة', x: 105, y: 192, r: 22, glyph: '◆' },
  { id: 'moon', label: 'الهلال', x: 218, y: 170, r: 22, glyph: '☾' },
];

export const SpotDiffAndHiddenGame: React.FC<GameComponentProps & { mode: 'differences' | 'hidden' }> = ({
  mode,
  onScoreUpdate,
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [found, setFound] = useState<string[]>([]);
  const [wrongClicks, setWrongClicks] = useState(0);

  const items = mode === 'differences' ? DIFFERENCES : HIDDEN_ITEMS;

  const startGame = useCallback(() => {
    setFound([]);
    setWrongClicks(0);
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const markFound = (id: string) => {
    if (found.includes(id)) return;
    sound.coin();
    const next = [...found, id];
    setFound(next);
    const pts = next.length * 30;
    onScoreUpdate?.(pts);
    if (next.length === items.length) {
      sound.victory();
      setGameState('GAME_OVER');
      onGameComplete(Math.max(90, pts - wrongClicks * 5), true);
    }
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            {mode === 'differences' ? 'اكتشاف الاختلافات' : 'البحث عن الأشياء المخفية'}
          </h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            {mode === 'differences'
              ? 'قارن بين اللوحتين واضغط على الاختلافات الخمسة في الصورة المعدلة!'
              : 'ابحث في حديقة الأسرار عن العناصر الخمسة المخبأة واضغط عليها فور اكتشافها.'}
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ البحث
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[480px] flex flex-col justify-between gap-4 relative">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm border-b border-white/10 pb-3 tabular-nums">
        <span className="font-bold text-[#E9AE3B]">
          المكتشف: {toArabicDigits(found.length)} / {toArabicDigits(items.length)}
        </span>
        <div className="flex flex-wrap gap-2">
          {items.map((it) => (
            <span
              key={it.id}
              className={`px-2 py-0.5 rounded text-xs ${
                found.includes(it.id) ? 'bg-emerald-600/30 text-emerald-300 line-through' : 'bg-[#0B1117] text-slate-300'
              }`}
            >
              {it.label}
            </span>
          ))}
        </div>
      </div>

      {mode === 'differences' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          {/* Scene A (Original) */}
          <div className="space-y-1 text-center">
            <p className="text-xs text-slate-400">الصورة الأصلية</p>
            <svg viewBox="0 0 320 220" className="w-full rounded-xl border border-white/12 bg-[#0F2438]">
              <rect x="0" y="0" width="320" height="165" fill="#1E3A5F" />
              <rect x="0" y="165" width="320" height="55" fill="#14532D" />
              <circle cx="255" cy="42" r="20" fill="#FACC15" />
              <polygon points="100,105 160,55 220,105" fill="#DC2626" />
              <rect x="115" y="105" width="90" height="62" fill="#E2E8F0" />
              <rect x="145" y="130" width="24" height="37" fill="#78350F" />
              <rect x="35" y="120" width="14" height="45" fill="#78350F" />
              <circle cx="42" cy="100" r="24" fill="#16A34A" />
            </svg>
          </div>

          {/* Scene B (5 Differences interactive) */}
          <div className="space-y-1 text-center">
            <p className="text-xs text-[#E9AE3B] font-bold">اضغط على الاختلافات هنا</p>
            <svg
              viewBox="0 0 320 220"
              onClick={() => {
                sound.error();
                setWrongClicks((w) => w + 1);
              }}
              className="w-full rounded-xl border-2 border-[#D99B26]/50 bg-[#0F2438] cursor-pointer"
            >
              <rect x="0" y="0" width="320" height="165" fill="#1E3A5F" />
              <rect x="0" y="165" width="320" height="55" fill="#14532D" />
              <polygon points="100,105 160,55 220,105" fill="#DC2626" />
              <rect x="115" y="105" width="90" height="62" fill="#E2E8F0" />
              <rect x="145" y="130" width="24" height="37" fill="#78350F" />
              <rect x="35" y="120" width="14" height="45" fill="#78350F" />
              <circle cx="42" cy="100" r="24" fill="#16A34A" />

              {/* Diff 1: Orange Sun */}
              <circle cx="255" cy="42" r="20" fill="#F97316" onClick={(e) => { e.stopPropagation(); markFound('sun'); }} />
              {/* Diff 2: Extra Cloud */}
              <g onClick={(e) => { e.stopPropagation(); markFound('cloud'); }}>
                <circle cx="65" cy="46" r="14" fill="#E2E8F0" />
                <circle cx="85" cy="46" r="16" fill="#E2E8F0" />
              </g>
              {/* Diff 3: Window */}
              <rect x="176" y="116" width="18" height="18" fill="#38BDF8" stroke="#1E293B" strokeWidth="2" onClick={(e) => { e.stopPropagation(); markFound('window'); }} />
              {/* Diff 4: Flower */}
              <circle cx="270" cy="185" r="10" fill="#EF4444" onClick={(e) => { e.stopPropagation(); markFound('flower'); }} />
              {/* Diff 5: Bird */}
              <path d="M145 55 Q155 45 165 55 Q155 52 145 55" stroke="#FDE047" strokeWidth="4" fill="none" onClick={(e) => { e.stopPropagation(); markFound('bird'); }} />

              {DIFFERENCES.filter((d) => found.includes(d.id)).map((d) => (
                <circle key={d.id} cx={d.x} cy={d.y} r={d.r} fill="none" stroke="#10B981" strokeWidth="3" />
              ))}
            </svg>
          </div>
        </div>
      ) : (
        <div className="max-w-lg w-full mx-auto">
          <svg
            viewBox="0 0 320 220"
            onClick={() => {
              sound.error();
              setWrongClicks((w) => w + 1);
            }}
            className="w-full rounded-xl border-2 border-[#D99B26]/50 bg-[#0E241C] cursor-pointer"
          >
            <rect x="0" y="0" width="320" height="145" fill="#10253A" />
            <rect x="0" y="145" width="320" height="75" fill="#14532D" />
            <polygon points="110,115 165,65 220,115" fill="#92400E" />
            <rect x="125" y="115" width="80" height="48" fill="#475569" />
            <circle cx="52" cy="110" r="32" fill="#15803D" />
            <circle cx="268" cy="120" r="30" fill="#166534" />

            {HIDDEN_ITEMS.map((item) => {
              const isFound = found.includes(item.id);
              return (
                <g
                  key={item.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    markFound(item.id);
                  }}
                  className="cursor-pointer"
                >
                  <circle cx={item.x} cy={item.y} r={item.r} fill="transparent" />
                  <text
                    x={item.x}
                    y={item.y + 6}
                    textAnchor="middle"
                    fontSize="20"
                    fill={isFound ? '#10B981' : '#E2E8F0'}
                    opacity={isFound ? 1 : 0.45}
                  >
                    {item.glyph}
                  </text>
                  {isFound && (
                    <circle cx={item.x} cy={item.y} r={item.r - 4} fill="none" stroke="#10B981" strokeWidth="2.5" />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">ملاحظة رائعة!</h3>
            <p className="text-sm text-slate-300">عثرما على جميع العناصر الخمسة بنجاح.</p>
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
