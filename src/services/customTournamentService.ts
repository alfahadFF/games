import { getCachedSupabaseUser } from './supabaseAuth';
import {
  AllowedDurationMinutes,
  clampRoundsCount,
  sanitizeAllowedDuration,
} from '../components/MatchRulesPicker';
import {
  CustomTournament,
  CustomTournamentDraft,
  CustomTournamentFormat,
  CustomTournamentMatch,
  CustomTournamentParticipant,
  CustomTournamentStatus,
} from '../types/customTournament';

const LOCAL_STORAGE_KEY = 'alfa_custom_tournaments_v1';
const UPDATE_EVENT = 'alfa_custom_tournaments_changed';

function safeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`.replace(
    /[^a-zA-Z0-9_\-]/g,
    ''
  );
}

function generateTournamentCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TRN-${suffix}`;
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function safeGameId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 64);
  return clean.length > 0 ? clean : 'baloot';
}

function safeName(raw: string, fallback: string, maxLen = 60): string {
  const clean = raw.trim().slice(0, maxLen);
  return clean.length > 0 ? clean : fallback;
}

export function isSignedInVerified(): boolean {
  return Boolean(getCachedSupabaseUser()?.emailVerified);
}

export function getActiveUid(): string {
  return getCachedSupabaseUser()?.uid || 'guest_local';
}

function notifyLocalListeners(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
  }
}

export function subscribeLocalCustomTournaments(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(UPDATE_EVENT, cb);
  return () => window.removeEventListener(UPDATE_EVENT, cb);
}

export function loadLocalCustomTournaments(): CustomTournament[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 40) as CustomTournament[];
  } catch {
    return [];
  }
}

function saveLocalCustomTournaments(items: CustomTournament[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore storage quota errors
  }
  notifyLocalListeners();
}

export function upsertLocalTournament(tournament: CustomTournament): void {
  const current = loadLocalCustomTournaments();
  const idx = current.findIndex((t) => t.id === tournament.id);
  const next =
    idx >= 0
      ? current.map((t, i) => (i === idx ? tournament : t))
      : [tournament, ...current];
  next.sort((a, b) => b.createdAtMs - a.createdAtMs);
  saveLocalCustomTournaments(next);
}

export function removeLocalTournament(tournamentId: string): void {
  const next = loadLocalCustomTournaments().filter((t) => t.id !== tournamentId);
  saveLocalCustomTournaments(next);
}

export function getRoundLabelArabic(
  format: CustomTournamentFormat,
  roundIndex: number,
  totalRounds: number,
  isThirdPlace = false
): string {
  if (isThirdPlace) return 'تحديد المركز الثالث';
  if (format === 'round_robin') return `الجولة ${roundIndex + 1}`;
  if (format === 'swiss') return `الجولة السويسرية ${roundIndex + 1}`;
  const remaining = totalRounds - roundIndex;
  if (remaining <= 1) return 'النهائي الكبير';
  if (remaining === 2) return 'نصف النهائي';
  if (remaining === 3) return 'ربع النهائي';
  if (remaining === 4) return 'دور الـ ١٦';
  return 'دور الـ ٣٢';
}

export interface GeneratedMatchDraft {
  roundIndex: number;
  roundLabel: string;
  matchNumber: number;
  playerA: string;
  playerB: string;
  scheduledAtMs: number;
}

export function buildTournamentSchedule(params: {
  format: CustomTournamentFormat;
  maxPlayers: number;
  participantNames: string[];
  startsAtMs: number;
  scheduleIntervalMin: number;
  shuffle?: boolean;
}): GeneratedMatchDraft[] {
  const { format, startsAtMs } = params;
  const intervalMs = clampNum(params.scheduleIntervalMin, 10, 1440) * 60 * 1000;
  const targetSize = clampNum(params.maxPlayers, 4, 32);

  let roster = params.participantNames
    .map((n) => n.trim().slice(0, 60))
    .filter((n) => n.length > 0);

  if (params.shuffle) {
    roster = [...roster].sort(() => Math.random() - 0.5);
  }

  // Pad open slots cleanly
  const is2v2 = format === '2v2_knockout';
  const slotPrefix = is2v2 ? 'فريق' : 'مقعد';
  while (roster.length < targetSize) {
    roster.push(`${slotPrefix} مفتوح #${roster.length + 1}`);
  }
  roster = roster.slice(0, targetSize);

  const schedule: GeneratedMatchDraft[] = [];
  let matchNo = 1;

  if (format === 'round_robin') {
    // Circle method capped to max 8 entries per round schedule for readability
    const pool = roster.length % 2 === 0 ? [...roster] : [...roster, 'تأهل مباشر'];
    const cappedPool = pool.slice(0, Math.min(pool.length, 10));
    const n = cappedPool.length;
    const rounds = Math.min(n - 1, 7);
    const working = [...cappedPool];

    for (let r = 0; r < rounds; r++) {
      const roundLabel = getRoundLabelArabic(format, r, rounds);
      for (let i = 0; i < n / 2; i++) {
        const a = working[i];
        const b = working[n - 1 - i];
        if (a === 'تأهل مباشر' || b === 'تأهل مباشر') continue;
        schedule.push({
          roundIndex: r,
          roundLabel,
          matchNumber: matchNo++,
          playerA: a,
          playerB: b,
          scheduledAtMs: startsAtMs + r * intervalMs + i * 5 * 60 * 1000,
        });
      }
      // Rotate all except index 0
      const last = working.pop()!;
      working.splice(1, 0, last);
    }
    return schedule;
  }

  if (format === 'swiss') {
    const swissRounds = targetSize <= 4 ? 2 : targetSize <= 8 ? 3 : targetSize <= 16 ? 4 : 5;
    for (let r = 0; r < swissRounds; r++) {
      const roundLabel = getRoundLabelArabic(format, r, swissRounds);
      const pairCount = Math.floor(roster.length / 2);
      for (let i = 0; i < pairCount; i++) {
        const idxA = r === 0 ? i * 2 : (i * 2 + r) % roster.length;
        const idxB = r === 0 ? i * 2 + 1 : (i * 2 + r + 1 + (r % 2)) % roster.length;
        const a = roster[idxA];
        const b = roster[idxB === idxA ? (idxB + 1) % roster.length : idxB];
        schedule.push({
          roundIndex: r,
          roundLabel,
          matchNumber: matchNo++,
          playerA: r === 0 ? a : `متنافس #${i * 2 + 1}`,
          playerB: r === 0 ? b : `متنافس #${i * 2 + 2}`,
          scheduledAtMs: startsAtMs + r * intervalMs + i * 4 * 60 * 1000,
        });
      }
    }
    return schedule;
  }

  // Knockout or 2v2_knockout bracket
  let bracketSize = 4;
  if (targetSize > 4 && targetSize <= 8) bracketSize = 8;
  else if (targetSize > 8 && targetSize <= 16) bracketSize = 16;
  else if (targetSize > 16) bracketSize = 32;

  const workingRoster = [...roster];
  while (workingRoster.length < bracketSize) {
    workingRoster.push(`${slotPrefix} مفتوح #${workingRoster.length + 1}`);
  }

  const totalRounds = Math.log2(bracketSize);
  for (let r = 0; r < totalRounds; r++) {
    const matchesInRound = bracketSize / Math.pow(2, r + 1);
    const roundLabel = getRoundLabelArabic(format, r, totalRounds);
    for (let i = 0; i < matchesInRound; i++) {
      const playerA = r === 0 ? workingRoster[i * 2] : `فائز جولة ${r} (${i * 2 + 1})`;
      const playerB = r === 0 ? workingRoster[i * 2 + 1] : `فائز جولة ${r} (${i * 2 + 2})`;
      schedule.push({
        roundIndex: r,
        roundLabel,
        matchNumber: matchNo++,
        playerA,
        playerB,
        scheduledAtMs: startsAtMs + r * intervalMs + i * 5 * 60 * 1000,
      });
    }
  }

  // Add 3rd place playoff for brackets >= 4 players
  if (totalRounds >= 2) {
    schedule.push({
      roundIndex: totalRounds,
      roundLabel: getRoundLabelArabic(format, totalRounds, totalRounds, true),
      matchNumber: matchNo++,
      playerA: 'وصيف نصف النهائي ١',
      playerB: 'وصيف نصف النهائي ٢',
      scheduledAtMs: startsAtMs + totalRounds * intervalMs - Math.floor(intervalMs / 3),
    });
  }

  return schedule;
}

export function buildFormattedScheduleSummary(
  tournament: CustomTournament,
  gameTitle: string
): string {
  const lines: string[] = [
    `🏆 ${tournament.title} (${tournament.code})`,
    `🎮 اللعبة: ${gameTitle}`,
    `🥇 الأول: ${tournament.firstPrizeTokens} توكن | 🥈 الثاني: ${tournament.secondPrizeTokens} توكن | 🥉 الثالث: ${tournament.thirdPrizeTokens} توكن`,
    `💰 مجموع الجوائز: ${tournament.prizePoolTokens} توكن`,
  ];
  if (tournament.bonusPrizeNote) {
    lines.push(`🎁 مكافأة إضافية: ${tournament.bonusPrizeNote}`);
  }
  lines.push('', '📅 جدول المباريات:');
  tournament.matches.slice(0, 24).forEach((m) => {
    const dt = new Date(m.scheduledAtMs).toLocaleString('ar-SA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const res = m.status === 'completed' ? ` [الفائز: ${m.winnerName}]` : '';
    lines.push(`• ${m.roundLabel} (#${m.matchNumber}) | ${dt} | ${m.playerA} × ${m.playerB}${res}`);
  });
  return lines.join('\n');
}

export async function fetchCustomTournamentsCloud(): Promise<CustomTournament[]> {
  // Cloud tournaments are intentionally local-only after the Google/Firestore migration.
  return loadLocalCustomTournaments();
}

export async function createCustomTournament(
  draft: CustomTournamentDraft
): Promise<CustomTournament> {
  const now = Date.now();
  const id = safeId('ctrn');
  const code = generateTournamentCode();
  const creatorUid = getActiveUid();
  const maxPlayers = clampNum(draft.maxPlayers, 4, 32);
  const firstPrizeTokens = clampNum(draft.firstPrizeTokens, 0, 500000);
  const secondPrizeTokens = clampNum(draft.secondPrizeTokens, 0, 300000);
  const thirdPrizeTokens = clampNum(draft.thirdPrizeTokens, 0, 200000);
  const prizePoolTokens = firstPrizeTokens + secondPrizeTokens + thirdPrizeTokens;
  const startsAtMs = clampNum(
    draft.startsAtMs || now + 20 * 60 * 1000,
    1700000000000,
    4102444800000
  );
  const scheduleIntervalMin = clampNum(draft.scheduleIntervalMin, 10, 1440);
  const entryStake = clampNum(draft.entryStake, 0, 100000);
  const roundsCount = clampRoundsCount(draft.roundsCount);
  const durationMinutes: AllowedDurationMinutes = sanitizeAllowedDuration(draft.durationMinutes);

  const cleanNames = Array.from(
    new Set(
      draft.participantNames
        .map((n) => n.trim().slice(0, 60))
        .filter((n) => n.length > 0)
    )
  ).slice(0, maxPlayers);

  if (cleanNames.length === 0) {
    cleanNames.push(safeName(draft.creatorName, 'المنظّم'));
  }

  const participants: CustomTournamentParticipant[] = cleanNames.map((name, idx) => ({
    id: idx === 0 ? creatorUid : safeId(`p${idx + 1}`),
    tournamentId: id,
    uid: idx === 0 ? creatorUid : safeId(`seat${idx + 1}`),
    displayName: name,
    clubName: idx === 0 ? safeName(draft.creatorClubName || '', '', 60) : '',
    seed: idx + 1,
    wins: 0,
    points: 0,
    joinedAtMs: now,
  }));

  const scheduleDrafts =
    draft.customMatches && draft.customMatches.length > 0
      ? draft.customMatches
      : buildTournamentSchedule({
          format: draft.format,
          maxPlayers,
          participantNames: cleanNames,
          startsAtMs,
          scheduleIntervalMin,
        });

  const matches: CustomTournamentMatch[] = scheduleDrafts.slice(0, 64).map((m, idx) => ({
    id: `m_${idx + 1}`,
    tournamentId: id,
    roundIndex: clampNum(m.roundIndex, 0, 10),
    roundLabel: safeName(m.roundLabel, 'جولة', 40),
    matchNumber: clampNum(m.matchNumber, 1, 128),
    playerA: safeName(m.playerA, 'مقعد أ', 60),
    playerB: safeName(m.playerB, 'مقعد ب', 60),
    scheduledAtMs: clampNum(m.scheduledAtMs, 1700000000000, 4102444800000),
    status: 'scheduled',
    winnerName: '',
    scoreA: 0,
    scoreB: 0,
    updatedAtMs: now,
  }));

  const tournament: CustomTournament = {
    id,
    code,
    creatorUid,
    creatorName: safeName(draft.creatorName, 'منظّم ألفا'),
    title: safeName(draft.title, 'بطولة ألفا المخصصة', 80),
    description: draft.description.trim().slice(0, 260),
    gameId: safeGameId(draft.gameId),
    format: draft.format,
    visibility: draft.visibility === 'private' ? 'private' : 'public',
    maxPlayers,
    entryStake,
    roundsCount,
    durationMinutes,
    firstPrizeTokens,
    secondPrizeTokens,
    thirdPrizeTokens,
    prizePoolTokens,
    bonusPrizeNote: draft.bonusPrizeNote.trim().slice(0, 120),
    status: 'open',
    startsAtMs,
    scheduleIntervalMin,
    participantCount: participants.length,
    championName: '',
    syncedToCloud: false,
    createdAtMs: now,
    updatedAtMs: now,
    participants,
    matches,
  };

  upsertLocalTournament(tournament);
  return tournament;
}

export async function joinCustomTournament(
  tournament: CustomTournament,
  playerName: string,
  clubName = ''
): Promise<CustomTournament> {
  if (tournament.status !== 'open' || tournament.participantCount >= tournament.maxPlayers) {
    return tournament;
  }
  const uid = getActiveUid();
  if (tournament.participants.some((p) => p.id === uid || p.uid === uid)) {
    return tournament;
  }

  const nextSeed = tournament.participants.length + 1;
  const newParticipant: CustomTournamentParticipant = {
    id: uid,
    tournamentId: tournament.id,
    uid,
    displayName: safeName(playerName, 'لاعب ألفا'),
    clubName: safeName(clubName, '', 60),
    seed: nextSeed,
    wins: 0,
    points: 0,
    joinedAtMs: Date.now(),
  };

  // Fill first open seat label in round 0 if creator is updating locally
  const updatedMatches = tournament.matches.map((m) => {
    if (m.roundIndex !== 0) return m;
    if (m.playerA.includes('مفتوح')) {
      return { ...m, playerA: newParticipant.displayName };
    }
    return m;
  });

  const updated: CustomTournament = {
    ...tournament,
    participantCount: tournament.participantCount + 1,
    updatedAtMs: Date.now(),
    participants: [...tournament.participants, newParticipant],
    matches: updatedMatches,
  };

  upsertLocalTournament(updated);
  return updated;
}

export async function recordCustomTournamentMatchResult(params: {
  tournament: CustomTournament;
  matchId: string;
  winnerName: string;
  scoreA: number;
  scoreB: number;
}): Promise<CustomTournament> {
  const { tournament, matchId, winnerName } = params;
  const scoreA = clampNum(params.scoreA, 0, 100000);
  const scoreB = clampNum(params.scoreB, 0, 100000);
  const targetMatch = tournament.matches.find((m) => m.id === matchId);
  if (!targetMatch) return tournament;

  const isKnockout =
    tournament.format === 'knockout' || tournament.format === '2v2_knockout';
  const maxMainRound = Math.max(
    ...tournament.matches
      .filter((m) => !m.roundLabel.includes('المركز الثالث'))
      .map((m) => m.roundIndex)
  );

  const loserName = winnerName === targetMatch.playerA ? targetMatch.playerB : targetMatch.playerA;

  let nextMatches = tournament.matches.map((m) =>
    m.id === matchId
      ? {
          ...m,
          status: 'completed' as const,
          winnerName,
          scoreA,
          scoreB,
          updatedAtMs: Date.now(),
        }
      : m
  );

  // Advance winner into next knockout bracket slot automatically
  if (isKnockout && targetMatch.roundIndex < maxMainRound && !targetMatch.roundLabel.includes('المركز الثالث')) {
    const currentRoundMatches = nextMatches
      .filter((m) => m.roundIndex === targetMatch.roundIndex && !m.roundLabel.includes('المركز الثالث'))
      .sort((a, b) => a.matchNumber - b.matchNumber);
    const posInRound = currentRoundMatches.findIndex((m) => m.id === matchId);
    const nextRoundMatches = nextMatches
      .filter((m) => m.roundIndex === targetMatch.roundIndex + 1 && !m.roundLabel.includes('المركز الثالث'))
      .sort((a, b) => a.matchNumber - b.matchNumber);

    const nextSlotMatch = nextRoundMatches[Math.floor(posInRound / 2)];
    if (nextSlotMatch) {
      const slotIsA = posInRound % 2 === 0;
      nextMatches = nextMatches.map((m) =>
        m.id === nextSlotMatch.id
          ? {
              ...m,
              playerA: slotIsA ? winnerName : m.playerA,
              playerB: slotIsA ? m.playerB : winnerName,
              updatedAtMs: Date.now(),
            }
          : m
      );
    }

    // Populate 3rd place match from semifinal losers
    if (targetMatch.roundIndex === maxMainRound - 1) {
      const thirdMatch = nextMatches.find((m) => m.roundLabel.includes('المركز الثالث'));
      if (thirdMatch) {
        const slotIsA = posInRound % 2 === 0;
        nextMatches = nextMatches.map((m) =>
          m.id === thirdMatch.id
            ? {
                ...m,
                playerA: slotIsA ? loserName : m.playerA,
                playerB: slotIsA ? m.playerB : loserName,
                updatedAtMs: Date.now(),
              }
            : m
        );
      }
    }
  }

  // Update participant wins/points standings
  const nextParticipants = tournament.participants.map((p) => {
    if (p.displayName === winnerName) {
      return {
        ...p,
        wins: p.wins + 1,
        points: p.points + 3,
      };
    }
    return p;
  });

  // Determine tournament completion & champion
  let nextStatus: CustomTournamentStatus = 'active';
  let championName = tournament.championName;

  if (isKnockout) {
    const finalMatch = nextMatches.find(
      (m) => m.roundIndex === maxMainRound && !m.roundLabel.includes('المركز الثالث')
    );
    if (finalMatch && finalMatch.status === 'completed' && finalMatch.winnerName) {
      championName = finalMatch.winnerName;
      nextStatus = 'completed';
    }
  } else {
    const allDone = nextMatches.every((m) => m.status === 'completed');
    if (allDone) {
      const sorted = [...nextParticipants].sort(
        (a, b) => b.wins - a.wins || b.points - a.points
      );
      championName = sorted[0]?.displayName || winnerName;
      nextStatus = 'completed';
    }
  }

  const updated: CustomTournament = {
    ...tournament,
    status: nextStatus,
    championName,
    updatedAtMs: Date.now(),
    participants: nextParticipants,
    matches: nextMatches,
  };

  upsertLocalTournament(updated);
  return updated;
}

export async function updateCustomTournamentScheduleTime(params: {
  tournament: CustomTournament;
  matchId: string;
  scheduledAtMs: number;
}): Promise<CustomTournament> {
  const { tournament, matchId } = params;
  const scheduledAtMs = clampNum(params.scheduledAtMs, 1700000000000, 4102444800000);
  const nextMatches = tournament.matches.map((m) =>
    m.id === matchId ? { ...m, scheduledAtMs, updatedAtMs: Date.now() } : m
  );
  const updated: CustomTournament = {
    ...tournament,
    updatedAtMs: Date.now(),
    matches: nextMatches,
  };

  upsertLocalTournament(updated);
  return updated;
}

export async function deleteCustomTournament(tournament: CustomTournament): Promise<void> {
  removeLocalTournament(tournament.id);
}

export function getSeededSampleCustomTournaments(playerName: string): CustomTournament[] {
  const existing = loadLocalCustomTournaments();
  if (existing.length > 0) return existing;
  const now = Date.now();
  const sampleMatches = buildTournamentSchedule({
    format: 'knockout',
    maxPlayers: 8,
    participantNames: [
      playerName || 'أنت',
      'سلمان المطيري',
      'ريم السبيعي',
      'طارق الشمري',
      'ماجد الدوسري',
      'شهد الغامدي',
      'تركي العتيبي',
      'بدر الزهراني',
    ],
    startsAtMs: now + 25 * 60 * 1000,
    scheduleIntervalMin: 30,
  });
  const sample: CustomTournament = {
    id: 'ctrn_sample_gold_cup',
    code: 'TRN-ALFA',
    creatorUid: 'alfa_official',
    creatorName: 'مجلس بطولات ألفا',
    title: 'كأس النخبة الأسبوعي للبلوت',
    description: 'بطولة خروج المغلوب لـ ٨ أبطال مع جوائز توكن مجزية وجدول مباريات رسمي.',
    gameId: 'baloot',
    format: 'knockout',
    visibility: 'public',
    maxPlayers: 8,
    entryStake: 200,
    roundsCount: 5,
    durationMinutes: 20,
    firstPrizeTokens: 3000,
    secondPrizeTokens: 1500,
    thirdPrizeTokens: 750,
    prizePoolTokens: 5250,
    bonusPrizeNote: 'كأس ذهبي + وسام بطل النخبة',
    status: 'open',
    startsAtMs: now + 25 * 60 * 1000,
    scheduleIntervalMin: 30,
    participantCount: 8,
    championName: '',
    syncedToCloud: false,
    createdAtMs: now - 10 * 60 * 1000,
    updatedAtMs: now - 10 * 60 * 1000,
    participants: [
      playerName || 'أنت',
      'سلمان المطيري',
      'ريم السبيعي',
      'طارق الشمري',
      'ماجد الدوسري',
      'شهد الغامدي',
      'تركي العتيبي',
      'بدر الزهراني',
    ].map((name, idx) => ({
      id: `seed_${idx + 1}`,
      tournamentId: 'ctrn_sample_gold_cup',
      uid: `seed_${idx + 1}`,
      displayName: name,
      clubName: idx === 0 ? 'نادي فرسان ألفا' : '',
      seed: idx + 1,
      wins: 0,
      points: 0,
      joinedAtMs: now - 10 * 60 * 1000,
    })),
    matches: sampleMatches.map((m, idx) => ({
      id: `m_${idx + 1}`,
      tournamentId: 'ctrn_sample_gold_cup',
      ...m,
      status: 'scheduled',
      winnerName: '',
      scoreA: 0,
      scoreB: 0,
      updatedAtMs: now - 10 * 60 * 1000,
    })),
  };
  saveLocalCustomTournaments([sample]);
  return [sample];
}
