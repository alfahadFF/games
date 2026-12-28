import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  Eye,
  Flag,
  Flame,
  Gem,
  Heart,
  Lock,
  Pause,
  Play,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { ClubFriendMatchItem, ClubWarStanding } from '../types/competitive';
import { ClubInfo } from '../types/social';
import {
  ClubAchievementBadge,
  getClubAchievementBadges,
  getClubRankChallenges,
  getClubRankStatus,
} from '../utils/clubProgression';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { ReportTargetDraft } from './ReportAbuseModal';

function formatMmSs(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${toArabicDigits(String(mins).padStart(2, '0'))}:${toArabicDigits(String(secs).padStart(2, '0'))}`;
}

function renderBadgeIcon(iconKey: ClubAchievementBadge['iconKey'], hex: string) {
  const style = { color: hex };
  switch (iconKey) {
    case 'crown':
      return <Crown className="w-5 h-5" style={style} />;
    case 'gem':
      return <Gem className="w-5 h-5" style={style} />;
    case 'flame':
      return <Flame className="w-5 h-5" style={style} />;
    case 'users':
      return <Users className="w-5 h-5" style={style} />;
    case 'trophy':
      return <Trophy className="w-5 h-5" style={style} />;
    default:
      return <Shield className="w-5 h-5" style={style} />;
  }
}

interface ClubRankAndBadgesCardProps {
  club: ClubInfo;
  clubWarStandings: ClubWarStanding[];
  claimedRewardIds: string[];
  onClaimClubReward: (clubId: string, rewardId: string, tokens: number, title: string) => void;
}

export const ClubRankAndBadgesCard: React.FC<ClubRankAndBadgesCardProps> = ({
  club,
  clubWarStandings,
  claimedRewardIds,
  onClaimClubReward,
}) => {
  const sortedWars = useMemo(
    () => [...clubWarStandings].sort((a, b) => b.warPoints - a.warPoints),
    [clubWarStandings]
  );
  const warIdx = sortedWars.findIndex((c) => c.clubName === club.name);
  const clubWarRank = warIdx >= 0 ? warIdx + 1 : null;
  const clubWarPoints = warIdx >= 0 ? sortedWars[warIdx].warPoints : club.clubXp;

  const rankStatus = useMemo(() => getClubRankStatus(club.clubXp), [club.clubXp]);
  const badges = useMemo(
    () => getClubAchievementBadges(club, clubWarRank),
    [club, clubWarRank]
  );
  const challenges = useMemo(
    () => getClubRankChallenges(club, clubWarRank, clubWarPoints),
    [club, clubWarRank, clubWarPoints]
  );

  const readyClaimsCount =
    badges.filter((b) => b.unlocked && !claimedRewardIds.includes(b.id)).length +
    challenges.filter((c) => c.completed && !claimedRewardIds.includes(c.id)).length;

  return (
    <div className="bg-[#0B1117] border border-[#D99B26]/30 rounded-2xl p-4 sm:p-5 space-y-5">
      {/* Club Rank Progression Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-extrabold ${rankStatus.current.accentBg}`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{rankStatus.current.label}</span>
            </span>
            {clubWarRank !== null && (
              <span className="text-[#F5C542] font-bold tabular-nums">
                · المركز #{toArabicDigits(clubWarRank)} في حرب الأندية
              </span>
            )}
          </div>
          <h5 className="font-display text-sm sm:text-base font-extrabold text-white">
            شارات إنجازات النادي وتحديات المرتبة المتقدمة
          </h5>
          <p className="text-[11px] text-slate-400">
            كلما تقدّم ناديك في الخبرة وحروب الأندية، تفتح شارات ومكافآت توكنز إضافية فورية.
          </p>
        </div>

        <div className="text-left space-y-1 min-w-[190px]">
          <div className="flex items-center justify-between text-[11px] tabular-nums">
            <span className="text-slate-400">
              {rankStatus.next ? `التالي: ${rankStatus.next.label}` : 'أعلى مرتبة'}
            </span>
            <span className="font-mono font-bold text-[#F5C542]">
              {toArabicDigits(club.clubXp)} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#131B24] border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${rankStatus.progressPct}%`,
                backgroundColor: rankStatus.current.hex,
              }}
            />
          </div>
          {rankStatus.next && (
            <p className="text-[10px] text-slate-400 tabular-nums">
              متبقّي {toArabicDigits(rankStatus.xpToNext)} XP للترقية
              {readyClaimsCount > 0 && (
                <span className="text-emerald-400 font-bold">
                  {' '}
                  · {toArabicDigits(readyClaimsCount)} مكافأة جاهزة
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Club Achievement Badges Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h6 className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#F5C542]" />
            <span>شارات إنجازات النادي ({toArabicDigits(badges.filter((b) => b.unlocked).length)} / {toArabicDigits(badges.length)})</span>
          </h6>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {badges.map((badge) => {
            const claimed = claimedRewardIds.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 transition-colors ${
                  badge.unlocked
                    ? 'bg-[#131B24] border-[#D99B26]/45'
                    : 'bg-[#131B24]/55 border-white/8 opacity-85'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${badge.accentHex}1F`,
                      borderColor: badge.unlocked ? `${badge.accentHex}88` : 'rgba(255,255,255,0.12)',
                    }}
                  >
                    {badge.unlocked ? (
                      renderBadgeIcon(badge.iconKey, badge.accentHex)
                    ) : (
                      <Lock className="w-4 h-4 text-slate-500" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1.5 text-[10px]">
                      <span className="font-bold text-slate-400">{badge.tierLabel}</span>
                      <span className="font-mono font-extrabold text-emerald-400 tabular-nums">
                        +{toArabicDigits(badge.rewardTokens)} توكن
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-white truncate">{badge.title}</p>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{badge.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/8">
                  <span className="text-[10px] text-slate-400 tabular-nums">{badge.progressText}</span>
                  {claimed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تم الاستلام</span>
                    </span>
                  ) : badge.unlocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        sound.achievementUnlocked();
                        onClaimClubReward(
                          club.id,
                          badge.id,
                          badge.rewardTokens,
                          `شارة نادي الأصدقاء: ${badge.title}`
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-extrabold whitespace-nowrap shrink-0"
                    >
                      <Coins className="w-3 h-3" />
                      <span>استلام +{toArabicDigits(badge.rewardTokens)}</span>
                    </button>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap shrink-0">
                      قيد التقدّم
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Club Rank Challenges */}
      <div className="space-y-2.5 pt-2 border-t border-white/8">
        <h6 className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5 text-emerald-400" />
          <span>تحديات الترقية ومكافآت التوكنز</span>
        </h6>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {challenges.map((ch) => {
            const claimed = claimedRewardIds.includes(ch.id);
            const pct = Math.min(100, Math.round((ch.currentValue / Math.max(1, ch.targetValue)) * 100));
            return (
              <div
                key={ch.id}
                className="rounded-xl border border-white/10 bg-[#131B24] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-extrabold text-white">{ch.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{ch.description}</p>
                  </div>
                  <span className="text-xs font-mono font-extrabold text-[#F5C542] whitespace-nowrap shrink-0 tabular-nums">
                    +{toArabicDigits(ch.rewardTokens)} توكن
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="h-1.5 rounded-full bg-[#0B1117] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        ch.completed ? 'bg-emerald-400' : 'bg-[#D99B26]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="text-slate-400">
                      {toArabicDigits(ch.currentValue)} / {toArabicDigits(ch.targetValue)} {ch.unitLabel}
                    </span>
                    {claimed ? (
                      <span className="text-emerald-400 font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>مكتمل ومستلم</span>
                      </span>
                    ) : ch.completed ? (
                      <button
                        type="button"
                        onClick={() => {
                          sound.achievementUnlocked();
                          onClaimClubReward(
                            club.id,
                            ch.id,
                            ch.rewardTokens,
                            `تحدي النادي: ${ch.title}`
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] whitespace-nowrap shrink-0"
                      >
                        استلام المكافأة
                      </button>
                    ) : (
                      <span className="text-[#E9AE3B] font-bold">{toArabicDigits(pct)}%</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ClubFriendLiveWatchLobbyProps {
  matches: ClubFriendMatchItem[];
  activeClubName?: string;
  liveRoomCodes: string[];
  onSpectateClubMatch: (matchId: string) => void;
  onLeaveClubSpectate: (matchId: string) => void;
  onLikeClubMatch: (matchId: string) => void;
  onJoinLiveRoomSpectator?: (roomCode: string) => void;
  onReportTarget?: (draft: ReportTargetDraft) => void;
  onCompareOpponent?: (opponentName?: string) => void;
}

export const ClubFriendLiveWatchLobby: React.FC<ClubFriendLiveWatchLobbyProps> = ({
  matches,
  activeClubName,
  liveRoomCodes,
  onSpectateClubMatch,
  onLeaveClubSpectate,
  onLikeClubMatch,
  onJoinLiveRoomSpectator,
  onReportTarget,
  onCompareOpponent,
}) => {
  const [filter, setFilter] = useState<'all' | 'live' | 'finished'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [watchingMatchId, setWatchingMatchId] = useState<string | null>(null);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [heartPulseId, setHeartPulseId] = useState<string | null>(null);

  // Replay playback state for finished matches within limited window
  const [replayStepIdx, setReplayStepIdx] = useState<number>(0);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(true);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const watchingMatch = useMemo(
    () => (watchingMatchId ? matches.find((m) => m.id === watchingMatchId) ?? null : null),
    [matches, watchingMatchId]
  );

  // Auto-advance replay steps when watching a finished match within its limited window
  useEffect(() => {
    if (!watchingMatch || watchingMatch.status !== 'finished' || !replayPlaying) return;
    if (watchingMatch.replayExpiresAt !== null && nowMs > watchingMatch.replayExpiresAt) return;
    const totalMoves = Math.max(1, watchingMatch.moves.length);
    const timer = window.setInterval(() => {
      setReplayStepIdx((prev) => (prev + 1 < totalMoves ? prev + 1 : 0));
    }, 2200);
    return () => window.clearInterval(timer);
  }, [nowMs, replayPlaying, watchingMatch]);

  const filteredMatches = useMemo(() => {
    const base = matches.filter((m) => {
      if (filter === 'live') return m.status === 'live';
      if (filter === 'finished') return m.status === 'finished';
      return true;
    });
    return [...base].sort((a, b) => {
      const aMine = activeClubName && a.clubName === activeClubName ? 1 : 0;
      const bMine = activeClubName && b.clubName === activeClubName ? 1 : 0;
      if (aMine !== bMine) return bMine - aMine;
      if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
      return (b.endedAt ?? b.startedAt) - (a.endedAt ?? a.startedAt);
    });
  }, [activeClubName, filter, matches]);

  const handleOpenSpectate = (match: ClubFriendMatchItem) => {
    const isExpired =
      match.status === 'finished' &&
      match.replayExpiresAt !== null &&
      nowMs > match.replayExpiresAt;
    if (isExpired) return;
    sound.tabSlide();
    onSpectateClubMatch(match.id);
    setWatchingMatchId(match.id);
    setReplayStepIdx(0);
    setReplayPlaying(true);
  };

  const handleCloseSpectate = () => {
    if (watchingMatchId) {
      onLeaveClubSpectate(watchingMatchId);
    }
    setWatchingMatchId(null);
  };

  const handleSendLike = (match: ClubFriendMatchItem) => {
    const isExpired =
      match.status === 'finished' &&
      match.replayExpiresAt !== null &&
      nowMs > match.replayExpiresAt;
    if (isExpired) return;
    sound.click();
    onLikeClubMatch(match.id);
    setLikedIds((prev) => ({ ...prev, [match.id]: true }));
    setHeartPulseId(match.id);
    window.setTimeout(() => {
      setHeartPulseId((curr) => (curr === match.id ? null : curr));
    }, 550);
  };

  const watchingExpired =
    watchingMatch !== null &&
    watchingMatch.status === 'finished' &&
    watchingMatch.replayExpiresAt !== null &&
    nowMs > watchingMatch.replayExpiresAt;

  const activeReplayMove =
    watchingMatch && watchingMatch.moves.length > 0
      ? watchingMatch.status === 'live'
        ? watchingMatch.moves[watchingMatch.moves.length - 1]
        : watchingMatch.moves[Math.min(replayStepIdx, watchingMatch.moves.length - 1)]
      : null;

  return (
    <div className="bg-[#131B24] border border-sky-500/35 rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
              مشاهدة مباريات الأصدقاء المباشرة والإعادة المحدودة
            </h3>
            <p className="text-[11px] text-slate-400">
              شاهد مواجهات أعضاء النادي مباشرة وأرسل إعجابات فورية، أو استعرض المباريات المنتهية قبل انتهاء مهلة ١٠ دقائق.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onCompareOpponent && (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onCompareOpponent();
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#D99B26]/16 hover:bg-[#D99B26] border border-[#F5C542]/50 text-[#FDE68A] hover:text-[#0B1117] text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>مقارنة أداء الخصوم</span>
            </button>
          )}

          {/* Sub-filter tabs */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B1117] border border-white/10 text-xs">
            {[
              { id: 'all' as const, label: 'الكل' },
              { id: 'live' as const, label: 'جارية الآن' },
              { id: 'finished' as const, label: 'منتهية مؤقتاً' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.tabSlide();
                  setFilter(tab.id);
                }}
                className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap shrink-0 transition-colors ${
                  filter === tab.id
                    ? 'bg-[#D99B26] text-[#0B1117]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredMatches.length === 0 ? (
        <div className="bg-[#0B1117] border border-white/8 rounded-xl p-6 text-center space-y-1.5">
          <Eye className="w-6 h-6 text-sky-400 mx-auto" />
          <p className="text-xs font-bold text-white">لا توجد مباريات مطابقة لهذا التصنيف الآن</p>
          <p className="text-[11px] text-slate-400">
            ستظهر هنا أي مباراة مباشرة أو منتهية حديثاً لأعضاء ناديك فور انطلاقها.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredMatches.map((match) => {
            const isFinished = match.status === 'finished';
            const isExpired =
              isFinished && match.replayExpiresAt !== null && nowMs > match.replayExpiresAt;
            const isRealLiveRoom =
              match.status === 'live' && liveRoomCodes.includes(match.roomCode);

            return (
              <div
                key={match.id}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  isExpired
                    ? 'bg-[#0B1117]/65 border-white/8 opacity-80'
                    : match.status === 'live'
                      ? 'bg-[#0B1117] border-emerald-500/40'
                      : 'bg-[#0B1117] border-amber-500/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 font-bold text-[#E9AE3B] min-w-0">
                    <span className="truncate">{match.gameTitle}</span>
                    <span>·</span>
                    <span className="text-slate-300 truncate">{match.clubName}</span>
                    <span>·</span>
                    <span className="font-mono text-slate-400">{match.roomCode}</span>
                  </div>

                  {match.status === 'live' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-extrabold whitespace-nowrap shrink-0">
                      <Radio className="w-3.5 h-3.5" />
                      <span>بث مباشر الآن</span>
                    </span>
                  ) : isExpired ? (
                    <span className="inline-flex items-center gap-1 text-rose-300 font-bold whitespace-nowrap shrink-0">
                      <Lock className="w-3.5 h-3.5" />
                      <span>انتهت مهلة المشاهدة</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-extrabold tabular-nums whitespace-nowrap shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        متبقي{' '}
                        {match.replayExpiresAt
                          ? formatMmSs(match.replayExpiresAt, nowMs)
                          : '٠٠:٠٠'}
                      </span>
                    </span>
                  )}
                </div>

                {/* Players & Score */}
                <div className="flex items-center justify-between gap-2 bg-[#131B24] border border-white/8 rounded-xl px-3.5 py-2.5 tabular-nums">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-white truncate">{match.playerAName}</p>
                    <p className="text-sm font-mono font-extrabold text-emerald-400">
                      {toArabicDigits(match.scoreA)}
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#E9AE3B] px-2">×</span>
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-extrabold text-white truncate">{match.playerBName}</p>
                    <p className="text-sm font-mono font-extrabold text-sky-300">
                      {toArabicDigits(match.scoreB)}
                    </p>
                  </div>
                </div>

                {/* Latest move snippet & Spectator telemetry */}
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 tabular-nums">
                  <p className="truncate">
                    {match.moves.length > 0
                      ? match.moves[match.moves.length - 1].summary
                      : 'بانتظار الحركة الأولى على الطاولة...'}
                  </p>
                  <span className="inline-flex items-center gap-1 text-sky-300 whitespace-nowrap shrink-0">
                    <Eye className="w-3.5 h-3.5" />
                    <span>{toArabicDigits(match.spectatorCount)}</span>
                  </span>
                </div>

                {/* Actions: Watch + Like */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => handleOpenSpectate(match)}
                      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap shrink-0 transition-colors ${
                        isExpired
                          ? 'bg-[#131B24] border border-white/10 text-slate-500 cursor-not-allowed'
                          : match.status === 'live'
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117]'
                      }`}
                    >
                      {isExpired ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>انتهت المهلة المحدودة</span>
                        </>
                      ) : match.status === 'live' ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>مشاهدة مباشرة</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>مشاهدة بعد الانتهاء</span>
                        </>
                      )}
                    </button>

                    {isRealLiveRoom && onJoinLiveRoomSpectator && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onJoinLiveRoomSpectator(match.roomCode);
                        }}
                        className="min-h-[40px] px-3 py-2 rounded-xl bg-[#131B24] hover:bg-[#1A2430] border border-sky-400/40 text-sky-300 text-xs font-bold whitespace-nowrap shrink-0"
                      >
                        دخول الطاولة كمشاهد
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {onCompareOpponent && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onCompareOpponent(match.playerBName);
                        }}
                        title={`مقارنة الأداء مع ${match.playerBName}`}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl bg-[#131B24] hover:bg-[#1A2430] border border-[#D99B26]/35 text-[#FDE68A] text-xs font-bold whitespace-nowrap shrink-0 transition-colors"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>مقارنة</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isExpired}
                      onClick={() => handleSendLike(match)}
                      aria-label="إرسال إعجاب للمباراة"
                      className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 transition-transform duration-150 ${
                        isExpired
                          ? 'bg-[#131B24] border-white/8 text-slate-500 cursor-not-allowed'
                          : likedIds[match.id]
                            ? 'bg-rose-500/20 border-rose-400/60 text-rose-300'
                            : 'bg-[#131B24] hover:bg-rose-950/50 border-white/15 hover:border-rose-400/50 text-slate-200'
                      } ${heartPulseId === match.id ? 'scale-110' : 'scale-100'}`}
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          likedIds[match.id] ? 'fill-rose-400 text-rose-400' : 'text-rose-400'
                        }`}
                      />
                      <span>إعجاب ({toArabicDigits(match.likes)})</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Interactive Live Spectate & Limited Post-Match Replay Viewer Modal */}
      {watchingMatch && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#131B24] border border-[#D99B26]/45 rounded-2xl shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[#0B1117] border-b border-white/10">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#E9AE3B] font-bold">
                  <span>{watchingMatch.gameTitle}</span>
                  <span>·</span>
                  <span>{watchingMatch.clubName}</span>
                  <span>·</span>
                  <span className="font-mono">{watchingMatch.roomCode}</span>
                </div>
                <h4 className="font-display text-lg font-extrabold text-white mt-0.5">
                  {watchingMatch.status === 'live'
                    ? 'مشاهدة مباراة الأصدقاء مباشرة'
                    : 'إعادة محدودة المدة بعد انتهاء المباراة'}
                </h4>
              </div>

              <button
                type="button"
                onClick={handleCloseSpectate}
                aria-label="إغلاق نافذة المشاهدة"
                className="w-10 h-10 rounded-xl bg-[#131B24] hover:bg-white/10 border border-white/12 flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {watchingExpired ? (
              <div className="p-8 text-center space-y-3">
                <Lock className="w-10 h-10 text-rose-400 mx-auto" />
                <h5 className="font-display text-lg font-extrabold text-white">
                  انتهت المهلة المحدودة لمشاهدة هذه المباراة
                </h5>
                <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
                  يُتاح استعراض المباريات المنتهية في نادي الأصدقاء لمدة ١٠ دقائق فقط بعد صافرة النهاية، وقد أُغلقت هذه الإعادة تلقائياً.
                </p>
                <button
                  type="button"
                  onClick={handleCloseSpectate}
                  className="px-5 py-2.5 rounded-xl bg-[#D99B26] text-[#0B1117] font-extrabold text-xs"
                >
                  العودة لردهة النادي
                </button>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                {/* Status & Countdown Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0B1117] border border-white/10 rounded-xl px-4 py-2.5 text-xs tabular-nums">
                  {watchingMatch.status === 'live' ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-300 font-extrabold">
                      <Radio className="w-4 h-4" />
                      <span>بث حي مباشر من الطاولة</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-amber-300 font-extrabold">
                      <Clock className="w-4 h-4" />
                      <span>
                        تُغلق المشاهدة المحدودة تلقائياً خلال:{' '}
                        {watchingMatch.replayExpiresAt
                          ? formatMmSs(watchingMatch.replayExpiresAt, nowMs)
                          : '٠٠:٠٠'}
                      </span>
                    </span>
                  )}

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-sky-300 font-bold">
                      <Eye className="w-3.5 h-3.5" />
                      <span>{toArabicDigits(watchingMatch.spectatorCount)} مشاهد</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-300 font-bold">
                      <Heart className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                      <span>{toArabicDigits(watchingMatch.likes)} إعجاب</span>
                    </span>
                  </div>
                </div>

                {/* Live / Replay Match Table Board */}
                <div className="bg-gradient-to-br from-[#0F241E] via-[#0B1117] to-[#1A160B] border border-[#D99B26]/40 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="grid grid-cols-3 items-center gap-3 text-center tabular-nums">
                    <div className="bg-[#0B1117]/80 border border-emerald-500/35 rounded-xl p-3">
                      <p className="text-[11px] text-emerald-300 font-bold">اللاعب الأول</p>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {watchingMatch.playerAName}
                      </p>
                      <p className="font-mono text-2xl font-extrabold text-emerald-400 mt-1">
                        {toArabicDigits(
                          activeReplayMove ? activeReplayMove.scoreA : watchingMatch.scoreA
                        )}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <span className="inline-block px-3 py-1 rounded-lg bg-[#D99B26]/15 border border-[#F5C542]/40 text-xs font-extrabold text-[#F5C542]">
                        {watchingMatch.status === 'live'
                          ? 'مباشر'
                          : activeReplayMove
                            ? `لقطة ${toArabicDigits(activeReplayMove.step)}/${toArabicDigits(watchingMatch.moves.length)}`
                            : 'نهاية المباراة'}
                      </span>
                      <p className="text-[11px] text-slate-400">{watchingMatch.gameTitle}</p>
                    </div>

                    <div className="bg-[#0B1117]/80 border border-sky-500/35 rounded-xl p-3">
                      <p className="text-[11px] text-sky-300 font-bold">اللاعب الثاني</p>
                      <p className="text-sm font-extrabold text-white truncate mt-0.5">
                        {watchingMatch.playerBName}
                      </p>
                      <p className="font-mono text-2xl font-extrabold text-sky-300 mt-1">
                        {toArabicDigits(
                          activeReplayMove ? activeReplayMove.scoreB : watchingMatch.scoreB
                        )}
                      </p>
                    </div>
                  </div>

                  {activeReplayMove && (
                    <div className="bg-[#0B1117]/90 border border-white/10 rounded-xl px-4 py-3 text-xs flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <span className="text-[#F5C542] font-extrabold">
                          {activeReplayMove.playerName}:
                        </span>{' '}
                        <span className="text-slate-100">{activeReplayMove.summary}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">
                        خطوة #{toArabicDigits(activeReplayMove.step)}
                      </span>
                    </div>
                  )}

                  {/* Replay Controls when watching a finished match within its limited window */}
                  {watchingMatch.status === 'finished' && watchingMatch.moves.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setReplayPlaying((p) => !p)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#131B24] border border-white/15 text-xs font-bold text-white"
                        >
                          {replayPlaying ? (
                            <>
                              <Pause className="w-3.5 h-3.5 text-[#E9AE3B]" />
                              <span>إيقاف مؤقت</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
                              <span>تشغيل الإعادة</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setReplayPlaying(false);
                            setReplayStepIdx((prev) => Math.max(0, prev - 1));
                          }}
                          className="p-1.5 rounded-lg bg-[#131B24] border border-white/15 text-slate-300 hover:text-white"
                          aria-label="الخطوة السابقة"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setReplayPlaying(false);
                            setReplayStepIdx((prev) =>
                              Math.min(watchingMatch.moves.length - 1, prev + 1)
                            );
                          }}
                          className="p-1.5 rounded-lg bg-[#131B24] border border-white/15 text-slate-300 hover:text-white"
                          aria-label="الخطوة التالية"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        {watchingMatch.moves.map((mv, idx) => (
                          <button
                            key={mv.id}
                            type="button"
                            onClick={() => {
                              setReplayPlaying(false);
                              setReplayStepIdx(idx);
                            }}
                            className={`w-7 h-7 rounded-lg text-[11px] font-mono font-bold tabular-nums ${
                              idx === replayStepIdx
                                ? 'bg-[#D99B26] text-[#0B1117]'
                                : 'bg-[#131B24] text-slate-400 hover:text-white border border-white/10'
                            }`}
                          >
                            {toArabicDigits(idx + 1)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Move History List */}
                <div className="max-h-36 overflow-y-auto space-y-1.5 bg-[#0B1117] border border-white/10 rounded-xl p-3 text-xs">
                  {watchingMatch.moves.length === 0 ? (
                    <p className="text-slate-400 text-center py-2">
                      المباراة بدأت للتو — ستظهر النقلات فور حدوثها.
                    </p>
                  ) : (
                    watchingMatch.moves.map((mv, idx) => (
                      <div
                        key={mv.id}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 ${
                          watchingMatch.status === 'finished' && idx === replayStepIdx
                            ? 'bg-[#D99B26]/15 border border-[#F5C542]/40'
                            : ''
                        }`}
                      >
                        <p className="text-slate-200">
                          <strong className="text-[#F5C542] ml-1">
                            #{toArabicDigits(mv.step)} {mv.playerName}:
                          </strong>
                          <span>{mv.summary}</span>
                        </p>
                        <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                          {toArabicDigits(mv.scoreA)} - {toArabicDigits(mv.scoreB)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Footer Actions: Send Like + Report */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSendLike(watchingMatch)}
                      className={`inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold transition-transform duration-150 ${
                        heartPulseId === watchingMatch.id ? 'scale-105' : 'scale-100'
                      }`}
                    >
                      <Heart className="w-4 h-4 fill-white" />
                      <span>أرسل إعجاباً للمباراة ({toArabicDigits(watchingMatch.likes)})</span>
                    </button>

                    {onReportTarget && (
                      <button
                        type="button"
                        onClick={() =>
                          onReportTarget({
                            targetPlayerId: watchingMatch.playerAName,
                            targetPlayerName: watchingMatch.playerAName,
                            contextType: 'replay',
                            contextId: watchingMatch.roomCode,
                          })
                        }
                        className="inline-flex items-center gap-1.5 min-h-[42px] px-3 py-2 rounded-xl bg-[#0B1117] border border-white/12 hover:border-rose-400/50 text-slate-300 hover:text-rose-300 text-xs font-bold"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>إبلاغ</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseSpectate}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B1117] border border-white/15 text-xs font-bold text-slate-200 hover:text-white"
                  >
                    إغلاق المشاهدة
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
