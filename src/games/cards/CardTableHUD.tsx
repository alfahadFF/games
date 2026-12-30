import React, { useEffect, useId, useRef, useState } from 'react';
import { PlayerAchievements } from '../../components/PlayerAchievements';
import { usePlayerProfileVisit } from '../../components/PlayerProfileVisitContext';
import { useFamily } from '../../contexts/FamilyContext';
import { FrameThemeId, useTablePrefs } from '../../contexts/TablePrefsContext';
import { sound } from '../../utils/sound';

export type AvatarVariant = 'player' | 'partner' | 'right' | 'left' | 'bot' | 'girl' | 'boy' | 'wise';

export const DEFAULT_TURN_MS = 15000;

interface UseTurnDecisionTimerOptions {
  active: boolean;
  turnKey: string | number;
  durationMs?: number;
  onTimeout: () => void;
}

export function useTurnDecisionTimer({
  active,
  turnKey,
  durationMs,
  onTimeout,
}: UseTurnDecisionTimerOptions) {
  const { turnDurationMs } = useTablePrefs();
  const effectiveDurationMs = durationMs ?? turnDurationMs ?? DEFAULT_TURN_MS;
  const [remainingMs, setRemainingMs] = useState(effectiveDurationMs);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const firedTimeoutRef = useRef(false);
  const lastTickAtRef = useRef<number>(0);

  useEffect(() => {
    setRemainingMs(effectiveDurationMs);
    firedTimeoutRef.current = false;
    lastTickAtRef.current = 0;

    if (!active) return;

    const start = performance.now();
    const interval = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const left = Math.max(0, effectiveDurationMs - elapsed);
      setRemainingMs(left);

      // Urgent countdown audio ticks during final 3 seconds
      if (left > 80 && left <= 3100) {
        const now = performance.now();
        const isCritical = left <= 1500;
        const cadence = isCritical ? 460 : 780;
        if (lastTickAtRef.current === 0 || now - lastTickAtRef.current >= cadence) {
          lastTickAtRef.current = now;
          sound.timerTick(isCritical);
        }
      }

      if (left <= 0 && !firedTimeoutRef.current) {
        firedTimeoutRef.current = true;
        window.clearInterval(interval);
        sound.timeoutAuto();
        onTimeoutRef.current();
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [active, effectiveDurationMs, turnKey]);

  const progress = active ? Math.max(0, Math.min(1, remainingMs / effectiveDurationMs)) : 1;
  return { remainingMs, progress };
}

/**
 * Custom illustrated Arabic character / seat avatar SVG (fallback when no user photoURL)
 */
const SeatAvatarArtwork: React.FC<{ variant: AvatarVariant; className?: string }> = ({
  variant,
  className = 'w-full h-full',
}) => {
  const uid = useId();
  const gradId = `av-bg-${uid}`;
  const palettes: Record<AvatarVariant, { bg: string; skin: string; outfit: string; accent: string }> = {
    player: { bg: '#153429', skin: '#F1C29B', outfit: '#1E293B', accent: '#E9AE3B' },
    partner: { bg: '#18364A', skin: '#E9B48C', outfit: '#0F766E', accent: '#38BDF8' },
    right: { bg: '#2C1F38', skin: '#E5AE85', outfit: '#4C1D95', accent: '#F472B6' },
    left: { bg: '#322218', skin: '#DC9F73', outfit: '#7C2D12', accent: '#FBBF24' },
    bot: { bg: '#1B2838', skin: '#E6B38C', outfit: '#334155', accent: '#F59E0B' },
    girl: { bg: '#381B2C', skin: '#F2C5A0', outfit: '#9D174D', accent: '#FBCFE8' },
    boy: { bg: '#172E42', skin: '#EBB78E', outfit: '#1D4ED8', accent: '#93C5FD' },
    wise: { bg: '#2B2518', skin: '#E0AA80', outfit: '#78350F', accent: '#FDE68A' },
  };
  const p = palettes[variant];

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={gradId} cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor={p.accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={p.bg} />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="32" fill={`url(#${gradId})`} />
      <path d="M12 62c2-13 10-19 20-19s18 6 20 19z" fill={p.outfit} />
      <path d="M24 44l8 7 8-7" fill="none" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
      <rect x="27" y="34" width="10" height="10" rx="4" fill={p.skin} />
      <circle cx="32" cy="27" r="11.5" fill={p.skin} />
      {variant === 'player' || variant === 'wise' ? (
        <>
          <path d="M19 26c0-9 6-14 13-14s13 5 13 14c-3-4-7-5-13-5s-10 1-13 5z" fill="#FAFAFA" />
          <rect x="20.5" y="16" width="23" height="3.5" rx="1.75" fill="#111827" />
          <rect x="22" y="16.7" width="20" height="1.2" rx="0.6" fill={p.accent} />
        </>
      ) : variant === 'girl' ? (
        <path d="M19 29c0-10 5.5-15 13-15s13 5 13 15c-1 8-4 13-6 14 1-6 0-14-7-14s-8 8-7 14c-2-1-5-6-6-14z" fill="#1F2937" />
      ) : (
        <path d="M20.5 25c0-7.5 5-12 11.5-12s11.5 4.5 11.5 12c-2.5-3.5-6-4.5-11.5-4.5S23 21.5 20.5 25z" fill="#1F2937" />
      )}
      <circle cx="27.5" cy="27.5" r="1.5" fill="#111827" />
      <circle cx="36.5" cy="27.5" r="1.5" fill="#111827" />
      <path d="M28.5 32.5c2 1.8 5 1.8 7 0" fill="none" stroke="#8C4A32" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
};

interface FrameStyleTokens {
  activeChair: string;
  idleChair: string;
  crestActive: string;
  crestIdle: string;
  armActive: string;
  armIdle: string;
  innerRingBorder: string;
  nameActive: string;
}

const FRAME_THEME_MAP: Record<FrameThemeId, FrameStyleTokens> = {
  gold_royal: {
    activeChair: 'bg-gradient-to-b from-[#2A1D12] via-[#1B1612] to-[#0D1821] border-[#F5C542]/85 shadow-[0_0_18px_rgba(245,197,66,0.32)]',
    idleChair: 'bg-gradient-to-b from-[#1C1612]/90 via-[#121920]/90 to-[#0B1218]/90 border-[#D99B26]/30 shadow-md',
    crestActive: 'bg-[#F5C542]',
    crestIdle: 'bg-[#D99B26]/35',
    armActive: 'bg-[#D99B26]/85',
    armIdle: 'bg-[#D99B26]/25',
    innerRingBorder: 'border-[#D99B26]/55',
    nameActive: 'text-[#F5C542]',
  },
  emerald_vip: {
    activeChair: 'bg-gradient-to-b from-[#0C3524] via-[#092418] to-[#071610] border-emerald-400/85 shadow-[0_0_18px_rgba(52,211,153,0.32)]',
    idleChair: 'bg-gradient-to-b from-[#0A271B]/90 via-[#081A14]/90 to-[#05100C]/90 border-emerald-400/28 shadow-md',
    crestActive: 'bg-emerald-400',
    crestIdle: 'bg-emerald-400/35',
    armActive: 'bg-emerald-400/85',
    armIdle: 'bg-emerald-400/25',
    innerRingBorder: 'border-emerald-400/55',
    nameActive: 'text-emerald-300',
  },
  crimson_velvet: {
    activeChair: 'bg-gradient-to-b from-[#4B1222] via-[#2B0C16] to-[#16080D] border-rose-400/85 shadow-[0_0_18px_rgba(251,113,133,0.32)]',
    idleChair: 'bg-gradient-to-b from-[#330E19]/90 via-[#1E0A11]/90 to-[#11070A]/90 border-rose-400/28 shadow-md',
    crestActive: 'bg-rose-400',
    crestIdle: 'bg-rose-400/35',
    armActive: 'bg-rose-400/85',
    armIdle: 'bg-rose-400/25',
    innerRingBorder: 'border-rose-400/55',
    nameActive: 'text-rose-300',
  },
  diamond_silver: {
    activeChair: 'bg-gradient-to-b from-[#2A3444] via-[#1B222E] to-[#0E131B] border-slate-200/85 shadow-[0_0_18px_rgba(226,232,240,0.3)]',
    idleChair: 'bg-gradient-to-b from-[#1E2633]/90 via-[#141A24]/90 to-[#0B0F16]/90 border-slate-300/28 shadow-md',
    crestActive: 'bg-slate-200',
    crestIdle: 'bg-slate-300/35',
    armActive: 'bg-slate-200/85',
    armIdle: 'bg-slate-300/25',
    innerRingBorder: 'border-slate-200/55',
    nameActive: 'text-slate-100',
  },
  cyber_neon: {
    activeChair: 'bg-gradient-to-b from-[#112A3E] via-[#0C192A] to-[#070E1A] border-cyan-400/90 shadow-[0_0_18px_rgba(34,211,238,0.35)]',
    idleChair: 'bg-gradient-to-b from-[#0E1D2D]/90 via-[#09131F]/90 to-[#060C14]/90 border-cyan-400/30 shadow-md',
    crestActive: 'bg-cyan-400',
    crestIdle: 'bg-cyan-400/35',
    armActive: 'bg-cyan-400/85',
    armIdle: 'bg-cyan-400/25',
    innerRingBorder: 'border-cyan-400/55',
    nameActive: 'text-cyan-300',
  },
  carved_mahogany_frame: {
    activeChair: 'bg-gradient-to-b from-[#4F2612] via-[#2F160A] to-[#1A0B05] border-[#E9AE3B]/90 shadow-[0_0_20px_rgba(217,155,38,0.42)]',
    idleChair: 'bg-gradient-to-b from-[#3A1C0D]/90 via-[#221008]/90 to-[#140904]/90 border-[#D99B26]/38 shadow-md',
    crestActive: 'bg-[#E9AE3B]',
    crestIdle: 'bg-[#D99B26]/40',
    armActive: 'bg-[#E9AE3B]/90',
    armIdle: 'bg-[#D99B26]/30',
    innerRingBorder: 'border-[#E9AE3B]/70',
    nameActive: 'text-[#FDE68A]',
  },
  cosmic_aurora_frame: {
    activeChair: 'bg-gradient-to-b from-[#1D245A] via-[#121638] to-[#080A1F] border-[#FDE68A]/90 shadow-[0_0_22px_rgba(253,230,138,0.38)]',
    idleChair: 'bg-gradient-to-b from-[#141940]/90 via-[#0C0F29]/90 to-[#060817]/90 border-indigo-300/35 shadow-md',
    crestActive: 'bg-[#FDE68A]',
    crestIdle: 'bg-indigo-300/40',
    armActive: 'bg-[#FDE68A]/85',
    armIdle: 'bg-indigo-300/28',
    innerRingBorder: 'border-[#FDE68A]/70',
    nameActive: 'text-[#FDE68A]',
  },
};

interface PlayerSeatFrameProps {
  name: string;
  isTurn: boolean;
  /** 1 = full time, 0 = empty */
  timerProgress?: number;
  isSelf?: boolean;
  avatar?: AvatarVariant;
  badgeText?: string;
  subText?: string;
  compact?: boolean;
  showAchievements?: boolean;
  achievementsOverride?: string[];
  frameThemeOverride?: FrameThemeId;
  /** Renders a Jawaker-style empty seat (muted circle + "مقعد فارغ" pill) */
  isEmpty?: boolean;
  className?: string;
}

/**
 * Jawaker-style seat: circular avatar sitting on the table rim with a
 * countdown ring, and a compact name pill underneath. No chair chrome —
 * the avatar + pill are the whole seat.
 */
export const PlayerSeatFrame: React.FC<PlayerSeatFrameProps> = ({
  name,
  isTurn,
  timerProgress = 1,
  isSelf = false,
  avatar = isSelf ? 'player' : 'bot',
  badgeText,
  subText,
  compact = false,
  showAchievements = true,
  achievementsOverride,
  frameThemeOverride,
  isEmpty = false,
  className = '',
}) => {
  const uid = useId();
  const ringGradId = `goldTimerGrad-${uid}`;
  const { activeChild, parentAccount, isChildMode, activeAvatarUrl } = useFamily();
  const { prefs } = useTablePrefs();
  const onOpenPlayerProfile = usePlayerProfileVisit();
  const frameTheme = FRAME_THEME_MAP[frameThemeOverride ?? prefs.frameTheme];

  const resolvedName =
    isSelf && (isChildMode && activeChild ? activeChild.displayName : parentAccount?.displayName)
      ? isChildMode && activeChild
        ? activeChild.displayName
        : parentAccount?.displayName ?? name
      : name;

  const photoUrl = isSelf ? activeAvatarUrl : null;
  const clamped = Math.max(0, Math.min(1, timerProgress));
  const isUrgent = isTurn && isSelf && clamped <= 0.35;

  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - (isTurn ? clamped : 0));

  const boxSize = compact ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-14 h-14 sm:w-16 sm:h-16';

  if (isEmpty) {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <div className={`seat-empty-circle ${boxSize} rounded-full flex items-center justify-center`}>
          <span className="w-2.5 h-2.5 rounded-full bg-white/25" />
        </div>
        <div className="mt-1.5 px-3 py-0.5 rounded-full text-center leading-tight bg-black/45 border border-white/15">
          <p className="text-[10px] sm:text-xs font-bold text-zinc-300 truncate">مقعد فارغ</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      <div className="inline-flex flex-col items-center">
      {/* Circular Avatar + Golden Countdown Ring (sits on the table rim) */}
      <div className={`relative ${boxSize} flex items-center justify-center`}>
        <svg
          viewBox="0 0 58 58"
          className="absolute inset-0 w-full h-full -rotate-90 overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isUrgent ? '#FB7185' : '#FDE68A'} />
              <stop offset="50%" stopColor={isUrgent ? '#F43F5E' : '#F5C542'} />
              <stop offset="100%" stopColor={isUrgent ? '#E11D48' : '#D99B26'} />
            </linearGradient>
          </defs>
          <circle
            cx="29"
            cy="29"
            r={radius}
            fill="none"
            stroke="rgba(0,0,0,0.45)"
            strokeWidth="3.5"
          />
          <circle
            cx="29"
            cy="29"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="2.4"
          />
          {isTurn && (
            <circle
              cx="29"
              cy="29"
              r={radius}
              fill="none"
              stroke={`url(#${ringGradId})`}
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{
                filter: isUrgent
                  ? 'drop-shadow(0 0 6px rgba(244,63,94,0.9))'
                  : 'drop-shadow(0 0 6px rgba(245,197,66,0.85))',
                transition: 'stroke-dashoffset 60ms linear',
              }}
            />
          )}
        </svg>

        {/* Avatar Picture */}
        <div
          className={`w-[82%] h-[82%] rounded-full overflow-hidden border-2 ${frameTheme.innerRingBorder} bg-[#0B1620] flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.55)] ${
            isTurn ? 'shadow-[0_0_16px_rgba(245,197,66,0.4)]' : ''
          }`}
        >
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={resolvedName}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <SeatAvatarArtwork variant={avatar} className="w-full h-full" />
          )}
        </div>
      </div>

      {/* Name Pill (Jawaker style) */}
      <div
        className={`pro-seat-capsule ${isTurn ? 'pro-seat-capsule-active' : ''} mt-1.5 px-3 py-0.5 rounded-full text-center leading-tight max-w-[110px] sm:max-w-[132px]`}
      >
        {onOpenPlayerProfile ? (
          <button
            type="button"
            data-testid="table-player-profile"
            data-player-name={resolvedName}
            aria-label={`عرض ملف ${resolvedName}`}
            title={`عرض ملف ${resolvedName}`}
            onClick={() => onOpenPlayerProfile(resolvedName)}
            className={`text-[10px] sm:text-xs font-extrabold truncate hover:underline ${
              isUrgent ? 'text-rose-300' : isTurn ? frameTheme.nameActive : 'text-zinc-100'
            }`}
          >
            {resolvedName}
          </button>
        ) : (
          <p
            className={`text-[10px] sm:text-xs font-extrabold truncate ${
              isUrgent ? 'text-rose-300' : isTurn ? frameTheme.nameActive : 'text-zinc-100'
            }`}
          >
            {resolvedName}
          </p>
        )}
        {(subText || badgeText) && (
          <p className="text-[9px] sm:text-[10px] text-zinc-300/85 tabular-nums truncate">
            {subText}
            {subText && badgeText ? ' · ' : ''}
            {badgeText && <span className="text-[#FCE7A2]">{badgeText}</span>}
          </p>
        )}
      </div>

      </div>

      {/* Shiny Golden Achievements Beside Player */}
      {isSelf && showAchievements && (
        <PlayerAchievements
          compact={compact}
          badgesOverride={achievementsOverride}
          showEmptyStarter={false}
        />
      )}
    </div>
  );
};
