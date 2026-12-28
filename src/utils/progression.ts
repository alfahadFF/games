import { GameStats, UserProgress } from '../types/game';

export interface PlayerLevelInfo {
  level: number;
  title: string;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
}

export interface GameRankTier {
  id: 'beginner' | 'intermediate' | 'advanced' | 'bronze' | 'silver' | 'gold' | 'diamond' | 'legend';
  label: string;
  textClass: string;
  borderClass: string;
  barClass: string;
  xp: number;
  nextXp: number;
  nextLabel: string | null;
  progressPct: number;
}

export interface AchievementBadgeSpec {
  id: string;
  title: string;
  description: string;
  icon: 'timer' | 'brain' | 'flame' | 'book' | 'crown' | 'trophy' | 'shield' | 'users' | 'sparkles';
}

export const ACHIEVEMENT_BADGES_CATALOG: AchievementBadgeSpec[] = [
  {
    id: 'قاهر الزمن',
    title: 'قاهر الزمن',
    description: 'الفوز في تحدي السرعة السريع قبل نفاد المؤقت',
    icon: 'timer',
  },
  {
    id: 'عبقري الـ ٦٠ ثانية',
    title: 'عبقري الـ ٦٠ ثانية',
    description: 'تجميع نقاط مضاعفة ×٢ في تحدي الـ ٦٠ ثانية لألعاب الذكاء والألغاز',
    icon: 'brain',
  },
  {
    id: 'متفوق الذكاء',
    title: 'متفوق الذكاء',
    description: 'الانتصار على خصم الذكاء الاصطناعي في المواجهات الذكية',
    icon: 'brain',
  },
  {
    id: 'بطل تحدي اليوم',
    title: 'بطل تحدي اليوم',
    description: 'إتمام تحدي اللعبة اليومية المتجددة',
    icon: 'flame',
  },
  {
    id: 'متقن القواعد',
    title: 'متقن القواعد',
    description: 'إتقان قواعد ٣ ألعاب أو أكثر في الأكاديمية التفاعلية',
    icon: 'book',
  },
  {
    id: 'بطل المسابقة',
    title: 'بطل المسابقة',
    description: 'حسم مسابقة كاملة من ٨ مباريات متتالية',
    icon: 'trophy',
  },
  {
    id: 'بطل الأندية',
    title: 'بطل الأندية',
    description: 'قيادة النادي للفوز ببطولة ٣٢ لعبة بين الأندية',
    icon: 'crown',
  },
  {
    id: 'مؤسس العائلة',
    title: 'مؤسس العائلة',
    description: 'إنشاء حساب العائلة وتفعيل اللعب المشترك',
    icon: 'users',
  },
  {
    id: 'نجم العائلة',
    title: 'نجم العائلة',
    description: 'وسام التميّز والانضمام العائلي النشط',
    icon: 'sparkles',
  },
  {
    id: 'لاعب مسجل',
    title: 'لاعب مسجل',
    description: 'توثيق الحساب في منصة Alfa Games',
    icon: 'shield',
  },
  {
    id: 'نجم الفوز الأول',
    title: 'نجم الفوز الأول',
    description: 'تحقيق أول انتصار رسمي لك في أي لعبة بالمنصة',
    icon: 'sparkles',
  },
  {
    id: 'سلسلة الانتصارات',
    title: 'سلسلة الانتصارات',
    description: 'الوصول إلى ٣ أيام متتالية في التحدي اليومي أو بلوغ المستوى ٥',
    icon: 'flame',
  },
];

export function getBadgeSpec(badgeName: string): AchievementBadgeSpec {
  const found = ACHIEVEMENT_BADGES_CATALOG.find((b) => b.id === badgeName);
  if (found) return found;
  return {
    id: badgeName,
    title: badgeName,
    description: 'وسام إنجاز وتميّز خاص في المنصة',
    icon: 'sparkles',
  };
}

const LEVEL_TITLES: { minLevel: number; title: string }[] = [
  { minLevel: 25, title: 'أسطورة الألعاب' },
  { minLevel: 17, title: 'أستاذ كبير' },
  { minLevel: 12, title: 'خبير متمرّس' },
  { minLevel: 8, title: 'محترف متقدّم' },
  { minLevel: 5, title: 'منافس بارز' },
  { minLevel: 3, title: 'هاوٍ طموح' },
  { minLevel: 1, title: 'لاعب مبتدئ' },
];

export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  // Smooth curve: L2=100, L3=240, L4=420, L5=640...
  return Math.round(40 * (level - 1) + 40 * Math.pow(level - 1, 1.55));
}

export function computeEffectiveTotalXp(progress: UserProgress): number {
  const explicitXp = progress.xp ?? 0;
  const statsEntries = Object.values(progress.stats || {});
  const baselineFromHistory =
    statsEntries.reduce((acc, s) => acc + (s.plays || 0) * 20, 0) +
    (progress.timeChallengeWins || 0) * 35 +
    (progress.aiChallengeWins || 0) * 40 +
    (progress.dailyCompletedDates?.length || 0) * 45 +
    (progress.masteredRuleIds?.length || 0) * 25 +
    (progress.badges?.length || 0) * 30;
  return Math.max(explicitXp, baselineFromHistory);
}

export function getPlayerLevelInfo(totalXp: number): PlayerLevelInfo {
  const safeXp = Math.max(0, Math.round(totalXp));
  let level = 1;
  while (level < 99 && safeXp >= xpRequiredForLevel(level + 1)) {
    level++;
  }
  const currentFloor = xpRequiredForLevel(level);
  const nextCeil = xpRequiredForLevel(level + 1);
  const span = Math.max(1, nextCeil - currentFloor);
  const currentLevelXp = safeXp - currentFloor;
  const nextLevelXp = nextCeil - currentFloor;
  const progressPct = Math.max(0, Math.min(100, Math.round((currentLevelXp / span) * 100)));
  const title = LEVEL_TITLES.find((t) => level >= t.minLevel)?.title ?? 'لاعب مبتدئ';

  return {
    level,
    title,
    totalXp: safeXp,
    currentLevelXp,
    nextLevelXp,
    progressPct,
  };
}

interface GameTierDef {
  id: GameRankTier['id'];
  label: string;
  minXp: number;
  textClass: string;
  borderClass: string;
  barClass: string;
}

const GAME_RANK_TIERS: GameTierDef[] = [
  {
    id: 'beginner',
    label: 'مبتدئ',
    minXp: 0,
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/35',
    barClass: 'bg-slate-400',
  },
  {
    id: 'intermediate',
    label: 'متوسط',
    minXp: 60,
    textClass: 'text-emerald-300',
    borderClass: 'border-emerald-500/40',
    barClass: 'bg-emerald-400',
  },
  {
    id: 'advanced',
    label: 'متقدم',
    minXp: 150,
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/45',
    barClass: 'bg-sky-400',
  },
  {
    id: 'bronze',
    label: 'برونزي',
    minXp: 280,
    textClass: 'text-amber-400',
    borderClass: 'border-amber-500/45',
    barClass: 'bg-amber-500',
  },
  {
    id: 'silver',
    label: 'فضي',
    minXp: 460,
    textClass: 'text-slate-100',
    borderClass: 'border-slate-300/50',
    barClass: 'bg-slate-200',
  },
  {
    id: 'gold',
    label: 'ذهبي',
    minXp: 700,
    textClass: 'text-[#F5C542]',
    borderClass: 'border-[#F5C542]/55',
    barClass: 'bg-[#F5C542]',
  },
  {
    id: 'diamond',
    label: 'ماسي',
    minXp: 1050,
    textClass: 'text-cyan-300',
    borderClass: 'border-cyan-400/55',
    barClass: 'bg-cyan-400',
  },
  {
    id: 'legend',
    label: 'أسطوري',
    minXp: 1500,
    textClass: 'text-rose-300',
    borderClass: 'border-rose-400/60',
    barClass: 'bg-rose-400',
  },
];

export function getGameRankTier(stats?: GameStats, explicitGameXp = 0): GameRankTier {
  const derivedXp = stats
    ? (stats.plays || 0) * 35 + Math.min(250, Math.floor((stats.bestScore || 0) / 10))
    : 0;
  const xp = Math.max(explicitGameXp, stats?.xp ?? 0, derivedXp);

  let idx = 0;
  for (let i = 0; i < GAME_RANK_TIERS.length; i++) {
    if (xp >= GAME_RANK_TIERS[i].minXp) idx = i;
  }

  const current = GAME_RANK_TIERS[idx];
  const next = GAME_RANK_TIERS[idx + 1] ?? null;

  let progressPct = 100;
  if (next) {
    const span = Math.max(1, next.minXp - current.minXp);
    progressPct = Math.max(0, Math.min(100, Math.round(((xp - current.minXp) / span) * 100)));
  }

  return {
    id: current.id,
    label: current.label,
    textClass: current.textClass,
    borderClass: current.borderClass,
    barClass: current.barClass,
    xp,
    nextXp: next ? next.minXp : current.minXp,
    nextLabel: next ? next.label : null,
    progressPct,
  };
}
