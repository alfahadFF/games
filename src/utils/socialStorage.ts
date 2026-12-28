import {
  ClubInfo,
  ClubMember,
  ClubTournament,
  ContestEntry,
  ContestMatchRecord,
  InviteKind,
  PrivateRoom,
  SocialArenaState,
  TournamentMatch,
} from '../types/social';

const SOCIAL_STORAGE_KEY = 'alfa_social_arena_v1';

const ARABIC_RIVAL_CLUBS = [
  'نادي الصقور',
  'نادي النخبة',
  'نادي القمة',
  'نادي الديوان',
  'نادي الفرسان',
  'نادي الأبطال',
  'نادي العروبة',
  'نادي الواحة',
  'نادي الشهباء',
  'نادي السحاب',
  'نادي العزيمة',
  'نادي الفجر',
  'نادي النسور',
  'نادي الزمرد',
  'نادي المرجان',
  'نادي الهلال الذهبي',
  'نادي السمو',
  'نادي الأصالة',
  'نادي الريادة',
  'نادي الإبداع',
  'نادي البيرق',
  'نادي المجد',
  'نادي الراية',
  'نادي الصفوة',
  'نادي الطموح',
  'نادي الشروق',
  'نادي النهضة',
  'نادي الأفق',
  'نادي الخليج',
  'نادي النيل',
  'نادي البتراء',
];

const CONTEST_RIVALS = [
  'أبو فيصل',
  'سارة المنصور',
  'فهد الدوسري',
  'نورة الحربي',
  'خالد السبيعي',
  'عمر القحطاني',
  'ريم العتيبي',
  'بطل المسابقة',
];

export function generateShortCode(prefix: string): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

export function buildInviteLink(kind: InviteKind, code: string, title: string, gameId?: string): string {
  if (typeof window === 'undefined') return '';
  const payload = `${kind}|${code}|${title}|${gameId ?? ''}`;
  const encoded = encodeURIComponent(payload);
  return `${window.location.origin}${window.location.pathname}#invite=${encoded}`;
}

export function parseInviteHash(hash: string): {
  kind: InviteKind;
  code: string;
  title: string;
  gameId?: string;
} | null {
  if (!hash.startsWith('#invite=')) return null;
  try {
    const raw = decodeURIComponent(hash.slice('#invite='.length));
    const [kind, code, title, gameId] = raw.split('|');
    if (
      (kind === 'room' || kind === 'contest' || kind === 'club' || kind === 'tournament') &&
      code
    ) {
      return {
        kind,
        code,
        title: title || 'دعوة خاصة',
        gameId: gameId || undefined,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeClubs(rawClubs: unknown): ClubInfo[] {
  if (!Array.isArray(rawClubs)) return [];
  return rawClubs.map((c) => {
    const club = c as Partial<ClubInfo>;
    const members: ClubMember[] = Array.isArray(club.members)
      ? club.members.map((m, idx) => {
          const mem = m as Partial<ClubMember>;
          const xp = typeof mem.xpContributed === 'number' ? mem.xpContributed : 120;
          const wins = typeof mem.wins === 'number' ? mem.wins : Math.max(1, Math.round(xp / 85));
          return {
            id: mem.id || `mem_${idx}`,
            name: mem.name || 'عضو النادي',
            role: mem.role === 'leader' ? 'leader' : 'member',
            xpContributed: xp,
            tournamentsWon:
              typeof mem.tournamentsWon === 'number'
                ? mem.tournamentsWon
                : mem.role === 'leader'
                  ? club.trophies ?? 0
                  : idx % 2 === 0
                    ? 1
                    : 0,
            wins,
            matchesPlayed:
              typeof mem.matchesPlayed === 'number' ? mem.matchesPlayed : wins + 2 + (idx % 3),
            finalsReactionMs:
              typeof mem.finalsReactionMs === 'number'
                ? mem.finalsReactionMs
                : 1450 + idx * 380,
            finalsAccuracyPct:
              typeof mem.finalsAccuracyPct === 'number'
                ? mem.finalsAccuracyPct
                : Math.max(64, Math.min(96, 93 - idx * 6)),
            finalsPlayed:
              typeof mem.finalsPlayed === 'number'
                ? mem.finalsPlayed
                : Math.max(2, 7 - idx),
          };
        })
      : [];
    return {
      id: club.id || `club_${Date.now()}`,
      code: club.code || 'CLB-1000',
      name: club.name || 'نادي النجوم',
      motto: club.motto || 'معاً نحو القمة',
      emblemColor: club.emblemColor || '#D99B26',
      emblemImageUrl: typeof club.emblemImageUrl === 'string' ? club.emblemImageUrl : undefined,
      specialtyCategory: club.specialtyCategory || 'cards',
      trophies: typeof club.trophies === 'number' ? club.trophies : 0,
      clubXp: typeof club.clubXp === 'number' ? club.clubXp : 120,
      members,
      createdAt: typeof club.createdAt === 'number' ? club.createdAt : Date.now(),
    };
  });
}

export function loadSocialArenaState(): SocialArenaState {
  if (typeof window === 'undefined') {
    return {
      rooms: [],
      contests: [],
      clubs: [],
      activeClubId: null,
      tournaments: [],
      claimedClubRewards: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(SOCIAL_STORAGE_KEY);
    if (!raw) {
      return {
        rooms: [],
        contests: [],
        clubs: [],
        activeClubId: null,
        tournaments: [],
        claimedClubRewards: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<SocialArenaState>;
    const rawClaims = parsed.claimedClubRewards;
    const claimedClubRewards: Record<string, string[]> = {};
    if (rawClaims && typeof rawClaims === 'object') {
      for (const [k, v] of Object.entries(rawClaims)) {
        if (Array.isArray(v)) {
          claimedClubRewards[k] = v.filter((item): item is string => typeof item === 'string');
        }
      }
    }
    return {
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : [],
      contests: Array.isArray(parsed.contests) ? parsed.contests : [],
      clubs: normalizeClubs(parsed.clubs),
      activeClubId: typeof parsed.activeClubId === 'string' ? parsed.activeClubId : null,
      tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
      claimedClubRewards,
    };
  } catch {
    return {
      rooms: [],
      contests: [],
      clubs: [],
      activeClubId: null,
      tournaments: [],
      claimedClubRewards: {},
    };
  }
}

export function saveSocialArenaState(state: SocialArenaState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOCIAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function createPrivateRoom(params: {
  name: string;
  gameId: string;
  stake: number;
  maxPlayers: number;
  hostName: string;
  code?: string;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
}): PrivateRoom {
  const id = `room_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    code: params.code ?? generateShortCode('RM'),
    name: params.name.trim() || 'غرفة الأصدقاء',
    gameId: params.gameId,
    stake: params.stake,
    maxPlayers: params.maxPlayers,
    hostName: params.hostName,
    seats: [
      { id: 'host', name: params.hostName, isHost: true, isBot: false, ready: true },
    ],
    roundsCount: params.roundsCount ?? 5,
    durationMinutes: params.durationMinutes ?? 15,
    createdAt: Date.now(),
  };
}

export function createEightMatchContest(params: {
  title: string;
  gameId: string;
  prizeTokens: number;
  hostName: string;
  code?: string;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
}): ContestEntry {
  const total = Math.min(50, Math.max(1, Math.round(params.roundsCount ?? 8)));
  const matches: ContestMatchRecord[] = Array.from({ length: total }, (_, idx) => ({
    matchNumber: idx + 1,
    opponentName: CONTEST_RIVALS[idx % CONTEST_RIVALS.length],
    status: 'pending',
    score: 0,
  }));

  return {
    id: `cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    code: params.code ?? generateShortCode('CNT'),
    title: params.title.trim() || `مسابقة الـ ${total} جولات الكبرى`,
    gameId: params.gameId,
    totalMatches: total,
    prizeTokens: params.prizeTokens,
    hostName: params.hostName,
    invitedPlayers: [params.hostName],
    matches,
    rewardClaimed: false,
    roundsCount: total,
    durationMinutes: params.durationMinutes ?? 15,
    createdAt: Date.now(),
  };
}

export function createClubRecord(params: {
  name: string;
  motto: string;
  emblemColor: string;
  emblemImageUrl?: string;
  specialtyCategory: string;
  leaderName: string;
  code?: string;
}): ClubInfo {
  const initialMembers: ClubMember[] = [
    {
      id: 'leader',
      name: params.leaderName,
      role: 'leader',
      xpContributed: 640,
      tournamentsWon: 2,
      wins: 14,
      matchesPlayed: 19,
      finalsReactionMs: 1380,
      finalsAccuracyPct: 92,
      finalsPlayed: 8,
    },
    {
      id: 'founder_1',
      name: 'سعود المنصور',
      role: 'member',
      xpContributed: 520,
      tournamentsWon: 1,
      wins: 11,
      matchesPlayed: 17,
      finalsReactionMs: 1740,
      finalsAccuracyPct: 87,
      finalsPlayed: 6,
    },
    {
      id: 'founder_2',
      name: 'العنود الحربي',
      role: 'member',
      xpContributed: 410,
      tournamentsWon: 1,
      wins: 9,
      matchesPlayed: 15,
      finalsReactionMs: 2150,
      finalsAccuracyPct: 84,
      finalsPlayed: 5,
    },
    {
      id: 'founder_3',
      name: 'فيصل العتيبي',
      role: 'member',
      xpContributed: 290,
      tournamentsWon: 0,
      wins: 6,
      matchesPlayed: 12,
      finalsReactionMs: 2780,
      finalsAccuracyPct: 74,
      finalsPlayed: 3,
    },
  ];

  const clubXp = initialMembers.reduce((sum, m) => sum + m.xpContributed, 0);
  const trophies = initialMembers.reduce((sum, m) => sum + m.tournamentsWon, 0);

  return {
    id: `club_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    code: params.code ?? generateShortCode('CLB'),
    name: params.name.trim() || 'نادي النجوم',
    motto: params.motto.trim() || 'معاً نحو القمة والبطولات',
    emblemColor: params.emblemColor,
    emblemImageUrl: params.emblemImageUrl,
    specialtyCategory: params.specialtyCategory,
    trophies,
    clubXp,
    members: initialMembers,
    createdAt: Date.now(),
  };
}

export function getClubMemberClassification(member: ClubMember, rankIndex: number): {
  label: string;
  colorClass: string;
  hex: string;
} {
  if (rankIndex === 0 || member.xpContributed >= 600) {
    return { label: 'قائد النخبة', colorClass: 'text-[#F5C542]', hex: '#F5C542' };
  }
  if (member.xpContributed >= 450 || member.tournamentsWon >= 2) {
    return { label: 'نجم ماسي', colorClass: 'text-cyan-300', hex: '#22D3EE' };
  }
  if (member.xpContributed >= 300 || member.tournamentsWon >= 1) {
    return { label: 'محترف ذهبي', colorClass: 'text-emerald-300', hex: '#34D399' };
  }
  if (member.xpContributed >= 150) {
    return { label: 'منافس فضي', colorClass: 'text-slate-200', hex: '#CBD5E1' };
  }
  return { label: 'عضو ناشئ', colorClass: 'text-amber-300', hex: '#F59E0B' };
}

/**
 * Creates a full 32-club / 32-game inter-club knockout tournament:
 * - Round 0 (دور الـ ٣٢): 16 matches
 * - Round 1 (دور الـ ١٦): 8 matches
 * - Round 2 (ربع النهائي): 4 matches
 * - Round 3 (نصف النهائي): 2 matches
 * - Round 4 (النهائي): 1 match
 * - Round 5 (مباراة المركز الثالث): 1 match
 * Total = 32 official matches between 32 clubs!
 */
export function createThirtyTwoGameTournament(params: {
  title: string;
  gameId: string;
  userClubName: string;
  prizeTokens: number;
  code?: string;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
}): ClubTournament {
  const rivals = ARABIC_RIVAL_CLUBS.slice(0, 31);
  const clubs = [params.userClubName, ...rivals];
  const matches: TournamentMatch[] = [];

  for (let i = 0; i < 16; i++) {
    const clubA = clubs[i * 2];
    const clubB = clubs[i * 2 + 1];
    matches.push({
      id: `r0-m${i + 1}`,
      roundIndex: 0,
      roundLabel: 'دور الـ ٣٢',
      matchNumber: i + 1,
      clubA,
      clubB,
      winner: null,
      involvesUserClub: clubA === params.userClubName || clubB === params.userClubName,
    });
  }

  return {
    id: `trn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    code: params.code ?? generateShortCode('TRN'),
    title: params.title.trim() || 'كأس الأندية الكبرى (٣٢ لعبة)',
    gameId: params.gameId,
    userClubName: params.userClubName,
    prizeTokens: params.prizeTokens,
    clubs,
    matches,
    currentRound: 0,
    champion: null,
    rewardClaimed: false,
    roundsCount: params.roundsCount ?? 5,
    durationMinutes: params.durationMinutes ?? 20,
    createdAt: Date.now(),
  };
}

const ROUND_LABELS = ['دور الـ ٣٢', 'دور الـ ١٦', 'ربع النهائي', 'نصف النهائي', 'النهائي', 'المركز الثالث'];

export function advanceTournamentMatch(
  tournament: ClubTournament,
  userWon: boolean,
  score: number
): ClubTournament {
  const round = tournament.currentRound;
  const roundMatches = tournament.matches.filter((m) => m.roundIndex === round);
  if (roundMatches.length === 0) return tournament;

  const updatedRoundMatches: TournamentMatch[] = roundMatches.map((m) => {
    if (m.winner) return m;
    if (m.involvesUserClub) {
      const userIsA = m.clubA === tournament.userClubName;
      const winner = userWon ? tournament.userClubName : userIsA ? m.clubB : m.clubA;
      return {
        ...m,
        winner,
        scoreSummary: `${score} نقطة`,
      };
    }
    const pickA = Math.random() >= 0.48;
    return {
      ...m,
      winner: pickA ? m.clubA : m.clubB,
    };
  });

  const otherMatches = tournament.matches.filter((m) => m.roundIndex !== round);
  const nextMatches = [...otherMatches, ...updatedRoundMatches];

  let nextRound = round;
  let champion = tournament.champion;

  if (round < 4) {
    const winners = updatedRoundMatches.map((m) => m.winner!).filter(Boolean);
    const createdNext: TournamentMatch[] = [];
    for (let i = 0; i < Math.floor(winners.length / 2); i++) {
      const clubA = winners[i * 2];
      const clubB = winners[i * 2 + 1];
      createdNext.push({
        id: `r${round + 1}-m${i + 1}`,
        roundIndex: round + 1,
        roundLabel: ROUND_LABELS[round + 1] ?? 'النهائي',
        matchNumber: nextMatches.length + i + 1,
        clubA,
        clubB,
        winner: null,
        involvesUserClub: clubA === tournament.userClubName || clubB === tournament.userClubName,
      });
    }

    // Also spawn the 3rd-place Bronze game (32nd match!) alongside the Final when Semifinals conclude
    if (round === 3) {
      const losers = updatedRoundMatches.map((m) =>
        m.winner === m.clubA ? m.clubB : m.clubA
      );
      if (losers.length >= 2) {
        const lA = losers[0];
        const lB = losers[1];
        createdNext.push({
          id: 'r5-bronze',
          roundIndex: 5,
          roundLabel: 'المركز الثالث (المباراة ٣٢)',
          matchNumber: 32,
          clubA: lA,
          clubB: lB,
          winner: lA === tournament.userClubName || lB === tournament.userClubName ? null : lA,
          involvesUserClub: lA === tournament.userClubName || lB === tournament.userClubName,
        });
      }
    }

    nextMatches.push(...createdNext);
    nextRound = round + 1;
  } else if (round === 4) {
    const finalMatch = updatedRoundMatches[0];
    champion = finalMatch?.winner ?? null;
    // Ensure 3rd place match resolves too if user isn't in it
    const bronzeIdx = nextMatches.findIndex((m) => m.roundIndex === 5 && !m.winner);
    if (bronzeIdx >= 0 && !nextMatches[bronzeIdx].involvesUserClub) {
      nextMatches[bronzeIdx] = {
        ...nextMatches[bronzeIdx],
        winner: nextMatches[bronzeIdx].clubA,
      };
    } else if (bronzeIdx >= 0 && nextMatches[bronzeIdx].involvesUserClub) {
      nextRound = 5;
    }
  } else if (round === 5) {
    // 3rd place finished
    const finalMatch = nextMatches.find((m) => m.roundIndex === 4);
    champion = finalMatch?.winner ?? champion;
  }

  return {
    ...tournament,
    matches: nextMatches.sort((a, b) => a.roundIndex - b.roundIndex || a.matchNumber - b.matchNumber),
    currentRound: nextRound,
    champion,
  };
}
