import React, { useEffect, useRef, useState } from 'react';
import { Crown, Feather, Flame, ShieldAlert, Swords, Zap } from 'lucide-react';
import { PowerEffectId, PowerTriggerEvent, PowerVisualContext, sound } from '../utils/sound';

interface EffectVisualTheme {
  headline: string;
  sublabel: string;
  flashGradient: string;
  ringPrimaryBorder: string;
  ringSecondaryBorder: string;
  emblemBorder: string;
  emblemBg: string;
  emblemText: string;
  sparkClass: string;
  slashClass: string;
  hasSlash: boolean;
  hasCrossSlash: boolean;
}

const VISUAL_THEMES: Record<PowerEffectId, EffectVisualTheme> = {
  dragon: {
    headline: 'زئير التنين',
    sublabel: 'لهب أسطوري',
    flashGradient:
      'bg-[radial-gradient(circle_at_center,rgba(251,146,60,0.42)_0%,rgba(245,197,66,0.22)_34%,rgba(220,38,38,0.12)_64%,transparent_85%)]',
    ringPrimaryBorder: 'border-orange-400/85 shadow-[0_0_48px_rgba(251,146,60,0.6)]',
    ringSecondaryBorder: 'border-[#F5C542]/75 shadow-[0_0_36px_rgba(245,197,66,0.45)]',
    emblemBorder: 'border-orange-400/80 shadow-[0_0_44px_rgba(251,146,60,0.5)]',
    emblemBg: 'bg-gradient-to-br from-[#2B1206]/95 via-[#1A120B]/95 to-[#0B1117]/95',
    emblemText: 'text-orange-300',
    sparkClass: 'bg-gradient-to-l from-[#FDE68A] via-orange-400 to-transparent',
    slashClass: 'bg-gradient-to-r from-transparent via-orange-300/80 to-transparent',
    hasSlash: true,
    hasCrossSlash: false,
  },
  ko_strike: {
    headline: 'الضربة القاضية',
    sublabel: 'موجة صدمة قصوى',
    flashGradient:
      'bg-[radial-gradient(circle_at_center,rgba(244,63,94,0.46)_0%,rgba(245,197,66,0.28)_32%,rgba(190,18,60,0.14)_62%,transparent_85%)]',
    ringPrimaryBorder: 'border-rose-400/90 shadow-[0_0_54px_rgba(244,63,94,0.65)]',
    ringSecondaryBorder: 'border-[#FDE68A]/80 shadow-[0_0_40px_rgba(245,197,66,0.5)]',
    emblemBorder: 'border-rose-400/85 shadow-[0_0_46px_rgba(244,63,94,0.55)]',
    emblemBg: 'bg-gradient-to-br from-[#2D0914]/95 via-[#1A1016]/95 to-[#0B1117]/95',
    emblemText: 'text-rose-300',
    sparkClass: 'bg-gradient-to-l from-[#FDE68A] via-rose-400 to-transparent',
    slashClass: 'bg-gradient-to-r from-transparent via-rose-200/90 to-transparent',
    hasSlash: true,
    hasCrossSlash: true,
  },
  sword_power: {
    headline: 'قوة السيف',
    sublabel: 'بريق النصل الفولاذي',
    flashGradient:
      'bg-[radial-gradient(circle_at_center,rgba(125,211,252,0.34)_0%,rgba(245,197,66,0.2)_35%,transparent_78%)]',
    ringPrimaryBorder: 'border-sky-300/85 shadow-[0_0_42px_rgba(125,211,252,0.5)]',
    ringSecondaryBorder: 'border-[#F5C542]/75 shadow-[0_0_32px_rgba(245,197,66,0.4)]',
    emblemBorder: 'border-sky-300/75 shadow-[0_0_40px_rgba(56,189,248,0.45)]',
    emblemBg: 'bg-gradient-to-br from-[#0B2239]/95 via-[#131B24]/95 to-[#0B1117]/95',
    emblemText: 'text-sky-200',
    sparkClass: 'bg-gradient-to-l from-white via-sky-300 to-transparent',
    slashClass: 'bg-gradient-to-r from-transparent via-sky-200/95 to-transparent',
    hasSlash: true,
    hasCrossSlash: true,
  },
  falcon: {
    headline: 'انقضاض الصقر',
    sublabel: 'اندفاع البرق الهوائي',
    flashGradient:
      'bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.35)_0%,rgba(253,230,138,0.18)_38%,transparent_78%)]',
    ringPrimaryBorder: 'border-cyan-300/85 shadow-[0_0_44px_rgba(34,211,238,0.5)]',
    ringSecondaryBorder: 'border-amber-200/70 shadow-[0_0_30px_rgba(253,230,138,0.35)]',
    emblemBorder: 'border-cyan-300/80 shadow-[0_0_40px_rgba(34,211,238,0.45)]',
    emblemBg: 'bg-gradient-to-br from-[#082B36]/95 via-[#131B24]/95 to-[#0B1117]/95',
    emblemText: 'text-cyan-200',
    sparkClass: 'bg-gradient-to-l from-[#FDE68A] via-cyan-300 to-transparent',
    slashClass: 'bg-gradient-to-r from-transparent via-cyan-200/85 to-transparent',
    hasSlash: true,
    hasCrossSlash: false,
  },
  lion: {
    headline: 'هيبة الأسد',
    sublabel: 'توهج السيادة الملكي',
    flashGradient:
      'bg-[radial-gradient(circle_at_center,rgba(245,197,66,0.44)_0%,rgba(217,155,38,0.24)_38%,transparent_80%)]',
    ringPrimaryBorder: 'border-[#F5C542]/90 shadow-[0_0_50px_rgba(245,197,66,0.6)]',
    ringSecondaryBorder: 'border-[#FDE68A]/75 shadow-[0_0_36px_rgba(253,230,138,0.45)]',
    emblemBorder: 'border-[#F5C542]/85 shadow-[0_0_46px_rgba(245,197,66,0.5)]',
    emblemBg: 'bg-gradient-to-br from-[#2B1F06]/95 via-[#1A160C]/95 to-[#0B1117]/95',
    emblemText: 'text-[#FDE68A]',
    sparkClass: 'bg-gradient-to-l from-[#FFF3B0] via-[#F5C542] to-transparent',
    slashClass: 'bg-gradient-to-r from-transparent via-[#FDE68A]/85 to-transparent',
    hasSlash: false,
    hasCrossSlash: false,
  },
};

function resolveContextualCopy(
  baseTheme: EffectVisualTheme,
  context: PowerVisualContext
): { headline: string; sublabel: string; forceCrossSlash: boolean } {
  if (context === 'attempt_foiled') {
    return {
      headline: 'تم إفشال المحاولة!',
      sublabel: `صدة الخصم · ${baseTheme.headline}`,
      forceCrossSlash: true,
    };
  }
  if (context === 'clutch_steal') {
    return {
      headline: 'لطش فوز خاطف!',
      sublabel: `حسم حاسم · ${baseTheme.headline}`,
      forceCrossSlash: baseTheme.hasCrossSlash,
    };
  }
  if (context === 'victory') {
    return {
      headline: 'تتويج الانتصار!',
      sublabel: baseTheme.headline,
      forceCrossSlash: baseTheme.hasCrossSlash,
    };
  }
  return {
    headline: baseTheme.headline,
    sublabel: baseTheme.sublabel,
    forceCrossSlash: baseTheme.hasCrossSlash,
  };
}

const RADIAL_ROTATIONS = [
  'rotate-0',
  'rotate-45',
  'rotate-90',
  'rotate-[135deg]',
  'rotate-180',
  'rotate-[225deg]',
  'rotate-[270deg]',
  'rotate-[315deg]',
];

function renderOverlayIcon(effect: PowerEffectId, context: PowerVisualContext) {
  if (context === 'attempt_foiled') {
    return <ShieldAlert className="w-9 h-9 text-rose-400" />;
  }
  switch (effect) {
    case 'dragon':
      return <Flame className="w-9 h-9 text-orange-400" />;
    case 'ko_strike':
      return <Zap className="w-9 h-9 text-rose-400" />;
    case 'sword_power':
      return <Swords className="w-9 h-9 text-sky-300" />;
    case 'falcon':
      return <Feather className="w-9 h-9 text-cyan-300" />;
    case 'lion':
      return <Crown className="w-9 h-9 text-[#F5C542]" />;
  }
}

export const PowerEffectVisualOverlay: React.FC = () => {
  const [activeBurst, setActiveBurst] = useState<PowerTriggerEvent | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribe = sound.subscribePowerTrigger((event) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      setActiveBurst(event);
      timerRef.current = window.setTimeout(() => {
        setActiveBurst(null);
        timerRef.current = null;
      }, 980);
    });

    return () => {
      unsubscribe();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!activeBurst) return null;

  const baseTheme = VISUAL_THEMES[activeBurst.effect];
  const contextual = resolveContextualCopy(baseTheme, activeBurst.context);
  const isFoiled = activeBurst.context === 'attempt_foiled';

  return (
    <div
      key={activeBurst.id}
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden flex items-center justify-center fx-3d-stage"
    >
      {/* Fullscreen Radial Energy Flash */}
      <div
        className={`absolute inset-0 animate-power-flash ${
          isFoiled ? VISUAL_THEMES.ko_strike.flashGradient : baseTheme.flashGradient
        }`}
      />

      {/* Expanding Concentric 3D Orbital Shockwave Rings */}
      <div
        className={`absolute w-52 h-52 sm:w-72 sm:h-72 rounded-full border-[3px] fx-3d-orbit-ring ${
          isFoiled ? VISUAL_THEMES.ko_strike.ringPrimaryBorder : baseTheme.ringPrimaryBorder
        }`}
      />
      <div
        className={`absolute w-44 h-44 sm:w-64 sm:h-64 rounded-full border-2 fx-3d-orbit-ring-reverse ${
          isFoiled ? VISUAL_THEMES.ko_strike.ringSecondaryBorder : baseTheme.ringSecondaryBorder
        }`}
      />

      {/* Diagonal Energy / Blade Slash Beams */}
      {(baseTheme.hasSlash || isFoiled) && (
        <div
          className={`absolute w-[140vw] h-3 sm:h-4 blur-[1px] animate-power-slash ${
            isFoiled ? VISUAL_THEMES.ko_strike.slashClass : baseTheme.slashClass
          }`}
        />
      )}
      {contextual.forceCrossSlash && (
        <div
          className={`absolute w-[140vw] h-2.5 sm:h-3 blur-[1px] animate-power-slash-cross ${
            isFoiled ? VISUAL_THEMES.ko_strike.slashClass : baseTheme.slashClass
          }`}
        />
      )}

      {/* 8 Radial Golden / Elemental Energy Sparks */}
      <div className="relative flex items-center justify-center fx-3d-stage">
        {RADIAL_ROTATIONS.map((rotClass) => (
          <div key={rotClass} className={`absolute w-0 h-0 flex items-center ${rotClass}`}>
            <span
              className={`block w-14 sm:w-20 h-1 rounded-full animate-power-spark ${
                isFoiled ? VISUAL_THEMES.ko_strike.sparkClass : baseTheme.sparkClass
              }`}
            />
          </div>
        ))}

        {/* Centered Signature 3D Flipping Emblem Crest */}
        <div
          className={`relative px-6 py-4 rounded-2xl border-2 backdrop-blur-md flex flex-col items-center gap-1.5 fx-3d-flip-banner overflow-hidden ${
            isFoiled ? VISUAL_THEMES.ko_strike.emblemBg : baseTheme.emblemBg
          } ${isFoiled ? VISUAL_THEMES.ko_strike.emblemBorder : baseTheme.emblemBorder}`}
        >
          <div className="absolute inset-y-0 w-1/2 card-3d-foil-sweep pointer-events-none" />
          <div className="relative z-10">{renderOverlayIcon(activeBurst.effect, activeBurst.context)}</div>
          <span
            className={`relative z-10 font-display text-base sm:text-lg font-extrabold ${
              isFoiled ? VISUAL_THEMES.ko_strike.emblemText : baseTheme.emblemText
            }`}
          >
            {contextual.headline}
          </span>
          <span className="relative z-10 text-[11px] font-bold text-slate-300">{contextual.sublabel}</span>
        </div>
      </div>
    </div>
  );
};
