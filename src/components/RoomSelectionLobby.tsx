import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Palette,
  Play,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  CARD_THEMES,
  FRAME_THEMES,
  TABLE_THEMES,
  useTablePrefs,
} from '../contexts/TablePrefsContext';
import { PlayerSeatFrame } from '../games/cards/CardTableHUD';
import { CardData, CardHand, PlayingCard } from '../games/cards/PlayingCard';
import { CATEGORIES } from '../data/gamesCatalog';
import { GameMeta, GameStats, LaunchMode } from '../types/game';
import { ActiveCompetitiveSession } from '../types/social';
import { getGameRankTier } from '../utils/progression';
import { toArabicDigits } from '../utils/storage';
import { sound } from '../utils/sound';
import { AdvancedAudioControlsPanel } from './AdvancedAudioPanelModal';
import { PlayerAchievements } from './PlayerAchievements';
import { ThemeCustomizerStudio } from './ThemeCustomizerStudio';

export type RoomTierId = 'free' | `stake_${number}` | `custom_${number}`;
export type GamePayoutMode = 'individual4' | 'partnership' | 'duel';

export interface RoomTier {
  id: RoomTierId;
  name: string;
  subtitle: string;
  stake: number;
  /** Net profit (`المربح`) won on victory, NOT including returned stake */
  prize: number;
  /** Total tokens credited back on victory (`stake + prize`) */
  totalReturn: number;
  payoutMode: GamePayoutMode;
  bonusPoints: number;
  multiplier: number;
  accentBorder: string;
  accentBadge: string;
  accentText: string;
  glowBg: string;
}

export const TOKEN_STAKE_TIERS = [
  50,
  100,
  150,
  200,
  250,
  500,
  1000,
  1500,
  2000,
  2500,
  5000,
  10000,
  15000,
  25000,
  50000,
  100000,
  250000,
  500000,
  1000000,
] as const;

export function formatTokensAr(n: number): string {
  return toArabicDigits(Math.round(n).toLocaleString('en-US').replace(/,/g, '،'));
}

export function getAllowedPayoutModes(game: GameMeta): GamePayoutMode[] {
  const dualIds = new Set(['trix', 'trix-complex', 'arbaameya', 'jackaroo', 'banakil', 'concan', 'bint-al-sbeet']);
  if (dualIds.has(game.id)) {
    if (game.id === 'banakil' || game.id === 'concan') {
      return ['partnership', 'duel'];
    }
    return ['individual4', 'partnership'];
  }
  const label = game.playersLabel;
  if (label.includes('لاعبان') || label.includes('ضد AI')) {
    return ['duel'];
  }
  if (label.includes('شراكة') || label.includes('فريقان')) {
    return ['partnership'];
  }
  if (label.includes('٤')) {
    return ['individual4'];
  }
  return ['duel'];
}

export function getDefaultPayoutMode(game: GameMeta): GamePayoutMode {
  return getAllowedPayoutModes(game)[0];
}

export function getPayoutLabel(mode: GamePayoutMode): {
  short: string;
  formula: string;
} {
  switch (mode) {
    case 'individual4':
      return {
        short: 'فردي (٤ لاعبين)',
        formula: 'المربح = ٣ أضعاف الرهان (×٣)',
      };
    case 'partnership':
      return {
        short: 'شراكة (فريقان)',
        formula: 'المربح = (الرهان × ٣) ÷ ٢ لكل شريك',
      };
    case 'duel':
      return {
        short: 'ثنائي (لاعب ضد لاعب)',
        formula: 'المربح بالمثل (×١)',
      };
  }
}

export function calculateRoomProfit(stake: number, mode: GamePayoutMode): number {
  if (stake <= 0) return 15;
  switch (mode) {
    case 'individual4':
      return stake * 3;
    case 'partnership':
      return Math.floor((stake * 3) / 2);
    case 'duel':
      return stake;
  }
}

function getTierVisualMeta(stake: number): {
  name: string;
  multiplier: number;
  bonusPoints: number;
  accentBorder: string;
  accentBadge: string;
  accentText: string;
  glowBg: string;
} {
  if (stake <= 0) {
    return {
      name: 'طاولة التدريب',
      multiplier: 1,
      bonusPoints: 50,
      accentBorder: 'border-emerald-400/35 hover:border-emerald-400/75',
      accentBadge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
      accentText: 'text-emerald-300',
      glowBg: 'from-emerald-950/35 via-[#1C1E23] to-[#131418]',
    };
  }
  if (stake <= 250) {
    return {
      name: `طاولة ${formatTokensAr(stake)}`,
      multiplier: 1.5,
      bonusPoints: 100,
      accentBorder: 'border-amber-500/35 hover:border-amber-400/75',
      accentBadge: 'bg-amber-600/20 text-amber-300 border-amber-500/35',
      accentText: 'text-amber-300',
      glowBg: 'from-[#2A2218] via-[#1C1E23] to-[#131418]',
    };
  }
  if (stake <= 2500) {
    return {
      name: `طاولة ${formatTokensAr(stake)}`,
      multiplier: 2,
      bonusPoints: 200,
      accentBorder: 'border-zinc-300/35 hover:border-zinc-200/75',
      accentBadge: 'bg-zinc-400/15 text-zinc-200 border-zinc-300/35',
      accentText: 'text-zinc-100',
      glowBg: 'from-[#262932] via-[#1C1E23] to-[#131418]',
    };
  }
  if (stake <= 50000) {
    return {
      name: `قاعة ${formatTokensAr(stake)}`,
      multiplier: 2.5,
      bonusPoints: 350,
      accentBorder: 'border-indigo-400/40 hover:border-indigo-300/80',
      accentBadge: 'bg-indigo-500/15 text-indigo-200 border-indigo-400/35',
      accentText: 'text-indigo-200',
      glowBg: 'from-[#20203A] via-[#1B1D23] to-[#131418]',
    };
  }
  return {
    name: `VIP ${formatTokensAr(stake)}`,
    multiplier: 3,
    bonusPoints: 600,
    accentBorder: 'border-[#F0C967]/55 hover:border-[#F0C967]',
    accentBadge: 'bg-[#D9A441]/20 text-[#FCE7A2] border-[#F0C967]/45',
    accentText: 'text-[#F3CB6E]',
    glowBg: 'from-[#332713] via-[#1D1B17] to-[#131312]',
  };
}

export function buildRoomTier(stake: number, mode: GamePayoutMode): RoomTier {
  const prize = calculateRoomProfit(stake, mode);
  const meta = getTierVisualMeta(stake);
  const modeInfo = getPayoutLabel(mode);
  return {
    id: stake <= 0 ? 'free' : `stake_${stake}`,
    name: meta.name,
    subtitle: stake <= 0 ? 'دخول مجاني للتدريب بدون مخاطرة' : `${modeInfo.short} · ${modeInfo.formula}`,
    stake,
    prize,
    totalReturn: stake <= 0 ? prize : stake + prize,
    payoutMode: mode,
    bonusPoints: meta.bonusPoints,
    multiplier: meta.multiplier,
    accentBorder: meta.accentBorder,
    accentBadge: meta.accentBadge,
    accentText: meta.accentText,
    glowBg: meta.glowBg,
  };
}

export const ROOM_TIERS: RoomTier[] = [
  buildRoomTier(0, 'duel'),
  ...TOKEN_STAKE_TIERS.map((s) => buildRoomTier(s, 'individual4')),
];

const PREVIEW_HAND: CardData[] = [
  { id: 'pv-10c', suit: 'clubs', rank: '10' },
  { id: 'pv-js', suit: 'spades', rank: 'J' },
  { id: 'pv-kh', suit: 'hearts', rank: 'K' },
  { id: 'pv-as', suit: 'spades', rank: 'A' },
];

export const ThemeCustomizationPanel: React.FC<{
  compact?: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
}> = ({ compact = false, muted, onToggleMute }) => {
  const [panelTab, setPanelTab] = useState<'visual' | 'audio'>('visual');

  return (
    <div className="space-y-4">
      {/* Integrated Visual Studio & Advanced Audio Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 pro-panel-recessed rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setPanelTab('visual')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold whitespace-nowrap shrink-0 transition-all ${
              panelTab === 'visual'
                ? 'pro-gold-btn'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>استوديو الطاولة والأوراق ٣D</span>
          </button>

          <button
            type="button"
            onClick={() => setPanelTab('audio')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold whitespace-nowrap shrink-0 transition-all ${
              panelTab === 'audio'
                ? 'pro-gold-btn'
                : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>الصوت المتقدم (الورق والأوسمة)</span>
          </button>
        </div>
      </div>

      {panelTab === 'audio' ? (
        <AdvancedAudioControlsPanel
          compact={compact}
          muted={muted}
          onToggleMute={onToggleMute}
        />
      ) : (
        <ThemeCustomizerStudio compact={compact} />
      )}
    </div>
  );
};

export const ThemeCustomizerModal: React.FC<{
  open: boolean;
  muted?: boolean;
  onToggleMute?: () => void;
  onClose: () => void;
}> = ({ open, muted, onToggleMute, onClose }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl pro-panel border border-white/15 rounded-2xl p-4 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#D9A441]/15 border border-[#F3CB6E]/45 flex items-center justify-center shrink-0">
              <Palette className="w-5 h-5 text-[#F3CB6E]" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white leading-tight">
                استوديو تخصيص الطاولة والأوراق ٣D
              </h2>
              <p className="text-[11px] text-zinc-400">
                اختر ألوان ونقوش الرداء والأوراق مع معاينة وتأثيرات ثلاثية الأبعاد فورية
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="ui-3d-nav-item min-w-[40px] min-h-[40px] rounded-lg bg-[#14161B] border border-white/10 flex items-center justify-center text-zinc-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ThemeCustomizationPanel compact muted={muted} onToggleMute={onToggleMute} />

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="pro-gold-btn px-6 py-2.5 font-extrabold text-xs sm:text-sm rounded-lg"
          >
            حفظ والعودة للعب
          </button>
        </div>
      </div>
    </div>
  );
};

interface RoomSelectionLobbyProps {
  game: GameMeta;
  coins: number;
  bestScore: number;
  stats?: GameStats;
  gameXp?: number;
  launchMode: LaunchMode;
  activeCompetitive?: ActiveCompetitiveSession | null;
  muted?: boolean;
  onToggleMute?: () => void;
  onSelectRoom: (room: RoomTier) => void;
  onBack: () => void;
}

export const RoomSelectionLobby: React.FC<RoomSelectionLobbyProps> = ({
  game,
  coins,
  bestScore,
  stats,
  gameXp = 0,
  launchMode,
  activeCompetitive,
  muted,
  onToggleMute,
  onSelectRoom,
  onBack,
}) => {
  const [showCustomizer, setShowCustomizer] = useState(false);
  const allowedModes = getAllowedPayoutModes(game);
  const [payoutMode, setPayoutMode] = useState<GamePayoutMode>(() => getDefaultPayoutMode(game));
  useEffect(() => {
    setPayoutMode(getDefaultPayoutMode(game));
  }, [game]);
  const activeMode: GamePayoutMode = allowedModes.includes(payoutMode)
    ? payoutMode
    : allowedModes[0];
  const modeInfo = getPayoutLabel(activeMode);
  const cat = CATEGORIES.find((c) => c.id === game.category);
  const rankTier = getGameRankTier(stats, gameXp);

  const [customStakeInput, setCustomStakeInput] = useState<string>('');
  const [customStakeOwner, setCustomStakeOwner] = useState<'host' | 'club_manager'>('host');
  const parsedCustomStake = useMemo(() => {
    const num = Math.round(Number(customStakeInput.replace(/[^\d]/g, '')));
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.min(10_000_000, num);
  }, [customStakeInput]);
  const customRoomTier: RoomTier | null = parsedCustomStake
    ? {
        ...buildRoomTier(parsedCustomStake, activeMode),
        id: `custom_${parsedCustomStake}`,
        name: `${customStakeOwner === 'club_manager' ? 'طاولة مدير النادي' : 'طاولة مخصصة'} ${formatTokensAr(parsedCustomStake)}`,
        subtitle: `${modeInfo.short} · ${modeInfo.formula}`,
      }
    : null;

  const visibleRooms: RoomTier[] = useMemo(
    () => [
      buildRoomTier(0, activeMode),
      ...TOKEN_STAKE_TIERS.map((stake) => buildRoomTier(stake, activeMode)),
    ],
    [activeMode]
  );

  // Signature 3-card tournament prize tier carousel state (default to first paid tier affordable or 500)
  const paidRooms = useMemo(() => visibleRooms.filter((r) => r.stake > 0), [visibleRooms]);
  const [featuredIndex, setFeaturedIndex] = useState<number>(() => {
    const idx = TOKEN_STAKE_TIERS.indexOf(250);
    return idx >= 0 ? idx : 0;
  });
  const clampedIdx = Math.max(0, Math.min(paidRooms.length - 1, featuredIndex));
  const featuredRoom = paidRooms[clampedIdx] ?? paidRooms[0];
  const prevRoom = paidRooms[(clampedIdx - 1 + paidRooms.length) % paidRooms.length];
  const nextRoom = paidRooms[(clampedIdx + 1) % paidRooms.length];
  const freeRoom = visibleRooms[0];

  const launchModeLabel =
    launchMode === 'daily'
      ? 'تحدي اليوم (+٥٠ توكن إضافية)'
      : launchMode === 'time_challenge'
        ? 'تحدي الزمن السريع (١٠ ثوانٍ للحركة · +٣٥ توكن)'
        : launchMode === 'brain_blitz'
          ? 'تحدي الـ ٦٠ ثانية لألعاب الذكاء والألغاز (نقاط مضاعفة ×٢ · +٤٥ توكن)'
          : launchMode === 'ai_challenge'
            ? 'تحدي الذكاء الاصطناعي (+٤٠ توكن إضافية)'
            : launchMode === 'learning'
              ? 'وضع التعلم وإتقان القواعد'
              : null;

  return (
    <div className="w-full max-w-[1280px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-6">
      {/* Top Bar */}
      <div className="pro-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="pro-gunmetal-btn inline-flex items-center gap-1.5 min-h-[40px] px-3 text-xs font-bold rounded-xl shrink-0"
          >
            <ArrowRight className="w-4 h-4 text-[#F3CB6E]" />
            <span>المكتبة</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-extrabold text-white truncate">
              {game.title}
            </h1>
            <p className="text-xs text-zinc-400 truncate">
              {cat?.shortLabel} · {game.playersLabel}
              {bestScore > 0 ? ` · أعلى نتيجة: ${formatTokensAr(bestScore)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <PlayerAchievements compact showEmptyStarter={false} />

          <div className="pro-panel-recessed flex items-center gap-2 px-3.5 py-2 rounded-full border border-[#D9A441]/35 text-xs sm:text-sm font-bold tabular-nums">
            <Coins className="w-4 h-4 text-[#F3CB6E]" />
            <span className="text-zinc-300">رصيدك:</span>
            <span className="font-mono text-[#F7DC8B]">{formatTokensAr(coins)}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.click();
              setShowCustomizer((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 text-xs font-bold rounded-xl transition-colors ${
              showCustomizer
                ? 'pro-gold-btn'
                : 'pro-gunmetal-btn'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>المظهر والصوت</span>
          </button>
        </div>
      </div>

      {/* Per-Game Mastery Tier & Competitive Context Strip */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
        <div
          className={`${
            activeCompetitive ? 'md:col-span-7' : 'md:col-span-12'
          } pro-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0B1117] border border-white/10 flex items-center justify-center shrink-0">
              <Award className={`w-5 h-5 ${rankTier.textClass}`} />
            </div>
            <div>
              <p className="text-[11px] text-slate-400">مستواك في لعبة {game.title}</p>
              <p className={`font-display text-sm sm:text-base font-extrabold ${rankTier.textClass}`}>
                المستوى: {rankTier.label}
                <span className="text-xs text-slate-400 font-normal mx-2 tabular-nums">
                  ({formatTokensAr(rankTier.xp)} نقطة خبرة)
                </span>
              </p>
            </div>
          </div>

          <div className="flex-1 min-w-[170px] max-w-xs space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>{rankTier.nextLabel ? `التالي: ${rankTier.nextLabel}` : 'أعلى تصنيف مكتمل'}</span>
              <span>{toArabicDigits(rankTier.progressPct)}٪</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#0B1117] overflow-hidden border border-white/8">
              <div
                className={`h-full transition-all duration-300 ${rankTier.barClass}`}
                style={{ width: `${rankTier.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {activeCompetitive && (
          <div className="md:col-span-5 bg-[#D99B26]/12 border border-[#D99B26]/45 rounded-xl px-4 py-3 flex items-center gap-3">
            <Trophy className="w-5 h-5 text-[#F5C542] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#FDE68A] truncate">{activeCompetitive.title}</p>
              <p className="text-[11px] text-slate-200 truncate">{activeCompetitive.subtitle}</p>
            </div>
          </div>
        )}
      </div>

      {launchModeLabel && (
        <div className="bg-[#D99B26]/12 border border-[#D99B26]/40 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-bold text-[#FDE68A]">
          <Flame className="w-4 h-4 text-[#F5C542] shrink-0" />
          <span>الوضع المفعّل: {launchModeLabel}</span>
        </div>
      )}

      {/* Elevated Tournament Prize Tier Spotlight Carousel (Jawaker-inspired, refined luxury) */}
      <section className="pro-panel rounded-2xl p-4 sm:p-6 space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-[#D9A441]/10 to-transparent"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 relative z-10">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
              اختر قاعة {game.title} وقيمة الجائزة
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              {modeInfo.short} · <strong className="text-[#F3CB6E]">{modeInfo.formula}</strong>
            </p>
          </div>

          {allowedModes.length > 1 && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl pro-panel-recessed text-xs">
              {allowedModes.map((m) => {
                const info = getPayoutLabel(m);
                const active = m === activeMode;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      sound.tabSlide();
                      setPayoutMode(m);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg font-bold whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'pro-indigo-tab'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {info.short}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Dual Primary Action Buttons (Signature Emerald + Gunmetal) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto relative z-10">
          <button
            type="button"
            disabled={coins < featuredRoom.stake}
            onClick={() => {
              sound.click();
              onSelectRoom(featuredRoom);
            }}
            className={`h-12 px-5 rounded-xl font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap ${
              coins >= featuredRoom.stake
                ? 'pro-emerald-btn'
                : 'bg-white/5 border border-white/10 text-zinc-500 cursor-not-allowed'
            }`}
          >
            <Trophy className="w-5 h-5 text-[#FDE68A] shrink-0" />
            <span>
              {coins >= featuredRoom.stake
                ? `دخول قاعة ${formatTokensAr(featuredRoom.stake)}`
                : 'الرصيد غير كافٍ لهذه القاعة'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              sound.click();
              onSelectRoom(freeRoom);
            }}
            className="pro-gunmetal-btn h-12 px-5 rounded-xl font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span className="w-6 h-6 rounded-full bg-[#1C9E51] text-white flex items-center justify-center shrink-0">
              <Play className="w-3.5 h-3.5 fill-current -mr-0.5" />
            </span>
            <span>لعبة ودية مجانية</span>
          </button>
        </div>

        {/* 3-Card Elevated Prize Carousel */}
        <div className="relative flex items-center justify-center gap-2 sm:gap-4 pt-6 pb-2 z-10">
          <button
            type="button"
            aria-label="القاعة السابقة"
            onClick={() => {
              sound.tabSlide();
              setFeaturedIndex((i) => (i - 1 + paidRooms.length) % paidRooms.length);
            }}
            className="w-10 h-10 rounded-full pro-gunmetal-btn flex items-center justify-center shrink-0 text-white"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Right (Previous) Recessed Card */}
          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setFeaturedIndex((clampedIdx - 1 + paidRooms.length) % paidRooms.length);
            }}
            className="hidden sm:flex flex-col items-center justify-center gap-1 w-40 md:w-48 h-36 rounded-2xl bg-[#16171C]/80 border border-white/[0.08] opacity-55 hover:opacity-85 scale-90 transition-all p-3 tabular-nums"
          >
            <span className="text-xs text-zinc-400 font-bold">الجائزة</span>
            <span className="font-mono text-lg font-extrabold text-zinc-200">
              {formatTokensAr(prevRoom.prize)}
            </span>
            <span className="text-[11px] text-zinc-400">
              الرسوم: {formatTokensAr(prevRoom.stake)}
            </span>
          </button>

          {/* Center Elevated Highlighted Prize Card */}
          <div
            className={`relative w-full max-w-[270px] sm:max-w-[300px] rounded-2xl px-5 pt-10 pb-5 text-center space-y-2.5 tabular-nums transition-all ${
              featuredRoom.stake >= 100000 ? 'pro-carousel-active-gold' : 'pro-carousel-active'
            }`}
          >
            {/* Gleaming Trophy Perched on Top Edge */}
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 w-14 h-14 rounded-full bg-gradient-to-b from-[#FCE7A2] via-[#D9A441] to-[#8C5F12] p-0.5 shadow-[0_8px_22px_rgba(217,164,65,0.45)]">
              <div className="w-full h-full rounded-full bg-[#1C1914] flex items-center justify-center">
                {featuredRoom.stake >= 100000 ? (
                  <Crown className="w-7 h-7 text-[#FCE7A2]" />
                ) : (
                  <Trophy className="w-7 h-7 text-[#F3CB6E]" />
                )}
              </div>
            </div>

            <p className="text-[11px] font-bold text-zinc-400">
              {featuredRoom.name} · نقاط ×{toArabicDigits(featuredRoom.multiplier)}
            </p>

            <div className="flex items-center justify-center gap-2">
              <Coins className="w-5 h-5 text-[#F3CB6E] shrink-0" />
              <span className="font-mono text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {formatTokensAr(featuredRoom.prize)}
              </span>
            </div>

            <p className="text-xs text-emerald-300 font-bold">
              الاسترداد الكلي: {formatTokensAr(featuredRoom.totalReturn)} توكن
            </p>

            <div className="pt-2 border-t border-white/10 flex items-center justify-center gap-1.5 text-xs text-zinc-300">
              <Coins className="w-3.5 h-3.5 text-[#F3CB6E]" />
              <span>الرسوم:</span>
              <span className="font-mono font-extrabold text-[#F7DC8B]">
                {formatTokensAr(featuredRoom.stake)}
              </span>
            </div>
          </div>

          {/* Left (Next) Recessed Card */}
          <button
            type="button"
            onClick={() => {
              sound.tabSlide();
              setFeaturedIndex((clampedIdx + 1) % paidRooms.length);
            }}
            className="hidden sm:flex flex-col items-center justify-center gap-1 w-40 md:w-48 h-36 rounded-2xl bg-[#16171C]/80 border border-white/[0.08] opacity-55 hover:opacity-85 scale-90 transition-all p-3 tabular-nums"
          >
            <span className="text-xs text-zinc-400 font-bold">الجائزة</span>
            <span className="font-mono text-lg font-extrabold text-zinc-200">
              {formatTokensAr(nextRoom.prize)}
            </span>
            <span className="text-[11px] text-zinc-400">
              الرسوم: {formatTokensAr(nextRoom.stake)}
            </span>
          </button>

          <button
            type="button"
            aria-label="القاعة التالية"
            onClick={() => {
              sound.tabSlide();
              setFeaturedIndex((i) => (i + 1) % paidRooms.length);
            }}
            className="w-10 h-10 rounded-full pro-gunmetal-btn flex items-center justify-center shrink-0 text-white"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        </div>

        {/* Formula Quick Reference Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pro-panel-recessed rounded-xl p-2 tabular-nums relative z-10">
          <div className={`px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 ${activeMode === 'individual4' ? 'bg-[#D9A441]/18 border border-[#E5B44D]/45 text-[#FCE7A2]' : 'text-zinc-400'}`}>
            <span className="font-bold">الفردي (٤ لاعبين)</span>
            <span className="font-mono font-bold">الربح ×٣</span>
          </div>
          <div className={`px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 ${activeMode === 'partnership' ? 'bg-[#D9A441]/18 border border-[#E5B44D]/45 text-[#FCE7A2]' : 'text-zinc-400'}`}>
            <span className="font-bold">الشراكة (فريقان)</span>
            <span className="font-mono font-bold">(الرهان × ٣) ÷ ٢</span>
          </div>
          <div className={`px-3 py-1.5 rounded-lg flex items-center justify-between gap-2 ${activeMode === 'duel' ? 'bg-[#D9A441]/18 border border-[#E5B44D]/45 text-[#FCE7A2]' : 'text-zinc-400'}`}>
            <span className="font-bold">الثنائي (لاعب ضد لاعب)</span>
            <span className="font-mono font-bold">المربح بالمثل ×١</span>
          </div>
        </div>
      </section>

      {/* Full Room Tiers Grid Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
            جميع القاعات وقيم التوكنز (٥٠ حتى ١٬٠٠٠٬٠٠٠)
          </h3>
          <span className="text-xs text-zinc-400 tabular-nums">
            {toArabicDigits(visibleRooms.length)} قاعة متاحة
          </span>
        </div>

        {/* Custom Stake Creator (Host or Club Manager) */}
        <div className="pro-panel rounded-xl p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
              <Coins className="w-4 h-4 text-[#E9AE3B] shrink-0" />
              <span>قيمة رهان مخصصة (يحددها منشئ اللعبة أو مدير النادي)</span>
            </div>
            <p className="text-[11px] text-slate-400">
              أدخل أي رقم توكنز حتى ١٠,٠٠٠,٠٠٠ وسيُحسب صافي الربح والاسترداد فوراً حسب نوع اللعبة ({modeInfo.formula}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              aria-label="صفة محدد القيمة"
              value={customStakeOwner}
              onChange={(e) => setCustomStakeOwner(e.target.value as 'host' | 'club_manager')}
              className="h-9 px-2.5 rounded-lg bg-[#0B1117] border border-white/15 text-slate-200 font-bold"
            >
              <option value="host">منشئ اللعبة</option>
              <option value="club_manager">مدير النادي</option>
            </select>

            <input
              type="text"
              inputMode="numeric"
              value={customStakeInput}
              onChange={(e) => setCustomStakeInput(e.target.value)}
              placeholder="مثال: 7500"
              className="h-9 w-28 sm:w-36 px-3 rounded-lg bg-[#0B1117] border border-white/15 text-white font-mono placeholder:text-slate-500"
            />

            {customRoomTier && (
              <span className="px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-500/35 text-emerald-300 font-mono font-bold tabular-nums whitespace-nowrap">
                الربح: +{formatTokensAr(customRoomTier.prize)}
              </span>
            )}

            <button
              type="button"
              disabled={!customRoomTier || coins < (customRoomTier?.stake ?? 0)}
              onClick={() => {
                if (!customRoomTier) return;
                sound.click();
                onSelectRoom(customRoomTier);
              }}
              className={`h-9 px-3.5 rounded-lg font-extrabold whitespace-nowrap transition-colors ${
                customRoomTier && coins >= customRoomTier.stake
                  ? 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]'
                  : 'bg-white/5 border border-white/10 text-slate-500 cursor-not-allowed'
              }`}
            >
              دخول بالرهان المخصص
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 min-[400px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {visibleRooms.map((room) => {
            const canAfford = coins >= room.stake;
            const multText = `×${toArabicDigits(room.multiplier)}`;

            return (
              <div
                key={room.id}
                className={`rounded-xl border bg-gradient-to-b ${room.glowBg} ${room.accentBorder} p-3 flex flex-col justify-between gap-3 transition-all duration-150 shadow-md`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <h3 className={`font-display text-sm font-extrabold truncate ${room.accentText}`}>
                        {room.name}
                      </h3>
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">
                        {room.stake === 0 ? 'مجاناً للتدريب' : `نقاط ${multText}`}
                      </p>
                    </div>
                    {room.stake >= 100000 ? (
                      <Crown className="w-4 h-4 text-[#F5C542] shrink-0" />
                    ) : room.stake === 0 ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Trophy className={`w-4 h-4 shrink-0 ${room.accentText}`} />
                    )}
                  </div>

                  <div className="space-y-1.5 bg-[#0B1117]/80 border border-white/8 rounded-lg p-2 text-[11px] tabular-nums">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-400">الرهان</span>
                      <span className="font-mono font-bold text-white">
                        {room.stake === 0 ? '٠' : formatTokensAr(room.stake)}
                      </span>
                    </div>
                    <div className="h-px bg-white/8" />
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-400">صافي الربح</span>
                      <span className="font-mono font-extrabold text-emerald-400">
                        +{formatTokensAr(room.prize)}
                      </span>
                    </div>
                    {room.stake > 0 && (
                      <>
                        <div className="h-px bg-white/8" />
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-slate-400">الاسترداد</span>
                          <span className={`font-mono font-bold ${room.accentText}`}>
                            {formatTokensAr(room.totalReturn)}
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => {
                    sound.click();
                    onSelectRoom(room);
                  }}
                  className={`w-full min-h-[38px] py-1.5 px-2.5 rounded-lg font-extrabold text-[11px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                    canAfford
                      ? 'pro-gold-btn'
                      : 'bg-white/5 border border-white/10 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  {canAfford ? (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span>
                        {room.stake === 0 ? 'تدريب مجاني' : `دخول ${formatTokensAr(room.stake)}`}
                      </span>
                    </>
                  ) : (
                    <span>رصيد غير كافٍ</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Customization Panel */}
      <section className="pro-panel rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E9AE3B]" />
            <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
              تخصيص الطاولة وشكل الورق والمؤثرات الصوتية
            </h2>
          </div>
          <span className="text-[11px] text-slate-400">يُطبق فوراً على جميع الألعاب والأوسمة</span>
        </div>

        <ThemeCustomizationPanel muted={muted} onToggleMute={onToggleMute} />
      </section>

      <ThemeCustomizerModal
        open={showCustomizer}
        muted={muted}
        onToggleMute={onToggleMute}
        onClose={() => setShowCustomizer(false)}
      />
    </div>
  );
};
