import { LaunchMode } from './game';
import { FairPlayAlert } from '../utils/antiCheat';

export type ReportReason =
  | 'profanity_insult'
  | 'incitement'
  | 'abuse'
  | 'cheating'
  | 'harassment'
  | 'spam'
  | 'inappropriate_name'
  | 'other';

export type ReportContextType = 'room' | 'chat' | 'replay' | 'club' | 'profile';

export interface ActiveBanRecord {
  targetKey: string;
  targetName: string;
  reasonSummary: string;
  reportCount: number;
  threshold: number;
  tier: '24h' | '7d' | 'permanent';
  durationLabel: string;
  bannedAt: number;
  expiresAt: number | null; // null = permanent
}

export interface ServerReportOutcome {
  targetPlayerId: string;
  targetPlayerName?: string;
  reason: string;
  reportCount: number;
  threshold: number;
  duplicate?: boolean;
  banned: boolean;
  ban?: ActiveBanRecord | null;
  evidenceMatchId?: string;
  receivedAt: number;
}

export type LiveGameAlertKind = 'room_opening' | 'game_started' | 'tournament_starting';

export interface LiveGameAlert {
  id: string;
  kind: LiveGameAlertKind;
  gameId: string;
  roomCode?: string;
  clubName?: string;
  hostName?: string;
  title: string;
  subtitle: string;
  seatsFilled?: number;
  maxPlayers?: number;
  startsInSec?: number;
  createdAt: number;
  isPreview?: boolean;
}

export interface AbuseReportRecord {
  id: string;
  reporterUid: string;
  reporterName: string;
  targetPlayerId: string;
  targetPlayerName: string;
  reason: ReportReason;
  contextType: ReportContextType;
  contextId: string;
  evidenceMatchId?: string;
  details: string;
  status: 'submitted' | 'under_review' | 'auto_banned';
  syncedToCloud: boolean;
  createdAtMs: number;
  serverReportCount?: number;
  serverThreshold?: number;
  triggeredAutoBan?: boolean;
  banDurationLabel?: string;
}

export interface OnlinePlayer {
  clientId: string;
  playerName: string;
  elo: number;
  rankLabel: string;
  clubName: string;
  status: 'online' | 'in_room' | 'in_match';
  roomCode: string | null;
  lastSeenAt: number;
}

export interface LiveSeat {
  clientId: string;
  name: string;
  team: 'A' | 'B';
  seatIndex?: number;
  isHost: boolean;
  ready: boolean;
  score: number;
  elo: number;
  /** Current consecutive-win streak shown on the shared table. */
  winStreak?: number;
}

export interface LiveSpectator {
  clientId: string;
  name: string;
}

export interface LiveChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  emoji?: string;
  kind: 'quick' | 'reaction' | 'system';
  createdAt: number;
}

export interface LiveMoveEntry {
  id: string;
  playerId: string;
  playerName: string;
  team: 'A' | 'B';
  summary: string;
  pointsDelta: number;
  createdAt: number;
}

export interface LiveRoomMusicDj {
  ownerId: string;
  ownerName: string;
  trackId: string;
  trackTitle: string;
  mimeType: string;
  isPlaying: boolean;
  startedAt: number;
  updatedAt: number;
  positionSec: number;
}

export interface LiveOnlineRoom {
  code: string;
  name: string;
  gameId: string;
  stake: number;
  maxPlayers: number;
  mode: 'ffa' | '2v2';
  hostId: string;
  hostName: string;
  seats: LiveSeat[];
  spectators: LiveSpectator[];
  chat: LiveChatMessage[];
  moves: LiveMoveEntry[];
  musicDj: LiveRoomMusicDj | null;
  status: 'waiting' | 'playing' | 'finished';
  turnIndex: number;
  roundNo: number;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
  fairPlayFlags?: FairPlayAlert[];
  createdAt: number;
}

export interface ClubWarStanding {
  clubId: string;
  clubName: string;
  emblemColor: string;
  warPoints: number;
  wins: number;
  membersActive: number;
}

export interface ScheduledTournamentEvent {
  id: string;
  title: string;
  gameId: string;
  prizeTokens: number;
  entryStake: number;
  maxParticipants: number;
  startsAt: number;
  registrationClosesAt: number;
  participants: { clientId: string; name: string; elo: number }[];
  status: 'registering' | 'live' | 'finished';
  winnerName: string | null;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
}

export interface IncomingChallenge {
  fromClientId: string;
  fromName: string;
  fromElo: number;
  gameId: string;
  roomCode: string | null;
  mode: 'ffa' | '2v2';
  createdAt: number;
}

export type SeasonDivisionId = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';

export interface BattlePassTier {
  tier: number;
  xpRequired: number;
  title: string;
  rewardLabel: string;
  rewardTokens: number;
  unlockNote?: string;
}

export interface DailyWeeklyMission {
  id: string;
  period: 'daily' | 'weekly';
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardTokens: number;
  rewardSeasonXp: number;
  claimed: boolean;
}

export interface MatchCoachStep {
  step: number;
  phase: string;
  actionSummary: string;
  reactionMs: number;
  quality: 'optimal' | 'good' | 'risky';
  coachNote: string;
}

export interface MatchReplayRecord {
  id: string;
  gameId: string;
  gameTitle: string;
  roomName: string;
  mode: LaunchMode;
  won: boolean;
  rawScore: number;
  multipliedScore: number;
  eloDelta: number;
  avgReactionMs: number;
  decisionAccuracyPct: number;
  opponentName: string;
  opponentClientId?: string;
  opponentScore?: number;
  durationMs?: number;
  steps: MatchCoachStep[];
  summaryAdvice: string;
  playedAt: number;
}

export type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly';

export interface GlobalLeaderboardEntry {
  clientId: string;
  playerName: string;
  clubName: string;
  elo: number;
  rankLabel: string;
  dailyPoints: number;
  weeklyPoints: number;
  monthlyPoints: number;
  wins: number;
  matchesPlayed: number;
  bestStreak: number;
  updatedAt: number;
}

export interface LeaderboardPrizeClaim {
  id: string;
  period: LeaderboardPeriod;
  periodKey: string;
  rank: 1 | 2 | 3;
  prizeTokens: number;
  score: number;
  awardedAt: number;
}

export interface PeriodPlayerStats {
  dailyKey: string;
  dailyPoints: number;
  dailyWins: number;
  weeklyKey: string;
  weeklyPoints: number;
  weeklyWins: number;
  monthlyKey: string;
  monthlyPoints: number;
  monthlyWins: number;
}

export interface CompetitiveState {
  seasonId: string;
  elo: number;
  peakElo: number;
  seasonXp: number;
  wins: number;
  matchesPlayed: number;
  winStreak: number;
  claimedBattlePassTiers: number[];
  missionDateKey: string;
  missionWeekKey: string;
  missions: DailyWeeklyMission[];
  friendNames: string[];
  blockedPlayerIds: string[];
  reports: AbuseReportRecord[];
  replays: MatchReplayRecord[];
  periodStats: PeriodPlayerStats;
  claimedLeaderboardPrizes: LeaderboardPrizeClaim[];
}

export interface ClubFriendMatchMove {
  id: string;
  step: number;
  playerName: string;
  summary: string;
  scoreA: number;
  scoreB: number;
  at: number;
}

export interface ClubFriendMatchItem {
  id: string;
  roomCode: string;
  clubName: string;
  gameId: string;
  gameTitle: string;
  playerAName: string;
  playerBName: string;
  scoreA: number;
  scoreB: number;
  status: 'live' | 'finished';
  likes: number;
  spectatorCount: number;
  startedAt: number;
  endedAt: number | null;
  replayExpiresAt: number | null;
  moves: ClubFriendMatchMove[];
}
