import React from 'react';
import { Clock, Layers, Minus, Plus } from 'lucide-react';
import { toArabicDigits } from '../utils/storage';

export const ALLOWED_MATCH_DURATIONS = [10, 15, 20, 25, 30] as const;
export type AllowedDurationMinutes = (typeof ALLOWED_MATCH_DURATIONS)[number];

export const DEFAULT_MATCH_DURATION: AllowedDurationMinutes = 15;
export const DEFAULT_ROUNDS_COUNT = 5;

export function sanitizeAllowedDuration(value: unknown): AllowedDurationMinutes {
  const num = Number(value);
  if ((ALLOWED_MATCH_DURATIONS as readonly number[]).includes(num)) {
    return num as AllowedDurationMinutes;
  }
  return DEFAULT_MATCH_DURATION;
}

export function clampRoundsCount(value: unknown, fallback = DEFAULT_ROUNDS_COUNT): number {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(50, Math.max(1, num));
}

const ROUND_QUICK_PRESETS = [1, 3, 5, 8, 12];

interface MatchRulesPickerProps {
  roundsCount: number;
  durationMinutes: AllowedDurationMinutes;
  onChangeRounds: (rounds: number) => void;
  onChangeDuration: (minutes: AllowedDurationMinutes) => void;
  compact?: boolean;
  labelPrefix?: string;
}

export const MatchRulesPicker: React.FC<MatchRulesPickerProps> = ({
  roundsCount,
  durationMinutes,
  onChangeRounds,
  onChangeDuration,
  compact = false,
  labelPrefix = '',
}) => {
  return (
    <div
      className={`rounded-xl border border-white/10 bg-[#0B1117]/80 ${
        compact ? 'p-2.5 space-y-2.5' : 'p-3 space-y-3'
      } text-xs`}
    >
      {/* Free Round Count Picker */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-slate-300 font-bold inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#F3CB6E]" />
            <span>{labelPrefix ? `${labelPrefix}عدد الجولات` : 'عدد الجولات (اختيار حر)'}</span>
          </label>
          <span className="text-[11px] font-mono font-bold text-[#F7DC8B] tabular-nums">
            {toArabicDigits(roundsCount)} {roundsCount === 1 ? 'جولة' : 'جولات'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="تقليل عدد الجولات"
            onClick={() => onChangeRounds(clampRoundsCount(roundsCount - 1))}
            className="w-8 h-8 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/12 text-slate-200 flex items-center justify-center shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <input
            type="number"
            min={1}
            max={50}
            value={roundsCount}
            onChange={(e) => onChangeRounds(clampRoundsCount(e.target.value, roundsCount))}
            className="flex-1 min-w-[56px] h-8 px-2 rounded-lg bg-[#131B24] border border-white/12 text-center text-white font-mono font-bold tabular-nums"
          />
          <button
            type="button"
            aria-label="زيادة عدد الجولات"
            onClick={() => onChangeRounds(clampRoundsCount(roundsCount + 1))}
            className="w-8 h-8 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/12 text-slate-200 flex items-center justify-center shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {ROUND_QUICK_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onChangeRounds(preset)}
              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold tabular-nums transition-colors ${
                roundsCount === preset
                  ? 'bg-[#D99B26]/20 border-[#F5C542] text-[#FDE68A]'
                  : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {toArabicDigits(preset)}
            </button>
          ))}
        </div>
      </div>

      {/* Strictly 10 / 15 / 20 / 25 / 30 Minutes Duration Picker */}
      <div className="space-y-1.5 border-t border-white/8 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-300 font-bold inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            <span>مدة اللعب (دقيقة)</span>
          </span>
          <span className="text-[11px] font-mono font-bold text-emerald-300 tabular-nums">
            {toArabicDigits(durationMinutes)} دقيقة
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {ALLOWED_MATCH_DURATIONS.map((mins) => {
            const active = durationMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeDuration(mins)}
                className={`h-8 rounded-lg border text-[11px] font-extrabold font-mono tabular-nums transition-colors ${
                  active
                    ? 'bg-emerald-600/28 border-emerald-400 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.22)]'
                    : 'bg-[#131B24] border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {toArabicDigits(mins)}د
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
