import { ClubInfo } from '../types/social';

export interface ClubRankTier {
  id: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';
  label: string;
  minXp: number;
  hex: string;
  accentBg: string;
  perkLabel: string;
}

export const CLUB_RANK_TIERS: ClubRankTier[] = [
  {
    id: 'bronze',
    label: 'نادي برونزي',
    minXp: 0,
    hex: '#CD7F32',
    accentBg: 'bg-amber-950/40 border-amber-500/35 text-amber-300',
    perkLabel: 'بوابة تأسيس الأندية',
  },
  {
    id: 'silver',
    label: 'نادي فضي',
    minXp: 1000,
    hex: '#CBD5E1',
    accentBg: 'bg-slate-800/70 border-slate-400/45 text-slate-200',
    perkLabel: 'فتح شارة الفضة +١٢٠ توكن',
  },
  {
    id: 'gold',
    label: 'نادي ذهبي',
    minXp: 2000,
    hex: '#F5C542',
    accentBg: 'bg-[#D99B26]/20 border-[#F5C542]/55 text-[#FDE68A]',
    perkLabel: 'تاج الذهب +٢٥٠ توكن للأعضاء',
  },
  {
    id: 'platinum',
    label: 'نادي بلاتيني',
    minXp: 3200,
    hex: '#38BDF8',
    accentBg: 'bg-sky-950/50 border-sky-400/50 text-sky-300',
    perkLabel: 'درع النخبة +٤٠٠ توكن',
  },
  {
    id: 'diamond',
    label: 'نادي ماسي',
    minXp: 4800,
    hex: '#C084FC',
    accentBg: 'bg-purple-950/50 border-purple-400/50 text-purple-300',
    perkLabel: 'أولوية تصنيف الكؤوس +٥٠٠ توكن',
  },
  {
    id: 'legend',
    label: 'نادي أسطوري',
    minXp: 6500,
    hex: '#10B981',
    accentBg: 'bg-emerald-950/50 border-emerald-400/55 text-emerald-300',
    perkLabel: 'القمة العليا لأندية ألفا',
  },
];

export interface ClubRankStatus {
  current: ClubRankTier;
  next: ClubRankTier | null;
  progressPct: number;
  xpToNext: number;
}

export function getClubRankStatus(clubXp: number): ClubRankStatus {
  let currentIdx = 0;
  for (let i = 0; i < CLUB_RANK_TIERS.length; i++) {
    if (clubXp >= CLUB_RANK_TIERS[i].minXp) {
      currentIdx = i;
    }
  }
  const current = CLUB_RANK_TIERS[currentIdx];
  const next = CLUB_RANK_TIERS[currentIdx + 1] ?? null;
  if (!next) {
    return { current, next: null, progressPct: 100, xpToNext: 0 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const done = Math.max(0, clubXp - current.minXp);
  const progressPct = Math.min(100, Math.round((done / span) * 100));
  return {
    current,
    next,
    progressPct,
    xpToNext: Math.max(0, next.minXp - clubXp),
  };
}

export interface ClubAchievementBadge {
  id: string;
  title: string;
  description: string;
  tierLabel: string;
  rewardTokens: number;
  unlocked: boolean;
  progressText: string;
  accentHex: string;
  iconKey: 'shield' | 'crown' | 'gem' | 'flame' | 'users' | 'trophy';
}

export function getClubAchievementBadges(
  club: ClubInfo,
  clubWarRank: number | null
): ClubAchievementBadge[] {
  const rankNum = clubWarRank ?? 99;
  return [
    {
      id: 'badge_silver_club',
      title: 'وسام المرتبة الفضية',
      description: 'وصول النادي إلى المرتبة الفضية (١,٠٠٠ نقطة خبرة)',
      tierLabel: 'مرتبة فضية',
      rewardTokens: 120,
      unlocked: club.clubXp >= 1000,
      progressText: `${Math.min(club.clubXp, 1000)} / ١٠٠٠ XP`,
      accentHex: '#CBD5E1',
      iconKey: 'shield',
    },
    {
      id: 'badge_gold_club',
      title: 'تاج المرتبة الذهبية',
      description: 'ارتقاء النادي إلى المرتبة الذهبية (٢,٠٠٠ نقطة خبرة)',
      tierLabel: 'مرتبة ذهبية',
      rewardTokens: 250,
      unlocked: club.clubXp >= 2000,
      progressText: `${Math.min(club.clubXp, 2000)} / ٢٠٠٠ XP`,
      accentHex: '#F5C542',
      iconKey: 'crown',
    },
    {
      id: 'badge_platinum_club',
      title: 'درع النخبة البلاتيني',
      description: 'تجاوز ٣,٢٠٠ نقطة خبرة ودخول مصاف الأندية المتقدمة',
      tierLabel: 'مرتبة بلاتينية',
      rewardTokens: 400,
      unlocked: club.clubXp >= 3200,
      progressText: `${Math.min(club.clubXp, 3200)} / ٣٢٠٠ XP`,
      accentHex: '#38BDF8',
      iconKey: 'gem',
    },
    {
      id: 'badge_war_podium',
      title: 'منصة حرب الأندية',
      description: 'صعود النادي إلى المراكز الـ ٣ الأولى في حرب الأندية الأسبوعية',
      tierLabel: 'المراكز ١–٣',
      rewardTokens: 300,
      unlocked: rankNum <= 3,
      progressText: clubWarRank ? `المركز الحالي #${clubWarRank}` : 'خارج المراكز الـ ٣',
      accentHex: '#FB923C',
      iconKey: 'flame',
    },
    {
      id: 'badge_squad_unity',
      title: 'تآزر الأصدقاء',
      description: 'توسيع قائمة أصدقاء النادي إلى ٥ أعضاء نشطين فأكثر',
      tierLabel: 'روح الجماعة',
      rewardTokens: 150,
      unlocked: club.members.length >= 5,
      progressText: `${club.members.length} / ٥ أعضاء`,
      accentHex: '#10B981',
      iconKey: 'users',
    },
    {
      id: 'badge_champion_cups',
      title: 'صائد الكؤوس المتقدم',
      description: 'تحقيق ٣ بطولات رسمية على الأقل باسم النادي',
      tierLabel: 'إنجاز البطولات',
      rewardTokens: 350,
      unlocked: club.trophies >= 3,
      progressText: `${club.trophies} / ٣ كؤوس`,
      accentHex: '#C084FC',
      iconKey: 'trophy',
    },
  ];
}

export interface ClubRankChallenge {
  id: string;
  title: string;
  description: string;
  currentValue: number;
  targetValue: number;
  rewardTokens: number;
  unitLabel: string;
  completed: boolean;
}

export function getClubRankChallenges(
  club: ClubInfo,
  clubWarRank: number | null,
  clubWarPoints: number
): ClubRankChallenge[] {
  const totalClubMatches = club.members.reduce((sum, m) => sum + m.matchesPlayed, 0);
  const rankReachedGoldOrHigher = club.clubXp >= 2000;
  const warPodiumReached = (clubWarRank !== null && clubWarRank <= 2) || clubWarPoints >= 4600;

  return [
    {
      id: 'chal_xp_2000',
      title: 'الترقية إلى المرتبة الذهبية',
      description: 'ارفع خبرة النادي إلى ٢,٠٠٠ XP عبر اللعب الجماعي والبطولات',
      currentValue: Math.min(club.clubXp, 2000),
      targetValue: 2000,
      rewardTokens: 200,
      unitLabel: 'XP',
      completed: rankReachedGoldOrHigher,
    },
    {
      id: 'chal_xp_3200',
      title: 'كسر حاجز المرتبة البلاتينية',
      description: 'بلوغ ٣,٢٠٠ XP لتثبيت مكانة النادي بين النخبة',
      currentValue: Math.min(club.clubXp, 3200),
      targetValue: 3200,
      rewardTokens: 350,
      unitLabel: 'XP',
      completed: club.clubXp >= 3200,
    },
    {
      id: 'chal_war_dominance',
      title: 'سباق الصدارة في حرب الأندية',
      description: 'اجمع ٤,٦٠٠ نقطة حرب أو ارتقِ للمركز #١ أو #٢ في التصنيف',
      currentValue: Math.min(clubWarPoints, 4600),
      targetValue: 4600,
      rewardTokens: 275,
      unitLabel: 'نقطة',
      completed: warPodiumReached,
    },
    {
      id: 'chal_team_65_matches',
      title: 'ماراثون النادي (٦٥ مباراة)',
      description: 'إتمام ٦٥ مباراة مشتركة بين أعضاء النادي',
      currentValue: Math.min(totalClubMatches, 65),
      targetValue: 65,
      rewardTokens: 160,
      unitLabel: 'مباراة',
      completed: totalClubMatches >= 65,
    },
  ];
}
