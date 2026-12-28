export type InviteKind = 'room' | 'contest' | 'club' | 'tournament';

export interface RoomSeat {
  id: string;
  name: string;
  seatIndex?: number;
  isHost: boolean;
  isBot: boolean;
  ready: boolean;
}

export interface PrivateRoom {
  id: string;
  code: string;
  name: string;
  gameId: string;
  stake: number;
  maxPlayers: number;
  hostName: string;
  seats: RoomSeat[];
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
  createdAt: number;
}

export interface ContestMatchRecord {
  matchNumber: number;
  opponentName: string;
  status: 'pending' | 'won' | 'lost';
  score: number;
}

export interface ContestEntry {
  id: string;
  code: string;
  title: string;
  gameId: string;
  totalMatches: number;
  prizeTokens: number;
  hostName: string;
  invitedPlayers: string[];
  matches: ContestMatchRecord[];
  rewardClaimed: boolean;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
  createdAt: number;
}

export interface ClubMember {
  id: string;
  name: string;
  role: 'leader' | 'member';
  xpContributed: number;
  tournamentsWon: number;
  wins: number;
  matchesPlayed: number;
  finalsReactionMs: number;
  finalsAccuracyPct: number;
  finalsPlayed: number;
}

export interface ClubInfo {
  id: string;
  code: string;
  name: string;
  motto: string;
  emblemColor: string;
  emblemImageUrl?: string;
  specialtyCategory: string;
  trophies: number;
  clubXp: number;
  members: ClubMember[];
  /** Custom stake configured by the club manager */
  defaultStake?: number;
  customStakes?: number[];
  createdAt: number;
}

export interface TournamentMatch {
  id: string;
  roundIndex: number; // 0: R32 (16), 1: R16 (8), 2: QF (4), 3: SF (2), 4: Final (1), 5: 3rd place (1) -> total 32 matches!
  roundLabel: string;
  matchNumber: number;
  clubA: string;
  clubB: string;
  winner: string | null;
  involvesUserClub: boolean;
  scoreSummary?: string;
}

export interface ClubTournament {
  id: string;
  code: string;
  title: string;
  gameId: string;
  userClubName: string;
  prizeTokens: number;
  clubs: string[];
  matches: TournamentMatch[];
  currentRound: number;
  champion: string | null;
  rewardClaimed: boolean;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
  createdAt: number;
}

export interface SocialArenaState {
  rooms: PrivateRoom[];
  contests: ContestEntry[];
  clubs: ClubInfo[];
  activeClubId: string | null;
  tournaments: ClubTournament[];
  claimedClubRewards?: Record<string, string[]>;
}

export interface ActiveCompetitiveSession {
  kind: 'room' | 'contest' | 'tournament';
  id: string;
  title: string;
  gameId: string;
  subtitle: string;
  matchNumber?: number;
  stake?: number;
  liveRoomCode?: string;
  isSpectator?: boolean;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
}
