import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flag,
  Medal,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  GlobalLeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardPrizeClaim,
  PeriodPlayerStats,
} from '../types/competitive';
import {
  getLeaderboardPeriodKeys,
  getSeasonDivision,
  TOP3_LEADERBOARD_PRIZES,
} from '../utils/competitiveStorage';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { ReportTargetDraft } from './ReportAbuseModal';

interface GlobalLeaderboardPanelProps {
  entries: GlobalLeaderboardEntry[];
  cloudEntries?: GlobalLeaderboardEntry[];
  selfClientId: string;
  selfPlayerName: string;
  selfElo: number;
  selfClubName: string;
  selfWins: number;
  selfMatchesPlayed: number;
  selfBestStreak: number;
  periodStats: PeriodPlayerStats;
  claimedPrizes: LeaderboardPrizeClaim[];
  periodResets: {
    dailyResetAt: number;
    weeklyResetAt: number;
    monthlyResetAt: number;
  };
  onReportPlayer?: (draft: ReportTargetDraft) => void;
}

const PERIOD_LABELS: Record<
  LeaderboardPeriod,
  { title: string; subtitle: string; pointsLabel: string }
> = {
  weekly: {
    title: 'الترتيب الأسبوعي',
    subtitle: 'أفضل لاعبي الأسبوع مع جوائز توكنز تلقائية للمراكز الثلاثة الأولى',
    pointsLabel: 'نقاط الأسبوع',
  },
  daily: {
    title: 'الترتيب اليومي',
    subtitle: 'تصنيف اليوم يتجدد كل ٢٤ ساعة بمكافآت فورية للمتصدرين',
    pointsLabel: 'نقاط اليوم',
  },
  monthly: {
    title: 'الترتيب الشهري',
    subtitle: 'سباق القمة الشهري لأعلى النقاط وأقوى سلاسل الانتصار',
    pointsLabel: 'نقاط الشهر',
  },
};

function formatCountdown(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (days > 0) {
    return `${toArabicDigits(days)} يوم · ${toArabicDigits(String(hours).padStart(2, '0'))}:${toArabicDigits(String(mins).padStart(2, '0'))}`;
  }
  return `${toArabicDigits(String(hours).padStart(2, '0'))}:${toArabicDigits(String(mins).padStart(2, '0'))}:${toArabicDigits(String(secs).padStart(2, '0'))}`;
}

export const GlobalLeaderboardPanel: React.FC<GlobalLeaderboardPanelProps> = ({
  entries,
  cloudEntries = [],
  selfClientId,
  selfPlayerName,
  selfElo,
  selfClubName,
  selfWins,
  selfMatchesPlayed,
  selfBestStreak,
  periodStats,
  claimedPrizes,
  periodResets,
  onReportPlayer,
}) => {
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly');
  const [queryText, setQueryText] = useState('');
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowTs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const periodKeys = useMemo(() => getLeaderboardPeriodKeys(), []);
  const selfDivision = useMemo(() => getSeasonDivision(selfElo), [selfElo]);

  const mergedEntries = useMemo(() => {
    const map = new Map<string, GlobalLeaderboardEntry>();

    const upsert = (item: GlobalLeaderboardEntry) => {
      const prev = map.get(item.clientId);
      if (!prev) {
        map.set(item.clientId, item);
        return;
      }
      map.set(item.clientId, {
        ...prev,
        ...item,
        dailyPoints: Math.max(prev.dailyPoints, item.dailyPoints),
        weeklyPoints: Math.max(prev.weeklyPoints, item.weeklyPoints),
        monthlyPoints: Math.max(prev.monthlyPoints, item.monthlyPoints),
        elo: Math.max(prev.elo, item.elo),
        wins: Math.max(prev.wins, item.wins),
        matchesPlayed: Math.max(prev.matchesPlayed, item.matchesPlayed),
        bestStreak: Math.max(prev.bestStreak, item.bestStreak),
      });
    };

    for (const item of entries) upsert(item);
    for (const item of cloudEntries) upsert(item);

    // Ensure local player is always accurately reflected in all three timeframes
    upsert({
      clientId: selfClientId,
      playerName: selfPlayerName,
      clubName: selfClubName || 'نادي فرسان ألفا',
      elo: selfElo,
      rankLabel: selfDivision.label,
      dailyPoints: periodStats.dailyPoints,
      weeklyPoints: periodStats.weeklyPoints,
      monthlyPoints: periodStats.monthlyPoints,
      wins: selfWins,
      matchesPlayed: selfMatchesPlayed,
      bestStreak: selfBestStreak,
      updatedAt: Date.now(),
    });

    const getScore = (item: GlobalLeaderboardEntry): number =>
      period === 'daily'
        ? item.dailyPoints
        : period === 'weekly'
          ? item.weeklyPoints
          : item.monthlyPoints;

    return Array.from(map.values()).sort(
      (a, b) => getScore(b) - getScore(a) || b.elo - a.elo || b.wins - a.wins
    );
  }, [
    cloudEntries,
    entries,
    period,
    periodStats.dailyPoints,
    periodStats.monthlyPoints,
    periodStats.weeklyPoints,
    selfBestStreak,
    selfClientId,
    selfClubName,
    selfDivision.label,
    selfElo,
    selfMatchesPlayed,
    selfPlayerName,
    selfWins,
  ]);

  const getPeriodScore = (item: GlobalLeaderboardEntry): number =>
    period === 'daily'
      ? item.dailyPoints
      : period === 'weekly'
        ? item.weeklyPoints
        : item.monthlyPoints;

  const selfRankIndex = mergedEntries.findIndex((e) => e.clientId === selfClientId);
  const selfRank = selfRankIndex >= 0 ? selfRankIndex + 1 : mergedEntries.length;
  const selfEntry = mergedEntries[selfRankIndex] ?? null;

  const filteredRows = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return mergedEntries
      .map((entry, idx) => ({ entry, rank: idx + 1 }))
      .filter(({ entry }) => {
        if (!q) return true;
        return (
          entry.playerName.toLowerCase().includes(q) ||
          entry.clubName.toLowerCase().includes(q) ||
          entry.rankLabel.toLowerCase().includes(q)
        );
      });
  }, [mergedEntries, queryText]);

  const top3 = mergedEntries.slice(0, 3);
  const prizes = TOP3_LEADERBOARD_PRIZES[period];
  const resetTimestamp =
    period === 'daily'
      ? periodResets.dailyResetAt
      : period === 'weekly'
        ? periodResets.weeklyResetAt
        : periodResets.monthlyResetAt;

  const currentPeriodKey =
    period === 'daily'
      ? periodKeys.dailyKey
      : period === 'weekly'
        ? periodKeys.weeklyKey
        : periodKeys.monthlyKey;

  const currentPeriodClaimed = claimedPrizes.find(
    (c) => c.period === period && c.periodKey === currentPeriodKey
  );

  return (
    <div className="space-y-6">
      {/* Header & Period Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#131B24] border border-white/10 rounded-2xl p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#F5C542]">
            <Trophy className="w-4 h-4 shrink-0" />
            <span>لوحة المتصدرين العالمية</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
            {PERIOD_LABELS[period].title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-400">
            {PERIOD_LABELS[period].subtitle}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#0B1117] border border-white/10 rounded-xl self-start lg:self-auto">
          {(
            [
              { id: 'daily' as const, label: 'يومي', icon: Clock },
              { id: 'weekly' as const, label: 'أسبوعي', icon: Trophy },
              { id: 'monthly' as const, label: 'شهري', icon: Calendar },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = period === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.tabSlide();
                  setPeriod(tab.id);
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#D99B26] text-[#0B1117]'
                    : 'text-slate-300 hover:text-white hover:bg-[#1A2430]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Automatic Top-3 Token Payout Strip + Live Countdown */}
      <div className="bg-gradient-to-l from-[#2A1D0B]/70 via-[#131B24] to-[#0E1721] border border-[#D99B26]/40 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
            <Sparkles className="w-4 h-4 text-[#F5C542] shrink-0" />
            <span>جوائز التوكنز التلقائية للمراكز الثلاثة الأولى ({PERIOD_LABELS[period].title})</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs sm:text-sm tabular-nums pt-0.5">
            <span className="font-extrabold text-[#F5C542]">
              المركز ١: +{toArabicDigits(prizes[1])} توكن
            </span>
            <span className="font-bold text-slate-200">
              المركز ٢: +{toArabicDigits(prizes[2])} توكن
            </span>
            <span className="font-bold text-amber-400">
              المركز ٣: +{toArabicDigits(prizes[3])} توكن
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 sm:gap-4 tabular-nums">
          <div className="bg-[#0B1117] border border-white/10 rounded-xl px-3.5 py-2 text-xs">
            <p className="text-slate-400">التوزيع التلقائي وإغلاق الفترة خلال</p>
            <p className="font-mono text-sm font-extrabold text-white mt-0.5" dir="ltr">
              {formatCountdown(resetTimestamp - nowTs)}
            </p>
          </div>

          {currentPeriodClaimed && (
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 bg-emerald-950/40 border border-emerald-500/35 rounded-xl px-3.5 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                استلمت جائزة المركز #{toArabicDigits(currentPeriodClaimed.rank)} (+
                {toArabicDigits(currentPeriodClaimed.prizeTokens)} توكن)
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Top 3 Podium Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {top3.map((player, idx) => {
          const rank = (idx + 1) as 1 | 2 | 3;
          const isSelf = player.clientId === selfClientId;
          const score = getPeriodScore(player);
          const winRate =
            player.matchesPlayed > 0
              ? Math.round((player.wins / player.matchesPlayed) * 100)
              : 0;
          const tierStyle =
            rank === 1
              ? {
                  border: 'border-[#F5C542]/70',
                  bg: 'from-[#3A280B]/70 via-[#131B24] to-[#0E141C]',
                  labelColor: 'text-[#F5C542]',
                  label: 'المركز الأول',
                }
              : rank === 2
                ? {
                    border: 'border-slate-300/50',
                    bg: 'from-slate-700/30 via-[#131B24] to-[#0E141C]',
                    labelColor: 'text-slate-200',
                    label: 'المركز الثاني',
                  }
                : {
                    border: 'border-amber-600/55',
                    bg: 'from-amber-900/35 via-[#131B24] to-[#0E141C]',
                    labelColor: 'text-amber-400',
                    label: 'المركز الثالث',
                  };

          return (
            <div
              key={player.clientId}
              className={`bg-gradient-to-b ${tierStyle.bg} border ${tierStyle.border} rounded-2xl p-5 flex flex-col justify-between gap-4`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#0B1117] border border-white/15 flex items-center justify-center shrink-0">
                    {rank === 1 ? (
                      <Crown className="w-5 h-5 text-[#F5C542]" />
                    ) : (
                      <Medal className={`w-5 h-5 ${tierStyle.labelColor}`} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className={`text-[11px] font-extrabold ${tierStyle.labelColor}`}>
                      {tierStyle.label} {isSelf ? '· أنت' : ''}
                    </p>
                    <h4 className="font-display text-base font-extrabold text-white truncate">
                      {player.playerName}
                    </h4>
                    <p className="text-xs text-slate-400 truncate">{player.clubName}</p>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#F5C542] tabular-nums whitespace-nowrap shrink-0">
                  <Coins className="w-3.5 h-3.5" />
                  +{toArabicDigits(prizes[rank])}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center tabular-nums">
                <div>
                  <p className="text-[11px] text-slate-400">{PERIOD_LABELS[period].pointsLabel}</p>
                  <p className="font-display text-base font-extrabold text-white">
                    {toArabicDigits(score)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">نسبة الفوز</p>
                  <p className="font-display text-base font-extrabold text-emerald-400">
                    {toArabicDigits(winRate)}٪
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">ELO</p>
                  <p className="font-display text-base font-extrabold text-[#E9AE3B]">
                    {toArabicDigits(player.elo)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Self Current Standing Summary Strip */}
      {selfEntry && (
        <div className="bg-[#131B24] border border-[#D99B26]/40 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm tabular-nums">
          <div className="flex flex-wrap items-center gap-3">
            <Award className="w-4 h-4 text-[#F5C542] shrink-0" />
            <span className="font-bold text-white">
              موقعك الحالي ({selfEntry.playerName}): المركز{' '}
              <strong className="text-[#F5C542]">#{toArabicDigits(selfRank)}</strong> من أصل{' '}
              {toArabicDigits(mergedEntries.length)} لاعباً
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-300">
              {PERIOD_LABELS[period].pointsLabel}:{' '}
              <strong className="text-white">{toArabicDigits(getPeriodScore(selfEntry))}</strong>
            </span>
            <span className="text-slate-300">
              التصنيف: <strong className={selfDivision.textClass}>{selfDivision.label}</strong>
            </span>
            {selfRank <= 3 && (
              <span className="text-emerald-400 font-extrabold">
                مؤهل لجائزة +{toArabicDigits(prizes[selfRank as 1 | 2 | 3])} توكن!
              </span>
            )}
          </div>
        </div>
      )}

      {/* Search & Detailed Rankings Table */}
      <div className="bg-[#131B24] border border-white/10 rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display text-base font-extrabold text-white">
            جدول الترتيب التفصيلي ({toArabicDigits(filteredRows.length)})
          </h4>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث عن لاعب أو نادٍ..."
              className="w-full h-9 pr-9 pl-3 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/8 text-[11px] text-slate-400 bg-[#0D141C]">
                <th className="py-3 px-4 font-bold">الترتيب</th>
                <th className="py-3 px-4 font-bold">اللاعب والنادي</th>
                <th className="py-3 px-4 font-bold">التصنيف</th>
                <th className="py-3 px-4 font-bold">{PERIOD_LABELS[period].pointsLabel}</th>
                <th className="py-3 px-4 font-bold">الانتصارات</th>
                <th className="py-3 px-4 font-bold">ELO</th>
                <th className="py-3 px-4 font-bold">الجائزة التلقائية</th>
                {onReportPlayer && <th className="py-3 px-4 font-bold text-center">إبلاغ</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 tabular-nums">
              {filteredRows.map(({ entry, rank }) => {
                const isSelf = entry.clientId === selfClientId;
                const score = getPeriodScore(entry);
                const winRate =
                  entry.matchesPlayed > 0
                    ? Math.round((entry.wins / entry.matchesPlayed) * 100)
                    : 0;
                const prizeForRank = rank <= 3 ? prizes[rank as 1 | 2 | 3] : 0;

                return (
                  <tr
                    key={entry.clientId}
                    className={
                      isSelf
                        ? 'bg-[#D99B26]/12 text-white'
                        : 'hover:bg-white/[0.02] text-slate-200'
                    }
                  >
                    <td className="py-3 px-4 font-mono font-extrabold">
                      <span
                        className={
                          rank === 1
                            ? 'text-[#F5C542]'
                            : rank === 2
                              ? 'text-slate-200'
                              : rank === 3
                                ? 'text-amber-400'
                                : 'text-slate-400'
                        }
                      >
                        #{toArabicDigits(rank)}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">
                        {entry.playerName}
                        {isSelf && (
                          <span className="mr-2 text-[11px] font-extrabold text-[#F5C542]">
                            (أنت)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400">{entry.clubName}</div>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-300">{entry.rankLabel}</td>
                    <td className="py-3 px-4 font-mono font-extrabold text-white">
                      {toArabicDigits(score)}
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {toArabicDigits(entry.wins)} فوز ({toArabicDigits(winRate)}٪)
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[#E9AE3B]">
                      {toArabicDigits(entry.elo)}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold">
                      {prizeForRank > 0 ? (
                        <span className="text-emerald-400">
                          +{toArabicDigits(prizeForRank)} توكن
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    {onReportPlayer && (
                      <td className="py-3 px-4 text-center">
                        {!isSelf ? (
                          <button
                            type="button"
                            onClick={() =>
                              onReportPlayer({
                                targetPlayerId: entry.clientId,
                                targetPlayerName: entry.playerName,
                                contextType: 'profile',
                                contextId: `leaderboard_${period}_${entry.clientId}`,
                              })
                            }
                            aria-label={`الإبلاغ عن ${entry.playerName}`}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Automatic Top-3 Prize History */}
      {claimedPrizes.length > 0 && (
        <div className="bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-3">
          <h4 className="font-display text-base font-extrabold text-white">
            سجل جوائز المتصدرين المستلمة تلقائياً
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {claimedPrizes.slice(0, 6).map((claim) => (
              <div
                key={claim.id}
                className="bg-[#0B1117] border border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs tabular-nums"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-white">
                    {PERIOD_LABELS[claim.period].title} · المركز #{toArabicDigits(claim.rank)}
                  </p>
                  <p className="text-slate-400">
                    الفترة: {claim.periodKey} · النقاط: {toArabicDigits(claim.score)}
                  </p>
                </div>
                <span className="font-mono font-extrabold text-emerald-400 whitespace-nowrap">
                  +{toArabicDigits(claim.prizeTokens)} توكن
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
