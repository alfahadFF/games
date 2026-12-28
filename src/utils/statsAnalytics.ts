import { CATEGORIES } from '../data/gamesCatalog';
import {
  ClubFriendMatchItem,
  ClubWarStanding,
  CompetitiveState,
  MatchReplayRecord,
} from '../types/competitive';
import { GameMeta, LaunchMode, UserProgress } from '../types/game';
import { ClubInfo, ClubMember, SocialArenaState } from '../types/social';
import { getGameRankTier } from './progression';

export interface EloTimelinePoint {
  index: number;
  label: string;
  gameTitle: string;
  elo: number;
  delta: number;
  won: boolean;
  score: number;
  playedAt: number;
}

export interface CategoryStatItem {
  id: string;
  label: string;
  plays: number;
  xp: number;
  bestScore: number;
  sharePct: number;
  gamesTried: number;
  totalGamesInCat: number;
}

export interface ModeStatItem {
  mode: LaunchMode;
  label: string;
  matches: number;
  wins: number;
  losses: number;
  winRatePct: number;
  avgScore: number;
  accentClass: string;
  barClass: string;
}

export interface TopGameStatItem {
  gameId: string;
  title: string;
  categoryLabel: string;
  plays: number;
  bestScore: number;
  xp: number;
  rankLabel: string;
  replayWins: number;
  replayMatches: number;
  winRatePct: number | null;
  lastPlayed: number;
}

export interface SoloAnalyticsSummary {
  totalMatches: number;
  wins: number;
  losses: number;
  winRatePct: number;
  totalLibraryPlays: number;
  gamesTried: number;
  totalGames: number;
  bestScoreOverall: number;
  avgMultipliedScore: number;
  avgReactionMs: number;
  avgAccuracyPct: number;
  speedIndexPct: number;
  consistencyPct: number;
  netEloDelta: number;
  masteredRulesCount: number;
  badgesCount: number;
  eloTimeline: EloTimelinePoint[];
  categoryStats: CategoryStatItem[];
  modeStats: ModeStatItem[];
  topGames: TopGameStatItem[];
}

export interface TeamMemberStat extends ClubMember {
  losses: number;
  winRatePct: number;
  contributionSharePct: number;
}

export interface TeamAnalyticsSummary {
  club: ClubInfo | null;
  allClubs: ClubInfo[];
  totalWins: number;
  totalMatches: number;
  totalLosses: number;
  teamWinRatePct: number;
  warRank: number | null;
  warPoints: number;
  warGapToFirst: number;
  warLeaderName: string;
  tournamentsWonCount: number;
  membersSorted: TeamMemberStat[];
  clubTournamentsPlayed: number;
  clubTournamentsWon: number;
  clubMatches: ClubFriendMatchItem[];
  warStandingsSorted: ClubWarStanding[];
}

const MODE_META: Record<
  LaunchMode,
  { label: string; accentClass: string; barClass: string }
> = {
  standard: {
    label: 'اللعب الكلاسيكي والغرف',
    accentClass: 'text-[#F3CB6E]',
    barClass: 'from-[#F3CB6E] to-[#B88022]',
  },
  daily: {
    label: 'التحدي اليومي',
    accentClass: 'text-emerald-300',
    barClass: 'from-emerald-400 to-[#16984E]',
  },
  time_challenge: {
    label: 'تحدي الزمن السريع',
    accentClass: 'text-amber-300',
    barClass: 'from-amber-400 to-orange-500',
  },
  brain_blitz: {
    label: 'تحدي الذكاء السريع (×٢)',
    accentClass: 'text-violet-300',
    barClass: 'from-violet-400 to-indigo-500',
  },
  ai_challenge: {
    label: 'مواجهة الذكاء الاصطناعي',
    accentClass: 'text-sky-300',
    barClass: 'from-sky-400 to-blue-600',
  },
  learning: {
    label: 'وضع التعلم والتدريب',
    accentClass: 'text-emerald-300',
    barClass: 'from-emerald-400 to-teal-600',
  },
};

export function getLaunchModeLabel(mode: LaunchMode): string {
  return MODE_META[mode]?.label ?? 'لعب قياسي';
}

export function computeEloTimeline(competitive: CompetitiveState): EloTimelinePoint[] {
  const chronological = [...competitive.replays].reverse();
  if (chronological.length === 0) {
    return [
      {
        index: 1,
        label: 'البداية',
        gameTitle: 'بداية الموسم',
        elo: 1200,
        delta: 0,
        won: true,
        score: 0,
        playedAt: Date.now(),
      },
      {
        index: 2,
        label: 'الآن',
        gameTitle: 'التصنيف الحالي',
        elo: competitive.elo,
        delta: competitive.elo - 1200,
        won: competitive.elo >= 1200,
        score: 0,
        playedAt: Date.now(),
      },
    ];
  }

  // Reconstruct Elo before the earliest recorded replay in our slice
  const totalRecordedDelta = chronological.reduce((sum, r) => sum + (r.eloDelta || 0), 0);
  let running = Math.max(100, competitive.elo - totalRecordedDelta);

  const points: EloTimelinePoint[] = [
    {
      index: 0,
      label: 'نقطة الأساس',
      gameTitle: 'بداية السجل',
      elo: running,
      delta: 0,
      won: true,
      score: 0,
      playedAt: chronological[0].playedAt - 60000,
    },
  ];

  chronological.forEach((rec, i) => {
    running = Math.max(100, running + (rec.eloDelta || 0));
    points.push({
      index: i + 1,
      label: `#${i + 1}`,
      gameTitle: rec.gameTitle,
      elo: running,
      delta: rec.eloDelta || 0,
      won: rec.won,
      score: rec.multipliedScore,
      playedAt: rec.playedAt,
    });
  });

  // Ensure last point matches authoritative current elo
  points[points.length - 1].elo = competitive.elo;
  return points;
}

export function computeSoloSummary(
  progress: UserProgress,
  competitive: CompetitiveState,
  games: GameMeta[]
): SoloAnalyticsSummary {
  const replays = competitive.replays;
  const totalMatches = competitive.matchesPlayed;
  const wins = competitive.wins;
  const losses = Math.max(0, totalMatches - wins);
  const winRatePct = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;

  let totalLibraryPlays = 0;
  let bestScoreOverall = 0;
  let gamesTried = 0;

  for (const game of games) {
    const st = progress.stats[game.id];
    if (st && st.plays > 0) {
      totalLibraryPlays += st.plays;
      gamesTried += 1;
      if (st.bestScore > bestScoreOverall) {
        bestScoreOverall = st.bestScore;
      }
    }
  }

  for (const r of replays) {
    if (r.multipliedScore > bestScoreOverall) bestScoreOverall = r.multipliedScore;
  }

  const avgMultipliedScore =
    replays.length > 0
      ? Math.round(replays.reduce((s, r) => s + r.multipliedScore, 0) / replays.length)
      : 0;
  const avgReactionMs =
    replays.length > 0
      ? Math.round(replays.reduce((s, r) => s + r.avgReactionMs, 0) / replays.length)
      : 0;
  const avgAccuracyPct =
    replays.length > 0
      ? Math.round(replays.reduce((s, r) => s + r.decisionAccuracyPct, 0) / replays.length)
      : 0;

  // Map reaction speed (950ms fast -> 100%, 4200ms slow -> 25%)
  const speedIndexPct =
    avgReactionMs > 0
      ? Math.max(20, Math.min(100, Math.round(100 - ((avgReactionMs - 950) / 3250) * 75)))
      : 0;

  // Consistency based on variance of accuracy across recent replays
  let consistencyPct = 0;
  if (replays.length >= 2) {
    const variance =
      replays.reduce((acc, r) => acc + Math.pow(r.decisionAccuracyPct - avgAccuracyPct, 2), 0) /
      replays.length;
    const stdDev = Math.sqrt(variance);
    consistencyPct = Math.max(30, Math.min(100, Math.round(100 - stdDev * 2.5)));
  } else if (replays.length === 1) {
    consistencyPct = avgAccuracyPct;
  }

  const netEloDelta = replays.reduce((s, r) => s + (r.eloDelta || 0), 0);

  // Category breakdown
  const catMap = new Map<string, CategoryStatItem>();
  for (const cat of CATEGORIES) {
    catMap.set(cat.id, {
      id: cat.id,
      label: cat.shortLabel,
      plays: 0,
      xp: 0,
      bestScore: 0,
      sharePct: 0,
      gamesTried: 0,
      totalGamesInCat: 0,
    });
  }

  for (const game of games) {
    const bucket = catMap.get(game.category);
    if (!bucket) continue;
    bucket.totalGamesInCat += 1;
    const st = progress.stats[game.id];
    const gXp = progress.gameXp?.[game.id] ?? 0;
    bucket.xp += gXp;
    if (st && st.plays > 0) {
      bucket.plays += st.plays;
      bucket.gamesTried += 1;
      if (st.bestScore > bucket.bestScore) bucket.bestScore = st.bestScore;
    }
  }

  const categoryStats = Array.from(catMap.values())
    .map((item) => ({
      ...item,
      sharePct: totalLibraryPlays > 0 ? Math.round((item.plays / totalLibraryPlays) * 100) : 0,
    }))
    .sort((a, b) => b.plays - a.plays || b.xp - a.xp);

  // Mode breakdown from replays + lifetime challenge win counters
  const modeBuckets = new Map<LaunchMode, { matches: number; wins: number; scoreSum: number }>();
  (['standard', 'daily', 'time_challenge', 'brain_blitz', 'ai_challenge', 'learning'] as LaunchMode[]).forEach(
    (m) => modeBuckets.set(m, { matches: 0, wins: 0, scoreSum: 0 })
  );

  for (const r of replays) {
    const entry = modeBuckets.get(r.mode) ?? { matches: 0, wins: 0, scoreSum: 0 };
    entry.matches += 1;
    if (r.won) entry.wins += 1;
    entry.scoreSum += r.multipliedScore;
    modeBuckets.set(r.mode, entry);
  }

  // Ensure lifetime challenge wins are reflected if replays slice is smaller
  const tcBucket = modeBuckets.get('time_challenge')!;
  if (progress.timeChallengeWins > tcBucket.wins) {
    const diff = progress.timeChallengeWins - tcBucket.wins;
    tcBucket.wins += diff;
    tcBucket.matches += diff;
  }
  const bbWins = progress.brainBlitzWins ?? 0;
  const bbBucket = modeBuckets.get('brain_blitz')!;
  if (bbWins > bbBucket.wins) {
    const diff = bbWins - bbBucket.wins;
    bbBucket.wins += diff;
    bbBucket.matches += diff;
  }
  const aiBucket = modeBuckets.get('ai_challenge')!;
  if (progress.aiChallengeWins > aiBucket.wins) {
    const diff = progress.aiChallengeWins - aiBucket.wins;
    aiBucket.wins += diff;
    aiBucket.matches += diff;
  }

  const modeStats: ModeStatItem[] = (
    ['standard', 'daily', 'time_challenge', 'brain_blitz', 'ai_challenge', 'learning'] as LaunchMode[]
  ).map((mode) => {
    const b = modeBuckets.get(mode)!;
    const meta = MODE_META[mode];
    return {
      mode,
      label: meta.label,
      matches: b.matches,
      wins: b.wins,
      losses: Math.max(0, b.matches - b.wins),
      winRatePct: b.matches > 0 ? Math.round((b.wins / b.matches) * 100) : 0,
      avgScore: b.matches > 0 ? Math.round(b.scoreSum / b.matches) : 0,
      accentClass: meta.accentClass,
      barClass: meta.barClass,
    };
  });

  // Top games breakdown
  const replayByGame = new Map<string, { wins: number; matches: number }>();
  for (const r of replays) {
    const cur = replayByGame.get(r.gameId) ?? { wins: 0, matches: 0 };
    cur.matches += 1;
    if (r.won) cur.wins += 1;
    replayByGame.set(r.gameId, cur);
  }

  const topGames: TopGameStatItem[] = games
    .map((game) => {
      const st = progress.stats[game.id];
      const xp = progress.gameXp?.[game.id] ?? 0;
      const rep = replayByGame.get(game.id);
      const catLabel =
        CATEGORIES.find((c) => c.id === game.category)?.shortLabel ?? game.category;
      const rankTier = getGameRankTier(st, xp);
      return {
        gameId: game.id,
        title: game.title,
        categoryLabel: catLabel,
        plays: st?.plays ?? 0,
        bestScore: st?.bestScore ?? 0,
        xp,
        rankLabel: rankTier.label,
        replayWins: rep?.wins ?? 0,
        replayMatches: rep?.matches ?? 0,
        winRatePct: rep && rep.matches > 0 ? Math.round((rep.wins / rep.matches) * 100) : null,
        lastPlayed: st?.lastPlayed ?? 0,
      };
    })
    .filter((g) => g.plays > 0 || g.xp > 0 || g.replayMatches > 0)
    .sort((a, b) => b.plays - a.plays || b.bestScore - a.bestScore || b.xp - a.xp);

  return {
    totalMatches,
    wins,
    losses,
    winRatePct,
    totalLibraryPlays,
    gamesTried,
    totalGames: games.length,
    bestScoreOverall,
    avgMultipliedScore,
    avgReactionMs,
    avgAccuracyPct,
    speedIndexPct,
    consistencyPct,
    netEloDelta,
    masteredRulesCount: progress.masteredRuleIds.length,
    badgesCount: progress.badges.length,
    eloTimeline: computeEloTimeline(competitive),
    categoryStats,
    modeStats,
    topGames,
  };
}

export function computeTeamSummary(
  socialArena: SocialArenaState,
  clubWarStandings: ClubWarStanding[],
  clubFriendMatches: ClubFriendMatchItem[],
  selectedClubId?: string | null
): TeamAnalyticsSummary {
  const club =
    socialArena.clubs.find((c) => c.id === (selectedClubId ?? socialArena.activeClubId)) ??
    socialArena.clubs[0] ??
    null;

  const warStandingsSorted = [...clubWarStandings].sort((a, b) => b.warPoints - a.warPoints);
  const warLeader = warStandingsSorted[0];

  const totalMembersXp = club
    ? Math.max(
        1,
        club.members.reduce((sum, m) => sum + m.xpContributed, 0)
      )
    : 1;

  const membersSorted: TeamMemberStat[] = club
    ? [...club.members]
        .map((m) => {
          const matches = Math.max(0, m.matchesPlayed);
          const wins = Math.min(matches, Math.max(0, m.wins));
          return {
            ...m,
            losses: Math.max(0, matches - wins),
            winRatePct: matches > 0 ? Math.round((wins / matches) * 100) : 0,
            contributionSharePct: Math.round((m.xpContributed / totalMembersXp) * 100),
          };
        })
        .sort((a, b) => b.xpContributed - a.xpContributed || b.wins - a.wins)
    : [];

  const totalWins = membersSorted.reduce((s, m) => s + m.wins, 0);
  const totalMatches = membersSorted.reduce((s, m) => s + m.matchesPlayed, 0);
  const totalLosses = Math.max(0, totalMatches - totalWins);
  const teamWinRatePct = totalMatches > 0 ? Math.round((totalWins / totalMatches) * 100) : 0;
  const tournamentsWonCount = membersSorted.reduce((s, m) => s + m.tournamentsWon, 0);

  const warIdx = club ? warStandingsSorted.findIndex((w) => w.clubName === club.name) : -1;
  const warRank = warIdx >= 0 ? warIdx + 1 : null;
  const warPoints = warIdx >= 0 ? warStandingsSorted[warIdx].warPoints : 0;
  const warGapToFirst = warLeader ? Math.max(0, warLeader.warPoints - warPoints) : 0;

  const clubTournaments = club
    ? socialArena.tournaments.filter((t) => t.userClubName === club.name)
    : [];
  const clubTournamentsWon = clubTournaments.filter((t) => t.champion === club?.name).length;

  const clubMatches = club
    ? clubFriendMatches.filter((m) => m.clubName === club.name)
    : clubFriendMatches;

  return {
    club,
    allClubs: socialArena.clubs,
    totalWins,
    totalMatches,
    totalLosses,
    teamWinRatePct,
    warRank,
    warPoints,
    warGapToFirst,
    warLeaderName: warLeader?.clubName ?? 'نادي الصقور الملكي',
    tournamentsWonCount,
    membersSorted,
    clubTournamentsPlayed: clubTournaments.length,
    clubTournamentsWon,
    clubMatches: clubMatches.length > 0 ? clubMatches : clubFriendMatches.slice(0, 6),
    warStandingsSorted,
  };
}

export function exportReplaysToCsv(replays: MatchReplayRecord[]): string {
  const header = [
    'التاريخ',
    'اللعبة',
    'النمط',
    'الغرفة',
    'المنافس',
    'النتيجة',
    'النقاط الأساسية',
    'النقاط المضاعفة',
    'تغير ELO',
    'دقة القرار (%)',
    'سرعة الرد (مللي ثانية)',
  ].join(',');

  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

  const rows = replays.map((r) =>
    [
      escape(new Date(r.playedAt).toLocaleString('ar-SA')),
      escape(r.gameTitle),
      escape(getLaunchModeLabel(r.mode)),
      escape(r.roomName),
      escape(r.opponentName),
      escape(r.won ? 'فوز' : 'خسارة'),
      r.rawScore,
      r.multipliedScore,
      r.eloDelta,
      r.decisionAccuracyPct,
      r.avgReactionMs,
    ].join(',')
  );

  return `\uFEFF${header}\n${rows.join('\n')}`;
}
