import type { ClubFriendMatchItem, MatchReplayRecord } from '../types/competitive';

export interface HeadToHeadMatch {
  id: string;
  opponentName: string;
  opponentClientId?: string;
  gameId: string;
  gameTitle: string;
  roomName: string;
  playerScore: number;
  opponentScore: number | null;
  outcome: 'win' | 'loss' | 'draw';
  playedAt: number;
  avgReactionMs?: number;
  decisionAccuracyPct?: number;
  source: 'replay' | 'club';
}

export interface HeadToHeadSummary {
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  winRatePct: number;
  avgPlayerScore: number | null;
  avgOpponentScore: number | null;
  biggestWinMargin: number | null;
  avgReactionMs: number | null;
  decisionAccuracyPct: number | null;
  currentStreak: number;
  bestStreak: number;
  recentForm: Array<'win' | 'loss' | 'draw'>;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export function matchesForFriend(
  replays: MatchReplayRecord[],
  clubMatches: ClubFriendMatchItem[],
  playerName: string,
  friendName: string
): HeadToHeadMatch[] {
  const records: HeadToHeadMatch[] = [];

  for (const replay of replays) {
    if (replay.opponentName !== friendName || replay.opponentName === playerName) continue;
    records.push({
      id: replay.id,
      opponentName: replay.opponentName,
      opponentClientId: replay.opponentClientId,
      gameId: replay.gameId,
      gameTitle: replay.gameTitle,
      roomName: replay.roomName,
      playerScore: replay.multipliedScore,
      opponentScore: replay.opponentScore ?? null,
      outcome: replay.won ? 'win' : 'loss',
      playedAt: replay.playedAt,
      avgReactionMs: replay.avgReactionMs,
      decisionAccuracyPct: replay.decisionAccuracyPct,
      source: 'replay',
    });
  }

  for (const match of clubMatches) {
    if (match.status !== 'finished') continue;
    const isPlayerA = match.playerAName === playerName;
    const isPlayerB = match.playerBName === playerName;
    if (!isPlayerA && !isPlayerB) continue;
    const opponentName = isPlayerA ? match.playerBName : match.playerAName;
    if (opponentName !== friendName || opponentName === playerName) continue;
    const playerScore = isPlayerA ? match.scoreA : match.scoreB;
    const opponentScore = isPlayerA ? match.scoreB : match.scoreA;
    records.push({
      id: `club_${match.id}`,
      opponentName,
      gameId: match.gameId,
      gameTitle: match.gameTitle,
      roomName: match.roomCode,
      playerScore,
      opponentScore,
      outcome: playerScore > opponentScore ? 'win' : playerScore < opponentScore ? 'loss' : 'draw',
      playedAt: match.endedAt ?? match.startedAt,
      source: 'club',
    });
  }

  return records.sort((a, b) => b.playedAt - a.playedAt);
}

export function allHeadToHeadMatches(
  replays: MatchReplayRecord[],
  clubMatches: ClubFriendMatchItem[],
  playerName: string
): HeadToHeadMatch[] {
  const friendNames = new Set<string>();
  for (const replay of replays) {
    if (replay.opponentName && replay.opponentName !== playerName) friendNames.add(replay.opponentName);
  }
  for (const match of clubMatches) {
    if (match.status !== 'finished') continue;
    if (match.playerAName === playerName && match.playerBName !== playerName) {
      friendNames.add(match.playerBName);
    }
    if (match.playerBName === playerName && match.playerAName !== playerName) {
      friendNames.add(match.playerAName);
    }
  }
  return Array.from(friendNames).flatMap((name) =>
    matchesForFriend(replays, clubMatches, playerName, name)
  );
}

export function summarizeHeadToHead(matches: HeadToHeadMatch[]): HeadToHeadSummary {
  const wins = matches.filter((match) => match.outcome === 'win').length;
  const losses = matches.filter((match) => match.outcome === 'loss').length;
  const draws = matches.filter((match) => match.outcome === 'draw').length;
  const scored = matches.filter((match) => match.opponentScore !== null);
  const margins = scored
    .filter((match) => match.outcome === 'win')
    .map((match) => match.playerScore - (match.opponentScore ?? 0));
  let currentStreak = 0;
  for (const match of matches) {
    if (match.outcome !== 'win') break;
    currentStreak += 1;
  }
  let bestStreak = 0;
  let runningStreak = 0;
  for (const match of [...matches].reverse()) {
    if (match.outcome === 'win') {
      runningStreak += 1;
      bestStreak = Math.max(bestStreak, runningStreak);
    } else {
      runningStreak = 0;
    }
  }

  return {
    matches: matches.length,
    wins,
    losses,
    draws,
    winRatePct: matches.length > 0 ? Math.round((wins / matches.length) * 100) : 0,
    avgPlayerScore: average(matches.map((match) => match.playerScore)),
    avgOpponentScore: average(scored.map((match) => match.opponentScore ?? 0)),
    biggestWinMargin: margins.length > 0 ? Math.max(...margins) : null,
    avgReactionMs: average(
      matches.filter((match) => match.avgReactionMs !== undefined).map((match) => match.avgReactionMs!)
    ),
    decisionAccuracyPct: average(
      matches
        .filter((match) => match.decisionAccuracyPct !== undefined)
        .map((match) => match.decisionAccuracyPct!)
    ),
    currentStreak,
    bestStreak,
    recentForm: matches.slice(0, 5).map((match) => match.outcome),
  };
}

export function formatMatchDate(timestamp: number): string {
  return new Intl.DateTimeFormat('ar', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}
