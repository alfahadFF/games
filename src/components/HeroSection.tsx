import React from 'react';
import { Coins, Palette, Play, Shield, Trophy } from 'lucide-react';
import { PlayerAchievements } from './PlayerAchievements';

interface HeroSectionProps {
  onPlayFeatured: () => void;
  onOpenChallenges: () => void;
  onOpenSocial: () => void;
  onOpenStore: () => void;
  onOpenThemeStudio?: () => void;
}

const HeroCardFan: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 360 250"
    className={className}
    aria-hidden="true"
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <linearGradient id="hero-card-face" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFFDF5" />
        <stop offset="1" stopColor="#E9DFC8" />
      </linearGradient>
      <linearGradient id="hero-card-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FFF0B0" />
        <stop offset="1" stopColor="#C88A24" />
      </linearGradient>
      <filter id="hero-card-shadow" x="-40%" y="-40%" width="180%" height="180%">
        <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#3B2508" floodOpacity="0.35" />
      </filter>
    </defs>
    <ellipse cx="180" cy="218" rx="132" ry="18" fill="#5C3B0D" opacity="0.18" />
    <circle cx="72" cy="54" r="38" fill="#FFF4C8" opacity="0.18" />
    <circle cx="302" cy="184" r="52" fill="#FFF4C8" opacity="0.13" />

    <g transform="translate(48 66) rotate(-22 41 61)" filter="url(#hero-card-shadow)">
      <rect width="82" height="122" rx="12" fill="url(#hero-card-face)" stroke="#F7DC8B" strokeWidth="2" />
      <text x="12" y="25" fill="#17120A" fontFamily="Arial, sans-serif" fontSize="18" fontWeight="700">K</text>
      <text x="12" y="45" fill="#17120A" fontFamily="Arial, sans-serif" fontSize="20">♠</text>
      <text x="41" y="91" textAnchor="middle" fill="#17120A" fontFamily="Arial, sans-serif" fontSize="42">♠</text>
    </g>

    <g transform="translate(139 28)" filter="url(#hero-card-shadow)">
      <rect width="82" height="122" rx="12" fill="url(#hero-card-gold)" stroke="#FFF3C4" strokeWidth="2" />
      <rect x="7" y="7" width="68" height="108" rx="8" fill="none" stroke="#7B4B0B" strokeOpacity="0.35" />
      <text x="12" y="25" fill="#3B2508" fontFamily="Arial, sans-serif" fontSize="18" fontWeight="700">A</text>
      <text x="12" y="45" fill="#A32836" fontFamily="Arial, sans-serif" fontSize="20">♥</text>
      <text x="41" y="91" textAnchor="middle" fill="#A32836" fontFamily="Arial, sans-serif" fontSize="42">♥</text>
    </g>

    <g transform="translate(230 66) rotate(22 41 61)" filter="url(#hero-card-shadow)">
      <rect width="82" height="122" rx="12" fill="url(#hero-card-face)" stroke="#F7DC8B" strokeWidth="2" />
      <text x="12" y="25" fill="#17120A" fontFamily="Arial, sans-serif" fontSize="18" fontWeight="700">Q</text>
      <text x="12" y="45" fill="#17120A" fontFamily="Arial, sans-serif" fontSize="20">♣</text>
      <text x="41" y="91" textAnchor="middle" fill="#17120A" fontFamily="Arial, sans-serif" fontSize="42">♣</text>
    </g>
  </svg>
);

export const HeroSection: React.FC<HeroSectionProps> = ({
  onPlayFeatured,
  onOpenChallenges,
  onOpenSocial,
  onOpenStore,
  onOpenThemeStudio,
}) => {
  return (
    <section dir="rtl" className="hero-section max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5 sm:py-9">
      <div className="hero-shell relative overflow-hidden rounded-[26px] border border-[#D9A441]/35 bg-[#11151B] shadow-[0_24px_70px_rgba(0,0,0,0.35)]">
        <div className="pointer-events-none absolute -top-28 left-1/4 w-96 h-64 rounded-full bg-[#D9A441]/10 blur-3xl" />

        {/* illuminated feature banner: decorative card fan, never an interactive table preview. */}
        <div className="hero-banner relative overflow-hidden px-5 py-6 sm:px-8 sm:py-8">
          <div aria-hidden="true" className="hero-aurora" />
          <svg className="absolute inset-0 h-full w-full opacity-20" aria-hidden="true">
            <defs>
              <pattern id="hero-gold-pattern" width="42" height="42" patternUnits="userSpaceOnUse">
                <path d="M0 21 H42 M21 0 V42" stroke="#5C3B0D" strokeWidth="0.7" />
                <circle cx="21" cy="21" r="2" fill="#5C3B0D" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-gold-pattern)" />
          </svg>
          <div className="pointer-events-none absolute -left-16 -top-24 h-72 w-72 rounded-full bg-white/20 blur-3xl" />

          <div className="relative z-10 grid gap-4 md:grid-cols-[minmax(0,1fr)_260px] md:items-center md:gap-6">
            <div className="max-w-2xl space-y-3 text-right">
              <p className="hero-kicker text-[11px] sm:text-xs font-extrabold text-[#FDE68A] leading-relaxed">
                ٩٣ لعبة عربية وعالمية · غرف خاصة · مسابقات · بطولات ٣٢ نادياً
              </p>
              <h1 className="hero-title font-display text-2xl sm:text-4xl font-black text-white leading-[1.25] text-balance">
                ساحة الألعاب العربية بتصميم فاخر وتجربة لعب حيّة
              </h1>
              <p className="hero-copy text-xs sm:text-sm leading-relaxed max-w-xl">
                نافس في البناكل والبلوت والطرنيب وأشهر الألعاب الكلاسيكية عبر طاولات ثلاثية الأبعاد
                وجوائز يومية تصل إلى مليون توكن.
              </p>
            </div>
            <div className="flex justify-center md:justify-end">
              <HeroCardFan className="hero-card-fan h-28 w-full max-w-[280px] sm:h-44 md:h-52" />
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-5 p-5 sm:p-6 lg:p-7">
          <div className="flex justify-end" aria-label="أوسمة اللاعب">
            <PlayerAchievements compact showEmptyStarter />
          </div>

          {/* Signature Dual Primary CTA Deck */}
          <div className="hero-cta-deck grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenSocial}
              className="pro-emerald-btn h-12 sm:h-[52px] px-5 rounded-xl font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2.5 whitespace-nowrap shadow-[0_10px_28px_rgba(16,185,129,0.16)]"
            >
              <Trophy className="w-5 h-5 text-[#FDE68A] shrink-0" />
              <span>المسابقات والأندية</span>
            </button>

            <button
              type="button"
              onClick={onPlayFeatured}
              className="pro-gunmetal-btn h-12 sm:h-[52px] px-5 rounded-xl font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2.5 whitespace-nowrap border border-[#D9A441]/30"
            >
              <span className="w-6 h-6 rounded-full bg-[#1C9E51] text-white flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(28,158,81,0.45)]">
                <Play className="w-3.5 h-3.5 fill-current -mr-0.5" />
              </span>
              <span>لعب سريع عشوائي</span>
            </button>
          </div>

          {/* Clean Quiet Secondary Links Strip */}
          <div className="hero-secondary-links flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 text-xs font-bold">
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
            {onOpenThemeStudio && (
              <>
                <span aria-hidden="true" className="text-white/15">·</span>
                <button
                  type="button"
                  onClick={onOpenThemeStudio}
                  className="ui-3d-nav-item inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:text-[#F3CB6E] hover:bg-white/[0.04] transition-colors whitespace-nowrap"
                >
                  <Palette className="w-3.5 h-3.5 text-[#F3CB6E]" />
                  <span>تخصيص المظهر</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
