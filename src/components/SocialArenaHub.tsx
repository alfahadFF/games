import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BellRing,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Flag,
  Flame,
  ImagePlus,
  Layers,
  Link2,
  MessageCircle,
  Play,
  Plus,
  Radio,
  Shield,
  Sliders,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CATEGORIES, GAMES } from '../data/gamesCatalog';
import {
  ActiveCompetitiveSession,
  ClubInfo,
  ClubTournament,
  ContestEntry,
  InviteKind,
  PrivateRoom,
  RoomSeat,
  SocialArenaState,
} from '../types/social';
import {
  buildInviteLink,
  createClubRecord,
  createEightMatchContest,
  createPrivateRoom,
  createThirtyTwoGameTournament,
  parseInviteHash,
} from '../utils/socialStorage';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { ClubAnalyticsDashboard } from './ClubAnalyticsDashboard';
import { ClubEmblemStudioModal } from './ClubEmblemStudioModal';
import {
  ClubFriendLiveWatchLobby,
  ClubRankAndBadgesCard,
} from './ClubProgressionAndLivePanel';
import { GlobalLeaderboardPanel } from './GlobalLeaderboardPanel';
import {
  ClubWarsLeaderboardPanel,
  OnlineFriendsDirectory,
  RealtimeLiveRoomsSection,
  ScheduledEventsPanel,
} from './RealtimeLiveRoomPanel';
import { ClubComparisonProfile, OpponentComparisonModal } from './OpponentComparisonModal';
import { ReportTargetDraft } from './ReportAbuseModal';
import { DailyClubSchedulePanel } from './DailyClubSchedulePanel';
import { CustomTournamentBuilderPanel } from './CustomTournamentBuilderPanel';
import {
  AllowedDurationMinutes,
  DEFAULT_MATCH_DURATION,
  DEFAULT_ROUNDS_COUNT,
  MatchRulesPicker,
  sanitizeAllowedDuration,
} from './MatchRulesPicker';
import { SEAT_COMPASS_META } from '../utils/antiCheat';
import { playChannelCue, speakCommentary } from '../utils/audioStudioPro';
import { ClubChatMessage, normalizeChatKey } from '../utils/socialChatStorage';
import { useFingerScroll } from '../hooks/useFingerScroll';
import { ClubGroupChatPanel } from './ClubGroupChatPanel';
import { FriendMatchupCenter } from './FriendMatchupCenter';
import {
  ClubFriendMatchItem,
  ClubWarStanding,
  GlobalLeaderboardEntry,
  LeaderboardPrizeClaim,
  LiveOnlineRoom,
  MatchReplayRecord,
  OnlinePlayer,
  PeriodPlayerStats,
  ScheduledTournamentEvent,
} from '../types/competitive';

type SocialSubTab = 'rooms' | 'contests' | 'clubs' | 'tournaments' | 'friends' | 'matchups' | 'leaderboard';

interface LobbyJoinAlert {
  id: string;
  roomId: string;
  roomName: string;
  roomCode: string;
  gameId: string;
  stake: number;
  seatId: string;
  playerName: string;
  isBot: boolean;
  seatsFilled: number;
  maxPlayers: number;
  isRoomFull: boolean;
  createdAt: number;
}

interface SocialArenaHubProps {
  arena: SocialArenaState;
  playerName: string;
  muted?: boolean;
  onToggleMute?: () => void;
  onOpenAudioPanel?: () => void;
  onOpenFriendsModal?: (opts?: { tab?: 'friends' | 'messages' | 'gifts' | 'invites'; targetName?: string; gameId?: string }) => void;
  initialSubTab?: SocialSubTab;
  pendingInvite?: {
    kind: InviteKind;
    code: string;
    title: string;
    gameId?: string;
  } | null;
  onDismissInvite?: () => void;
  onUpdateArena: (updater: (prev: SocialArenaState) => SocialArenaState) => void;
  onLaunchCompetitiveGame: (session: ActiveCompetitiveSession) => void;
  realtimeConnected?: boolean;
  realtimeClientId?: string;
  liveRooms?: LiveOnlineRoom[];
  activeLiveRoom?: LiveOnlineRoom | null;
  asSpectator?: boolean;
  onlinePresence?: OnlinePlayer[];
  friendNames?: string[];
  blockedPlayerIds?: string[];
  clubWarEndsAt?: number;
  clubWarStandings?: ClubWarStanding[];
  scheduledEvents?: ScheduledTournamentEvent[];
  onCreateLiveRoom?: (params: {
    name: string;
    gameId: string;
    stake: number;
    maxPlayers: number;
    mode: 'ffa' | '2v2';
    roundsCount?: number;
    durationMinutes?: AllowedDurationMinutes;
  }) => void;
  onJoinLiveRoom?: (roomCode: string, preferredSeatIndex?: number) => void;
  onSelectLiveSeat?: (roomCode: string, seatIndex: number) => void;
  onJoinSpectator?: (roomCode: string) => void;
  onLeaveLiveRoom?: () => void;
  onSwitchTeam2v2?: (roomCode: string) => void;
  onStartLiveMatch?: (roomCode: string) => void;
  onSendQuickChat?: (roomCode: string, payload: { presetId?: string; text?: string; emoji?: string }) => void;
  onChallengePlayer?: (player: OnlinePlayer) => void;
  onAddFriend?: (name: string) => void;
  onOpenPlayerProfile?: (name: string) => void;
  onRemoveFriend?: (name: string) => void;
  onContributeWarPoints?: (clubName: string) => void;
  onRegisterScheduledEvent?: (eventId: string) => void;
  onReportTarget?: (draft: ReportTargetDraft) => void;
  leaderboardEntries?: GlobalLeaderboardEntry[];
  cloudLeaderboardEntries?: GlobalLeaderboardEntry[];
  selfElo?: number;
  selfWins?: number;
  selfMatchesPlayed?: number;
  selfBestStreak?: number;
  selfWinStreak?: number;
  friendMatchReplays?: MatchReplayRecord[];
  selfAvgRoundScore?: number;
  selfDecisionSpeedMs?: number;
  selfDecisionAccuracyPct?: number;
  periodStats?: PeriodPlayerStats;
  claimedLeaderboardPrizes?: LeaderboardPrizeClaim[];
  periodResets?: {
    dailyResetAt: number;
    weeklyResetAt: number;
    monthlyResetAt: number;
  };
  clubFriendMatches?: ClubFriendMatchItem[];
  onSpectateClubMatch?: (matchId: string) => void;
  onLeaveClubSpectate?: (matchId: string) => void;
  onLikeClubMatch?: (matchId: string) => void;
  onClaimClubReward?: (clubId: string, rewardId: string, tokens: number, title: string) => void;
  clubMessagesByKey?: Record<string, ClubChatMessage[]>;
  onJoinClubChat?: (clubKey: string, clubName: string) => void;
  onSendClubChat?: (clubKey: string, clubName: string, text: string, kind?: 'text' | 'quick') => void;
  onAwardTournamentPrize?: (amount: number, title: string) => void;
}

const ARABIC_CHALLENGER_NAMES = [
  'سلمان المطيري',
  'ريم السبيعي',
  'طارق الشمري',
  'لجين القحطاني',
  'ماجد الدوسري',
  'شهد الغامدي',
  'تركي العتيبي',
  'ياسمين الحربي',
  'بدر الزهراني',
  'مها الشهراني',
];

const EMBLEM_COLORS = [
  { id: 'gold', label: 'ذهبي', hex: '#D99B26' },
  { id: 'emerald', label: 'زمردي', hex: '#10B981' },
  { id: 'crimson', label: 'قرمزي', hex: '#E11D48' },
  { id: 'royal', label: 'ملكي', hex: '#3B82F6' },
  { id: 'violet', label: 'بنفسجي', hex: '#8B5CF6' },
];

export const SocialArenaHub: React.FC<SocialArenaHubProps> = ({
  arena,
  playerName,
  muted = true,
  onToggleMute,
  onOpenAudioPanel,
  onOpenFriendsModal,
  initialSubTab = 'rooms',
  pendingInvite,
  onDismissInvite,
  onUpdateArena,
  onLaunchCompetitiveGame,
  realtimeConnected = false,
  realtimeClientId = 'local_player',
  liveRooms = [],
  activeLiveRoom = null,
  asSpectator = false,
  onlinePresence = [],
  friendNames = [],
  blockedPlayerIds = [],
  clubWarEndsAt = Date.now() + 36 * 60 * 60 * 1000,
  clubWarStandings = [],
  scheduledEvents = [],
  onCreateLiveRoom,
  onJoinLiveRoom,
  onSelectLiveSeat,
  onJoinSpectator,
  onLeaveLiveRoom,
  onSwitchTeam2v2,
  onStartLiveMatch,
  onSendQuickChat,
  onChallengePlayer,
  onAddFriend,
  onOpenPlayerProfile,
  onRemoveFriend,
  onContributeWarPoints,
  onRegisterScheduledEvent,
  onReportTarget,
  leaderboardEntries = [],
  cloudLeaderboardEntries = [],
  selfElo = 1200,
  selfWins = 0,
  selfMatchesPlayed = 0,
  selfBestStreak = 0,
  selfWinStreak = 0,
  friendMatchReplays = [],
  selfAvgRoundScore = 175,
  selfDecisionSpeedMs = 1580,
  selfDecisionAccuracyPct = 86,
  periodStats,
  claimedLeaderboardPrizes = [],
  periodResets,
  clubFriendMatches = [],
  onSpectateClubMatch,
  onLeaveClubSpectate,
  onLikeClubMatch,
  onClaimClubReward,
  clubMessagesByKey = {},
  onJoinClubChat,
  onSendClubChat,
  onAwardTournamentPrize,
}) => {
  const [tourneyViewMode, setTourneyViewMode] = useState<'custom' | 'daily' | 'club32'>('custom');
  const [subTab, setSubTab] = useState<SocialSubTab>(
    pendingInvite
      ? pendingInvite.kind === 'room'
        ? 'rooms'
        : pendingInvite.kind === 'contest'
          ? 'contests'
          : pendingInvite.kind === 'club'
            ? 'clubs'
            : 'tournaments'
      : initialSubTab
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const socialTabsRail = useFingerScroll<HTMLDivElement>(false);

  // Lobby animated visual & audio alerts for newly joined players
  const [joinAlerts, setJoinAlerts] = useState<LobbyJoinAlert[]>([]);
  const [recentSeatMap, setRecentSeatMap] = useState<Record<string, number>>({});
  const [recentRoomBannerMap, setRecentRoomBannerMap] = useState<
    Record<string, { playerName: string; isBot: boolean; isRoomFull: boolean; at: number }>
  >({});
  const [autoAcceptPlayers, setAutoAcceptPlayers] = useState(true);
  const prevRoomSeatsRef = useRef<Map<string, Set<string>> | null>(null);

  // Room form
  const [roomName, setRoomName] = useState('ديوانية الأصدقاء');
  const [roomGameId, setRoomGameId] = useState('baloot');
  const [roomStake, setRoomStake] = useState(50);
  const [useCustomRoomStake, setUseCustomRoomStake] = useState(false);
  const [customRoomStakeVal, setCustomRoomStakeVal] = useState('7500');
  const [roomSeats, setRoomSeats] = useState(4);
  const [roomRoundsCount, setRoomRoundsCount] = useState(DEFAULT_ROUNDS_COUNT);
  const [roomDurationMinutes, setRoomDurationMinutes] = useState<AllowedDurationMinutes>(DEFAULT_MATCH_DURATION);

  // Contest form (free round count + strict 10/15/20/25/30 duration)
  const [contestTitle, setContestTitle] = useState('بطولة الجولات الكبرى');
  const [contestGameId, setContestGameId] = useState('tarneeb');
  const [contestPrize, setContestPrize] = useState(400);
  const [contestRoundsCount, setContestRoundsCount] = useState(8);
  const [contestDurationMinutes, setContestDurationMinutes] = useState<AllowedDurationMinutes>(15);

  // Club form
  const [clubName, setClubName] = useState('نادي فرسان ألفا');
  const [clubMotto, setClubMotto] = useState('روح الفريق تصنع الفارق');
  const [clubColor, setClubColor] = useState('#D99B26');
  const [clubEmblemImageUrl, setClubEmblemImageUrl] = useState<string | undefined>(undefined);
  const [emblemModalTarget, setEmblemModalTarget] = useState<
    | { kind: 'create' }
    | { kind: 'club'; clubId: string; clubName: string; imageUrl?: string }
    | null
  >(null);
  const [clubCategory, setClubCategory] = useState('cards');
  const [friendNameInput, setFriendNameInput] = useState('');

  // 32-Game Inter-Club Tournament form
  const [tourneyTitle, setTourneyTitle] = useState('كأس أندية النخبة (٣٢ مباراة)');
  const [tourneyGameId, setTourneyGameId] = useState('baloot');
  const [tourneyPrize, setTourneyPrize] = useState(1200);
  const [tourneyRoundsCount, setTourneyRoundsCount] = useState(DEFAULT_ROUNDS_COUNT);
  const [tourneyDurationMinutes, setTourneyDurationMinutes] = useState<AllowedDurationMinutes>(20);
  const [selectedBracketRound, setSelectedBracketRound] = useState<Record<string, number>>({});
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [comparisonInitialId, setComparisonInitialId] = useState<string | null>(null);

  // 60-second countdown timers for incomplete private rooms
  const [roomCountdowns, setRoomCountdowns] = useState<Record<string, number>>({});
  const autoLaunchedRoomsRef = useRef<Set<string>>(new Set());

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 4000);
  };

  const triggerJoinFeedback = useCallback(
    (entries: { room: PrivateRoom; seat: RoomSeat }[]) => {
      if (entries.length === 0) return;

      const anyFull = entries.some((e) => e.room.seats.length >= e.room.maxPlayers);
      const anyHuman = entries.some((e) => !e.seat.isBot);
      if (anyFull) {
        sound.roomReady();
      } else {
        sound.playerJoined(anyHuman);
      }

      const now = Date.now();
      const newAlerts: LobbyJoinAlert[] = entries.map(({ room, seat }, idx) => ({
        id: `join_alert_${now}_${idx}_${seat.id}`,
        roomId: room.id,
        roomName: room.name,
        roomCode: room.code,
        gameId: room.gameId,
        stake: room.stake,
        seatId: seat.id,
        playerName: seat.name,
        isBot: seat.isBot,
        seatsFilled: room.seats.length,
        maxPlayers: room.maxPlayers,
        isRoomFull: room.seats.length >= room.maxPlayers,
        createdAt: now,
      }));

      setJoinAlerts((prev) => [...newAlerts, ...prev].slice(0, 3));

      setRecentSeatMap((prev) => {
        const next = { ...prev };
        for (const { seat } of entries) next[seat.id] = now;
        return next;
      });

      setRecentRoomBannerMap((prev) => {
        const next = { ...prev };
        for (const { room, seat } of entries) {
          next[room.id] = {
            playerName: seat.name,
            isBot: seat.isBot,
            isRoomFull: room.seats.length >= room.maxPlayers,
            at: now,
          };
        }
        return next;
      });

      const alertIds = new Set(newAlerts.map((a) => a.id));
      const seatIds = new Set(entries.map((e) => e.seat.id));
      const roomIds = new Set(entries.map((e) => e.room.id));

      window.setTimeout(() => {
        setJoinAlerts((prev) => prev.filter((a) => !alertIds.has(a.id)));
      }, 4500);

      window.setTimeout(() => {
        setRecentSeatMap((prev) => {
          const next = { ...prev };
          for (const sid of seatIds) {
            if (next[sid] === now) delete next[sid];
          }
          return next;
        });
        setRecentRoomBannerMap((prev) => {
          const next = { ...prev };
          for (const rid of roomIds) {
            if (next[rid]?.at === now) delete next[rid];
          }
          return next;
        });
      }, 4200);
    },
    []
  );

  // Detect any newly added seats across rooms (manual add, invite link, code join, or live queue)
  useEffect(() => {
    const nextMap = new Map<string, Set<string>>();
    for (const room of arena.rooms) {
      nextMap.set(room.id, new Set(room.seats.map((s) => s.id)));
    }

    if (prevRoomSeatsRef.current === null) {
      prevRoomSeatsRef.current = nextMap;
      return;
    }

    const prevMap = prevRoomSeatsRef.current;
    const newlyJoined: { room: PrivateRoom; seat: RoomSeat }[] = [];

    for (const room of arena.rooms) {
      const prevSeats = prevMap.get(room.id);
      if (!prevSeats) {
        // Brand-new room joined with non-host seats (e.g. invite acceptance)
        for (const seat of room.seats) {
          if (!seat.isHost) {
            newlyJoined.push({ room, seat });
          }
        }
      } else {
        for (const seat of room.seats) {
          if (!prevSeats.has(seat.id)) {
            newlyJoined.push({ room, seat });
          }
        }
      }
    }

    prevRoomSeatsRef.current = nextMap;

    if (newlyJoined.length > 0) {
      triggerJoinFeedback(newlyJoined);
    }
  }, [arena.rooms, triggerJoinFeedback]);

  const copyInvite = async (
    id: string,
    kind: InviteKind,
    code: string,
    title: string,
    gameId?: string
  ) => {
    const link = buildInviteLink(kind, code, title, gameId);
    const shareText = `دعوة من ${playerName} في Alfa Games:\n${title}\nالرمز: ${code}\nالرابط: ${link}`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
      }
    } catch {
      // Fallback: ignore clipboard error in restricted frames
    }
    sound.click();
    setCopiedId(id);
    flashNotice(`تم نسخ رابط وكود الدعوة (${code}) — شاركه مع أصدقائك الآن!`);
    window.setTimeout(() => setCopiedId(null), 2500);
  };

  const activeClub =
    arena.clubs.find((c) => c.id === arena.activeClubId) ?? arena.clubs[0] ?? null;

  const selfComparisonProfile = useMemo<ClubComparisonProfile>(() => {
    const memberSelf =
      activeClub?.members.find((m) => m.name === playerName) ??
      activeClub?.members.find((m) => m.role === 'leader');
    const resolvedMatches =
      selfMatchesPlayed > 0 ? selfMatchesPlayed : memberSelf?.matchesPlayed ?? 1;
    const resolvedWins = selfMatchesPlayed > 0 ? selfWins : memberSelf?.wins ?? 0;
    const winRatePct = Math.min(
      100,
      Math.max(0, Math.round((resolvedWins / Math.max(1, resolvedMatches)) * 100))
    );

    return {
      id: 'self_player',
      name: playerName,
      clubName: activeClub?.name ?? 'نادي فرسان ألفا',
      sourceLabel: 'ملفك التنافسي',
      rankLabel:
        selfElo >= 1650
          ? 'ماسي'
          : selfElo >= 1450
            ? 'بلاتيني'
            : selfElo >= 1250
              ? 'ذهبي'
              : 'فضي',
      elo: selfElo,
      wins: resolvedWins,
      matchesPlayed: resolvedMatches,
      winRatePct,
      avgRoundScore: Math.max(85, Math.round(selfAvgRoundScore)),
      decisionSpeedMs: Math.max(750, Math.round(selfDecisionSpeedMs)),
      accuracyPct: Math.min(99, Math.max(60, Math.round(selfDecisionAccuracyPct))),
    };
  }, [
    activeClub,
    playerName,
    selfAvgRoundScore,
    selfDecisionAccuracyPct,
    selfDecisionSpeedMs,
    selfElo,
    selfMatchesPlayed,
    selfWins,
  ]);

  const clubComparisonOpponents = useMemo<ClubComparisonProfile[]>(() => {
    const byName = new Map<string, ClubComparisonProfile>();

    // 1. All club members across joined clubs (excluding self)
    for (const club of arena.clubs) {
      for (const m of club.members) {
        if (m.name === playerName) continue;
        if (byName.has(m.name)) continue;
        const mMatches = Math.max(1, m.matchesPlayed);
        const mWinRate = Math.min(100, Math.round((m.wins / mMatches) * 100));
        const avgScore = Math.max(
          95,
          Math.round(92 + (m.xpContributed / mMatches) * 2.1 + m.tournamentsWon * 16)
        );
        const eloEstimate = 1120 + mWinRate * 4 + m.tournamentsWon * 45;
        byName.set(m.name, {
          id: `club_mem_${m.id}`,
          name: m.name,
          clubName: club.name,
          sourceLabel: club.id === activeClub?.id ? 'عضو ناديك' : 'عضو نادٍ منافس',
          rankLabel: eloEstimate >= 1500 ? 'نخبة النادي' : 'عضو نشط',
          elo: eloEstimate,
          wins: m.wins,
          matchesPlayed: mMatches,
          winRatePct: mWinRate,
          avgRoundScore: avgScore,
          decisionSpeedMs: Math.max(850, m.finalsReactionMs || 1520),
          accuracyPct: Math.min(99, Math.max(62, m.finalsAccuracyPct || 82)),
        });
      }
    }

    // 2. Players from live & recent Club Friend Matches
    for (const fm of clubFriendMatches) {
      const participants = [
        { name: fm.playerAName, score: fm.scoreA },
        { name: fm.playerBName, score: fm.scoreB },
      ];
      for (const p of participants) {
        if (!p.name || p.name === playerName || byName.has(p.name)) continue;
        let hash = 0;
        for (let i = 0; i < p.name.length; i++) hash = (hash * 31 + p.name.charCodeAt(i)) % 997;
        const matchesPlayed = 12 + (hash % 24);
        const winRatePct = 44 + (hash % 40);
        const wins = Math.round((matchesPlayed * winRatePct) / 100);
        const speedMs = 1080 + (hash % 11) * 115;
        byName.set(p.name, {
          id: `fm_${fm.id}_${p.name}`,
          name: p.name,
          clubName: fm.clubName,
          sourceLabel: 'منافس مباريات الأصدقاء',
          rankLabel: 'لاعب نشط',
          elo: 1180 + (hash % 380),
          wins,
          matchesPlayed,
          winRatePct,
          avgRoundScore: Math.max(105, Math.round(p.score > 0 ? p.score * 0.85 : 155 + (hash % 90))),
          decisionSpeedMs: speedMs,
          accuracyPct: 74 + (hash % 20),
        });
      }
    }

    // 3. Global leaderboard & online club rivals
    const combinedLb = [...leaderboardEntries, ...cloudLeaderboardEntries];
    for (const lb of combinedLb) {
      if (lb.clientId === realtimeClientId || lb.playerName === playerName) continue;
      if (byName.has(lb.playerName)) continue;
      const matchesPlayed = Math.max(1, lb.matchesPlayed);
      const winRatePct = Math.min(100, Math.round((lb.wins / matchesPlayed) * 100));
      const avgRoundScore = Math.max(
        110,
        Math.round(98 + (lb.weeklyPoints / matchesPlayed) * 1.4 + Math.max(0, lb.elo - 1100) * 0.22)
      );
      const decisionSpeedMs = Math.max(
        920,
        Math.min(2450, Math.round(2250 - (lb.elo - 1050) * 0.85 - winRatePct * 3.2))
      );
      byName.set(lb.playerName, {
        id: `lb_${lb.clientId}`,
        name: lb.playerName,
        clubName: lb.clubName || 'نادي المنافسين',
        sourceLabel: 'منافس التصنيف العالمي',
        rankLabel: lb.rankLabel,
        elo: lb.elo,
        wins: lb.wins,
        matchesPlayed,
        winRatePct,
        avgRoundScore,
        decisionSpeedMs,
        accuracyPct: Math.min(97, Math.max(70, Math.round(68 + winRatePct * 0.28))),
      });
    }

    return Array.from(byName.values());
  }, [
    activeClub?.id,
    arena.clubs,
    cloudLeaderboardEntries,
    clubFriendMatches,
    leaderboardEntries,
    playerName,
    realtimeClientId,
  ]);

  const openOpponentComparison = useCallback(
    (targetName?: string) => {
      if (targetName) {
        const match = clubComparisonOpponents.find(
          (o) => o.name === targetName || o.id === targetName
        );
        setComparisonInitialId(match?.id ?? clubComparisonOpponents[0]?.id ?? null);
      } else {
        setComparisonInitialId(clubComparisonOpponents[0]?.id ?? null);
      }
      setComparisonOpen(true);
    },
    [clubComparisonOpponents]
  );

  const pickDistinctChallengerName = (existingNames: string[], isBot: boolean): string => {
    const pool = ARABIC_CHALLENGER_NAMES.filter((n) => !existingNames.includes(n));
    if (pool.length > 0) {
      return pool[Math.floor(Math.random() * pool.length)];
    }
    return isBot
      ? `منافس ذكي ${Math.floor(10 + Math.random() * 89)}`
      : `ضيف الغرفة ${Math.floor(10 + Math.random() * 89)}`;
  };

  const handleCreateRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedStake = useCustomRoomStake
      ? Math.min(10_000_000, Math.max(0, Math.round(Number(customRoomStakeVal.replace(/[^\d]/g, '')) || 0)))
      : roomStake;
    const room = createPrivateRoom({
      name: roomName,
      gameId: roomGameId,
      stake: resolvedStake,
      maxPlayers: roomSeats,
      hostName: playerName,
      roundsCount: roomRoundsCount,
      durationMinutes: roomDurationMinutes,
    });
    onUpdateArena((prev) => ({
      ...prev,
      rooms: [room, ...prev.rooms].slice(0, 15),
    }));
    setRoomCountdowns((prev) => ({ ...prev, [room.id]: 60 }));
    flashNotice(`تم إنشاء الغرفة «${room.name}» برمز الدعوة ${room.code} (${toArabicDigits(roomRoundsCount)} جولات • ${toArabicDigits(roomDurationMinutes)} دقيقة)`);
  };

  const launchIncompleteRoomVsAi = useCallback(
    (room: PrivateRoom) => {
      onUpdateArena((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => {
          if (r.id !== room.id || r.seats.length >= r.maxPlayers) return r;
          const nextSeats = [...r.seats];
          let botIdx = 1;
          while (nextSeats.length < r.maxPlayers) {
            nextSeats.push({
              id: `ai_${r.id}_${nextSeats.length + 1}`,
              name: `كمبيوتر ألفا ${toArabicDigits(botIdx)}`,
              isHost: false,
              isBot: true,
              ready: true,
            });
            botIdx += 1;
          }
          return { ...r, seats: nextSeats };
        }),
      }));
      onLaunchCompetitiveGame({
        kind: 'room',
        id: room.id,
        title: `غرفة: ${room.name}`,
        subtitle: `كود ${room.code} · انطلقت ضد الكمبيوتر`,
        gameId: room.gameId,
        stake: room.stake,
        roundsCount: room.roundsCount,
        durationMinutes: room.durationMinutes
          ? sanitizeAllowedDuration(room.durationMinutes)
          : undefined,
      });
    },
    [onLaunchCompetitiveGame, onUpdateArena]
  );

  // Tick 60-second countdown for open incomplete private rooms
  useEffect(() => {
    const incompleteRooms = arena.rooms.filter((r) => r.seats.length < r.maxPlayers);
    if (incompleteRooms.length === 0) return;

    const interval = window.setInterval(() => {
      setRoomCountdowns((prev) => {
        const next: Record<string, number> = { ...prev };
        for (const r of incompleteRooms) {
          const curr = typeof next[r.id] === 'number' ? next[r.id] : 60;
          next[r.id] = curr <= 1 ? 0 : curr - 1;
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [arena.rooms]);

  // Auto-launch any incomplete room whose 60s countdown reaches 0 (while on rooms tab)
  useEffect(() => {
    if (subTab !== 'rooms') return;
    for (const r of arena.rooms) {
      if (r.seats.length >= r.maxPlayers) continue;
      if (roomCountdowns[r.id] === 0 && !autoLaunchedRoomsRef.current.has(r.id)) {
        autoLaunchedRoomsRef.current.add(r.id);
        launchIncompleteRoomVsAi(r);
        break;
      }
    }
  }, [arena.rooms, launchIncompleteRoomVsAi, roomCountdowns, subTab]);

  const handleAddSeatToRoom = useCallback(
    (roomId: string, asBot: boolean) => {
      onUpdateArena((prev) => ({
        ...prev,
        rooms: prev.rooms.map((r) => {
          if (r.id !== roomId || r.seats.length >= r.maxPlayers) return r;
          const label = pickDistinctChallengerName(
            r.seats.map((s) => s.name),
            asBot
          );
          return {
            ...r,
            seats: [
              ...r.seats,
              {
                id: `seat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                name: label,
                isHost: false,
                isBot: asBot,
                ready: true,
              },
            ],
          };
        }),
      }));
    },
    [onUpdateArena]
  );

  // Live matchmaking arrival when user is inside the competitive rooms tab with open seats
  useEffect(() => {
    if (subTab !== 'rooms' || !autoAcceptPlayers) return;
    const openRooms = arena.rooms.filter((r) => r.seats.length < r.maxPlayers);
    if (openRooms.length === 0) return;

    const timerId = window.setTimeout(() => {
      const targetRoom = openRooms[0];
      handleAddSeatToRoom(targetRoom.id, Math.random() < 0.35);
    }, 7500);

    return () => window.clearTimeout(timerId);
  }, [arena.rooms, autoAcceptPlayers, handleAddSeatToRoom, subTab]);

  const handlePreviewJoinAlert = () => {
    const openRoom = arena.rooms.find((r) => r.seats.length < r.maxPlayers);
    if (openRoom) {
      handleAddSeatToRoom(openRoom.id, false);
      return;
    }
    const sampleRoom = arena.rooms[0];
    const demoRoom: PrivateRoom = sampleRoom ?? {
      id: 'preview_room',
      code: 'RM-8840',
      name: roomName || 'ديوانية الأصدقاء',
      gameId: roomGameId || 'baloot',
      stake: roomStake,
      maxPlayers: 4,
      hostName: playerName,
      seats: [
        { id: 'host', name: playerName, isHost: true, isBot: false, ready: true },
        { id: 'demo_2', name: 'سلمان المطيري', isHost: false, isBot: false, ready: true },
      ],
      createdAt: Date.now(),
    };
    const demoSeat: RoomSeat = {
      id: `demo_seat_${Date.now()}`,
      name: pickDistinctChallengerName(
        demoRoom.seats.map((s) => s.name),
        false
      ),
      isHost: false,
      isBot: false,
      ready: true,
    };
    triggerJoinFeedback([{ room: demoRoom, seat: demoSeat }]);
  };

  const handleJoinByCodeOrLink = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = joinInput.trim();
    if (!raw) return;

    const hashPart = raw.includes('#invite=') ? raw.slice(raw.indexOf('#invite=')) : '';
    const parsed = hashPart ? parseInviteHash(hashPart) : null;
    const code = (parsed?.code || raw).toUpperCase();

    let joinedRoomInvite = false;

    if (code.startsWith('RM-') || parsed?.kind === 'room') {
      joinedRoomInvite = true;
      const existing = arena.rooms.find((r) => r.code.toUpperCase() === code);
      if (existing) {
        if (
          existing.seats.length < existing.maxPlayers &&
          !existing.seats.some((s) => s.name === playerName)
        ) {
          onUpdateArena((prev) => ({
            ...prev,
            rooms: prev.rooms.map((r) =>
              r.id === existing.id
                ? {
                    ...r,
                    seats: [
                      ...r.seats,
                      {
                        id: `seat_${Date.now()}_self`,
                        name: playerName,
                        isHost: false,
                        isBot: false,
                        ready: true,
                      },
                    ],
                  }
                : r
            ),
          }));
        } else {
          sound.playerJoined(true);
        }
        setSubTab('rooms');
        flashNotice(`تم الانضمام للغرفة «${existing.name}»!`);
      } else {
        const joined = createPrivateRoom({
          name: parsed?.title || `غرفة ${code}`,
          gameId: parsed?.gameId && GAMES.some((g) => g.id === parsed.gameId) ? parsed.gameId : 'baloot',
          stake: 25,
          maxPlayers: 4,
          hostName: 'المضيف',
          code,
        });
        joined.seats.push({
          id: 'self_join',
          name: playerName,
          isHost: false,
          isBot: false,
          ready: true,
        });
        onUpdateArena((prev) => ({ ...prev, rooms: [joined, ...prev.rooms] }));
        setSubTab('rooms');
        flashNotice(`تم الانضمام للغرفة عبر الدعوة (${code})`);
      }
    } else if (code.startsWith('CNT-') || parsed?.kind === 'contest') {
      const existing = arena.contests.find((c) => c.code.toUpperCase() === code);
      if (existing) {
        setSubTab('contests');
        flashNotice(`أنت بالفعل مشارك في مسابقة «${existing.title}»`);
      } else {
        const joined = createEightMatchContest({
          title: parsed?.title || `مسابقة ${code}`,
          gameId: parsed?.gameId && GAMES.some((g) => g.id === parsed.gameId) ? parsed.gameId : 'tarneeb',
          prizeTokens: 450,
          hostName: playerName,
          code,
        });
        onUpdateArena((prev) => ({ ...prev, contests: [joined, ...prev.contests] }));
        setSubTab('contests');
        flashNotice(`تم تسجيلك في مسابقة الـ ٨ مباريات (${code})`);
      }
    } else if (code.startsWith('CLB-') || parsed?.kind === 'club') {
      const existing = arena.clubs.find((c) => c.code.toUpperCase() === code);
      if (existing) {
        onUpdateArena((prev) => ({ ...prev, activeClubId: existing.id }));
        setSubTab('clubs');
        flashNotice(`تم تعيين «${existing.name}» ناديك النشط!`);
      } else {
        const joined = createClubRecord({
          name: parsed?.title || `نادي ${code}`,
          motto: 'انضمام بدعوة الأصدقاء',
          emblemColor: '#10B981',
          specialtyCategory: 'cards',
          leaderName: 'قائد النادي',
          code,
        });
        joined.members.push({
          id: `mem_${Date.now()}`,
          name: playerName,
          role: 'member',
          xpContributed: 120,
          tournamentsWon: 0,
          wins: 3,
          matchesPlayed: 5,
          finalsReactionMs: 1950,
          finalsAccuracyPct: 83,
          finalsPlayed: 2,
        });
        onUpdateArena((prev) => ({
          ...prev,
          clubs: [joined, ...prev.clubs],
          activeClubId: joined.id,
        }));
        setSubTab('clubs');
        flashNotice(`تم الانضمام إلى «${joined.name}» بنجاح!`);
      }
    } else if (code.startsWith('TRN-') || parsed?.kind === 'tournament') {
      const existing = arena.tournaments.find((t) => t.code.toUpperCase() === code);
      if (existing) {
        setSubTab('tournaments');
        flashNotice(`بطولة «${existing.title}» جاهزة أمامك!`);
      } else {
        const joined = createThirtyTwoGameTournament({
          title: parsed?.title || `بطولة الأندية ${code}`,
          gameId: parsed?.gameId && GAMES.some((g) => g.id === parsed.gameId) ? parsed.gameId : 'baloot',
          userClubName: activeClub?.name || 'نادي فرسان ألفا',
          prizeTokens: 1200,
          code,
        });
        onUpdateArena((prev) => ({ ...prev, tournaments: [joined, ...prev.tournaments] }));
        setSubTab('tournaments');
        flashNotice(`تم الانضمام لبطولة الـ ٣٢ لعبة بين الأندية (${code})`);
      }
    } else {
      flashNotice('يرجى إدخال رمز دعوة صحيح مثل RM-1234 أو CNT-1234 أو CLB-1234 أو رابط دعوة');
      return;
    }

    if (!joinedRoomInvite) {
      sound.victory();
    }
    setJoinInput('');
    onDismissInvite?.();
  };

  const handleAcceptPendingInvite = () => {
    if (!pendingInvite) return;
    setJoinInput(pendingInvite.code);
    const code = pendingInvite.code.toUpperCase();
    if (pendingInvite.kind === 'room') {
      const room = createPrivateRoom({
        name: pendingInvite.title,
        gameId: pendingInvite.gameId || 'baloot',
        stake: 25,
        maxPlayers: 4,
        hostName: 'صديقك الداعي',
        code,
      });
      room.seats.push({ id: 'me', name: playerName, isHost: false, isBot: false, ready: true });
      onUpdateArena((prev) => ({ ...prev, rooms: [room, ...prev.rooms] }));
      setSubTab('rooms');
    } else if (pendingInvite.kind === 'contest') {
      const cnt = createEightMatchContest({
        title: pendingInvite.title,
        gameId: pendingInvite.gameId || 'tarneeb',
        prizeTokens: 450,
        hostName: playerName,
        code,
      });
      onUpdateArena((prev) => ({ ...prev, contests: [cnt, ...prev.contests] }));
      setSubTab('contests');
    } else if (pendingInvite.kind === 'club') {
      const clb = createClubRecord({
        name: pendingInvite.title,
        motto: 'نادي الأصدقاء المتحدين',
        emblemColor: '#D99B26',
        specialtyCategory: 'cards',
        leaderName: 'قائد النادي',
        code,
      });
      clb.members.push({
        id: 'me',
        name: playerName,
        role: 'member',
        xpContributed: 140,
        tournamentsWon: 0,
        wins: 4,
        matchesPlayed: 6,
        finalsReactionMs: 1850,
        finalsAccuracyPct: 85,
        finalsPlayed: 3,
      });
      onUpdateArena((prev) => ({ ...prev, clubs: [clb, ...prev.clubs], activeClubId: clb.id }));
      setSubTab('clubs');
    } else {
      const trn = createThirtyTwoGameTournament({
        title: pendingInvite.title,
        gameId: pendingInvite.gameId || 'baloot',
        userClubName: activeClub?.name || 'نادي فرسان ألفا',
        prizeTokens: 1200,
        code,
      });
      onUpdateArena((prev) => ({ ...prev, tournaments: [trn, ...prev.tournaments] }));
      setSubTab('tournaments');
    }
    if (pendingInvite.kind !== 'room') {
      sound.victory();
    }
    setJoinInput('');
    onDismissInvite?.();
    flashNotice(`تم قبول الدعوة والانضمام إلى «${pendingInvite.title}»!`);
  };

  const handleCreateContest = (e: React.FormEvent) => {
    e.preventDefault();
    const contest = createEightMatchContest({
      title: contestTitle,
      gameId: contestGameId,
      prizeTokens: contestPrize,
      hostName: playerName,
      roundsCount: contestRoundsCount,
      durationMinutes: contestDurationMinutes,
    });
    onUpdateArena((prev) => ({
      ...prev,
      contests: [contest, ...prev.contests].slice(0, 12),
    }));
    flashNotice(`تم إنشاء مسابقة (${toArabicDigits(contestRoundsCount)} جولات • ${toArabicDigits(contestDurationMinutes)} دقيقة) «${contest.title}» برمز ${contest.code}`);
  };

  const handleCreateClub = (e: React.FormEvent) => {
    e.preventDefault();
    const club = createClubRecord({
      name: clubName,
      motto: clubMotto,
      emblemColor: clubColor,
      emblemImageUrl: clubEmblemImageUrl,
      specialtyCategory: clubCategory,
      leaderName: playerName,
    });
    sound.victory();
    onUpdateArena((prev) => ({
      ...prev,
      clubs: [club, ...prev.clubs],
      activeClubId: club.id,
    }));
    setClubEmblemImageUrl(undefined);
    flashNotice(`تم تأسيس نادي «${club.name}» بنجاح — ادعُ أصدقاءك الآن!`);
  };

  const handleInviteFriendToClub = (clubId: string) => {
    const clean = friendNameInput.trim() || `صديق ${Math.floor(10 + Math.random() * 89)}`;
    sound.click();
    onUpdateArena((prev) => ({
      ...prev,
      clubs: prev.clubs.map((c) => {
        if (c.id !== clubId) return c;
        const starterXp = 110 + Math.floor(Math.random() * 140);
        const starterWins = 3 + Math.floor(Math.random() * 5);
        return {
          ...c,
          clubXp: c.clubXp + starterXp,
          members: [
            ...c.members,
            {
              id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              name: clean,
              role: 'member',
              xpContributed: starterXp,
              tournamentsWon: 0,
              wins: starterWins,
              matchesPlayed: starterWins + 3,
              finalsReactionMs: 1650 + Math.floor(Math.random() * 1100),
              finalsAccuracyPct: 75 + Math.floor(Math.random() * 18),
              finalsPlayed: 2 + Math.floor(Math.random() * 4),
            },
          ],
        };
      }),
    }));
    setFriendNameInput('');
    flashNotice(`تمت إضافة «${clean}» لعضوية النادي!`);
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    let clubNameToUse = activeClub?.name;
    let extraClub: ClubInfo | null = null;
    if (!clubNameToUse) {
      extraClub = createClubRecord({
        name: 'نادي فرسان ألفا',
        motto: 'مشاركون في كأس الأندية الكبرى',
        emblemColor: '#D99B26',
        specialtyCategory: 'cards',
        leaderName: playerName,
      });
      clubNameToUse = extraClub.name;
    }

    const tournament = createThirtyTwoGameTournament({
      title: tourneyTitle,
      gameId: tourneyGameId,
      userClubName: clubNameToUse,
      prizeTokens: tourneyPrize,
      roundsCount: tourneyRoundsCount,
      durationMinutes: tourneyDurationMinutes,
    });

    onUpdateArena((prev) => ({
      ...prev,
      clubs: extraClub ? [extraClub, ...prev.clubs] : prev.clubs,
      activeClubId: extraClub ? extraClub.id : prev.activeClubId,
      tournaments: [tournament, ...prev.tournaments].slice(0, 10),
    }));
    flashNotice(`انطلقت بطولة ٣٢ نادي «${tournament.title}» (${toArabicDigits(tourneyRoundsCount)} جولات • ${toArabicDigits(tourneyDurationMinutes)} دقيقة)`);
  };

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-10 space-y-6">
      {/* Animated Floating Player-Join Alert Stack */}
      {joinAlerts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-16 sm:top-20 left-3 sm:left-6 z-50 w-[calc(100vw-1.5rem)] max-w-sm space-y-2.5 pointer-events-none"
        >
          {joinAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`pointer-events-auto animate-lobby-toast-in relative overflow-hidden rounded-2xl border backdrop-blur-md p-3.5 shadow-2xl ${
                alert.isRoomFull
                  ? 'bg-[#13221C]/95 border-emerald-400/70'
                  : alert.isBot
                    ? 'bg-[#161E29]/95 border-[#D99B26]/55'
                    : 'bg-[#131F26]/95 border-emerald-400/55'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0 mt-0.5">
                  <span
                    className={`absolute inset-0 rounded-full animate-lobby-ripple ${
                      alert.isBot ? 'bg-[#D99B26]/35' : 'bg-emerald-400/35'
                    }`}
                  />
                  <div
                    className={`relative w-10 h-10 rounded-full border flex items-center justify-center ${
                      alert.isBot
                        ? 'bg-[#D99B26]/20 border-[#E9AE3B]/60 text-[#FDE68A]'
                        : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
                    }`}
                  >
                    {alert.isBot ? (
                      <Bot className="w-5 h-5" />
                    ) : (
                      <UserCheck className="w-5 h-5" />
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`text-[11px] font-extrabold ${
                        alert.isRoomFull
                          ? 'text-emerald-300'
                          : alert.isBot
                            ? 'text-[#FDE68A]'
                            : 'text-emerald-300'
                      }`}
                    >
                      {alert.isRoomFull
                        ? 'اكتملت المقاعد · الغرفة جاهزة!'
                        : alert.isBot
                          ? 'انضم منافس ذكي إلى الطاولة'
                          : 'انضم لاعب جديد إلى الغرفة!'}
                    </p>
                    <button
                      type="button"
                      aria-label="إغلاق التنبيه"
                      onClick={() =>
                        setJoinAlerts((prev) => prev.filter((item) => item.id !== alert.id))
                      }
                      className="text-slate-400 hover:text-white p-0.5 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {alert.playerName}
                    <span className="text-slate-300 font-normal"> دخل غرفة </span>
                    <span className="text-[#F5C542]">{alert.roomName}</span>
                  </p>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-slate-300 tabular-nums">
                      كود {alert.roomCode} · {toArabicDigits(alert.seatsFilled)} /{' '}
                      {toArabicDigits(alert.maxPlayers)} مقاعد
                    </span>

                    {arena.rooms.some((r) => r.id === alert.roomId) && (
                      <button
                        type="button"
                        onClick={() => {
                          setJoinAlerts((prev) => prev.filter((item) => item.id !== alert.id));
                          onLaunchCompetitiveGame({
                            kind: 'room',
                            id: alert.roomId,
                            title: `غرفة: ${alert.roomName}`,
                            subtitle: `كود ${alert.roomCode} · ${toArabicDigits(alert.seatsFilled)} لاعبين`,
                            gameId: alert.gameId,
                            stake: alert.stake,
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-extrabold whitespace-nowrap shrink-0"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>ابدأ اللعب</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div
                className={`animate-lobby-countdown absolute bottom-0 inset-x-0 h-0.5 ${
                  alert.isBot ? 'bg-[#E9AE3B]' : 'bg-emerald-400'
                }`}
              />
            </div>
          ))}
        </div>
      )}

      {/* Header & Join By Invite */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/8 pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            ساحة الغرف والمسابقات والأندية والبطولات
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            أنشئ غرفاً خاصة بدعوة أصدقائك، خض مسابقات من ٨ مباريات، أسّس ناديك، ونافس في بطولات الـ ٣٢ لعبة بين الأندية.
          </p>
        </div>

        <form onSubmit={handleJoinByCodeOrLink} className="flex items-center gap-2 w-full lg:w-auto">
          <input
            type="text"
            value={joinInput}
            onChange={(e) => setJoinInput(e.target.value)}
            placeholder="أدخل رمز الدعوة (RM- / CNT- / CLB- / TRN-)..."
            className="flex-1 lg:w-72 h-10 px-3 rounded-lg bg-[#131B24] border border-white/12 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="h-10 px-4 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs whitespace-nowrap shrink-0"
          >
            انضمام
          </button>
        </form>
      </div>

      {/* Pending URL Invite Banner */}
      {pendingInvite && (
        <div className="bg-[#D99B26]/15 border border-[#F5C542]/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link2 className="w-5 h-5 text-[#F5C542] shrink-0" />
            <div>
              <p className="text-sm font-extrabold text-white">
                لديك دعوة مباشرة: {pendingInvite.title} ({pendingInvite.code})
              </p>
              <p className="text-xs text-[#FDE68A]">
                اضغط قبول للانضمام الفوري وبدء اللعب مع أصدقائك.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAcceptPendingInvite}
              className="px-4 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs"
            >
              قبول الدعوة والانضمام
            </button>
            <button
              type="button"
              onClick={onDismissInvite}
              className="px-3 py-2 text-xs text-slate-300 hover:text-white"
            >
              تجاهل
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="bg-emerald-950/55 border border-emerald-500/45 text-emerald-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold">
          {notice}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div
        {...socialTabsRail}
        className="finger-scroll-rail flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
      >
        <div className="inline-flex items-center gap-1 p-1 bg-[#131B24] border border-white/10 rounded-xl">
          {[
            { id: 'rooms' as const, label: 'ردهة الغرف التنافسية', icon: Users, count: arena.rooms.length + liveRooms.length },
            { id: 'contests' as const, label: 'مسابقات ٨ مباريات', icon: Swords, count: arena.contests.length },
            { id: 'clubs' as const, label: 'الأندية وحروب الأندية', icon: Shield, count: arena.clubs.length },
            { id: 'tournaments' as const, label: 'البطولات المجدولة و ٣٢ لعبة', icon: Trophy, count: arena.tournaments.length + scheduledEvents.length },
            { id: 'leaderboard' as const, label: 'المتصدرون العالميون', icon: Crown, count: leaderboardEntries.length },
            { id: 'matchups' as const, label: 'المواجهات المباشرة', icon: ArrowLeftRight, count: friendMatchReplays.length },
            { id: 'friends' as const, label: 'الأصدقاء والمتصلون', icon: UserCheck, count: onlinePresence.filter((p) => p.clientId !== realtimeClientId).length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sound.tabSlide();
                  setSubTab(tab.id);
                }}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-lg transition-all whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'pro-gold-btn font-extrabold'
                    : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className={`text-[11px] font-mono ${active ? 'text-[#0B1117]/80' : 'text-[#E9AE3B]'}`}>
                    ({toArabicDigits(tab.count)})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: COMPETITIVE PRIVATE ROOMS LOBBY */}
      {subTab === 'rooms' && (
        <div className="space-y-6">
          {onCreateLiveRoom && onJoinLiveRoom && onJoinSpectator && onLeaveLiveRoom && onSwitchTeam2v2 && onStartLiveMatch && onSendQuickChat && onReportTarget && (
            <RealtimeLiveRoomsSection
              connected={realtimeConnected}
              clientId={realtimeClientId}
              rooms={liveRooms}
              activeRoom={activeLiveRoom}
              asSpectator={asSpectator}
              selfWinStreak={selfWinStreak}
              selfPlayerName={playerName}
              blockedPlayerIds={blockedPlayerIds}
              onCreateRoom={onCreateLiveRoom}
              onJoinRoom={onJoinLiveRoom}
              onSelectSeat={onSelectLiveSeat}
              onJoinSpectator={onJoinSpectator}
              onLeaveRoom={onLeaveLiveRoom}
              onSwitchTeam={onSwitchTeam2v2}
              onStartMatch={onStartLiveMatch}
              onSendQuickChat={onSendQuickChat}
              onReportTarget={onReportTarget}
              onLaunchCompetitiveGame={onLaunchCompetitiveGame}
              friendNames={friendNames}
              onAddFriend={onAddFriend}
              onOpenPlayerProfile={onOpenPlayerProfile}
              onInviteRoom={
                onOpenFriendsModal
                  ? (_roomCode, gameId) => onOpenFriendsModal({ tab: 'invites', gameId })
                  : undefined
              }
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateRoom}
            className="lg:col-span-4 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#E9AE3B]" />
              <h3 className="font-display text-base font-extrabold text-white">إنشاء غرفة تنافسية</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-slate-300 font-bold">اسم الغرفة</label>
                <input
                  type="text"
                  required
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold">اللعبة</label>
                <select
                  value={roomGameId}
                  onChange={(e) => setRoomGameId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                >
                  {GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {toArabicDigits(g.number)}. {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <label className="text-slate-300 font-bold">قيمة الرهان</label>
                    <button
                      type="button"
                      onClick={() => setUseCustomRoomStake((v) => !v)}
                      className="text-[10px] font-bold text-[#FDE68A] hover:underline"
                    >
                      {useCustomRoomStake ? 'قائمة القيم' : 'قيمة مخصصة'}
                    </button>
                  </div>
                  {useCustomRoomStake ? (
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customRoomStakeVal}
                      onChange={(e) => setCustomRoomStakeVal(e.target.value)}
                      placeholder="مثال: 7500"
                      className="w-full h-10 px-2.5 rounded-lg bg-[#0B1117] border border-[#D99B26]/55 text-white font-mono"
                    />
                  ) : (
                    <select
                      value={roomStake}
                      onChange={(e) => setRoomStake(Number(e.target.value))}
                      className="w-full h-10 px-2.5 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                    >
                      <option value={0}>مجاناً (٠)</option>
                      {[
                        50, 100, 150, 200, 250, 500, 1000, 1500, 2000, 2500, 5000, 10000, 15000,
                        25000, 50000, 100000, 250000, 500000, 1000000,
                      ].map((s) => (
                        <option key={s} value={s}>
                          {toArabicDigits(s.toLocaleString('en-US').replace(/,/g, '،'))} توكن
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-slate-300 font-bold">عدد المقاعد</label>
                  <select
                    value={roomSeats}
                    onChange={(e) => setRoomSeats(Number(e.target.value))}
                    className="w-full h-10 px-2.5 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                  >
                    <option value={2}>٢ لاعبين</option>
                    <option value={4}>٤ لاعبين</option>
                  </select>
                </div>
              </div>
              <MatchRulesPicker
                compact
                roundsCount={roomRoundsCount}
                durationMinutes={roomDurationMinutes}
                onChangeRounds={setRoomRoundsCount}
                onChangeDuration={setRoomDurationMinutes}
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs sm:text-sm"
            >
              إنشاء الغرفة وتوليد كود الدعوة
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {/* Competitive Lobby Audio & Live Player Arrival Control Strip */}
            <div className="bg-[#131B24] border border-white/10 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <BellRing className="w-4 h-4 text-[#E9AE3B] shrink-0" />
                <div>
                  <p className="font-bold text-white">تنبيهات انضمام اللاعبين داخل الردهة</p>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {toArabicDigits(arena.rooms.filter((r) => r.seats.length < r.maxPlayers).length)} غرفة بانتظار لاعبين · صوت وتنبيه بصري فوري عند كل انضمام
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onToggleMute && (
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                      !muted
                        ? 'bg-emerald-950/40 border-emerald-400/45 text-emerald-300 hover:bg-emerald-950/65'
                        : 'bg-[#0B1117] border-white/15 text-slate-300 hover:text-white'
                    }`}
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{muted ? 'الصوت مكتوم' : 'صوت الانضمام مفعّل'}</span>
                  </button>
                )}

                {onOpenAudioPanel && (
                  <button
                    type="button"
                    onClick={onOpenAudioPanel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-[#D99B26]/40 text-xs font-bold text-[#FDE68A] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Sliders className="w-3.5 h-3.5 text-[#E9AE3B]" />
                    <span>تخصيص الأصوات</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    setAutoAcceptPlayers((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    autoAcceptPlayers
                      ? 'bg-[#D99B26]/18 border-[#E9AE3B]/55 text-[#FDE68A]'
                      : 'bg-[#0B1117] border-white/15 text-slate-300 hover:text-white'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{autoAcceptPlayers ? 'الاستقبال التلقائي: نشط' : 'الاستقبال التلقائي: متوقف'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePreviewJoinAlert}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-white/15 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#E9AE3B]" />
                  <span>
                    {arena.rooms.some((r) => r.seats.length < r.maxPlayers)
                      ? 'استقبال لاعب متاح الآن'
                      : 'اختبار تنبيه الانضمام'}
                  </span>
                </button>
              </div>
            </div>

            {arena.rooms.length === 0 ? (
              <div className="bg-[#131B24] border border-white/8 rounded-2xl p-8 text-center space-y-2">
                <Users className="w-8 h-8 text-[#E9AE3B] mx-auto" />
                <h4 className="font-display text-base font-bold text-white">لا توجد غرف تنافسية مفتوحة بعد</h4>
                <p className="text-xs text-slate-400">
                  أنشئ غرفتك من النموذج المجاور، ثم انسخ رابط الدعوة لإحضار أصدقائك أو تفعيل الاستقبال التلقائي للعب معاً.
                </p>
              </div>
            ) : (
              arena.rooms.map((room: PrivateRoom) => {
                const game = GAMES.find((g) => g.id === room.gameId) ?? GAMES[0];
                const isCopied = copiedId === room.id;
                const recentBanner = recentRoomBannerMap[room.id];
                const emptySeatsCount = Math.max(0, room.maxPlayers - room.seats.length);

                return (
                  <div
                    key={room.id}
                    className={`bg-[#131B24] border rounded-2xl p-4 sm:p-5 space-y-4 transition-all duration-300 ${
                      recentBanner
                        ? recentBanner.isRoomFull
                          ? 'border-emerald-400/75 shadow-[0_0_26px_rgba(16,185,129,0.18)]'
                          : 'border-[#E9AE3B]/75 shadow-[0_0_26px_rgba(217,155,38,0.16)]'
                        : 'border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#E9AE3B] font-mono font-bold">
                          <span>كود الغرفة: {room.code}</span>
                          <span>·</span>
                          <span>{game.title}</span>
                          {room.seats.length >= room.maxPlayers && (
                            <>
                              <span>·</span>
                              <span className="font-sans text-emerald-400">الطاولة مكتملة</span>
                            </>
                          )}
                        </div>
                        <h4 className="font-display text-lg font-extrabold text-white mt-0.5">
                          {room.name}
                        </h4>
                        <p className="text-xs text-slate-400 tabular-nums">
                          الرهان: {room.stake === 0 ? 'مجاني' : `${toArabicDigits(room.stake)} توكن`} ·
                          المقاعد: {toArabicDigits(room.seats.length)} / {toArabicDigits(room.maxPlayers)}
                        </p>
                        {(room.roundsCount || room.durationMinutes) && (
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap text-[11px] font-bold">
                            {room.roundsCount && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D99B26]/14 border border-[#D99B26]/30 text-[#FDE68A]">
                                <Layers className="w-3 h-3" />
                                {toArabicDigits(room.roundsCount)} جولات
                              </span>
                            )}
                            {room.durationMinutes && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/14 border border-emerald-400/30 text-emerald-200">
                                <Clock className="w-3 h-3" />
                                {toArabicDigits(room.durationMinutes)} دقيقة
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyInvite(room.id, 'room', room.code, room.name, room.gameId)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-white/15 text-xs font-bold text-slate-200"
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-[#E9AE3B]" />}
                          <span>{isCopied ? 'تم النسخ' : 'دعوة لاعبين'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onLaunchCompetitiveGame({
                              kind: 'room',
                              id: room.id,
                              title: `غرفة: ${room.name}`,
                              subtitle: `كود ${room.code} · ${toArabicDigits(room.seats.length)} لاعبين`,
                              gameId: room.gameId,
                              stake: room.stake,
                              roundsCount: room.roundsCount,
                              durationMinutes: room.durationMinutes
                                ? sanitizeAllowedDuration(room.durationMinutes)
                                : undefined,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>ابدأ اللعب</span>
                        </button>
                      </div>
                    </div>

                    {/* 60-Second Auto-Start Countdown for Incomplete Rooms */}
                    {emptySeatsCount > 0 && (() => {
                      const secLeft = typeof roomCountdowns[room.id] === 'number' ? roomCountdowns[room.id] : 60;
                      return (
                        <div className="rounded-xl border border-[#F5C542]/35 bg-[#1B1810]/90 p-2.5 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 text-[#FDE68A] font-bold">
                              <Clock className="w-3.5 h-3.5 text-[#F5C542]" />
                              <span>
                                تبدأ تلقائياً خلال{' '}
                                <span className="font-mono text-white tabular-nums">
                                  00:{String(secLeft).padStart(2, '0')}
                                </span>{' '}
                                ولو ضد الكمبيوتر
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => launchIncompleteRoomVsAi(room)}
                              className="px-2.5 py-1 rounded-lg bg-[#D99B26]/20 hover:bg-[#D99B26]/35 border border-[#F5C542]/45 text-[#FDE68A] font-extrabold"
                            >
                              بدء الآن ضد الكمبيوتر
                            </button>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-l from-[#F5C542] to-emerald-400 transition-all duration-1000 linear"
                              style={{ width: `${Math.max(0, Math.min(100, (secLeft / 60) * 100))}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    {/* Inline Animated Player-Join Banner inside Room Card */}
                    {recentBanner && (
                      <div
                        className={`animate-lobby-toast-in rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold ${
                          recentBanner.isRoomFull
                            ? 'bg-emerald-950/45 border-emerald-400/50 text-emerald-200'
                            : 'bg-[#D99B26]/12 border-[#E9AE3B]/45 text-[#FDE68A]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span>
                            انضم <strong className="text-white">{recentBanner.playerName}</strong> إلى الغرفة للتو
                            {recentBanner.isRoomFull ? ' — الطاولة مكتملة وجاهزة للانطلاق!' : ''}
                          </span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums opacity-90">
                          {toArabicDigits(room.seats.length)}/{toArabicDigits(room.maxPlayers)}
                        </span>
                      </div>
                    )}

                    {/* Seats Row */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/8">
                      {room.seats.map((seat) => {
                        const isJustJoined = Boolean(recentSeatMap[seat.id]);
                        return (
                          <div
                            key={seat.id}
                            className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 transition-colors ${
                              isJustJoined
                                ? 'animate-seat-join-pop bg-emerald-950/45 border-emerald-400/75 shadow-[0_0_16px_rgba(16,185,129,0.22)]'
                                : 'bg-[#0B1117] border-white/10'
                            }`}
                          >
                            <span className="relative flex h-2.5 w-2.5 items-center justify-center shrink-0">
                              {isJustJoined && (
                                <span className="animate-lobby-ripple absolute inset-0 rounded-full bg-emerald-400/60" />
                              )}
                              <span
                                className={`relative w-2 h-2 rounded-full ${
                                  seat.isHost
                                    ? 'bg-[#F5C542]'
                                    : seat.isBot
                                      ? 'bg-sky-400'
                                      : 'bg-emerald-400'
                                }`}
                              />
                            </span>
                            <span className="font-bold text-white">{seat.name}</span>
                            {seat.isHost && (
                              <span className="text-[10px] text-[#E9AE3B]">(المضيف)</span>
                            )}
                            {seat.isBot && (
                              <span className="text-[10px] text-sky-300">(آلي)</span>
                            )}
                            {isJustJoined && (
                              <span className="text-[10px] font-extrabold text-emerald-300">
                                انضم الآن
                              </span>
                            )}
                          </div>
                        );
                      })}

                      {Array.from({ length: emptySeatsCount }).map((_, idx) => (
                        <div
                          key={`empty-${room.id}-${idx}`}
                          className="px-3 py-1.5 rounded-lg border border-dashed border-white/12 text-[11px] text-slate-500"
                        >
                          مقعد شاغر
                        </div>
                      ))}

                      {/* Interactive Chair Position Selector for Host in Private Room */}
                      <div className="w-full pt-2 mt-1 border-t border-white/8 flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="text-slate-400 font-bold ml-1">مقعدك على الطاولة:</span>
                        {Array.from({ length: Math.min(4, room.maxPlayers) }).map((_, chairIdx) => {
                          const compass = SEAT_COMPASS_META[chairIdx] ?? SEAT_COMPASS_META[0];
                          const hostSeat = room.seats.find((s) => s.isHost);
                          const currentIdx = hostSeat?.seatIndex ?? 0;
                          const isSelected = currentIdx === chairIdx;
                          return (
                            <button
                              key={`priv-chair-${room.id}-${chairIdx}`}
                              type="button"
                              onClick={() => {
                                playChannelCue('liveSeatJoin');
                                speakCommentary('seatChange');
                                onUpdateArena((prev) => ({
                                  ...prev,
                                  rooms: prev.rooms.map((r) => {
                                    if (r.id !== room.id) return r;
                                    const occupiedOther = r.seats.find(
                                      (s, i) => !s.isHost && (s.seatIndex ?? i) === chairIdx
                                    );
                                    return {
                                      ...r,
                                      seats: r.seats.map((s, i) => {
                                        if (s.isHost) return { ...s, seatIndex: chairIdx };
                                        if (occupiedOther && s.id === occupiedOther.id) {
                                          return { ...s, seatIndex: currentIdx };
                                        }
                                        return { ...s, seatIndex: s.seatIndex ?? i };
                                      }),
                                    };
                                  }),
                                }));
                              }}
                              className={`px-2 py-1 rounded-lg border font-bold transition-colors ${
                                isSelected
                                  ? 'bg-[#D99B26]/22 border-[#F5C542] text-[#FDE68A]'
                                  : 'bg-[#0B1117] border-white/12 text-slate-300 hover:border-emerald-400/50 hover:text-white'
                              }`}
                            >
                              {compass.label}
                            </button>
                          );
                        })}
                      </div>

                      {room.seats.length < room.maxPlayers && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAddSeatToRoom(room.id, false)}
                            className="px-3 py-1.5 rounded-lg border border-dashed border-[#D99B26]/50 text-[11px] font-bold text-[#E9AE3B] hover:bg-[#D99B26]/10 transition-colors"
                          >
                            + إضافة صديق مدعو
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAddSeatToRoom(room.id, true)}
                            className="px-3 py-1.5 rounded-lg border border-dashed border-white/20 text-[11px] font-bold text-slate-300 hover:bg-white/5 transition-colors"
                          >
                            + إكمال بمنافس ذكي
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
        </div>
      )}

      {/* TAB 2: 8-MATCH CONTESTS */}
      {subTab === 'contests' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateContest}
            className="lg:col-span-4 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Swords className="w-4 h-4 text-[#E9AE3B]" />
              <h3 className="font-display text-base font-extrabold text-white">إنشاء مسابقة تنافسية</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              حدّد عدد الجولات بحريتك الكاملة ووقت المباراة ضمن فئات ١٠ / ١٥ / ٢٠ / ٢٥ / ٣٠ دقيقة فقط.
            </p>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-slate-300 font-bold">اسم المسابقة</label>
                <input
                  type="text"
                  required
                  value={contestTitle}
                  onChange={(e) => setContestTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold">اللعبة المعتمدة للمسابقة</label>
                <select
                  value={contestGameId}
                  onChange={(e) => setContestGameId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                >
                  {GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {toArabicDigits(g.number)}. {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold">جائزة إتمام المسابقة</label>
                <select
                  value={contestPrize}
                  onChange={(e) => setContestPrize(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                >
                  <option value={350}>٣٥٠ توكن (فضية)</option>
                  <option value={500}>٥٠٠ توكن (ذهبية)</option>
                  <option value={800}>٨٠٠ توكن (ملكية)</option>
                </select>
              </div>

              <MatchRulesPicker
                compact
                roundsCount={contestRoundsCount}
                durationMinutes={contestDurationMinutes}
                onChangeRounds={setContestRoundsCount}
                onChangeDuration={setContestDurationMinutes}
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs sm:text-sm"
            >
              إطلاق المسابقة ({toArabicDigits(contestRoundsCount)} جولات • {toArabicDigits(contestDurationMinutes)}د)
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {arena.contests.length === 0 ? (
              <div className="bg-[#131B24] border border-white/8 rounded-2xl p-8 text-center space-y-2">
                <Swords className="w-8 h-8 text-[#E9AE3B] mx-auto" />
                <h4 className="font-display text-base font-bold text-white">لم تنشئ أي مسابقة بعد</h4>
                <p className="text-xs text-slate-400">
                  اختر لعبة واحدة وأنشئ مسابقة من ٨ مباريات بجائزة مغرية وادعُ اللاعبين لمنافستك.
                </p>
              </div>
            ) : (
              arena.contests.map((contest: ContestEntry) => {
                const game = GAMES.find((g) => g.id === contest.gameId) ?? GAMES[0];
                const completedCount = contest.matches.filter((m) => m.status !== 'pending').length;
                const wonCount = contest.matches.filter((m) => m.status === 'won').length;
                const nextMatch = contest.matches.find((m) => m.status === 'pending') ?? null;

                return (
                  <div
                    key={contest.id}
                    className="bg-[#131B24] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#E9AE3B] font-bold tabular-nums">
                          <span className="font-mono">{contest.code}</span>
                          <span>·</span>
                          <span>{game.title}</span>
                          <span>·</span>
                          <span className="text-emerald-400">الجائزة: +{toArabicDigits(contest.prizeTokens)} توكن</span>
                        </div>
                        <h4 className="font-display text-lg font-extrabold text-white mt-0.5">
                          {contest.title}
                        </h4>
                        <p className="text-xs text-slate-400 tabular-nums">
                          التقدم: {toArabicDigits(completedCount)} / {toArabicDigits(contest.totalMatches)} جولات · انتصاراتك: {toArabicDigits(wonCount)}
                          {contest.durationMinutes ? ` · ${toArabicDigits(contest.durationMinutes)} دقيقة` : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            copyInvite(contest.id, 'contest', contest.code, contest.title, contest.gameId)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-xs font-bold text-slate-200"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#E9AE3B]" />
                          <span>دعوة للمسابقة</span>
                        </button>

                        {nextMatch ? (
                          <button
                            type="button"
                            onClick={() =>
                              onLaunchCompetitiveGame({
                                kind: 'contest',
                                id: contest.id,
                                title: `${contest.title} — الجولة ${toArabicDigits(nextMatch.matchNumber)}/${toArabicDigits(contest.totalMatches)}`,
                                subtitle: `ضد ${nextMatch.opponentName} · الجائزة الكبرى +${toArabicDigits(contest.prizeTokens)} توكن`,
                                gameId: contest.gameId,
                                matchNumber: nextMatch.matchNumber,
                                roundsCount: contest.roundsCount ?? contest.totalMatches,
                                durationMinutes: contest.durationMinutes
                                  ? sanitizeAllowedDuration(contest.durationMinutes)
                                  : undefined,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>العب المباراة {toArabicDigits(nextMatch.matchNumber)}</span>
                          </button>
                        ) : (
                          <span className="px-3.5 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold">
                            مسابقة مكتملة ✓
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 8 Matches Progress Tiles */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/8">
                      {contest.matches.map((m) => (
                        <div
                          key={m.matchNumber}
                          className={`rounded-xl border px-3 py-2 text-xs tabular-nums ${
                            m.status === 'won'
                              ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                              : m.status === 'lost'
                                ? 'bg-rose-950/30 border-rose-500/35 text-rose-200'
                                : nextMatch?.matchNumber === m.matchNumber
                                  ? 'bg-[#D99B26]/15 border-[#F5C542]/60 text-[#FDE68A]'
                                  : 'bg-[#0B1117] border-white/8 text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span>جولة {toArabicDigits(m.matchNumber)}</span>
                            <span>
                              {m.status === 'won' ? 'فوز' : m.status === 'lost' ? 'خسارة' : 'قادمة'}
                            </span>
                          </div>
                          <p className="text-[11px] truncate opacity-85 mt-0.5">ضد: {m.opponentName}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CLUBS, CLUB WARS & MEMBER INVITES */}
      {subTab === 'clubs' && (
        <div className="space-y-6">
          {clubWarStandings.length > 0 && onContributeWarPoints && (
            <ClubWarsLeaderboardPanel
              standings={clubWarStandings}
              endsAt={clubWarEndsAt}
              activeClubName={activeClub?.name || 'نادي فرسان ألفا'}
              onContributeSampleWin={onContributeWarPoints}
            />
          )}

          {/* Live Friends Matches & Limited-Time Post-Match Replay + Likes */}
          <ClubFriendLiveWatchLobby
            matches={clubFriendMatches}
            activeClubName={activeClub?.name}
            liveRoomCodes={liveRooms.map((r) => r.code)}
            onSpectateClubMatch={(matchId) => onSpectateClubMatch?.(matchId)}
            onLeaveClubSpectate={(matchId) => onLeaveClubSpectate?.(matchId)}
            onLikeClubMatch={(matchId) => onLikeClubMatch?.(matchId)}
            onJoinLiveRoomSpectator={
              onJoinSpectator
                ? (roomCode) => {
                    onJoinSpectator(roomCode);
                    setSubTab('rooms');
                  }
                : undefined
            }
            onReportTarget={onReportTarget}
            onCompareOpponent={openOpponentComparison}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateClub}
            className="lg:col-span-4 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#E9AE3B]" />
              <h3 className="font-display text-base font-extrabold text-white">تأسيس نادٍ جديد</h3>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-slate-300 font-bold">اسم النادي</label>
                <input
                  type="text"
                  required
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-300 font-bold">شعار النادي</label>
                <input
                  type="text"
                  value={clubMotto}
                  onChange={(e) => setClubMotto(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-300 font-bold">تخصص النادي</label>
                <select
                  value={clubCategory}
                  onChange={(e) => setClubCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-slate-300 font-bold">لون الشعار</label>
                <div className="flex flex-wrap gap-2">
                  {EMBLEM_COLORS.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setClubColor(col.hex)}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 ${
                        clubColor === col.hex
                          ? 'border-white text-white bg-white/10'
                          : 'border-white/10 text-slate-400 bg-[#0B1117]'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: col.hex }} />
                      <span>{col.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-slate-300 font-bold block">شعار واجهة النادي</label>
                <div className="flex items-center gap-3 bg-[#0B1117] border border-white/12 rounded-xl p-2.5">
                  {clubEmblemImageUrl ? (
                    <img
                      src={clubEmblemImageUrl}
                      alt="شعار النادي"
                      className="w-11 h-11 rounded-lg object-cover border border-[#D99B26]/60 shrink-0"
                    />
                  ) : (
                    <div
                      className="w-11 h-11 rounded-lg border border-white/15 flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${clubColor}25`, borderColor: clubColor }}
                    >
                      <Shield className="w-5 h-5" style={{ color: clubColor }} />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setEmblemModalTarget({ kind: 'create' })}
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] text-[#FDE68A] font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{clubEmblemImageUrl ? 'تغيير الشعار' : 'توليد شعار مبتكر أو رفع صورة'}</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs sm:text-sm"
            >
              تأسيس النادي الآن
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {arena.clubs.length === 0 ? (
              <div className="bg-[#131B24] border border-white/8 rounded-2xl p-8 text-center space-y-2">
                <Shield className="w-8 h-8 text-[#E9AE3B] mx-auto" />
                <h4 className="font-display text-base font-bold text-white">لم تنضم إلى نادٍ بعد</h4>
                <p className="text-xs text-slate-400">
                  أسّس ناديك الخاص وادعُ أصدقاءك للمشاركة معك في بطولات الأندية الـ ٣٢.
                </p>
              </div>
            ) : (
              arena.clubs.map((club: ClubInfo) => {
                const isActive = activeClub?.id === club.id;
                return (
                  <div
                    key={club.id}
                    className={`bg-[#131B24] border rounded-2xl p-4 sm:p-5 space-y-4 ${
                      isActive ? 'border-[#D99B26]/65' : 'border-white/10'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {club.emblemImageUrl ? (
                          <img
                            src={club.emblemImageUrl}
                            alt={club.name}
                            className="w-14 h-14 rounded-xl object-cover border-2 border-[#D99B26]/70 shrink-0 shadow-lg"
                          />
                        ) : (
                          <div
                            className="w-14 h-14 rounded-xl border border-white/20 flex items-center justify-center shrink-0 shadow-lg"
                            style={{ backgroundColor: `${club.emblemColor}28`, borderColor: club.emblemColor }}
                          >
                            <Shield className="w-7 h-7" style={{ color: club.emblemColor }} />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2 text-xs font-mono text-[#E9AE3B]">
                            <span>{club.code}</span>
                            {isActive && <span className="text-emerald-400 font-sans font-bold">· ناديك النشط</span>}
                          </div>
                          <h4 className="font-display text-lg font-extrabold text-white">{club.name}</h4>
                          <p className="text-xs text-slate-400">{club.motto}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEmblemModalTarget({
                              kind: 'club',
                              clubId: club.id,
                              clubName: club.name,
                              imageUrl: club.emblemImageUrl,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1117] hover:bg-[#1A2430] border border-[#D99B26]/35 text-xs font-bold text-[#FDE68A]"
                        >
                          <ImagePlus className="w-3.5 h-3.5 text-[#E9AE3B]" />
                          <span>تزيين الشعار</span>
                        </button>
                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => {
                              sound.click();
                              onUpdateArena((prev) => ({ ...prev, activeClubId: club.id }));
                            }}
                            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-xs font-bold text-white"
                          >
                            اعتماد كنادٍ نشط
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => copyInvite(club.id, 'club', club.code, club.name)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ دعوة النادي</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300 tabular-nums border-y border-white/8 py-2.5">
                      <div className="flex flex-wrap items-center gap-6">
                        <span>الأعضاء: <strong className="text-white">{toArabicDigits(club.members.length)}</strong></span>
                        <span>الكؤوس: <strong className="text-[#F5C542]">{toArabicDigits(club.trophies)}</strong></span>
                        <span>خبرة النادي: <strong className="text-emerald-400">{toArabicDigits(club.clubXp)} XP</strong></span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          const firstOther = club.members.find((m) => m.name !== playerName);
                          openOpponentComparison(firstOther?.name);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1117] hover:bg-[#D99B26] border border-[#D99B26]/45 text-[#FDE68A] hover:text-[#0B1117] text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>مقارنة تفصيلية مع الأعضاء والخصوم</span>
                      </button>
                    </div>

                    {/* Club Manager Custom Stake Setting */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#0B1117]/70 border border-[#D99B26]/25 rounded-xl px-3 py-2 text-xs">
                      <span className="font-bold text-[#FDE68A]">
                        قيمة رهان النادي الافتراضية (يحددها مدير النادي):
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={10000000}
                          step={50}
                          value={club.defaultStake ?? 500}
                          onChange={(e) => {
                            const val = Math.min(10_000_000, Math.max(0, Math.round(Number(e.target.value) || 0)));
                            onUpdateArena((prev) => ({
                              ...prev,
                              clubs: prev.clubs.map((c) =>
                                c.id === club.id ? { ...c, defaultStake: val } : c
                              ),
                            }));
                          }}
                          className="h-8 w-28 px-2.5 rounded-lg bg-[#131B24] border border-white/15 text-white font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const st = club.defaultStake ?? 500;
                            setUseCustomRoomStake(true);
                            setCustomRoomStakeVal(String(st));
                            setSubTab('rooms');
                            sound.click();
                            flashNotice(`تم اعتماد رهان النادي المخصص (${toArabicDigits(st)} توكن) في إنشاء الغرفة!`);
                          }}
                          className="h-8 px-3 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-[11px] whitespace-nowrap"
                        >
                          افتح غرفة برهان النادي
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-2">
                        {club.members.map((m) => (
                          <div
                            key={m.id}
                            className="px-3 py-1.5 rounded-lg bg-[#0B1117] border border-white/10 text-xs flex items-center gap-1.5"
                          >
                            {m.role === 'leader' && <Crown className="w-3.5 h-3.5 text-[#F5C542]" />}
                            <span className="font-bold text-white">{m.name}</span>
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              ({toArabicDigits(m.xpContributed)} XP)
                            </span>
                            {m.name !== playerName && (
                              <>
                                {onOpenFriendsModal && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenFriendsModal({ tab: 'messages', targetName: m.name })
                                    }
                                    title={`مراسلة ${m.name} خاصة`}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-200 text-[10px] font-bold transition-colors"
                                  >
                                    <MessageCircle className="w-3 h-3" />
                                    <span>رسالة</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    sound.click();
                                    openOpponentComparison(m.name);
                                  }}
                                  title={`مقارنة الأداء مع ${m.name}`}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#131B24] hover:bg-[#D99B26] text-[#FDE68A] hover:text-[#0B1117] text-[10px] font-bold transition-colors"
                                >
                                  <ArrowLeftRight className="w-3 h-3" />
                                  <span>مقارنة</span>
                                </button>
                              </>
                            )}
                            {onReportTarget && m.name !== playerName && (
                              <button
                                type="button"
                                onClick={() =>
                                  onReportTarget({
                                    targetPlayerId: m.id,
                                    targetPlayerName: m.name,
                                    contextType: 'club',
                                    contextId: club.code,
                                  })
                                }
                                title="الإبلاغ عن هذا العضو"
                                className="mr-0.5 text-slate-500 hover:text-rose-300 transition-colors"
                              >
                                <Flag className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={friendNameInput}
                          onChange={(e) => setFriendNameInput(e.target.value)}
                          placeholder="اسم صديق لإضافته أو دعوته للنادي..."
                          className="flex-1 h-9 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleInviteFriendToClub(club.id)}
                          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#1A2430] hover:bg-[#D99B26] hover:text-[#0B1117] border border-white/12 text-xs font-bold text-white transition-colors"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>دعوة عضو</span>
                        </button>
                      </div>
                    </div>

                    {/* Club Rank, Achievement Badges & Token Challenges */}
                    <ClubRankAndBadgesCard
                      club={club}
                      clubWarStandings={clubWarStandings}
                      claimedRewardIds={arena.claimedClubRewards?.[club.id] ?? []}
                      onClaimClubReward={(clubId, rewardId, tokens, title) =>
                        onClaimClubReward?.(clubId, rewardId, tokens, title)
                      }
                    />

                    {/* Club Group Messaging Room */}
                    {onJoinClubChat && onSendClubChat && (
                      <ClubGroupChatPanel
                        clubCode={club.code}
                        clubName={club.name}
                        selfClientId={realtimeClientId}
                        selfPlayerName={playerName}
                        membersCount={club.members.length}
                        connected={realtimeConnected}
                        messages={clubMessagesByKey[normalizeChatKey(club.code || club.name)] ?? []}
                        onJoinClubChat={onJoinClubChat}
                        onSendClubMessage={onSendClubChat}
                        onOpenDirectMessage={
                          onOpenFriendsModal
                            ? (targetName) =>
                                onOpenFriendsModal({ tab: 'messages', targetName })
                            : undefined
                        }
                        onReportMessage={onReportTarget}
                      />
                    )}

                    {/* Detailed D3 Club Member Analytics Dashboard */}
                    <ClubAnalyticsDashboard club={club} />
                  </div>
                );
              })
            )}
          </div>
        </div>
        </div>
      )}

      {/* TAB 4: CUSTOM MULTIPLAYER TOURNAMENTS + DAILY CLUB SCHEDULE + 32-CLUB BRACKET */}
      {subTab === 'tournaments' && (
        <div className="space-y-5">
          {/* Sub-switcher to keep tournament tools organized & uncluttered */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-[#10151C] p-1.5">
            {(
              [
                { id: 'custom', label: 'بطولات مخصصة · الجوائز والجدول' },
                { id: 'daily', label: 'جدول البطولات اليومية' },
                { id: 'club32', label: 'بطولة الـ ٣٢ نادياً' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  sound.tabSlide();
                  setTourneyViewMode(opt.id);
                }}
                className={`flex-1 min-w-[160px] h-10 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-all ${
                  tourneyViewMode === opt.id
                    ? 'bg-gradient-to-l from-[#F5C542] to-[#D99B26] text-[#0B1117] shadow-[0_6px_18px_rgba(217,155,38,0.28)]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {tourneyViewMode === 'custom' && (
            <CustomTournamentBuilderPanel
              playerName={playerName}
              activeClubName={activeClub?.name || 'نادي فرسان ألفا'}
              clubMemberNames={activeClub?.members.map((m) => m.name) ?? []}
              friendNames={friendNames}
              onLaunchGame={(_gameId, session) => onLaunchCompetitiveGame(session)}
              onAwardPrizeTokens={onAwardTournamentPrize}
            />
          )}

          {tourneyViewMode === 'daily' && (
            <div className="space-y-6">
              <DailyClubSchedulePanel
                activeClubName={activeClub?.name || 'نادي فرسان ألفا'}
                onLaunchGame={(_gameId, session) => onLaunchCompetitiveGame(session)}
              />

              {scheduledEvents.length > 0 && onRegisterScheduledEvent && (
                <ScheduledEventsPanel
                  events={scheduledEvents}
                  clientId={realtimeClientId}
                  onRegisterEvent={onRegisterScheduledEvent}
                  onLaunchEventMatch={(ev) =>
                    onLaunchCompetitiveGame({
                      kind: 'tournament',
                      id: ev.id,
                      title: ev.title,
                      subtitle: `بطولة مجدولة · جائزة ${toArabicDigits(ev.prizeTokens)} توكن`,
                      gameId: ev.gameId,
                      stake: ev.entryStake,
                      roundsCount: ev.roundsCount,
                      durationMinutes: ev.durationMinutes
                        ? sanitizeAllowedDuration(ev.durationMinutes)
                        : undefined,
                    })
                  }
                />
              )}
            </div>
          )}

          {tourneyViewMode === 'club32' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateTournament}
            className="lg:col-span-4 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#F5C542]" />
              <h3 className="font-display text-base font-extrabold text-white">
                إنشاء بطولة ٣٢ لعبة بين الأندية
              </h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              بطولة كبرى بنظام خروج المغلوب تضم ٣٢ نادياً و٣٢ مباراة رسمية (من دور الـ ٣٢ حتى النهائي والمركز الثالث).
            </p>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-slate-300 font-bold">اسم البطولة</label>
                <input
                  type="text"
                  required
                  value={tourneyTitle}
                  onChange={(e) => setTourneyTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold">لعبة البطولة</label>
                <select
                  value={tourneyGameId}
                  onChange={(e) => setTourneyGameId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                >
                  {GAMES.map((g) => (
                    <option key={g.id} value={g.id}>
                      {toArabicDigits(g.number)}. {g.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-slate-300 font-bold">كأس وجائزة البطل</label>
                <select
                  value={tourneyPrize}
                  onChange={(e) => setTourneyPrize(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-white"
                >
                  <option value={1000}>١,٠٠٠ توكن + كأس الأندية</option>
                  <option value={1500}>١,٥٠٠ توكن + كأس النخبة</option>
                  <option value={2500}>٢,٥٠٠ توكن + الكأس الأسطوري</option>
                </select>
              </div>

              <MatchRulesPicker
                compact
                roundsCount={tourneyRoundsCount}
                durationMinutes={tourneyDurationMinutes}
                onChangeRounds={setTourneyRoundsCount}
                onChangeDuration={setTourneyDurationMinutes}
              />

              <div className="bg-[#0B1117] border border-white/10 rounded-lg p-2.5 text-[11px] text-slate-300">
                النادي الممثِّل لك:{' '}
                <strong className="text-[#E9AE3B]">
                  {activeClub ? activeClub.name : 'نادي فرسان ألفا (سيُنشأ تلقائياً)'}
                </strong>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-extrabold text-xs sm:text-sm"
            >
              إطلاق بطولة ٣٢ نادي (٣٢ مباراة)
            </button>
          </form>

          <div className="lg:col-span-8 space-y-4">
            {arena.tournaments.length === 0 ? (
              <div className="bg-[#131B24] border border-white/8 rounded-2xl p-8 text-center space-y-2">
                <Trophy className="w-8 h-8 text-[#F5C542] mx-auto" />
                <h4 className="font-display text-base font-bold text-white">لا توجد بطولات أندية نشطة</h4>
                <p className="text-xs text-slate-400">
                  أنشئ بطولة ٣٢ لعبة بين الأندية وادعُ الأندية المنافسة وقُد ناديك عبر الأدوار الإقصائية إلى الكأس!
                </p>
              </div>
            ) : (
              arena.tournaments.map((trn: ClubTournament) => {
                const game = GAMES.find((g) => g.id === trn.gameId) ?? GAMES[0];
                const viewRound = selectedBracketRound[trn.id] ?? trn.currentRound;
                const roundMatches = trn.matches.filter((m) => m.roundIndex === viewRound);
                const userActiveMatch = trn.matches.find(
                  (m) => m.roundIndex === trn.currentRound && m.involvesUserClub && !m.winner
                );

                return (
                  <div
                    key={trn.id}
                    className="bg-[#131B24] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#E9AE3B] font-bold tabular-nums">
                          <span className="font-mono">{trn.code}</span>
                          <span>·</span>
                          <span>{game.title}</span>
                          <span>·</span>
                          <span>٣٢ نادياً (٣٢ مباراة)</span>
                        </div>
                        <h4 className="font-display text-lg font-extrabold text-white mt-0.5">
                          {trn.title}
                        </h4>
                        <p className="text-xs text-slate-400 tabular-nums">
                          الجائزة الكبرى: +{toArabicDigits(trn.prizeTokens)} توكن ·{' '}
                          {trn.champion
                            ? `البطل المتوّج: ${trn.champion}`
                            : `الدور الحالي: ${roundMatches[0]?.roundLabel ?? 'دور الـ ٣٢'}`}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyInvite(trn.id, 'tournament', trn.code, trn.title, trn.gameId)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-xs font-bold text-slate-200"
                        >
                          <Copy className="w-3.5 h-3.5 text-[#E9AE3B]" />
                          <span>دعوة أندية</span>
                        </button>

                        {userActiveMatch && !trn.champion && (
                          <button
                            type="button"
                            onClick={() =>
                              onLaunchCompetitiveGame({
                                kind: 'tournament',
                                id: trn.id,
                                title: `${trn.title} (${userActiveMatch.roundLabel})`,
                                subtitle: `${userActiveMatch.clubA} × ${userActiveMatch.clubB}`,
                                gameId: trn.gameId,
                                matchNumber: userActiveMatch.matchNumber,
                                roundsCount: trn.roundsCount,
                                durationMinutes: trn.durationMinutes
                                  ? sanitizeAllowedDuration(trn.durationMinutes)
                                  : undefined,
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                          >
                            <Flame className="w-3.5 h-3.5" />
                            <span>العب مباراة ناديك</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Round Selector Tabs */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {[
                        { idx: 0, label: 'دور ٣٢ (١٦)' },
                        { idx: 1, label: 'دور ١٦ (٨)' },
                        { idx: 2, label: 'ربع النهائي (٤)' },
                        { idx: 3, label: 'نصف النهائي (٢)' },
                        { idx: 4, label: 'النهائي (١)' },
                        { idx: 5, label: 'المركز ٣ (١)' },
                      ].map((r) => {
                        const hasMatches = trn.matches.some((m) => m.roundIndex === r.idx);
                        const active = viewRound === r.idx;
                        return (
                          <button
                            key={r.idx}
                            type="button"
                            disabled={!hasMatches}
                            onClick={() =>
                              setSelectedBracketRound((prev) => ({ ...prev, [trn.id]: r.idx }))
                            }
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                              active
                                ? 'bg-[#D99B26] text-[#0B1117]'
                                : hasMatches
                                  ? 'bg-[#0B1117] text-slate-300 hover:text-white border border-white/10'
                                  : 'bg-[#0B1117]/40 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {r.label}
                          </button>
                        );
                      })}
                    </div>

                    {/* Bracket Matches Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {roundMatches.map((m) => (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                            m.involvesUserClub
                              ? 'bg-[#D99B26]/10 border-[#F5C542]/50'
                              : 'bg-[#0B1117] border-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>مباراة #{toArabicDigits(m.matchNumber)}</span>
                            <span>{m.winner ? `الفائز: ${m.winner}` : 'بانتظار الحسم'}</span>
                          </div>
                          <div className="flex items-center justify-between font-bold text-white">
                            <span className={m.winner === m.clubA ? 'text-emerald-400' : ''}>{m.clubA}</span>
                            <span className="text-[#E9AE3B] mx-2">×</span>
                            <span className={m.winner === m.clubB ? 'text-emerald-400' : ''}>{m.clubB}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          </div>
          )}
        </div>
      )}

      {/* DEDICATED PERSISTENT FRIEND HEAD-TO-HEAD ANALYTICS */}
      {subTab === 'matchups' && (
        <FriendMatchupCenter
          playerName={playerName}
          friendNames={Array.from(
            new Set([...friendNames, ...(activeClub?.members.map((member) => member.name) ?? [])])
          )}
          replays={friendMatchReplays}
          clubMatches={clubFriendMatches}
          onChallengeFriend={
            onChallengePlayer
              ? (name) => {
                  const player = onlinePresence.find((entry) => entry.playerName === name);
                  if (player) onChallengePlayer(player);
                  else flashNotice(`أضف ${name} كمتصل ثم أرسل له تحدياً من قائمة الأصدقاء.`);
                }
              : undefined
          }
        />
      )}

      {/* TAB 5: ONLINE PLAYERS & FRIENDS DIRECTORY */}
      {subTab === 'friends' && onChallengePlayer && onAddFriend && onRemoveFriend && onReportTarget && (
        <OnlineFriendsDirectory
          clientId={realtimeClientId}
          presence={onlinePresence}
          friendNames={friendNames}
          blockedPlayerIds={blockedPlayerIds}
          onChallengePlayer={onChallengePlayer}
          onAddFriend={onAddFriend}
          onRemoveFriend={onRemoveFriend}
          onReportTarget={onReportTarget}
          onOpenPlayerProfile={onOpenPlayerProfile}
          onGiftPlayer={
            onOpenFriendsModal
              ? (targetName) => onOpenFriendsModal({ tab: 'gifts', targetName })
              : undefined
          }
          onOpenShareInvite={
            onOpenFriendsModal
              ? () => onOpenFriendsModal({ tab: 'invites' })
              : undefined
          }
        />
      )}

      {/* TAB 6: GLOBAL DAILY / WEEKLY / MONTHLY LEADERBOARD */}
      {subTab === 'leaderboard' && periodStats && periodResets && (
        <GlobalLeaderboardPanel
          entries={leaderboardEntries}
          cloudEntries={cloudLeaderboardEntries}
          selfClientId={realtimeClientId}
          selfPlayerName={playerName}
          selfElo={selfElo}
          selfClubName={activeClub?.name ?? 'نادي فرسان ألفا'}
          selfWins={selfWins}
          selfMatchesPlayed={selfMatchesPlayed}
          selfBestStreak={selfBestStreak}
          periodStats={periodStats}
          claimedPrizes={claimedLeaderboardPrizes}
          periodResets={periodResets}
          onReportPlayer={onReportTarget}
        />
      )}

      {/* Club Emblem Designer & Image Uploader Modal */}
      <ClubEmblemStudioModal
        open={Boolean(emblemModalTarget)}
        clubName={
          emblemModalTarget?.kind === 'club'
            ? emblemModalTarget.clubName
            : clubName
        }
        initialImageUrl={
          emblemModalTarget?.kind === 'club'
            ? emblemModalTarget.imageUrl
            : clubEmblemImageUrl
        }
        onClose={() => setEmblemModalTarget(null)}
        onApplyEmblem={(imageUrl) => {
          if (!emblemModalTarget) return;
          if (emblemModalTarget.kind === 'create') {
            setClubEmblemImageUrl(imageUrl);
          } else {
            const targetId = emblemModalTarget.clubId;
            onUpdateArena((prev) => ({
              ...prev,
              clubs: prev.clubs.map((c) =>
                c.id === targetId ? { ...c, emblemImageUrl: imageUrl } : c
              ),
            }));
            flashNotice('تم تحديث شعار واجهة النادي بنجاح!');
          }
        }}
      />

      {/* Detailed Clubs Lobby Opponent Performance Comparison Modal */}
      <OpponentComparisonModal
        open={comparisonOpen}
        selfProfile={selfComparisonProfile}
        opponents={clubComparisonOpponents}
        initialOpponentId={comparisonInitialId}
        onClose={() => setComparisonOpen(false)}
        onChallengeOpponent={(opp) => {
          onLaunchCompetitiveGame({
            kind: 'room',
            id: opp.id,
            title: `تحدي مباشر ضد ${opp.name}`,
            subtitle: `${opp.clubName} · معدل نقاط ${toArabicDigits(opp.avgRoundScore)}`,
            gameId: 'baloot',
            stake: 25,
          });
        }}
      />
    </section>
  );
};
