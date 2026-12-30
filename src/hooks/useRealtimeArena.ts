import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveBanRecord,
  ClubFriendMatchItem,
  ClubWarStanding,
  GlobalLeaderboardEntry,
  IncomingChallenge,
  LiveGameAlert,
  LiveOnlineRoom,
  OnlinePlayer,
  ScheduledTournamentEvent,
  ServerReportOutcome,
} from '../types/competitive';
import { getPeriodResetTimestamps } from '../utils/competitiveStorage';
import { IncomingGiftEvent } from '../utils/socialGiftsStorage';
import { getClientDeviceFingerprint } from '../utils/antiCheat';
import {
  ClubChatMessage,
  DirectMessage,
  getDmThreadKey,
  loadClubChats,
  loadDirectMessages,
  mergeClubMessages,
  mergeDirectMessages,
  normalizeChatKey,
  saveClubChats,
  saveDirectMessages,
} from '../utils/socialChatStorage';

interface UseRealtimeArenaOptions {
  clientId: string;
  playerName: string;
  elo: number;
  rankLabel: string;
  clubName: string;
  dailyPoints?: number;
  weeklyPoints?: number;
  monthlyPoints?: number;
  wins?: number;
  matchesPlayed?: number;
  bestStreak?: number;
  currentStreak?: number;
}

export function useRealtimeArena(options: UseRealtimeArenaOptions) {
  const [connected, setConnected] = useState(false);
  const [presence, setPresence] = useState<OnlinePlayer[]>([]);
  const [rooms, setRooms] = useState<LiveOnlineRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<LiveOnlineRoom | null>(null);
  const [asSpectator, setAsSpectator] = useState(false);
  const [clubWarEndsAt, setClubWarEndsAt] = useState<number>(Date.now() + 36 * 60 * 60 * 1000);
  const [clubWarStandings, setClubWarStandings] = useState<ClubWarStanding[]>([]);
  const [scheduledEvents, setScheduledEvents] = useState<ScheduledTournamentEvent[]>([]);
  const [leaderboard, setLeaderboard] = useState<GlobalLeaderboardEntry[]>([]);
  const [clubFriendMatches, setClubFriendMatches] = useState<ClubFriendMatchItem[]>([]);
  const [periodResets, setPeriodResets] = useState(() => getPeriodResetTimestamps());
  const [incomingChallenge, setIncomingChallenge] = useState<IncomingChallenge | null>(null);
  const [incomingGift, setIncomingGift] = useState<IncomingGiftEvent | null>(null);
  const [serverNotice, setServerNotice] = useState<string | null>(null);
  const [clubMessagesByKey, setClubMessagesByKey] = useState<Record<string, ClubChatMessage[]>>(() =>
    loadClubChats()
  );
  const [directMessagesByKey, setDirectMessagesByKey] = useState<Record<string, DirectMessage[]>>(() =>
    loadDirectMessages()
  );
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const [moderationBans, setModerationBans] = useState<ActiveBanRecord[]>([]);
  const [moderationThresholds, setModerationThresholds] = useState<{
    standard: number;
    incitement: number;
  }>({ standard: 3, incitement: 2 });
  const [selfBan, setSelfBan] = useState<ActiveBanRecord | null>(null);
  const [liveGameAlerts, setLiveGameAlerts] = useState<LiveGameAlert[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reportResolversRef = useRef<Array<(outcome: ServerReportOutcome) => void>>([]);
  const retryRef = useRef<number>(1000);
  const timerRef = useRef<number | null>(null);
  const latestHelloRef = useRef(options);
  latestHelloRef.current = options;

  useEffect(() => {
    saveClubChats(clubMessagesByKey);
  }, [clubMessagesByKey]);

  useEffect(() => {
    saveDirectMessages(directMessagesByKey);
  }, [directMessagesByKey]);

  const flashNotice = useCallback((msg: string) => {
    setServerNotice(msg);
    window.setTimeout(() => {
      setServerNotice((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  const sendPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let disposed = false;

    // Fetch initial HTTP snapshot immediately so lists render even before WS handshake
    void fetch('/api/arena-snapshot')
      .then((res) => (res.ok ? res.json() : null))
      .then((snap) => {
        if (!snap || disposed) return;
        if (Array.isArray(snap.presence)) setPresence(snap.presence);
        if (Array.isArray(snap.rooms)) setRooms(snap.rooms);
        if (snap.clubWars) {
          if (typeof snap.clubWars.endsAt === 'number') setClubWarEndsAt(snap.clubWars.endsAt);
          if (Array.isArray(snap.clubWars.standings)) setClubWarStandings(snap.clubWars.standings);
        }
        if (Array.isArray(snap.scheduledEvents)) setScheduledEvents(snap.scheduledEvents);
        if (Array.isArray(snap.leaderboard)) setLeaderboard(snap.leaderboard);
        if (Array.isArray(snap.clubFriendMatches)) setClubFriendMatches(snap.clubFriendMatches);
        if (Array.isArray(snap.moderationBans)) {
          setModerationBans(snap.moderationBans as ActiveBanRecord[]);
        }
        if (snap.moderationThresholds && typeof snap.moderationThresholds === 'object') {
          const mt = snap.moderationThresholds as { standard?: number; incitement?: number };
          setModerationThresholds({
            standard: Number(mt.standard) || 3,
            incitement: Number(mt.incitement) || 2,
          });
        }
        if (snap.periodResets) setPeriodResets(snap.periodResets);
      })
      .catch(() => {
        // Offline or initial fallback
      });

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        setConnected(true);
        retryRef.current = 1000;
        const hello = latestHelloRef.current;
        ws.send(
          JSON.stringify({
            type: 'hello',
            clientId: hello.clientId,
            playerName: hello.playerName,
            elo: hello.elo,
            rankLabel: hello.rankLabel,
            clubName: hello.clubName,
            deviceId: getClientDeviceFingerprint(),
            dailyPoints: hello.dailyPoints ?? 0,
            weeklyPoints: hello.weeklyPoints ?? 0,
            monthlyPoints: hello.monthlyPoints ?? 0,
            wins: hello.wins ?? 0,
            matchesPlayed: hello.matchesPlayed ?? 0,
            bestStreak: hello.bestStreak ?? 0,
            currentStreak: hello.currentStreak ?? 0,
          })
        );
      };

      ws.onmessage = (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }

        const msgType = String(data.type ?? '');
        if (msgType === 'arena_sync') {
          if (Array.isArray(data.presence)) setPresence(data.presence as OnlinePlayer[]);
          if (Array.isArray(data.rooms)) {
            const nextRooms = data.rooms as LiveOnlineRoom[];
            setRooms(nextRooms);
            setActiveRoom((prev) =>
              prev ? nextRooms.find((r) => r.code === prev.code) ?? null : null
            );
          }
          const cw = data.clubWars as { endsAt?: number; standings?: ClubWarStanding[] } | undefined;
          if (cw) {
            if (typeof cw.endsAt === 'number') setClubWarEndsAt(cw.endsAt);
            if (Array.isArray(cw.standings)) setClubWarStandings(cw.standings);
          }
          if (Array.isArray(data.scheduledEvents)) {
            setScheduledEvents(data.scheduledEvents as ScheduledTournamentEvent[]);
          }
          if (Array.isArray(data.leaderboard)) {
            setLeaderboard(data.leaderboard as GlobalLeaderboardEntry[]);
          }
          if (Array.isArray(data.clubFriendMatches)) {
            setClubFriendMatches(data.clubFriendMatches as ClubFriendMatchItem[]);
          }
          if (Array.isArray(data.moderationBans)) {
            setModerationBans(data.moderationBans as ActiveBanRecord[]);
          }
          if (data.moderationThresholds && typeof data.moderationThresholds === 'object') {
            const mt = data.moderationThresholds as { standard?: number; incitement?: number };
            setModerationThresholds({
              standard: Number(mt.standard) || 3,
              incitement: Number(mt.incitement) || 2,
            });
          }
          if (data.periodResets && typeof data.periodResets === 'object') {
            setPeriodResets(
              data.periodResets as {
                dailyResetAt: number;
                weeklyResetAt: number;
                monthlyResetAt: number;
              }
            );
          }
        } else if (msgType === 'club_match_updated' || msgType === 'club_match_spectate') {
          const match = data.match as ClubFriendMatchItem;
          if (match && match.id) {
            setClubFriendMatches((prev) => {
              const exists = prev.some((m) => m.id === match.id);
              return exists
                ? prev.map((m) => (m.id === match.id ? match : m))
                : [match, ...prev];
            });
          }
        } else if (msgType === 'room_joined') {
          const room = data.room as LiveOnlineRoom;
          setActiveRoom(room);
          setAsSpectator(Boolean(data.asSpectator));
          setRooms((prev) => [room, ...prev.filter((r) => r.code !== room.code)]);
        } else if (msgType === 'room_updated' || msgType === 'match_started') {
          const room = data.room as LiveOnlineRoom;
          setRooms((prev) => [room, ...prev.filter((r) => r.code !== room.code)]);
          setActiveRoom((prev) => (prev && prev.code === room.code ? room : prev));
        } else if (msgType === 'room_left') {
          setActiveRoom(null);
          setAsSpectator(false);
        } else if (msgType === 'incoming_challenge') {
          setIncomingChallenge(data as unknown as IncomingChallenge);
        } else if (msgType === 'incoming_gift') {
          setIncomingGift(data as unknown as IncomingGiftEvent);
        } else if (msgType === 'gift_delivered') {
          flashNotice(
            data.offline
              ? `تم إرسال ${String(data.giftLabel ?? 'الهدية')} (${String(data.tokensAmount ?? '')} توكن) إلى ${String(data.toName ?? 'صديقك')} وتسجيلها في السجل!`
              : `وصلت هدية ${String(data.giftLabel ?? 'التوكنز')} إلى ${String(data.toName ?? 'اللاعب')} مباشرة!`
          );
        } else if (msgType === 'invite_sent') {
          flashNotice(`تم إرسال دعوة التحدي المباشر إلى ${String(data.toName ?? 'اللاعب')}!`);
        } else if (msgType === 'ban_status') {
          setSelfBan((data.ban as ActiveBanRecord | null) ?? null);
          if (Array.isArray(data.bans)) {
            setModerationBans(data.bans as ActiveBanRecord[]);
          }
        } else if (msgType === 'ban_enforced') {
          const ban = data.ban as ActiveBanRecord | undefined;
          if (ban) {
            setSelfBan(ban);
            setActiveRoom(null);
            setAsSpectator(false);
            flashNotice(`تم حظر حسابك (${ban.durationLabel}) — ${ban.reasonSummary}`);
          }
        } else if (msgType === 'moderation_bans_sync') {
          if (Array.isArray(data.bans)) {
            setModerationBans(data.bans as ActiveBanRecord[]);
          }
          if (data.thresholds && typeof data.thresholds === 'object') {
            const mt = data.thresholds as { standard?: number; incitement?: number };
            setModerationThresholds({
              standard: Number(mt.standard) || 3,
              incitement: Number(mt.incitement) || 2,
            });
          }
        } else if (msgType === 'live_game_alert') {
          const alert = data.alert as LiveGameAlert | undefined;
          if (alert?.id) {
            setLiveGameAlerts((prev) => [alert, ...prev.filter((a) => a.id !== alert.id)].slice(0, 6));
          }
        } else if (msgType === 'report_ack') {
          const outcome: ServerReportOutcome = {
            targetPlayerId: String(data.targetPlayerId ?? ''),
            targetPlayerName: data.targetPlayerName ? String(data.targetPlayerName) : undefined,
            reason: String(data.reason ?? 'abuse'),
            reportCount: Number(data.reportCount) || 1,
            threshold: Number(data.threshold) || 3,
            duplicate: Boolean(data.duplicate),
            banned: Boolean(data.banned),
            ban: (data.ban as ActiveBanRecord | null) ?? null,
            evidenceMatchId: data.evidenceMatchId ? String(data.evidenceMatchId) : undefined,
            receivedAt: Number(data.receivedAt) || Date.now(),
          };
          const resolver = reportResolversRef.current.shift();
          if (resolver) resolver(outcome);
          if (outcome.banned) {
            flashNotice(
              `تم حظر اللاعب ${outcome.targetPlayerName ?? ''} تلقائياً (${outcome.ban?.durationLabel ?? 'حظر مؤقت'}) بعد بلوغ ${outcome.reportCount} بلاغات.`
            );
          } else if (outcome.duplicate) {
            flashNotice(`تم تسجيل بلاغك مسبقاً ضد هذا اللاعب (${outcome.reportCount}/${outcome.threshold}).`);
          } else {
            flashNotice(
              `تم استلام البلاغ (${outcome.reportCount}/${outcome.threshold}) — يُحظر تلقائياً عند بلوغ الحد.`
            );
          }
        } else if (msgType === 'club_chat_history') {
          const clubKey = normalizeChatKey(String(data.clubKey ?? ''));
          const incoming = Array.isArray(data.messages) ? (data.messages as ClubChatMessage[]) : [];
          if (clubKey && incoming.length > 0) {
            setClubMessagesByKey((prev) => {
              return {
                ...prev,
                [clubKey]: mergeClubMessages(prev[clubKey] ?? [], incoming),
              };
            });
          }
        } else if (msgType === 'club_chat_message') {
          const clubKey = normalizeChatKey(String(data.clubKey ?? ''));
          const message = data.message as ClubChatMessage | undefined;
          if (clubKey && message?.id) {
            setClubMessagesByKey((prev) => {
              return {
                ...prev,
                [clubKey]: mergeClubMessages(prev[clubKey] ?? [], [message]),
              };
            });
          }
        } else if (msgType === 'direct_message_history') {
          const threadKey = String(data.threadKey ?? '');
          const incoming = Array.isArray(data.messages) ? (data.messages as DirectMessage[]) : [];
          if (threadKey && incoming.length > 0) {
            setDirectMessagesByKey((prev) => {
              return {
                ...prev,
                [threadKey]: mergeDirectMessages(prev[threadKey] ?? [], incoming),
              };
            });
          }
        } else if (msgType === 'direct_message' || msgType === 'direct_message_sent') {
          const dm = data.message as DirectMessage | undefined;
          if (dm?.id && dm.threadKey) {
            setDirectMessagesByKey((prev) => {
              return {
                ...prev,
                [dm.threadKey]: mergeDirectMessages(prev[dm.threadKey] ?? [], [dm]),
              };
            });
            if (msgType === 'direct_message') {
              setUnreadDmCount((c) => c + 1);
              flashNotice(`رسالة خاصة جديدة من ${dm.fromName}`);
            }
          }
        } else if (msgType === 'error_notice') {
          flashNotice(String(data.message ?? 'حدث خطأ في الاتصال'));
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (disposed) return;
        const delay = retryRef.current;
        retryRef.current = Math.min(10000, Math.round(delay * 1.6));
        timerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [flashNotice]);

  // Re-announce updated player profile whenever name/elo/club changes
  useEffect(() => {
    if (!connected) return;
    sendPayload({
      type: 'hello',
      clientId: options.clientId,
      playerName: options.playerName,
      elo: options.elo,
      rankLabel: options.rankLabel,
      clubName: options.clubName,
      deviceId: getClientDeviceFingerprint(),
      dailyPoints: options.dailyPoints ?? 0,
      weeklyPoints: options.weeklyPoints ?? 0,
      monthlyPoints: options.monthlyPoints ?? 0,
      wins: options.wins ?? 0,
      matchesPlayed: options.matchesPlayed ?? 0,
      bestStreak: options.bestStreak ?? 0,
      currentStreak: options.currentStreak ?? 0,
    });
  }, [
    connected,
    options.bestStreak,
    options.clientId,
    options.clubName,
    options.currentStreak,
    options.dailyPoints,
    options.elo,
    options.matchesPlayed,
    options.monthlyPoints,
    options.playerName,
    options.rankLabel,
    options.weeklyPoints,
    options.wins,
    sendPayload,
  ]);

  const createLiveRoom = useCallback(
    (params: {
      name: string;
      gameId: string;
      stake: number;
      maxPlayers: number;
      mode: 'ffa' | '2v2';
      roundsCount?: number;
      durationMinutes?: 10 | 15 | 20 | 25 | 30;
    }) => {
      sendPayload({ type: 'create_room', ...params });
    },
    [sendPayload]
  );

  const joinLiveRoom = useCallback(
    (roomCode: string, preferredSeatIndex?: number) => {
      sendPayload({ type: 'join_room', roomCode, preferredSeatIndex });
    },
    [sendPayload]
  );

  const selectLiveSeat = useCallback(
    (roomCode: string, seatIndex: number) => {
      sendPayload({ type: 'select_seat', roomCode, seatIndex });
    },
    [sendPayload]
  );

  const joinAsSpectator = useCallback(
    (roomCode: string) => {
      sendPayload({ type: 'join_spectator', roomCode });
    },
    [sendPayload]
  );

  const leaveLiveRoom = useCallback(() => {
    sendPayload({ type: 'leave_room' });
    setActiveRoom(null);
    setAsSpectator(false);
  }, [sendPayload]);

  const switchTeam2v2 = useCallback(
    (roomCode: string) => {
      sendPayload({ type: 'switch_team', roomCode });
    },
    [sendPayload]
  );

  const startLiveMatch = useCallback(
    (roomCode: string) => {
      sendPayload({ type: 'start_match', roomCode });
    },
    [sendPayload]
  );

  const sendLiveGameAction = useCallback(
    (roomCode: string, summary: string, pointsDelta = 0) => {
      sendPayload({ type: 'game_action', roomCode, summary, pointsDelta });
    },
    [sendPayload]
  );

  const sendQuickChat = useCallback(
    (roomCode: string, payload: { presetId?: string; text?: string; emoji?: string }) => {
      sendPayload({ type: 'quick_chat', roomCode, ...payload });
    },
    [sendPayload]
  );

  const sendChallengeInvite = useCallback(
    (params: {
      targetClientId?: string;
      targetName?: string;
      gameId: string;
      roomCode?: string;
      mode?: 'ffa' | '2v2';
      stake?: number;
    }) => {
      sendPayload({ type: 'challenge_invite', ...params });
    },
    [sendPayload]
  );

  const sendGift = useCallback(
    (params: {
      targetClientId?: string;
      targetName: string;
      giftId: string | null;
      giftLabel: string;
      giftEmoji: string;
      tokensAmount: number;
      message?: string;
    }) => {
      sendPayload({ type: 'gift_sent', ...params });
    },
    [sendPayload]
  );

  const contributeWarPoints = useCallback(
    (clubName: string, points: number, won: boolean) => {
      sendPayload({ type: 'contribute_war_points', clubName, points, won });
    },
    [sendPayload]
  );

  const submitLeaderboardScore = useCallback(
    (params: {
      pointsDelta: number;
      won: boolean;
      elo: number;
      rankLabel: string;
      clubName: string;
      streak: number;
    }) => {
      sendPayload({ type: 'submit_leaderboard_score', ...params });
    },
    [sendPayload]
  );

  const registerScheduledEvent = useCallback(
    (eventId: string) => {
      sendPayload({ type: 'register_scheduled_event', eventId });
    },
    [sendPayload]
  );

  const notifyServerReport = useCallback(
    (
      targetPlayerId: string,
      reason: string,
      targetPlayerName?: string,
      details?: string,
      evidenceMatchId?: string
    ): Promise<ServerReportOutcome | null> => {
      const sent = sendPayload({
        type: 'report_player',
        targetPlayerId,
        targetPlayerName,
        reason,
        details,
        evidenceMatchId,
      });
      if (!sent) return Promise.resolve(null);
      return new Promise<ServerReportOutcome | null>((resolve) => {
        const timer = window.setTimeout(() => {
          const idx = reportResolversRef.current.indexOf(wrapped);
          if (idx >= 0) reportResolversRef.current.splice(idx, 1);
          resolve(null);
        }, 2500);
        const wrapped = (outcome: ServerReportOutcome) => {
          window.clearTimeout(timer);
          resolve(outcome);
        };
        reportResolversRef.current.push(wrapped);
      });
    },
    [sendPayload]
  );

  const spectateClubMatch = useCallback(
    (matchId: string) => {
      sendPayload({ type: 'spectate_club_match', matchId });
    },
    [sendPayload]
  );

  const leaveClubSpectate = useCallback(
    (matchId: string) => {
      sendPayload({ type: 'leave_club_spectate', matchId });
    },
    [sendPayload]
  );

  const likeClubMatch = useCallback(
    (matchId: string) => {
      const sent = sendPayload({ type: 'like_club_match', matchId });
      if (!sent) {
        void fetch(`/api/club-matches/${encodeURIComponent(matchId)}/like`, {
          method: 'POST',
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((body) => {
            if (body?.match) {
              const updated = body.match as ClubFriendMatchItem;
              setClubFriendMatches((prev) =>
                prev.map((m) => (m.id === updated.id ? updated : m))
              );
            }
          })
          .catch(() => {});
      }
    },
    [sendPayload]
  );

  const finishClubMatch = useCallback(
    (params: {
      matchId?: string;
      roomCode?: string;
      gameId: string;
      gameTitle: string;
      clubName: string;
      scoreA: number;
      scoreB: number;
      opponentName?: string;
      winnerClientId?: string;
    }) => {
      sendPayload({ type: 'finish_club_match', ...params });
    },
    [sendPayload]
  );

  const toggleRoomMusic = useCallback(
    (roomCode: string, isPlaying: boolean, positionSec = 0) => {
      sendPayload({ type: 'music_toggle', roomCode, isPlaying, positionSec });
    },
    [sendPayload]
  );

  const stopRoomMusic = useCallback(
    (roomCode: string) => {
      sendPayload({ type: 'music_stop', roomCode });
    },
    [sendPayload]
  );

  const joinClubChat = useCallback(
    (clubKey: string, clubName: string) => {
      sendPayload({ type: 'club_chat_join', clubKey, clubName });
    },
    [sendPayload]
  );

  const sendClubChat = useCallback(
    (clubKey: string, clubName: string, text: string, kind: 'text' | 'quick' = 'text') => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const sent = sendPayload({ type: 'club_chat_send', clubKey, clubName, text: cleaned, kind });
      if (!sent) {
        const key = normalizeChatKey(clubKey || clubName);
        const localMsg: ClubChatMessage = {
          id: `club_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          clubKey: key,
          clubName,
          senderId: options.clientId,
          senderName: options.playerName,
          text: cleaned,
          kind,
          createdAt: Date.now(),
        };
        setClubMessagesByKey((prev) => {
          return {
            ...prev,
            [key]: mergeClubMessages(prev[key] ?? [], [localMsg]),
          };
        });
      }
    },
    [options.clientId, options.playerName, sendPayload]
  );

  const requestDirectHistory = useCallback(
    (targetName: string) => {
      if (!targetName.trim()) return;
      sendPayload({ type: 'direct_message_history', targetName });
    },
    [sendPayload]
  );

  const sendDirectMessage = useCallback(
    (params: { targetClientId?: string; targetName: string; text: string }) => {
      const cleaned = params.text.trim();
      if (!cleaned || !params.targetName.trim()) return;
      const sent = sendPayload({
        type: 'direct_message_send',
        targetClientId: params.targetClientId,
        targetName: params.targetName,
        text: cleaned,
      });
      if (!sent) {
        const threadKey = getDmThreadKey(options.playerName, params.targetName);
        const localDm: DirectMessage = {
          id: `dm_local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          threadKey,
          fromId: options.clientId,
          fromName: options.playerName,
          toId: params.targetClientId || `offline_${normalizeChatKey(params.targetName)}`,
          toName: params.targetName,
          text: cleaned,
          createdAt: Date.now(),
          delivery: 'saved',
        };
        setDirectMessagesByKey((prev) => {
          return {
            ...prev,
            [threadKey]: mergeDirectMessages(prev[threadKey] ?? [], [localDm]),
          };
        });
      }
    },
    [options.clientId, options.playerName, sendPayload]
  );

  const clearUnreadDmCount = useCallback(() => {
    setUnreadDmCount(0);
  }, []);

  const dismissLiveGameAlert = useCallback((id: string) => {
    setLiveGameAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  return {
    connected,
    presence,
    rooms,
    activeRoom,
    asSpectator,
    clubWarEndsAt,
    clubWarStandings,
    scheduledEvents,
    leaderboard,
    clubFriendMatches,
    periodResets,
    incomingChallenge,
    incomingGift,
    serverNotice,
    dismissChallenge: () => setIncomingChallenge(null),
    dismissGift: () => setIncomingGift(null),
    createLiveRoom,
    joinLiveRoom,
    selectLiveSeat,
    joinAsSpectator,
    leaveLiveRoom,
    switchTeam2v2,
    startLiveMatch,
    sendLiveGameAction,
    sendQuickChat,
    sendChallengeInvite,
    sendGift,
    contributeWarPoints,
    submitLeaderboardScore,
    registerScheduledEvent,
    notifyServerReport,
    spectateClubMatch,
    leaveClubSpectate,
    likeClubMatch,
    finishClubMatch,
    toggleRoomMusic,
    stopRoomMusic,
    clubMessagesByKey,
    directMessagesByKey,
    unreadDmCount,
    joinClubChat,
    sendClubChat,
    requestDirectHistory,
    sendDirectMessage,
    clearUnreadDmCount,
    moderationBans,
    moderationThresholds,
    selfBan,
    liveGameAlerts,
    dismissLiveGameAlert,
  };
}
