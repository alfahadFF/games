import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Sparkles, Users } from 'lucide-react';
import type { LiveChatMessage } from '../types/competitive';
import { toArabicDigits } from '../utils/storage';
import { triggerMajorMoveFx } from '../utils/visualFx';

export interface StreakTier {
  level: number;
  label: string;
  color: string;
  softColor: string;
  particles: number;
}

export function getStreakTier(streak: number): StreakTier {
  if (streak >= 5) {
    return { level: 5, label: 'سلسلة أسطورية', color: '#FDE68A', softColor: '#A78BFA', particles: 18 };
  }
  if (streak >= 3) {
    return { level: 3, label: 'سلسلة ذهبية', color: '#F5C542', softColor: '#FB923C', particles: 12 };
  }
  if (streak >= 2) {
    return { level: 2, label: 'سلسلة مشتعلة', color: '#FB923C', softColor: '#F43F5E', particles: 8 };
  }
  return { level: 1, label: 'بداية السلسلة', color: '#FDE68A', softColor: '#34D399', particles: 0 };
}

export const WinStreakBadge: React.FC<{
  streak?: number;
  compact?: boolean;
  className?: string;
}> = ({ streak = 0, compact = false, className = '' }) => {
  if (streak < 1) return null;
  const tier = getStreakTier(streak);
  return (
    <span
      data-testid="win-streak-badge"
      data-streak={streak}
      data-streak-tier={tier.level}
      className={`inline-flex items-center gap-1 rounded-full border font-extrabold tabular-nums whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${className}`}
      style={{
        color: tier.color,
        borderColor: `${tier.color}70`,
        backgroundColor: `${tier.color}18`,
        boxShadow: streak >= 3 ? `0 0 18px ${tier.color}25` : undefined,
      }}
      title={`${tier.label} — ${toArabicDigits(streak)} انتصارات متتالية`}
    >
      <Flame className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} style={{ color: tier.color }} />
      <span>{toArabicDigits(streak)}</span>
      {!compact && <span>{tier.label}</span>}
    </span>
  );
};

/** Ambient, non-interactive effects for a shared table. */
export const StreakTableEffects: React.FC<{
  streak: number;
  playerName?: string;
  celebrate?: boolean;
}> = ({ streak, playerName, celebrate = false }) => {
  const previousStreakRef = useRef(streak);
  const [burst, setBurst] = useState(false);
  const burstTimerRef = useRef<number | null>(null);
  const tier = getStreakTier(streak);

  useEffect(() => {
    const previous = previousStreakRef.current;
    previousStreakRef.current = streak;
    if (!celebrate || streak <= previous || streak < 2) return;
    setBurst(true);
    triggerMajorMoveFx({
      kind: streak >= 5 ? 'jackpot' : streak >= 3 ? 'round_win' : 'combo',
      title: `${toArabicDigits(streak)} انتصارات متتالية!`,
      subtitle: playerName ? `${playerName} يشتعل على الطاولة` : tier.label,
      color: tier.color,
      accentColor: tier.softColor,
      intensity: streak >= 5 ? 'legendary' : streak >= 3 ? 'high' : 'medium',
    });
    if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    burstTimerRef.current = window.setTimeout(() => setBurst(false), 2400);
  }, [celebrate, playerName, streak, tier.color, tier.label, tier.softColor]);

  useEffect(
    () => () => {
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    },
    []
  );

  if (streak < 2) return null;
  return (
    <div
      aria-hidden="true"
      data-testid="streak-table-effects"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[inherit]"
      style={{
        background: `radial-gradient(circle at 50% 110%, ${tier.color}18, transparent 58%)`,
      }}
    >
      <div
        className="absolute inset-0 rounded-[inherit]"
        style={{
          boxShadow: `inset 0 0 ${18 + tier.level * 7}px ${tier.color}38`,
          animation: streak >= 3 ? 'streak-table-breathe 2.8s ease-in-out infinite' : undefined,
        }}
      />
      {Array.from({ length: tier.particles }).map((_, index) => (
        <span
          key={index}
          className="streak-particle absolute bottom-3 rounded-full"
          style={{
            left: `${4 + ((index * 37) % 92)}%`,
            width: index % 3 === 0 ? 5 : 3,
            height: index % 3 === 0 ? 5 : 3,
            backgroundColor: index % 2 === 0 ? tier.color : tier.softColor,
            boxShadow: `0 0 8px ${index % 2 === 0 ? tier.color : tier.softColor}`,
            animationDelay: `${(index % 7) * 170}ms`,
            animationDuration: `${2.2 + (index % 5) * 0.25}s`,
          }}
        />
      ))}
      {burst && (
        <div className="streak-celebration-banner absolute top-3 left-1/2 -translate-x-1/2 rounded-full border px-4 py-2 text-center shadow-2xl backdrop-blur-md">
          <span className="inline-flex items-center gap-2 text-xs font-extrabold" style={{ color: tier.color, borderColor: tier.color }}>
            <Sparkles className="w-4 h-4" />
            {tier.label} · {toArabicDigits(streak)}
          </span>
        </div>
      )}
    </div>
  );
};

/** A live crowd-energy meter driven by room reactions, spectators and streaks. */
export const CrowdExcitementMeter: React.FC<{
  roomCode: string;
  chat?: LiveChatMessage[];
  spectatorCount?: number;
  streak?: number;
  onCheer: () => void;
  compact?: boolean;
}> = ({ roomCode, chat = [], spectatorCount = 0, streak = 0, onCheer, compact = false }) => {
  const [boost, setBoost] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const lastCheerRef = useRef(0);
  const celebrationTimerRef = useRef<number | null>(null);
  const previousEnergyRef = useRef(0);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(interval);
  }, []);

  const energy = useMemo(() => {
    const recentReactions = chat.filter(
      (message) => message.kind !== 'system' && now - message.createdAt < 60_000
    ).length;
    return Math.max(
      0,
      Math.min(100, 16 + spectatorCount * 8 + recentReactions * 7 + streak * 4 + boost)
    );
  }, [boost, chat, now, spectatorCount, streak]);

  useEffect(() => {
    const previous = previousEnergyRef.current;
    previousEnergyRef.current = energy;
    if (energy < 78 || previous >= 78) return;
    setCelebrating(true);
    if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
    celebrationTimerRef.current = window.setTimeout(() => setCelebrating(false), 2200);
  }, [energy]);

  useEffect(
    () => () => {
      if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
    },
    []
  );

  const cheer = () => {
    const nowMs = Date.now();
    if (nowMs - lastCheerRef.current < 1100) return;
    lastCheerRef.current = nowMs;
    setBoost((value) => Math.min(30, value + 12));
    setCelebrating(true);
    onCheer();
    if (celebrationTimerRef.current !== null) window.clearTimeout(celebrationTimerRef.current);
    celebrationTimerRef.current = window.setTimeout(() => setCelebrating(false), 1800);
  };

  return (
    <div
      data-testid="crowd-excitement-meter"
      data-room-code={roomCode}
      className={`relative overflow-hidden rounded-xl border border-white/10 bg-[#0B1117]/85 ${compact ? 'p-2.5' : 'p-3.5'} space-y-2`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-slate-200">
          <Users className="w-3.5 h-3.5 text-sky-300" />
          <span>حماس الجمهور</span>
        </span>
        <span className="font-mono text-[11px] font-bold text-sky-300 tabular-nums">
          {toArabicDigits(energy)}٪
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-gradient-to-l from-sky-400 via-fuchsia-400 to-amber-300 transition-all duration-500"
          style={{ width: `${energy}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] text-slate-500">
          {energy >= 78 ? 'الطاولة في أعلى حماسة!' : 'التشجيع يرفع حماس الطاولة'}
        </span>
        <button
          type="button"
          onClick={cheer}
          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-gradient-to-l from-orange-500 to-rose-500 text-white text-[11px] font-extrabold active:scale-95 transition-transform"
          aria-label={`تشجيع الطاولة ${roomCode}`}
        >
          🔥 شجّع
        </button>
      </div>
      {celebrating && (
        <div
          role="status"
          className="crowd-celebration absolute inset-0 flex items-center justify-center rounded-xl bg-[#160F24]/85 backdrop-blur-sm pointer-events-none"
        >
          <span className="text-center text-xs font-extrabold text-amber-200">
            🔥 الجمهور يشتعل! 🔥
            <span className="block mt-1 text-[10px] text-fuchsia-200">👏 🏆 ⚡</span>
          </span>
          {Array.from({ length: 10 }).map((_, index) => (
            <span
              key={index}
              className="crowd-confetti absolute top-0"
              style={{
                left: `${5 + index * 10}%`,
                animationDelay: `${index * 70}ms`,
                color: index % 2 === 0 ? '#FDE68A' : '#F0ABFC',
              }}
            >
              {index % 2 === 0 ? '✦' : '●'}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
