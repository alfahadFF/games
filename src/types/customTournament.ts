import { AllowedDurationMinutes } from '../components/MatchRulesPicker';

export type CustomTournamentFormat =
  | 'knockout'
  | 'round_robin'
  | 'swiss'
  | '2v2_knockout';

export type CustomTournamentVisibility = 'public' | 'private';

export type CustomTournamentStatus = 'open' | 'active' | 'completed' | 'cancelled';

export type CustomTournamentMatchStatus = 'scheduled' | 'live' | 'completed';

export interface CustomTournamentParticipant {
  id: string;
  tournamentId: string;
  uid: string;
  displayName: string;
  clubName: string;
  seed: number;
  wins: number;
  points: number;
  joinedAtMs: number;
}

export interface CustomTournamentMatch {
  id: string;
  tournamentId: string;
  roundIndex: number;
  roundLabel: string;
  matchNumber: number;
  playerA: string;
  playerB: string;
  scheduledAtMs: number;
  status: CustomTournamentMatchStatus;
  winnerName: string;
  scoreA: number;
  scoreB: number;
  updatedAtMs: number;
}

export interface CustomTournament {
  id: string;
  code: string;
  creatorUid: string;
  creatorName: string;
  title: string;
  description: string;
  gameId: string;
  format: CustomTournamentFormat;
  visibility: CustomTournamentVisibility;
  maxPlayers: number;
  entryStake: number;
  roundsCount: number;
  durationMinutes: AllowedDurationMinutes;
  firstPrizeTokens: number;
  secondPrizeTokens: number;
  thirdPrizeTokens: number;
  prizePoolTokens: number;
  bonusPrizeNote: string;
  status: CustomTournamentStatus;
  startsAtMs: number;
  scheduleIntervalMin: number;
  participantCount: number;
  championName: string;
  syncedToCloud: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  participants: CustomTournamentParticipant[];
  matches: CustomTournamentMatch[];
}

export interface CustomTournamentDraft {
  title: string;
  description: string;
  gameId: string;
  format: CustomTournamentFormat;
  visibility: CustomTournamentVisibility;
  maxPlayers: number;
  entryStake: number;
  roundsCount: number;
  durationMinutes: AllowedDurationMinutes;
  firstPrizeTokens: number;
  secondPrizeTokens: number;
  thirdPrizeTokens: number;
  bonusPrizeNote: string;
  startsAtMs: number;
  scheduleIntervalMin: number;
  participantNames: string[];
  creatorName: string;
  creatorClubName?: string;
  customMatches?: Array<{
    roundIndex: number;
    roundLabel: string;
    matchNumber: number;
    playerA: string;
    playerB: string;
    scheduledAtMs: number;
  }>;
}

export const TOURNAMENT_FORMAT_META: Record<
  CustomTournamentFormat,
  { label: string; shortLabel: string; description: string }
> = {
  knockout: {
    label: 'خروج المغلوب المباشر',
    shortLabel: 'خروج المغلوب',
    description: 'كل خسارة تعني الإقصاء، مع مباراة لتحديد المركز الثالث والنهائي الكبير.',
  },
  round_robin: {
    label: 'دوري الكل ضد الكل',
    shortLabel: 'دوري كامل',
    description: 'يواجه كل لاعب جميع المنافسين لجمع أكبر عدد من الانتصارات والنقاط.',
  },
  swiss: {
    label: 'النظام السويسري المتوازن',
    shortLabel: 'سويسري',
    description: 'جولات متعددة تُرتّب فيها المواجهات حسب الأداء دون إقصاء مبكر.',
  },
  '2v2_knockout': {
    label: 'فرق ثنائية (٢ ضد ٢)',
    shortLabel: 'ثنائي ٢×٢',
    description: 'مواجهات إقصائية بنظام الشراكة الثنائية المثالي للبلوت والطرنيب والتركس.',
  },
};

export const TOURNAMENT_STATUS_META: Record<
  CustomTournamentStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: 'التسجيل مفتوح',
    badgeClass: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
  },
  active: {
    label: 'جارية الآن',
    badgeClass: 'border-[#F5C542]/45 bg-[#D99B26]/18 text-[#FDE68A]',
  },
  completed: {
    label: 'مكتملة',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
  },
  cancelled: {
    label: 'ملغاة',
    badgeClass: 'border-rose-400/40 bg-rose-500/15 text-rose-200',
  },
};
