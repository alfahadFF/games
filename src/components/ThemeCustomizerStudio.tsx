import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FlipHorizontal2,
  Lamp,
  Layers,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  Shuffle,
  Sparkles,
  Sun,
  UserRound,
  Video,
} from 'lucide-react';
import {
  CAMERA_3D_MODES,
  CARD_CORNER_STYLES,
  CARD_DEPTH_FINISHES,
  CARD_FACE_STYLES,
  CARD_PATTERNS,
  CARD_THEMES,
  CUSTOM_CARD_PALETTES,
  CUSTOM_FELT_PALETTES,
  FELT_PATTERNS,
  FRAME_THEMES,
  RIM_FINISHES,
  TABLE_LIGHTING_PRESETS,
  TABLE_THEMES,
  TableLightingPresetId,
  useTablePrefs,
} from '../contexts/TablePrefsContext';
import { PlayerSeatFrame } from '../games/cards/CardTableHUD';
import { CardData, CardHand, PlayingCard } from '../games/cards/PlayingCard';
import { toArabicDigits } from '../utils/storage';
import { isVisual3DFxEnabled } from '../utils/visualFx';

const PREVIEW_HAND: CardData[] = [
  { id: 'st-h10', suit: 'hearts', rank: '10' },
  { id: 'st-sk', suit: 'spades', rank: 'K' },
  { id: 'st-da', suit: 'diamonds', rank: 'A' },
  { id: 'st-cq', suit: 'clubs', rank: 'Q' },
  { id: 'st-sa', suit: 'spades', rank: 'A' },
];

const SHOWCASE_CARDS: CardData[] = [
  { id: 'sc-ha', suit: 'hearts', rank: 'A' },
  { id: 'sc-sk', suit: 'spades', rank: 'K' },
  { id: 'sc-dq', suit: 'diamonds', rank: 'Q' },
];

const SPARK_OFFSETS: Array<{ x: number; y: number; size: number; delay: number }> = [
  { x: -118, y: -58, size: 7, delay: 0 },
  { x: -72, y: -88, size: 5, delay: 40 },
  { x: -14, y: -96, size: 8, delay: 20 },
  { x: 66, y: -82, size: 6, delay: 50 },
  { x: 118, y: -46, size: 7, delay: 30 },
  { x: 126, y: 24, size: 5, delay: 65 },
  { x: 76, y: 74, size: 7, delay: 35 },
  { x: -8, y: 86, size: 6, delay: 55 },
  { x: -84, y: 68, size: 7, delay: 25 },
  { x: -124, y: 18, size: 5, delay: 70 },
];

type StudioTabId = 'table' | 'cards' | 'frames' | 'lighting_camera';
type PreviewMode = 'table' | 'cards3d';

interface MorphFxState {
  nonce: number;
  kind: 'table' | 'cards' | 'frame' | 'shuffle';
  accent: string;
}

export const ThemeCustomizerStudio: React.FC<{
  compact?: boolean;
}> = ({ compact = false }) => {
  const {
    prefs,
    playerBadges,
    setTableTheme,
    setFrameTheme,
    setCardTheme,
    updateCustomStudio,
    resetCustomization,
    isCosmeticUnlocked,
  } = useTablePrefs();

  const [tab, setTab] = useState<StudioTabId>('table');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('table');
  const [selectedCardId, setSelectedCardId] = useState<string>('st-sa');
  const [flipShowcaseBack, setFlipShowcaseBack] = useState<boolean>(false);
  const [storeHint, setStoreHint] = useState<string | null>(null);
  const [morphFx, setMorphFx] = useState<MorphFxState | null>(null);
  const [previewProgress, setPreviewProgress] = useState<number>(0.84);
  const stageTiltRef = useRef<HTMLDivElement | null>(null);
  const morphTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPreviewProgress((prev) => (prev <= 0.16 ? 0.96 : Number((prev - 0.04).toFixed(2))));
    }, 300);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (morphTimerRef.current !== null) window.clearTimeout(morphTimerRef.current);
    };
  }, []);

  const triggerInstant3DMorph = useCallback((kind: MorphFxState['kind'], accent: string) => {
    if (!isVisual3DFxEnabled()) return;
    if (morphTimerRef.current !== null) window.clearTimeout(morphTimerRef.current);
    setMorphFx({ nonce: Date.now() + Math.random(), kind, accent });
    morphTimerRef.current = window.setTimeout(() => {
      morphTimerRef.current = null;
      setMorphFx(null);
    }, 760);
  }, []);

  const handlePreviewPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || !stageTiltRef.current) return;
    const rect = stageTiltRef.current.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const rx = (0.5 - py) * 10;
    const ry = (px - 0.5) * 12;
    stageTiltRef.current.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    stageTiltRef.current.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    stageTiltRef.current.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    stageTiltRef.current.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
  }, []);

  const handlePreviewPointerLeave = useCallback(() => {
    if (!stageTiltRef.current) return;
    stageTiltRef.current.style.setProperty('--rx', '0deg');
    stageTiltRef.current.style.setProperty('--ry', '0deg');
  }, []);

  const activeAccent = useMemo(() => {
    if (prefs.useCustomFelt) return prefs.customFeltAccent;
    return TABLE_THEMES.find((t) => t.id === prefs.tableTheme)?.accentHex ?? '#F3CB6E';
  }, [prefs.useCustomFelt, prefs.customFeltAccent, prefs.tableTheme]);

  const activeTableLabel = useMemo(() => {
    if (prefs.useCustomFelt) return 'لون طاولة مخصّص';
    return TABLE_THEMES.find((t) => t.id === prefs.tableTheme)?.label ?? 'الزمرد الملكي';
  }, [prefs.useCustomFelt, prefs.tableTheme]);

  const activePatternLabel =
    FELT_PATTERNS.find((p) => p.id === prefs.feltPattern)?.label ?? 'لبّاد ناعم';
  const activeLightingLabel =
    TABLE_LIGHTING_PRESETS.find((l) => l.id === prefs.tableLighting)?.label ?? 'إضاءة متوازنة';
  const activeCameraLabel =
    CAMERA_3D_MODES.find((c) => c.id === prefs.cameraMode)?.label ?? 'علوي مسطّح';

  const handleRandomize = useCallback(() => {
    const feltPalette =
      CUSTOM_FELT_PALETTES[Math.floor(Math.random() * CUSTOM_FELT_PALETTES.length)];
    const cardPalette =
      CUSTOM_CARD_PALETTES[Math.floor(Math.random() * CUSTOM_CARD_PALETTES.length)];
    const feltPattern = FELT_PATTERNS[Math.floor(Math.random() * FELT_PATTERNS.length)].id;
    const rimFinish = RIM_FINISHES[Math.floor(Math.random() * RIM_FINISHES.length)].id;
    const cardPattern = CARD_PATTERNS[Math.floor(Math.random() * CARD_PATTERNS.length)].id;
    const cardFaceStyle =
      CARD_FACE_STYLES[Math.floor(Math.random() * CARD_FACE_STYLES.length)].id;
    const cardCornerStyle =
      CARD_CORNER_STYLES[Math.floor(Math.random() * CARD_CORNER_STYLES.length)].id;
    const cardDepthFinish =
      CARD_DEPTH_FINISHES[Math.floor(Math.random() * CARD_DEPTH_FINISHES.length)].id;
    const tableLighting =
      TABLE_LIGHTING_PRESETS[Math.floor(Math.random() * TABLE_LIGHTING_PRESETS.length)].id;

    setStoreHint(null);
    updateCustomStudio({
      useCustomFelt: true,
      customFeltPrimary: feltPalette.primary,
      customFeltSecondary: feltPalette.secondary,
      customFeltAccent: feltPalette.accent,
      feltPattern,
      rimFinish,
      useCustomCardColors: true,
      customCardPrimary: cardPalette.primary,
      customCardAccent: cardPalette.accent,
      cardPattern,
      cardFaceStyle,
      cardCornerStyle,
      cardDepthFinish,
      tableLighting,
    });
    triggerInstant3DMorph('shuffle', feltPalette.accent);
  }, [triggerInstant3DMorph, updateCustomStudio]);

  const handleReset = useCallback(() => {
    setStoreHint(null);
    resetCustomization();
    triggerInstant3DMorph('table', '#F3CB6E');
  }, [resetCustomization, triggerInstant3DMorph]);

  const previewBadges =
    playerBadges.length > 0 ? playerBadges : ['قاهر الزمن', 'متفوق الذكاء', 'بطل تحدي اليوم'];

  const morphClass = morphFx ? 'studio-3d-table-morph' : '';
  const shouldFlipCards =
    morphFx && (morphFx.kind === 'cards' || morphFx.kind === 'shuffle');

  return (
    <div className="space-y-4">
      {/* Toolbar: Preview Mode + Randomize + Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1 p-1 pro-panel-recessed rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setPreviewMode('table')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all whitespace-nowrap ${
              previewMode === 'table'
                ? 'pro-indigo-tab'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            معاينة الطاولة
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewMode('cards3d');
              triggerInstant3DMorph('cards', activeAccent);
            }}
            className={`px-3 py-1.5 rounded-lg font-bold transition-all whitespace-nowrap ${
              previewMode === 'cards3d'
                ? 'pro-indigo-tab'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            استعراض الأوراق ٣D
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleRandomize}
            className="pro-gold-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>تنسيق عشوائي ٣D</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="استعادة المظهر الافتراضي"
            className="pro-gunmetal-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">افتراضي</span>
          </button>
        </div>
      </div>

      {storeHint && (
        <div className="bg-amber-950/55 border border-[#D9A441]/55 rounded-xl px-4 py-2.5 text-xs font-bold text-[#FDE68A] flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 shrink-0 text-[#F3CB6E]" />
          <span>{storeHint}</span>
        </div>
      )}

      {/* Live 3D Interactive Stage Preview */}
      <div className="live-3d-camera-stage py-1" data-camera-mode={prefs.cameraMode}>
        <div
          ref={stageTiltRef}
          onPointerMove={handlePreviewPointerMove}
          onPointerLeave={handlePreviewPointerLeave}
          className="pro-table-bevel relative rounded-3xl"
          style={{
            perspective: '1150px',
            transformStyle: 'preserve-3d',
            transform: 'perspective(1150px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))',
            transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div
            key={morphFx?.nonce ?? 'static'}
            data-table-theme={prefs.tableTheme}
            data-custom-felt={prefs.useCustomFelt ? 'on' : 'off'}
            data-felt-pattern={prefs.feltPattern}
            data-rim-finish={prefs.rimFinish}
            data-table-lighting={prefs.tableLighting}
            data-spotlight-focus={prefs.spotlightFocus ? 'on' : 'off'}
            className={`felt-surface wood-rim live-lighting-stage rounded-[1.25rem] border border-white/15 ${
              compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'
            } space-y-3 relative overflow-hidden ${morphClass}`}
          >
          {/* Dynamic Sheen Sweep & 3D Shockwave Burst on Every Change */}
          {morphFx && (
            <>
              <span
                aria-hidden="true"
                className="studio-3d-sheen-sweep pointer-events-none absolute inset-y-0 -inset-x-1/4 z-30"
                style={{
                  background: `linear-gradient(105deg, transparent 22%, ${morphFx.accent}52 48%, rgba(255,255,255,0.48) 52%, transparent 78%)`,
                }}
              />
              <span
                aria-hidden="true"
                className="studio-3d-shockwave pointer-events-none absolute left-1/2 top-1/2 w-48 h-48 rounded-full z-20"
                style={{
                  border: `2.5px solid ${morphFx.accent}`,
                  boxShadow: `0 0 28px ${morphFx.accent}88, inset 0 0 22px ${morphFx.accent}44`,
                }}
              />
              {SPARK_OFFSETS.map((sp, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="studio-3d-spark pointer-events-none absolute left-1/2 top-1/2 z-30 rounded-[2px]"
                  style={
                    {
                      width: sp.size,
                      height: sp.size,
                      background: i % 2 === 0 ? '#FFFFFF' : morphFx.accent,
                      boxShadow: `0 0 12px ${morphFx.accent}`,
                      animationDelay: `${sp.delay}ms`,
                      '--sx': `${sp.x}px`,
                      '--sy': `${sp.y}px`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </>
          )}

          {/* Header Summary Strip */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-50/90 border-b border-white/12 pb-2">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-[#FDE68A]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>معاينة ٣D فورية</span>
            </span>
            <span className="text-white/80 font-semibold truncate max-w-full">
              {activeTableLabel} · {activePatternLabel} · {activeLightingLabel} · {activeCameraLabel}
            </span>
          </div>

          {previewMode === 'table' ? (
            <div className="relative z-10 flex flex-col items-center gap-2.5 py-1">
              {/* Top Opponent Seat + Face-down Mini Hand */}
              <div className="flex items-center justify-center gap-3">
                <PlayerSeatFrame
                  name="الخصم"
                  isTurn={false}
                  avatar="bot"
                  compact
                  showAchievements={false}
                />
                <div className="flex items-center -space-x-2.5 space-x-reverse">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className={shouldFlipCards ? 'studio-3d-card-flip' : ''}
                      style={shouldFlipCards ? { animationDelay: `${i * 55}ms` } : undefined}
                    >
                      <PlayingCard faceDown size="sm" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Center Trick Zone */}
              <div className="flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-white/14 bg-black/22 shadow-[inset_0_2px_10px_rgba(0,0,0,0.4)]">
                <div className={shouldFlipCards ? 'studio-3d-card-flip' : ''}>
                  <PlayingCard card={{ id: 'pv-qd', suit: 'diamonds', rank: 'Q' }} size="sm" />
                </div>
                <div
                  className={shouldFlipCards ? 'studio-3d-card-flip' : ''}
                  style={shouldFlipCards ? { animationDelay: '70ms' } : undefined}
                >
                  <PlayingCard card={{ id: 'pv-ah', suit: 'hearts', rank: 'A' }} size="sm" highlight />
                </div>
                <div
                  className={shouldFlipCards ? 'studio-3d-card-flip' : ''}
                  style={shouldFlipCards ? { animationDelay: '130ms' } : undefined}
                >
                  <PlayingCard faceDown size="sm" />
                </div>
              </div>

              {/* Player Hand Above Seat Frame */}
              <div className="flex flex-col items-center gap-1.5 pt-0.5">
                <CardHand count={PREVIEW_HAND.length} cardSize="sm" enableDealAnimation={false}>
                  {PREVIEW_HAND.map((card, i) => (
                    <div
                      key={card.id}
                      className={shouldFlipCards ? 'studio-3d-card-flip' : ''}
                      style={shouldFlipCards ? { animationDelay: `${i * 45}ms` } : undefined}
                    >
                      <PlayingCard
                        card={card}
                        size="sm"
                        playable
                        selected={selectedCardId === card.id}
                        onClick={() => setSelectedCardId(card.id)}
                      />
                    </div>
                  ))}
                </CardHand>

                <PlayerSeatFrame
                  name="أنت"
                  isTurn
                  timerProgress={previewProgress}
                  isSelf
                  avatar="player"
                  subText="معاينة الدور"
                  compact
                  achievementsOverride={previewBadges}
                />
              </div>
            </div>
          ) : (
            /* Up-Close 3D Interactive Card Showcase with Flip Toggle */
            <div className="relative z-10 flex flex-col items-center justify-center gap-4 py-4 min-h-[196px]">
              <div className="flex items-center justify-center gap-4 sm:gap-7" style={{ perspective: '950px' }}>
                {SHOWCASE_CARDS.map((card, i) => {
                  const tiltAngle = i === 0 ? '-10deg' : i === 2 ? '10deg' : '0deg';
                  const liftY = i === 1 ? '-10px' : '4px';
                  const isBackDefault = i === 1 ? flipShowcaseBack : !flipShowcaseBack;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setFlipShowcaseBack((v) => !v);
                        triggerInstant3DMorph('cards', activeAccent);
                      }}
                      className={`group relative cursor-pointer focus:outline-none ${
                        shouldFlipCards ? 'studio-3d-card-flip' : ''
                      }`}
                      style={{
                        transform: `translateY(${liftY}) rotateZ(${tiltAngle})`,
                        animationDelay: shouldFlipCards ? `${i * 65}ms` : undefined,
                      }}
                      aria-label="قلب الأوراق للمعاينة ثلاثية الأبعاد"
                    >
                      <div
                        className={`studio-3d-flip-card relative ${
                          isBackDefault ? 'is-flipped' : ''
                        }`}
                      >
                        <div className="studio-3d-flip-face">
                          <PlayingCard card={card} size="lg" highlight={i === 1} />
                        </div>
                        <div className="studio-3d-flip-face studio-3d-flip-face-back absolute inset-0">
                          <PlayingCard faceDown size="lg" />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  setFlipShowcaseBack((v) => !v);
                  triggerInstant3DMorph('cards', activeAccent);
                }}
                className="pro-gunmetal-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5 text-[#F3CB6E]" />
                <span>اقلب الأوراق ٣D</span>
              </button>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Category Studio Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 pro-panel-recessed rounded-xl">
        <button
          type="button"
          onClick={() => setTab('table')}
          className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
            tab === 'table'
              ? 'pro-indigo-tab'
              : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span>رداء الطاولة</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('cards');
            setPreviewMode('cards3d');
          }}
          className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
            tab === 'cards'
              ? 'pro-indigo-tab'
              : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>تصميم الأوراق</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('frames');
            setPreviewMode('table');
          }}
          className={`flex-1 min-w-[100px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
            tab === 'frames'
              ? 'pro-indigo-tab'
              : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <UserRound className="w-3.5 h-3.5" />
          <span>إطار المقعد</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('lighting_camera');
            setPreviewMode('table');
          }}
          className={`flex-1 min-w-[125px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold transition-all whitespace-nowrap ${
            tab === 'lighting_camera'
              ? 'pro-indigo-tab'
              : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
          <span>الإضاءة والكاميرا ٣D</span>
        </button>
      </div>

      {/* TAB 1: TABLE FELT, CUSTOM COLORS, WEAVE PATTERN & RIM FINISH */}
      {tab === 'table' && (
        <div className="space-y-4">
          {/* Quick Custom Color Palettes (Free & Instant) */}
          <div className="pro-panel rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  تلوين حر لرداء الطاولة
                </h3>
                <p className="text-[11px] text-zinc-400">
                  اختر لوحة لونية جاهزة أو خصّص ألوان القماش والإضاءة بحرية كاملة.
                </p>
              </div>
              <span className="text-[11px] font-bold text-emerald-300">مجاني وفوري</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CUSTOM_FELT_PALETTES.map((pal) => {
                const active =
                  prefs.useCustomFelt &&
                  prefs.customFeltPrimary.toLowerCase() === pal.primary.toLowerCase() &&
                  prefs.customFeltSecondary.toLowerCase() === pal.secondary.toLowerCase();
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => {
                      setStoreHint(null);
                      updateCustomStudio({
                        useCustomFelt: true,
                        customFeltPrimary: pal.primary,
                        customFeltSecondary: pal.secondary,
                        customFeltAccent: pal.accent,
                      });
                      triggerInstant3DMorph('table', pal.accent);
                    }}
                    className={`ui-3d-nav-item flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A]'
                        : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-lg border border-white/25 shrink-0 shadow-inner"
                      style={{
                        background: `radial-gradient(circle at 35% 35%, ${pal.secondary}, ${pal.primary})`,
                      }}
                    />
                    <span className="truncate text-[11px]">{pal.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Free RGB Color Pickers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-white/[0.07]">
              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121317] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer hover:border-[#E5B44D]/50 transition-colors">
                <span>اللون الأساسي</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-400 uppercase" dir="ltr">
                    {prefs.customFeltPrimary}
                  </span>
                  <input
                    type="color"
                    value={prefs.customFeltPrimary}
                    onChange={(e) => {
                      updateCustomStudio({ useCustomFelt: true, customFeltPrimary: e.target.value });
                      triggerInstant3DMorph('table', prefs.customFeltAccent);
                    }}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121317] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer hover:border-[#E5B44D]/50 transition-colors">
                <span>إضاءة الوسط</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-400 uppercase" dir="ltr">
                    {prefs.customFeltSecondary}
                  </span>
                  <input
                    type="color"
                    value={prefs.customFeltSecondary}
                    onChange={(e) => {
                      updateCustomStudio({
                        useCustomFelt: true,
                        customFeltSecondary: e.target.value,
                      });
                      triggerInstant3DMorph('table', prefs.customFeltAccent);
                    }}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121317] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer hover:border-[#E5B44D]/50 transition-colors">
                <span>بريق الإطار</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-400 uppercase" dir="ltr">
                    {prefs.customFeltAccent}
                  </span>
                  <input
                    type="color"
                    value={prefs.customFeltAccent}
                    onChange={(e) => {
                      updateCustomStudio({ useCustomFelt: true, customFeltAccent: e.target.value });
                      triggerInstant3DMorph('table', e.target.value);
                    }}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Felt Weave Pattern & Rim Material */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-extrabold text-white">نقشة ونسيج الرداء</p>
              <div className="grid grid-cols-2 gap-2">
                {FELT_PATTERNS.map((pat) => {
                  const active = prefs.feltPattern === pat.id;
                  return (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => {
                        updateCustomStudio({ feltPattern: pat.id });
                        triggerInstant3DMorph('table', activeAccent);
                      }}
                      className={`ui-3d-nav-item text-right px-2.5 py-2 rounded-lg border text-xs transition-all ${
                        active
                          ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A] font-extrabold'
                          : 'bg-[#14161B] border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/25 font-semibold'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate">{pat.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-extrabold text-white">خامة حافة الطاولة</p>
              <div className="grid grid-cols-2 gap-2">
                {RIM_FINISHES.map((rim) => {
                  const active = prefs.rimFinish === rim.id;
                  return (
                    <button
                      key={rim.id}
                      type="button"
                      onClick={() => {
                        updateCustomStudio({ rimFinish: rim.id });
                        triggerInstant3DMorph('table', rim.swatchPrimary ?? activeAccent);
                      }}
                      className={`ui-3d-nav-item flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs transition-all ${
                        active
                          ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A] font-extrabold'
                          : 'bg-[#14161B] border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/25 font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${rim.swatchPrimary}, ${rim.swatchSecondary})`,
                          }}
                        />
                        <span className="truncate">{rim.label}</span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Preset Classic & VIP Store Tables */}
          <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
            <p className="text-xs font-extrabold text-white">الطرازات الجاهزة والملكية</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {TABLE_THEMES.map((opt) => {
                const active = !prefs.useCustomFelt && prefs.tableTheme === opt.id;
                const unlocked = isCosmeticUnlocked(opt.unlockKey, opt.costTokens);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (!unlocked) {
                        setStoreHint(
                          `طراز «${opt.label}» متاح للشراء في متجر التوكنز مقابل ${toArabicDigits(opt.costTokens)} توكن.`
                        );
                        return;
                      }
                      setStoreHint(null);
                      setTableTheme(opt.id);
                      triggerInstant3DMorph('table', opt.accentHex);
                    }}
                    className={`ui-3d-nav-item flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A]'
                        : unlocked
                          ? 'bg-[#14161B] border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/25'
                          : 'bg-[#14161B]/60 border-white/[0.06] text-zinc-400 hover:border-[#D9A441]/35'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-5 h-5 rounded-md border border-white/25 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${opt.swatchSecondary}, ${opt.swatchPrimary})`,
                        }}
                      />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {active ? (
                      <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />
                    ) : !unlocked ? (
                      <span className="text-[10px] text-amber-300 font-mono tabular-nums shrink-0">
                        {toArabicDigits(opt.costTokens)}
                      </span>
                    ) : opt.costTokens === 0 ? (
                      <span className="text-[10px] text-emerald-400 shrink-0">مجاني</span>
                    ) : (
                      <span className="text-[10px] text-zinc-400 shrink-0">مملوك</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CARD BACK DESIGN, COLORS & FACE FINISH */}
      {tab === 'cards' && (
        <div className="space-y-4">
          {/* Card Back Geometric Pattern (10 Live Mini Previews) */}
          <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-white">زخرفة وتصميم ظهر الورق (١٠ تصاميم ٣D)</p>
              <span className="text-[10px] font-bold text-[#F3CB6E]">معاينة فورية</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {CARD_PATTERNS.map((pat) => {
                const active = prefs.cardPattern === pat.id;
                return (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => {
                      updateCustomStudio({ cardPattern: pat.id });
                      triggerInstant3DMorph('cards', activeAccent);
                    }}
                    className={`ui-3d-nav-item flex items-center gap-2.5 text-right px-2.5 py-2 rounded-xl border text-xs transition-all ${
                      active
                        ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A] font-extrabold'
                        : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25 font-semibold'
                    }`}
                  >
                    <div className="shrink-0 pointer-events-none">
                      <PlayingCard faceDown size="sm" patternOverride={pat.id} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate">{pat.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />}
                      </div>
                      <p className="text-[10px] text-zinc-400 font-normal mt-0.5 line-clamp-2 leading-snug">
                        {pat.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Card Back Colors + Quick Swatches */}
          <div className="pro-panel rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-white">تلوين حر لظهر الأوراق</p>
              <span className="text-[11px] font-bold text-emerald-300">مجاني وفوري</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CUSTOM_CARD_PALETTES.map((pal) => {
                const active =
                  prefs.useCustomCardColors &&
                  prefs.customCardPrimary.toLowerCase() === pal.primary.toLowerCase() &&
                  prefs.customCardAccent.toLowerCase() === pal.accent.toLowerCase();
                return (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => {
                      updateCustomStudio({
                        useCustomCardColors: true,
                        customCardPrimary: pal.primary,
                        customCardAccent: pal.accent,
                      });
                      triggerInstant3DMorph('cards', pal.accent);
                    }}
                    className={`ui-3d-nav-item flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                      active
                        ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A]'
                        : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-4 h-6 rounded-sm border shrink-0"
                      style={{
                        background: `linear-gradient(145deg, ${pal.primary}, ${pal.secondary})`,
                        borderColor: pal.accent,
                      }}
                    />
                    <span className="truncate text-[11px]">{pal.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-white/[0.07]">
              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121317] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer hover:border-[#E5B44D]/50 transition-colors">
                <span>لون ظهر الورق</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-400 uppercase" dir="ltr">
                    {prefs.customCardPrimary}
                  </span>
                  <input
                    type="color"
                    value={prefs.customCardPrimary}
                    onChange={(e) => {
                      updateCustomStudio({
                        useCustomCardColors: true,
                        customCardPrimary: e.target.value,
                      });
                      triggerInstant3DMorph('cards', prefs.customCardAccent);
                    }}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>

              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#121317] border border-white/[0.08] text-xs font-semibold text-zinc-200 cursor-pointer hover:border-[#E5B44D]/50 transition-colors">
                <span>لون النقشة والإطار</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-400 uppercase" dir="ltr">
                    {prefs.customCardAccent}
                  </span>
                  <input
                    type="color"
                    value={prefs.customCardAccent}
                    onChange={(e) => {
                      updateCustomStudio({
                        useCustomCardColors: true,
                        customCardAccent: e.target.value,
                      });
                      triggerInstant3DMorph('cards', e.target.value);
                    }}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
              </label>
            </div>
          </div>

          {/* Preset Decks & Front Face Finish */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-extrabold text-white">الأطقم الجاهزة</p>
              <div className="grid grid-cols-2 gap-2">
                {CARD_THEMES.map((opt) => {
                  const active = !prefs.useCustomCardColors && prefs.cardTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCardTheme(opt.id);
                        triggerInstant3DMorph('cards', opt.accentHex);
                      }}
                      className={`ui-3d-nav-item flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-bold transition-all ${
                        active
                          ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A]'
                          : 'bg-[#14161B] border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/25'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className="w-3.5 h-5 rounded-[3px] border shrink-0"
                          style={{
                            backgroundColor: opt.swatchPrimary,
                            borderColor: opt.swatchSecondary,
                          }}
                        />
                        <span className="truncate text-[11px]">{opt.label}</span>
                      </span>
                      {active && <Check className="w-3 h-3 text-[#F3CB6E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-extrabold text-white">لون وملمس وجه الورق (٨ وجوه ٣D)</p>
              <div className="grid grid-cols-1 gap-2 max-h-[340px] overflow-y-auto pl-0.5">
                {CARD_FACE_STYLES.map((face) => {
                  const active = prefs.cardFaceStyle === face.id;
                  return (
                    <button
                      key={face.id}
                      type="button"
                      onClick={() => {
                        updateCustomStudio({ cardFaceStyle: face.id });
                        triggerInstant3DMorph('cards', activeAccent);
                      }}
                      className={`ui-3d-nav-item flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg border text-xs transition-all ${
                        active
                          ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A] font-extrabold'
                          : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25 font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 text-right">
                        <span className="shrink-0 pointer-events-none">
                          <PlayingCard
                            card={{ id: `pv-f-${face.id}`, suit: 'hearts', rank: 'A' }}
                            size="sm"
                            faceStyleOverride={face.id}
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate">{face.label}</span>
                          <span className="block text-[10px] font-normal text-zinc-400 truncate">
                            {face.description}
                          </span>
                        </span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3D Depth Finish & Corner Readability Style */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-extrabold text-white">الملمس والعمق ثلاثي الأبعاد</p>
              <div className="grid grid-cols-2 gap-2">
                {CARD_DEPTH_FINISHES.map((fin) => {
                  const active = prefs.cardDepthFinish === fin.id;
                  return (
                    <button
                      key={fin.id}
                      type="button"
                      onClick={() => {
                        updateCustomStudio({ cardDepthFinish: fin.id });
                        triggerInstant3DMorph('cards', activeAccent);
                      }}
                      className={`ui-3d-nav-item flex items-center gap-2 text-right px-2.5 py-2 rounded-xl border text-xs transition-all ${
                        active
                          ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A] font-extrabold'
                          : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25 font-semibold'
                      }`}
                    >
                      <span className="shrink-0 pointer-events-none">
                        <PlayingCard faceDown size="sm" depthFinishOverride={fin.id} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-1">
                          <span className="truncate text-[11px]">{fin.label}</span>
                          {active && <Check className="w-3 h-3 text-[#F3CB6E] shrink-0" />}
                        </span>
                        <span className="block text-[9.5px] font-normal text-zinc-400 line-clamp-2 leading-snug mt-0.5">
                          {fin.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-extrabold text-white">نمط الأرقام والزوايا</p>
              <div className="grid grid-cols-1 gap-2">
                {CARD_CORNER_STYLES.map((cor) => {
                  const active = prefs.cardCornerStyle === cor.id;
                  return (
                    <button
                      key={cor.id}
                      type="button"
                      onClick={() => {
                        updateCustomStudio({ cardCornerStyle: cor.id });
                        triggerInstant3DMorph('cards', activeAccent);
                      }}
                      className={`ui-3d-nav-item flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border text-xs transition-all ${
                        active
                          ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A] font-extrabold'
                          : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25 font-semibold'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0 text-right">
                        <span className="shrink-0 pointer-events-none">
                          <PlayingCard
                            card={{ id: `pv-c-${cor.id}`, suit: 'spades', rank: 'K' }}
                            size="sm"
                            cornerStyleOverride={cor.id}
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate">{cor.label}</span>
                          <span className="block text-[10px] font-normal text-zinc-400 truncate">
                            {cor.description}
                          </span>
                        </span>
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SEAT & AVATAR FRAMES */}
      {tab === 'frames' && (
        <div className="pro-panel rounded-xl p-3.5 space-y-2.5">
          <p className="text-xs font-extrabold text-white">إطار الصورة والمقعد</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {FRAME_THEMES.map((opt) => {
              const active = prefs.frameTheme === opt.id;
              const unlocked = isCosmeticUnlocked(opt.unlockKey, opt.costTokens);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (!unlocked) {
                      setStoreHint(
                        `إطار «${opt.label}» متاح للشراء في متجر التوكنز مقابل ${toArabicDigits(opt.costTokens)} توكن.`
                      );
                      return;
                    }
                    setStoreHint(null);
                    setFrameTheme(opt.id);
                    triggerInstant3DMorph('frame', opt.accentHex);
                  }}
                  className={`ui-3d-nav-item flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                    active
                      ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A]'
                      : unlocked
                        ? 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25'
                        : 'bg-[#14161B]/60 border-white/[0.06] text-zinc-400 hover:border-[#D9A441]/35'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="w-5 h-5 rounded-full border-2 shrink-0"
                      style={{
                        borderColor: opt.swatchPrimary,
                        backgroundColor: opt.swatchSecondary,
                      }}
                    />
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {active ? (
                    <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />
                  ) : !unlocked ? (
                    <span className="text-[10px] text-amber-300 font-mono tabular-nums shrink-0">
                      {toArabicDigits(opt.costTokens)}
                    </span>
                  ) : opt.costTokens === 0 ? (
                    <span className="text-[10px] text-emerald-400 shrink-0">مجاني</span>
                  ) : (
                    <span className="text-[10px] text-zinc-400 shrink-0">مملوك</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: TABLE LIGHTING & 3D CAMERA MODES */}
      {tab === 'lighting_camera' && (
        <div className="space-y-4">
          {/* Lighting Presets & Intensity */}
          <div className="pro-panel rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Lamp className="w-4 h-4 text-[#F3CB6E]" />
                  <span>إضاءة الطاولة الحية</span>
                </h3>
                <p className="text-[11px] text-zinc-400">
                  اختر أجواء الإضاءة ودرجة السطوع وتوزيع الكشاف المركزي فوراً دون صوت.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateCustomStudio({
                    tableLighting: 'balanced',
                    lightingIntensity: 100,
                    spotlightFocus: true,
                    cameraMode: 'top_flat',
                    cameraTiltStrength: 65,
                  });
                  triggerInstant3DMorph('table', activeAccent);
                }}
                className="text-[11px] font-bold text-zinc-300 hover:text-[#FDE68A] transition-colors"
              >
                إعادة ضبط الإضاءة والكاميرا
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {TABLE_LIGHTING_PRESETS.map((opt) => {
                const active = prefs.tableLighting === opt.id;
                const renderIcon = (id: TableLightingPresetId) => {
                  if (id === 'midnight_noir') return <Moon className="w-3.5 h-3.5 text-indigo-300" />;
                  if (id === 'warm_majlis' || id === 'golden_hour') {
                    return <Lamp className="w-3.5 h-3.5 text-amber-300" />;
                  }
                  if (id === 'royal_spotlight') return <Sparkles className="w-3.5 h-3.5 text-[#FDE68A]" />;
                  return <Sun className="w-3.5 h-3.5 text-sky-200" />;
                };
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setStoreHint(null);
                      updateCustomStudio({ tableLighting: opt.id });
                      triggerInstant3DMorph('table', opt.swatchPrimary ?? activeAccent);
                    }}
                    className={`ui-3d-nav-item flex items-start gap-2.5 px-3 py-2.5 rounded-xl border text-right transition-all ${
                      active
                        ? 'bg-[#D9A441]/18 border-[#F3CB6E] text-[#FDE68A]'
                        : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg border border-white/20 shrink-0 flex items-center justify-center shadow-inner"
                      style={{
                        background: `radial-gradient(circle at 35% 30%, ${opt.swatchPrimary}, ${opt.swatchSecondary})`,
                      }}
                    >
                      {renderIcon(opt.id)}
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-center justify-between gap-1 text-xs font-extrabold">
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />}
                      </span>
                      <span className="block text-[10px] text-zinc-400 leading-snug">
                        {opt.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.07]">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-zinc-200">
                  <span>شدة السطوع</span>
                  <span className="font-mono text-[#F3CB6E] tabular-nums">
                    {toArabicDigits(prefs.lightingIntensity)}٪
                  </span>
                </div>
                <input
                  type="range"
                  min={65}
                  max={135}
                  step={5}
                  value={prefs.lightingIntensity}
                  onChange={(e) =>
                    updateCustomStudio({ lightingIntensity: Number(e.target.value) })
                  }
                  className="w-full accent-[#E5B44D] cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => updateCustomStudio({ spotlightFocus: !prefs.spotlightFocus })}
                aria-pressed={prefs.spotlightFocus}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                  prefs.spotlightFocus
                    ? 'bg-amber-500/15 border-[#E5B44D]/60 text-[#FDE68A]'
                    : 'bg-[#121317] border-white/[0.08] text-zinc-300 hover:border-white/25'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F3CB6E]" />
                  <span>تركيز الكشاف المركزي</span>
                </span>
                <span className="text-[11px] font-extrabold">
                  {prefs.spotlightFocus ? 'مفعّل' : 'متساوي'}
                </span>
              </button>
            </div>
          </div>

          {/* 3D Camera Modes & Tilt Depth */}
          <div className="pro-panel rounded-xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-sky-300" />
                  <span>وضع الكاميرا ثلاثية الأبعاد أثناء اللعب الحي</span>
                </h3>
                <p className="text-[11px] text-zinc-400">
                  يُطبَّق فوراً على جميع الطاولات الحية، ويمكنك تبديله أيضاً من شريط التحكم السريع داخل اللعبة.
                </p>
              </div>
              <span className="text-[11px] font-bold text-sky-300">{activeCameraLabel}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {CAMERA_3D_MODES.map((mode) => {
                const active = prefs.cameraMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setStoreHint(null);
                      updateCustomStudio({ cameraMode: mode.id });
                    }}
                    className={`ui-3d-nav-item flex items-start gap-2.5 px-3 py-2.5 rounded-xl border text-right transition-all ${
                      active
                        ? 'bg-sky-500/15 border-sky-400/70 text-sky-100'
                        : 'bg-[#14161B] border-white/[0.08] text-zinc-200 hover:border-white/25'
                    }`}
                  >
                    <span className="w-8 h-8 rounded-lg bg-[#0D1017] border border-white/15 shrink-0 flex items-center justify-center">
                      <Video
                        className={`w-4 h-4 ${active ? 'text-sky-300' : 'text-zinc-400'}`}
                      />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="flex items-center justify-between gap-1 text-xs font-extrabold">
                        <span className="truncate">{mode.label}</span>
                        {active && <Check className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
                      </span>
                      <span className="block text-[10px] text-zinc-400 leading-snug">
                        {mode.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-200">
                <span>عمق زاوية الكاميرا (شدة الميلان ٣D)</span>
                <span className="font-mono text-sky-300 tabular-nums">
                  {toArabicDigits(prefs.cameraTiltStrength)}٪
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={prefs.cameraTiltStrength}
                onChange={(e) =>
                  updateCustomStudio({ cameraTiltStrength: Number(e.target.value) })
                }
                disabled={prefs.cameraMode === 'top_flat'}
                className="w-full accent-sky-400 cursor-pointer disabled:opacity-45"
              />
              {prefs.cameraMode === 'top_flat' && (
                <p className="text-[10px] text-zinc-400">
                  اختر وضع كاميرا ثلاثي الأبعاد لتعديل شدة العمق والميلان.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
