import React from 'react';
import { Award, Coins, Palette, Play, Shield, Trophy } from 'lucide-react';
import { useTablePrefs } from '../contexts/TablePrefsContext';
import { PlayingCard } from '../games/cards/PlayingCard';
import { PlayerLevelInfo } from '../utils/progression';
import { toArabicDigits } from '../utils/storage';
import { PlayerAchievements } from './PlayerAchievements';

interface HeroSectionProps {
  levelInfo: PlayerLevelInfo;
  onPlayFeatured: () => void;
  onOpenChallenges: () => void;
  onOpenSocial: () => void;
  onOpenStore: () => void;
  onOpenThemeStudio?: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  levelInfo,
  onPlayFeatured,
  onOpenChallenges,
  onOpenSocial,
  onOpenStore,
  onOpenThemeStudio,
}) => {
  const { prefs } = useTablePrefs();
  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5 sm:py-9">
      <div className="ui-3d-menu-panel pro-panel rounded-2xl p-5 sm:p-8 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-9 items-stretch relative overflow-hidden">
        {/* Subtle ambient warm spotlight from top */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/3 w-96 h-48 rounded-full bg-[#D9A441]/10 blur-3xl"
        />

        {/* Copy + Action Deck Column */}
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5 relative z-10">
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-semibold text-[#F3CB6E]">
              ٩٣ لعبة عربية وعالمية · غرف خاصة · مسابقات · بطولات ٣٢ نادياً
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-white leading-[1.2] text-balance">
              ساحة الألعاب العربية بتصميم فاخر وتجربة لعب حيّة
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-xl">
              نافس في البناكل والبلوت والطرنيب وأشهر الألعاب الكلاسيكية عبر طاولات ثلاثية الأبعاد
              وجوائز يومية تصل إلى مليون توكن.
            </p>
          </div>

          {/* Sleek Matte Charcoal Level Progress Strip */}
          <div className="pro-panel-recessed rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-[200px] flex-1">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F3CB6E]/20 to-[#B27B18]/15 border border-[#E5B44D]/55 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5 text-[#F3CB6E]" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-display font-extrabold text-white">
                    المستوى {toArabicDigits(levelInfo.level)} ·{' '}
                    <span className="text-[#F3CB6E]">{levelInfo.title}</span>
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                    {toArabicDigits(levelInfo.currentLevelXp)} / {toArabicDigits(levelInfo.nextLevelXp)} XP
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#090A0D] overflow-hidden border border-white/[0.06]">
                  <div
                    className="h-full bg-gradient-to-l from-[#F7DC8B] via-[#E5B44D] to-[#B67E1A] transition-all duration-300"
                    style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                  />
                </div>
              </div>
            </div>

            <PlayerAchievements compact showEmptyStarter />
          </div>

          {/* Signature Dual Primary CTA Deck (Vibrant Emerald Competitive + Gunmetal Friendly) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenSocial}
              className="pro-emerald-btn h-12 sm:h-[52px] px-5 rounded-xl font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <Trophy className="w-5 h-5 text-[#FDE68A] shrink-0" />
              <span>المسابقات والأندية</span>
            </button>

            <button
              type="button"
              onClick={onPlayFeatured}
              className="pro-gunmetal-btn h-12 sm:h-[52px] px-5 rounded-xl font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-full bg-[#1C9E51] text-white flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(28,158,81,0.45)]">
                <Play className="w-3.5 h-3.5 fill-current -mr-0.5" />
              </span>
              <span>لعب سريع — البلوت</span>
            </button>
          </div>

          {/* Clean Quiet Secondary Links Strip */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 text-xs font-bold text-zinc-400">
            <button
              type="button"
              onClick={onOpenChallenges}
              className="ui-3d-nav-item inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-[#F3CB6E] hover:bg-white/[0.04] transition-colors whitespace-nowrap"
            >
              <Shield className="w-3.5 h-3.5 text-[#F3CB6E]" />
              <span>التحديات اليومية والقوانين</span>
            </button>
            <span aria-hidden="true" className="text-white/15">·</span>
            <button
              type="button"
              onClick={onOpenStore}
              className="ui-3d-nav-item inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-emerald-300 hover:bg-white/[0.04] transition-colors whitespace-nowrap"
            >
              <Coins className="w-3.5 h-3.5 text-emerald-400" />
              <span>متجر التوكنز والطاولات الفاخرة</span>
            </button>
          </div>
        </div>

        {/* Right Spotlight: Brushed-Chrome Bevelled Emerald Felt Table with Fanned 3D Cards */}
        <div className="lg:col-span-5 flex flex-col justify-center relative z-10 pt-5 lg:pt-2">
          {/* Fanned mini signature cards peeking above the table rim */}
          <div
            data-table-theme={prefs.tableTheme}
            data-custom-felt={prefs.useCustomFelt ? 'on' : 'off'}
            data-felt-pattern={prefs.feltPattern}
            data-rim-finish={prefs.rimFinish}
            className="pro-table-bevel ui-3d-menu-panel relative"
          >
            <div className="pro-table-bevel-inner felt-surface p-5 sm:p-6 min-h-[220px] sm:min-h-[258px] flex flex-col items-center justify-between gap-4 relative overflow-hidden">
              <div className="w-full flex items-center justify-between text-[11px] sm:text-xs text-emerald-50/90 font-semibold relative z-10">
                <span>طاولة المسابقة</span>
                <span className="font-mono text-[#F7DC8B] tabular-nums">بناكل · بلوت</span>
              </div>

              <div className="flex items-center justify-center gap-2 sm:gap-3.5 py-2">
                <div className="-rotate-10 translate-y-2 drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]">
                  <PlayingCard card={{ id: 'h-2', suit: 'hearts', rank: '2' }} size="md" />
                </div>
                <div className="-translate-y-2 z-10 drop-shadow-[0_18px_24px_rgba(0,0,0,0.52)]">
                  <PlayingCard card={{ id: 's-A', suit: 'spades', rank: 'A' }} size="lg" highlight />
                </div>
                <div className="rotate-10 translate-y-2 drop-shadow-[0_12px_18px_rgba(0,0,0,0.45)]">
                  <PlayingCard card={{ id: 'd-2', suit: 'diamonds', rank: '2' }} size="md" />
                </div>
              </div>

              <div className="w-full flex items-center justify-between text-[11px] sm:text-xs text-emerald-100/85 border-t border-white/15 pt-2.5 relative z-10">
                <span>٣D · تحكّم بالسحب والإنزال</span>
                {onOpenThemeStudio ? (
                  <button
                    type="button"
                    onClick={onOpenThemeStudio}
                    className="ui-3d-nav-item inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/28 hover:bg-black/45 border border-[#F3CB6E]/45 text-[#F7DC8B] font-extrabold transition-colors"
                  >
                    <Palette className="w-3 h-3" />
                    <span>تخصيص المظهر</span>
                  </button>
                ) : (
                  <span className="text-[#F7DC8B] font-extrabold">مخصصة بذوقك</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
