import React from 'react';
import { Award, CheckCircle2, Coins, Crown, Gift, Sparkles, Target, TrendingUp } from 'lucide-react';
import { CompetitiveState } from '../types/competitive';
import {
  BATTLE_PASS_TIERS,
  CURRENT_SEASON_TITLE,
  getBattlePassTierNumber,
  getSeasonDivision,
  SEASON_DIVISIONS,
} from '../utils/competitiveStorage';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';

interface SeasonAndMissionsPanelProps {
  competitive: CompetitiveState;
  onClaimBattlePassTier: (tier: number, rewardTokens: number) => void;
  onClaimMission: (missionId: string) => void;
}

export const SeasonAndMissionsPanel: React.FC<SeasonAndMissionsPanelProps> = ({
  competitive,
  onClaimBattlePassTier,
  onClaimMission,
}) => {
  const division = getSeasonDivision(competitive.elo);
  const currentTierNum = getBattlePassTierNumber(competitive.seasonXp);
  const maxBattlePassXp = BATTLE_PASS_TIERS[BATTLE_PASS_TIERS.length - 1].xpRequired;
  const passProgressPct = Math.min(
    100,
    Math.round((competitive.seasonXp / Math.max(1, maxBattlePassXp)) * 100)
  );
  const winRate =
    competitive.matchesPlayed > 0
      ? Math.round((competitive.wins / competitive.matchesPlayed) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Ranked Season Banner + ELO Ladder */}
      <div className="bg-gradient-to-br from-[#1B2432] via-[#131B24] to-[#0E161E] border border-[#D99B26]/40 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shrink-0 ${division.bgClass} ${division.borderClass}`}
            >
              <Crown className={`w-7 h-7 ${division.textClass}`} />
            </div>
            <div>
              <p className="text-xs font-bold text-[#E9AE3B]">{CURRENT_SEASON_TITLE}</p>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                تصنيفك الحالي: <span className={division.textClass}>{division.label}</span>
              </h3>
              <p className="text-xs text-slate-300 tabular-nums mt-0.5">
                نقاط التصنيف (ELO): <strong className="font-mono text-white">{toArabicDigits(competitive.elo)}</strong>
                {' · '}
                أعلى تصنيف: <strong className="font-mono text-[#F5C542]">{toArabicDigits(competitive.peakElo)}</strong>
                {' · '}
                نسبة الفوز: <strong className="font-mono text-emerald-300">{toArabicDigits(winRate)}٪</strong>
              </p>
            </div>
          </div>

          <div className="bg-[#0B1117] border border-white/10 rounded-xl px-4 py-2.5 text-center tabular-nums">
            <p className="text-[11px] text-slate-400">خبرة بطاقة الموسم</p>
            <p className="font-mono text-lg font-extrabold text-[#F5C542]">
              {toArabicDigits(competitive.seasonXp)} XP
            </p>
            <p className="text-[10px] text-emerald-300">
              المستوى {toArabicDigits(currentTierNum)} من ١٠
            </p>
          </div>
        </div>

        {/* Division Ladder */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {SEASON_DIVISIONS.map((div) => {
            const isCurrent = div.id === division.id;
            const unlocked = competitive.elo >= div.minElo;
            return (
              <div
                key={div.id}
                className={`rounded-xl border p-2.5 text-center transition-colors ${
                  isCurrent
                    ? `${div.bgClass} ${div.borderClass}`
                    : unlocked
                      ? 'bg-[#0B1117]/80 border-white/15'
                      : 'bg-[#0B1117]/40 border-white/5 opacity-60'
                }`}
              >
                <p className={`text-xs font-extrabold ${div.textClass}`}>{div.label}</p>
                <p className="text-[10px] font-mono text-slate-400 tabular-nums mt-0.5">
                  +{toArabicDigits(div.minElo)} ELO
                </p>
              </div>
            );
          })}
        </div>

        {/* Battle Pass Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-bold text-white inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#E9AE3B]" />
              <span>تقدّم بطاقة الموسم (Battle Pass)</span>
            </span>
            <span className="font-mono text-[#F5C542]">{toArabicDigits(passProgressPct)}٪</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#0B1117] border border-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-l from-[#F5C542] via-[#E9AE3B] to-emerald-400 transition-all duration-300"
              style={{ width: `${passProgressPct}%` }}
            />
          </div>
        </div>

        {/* 10-Tier Battle Pass Track */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {BATTLE_PASS_TIERS.map((tier) => {
            const reached = competitive.seasonXp >= tier.xpRequired;
            const claimed = competitive.claimedBattlePassTiers.includes(tier.tier);
            return (
              <div
                key={tier.tier}
                className={`rounded-xl border p-3 flex flex-col justify-between gap-2.5 ${
                  claimed
                    ? 'bg-emerald-950/30 border-emerald-500/35'
                    : reached
                      ? 'bg-[#2B200B]/70 border-[#F5C542]/60'
                      : 'bg-[#0B1117]/80 border-white/8'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[#E9AE3B] font-bold">المستوى {toArabicDigits(tier.tier)}</span>
                    <span className="text-slate-400">{toArabicDigits(tier.xpRequired)} XP</span>
                  </div>
                  <p className="text-xs font-extrabold text-white leading-snug">{tier.title}</p>
                  <p className="text-[11px] text-emerald-300 font-bold">{tier.rewardLabel}</p>
                  {tier.unlockNote && (
                    <p className="text-[10px] text-amber-200/80 leading-snug">{tier.unlockNote}</p>
                  )}
                </div>

                {claimed ? (
                  <div className="inline-flex items-center justify-center gap-1 py-1.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم الاستلام</span>
                  </div>
                ) : reached ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.victory();
                      onClaimBattlePassTier(tier.tier, tier.rewardTokens);
                    }}
                    className="w-full py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-extrabold inline-flex items-center justify-center gap-1"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>استلام</span>
                  </button>
                ) : (
                  <span className="text-center text-[10px] text-slate-500 py-1.5">
                    مغلق حتى {toArabicDigits(tier.xpRequired)} XP
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily & Weekly Quests */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-[#E9AE3B]" />
            <h3 className="font-display text-lg font-extrabold text-white">
              المهام اليومية والأسبوعية
            </h3>
          </div>
          <span className="text-xs text-slate-400">
            تُجدد تلقائياً — أتمم المهام لكسب التوكنز وخبرة الموسم
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {competitive.missions.map((mission) => {
            const pct = Math.min(100, Math.round((mission.progress / mission.target) * 100));
            const readyToClaim = mission.progress >= mission.target && !mission.claimed;
            return (
              <div
                key={mission.id}
                className={`bg-[#131B24] border rounded-2xl p-4 flex flex-col justify-between gap-3 ${
                  mission.claimed
                    ? 'border-emerald-500/35'
                    : readyToClaim
                      ? 'border-[#F5C542]/65'
                      : 'border-white/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold ${
                        mission.period === 'daily' ? 'text-sky-300' : 'text-[#F5C542]'
                      }`}
                    >
                      {mission.period === 'daily' ? 'مهمة يومية' : 'مهمة أسبوعية'}
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-bold tabular-nums">
                      <span className="text-emerald-300 inline-flex items-center gap-1">
                        <Coins className="w-3 h-3" />+{toArabicDigits(mission.rewardTokens)}
                      </span>
                      <span className="text-[#E9AE3B] inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />+{toArabicDigits(mission.rewardSeasonXp)} XP
                      </span>
                    </div>
                  </div>

                  <h4 className="font-display text-sm sm:text-base font-extrabold text-white">
                    {mission.title}
                  </h4>
                  <p className="text-xs text-slate-400">{mission.description}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
                    <span>
                      التقدّم: {toArabicDigits(Math.min(mission.progress, mission.target))} /{' '}
                      {toArabicDigits(mission.target)}
                    </span>
                    <span className="font-mono">{toArabicDigits(pct)}٪</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#0B1117] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        mission.claimed ? 'bg-emerald-400' : 'bg-[#E9AE3B]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {mission.claimed ? (
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 pt-1">
                      <Award className="w-4 h-4" />
                      <span>تم استلام مكافأة المهمة</span>
                    </div>
                  ) : readyToClaim ? (
                    <button
                      type="button"
                      onClick={() => {
                        sound.victory();
                        onClaimMission(mission.id);
                      }}
                      className="w-full py-2 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                    >
                      استلام الجائزة (+{toArabicDigits(mission.rewardTokens)} توكن)
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
