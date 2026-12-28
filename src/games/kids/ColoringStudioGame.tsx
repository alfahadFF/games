import React, { useState, useEffect, useCallback } from 'react';
import { GameComponentProps, GameState } from '../../types/game';
import { sound } from '../../utils/sound';
import { toArabicDigits } from '../../utils/storage';

const PALETTE = [
  { hex: '#EF4444', name: 'أحمر' },
  { hex: '#F59E0B', name: 'ذهبي' },
  { hex: '#10B981', name: 'أخضر' },
  { hex: '#3B82F6', name: 'أزرق' },
  { hex: '#A855F7', name: 'بنفسجي' },
  { hex: '#EC4899', name: 'وردي' },
  { hex: '#F97316', name: 'برتقالي' },
  { hex: '#FAF8F3', name: 'أبيض' },
];

type SceneId = 'house' | 'rocket' | 'butterfly';

const SCENES: { id: SceneId; label: string; parts: { id: string; label: string }[] }[] = [
  {
    id: 'house',
    label: 'البيت السعيد',
    parts: [
      { id: 'sky', label: 'السماء' },
      { id: 'sun', label: 'الشمس' },
      { id: 'roof', label: 'السقف' },
      { id: 'wall', label: 'الجدار' },
      { id: 'door', label: 'الباب' },
      { id: 'tree', label: 'الشجرة' },
    ],
  },
  {
    id: 'rocket',
    label: 'صاروخ الفضاء',
    parts: [
      { id: 'space', label: 'الفضاء' },
      { id: 'body', label: 'جسم الصاروخ' },
      { id: 'nose', label: 'المقدمة' },
      { id: 'window', label: 'النافذة' },
      { id: 'fins', label: 'الأجنحة' },
      { id: 'flame', label: 'الشعلة' },
    ],
  },
  {
    id: 'butterfly',
    label: 'الفراشة والزهرة',
    parts: [
      { id: 'bg', label: 'الخلفية' },
      { id: 'wingL', label: 'الجناح الأيسر' },
      { id: 'wingR', label: 'الجناح الأيمن' },
      { id: 'body', label: 'جسم الفراشة' },
      { id: 'petal', label: 'بتلات الزهرة' },
      { id: 'center', label: 'قلب الزهرة' },
    ],
  },
];

export const ColoringStudioGame: React.FC<GameComponentProps> = ({
  onGameComplete,
  restartKey,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [brush, setBrush] = useState(PALETTE[0].hex);
  const [artist, setArtist] = useState<'الطفل' | 'الأب / الأم'>('الطفل');
  const [fills, setFills] = useState<Record<string, string>>({});

  const startGame = useCallback(() => {
    setFills({});
    setSceneIdx(0);
    setBrush(PALETTE[0].hex);
    setArtist('الطفل');
    setGameState('PLAYING');
    sound.click();
  }, []);

  useEffect(() => {
    if (restartKey > 0) startGame();
  }, [restartKey, startGame]);

  const currentScene = SCENES[sceneIdx];

  const paintPart = (partId: string) => {
    sound.pop();
    setFills((prev) => {
      const next = { ...prev, [partId]: brush };
      return next;
    });
    setArtist((a) => (a === 'الطفل' ? 'الأب / الأم' : 'الطفل'));
  };

  const finishArtwork = () => {
    const coloredCount = Object.keys(fills).length;
    const score = 60 + coloredCount * 20;
    sound.victory();
    setGameState('GAME_OVER');
    onGameComplete(score, true);
  };

  if (gameState === 'TITLE_MENU') {
    return (
      <div className="bg-[#131B24] border border-white/10 rounded-xl p-6 sm:p-10 min-h-[480px] flex flex-col items-center justify-center text-center">
        <div className="max-w-lg space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">التلوين المشترك</h2>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            استوديو رسم وتلوين تفاعلي: اختر لوحة وتبادل التلوين مع والديك لإبداع لوحة ملونة رائعة!
          </p>
          <button
            type="button"
            onClick={startGame}
            className="px-8 py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg shadow-lg"
          >
            ابدأ التلوين
          </button>
        </div>
      </div>
    );
  }

  const getFill = (id: string, fallback = '#1E293B') => fills[id] ?? fallback;

  return (
    <div className="bg-[#131B24] border border-white/10 rounded-xl p-4 sm:p-6 min-h-[500px] flex flex-col gap-5 relative">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          {SCENES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                sound.click();
                setSceneIdx(i);
                setFills({});
              }}
              className={`px-3 py-1.5 rounded-lg font-bold ${
                sceneIdx === i ? 'bg-[#D99B26] text-[#0B1117]' : 'bg-[#1A2430] text-slate-300'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="font-bold text-[#E9AE3B]">الدور الحالي: {artist}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-6 items-center flex-1">
        <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 flex items-center justify-center">
          <svg viewBox="0 0 320 220" className="w-full max-w-md rounded-lg border border-white/15 cursor-pointer">
            {currentScene.id === 'house' && (
              <>
                <rect x="0" y="0" width="320" height="220" fill={getFill('sky', '#1E293B')} onClick={() => paintPart('sky')} />
                <rect x="0" y="175" width="320" height="45" fill="#14532D" />
                <circle cx="265" cy="45" r="24" fill={getFill('sun', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('sun')} />
                <polygon points="80,100 160,40 240,100" fill={getFill('roof', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('roof')} />
                <rect x="95" y="100" width="130" height="80" fill={getFill('wall', '#475569')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('wall')} />
                <rect x="142" y="130" width="36" height="50" fill={getFill('door', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('door')} />
                <rect x="35" y="125" width="14" height="50" fill="#78350F" />
                <circle cx="42" cy="105" r="28" fill={getFill('tree', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('tree')} />
              </>
            )}

            {currentScene.id === 'rocket' && (
              <>
                <rect x="0" y="0" width="320" height="220" fill={getFill('space', '#0F172A')} onClick={() => paintPart('space')} />
                <polygon points="160,24 130,74 190,74" fill={getFill('nose', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('nose')} />
                <rect x="130" y="74" width="60" height="85" rx="4" fill={getFill('body', '#475569')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('body')} />
                <circle cx="160" cy="110" r="16" fill={getFill('window', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('window')} />
                <g fill={getFill('fins', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('fins')}>
                  <polygon points="130,125 100,165 130,159" />
                  <polygon points="190,125 220,165 190,159" />
                </g>
                <polygon points="142,159 160,205 178,159" fill={getFill('flame', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('flame')} />
              </>
            )}

            {currentScene.id === 'butterfly' && (
              <>
                <rect x="0" y="0" width="320" height="220" fill={getFill('bg', '#1E293B')} onClick={() => paintPart('bg')} />
                <ellipse cx="105" cy="95" rx="45" ry="34" fill={getFill('wingL', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('wingL')} />
                <ellipse cx="215" cy="95" rx="45" ry="34" fill={getFill('wingR', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('wingR')} />
                <rect x="150" y="65" width="20" height="75" rx="10" fill={getFill('body', '#475569')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('body')} />
                <g fill={getFill('petal', '#334155')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('petal')}>
                  <circle cx="255" cy="155" r="14" />
                  <circle cx="283" cy="155" r="14" />
                  <circle cx="269" cy="141" r="14" />
                  <circle cx="269" cy="169" r="14" />
                </g>
                <circle cx="269" cy="155" r="10" fill={getFill('center', '#475569')} stroke="#fff" strokeWidth="2" onClick={() => paintPart('center')} />
              </>
            )}
          </svg>
        </div>

        <div className="bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-4">
          <p className="text-xs font-bold text-slate-300">اختر لون الفرشاة ثم المس الجزء في الرسمة:</p>
          <div className="grid grid-cols-4 gap-2">
            {PALETTE.map((c) => (
              <button
                key={c.hex}
                type="button"
                aria-label={c.name}
                onClick={() => {
                  sound.click();
                  setBrush(c.hex);
                }}
                style={{ backgroundColor: c.hex }}
                className={`h-10 rounded-lg border-2 transition-transform ${
                  brush === c.hex ? 'border-white scale-110 ring-2 ring-[#D99B26]' : 'border-white/20'
                }`}
              />
            ))}
          </div>
          <p className="text-xs text-slate-400 tabular-nums">
            الأجزاء الملونة: {toArabicDigits(Object.keys(fills).length)} / {toArabicDigits(currentScene.parts.length)}
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={finishArtwork}
              className="w-full py-2.5 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg text-sm"
            >
              إتمام اللوحة
            </button>
            <button
              type="button"
              onClick={() => setFills({})}
              className="w-full py-2 bg-[#1A2430] hover:bg-[#243140] text-slate-300 rounded-lg text-xs"
            >
              مسح الألوان
            </button>
          </div>
        </div>
      </div>

      {gameState === 'GAME_OVER' && (
        <div className="absolute inset-0 bg-[#0B1117]/88 flex items-center justify-center p-4 z-20 rounded-xl">
          <div className="bg-[#131B24] border border-white/12 rounded-xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-2xl font-extrabold text-white">لوحة رائعة!</h3>
            <p className="text-sm text-slate-300">عمل تعاوني جميل بين الطفل والوالدين.</p>
            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold rounded-lg"
            >
              لوحة جديدة
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
