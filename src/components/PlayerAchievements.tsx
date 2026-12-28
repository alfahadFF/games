import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Brain,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import { useFamily } from '../contexts/FamilyContext';
import { useTablePrefs } from '../contexts/TablePrefsContext';
import { AchievementBadgeSpec, getBadgeSpec } from '../utils/progression';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';

interface PlayerAchievementsProps {
  /** Optional explicit badges (e.g. for live preview); defaults to active player's badges */
  badgesOverride?: string[];
  compact?: boolean;
  maxVisible?: number;
  showEmptyStarter?: boolean;
  className?: string;
}

function renderBadgeIcon(icon: AchievementBadgeSpec['icon'], cls: string) {
  switch (icon) {
    case 'timer':
      return <Timer className={cls} />;
    case 'brain':
      return <Brain className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'book':
      return <BookOpen className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    case 'trophy':
      return <Trophy className={cls} />;
    case 'users':
      return <Users className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

export const PlayerAchievements: React.FC<PlayerAchievementsProps> = ({
  badgesOverride,
  compact = false,
  maxVisible = 4,
  showEmptyStarter = true,
  className = '',
}) => {
  const { parentAccount, activeChild, isChildMode } = useFamily();
  const { playerBadges, stageOpenNonce } = useTablePrefs();
  const [selectedBadge, setSelectedBadge] = useState<AchievementBadgeSpec | null>(null);

  const profileBadges =
    isChildMode && activeChild ? activeChild.badges : parentAccount?.badges;

  const rawBadges =
    badgesOverride ??
    (profileBadges && profileBadges.length > 0 ? profileBadges : playerBadges);

  const uniqueBadges = Array.from(new Set(rawBadges));

  if (uniqueBadges.length === 0) {
    if (!showEmptyStarter) return null;
    return (
      <div
        className={`relative inline-flex items-center ${className}`}
        title="أوسمة الإنجازات الذهبية — أكمل التحديات لفتحها"
      >
        <div
          className={`flex items-center gap-1 rounded-xl border border-[#D99B26]/25 bg-[#0B1117]/75 ${
            compact ? 'px-1.5 py-1' : 'px-2.5 py-1.5'
          }`}
        >
          <Award className={`${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#D99B26]/60`} />
          {!compact && (
            <span className="text-[11px] text-slate-400">لا توجد أوسمة بعد</span>
          )}
        </div>
      </div>
    );
  }

  const visible = uniqueBadges.slice(0, maxVisible);
  const extraCount = Math.max(0, uniqueBadges.length - visible.length);

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <div
        key={stageOpenNonce}
        className={`inline-flex items-center gap-1 rounded-xl border border-[#F5C542]/45 bg-gradient-to-b from-[#2B200B]/90 to-[#121820]/95 shadow-[0_4px_14px_rgba(245,197,66,0.18)] ${
          compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
        }`}
        aria-label="أوسمة الإنجازات"
      >
        {visible.map((badgeName, idx) => {
          const spec = getBadgeSpec(badgeName);
          const isOpen = selectedBadge?.id === spec.id;
          return (
            <button
              key={spec.id}
              type="button"
              onClick={() => {
                sound.click();
                setSelectedBadge(isOpen ? null : spec);
              }}
              title={`${spec.title} — ${spec.description}`}
              aria-label={spec.title}
              style={{ animationDelay: `${idx * 90}ms` }}
              className={`animate-badge-reveal relative overflow-hidden rounded-full border border-[#FDE68A]/85 bg-gradient-to-br from-[#FFF3B0] via-[#F5C542] to-[#B47811] text-[#1A1104] shadow-[0_0_10px_rgba(245,197,66,0.55)] flex items-center justify-center transition-transform hover:scale-110 active:scale-95 ${
                compact ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-7 h-7 sm:w-8 sm:h-8'
              }`}
            >
              {/* Metallic Sheen Sweep */}
              <span
                aria-hidden="true"
                className="animate-gold-sheen pointer-events-none absolute inset-y-0 w-3 bg-white/75 blur-[1px]"
                style={{ animationDelay: `${idx * 450}ms` }}
              />
              {renderBadgeIcon(
                spec.icon,
                compact ? 'w-3.5 h-3.5 relative z-10 stroke-[2.3]' : 'w-4 h-4 relative z-10 stroke-[2.3]'
              )}
            </button>
          );
        })}

        {extraCount > 0 && (
          <span className="text-[10px] font-mono font-extrabold text-[#FDE68A] px-1 tabular-nums">
            +{toArabicDigits(extraCount)}
          </span>
        )}
      </div>

      {selectedBadge && (
        <div
          role="dialog"
          aria-label={selectedBadge.title}
          onClick={() => setSelectedBadge(null)}
          className="absolute bottom-full mb-2 right-0 z-50 w-52 rounded-xl border border-[#F5C542]/55 bg-[#0D151E]/98 p-2.5 text-right shadow-2xl"
        >
          <p className="text-xs font-extrabold text-[#F5C542] flex items-center gap-1.5">
            {renderBadgeIcon(selectedBadge.icon, 'w-3.5 h-3.5 shrink-0')}
            <span>{selectedBadge.title}</span>
          </p>
          <p className="text-[11px] text-slate-300 mt-1 leading-snug">
            {selectedBadge.description}
          </p>
        </div>
      )}
    </div>
  );
};
