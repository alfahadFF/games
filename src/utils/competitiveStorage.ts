import { LaunchMode } from '../types/game';
import {
  BattlePassTier,
  CompetitiveState,
  DailyWeeklyMission,
  LeaderboardPeriod,
  MatchCoachStep,
  MatchReplayRecord,
  PeriodPlayerStats,
  SeasonDivisionId,
} from '../types/competitive';
import { getTodayDateKey } from './storage';

const COMPETITIVE_STORAGE_KEY = 'alfa_competitive_state_v1';
export const CURRENT_SEASON_ID = 'season_2026_12';
export const CURRENT_SEASON_TITLE = 'موسم القمة الذهبي';

export interface SeasonDivisionInfo {
  id: SeasonDivisionId;
  label: string;
  minElo: number;
  textClass: string;
  bgClass: string;
  borderClass: string;
}

export const SEASON_DIVISIONS: SeasonDivisionInfo[] = [
  {
    id: 'bronze',
    label: 'برونزي',
    minElo: 0,
    textClass: 'text-amber-400',
    bgClass: 'bg-amber-500/15',
    borderClass: 'border-amber-500/40',
  },
  {
    id: 'silver',
    label: 'فضي',
    minElo: 1250,
    textClass: 'text-slate-200',
    bgClass: 'bg-slate-400/15',
    borderClass: 'border-slate-300/40',
  },
  {
    id: 'gold',
    label: 'ذهبي',
    minElo: 1400,
    textClass: 'text-[#F5C542]',
    bgClass: 'bg-[#D99B26]/18',
    borderClass: 'border-[#F5C542]/50',
  },
  {
    id: 'platinum',
    label: 'بلاتيني',
    minElo: 1600,
    textClass: 'text-emerald-300',
    bgClass: 'bg-emerald-500/15',
    borderClass: 'border-emerald-400/45',
  },
  {
    id: 'diamond',
    label: 'ماسي',
    minElo: 1850,
    textClass: 'text-cyan-300',
    bgClass: 'bg-cyan-500/15',
    borderClass: 'border-cyan-400/50',
  },
  {
    id: 'legend',
    label: 'أسطوري',
    minElo: 2150,
    textClass: 'text-rose-300',
    bgClass: 'bg-rose-500/18',
    borderClass: 'border-rose-400/55',
  },
];

export const BATTLE_PASS_TIERS: BattlePassTier[] = [
  { tier: 1, xpRequired: 0, title: 'انطلاقة الموسم', rewardLabel: '+٢٥ توكن ترحيبية', rewardTokens: 25 },
  { tier: 2, xpRequired: 120, title: 'منافس جاد', rewardLabel: '+٤٠ توكن', rewardTokens: 40 },
  { tier: 3, xpRequired: 260, title: 'طاولة الياقوت', rewardLabel: '+٥٥ توكن', rewardTokens: 55, unlockNote: 'توصية مظهر الياقوت الأزرق' },
  { tier: 4, xpRequired: 420, title: 'سرعة البديهة', rewardLabel: '+٧٥ توكن', rewardTokens: 75 },
  { tier: 5, xpRequired: 600, title: 'إطار الزمرد المضيء', rewardLabel: '+١٠٠ توكن', rewardTokens: 100, unlockNote: 'إطار ذهبي/زمردي فاخر' },
  { tier: 6, xpRequired: 820, title: 'قلب الطاولة', rewardLabel: '+١٢٠ توكن', rewardTokens: 120 },
  { tier: 7, xpRequired: 1060, title: 'ورق القرمزي العربي', rewardLabel: '+١٥٠ توكن', rewardTokens: 150, unlockNote: 'تصميم أوراق حصري' },
  { tier: 8, xpRequired: 1320, title: 'قائد التحالفات', rewardLabel: '+٢٠٠ توكن', rewardTokens: 200 },
  { tier: 9, xpRequired: 1620, title: 'نخبة الأندية', rewardLabel: '+٢٥٠ توكن', rewardTokens: 250 },
  { tier: 10, xpRequired: 1980, title: 'تاج أسطورة الموسم', rewardLabel: '+٤٠٠ توكن', rewardTokens: 400, unlockNote: 'لقب أسطورة الموسم' },
];

export function getSeasonDivision(elo: number): SeasonDivisionInfo {
  let matched = SEASON_DIVISIONS[0];
  for (const div of SEASON_DIVISIONS) {
    if (elo >= div.minElo) matched = div;
  }
  return matched;
}

export function getBattlePassTierNumber(seasonXp: number): number {
  let tier = 1;
  for (const item of BATTLE_PASS_TIERS) {
    if (seasonXp >= item.xpRequired) tier = item.tier;
  }
  return tier;
}

export const TOP3_LEADERBOARD_PRIZES: Record<LeaderboardPeriod, Record<1 | 2 | 3, number>> = {
  daily: { 1: 150, 2: 90, 3: 50 },
  weekly: { 1: 500, 2: 300, 3: 150 },
  monthly: { 1: 1200, 2: 750, 3: 400 },
};

export function getWeekKey(date = new Date()): string {
  const start = new Date(date.getFullYear(), 0, 1);
  const diffDays = Math.floor((date.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
  const week = Math.ceil((diffDays + start.getDay() + 1) / 7);
  return `${date.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function getMonthKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function getLeaderboardPeriodKeys(date = new Date()): {
  dailyKey: string;
  weeklyKey: string;
  monthlyKey: string;
} {
  return {
    dailyKey: getTodayDateKey(),
    weeklyKey: getWeekKey(date),
    monthlyKey: getMonthKey(date),
  };
}

export function getPeriodResetTimestamps(now = new Date()): {
  dailyResetAt: number;
  weeklyResetAt: number;
  monthlyResetAt: number;
} {
  const dailyResetAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0
  ).getTime();

  const daysUntilNextWeek = 7 - now.getDay();
  const weeklyResetAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilNextWeek,
    0,
    0,
    0
  ).getTime();

  const monthlyResetAt = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1,
    0,
    0,
    0
  ).getTime();

  return { dailyResetAt, weeklyResetAt, monthlyResetAt };
}

function createDailyMissions(): DailyWeeklyMission[] {
  return [
    {
      id: 'd_play_2',
      period: 'daily',
      title: 'جولتان سريعتان اليوم',
      description: 'أكمل جولتين في أي لعبة من المكتبة',
      target: 2,
      progress: 0,
      rewardTokens: 35,
      rewardSeasonXp: 70,
      claimed: false,
    },
    {
      id: 'd_win_1',
      period: 'daily',
      title: 'انتصار اليوم الحاسم',
      description: 'حقق فوزاً واحداً في أي غرفة أو تحدٍ',
      target: 1,
      progress: 0,
      rewardTokens: 45,
      rewardSeasonXp: 90,
      claimed: false,
    },
    {
      id: 'd_card_or_board',
      period: 'daily',
      title: 'سيد الورق والطاولة',
      description: 'العب جولة واحدة في ألعاب الورق أو الطاولة',
      target: 1,
      progress: 0,
      rewardTokens: 30,
      rewardSeasonXp: 60,
      claimed: false,
    },
  ];
}

function createWeeklyMissions(): DailyWeeklyMission[] {
  return [
    {
      id: 'w_win_5',
      period: 'weekly',
      title: 'خماسية الانتصارات الأسبوعية',
      description: 'اربح ٥ مباريات عبر أي نمط لعب',
      target: 5,
      progress: 0,
      rewardTokens: 160,
      rewardSeasonXp: 240,
      claimed: false,
    },
    {
      id: 'w_play_10',
      period: 'weekly',
      title: 'حضور مستمر في الساحة',
      description: 'أتمم ١٠ مباريات خلال هذا الأسبوع',
      target: 10,
      progress: 0,
      rewardTokens: 140,
      rewardSeasonXp: 200,
      claimed: false,
    },
  ];
}

export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') return 'client_ssr';
  const key = 'alfa_realtime_client_id_v1';
  const existing = window.localStorage.getItem(key);
  if (existing && /^[a-zA-Z0-9_\-]+$/.test(existing)) return existing;
  const created = `plr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    window.localStorage.setItem(key, created);
  } catch {
    // ignore
  }
  return created;
}

export function loadCompetitiveState(): CompetitiveState {
  const todayKey = getTodayDateKey();
  const weekKey = getWeekKey();
  const monthKey = getMonthKey();
  const defaultPeriodStats: PeriodPlayerStats = {
    dailyKey: todayKey,
    dailyPoints: 0,
    dailyWins: 0,
    weeklyKey: weekKey,
    weeklyPoints: 0,
    weeklyWins: 0,
    monthlyKey: monthKey,
    monthlyPoints: 0,
    monthlyWins: 0,
  };
  const fallback: CompetitiveState = {
    seasonId: CURRENT_SEASON_ID,
    elo: 1200,
    peakElo: 1200,
    seasonXp: 0,
    wins: 0,
    matchesPlayed: 0,
    winStreak: 0,
    claimedBattlePassTiers: [],
    missionDateKey: todayKey,
    missionWeekKey: weekKey,
    missions: [...createDailyMissions(), ...createWeeklyMissions()],
    friendNames: ['سلمان المطيري', 'ريم السبيعي', 'طارق الشمري'],
    blockedPlayerIds: [],
    reports: [],
    replays: [],
    periodStats: defaultPeriodStats,
    claimedLeaderboardPrizes: [],
  };

  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(COMPETITIVE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CompetitiveState>;

    const savedMissions = Array.isArray(parsed.missions) ? parsed.missions : [];
    const dailyMissions =
      parsed.missionDateKey === todayKey
        ? savedMissions.filter((m) => m.period === 'daily')
        : createDailyMissions();
    const weeklyMissions =
      parsed.missionWeekKey === weekKey
        ? savedMissions.filter((m) => m.period === 'weekly')
        : createWeeklyMissions();

    const ps = parsed.periodStats;
    const resolvedPeriodStats: PeriodPlayerStats = {
      dailyKey: todayKey,
      dailyPoints: ps && ps.dailyKey === todayKey ? Number(ps.dailyPoints) || 0 : 0,
      dailyWins: ps && ps.dailyKey === todayKey ? Number(ps.dailyWins) || 0 : 0,
      weeklyKey: weekKey,
      weeklyPoints: ps && ps.weeklyKey === weekKey ? Number(ps.weeklyPoints) || 0 : 0,
      weeklyWins: ps && ps.weeklyKey === weekKey ? Number(ps.weeklyWins) || 0 : 0,
      monthlyKey: monthKey,
      monthlyPoints: ps && ps.monthlyKey === monthKey ? Number(ps.monthlyPoints) || 0 : 0,
      monthlyWins: ps && ps.monthlyKey === monthKey ? Number(ps.monthlyWins) || 0 : 0,
    };

    return {
      seasonId: typeof parsed.seasonId === 'string' ? parsed.seasonId : CURRENT_SEASON_ID,
      elo: typeof parsed.elo === 'number' ? parsed.elo : 1200,
      peakElo: typeof parsed.peakElo === 'number' ? parsed.peakElo : 1200,
      seasonXp: typeof parsed.seasonXp === 'number' ? parsed.seasonXp : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      matchesPlayed: typeof parsed.matchesPlayed === 'number' ? parsed.matchesPlayed : 0,
      winStreak: typeof parsed.winStreak === 'number' ? parsed.winStreak : 0,
      claimedBattlePassTiers: Array.isArray(parsed.claimedBattlePassTiers)
        ? parsed.claimedBattlePassTiers
        : [],
      missionDateKey: todayKey,
      missionWeekKey: weekKey,
      missions: [
        ...(dailyMissions.length > 0 ? dailyMissions : createDailyMissions()),
        ...(weeklyMissions.length > 0 ? weeklyMissions : createWeeklyMissions()),
      ],
      friendNames: Array.isArray(parsed.friendNames) ? parsed.friendNames : fallback.friendNames,
      blockedPlayerIds: Array.isArray(parsed.blockedPlayerIds) ? parsed.blockedPlayerIds : [],
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      replays: Array.isArray(parsed.replays) ? parsed.replays : [],
      periodStats: resolvedPeriodStats,
      claimedLeaderboardPrizes: Array.isArray(parsed.claimedLeaderboardPrizes)
        ? parsed.claimedLeaderboardPrizes
        : [],
    };
  } catch {
    return fallback;
  }
}

export function saveCompetitiveState(state: CompetitiveState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COMPETITIVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function buildMatchReplayRecord(params: {
  gameId: string;
  gameTitle: string;
  gameCategory: string;
  roomName: string;
  mode: LaunchMode;
  won: boolean;
  rawScore: number;
  multipliedScore: number;
  eloDelta: number;
  durationMs: number;
  opponentName?: string;
  opponentClientId?: string;
  opponentScore?: number;
}): MatchReplayRecord {
  const safeDuration = Math.max(8000, params.durationMs);
  const avgReactionMs = Math.max(
    950,
    Math.min(4800, Math.round(safeDuration / (params.mode === 'time_challenge' ? 14 : 18)))
  );
  const accuracyBase = params.won ? 86 : 68;
  const speedBonus = avgReactionMs < 1800 ? 7 : avgReactionMs < 2400 ? 3 : -2;
  const decisionAccuracyPct = Math.max(55, Math.min(98, accuracyBase + speedBonus));

  const isCardOrBoard = params.gameCategory === 'cards' || params.gameCategory === 'board';

  const steps: MatchCoachStep[] = [
    {
      step: 1,
      phase: 'الافتتاح',
      actionSummary: isCardOrBoard
        ? 'تقييم اليد الأولى واختيار الورقة الافتتاحية المتوازنة'
        : 'بناء الإيقاع الأول وتأمين النقاط المبكرة',
      reactionMs: Math.round(avgReactionMs * 0.92),
      quality: 'optimal',
      coachNote: 'افتتاح هادئ ومتزن — حافظ على الأوراق العليا أو الخيارات المرنة للمنتصف.',
    },
    {
      step: 2,
      phase: 'منتصف الجولة',
      actionSummary: params.won
        ? 'استغلال نقطة تحوّل حاسمة ومضاعفة الفارق'
        : 'مواجهة ضغط المنافس أثناء منتصف الجولة',
      reactionMs: Math.round(avgReactionMs * 1.06),
      quality: params.won ? 'optimal' : 'good',
      coachNote: params.won
        ? 'توقيت ممتاز للهجوم وحساب تحركات الخصم بدقة.'
        : 'حاول تقليل المجازفة في منتصف الجولة عندما يكون الفارق قريباً.',
    },
    {
      step: 3,
      phase: 'لحظة الحسم',
      actionSummary: params.won
        ? `حسم المواجهة بنتيجة ${params.multipliedScore} نقطة`
        : `محاولة اللحاق بنهاية الجولة (${params.multipliedScore} نقطة)`,
      reactionMs: Math.round(avgReactionMs * 0.88),
      quality: params.won ? 'optimal' : 'risky',
      coachNote:
        params.mode === 'time_challenge'
          ? 'في تحدي الـ ١٠ ثوانٍ: اتخاذ القرار قبل آخر ٣ ثوانٍ يقلص الأخطاء بنسبة ٣٥٪.'
          : params.won
            ? 'حسم نظيف بأقل قدر من الإهدار في النقاط.'
            : 'ركّز على تأمين النقاط المضمونة في الأدوار الثلاثة الأخيرة بدلاً من الانتظار.',
    },
  ];

  const summaryAdvice = params.won
    ? avgReactionMs < 1800
      ? 'أداء سريع ودقيق جداً! حافظ على نفس وتيرة الحسم في المواجهات المصنفة.'
      : 'انتصار ذكي ومتزن — تقليل زمن القرار بنحو ٣٠٠ مللي ثانية سيرفع فرصك أمام المصنفين.'
    : 'خسارة تعليمية مفيدة: راقب أسلوب الخصم في الدور الثاني واحتفظ بأقوى أوراقك للحسم.';

  return {
    id: `rpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    gameId: params.gameId,
    gameTitle: params.gameTitle,
    roomName: params.roomName,
    mode: params.mode,
    won: params.won,
    rawScore: params.rawScore,
    multipliedScore: params.multipliedScore,
    eloDelta: params.eloDelta,
    avgReactionMs,
    decisionAccuracyPct,
    opponentName: params.opponentName || 'منافس الساحة',
    opponentClientId: params.opponentClientId,
    opponentScore: params.opponentScore,
    durationMs: safeDuration,
    steps,
    summaryAdvice,
    playedAt: Date.now(),
  };
}
