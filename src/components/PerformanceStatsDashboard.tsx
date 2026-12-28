import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Flame,
  Gamepad2,
  Play,
  Search,
  Shield,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  ClubFriendMatchItem,
  ClubWarStanding,
  CompetitiveState,
  MatchReplayRecord,
} from '../types/competitive';
import { GameMeta, LaunchMode, UserProgress } from '../types/game';
import { SocialArenaState } from '../types/social';
import { getSeasonDivision } from '../utils/competitiveStorage';
import { toArabicDigits } from '../utils/storage';
import {
  computeSoloSummary,
  computeTeamSummary,
  EloTimelinePoint,
  exportReplaysToCsv,
  getLaunchModeLabel,
} from '../utils/statsAnalytics';

type StatsTab = 'overview' | 'solo' | 'team' | 'history';
type TopGameSort = 'plays' | 'bestScore' | 'xp';

interface PerformanceStatsDashboardProps {
  playerName: string;
  progress: UserProgress;
  competitive: CompetitiveState;
  socialArena: SocialArenaState;
  clubWarStandings: ClubWarStanding[];
  clubFriendMatches: ClubFriendMatchItem[];
  games: GameMeta[];
  onLaunchGame: (gameId: string, mode?: LaunchMode) => void;
  onOpenClubs: () => void;
  onOpenChallenges: () => void;
}

const formatNum = (n: number) =>
  toArabicDigits(Math.round(n).toLocaleString('en-US').replace(/,/g, '،'));

const formatRelativeAr = (ts: number) => {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'الآن';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `منذ ${toArabicDigits(mins)} د`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `منذ ${toArabicDigits(hrs)} س`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `منذ ${toArabicDigits(days)} يوم`;
  return new Date(ts).toLocaleDateString('ar-SA');
};

interface DonutRingProps {
  pct: number;
  label: string;
  sublabel?: string;
  size?: number;
  strokeColor?: string;
}

const WinRateDonutRing: React.FC<DonutRingProps> = ({
  pct,
  label,
  sublabel,
  size = 112,
  strokeColor = '#1EA85B',
}) => {
  const safePct = Math.max(0, Math.min(100, pct));
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safePct / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className="font-mono text-lg sm:text-xl font-extrabold text-white tabular-nums">
          {toArabicDigits(safePct)}٪
        </span>
        <span className="text-[10px] font-bold text-zinc-400">{label}</span>
        {sublabel && <span className="text-[9px] text-zinc-500">{sublabel}</span>}
      </div>
    </div>
  );
};

interface EloLineChartProps {
  points: EloTimelinePoint[];
}

const EloAreaChart: React.FC<EloLineChartProps> = ({ points }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(Math.max(0, points.length - 1));
  const width = 620;
  const height = 210;
  const padX = 36;
  const padTop = 20;
  const padBottom = 34;

  const elos = points.map((p) => p.elo);
  const minVal = Math.min(...elos) - 20;
  const maxVal = Math.max(...elos) + 20;
  const range = Math.max(40, maxVal - minVal);

  const getX = (idx: number) =>
    points.length <= 1
      ? width / 2
      : padX + (idx / (points.length - 1)) * (width - padX * 2);

  const getY = (val: number) =>
    padTop + ((maxVal - val) / range) * (height - padTop - padBottom);

  const lineCoords = points.map((p, i) => `${getX(i).toFixed(1)},${getY(p.elo).toFixed(1)}`);
  const linePath = `M ${lineCoords.join(' L ')}`;
  const areaPath = `${linePath} L ${getX(points.length - 1).toFixed(1)},${height - padBottom} L ${getX(0).toFixed(1)},${height - padBottom} Z`;

  const clampedIdx = Math.min(selectedIdx, Math.max(0, points.length - 1));
  const activePoint = points[clampedIdx] ?? points[0];

  const yTicks = [maxVal - 10, (maxVal + minVal) / 2, minVal + 10];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-zinc-300">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F3CB6E]" />
          <span className="font-bold">{activePoint.gameTitle}</span>
          <span className="text-zinc-500">({activePoint.label})</span>
        </div>
        <div className="flex items-center gap-3 tabular-nums">
          <span className="font-mono font-extrabold text-white">
            ELO {formatNum(activePoint.elo)}
          </span>
          {activePoint.delta !== 0 && (
            <span
              className={`inline-flex items-center gap-0.5 font-mono font-extrabold text-[11px] px-2 py-0.5 rounded-md border ${
                activePoint.delta > 0
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
              }`}
            >
              {activePoint.delta > 0 ? (
                <ArrowUp className="w-3 h-3" />
              ) : (
                <ArrowDown className="w-3 h-3" />
              )}
              <span>
                {activePoint.delta > 0 ? '+' : ''}
                {toArabicDigits(activePoint.delta)}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="pro-panel-recessed rounded-xl p-2 sm:p-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[320px] h-[180px] sm:h-[210px] select-none"
          role="img"
          aria-label="منحنى تطور تصنيف ELO"
        >
          <defs>
            <linearGradient id="eloFillGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#D9A441" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#D9A441" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick, idx) => {
            const y = getY(tick);
            return (
              <g key={idx}>
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={y}
                  y2={y}
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray="4 4"
                />
                <text
                  x={padX - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill="#8B92A0"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  {Math.round(tick)}
                </text>
              </g>
            );
          })}

          <path d={areaPath} fill="url(#eloFillGrad)" />
          <path
            d={linePath}
            fill="none"
            stroke="#F3CB6E"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {points.map((pt, idx) => {
            const x = getX(idx);
            const y = getY(pt.elo);
            const isActive = idx === clampedIdx;
            const fill =
              idx === 0 ? '#94A3B8' : pt.won ? '#22C55E' : '#F43F5E';
            return (
              <g
                key={`${pt.index}_${pt.playedAt}`}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => setSelectedIdx(idx)}
                className="cursor-pointer"
              >
                {isActive && (
                  <circle cx={x} cy={y} r="10" fill={fill} opacity="0.22" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={isActive ? 5.5 : 3.8}
                  fill={fill}
                  stroke="#14161B"
                  strokeWidth="2"
                />
                {(idx === 0 ||
                  idx === points.length - 1 ||
                  points.length <= 8 ||
                  idx % Math.ceil(points.length / 6) === 0) && (
                  <text
                    x={x}
                    y={height - 10}
                    textAnchor="middle"
                    fill="#9CA3AF"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const PerformanceStatsDashboard: React.FC<PerformanceStatsDashboardProps> = ({
  playerName,
  progress,
  competitive,
  socialArena,
  clubWarStandings,
  clubFriendMatches,
  games,
  onLaunchGame,
  onOpenClubs,
  onOpenChallenges,
}) => {
  const [activeTab, setActiveTab] = useState<StatsTab>('overview');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(
    socialArena.activeClubId
  );
  const [topGameSort, setTopGameSort] = useState<TopGameSort>('plays');

  // Match History filters
  const [historySearch, setHistorySearch] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'won' | 'lost'>('all');
  const [modeFilter, setModeFilter] = useState<LaunchMode | 'all'>('all');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const solo = useMemo(
    () => computeSoloSummary(progress, competitive, games),
    [progress, competitive, games]
  );

  const team = useMemo(
    () => computeTeamSummary(socialArena, clubWarStandings, clubFriendMatches, selectedClubId),
    [socialArena, clubWarStandings, clubFriendMatches, selectedClubId]
  );

  const division = getSeasonDivision(competitive.elo);

  const sortedTopGames = useMemo(() => {
    const list = [...solo.topGames];
    if (topGameSort === 'bestScore') {
      return list.sort((a, b) => b.bestScore - a.bestScore || b.plays - a.plays);
    }
    if (topGameSort === 'xp') {
      return list.sort((a, b) => b.xp - a.xp || b.plays - a.plays);
    }
    return list.sort((a, b) => b.plays - a.plays || b.bestScore - a.bestScore);
  }, [solo.topGames, topGameSort]);

  const filteredReplays = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return competitive.replays.filter((r) => {
      if (outcomeFilter === 'won' && !r.won) return false;
      if (outcomeFilter === 'lost' && r.won) return false;
      if (modeFilter !== 'all' && r.mode !== modeFilter) return false;
      if (
        q &&
        !`${r.gameTitle} ${r.opponentName} ${r.roomName}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [competitive.replays, historySearch, outcomeFilter, modeFilter]);

  const maxPeriodPoints = Math.max(
    1,
    competitive.periodStats.dailyPoints,
    competitive.periodStats.weeklyPoints,
    competitive.periodStats.monthlyPoints
  );

  const maxWarPoints = Math.max(
    1,
    ...team.warStandingsSorted.map((w) => w.warPoints)
  );

  const handleExportCsv = () => {
    if (filteredReplays.length === 0) {
      setExportNotice('لا توجد مباريات لتصديرها حالياً.');
      window.setTimeout(() => setExportNotice(null), 2600);
      return;
    }
    const csv = exportReplaysToCsv(filteredReplays);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alfa-games-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setExportNotice(`تم تصدير ${toArabicDigits(filteredReplays.length)} مباراة إلى ملف CSV.`);
    window.setTimeout(() => setExportNotice(null), 3000);
  };

  const renderMatchRow = (match: MatchReplayRecord) => {
    const isExpanded = expandedMatchId === match.id;
    return (
      <div
        key={match.id}
        className="rounded-xl bg-[#1A1D23] border border-white/[0.08] overflow-hidden transition-colors hover:border-[#D9A441]/35"
      >
        <button
          type="button"
          onClick={() => setExpandedMatchId(isExpanded ? null : match.id)}
          className="w-full p-3.5 sm:p-4 text-right flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-10 h-10 rounded-xl border flex items-center justify-center font-extrabold text-xs shrink-0 ${
                match.won
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/45 text-rose-300'
              }`}
            >
              {match.won ? 'فوز' : 'خسارة'}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-extrabold text-white truncate">
                  {match.gameTitle}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/[0.06] text-zinc-300">
                  {getLaunchModeLabel(match.mode)}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                ضد <strong className="text-zinc-200">{match.opponentName}</strong> · {match.roomName} ·{' '}
                {formatRelativeAr(match.playedAt)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0 tabular-nums">
            <div className="text-left">
              <div className="font-mono text-sm font-extrabold text-[#F3CB6E]">
                {formatNum(match.multipliedScore)}
              </div>
              <div className="text-[10px] text-zinc-500">نقطة مضاعفة</div>
            </div>

            <div className="hidden sm:block text-left">
              <div className="font-mono text-xs font-extrabold text-sky-300">
                {toArabicDigits(match.decisionAccuracyPct)}٪
              </div>
              <div className="text-[10px] text-zinc-500">دقة القرار</div>
            </div>

            <div className="hidden md:block text-left">
              <div className="font-mono text-xs font-extrabold text-zinc-200">
                {toArabicDigits((match.avgReactionMs / 1000).toFixed(1))} ث
              </div>
              <div className="text-[10px] text-zinc-500">سرعة الرد</div>
            </div>

            <span
              className={`inline-flex items-center gap-0.5 font-mono text-xs font-extrabold px-2 py-1 rounded-lg border ${
                match.eloDelta >= 0
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300'
              }`}
            >
              {match.eloDelta >= 0 ? '+' : ''}
              {toArabicDigits(match.eloDelta)}
            </span>

            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-zinc-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-zinc-400" />
            )}
          </div>
        </button>

        {isExpanded && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] bg-[#13151A] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-zinc-300">
                النقاط الأساسية: <strong className="font-mono text-white">{formatNum(match.rawScore)}</strong> ·
                دقة القرار: <strong className="font-mono text-sky-300">{toArabicDigits(match.decisionAccuracyPct)}٪</strong> ·
                متوسط الاستجابة:{' '}
                <strong className="font-mono text-amber-300">
                  {toArabicDigits((match.avgReactionMs / 1000).toFixed(2))} ثانية
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onLaunchGame(match.gameId, match.mode)}
                className="pro-gold-btn h-8 px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>إعادة التحدي</span>
              </button>
            </div>

            {match.steps.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {match.steps.map((st) => (
                  <div
                    key={st.step}
                    className={`rounded-xl border p-3 text-xs space-y-1 ${
                      st.quality === 'optimal'
                        ? 'bg-emerald-950/25 border-emerald-500/35'
                        : st.quality === 'good'
                          ? 'bg-sky-950/20 border-sky-500/30'
                          : 'bg-amber-950/25 border-amber-500/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-white">{st.phase}</span>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {toArabicDigits((st.reactionMs / 1000).toFixed(1))} ث
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-300">{st.actionSummary}</p>
                    <p className="text-[10px] text-[#F3CB6E] leading-relaxed">{st.coachNote}</p>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] text-zinc-400 border-r-2 border-[#D9A441] pr-2.5">
              {match.summaryAdvice}
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-24 lg:pb-12 space-y-6">
      {/* Hero Summary Card */}
      <div className="pro-panel rounded-3xl p-5 sm:p-7 overflow-hidden relative">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
            <WinRateDonutRing
              pct={solo.winRatePct}
              label="نسبة الفوز"
              sublabel={`${formatNum(solo.wins)} / ${formatNum(solo.totalMatches)}`}
              size={118}
              strokeColor="#1FB663"
            />

            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white truncate">
                  إحصائيات الأداء والسجل التفصيلي
                </h1>
                <span
                  className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold ${division.bgClass} ${division.borderClass} ${division.textClass}`}
                >
                  {division.label} · {formatNum(competitive.elo)} ELO
                </span>
              </div>
              <p className="text-xs sm:text-sm text-zinc-400 max-w-xl">
                تحليل شامل لأداء <strong className="text-white">{playerName}</strong> الفردي وأداء{' '}
                <strong className="text-[#F3CB6E]">{team.club?.name ?? 'نادي ألفا'}</strong> الجماعي عبر جميع الألعاب والأطوار.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-bold tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{formatNum(solo.wins)} فوز</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-300">
                  <Activity className="w-3.5 h-3.5" />
                  <span>{formatNum(solo.losses)} خسارة</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#F3CB6E]">
                  <Flame className="w-3.5 h-3.5" />
                  <span>سلسلة الفوز: {toArabicDigits(competitive.winStreak)}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-sky-300">
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>
                    {toArabicDigits(solo.gamesTried)} / {toArabicDigits(solo.totalGames)} لعبة مجرّبة
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenChallenges}
              className="pro-emerald-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5"
            >
              <Swords className="w-4 h-4" />
              <span>تحدٍ جديد</span>
            </button>
            <button
              type="button"
              onClick={onOpenClubs}
              className="pro-gunmetal-btn h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Shield className="w-4 h-4 text-[#F3CB6E]" />
              <span>إدارة النادي</span>
            </button>
          </div>
        </div>

        {/* Glossy Royal Indigo Navigation Tabs */}
        <div className="mt-6 pt-5 border-t border-white/[0.08]">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 rounded-2xl bg-[#101216] border border-white/[0.07]">
            {(
              [
                { id: 'overview', label: 'نظرة عامة شاملة', icon: BarChart3 },
                { id: 'solo', label: 'الأداء الفردي', icon: Target },
                { id: 'team', label: 'الأداء الجماعي والأندية', icon: Users },
                {
                  id: 'history',
                  label: `سجل المباريات (${toArabicDigits(competitive.replays.length)})`,
                  icon: Clock,
                },
              ] as { id: StatsTab; label: string; icon: React.FC<{ className?: string }> }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                    active
                      ? 'pro-indigo-tab text-white'
                      : 'ui-3d-nav-item text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 KPI Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              {
                label: 'أعلى تصنيف (Peak ELO)',
                value: formatNum(competitive.peakElo),
                sub:
                  solo.netEloDelta !== 0
                    ? `صافي آخر الجولات: ${solo.netEloDelta > 0 ? '+' : ''}${toArabicDigits(solo.netEloDelta)}`
                    : 'مستقر في الموسم الحالي',
                icon: TrendingUp,
                color: 'text-[#F3CB6E]',
              },
              {
                label: 'إجمالي الجولات المسجلة',
                value: formatNum(solo.totalLibraryPlays || solo.totalMatches),
                sub: `${formatNum(solo.totalMatches)} مباراة تنافسية`,
                icon: Gamepad2,
                color: 'text-emerald-300',
              },
              {
                label: 'متوسط دقة القرار',
                value: solo.avgAccuracyPct > 0 ? `${toArabicDigits(solo.avgAccuracyPct)}٪` : '—',
                sub: solo.avgAccuracyPct > 0 ? `ثبات الأداء: ${toArabicDigits(solo.consistencyPct)}٪` : 'العب مباراة للقياس',
                icon: Target,
                color: 'text-sky-300',
              },
              {
                label: 'متوسط سرعة الاستجابة',
                value:
                  solo.avgReactionMs > 0
                    ? `${toArabicDigits((solo.avgReactionMs / 1000).toFixed(2))} ث`
                    : '—',
                sub: solo.avgReactionMs > 0 ? `مؤشر السرعة: ${toArabicDigits(solo.speedIndexPct)}٪` : 'بانتظار بيانات جولة',
                icon: Zap,
                color: 'text-violet-300',
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="ui-3d-card pro-panel rounded-2xl p-4 sm:p-5 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs font-bold text-zinc-400">
                      {kpi.label}
                    </span>
                    <Icon className={`w-4 h-4 shrink-0 ${kpi.color}`} />
                  </div>
                  <div className={`font-mono text-2xl sm:text-3xl font-extrabold tabular-nums ${kpi.color}`}>
                    {kpi.value}
                  </div>
                  <span className="text-[11px] text-zinc-500">{kpi.sub}</span>
                </div>
              );
            })}
          </div>

          {/* Elo Progression Chart + Period Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 pro-panel rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                    منحنى تطور التصنيف التنافسي (ELO)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    انقر أو مرّر المؤشر على أي نقطة لعرض تفاصيل الجولة والتغيّر في النقاط.
                  </p>
                </div>
                <TrendingUp className="w-5 h-5 text-[#F3CB6E] shrink-0" />
              </div>
              <EloAreaChart points={solo.eloTimeline} />
            </div>

            <div className="lg:col-span-4 pro-panel rounded-2xl p-5 space-y-4 flex flex-col">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                  ملخص الفترات الزمنية
                </h2>
                <Calendar className="w-5 h-5 text-emerald-400" />
              </div>

              <div className="space-y-4 flex-1 flex flex-col justify-center">
                {[
                  {
                    label: 'الأداء اليومي',
                    points: competitive.periodStats.dailyPoints,
                    wins: competitive.periodStats.dailyWins,
                    bar: 'from-emerald-400 to-emerald-600',
                  },
                  {
                    label: 'الأداء الأسبوعي',
                    points: competitive.periodStats.weeklyPoints,
                    wins: competitive.periodStats.weeklyWins,
                    bar: 'from-[#F3CB6E] to-[#B88022]',
                  },
                  {
                    label: 'الأداء الشهري',
                    points: competitive.periodStats.monthlyPoints,
                    wins: competitive.periodStats.monthlyWins,
                    bar: 'from-indigo-400 to-violet-600',
                  },
                ].map((period) => {
                  const widthPct = Math.max(
                    period.points > 0 ? 8 : 0,
                    Math.round((period.points / maxPeriodPoints) * 100)
                  );
                  return (
                    <div key={period.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-zinc-200">{period.label}</span>
                        <span className="font-mono font-extrabold text-white tabular-nums">
                          {formatNum(period.points)} نقطة ·{' '}
                          <span className="text-emerald-300">{toArabicDigits(period.wins)} فوز</span>
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-[#0E1014] overflow-hidden border border-white/[0.06]">
                        <div
                          className={`h-full rounded-full bg-gradient-to-l ${period.bar} transition-all duration-700`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-zinc-400">
                <span>أفضل نتيجة مسجلة</span>
                <span className="font-mono font-extrabold text-[#F3CB6E]">
                  {formatNum(solo.bestScoreOverall)}
                </span>
              </div>
            </div>
          </div>

          {/* Category Breakdown + Modes Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="pro-panel rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                توزيع اللعب حسب فئات الألعاب
              </h2>
              <div className="space-y-3">
                {solo.categoryStats.slice(0, 6).map((cat) => (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-200">
                        {cat.label}{' '}
                        <span className="text-[10px] text-zinc-500">
                          ({toArabicDigits(cat.gamesTried)}/{toArabicDigits(cat.totalGamesInCat)} لعبة)
                        </span>
                      </span>
                      <span className="font-mono font-bold text-[#F3CB6E] tabular-nums">
                        {formatNum(cat.plays)} جولة ({toArabicDigits(cat.sharePct)}٪)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#0E1014] overflow-hidden border border-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#F3CB6E] via-[#D9A441] to-[#1EA85B] transition-all duration-700"
                        style={{ width: `${Math.max(cat.plays > 0 ? 5 : 0, cat.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pro-panel rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                مقارنة الأداء حسب أنماط اللعب
              </h2>
              <div className="space-y-3">
                {solo.modeStats.map((m) => (
                  <div
                    key={m.mode}
                    className="rounded-xl bg-[#181B21] border border-white/[0.06] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-extrabold ${m.accentClass}`}>{m.label}</span>
                      <span className="font-mono text-zinc-300 tabular-nums">
                        {formatNum(m.wins)} فوز / {formatNum(m.matches)} مباراة ({toArabicDigits(m.winRatePct)}٪)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0D0F13] overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-l ${m.barClass} transition-all duration-700`}
                        style={{ width: `${m.matches > 0 ? Math.max(6, m.winRatePct) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SOLO PERFORMANCE */}
      {activeTab === 'solo' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Skill Profile */}
            <div className="lg:col-span-5 pro-panel rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F3CB6E]" />
                <span>مؤشرات المهارة الفردية</span>
              </h2>
              <div className="space-y-3.5">
                {[
                  { label: 'دقة اتخاذ القرار', val: solo.avgAccuracyPct, color: 'from-sky-400 to-indigo-500' },
                  { label: 'مؤشر سرعة البديهة', val: solo.speedIndexPct, color: 'from-amber-400 to-[#D9A441]' },
                  { label: 'ثبات واستقرار المستوى', val: solo.consistencyPct, color: 'from-emerald-400 to-teal-500' },
                  {
                    label: 'نسبة الفوز الكلية',
                    val: solo.winRatePct,
                    color: 'from-[#F3CB6E] to-[#16984E]',
                  },
                  {
                    label: 'تغطية مكتبة الألعاب',
                    val: Math.round((solo.gamesTried / Math.max(1, solo.totalGames)) * 100),
                    color: 'from-violet-400 to-purple-600',
                  },
                ].map((skill) => (
                  <div key={skill.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-zinc-200">{skill.label}</span>
                      <span className="font-mono font-extrabold text-white tabular-nums">
                        {toArabicDigits(skill.val)}٪
                      </span>
                    </div>
                    <div className="h-3 rounded-full bg-[#0E1014] overflow-hidden border border-white/[0.07]">
                      <div
                        className={`h-full rounded-full bg-gradient-to-l ${skill.color} transition-all duration-700`}
                        style={{ width: `${Math.max(skill.val > 0 ? 4 : 0, skill.val)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Personal Records Showcase */}
            <div className="lg:col-span-7 pro-panel rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                <span>الأرقام القياسية الشخصية</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: 'أعلى نتيجة محققة', value: formatNum(solo.bestScoreOverall), icon: Trophy, cls: 'text-[#F3CB6E]' },
                  { label: 'متوسط نقاط الجولة', value: formatNum(solo.avgMultipliedScore), icon: BarChart3, cls: 'text-emerald-300' },
                  { label: 'أطول سلسلة يومية', value: `${toArabicDigits(progress.dailyStreak)} يوم`, icon: Flame, cls: 'text-orange-300' },
                  { label: 'أفضل ذكاء سريع', value: formatNum(progress.bestBrainBlitzScore ?? 0), icon: Zap, cls: 'text-violet-300' },
                  { label: 'القواعد المتقنة', value: toArabicDigits(solo.masteredRulesCount), icon: BookOpen, cls: 'text-sky-300' },
                  { label: 'الأوسمة المفتوحة', value: toArabicDigits(solo.badgesCount), icon: Award, cls: 'text-amber-300' },
                ].map((rec) => {
                  const Icon = rec.icon;
                  return (
                    <div
                      key={rec.label}
                      className="pro-panel-recessed rounded-xl p-3.5 space-y-1.5"
                    >
                      <Icon className={`w-4 h-4 ${rec.cls}`} />
                      <div className={`font-mono text-xl font-extrabold tabular-nums ${rec.cls}`}>
                        {rec.value}
                      </div>
                      <div className="text-[11px] font-bold text-zinc-400">{rec.label}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sortable Top Games Table */}
          <div className="pro-panel rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                أكثر الألعاب لعباً وأفضل نتائجك ({toArabicDigits(sortedTopGames.length)})
              </h2>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'plays', label: 'الأكثر لعباً' },
                    { id: 'bestScore', label: 'أعلى نتيجة' },
                    { id: 'xp', label: 'الخبرة XP' },
                  ] as { id: TopGameSort; label: string }[]
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setTopGameSort(s.id)}
                    className={`px-3 py-1.5 rounded-lg border text-[11px] font-extrabold transition-colors ${
                      topGameSort === s.id
                        ? 'bg-[#D9A441]/25 border-[#F3CB6E] text-[#F3CB6E]'
                        : 'bg-[#121418] border-white/[0.08] text-zinc-400 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {sortedTopGames.length === 0 ? (
              <div className="pro-panel-recessed rounded-xl p-6 text-center space-y-2">
                <p className="text-sm font-bold text-zinc-300">لا توجد جولات مسجلة بعد</p>
                <p className="text-xs text-zinc-500">
                  ابدأ أي لعبة من المكتبة لتظهر نتائجك وإحصائياتك التفصيلية هنا مباشرة.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-zinc-400">
                      <th className="py-2.5 px-3 font-bold">اللعبة</th>
                      <th className="py-2.5 px-3 font-bold">الفئة</th>
                      <th className="py-2.5 px-3 font-bold">الجولات</th>
                      <th className="py-2.5 px-3 font-bold">أعلى نتيجة</th>
                      <th className="py-2.5 px-3 font-bold">نسبة الفوز</th>
                      <th className="py-2.5 px-3 font-bold">الخبرة والرتبة</th>
                      <th className="py-2.5 px-3 font-bold text-left">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {sortedTopGames.slice(0, 15).map((g) => (
                      <tr key={g.gameId} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-3 px-3 font-extrabold text-white">{g.title}</td>
                        <td className="py-3 px-3 text-zinc-400">{g.categoryLabel}</td>
                        <td className="py-3 px-3 font-mono font-bold text-zinc-200 tabular-nums">
                          {formatNum(g.plays)}
                        </td>
                        <td className="py-3 px-3 font-mono font-extrabold text-[#F3CB6E] tabular-nums">
                          {formatNum(g.bestScore)}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-emerald-300 tabular-nums">
                          {g.winRatePct !== null
                            ? `${toArabicDigits(g.winRatePct)}٪ (${toArabicDigits(g.replayWins)}/${toArabicDigits(g.replayMatches)})`
                            : '—'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-mono font-bold text-sky-300">{formatNum(g.xp)} XP</span>
                          <span className="text-[10px] text-zinc-500 mr-1.5">· {g.rankLabel}</span>
                        </td>
                        <td className="py-3 px-3 text-left">
                          <button
                            type="button"
                            onClick={() => onLaunchGame(g.gameId, 'standard')}
                            className="pro-gold-btn h-7 px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>العب</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TEAM & CLUBS PERFORMANCE */}
      {activeTab === 'team' && (
        <div className="space-y-6">
          {/* Club Selector + Overview */}
          <div className="pro-panel rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="w-11 h-11 rounded-2xl border border-white/15 flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${team.club?.emblemColor ?? '#D9A441'}22`,
                  }}
                >
                  <Shield
                    className="w-5 h-5"
                    style={{ color: team.club?.emblemColor ?? '#F3CB6E' }}
                  />
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-white">
                    {team.club?.name ?? 'لا يوجد نادٍ نشط'}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    {team.club?.motto ?? 'انضم إلى نادٍ للمنافسة في حروب الأندية والبطولات الجماعية'}
                  </p>
                </div>
              </div>

              {team.allClubs.length > 1 && (
                <select
                  value={team.club?.id ?? ''}
                  onChange={(e) => setSelectedClubId(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#101216] border border-white/[0.12] text-xs font-bold text-white focus:outline-none focus:border-[#D9A441]"
                >
                  {team.allClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              <div className="md:col-span-3 flex justify-center">
                <WinRateDonutRing
                  pct={team.teamWinRatePct}
                  label="فوز الفريق"
                  sublabel={`${formatNum(team.totalWins)} / ${formatNum(team.totalMatches)}`}
                  size={122}
                  strokeColor="#D9A441"
                />
              </div>

              <div className="md:col-span-9 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    label: 'المركز في حرب الأندية',
                    value: team.warRank ? `#${toArabicDigits(team.warRank)}` : '—',
                    sub:
                      team.warGapToFirst > 0
                        ? `فارق ${formatNum(team.warGapToFirst)} نقطة عن الأول`
                        : 'متصدر السباق!',
                    color: 'text-[#F3CB6E]',
                  },
                  {
                    label: 'نقاط حرب الأندية',
                    value: formatNum(team.warPoints),
                    sub: team.warLeaderName,
                    color: 'text-emerald-300',
                  },
                  {
                    label: 'إجمالي الكؤوس والبطولات',
                    value: toArabicDigits((team.club?.trophies ?? 0) + team.clubTournamentsWon),
                    sub: `${toArabicDigits(team.tournamentsWonCount)} تتويج للأعضاء`,
                    color: 'text-sky-300',
                  },
                  {
                    label: 'خبرة النادي (XP)',
                    value: formatNum(team.club?.clubXp ?? 0),
                    sub: `${toArabicDigits(team.membersSorted.length)} أعضاء نشطين`,
                    color: 'text-violet-300',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="pro-panel-recessed rounded-xl p-3.5 space-y-1"
                  >
                    <div className="text-[10px] font-bold text-zinc-400">{stat.label}</div>
                    <div className={`font-mono text-xl sm:text-2xl font-extrabold tabular-nums ${stat.color}`}>
                      {stat.value}
                    </div>
                    <div className="text-[10px] text-zinc-500 truncate">{stat.sub}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Members Contribution Table + Live War Standings Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 pro-panel rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-extrabold text-white">
                أداء أعضاء الفريق ومساهمتهم
              </h3>
              {team.membersSorted.length === 0 ? (
                <div className="pro-panel-recessed rounded-xl p-5 text-center text-xs text-zinc-400">
                  لا يوجد أعضاء مسجلون في النادي حالياً.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs min-w-[520px]">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-zinc-400">
                        <th className="py-2 px-2.5 font-bold">العضو</th>
                        <th className="py-2 px-2.5 font-bold">الفوز / اللعب</th>
                        <th className="py-2 px-2.5 font-bold">نسبة الفوز</th>
                        <th className="py-2 px-2.5 font-bold">دقة النهائيات</th>
                        <th className="py-2 px-2.5 font-bold">المساهمة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {team.membersSorted.map((m) => (
                        <tr key={m.id} className="hover:bg-white/[0.03]">
                          <td className="py-2.5 px-2.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-white">{m.name}</span>
                              {m.role === 'leader' && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#D9A441]/20 text-[#F3CB6E] font-bold">
                                  قائد
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-zinc-200 tabular-nums">
                            {formatNum(m.wins)} / {formatNum(m.matchesPlayed)}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono font-bold text-emerald-300 tabular-nums">
                            {toArabicDigits(m.winRatePct)}٪
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-sky-300 tabular-nums">
                            {toArabicDigits(m.finalsAccuracyPct)}٪
                          </td>
                          <td className="py-2.5 px-2.5">
                            <div className="flex items-center gap-2">
                              <div className="w-20 h-2 rounded-full bg-[#0E1014] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-gradient-to-l from-[#F3CB6E] to-[#1EA85B]"
                                  style={{ width: `${Math.max(4, m.contributionSharePct)}%` }}
                                />
                              </div>
                              <span className="font-mono font-bold text-[#F3CB6E] text-[11px] tabular-nums">
                                {toArabicDigits(m.contributionSharePct)}٪
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 pro-panel rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-extrabold text-white">
                مقارنة ترتيب الأندية المباشر
              </h3>
              <div className="space-y-3">
                {team.warStandingsSorted.slice(0, 6).map((w, idx) => {
                  const isOwn = team.club?.name === w.clubName;
                  const widthPct = Math.max(8, Math.round((w.warPoints / maxWarPoints) * 100));
                  return (
                    <div key={w.clubId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span
                          className={`font-bold truncate ${
                            isOwn ? 'text-[#F3CB6E]' : 'text-zinc-200'
                          }`}
                        >
                          #{toArabicDigits(idx + 1)} {w.clubName}
                        </span>
                        <span className="font-mono font-extrabold text-white tabular-nums shrink-0">
                          {formatNum(w.warPoints)} نقطة
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#0E1014] overflow-hidden border border-white/[0.06]">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            isOwn
                              ? 'bg-gradient-to-l from-[#F3CB6E] to-[#D9A441]'
                              : 'bg-gradient-to-l from-emerald-500/80 to-indigo-500/80'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Team/Club Matches */}
          <div className="pro-panel rounded-2xl p-5 space-y-4">
            <h3 className="font-display text-base font-extrabold text-white">
              أحدث مباريات الفريق والأصدقاء ({toArabicDigits(team.clubMatches.length)})
            </h3>
            {team.clubMatches.length === 0 ? (
              <div className="pro-panel-recessed rounded-xl p-5 text-center text-xs text-zinc-400">
                لا توجد مباريات نادي حديثة حالياً.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {team.clubMatches.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-[#181B21] border border-white/[0.08] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span className="font-bold text-[#F3CB6E]">{m.gameTitle}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold ${
                          m.status === 'live'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/[0.06] text-zinc-300'
                        }`}
                      >
                        {m.status === 'live' ? 'مباشر الآن' : 'منتهية'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-white">
                      <span className="truncate">{m.playerAName}</span>
                      <span className="font-mono text-[#F3CB6E] shrink-0 tabular-nums">
                        {formatNum(m.scoreA)} - {formatNum(m.scoreB)}
                      </span>
                      <span className="truncate text-left">{m.playerBName}</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{m.clubName}</span>
                      <span>
                        {toArabicDigits(m.spectatorCount)} مشاهد · {toArabicDigits(m.likes)} إعجاب
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DETAILED MATCH HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="pro-panel rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="ابحث باسم اللعبة، المنافس، أو الغرفة..."
                className="w-full h-10 pr-10 pl-3 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D9A441]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={outcomeFilter}
                onChange={(e) =>
                  setOutcomeFilter(e.target.value as 'all' | 'won' | 'lost')
                }
                className="h-10 px-3 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs font-bold text-white focus:outline-none focus:border-[#D9A441]"
              >
                <option value="all">جميع النتائج</option>
                <option value="won">الانتصارات فقط</option>
                <option value="lost">الخسائر فقط</option>
              </select>

              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value as LaunchMode | 'all')}
                className="h-10 px-3 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs font-bold text-white focus:outline-none focus:border-[#D9A441]"
              >
                <option value="all">كل الأنماط</option>
                <option value="standard">الكلاسيكي والغرف</option>
                <option value="daily">التحدي اليومي</option>
                <option value="time_challenge">تحدي الزمن</option>
                <option value="brain_blitz">الذكاء السريع</option>
                <option value="ai_challenge">الذكاء الاصطناعي</option>
                <option value="learning">وضع التعلم</option>
              </select>

              <button
                type="button"
                onClick={handleExportCsv}
                className="pro-gold-btn h-10 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تصدير CSV</span>
              </button>
            </div>
          </div>

          {exportNotice && (
            <div
              role="status"
              className="rounded-xl bg-emerald-950/60 border border-emerald-400/45 px-4 py-2.5 text-xs font-bold text-emerald-200"
            >
              {exportNotice}
            </div>
          )}

          {filteredReplays.length === 0 ? (
            <div className="pro-panel rounded-2xl p-8 text-center space-y-2">
              <BarChart3 className="w-9 h-9 text-zinc-600 mx-auto" />
              <p className="text-sm font-extrabold text-zinc-200">
                لا توجد مباريات مطابقة للبحث
              </p>
              <p className="text-xs text-zinc-500">
                جرّب تغيير الفلاتر أو خض جولة جديدة ليتم حفظ تفاصيلها وتحليل قراراتها تلقائياً هنا.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredReplays.map(renderMatchRow)}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
