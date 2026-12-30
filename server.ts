import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import crypto from 'crypto';
import {
  fetchSupabaseEvidenceRecords,
  isSupabaseEvidenceSyncConfigured,
  syncSupabaseEvidenceRecords,
} from './supabaseEvidenceServer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface OnlinePlayer {
  clientId: string;
  playerName: string;
  elo: number;
  rankLabel: string;
  clubName: string;
  status: 'online' | 'in_room' | 'in_match';
  roomCode: string | null;
  lastSeenAt: number;
}

interface LiveSeat {
  clientId: string;
  name: string;
  team: 'A' | 'B';
  seatIndex?: number;
  isHost: boolean;
  ready: boolean;
  score: number;
  elo: number;
  winStreak?: number;
}

interface FairPlayAlert {
  id: string;
  code:
    | 'same_device_collusion'
    | 'same_ip_warning'
    | 'chat_signal_blocked'
    | 'win_trading_suspected'
    | 'action_rate_limited'
    | 'score_anomaly'
    | 'seat_locked';
  severity: 'low' | 'medium' | 'high';
  summary: string;
  createdAt: number;
}

interface LiveSpectator {
  clientId: string;
  name: string;
}

interface LiveChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  emoji?: string;
  kind: 'quick' | 'reaction' | 'system';
  createdAt: number;
}

interface LiveMoveEntry {
  id: string;
  playerId: string;
  playerName: string;
  team: 'A' | 'B';
  summary: string;
  pointsDelta: number;
  createdAt: number;
}

interface LiveRoomMusicDj {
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

interface AuthoritativeRoom {
  code: string;
  name: string;
  gameId: string;
  stake: number;
  maxPlayers: number;
  mode: 'ffa' | '2v2';
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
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
  fairPlayFlags?: FairPlayAlert[];
  createdAt: number;
}

interface ClubWarStanding {
  clubId: string;
  clubName: string;
  emblemColor: string;
  warPoints: number;
  wins: number;
  membersActive: number;
}

interface ScheduledTournamentEvent {
  id: string;
  title: string;
  gameId: string;
  prizeTokens: number;
  entryStake: number;
  maxParticipants: number;
  roundsCount?: number;
  durationMinutes?: 10 | 15 | 20 | 25 | 30;
  startsAt: number;
  registrationClosesAt: number;
  participants: { clientId: string; name: string; elo: number }[];
  status: 'registering' | 'live' | 'finished';
  winnerName: string | null;
}

interface SocketMeta {
  ws: WebSocket;
  clientId: string;
  playerName: string;
  elo: number;
  rankLabel: string;
  clubName: string;
  currentStreak: number;
  roomCode: string | null;
  lastChatAt: number;
  lastActionAt: number;
  lastDmAt: number;
  joinedClubKey: string | null;
  deviceId: string;
  ipKey: string;
}

interface StoredMatchEvidenceEvent {
  id: string;
  sequence: number;
  type: string;
  label: string;
  at: number;
  data?: unknown;
  prevHash: string | null;
  hash: string;
}

interface StoredMatchEvidence {
  id: string;
  gameId: string;
  gameTitle: string;
  roomCode: string | null;
  playerId: string;
  playerName: string;
  status: 'recording' | 'finished' | 'abandoned';
  startedAt: number;
  finishedAt: number | null;
  finalScore: number | null;
  won: boolean | null;
  events: StoredMatchEvidenceEvent[];
  updatedAt?: number;
}

const matchEvidenceRecords = new Map<string, StoredMatchEvidence>();
const matchEvidenceFile = process.env.EVIDENCE_DATA_FILE
  ? path.resolve(process.env.EVIDENCE_DATA_FILE)
  : path.join(__dirname, 'data', 'match-evidence.json');
const MAX_MATCH_EVIDENCE_EVENTS = 2000;

function evidenceObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function evidenceText(value: unknown, maxLength: number, fallback = ''): string {
  const text = String(value ?? '').replace(/[<>]/g, '').trim();
  return (text || fallback).slice(0, maxLength);
}

function hashStoredEvidenceEvent(
  prevHash: string | null,
  event: Omit<StoredMatchEvidenceEvent, 'hash' | 'prevHash'>
): string {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify({ prevHash, ...event }))
    .digest('hex');
}

function persistMatchEvidence(): void {
  try {
    fs.mkdirSync(path.dirname(matchEvidenceFile), { recursive: true });
    const temporary = `${matchEvidenceFile}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(Array.from(matchEvidenceRecords.values())), 'utf8');
    fs.renameSync(temporary, matchEvidenceFile);
  } catch (error) {
    console.error('Could not persist match evidence', error);
  }
  // Keep the existing JSON fallback, then mirror the same records to Supabase.
  // Hydration is awaited first so an empty local map cannot overwrite the cloud.
  void matchEvidenceHydration
    .then(() => syncSupabaseEvidenceRecords(Array.from(matchEvidenceRecords.values())))
    .catch((error) => console.error('Could not sync match evidence to Supabase', error));
}

function loadMatchEvidence(): void {
  try {
    if (!fs.existsSync(matchEvidenceFile)) return;
    const parsed: unknown = JSON.parse(fs.readFileSync(matchEvidenceFile, 'utf8'));
    if (!Array.isArray(parsed)) return;
    for (const value of parsed) {
      const record = evidenceObject(value) as unknown as StoredMatchEvidence;
      if (
        typeof record.id === 'string' &&
        typeof record.playerId === 'string' &&
        Array.isArray(record.events)
      ) {
        matchEvidenceRecords.set(record.id, record);
      }
    }
  } catch (error) {
    console.error('Could not load match evidence', error);
  }
}

loadMatchEvidence();

let matchEvidenceHydration: Promise<void> = Promise.resolve();
if (isSupabaseEvidenceSyncConfigured) {
  matchEvidenceHydration = fetchSupabaseEvidenceRecords()
    .then((rows) => {
      for (const row of rows) {
        const record = evidenceObject(row.record) as unknown as StoredMatchEvidence;
        if (
          record.id !== row.id ||
          typeof record.playerId !== 'string' ||
          !Array.isArray(record.events)
        ) {
          continue;
        }
        const remoteUpdatedAt = Date.parse(row.updated_at) || record.updatedAt || 0;
        const local = matchEvidenceRecords.get(row.id);
        if (!local || remoteUpdatedAt > (local.updatedAt ?? 0)) {
          record.updatedAt = remoteUpdatedAt;
          matchEvidenceRecords.set(row.id, record);
        }
      }
    })
    .catch((error) => {
      // Local JSON remains available when Supabase is temporarily unreachable.
      console.error('Could not hydrate match evidence from Supabase', error);
    });
}

function ensureMatchEvidence(
  matchId: string,
  rawMetadata: unknown
): StoredMatchEvidence | null {
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(matchId)) return null;
  const metadata = evidenceObject(rawMetadata);
  const playerId = evidenceText(metadata.playerId, 120);
  if (!playerId) return null;
  const existing = matchEvidenceRecords.get(matchId);
  if (existing) return existing;
  const record: StoredMatchEvidence = {
    id: matchId,
    gameId: evidenceText(metadata.gameId, 80, 'unknown'),
    gameTitle: evidenceText(metadata.gameTitle, 120, 'مباراة'),
    roomCode: metadata.roomCode ? evidenceText(metadata.roomCode, 40) : null,
    playerId,
    playerName: evidenceText(metadata.playerName, 100, 'لاعب'),
    status: 'recording',
    startedAt: Date.now(),
    finishedAt: null,
    finalScore: null,
    won: null,
    events: [],
    updatedAt: Date.now(),
  };
  matchEvidenceRecords.set(matchId, record);
  persistMatchEvidence();
  return record;
}

function canWriteMatchEvidence(record: StoredMatchEvidence, rawMetadata: unknown): boolean {
  return evidenceText(evidenceObject(rawMetadata).playerId, 120) === record.playerId;
}

function appendStoredEvidenceEvent(
  record: StoredMatchEvidence,
  input: unknown
): StoredMatchEvidenceEvent | null {
  if (record.events.length >= MAX_MATCH_EVIDENCE_EVENTS) return null;
  const value = evidenceObject(input);
  const previous = record.events[record.events.length - 1];
  const eventWithoutHash: Omit<StoredMatchEvidenceEvent, 'hash' | 'prevHash'> = {
    id: `ev_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
    sequence: record.events.length + 1,
    type: evidenceText(value.type, 40, 'state'),
    label: evidenceText(value.label, 240, 'حدث في المباراة'),
    at: Date.now(),
    data: value.data,
  };
  const prevHash = previous?.hash ?? null;
  const event: StoredMatchEvidenceEvent = {
    ...eventWithoutHash,
    prevHash,
    hash: hashStoredEvidenceEvent(prevHash, eventWithoutHash),
  };
  record.events.push(event);
  record.updatedAt = Date.now();
  persistMatchEvidence();
  return event;
}

function verifyMatchEvidenceChain(events: StoredMatchEvidenceEvent[]): boolean {
  let previousHash: string | null = null;
  for (const event of events) {
    const { hash, prevHash, ...withoutHash } = event;
    if (prevHash !== previousHash) return false;
    if (hashStoredEvidenceEvent(previousHash, withoutHash) !== hash) return false;
    previousHash = hash;
  }
  return true;
}

function publicMatchEvidence(
  record: StoredMatchEvidence,
  includeHidden: boolean
): Record<string, unknown> {
  const revealed = record.status === 'finished';
  return {
    ...record,
    events: record.events.map((event) => ({
      ...event,
      // Hidden hands stay server-side while a match is in progress.
      data: includeHidden || revealed ? event.data : undefined,
    })),
    revealed,
    integrityValid: verifyMatchEvidenceChain(record.events),
  };
}

const roomPairFinishes = new Map<string, number[]>();

const SIGNAL_PATTERNS_SERVER: RegExp[] = [
  /(معي|عندي|معاي)\s*(ايس|آيس|إيس|اس|آس|شايب|بنت|ولد|حكم|صن|جوكر|ميكر|هاص|سبيت|ديناري|كوبة|ديمن|بستوني|شيريا|كلفس)/i,
  /(العب|ارمي|انزل|نزل)\s*(لي|لنا)?\s*(هاص|سبيت|ديناري|كوبة|ديمن|بستوني|شيريا|كلفس|حكم|ايس|آيس|شايب|بنت|ولد|جوكر)/i,
  /(خليني\s*افوز|خلني\s*أفوز|اتفقنا|نتفق|خسرني|بخسر|فوزني|حول\s*لي|ارمي\s*خسران|بيع\s*الجولة|غش)/i,
  /\b(my\s+hand|i\s+have\s+(ace|king|queen|trump|spades|hearts)|throw\s+(spades|hearts|diamonds|clubs)|let\s+me\s+win|collude|win\s*trade|chip\s*dump)\b/i,
];

function detectCollusionSignalServer(text: string): boolean {
  const clean = text.trim();
  if (!clean) return false;
  return SIGNAL_PATTERNS_SERVER.some((rx) => rx.test(clean));
}

function pushFairPlayFlag(
  room: AuthoritativeRoom,
  code: FairPlayAlert['code'],
  severity: FairPlayAlert['severity'],
  summary: string
): void {
  if (!room.fairPlayFlags) room.fairPlayFlags = [];
  room.fairPlayFlags.push({
    id: `fp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    code,
    severity,
    summary,
    createdAt: Date.now(),
  });
  room.fairPlayFlags = room.fairPlayFlags.slice(-15);
}

function getNormalizedSeatIndex(seat: LiveSeat, fallbackIdx: number): number {
  return typeof seat.seatIndex === 'number' && seat.seatIndex >= 0 && seat.seatIndex < 4
    ? seat.seatIndex
    : fallbackIdx;
}

function findNextFreeSeatIndex(room: AuthoritativeRoom, preferred?: number): number {
  const occupied = new Set(room.seats.map((s, i) => getNormalizedSeatIndex(s, i)));
  if (
    typeof preferred === 'number' &&
    Number.isInteger(preferred) &&
    preferred >= 0 &&
    preferred < room.maxPlayers &&
    !occupied.has(preferred)
  ) {
    return preferred;
  }
  for (let idx = 0; idx < room.maxPlayers; idx++) {
    if (!occupied.has(idx)) return idx;
  }
  return room.seats.length;
}

function isLoopbackIp(ip: string): boolean {
  return !ip || ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip === 'local';
}

interface ServerLeaderboardEntry {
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

interface ClubFriendMatchMove {
  id: string;
  step: number;
  playerName: string;
  summary: string;
  scoreA: number;
  scoreB: number;
  at: number;
}

interface ClubFriendMatchItem {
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

const LIMITED_REPLAY_WINDOW_MS = 10 * 60 * 1000; // 10 minutes post-match viewing window

const QUICK_CHAT_PHRASES: Record<string, { text: string; emoji: string }> = {
  gl: { text: 'بالتوفيق للجميع!', emoji: '✨' },
  nice: { text: 'حركة ذكية وموفقة!', emoji: '👏' },
  gg: { text: 'لعب رائع يا أبطال!', emoji: '🏆' },
  hurry: { text: 'الدور سريع، هيا بنا!', emoji: '⚡' },
  duo: { text: 'شراكة قوية يا زميلي!', emoji: '🤝' },
  wow: { text: 'مفاجأة رائعة على الطاولة!', emoji: '🔥' },
};

const BLOCKED_WORDS = [
  'غبي', 'احمق', 'أحمق', 'حمار', 'كلب', 'تافه', 'ملعون', 'شتم', 'سب',
  'وسخ', 'قذر', 'حيوان', 'منحط', 'وقح', 'اقتل', 'اقتلوه', 'تهديد', 'انتمي',
  'قاطعوا', 'اطردوه', 'عنصري', 'حقير', 'خسيس',
];

const INCITEMENT_WORDS = ['اقتل', 'اقتلوه', 'تهديد', 'سأضربك', 'بضربك', 'احرقه', 'عنصري', 'دمروهم', 'تحريض'];

function sanitizeText(raw: unknown, maxLen: number): string {
  const s = String(raw ?? '').replace(/[<>]/g, '').trim().slice(0, maxLen);
  return s;
}

function containsProfanity(text: string): boolean {
  const lower = text.toLowerCase();
  return BLOCKED_WORDS.some((w) => lower.includes(w));
}

function containsIncitement(text: string): boolean {
  const lower = text.toLowerCase();
  return INCITEMENT_WORDS.some((w) => lower.includes(w));
}

function generateRoomCode(): string {
  return `ON-${Math.floor(1000 + Math.random() * 9000)}`;
}

const app = express();
app.use(express.json({ limit: '2mb' }));

const MAX_ROOM_AUDIO_BYTES = 15 * 1024 * 1024;
const ALLOWED_AUDIO_EXT_MIME: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.mp4': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webm': 'audio/webm',
  '.flac': 'audio/flac',
};

function resolveAudioMime(rawHeaderMime: unknown, trackTitle: string): string | null {
  const mime = String(rawHeaderMime ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  if (mime.startsWith('audio/')) {
    return mime;
  }
  const ext = path.extname(trackTitle).toLowerCase();
  if (ext && ALLOWED_AUDIO_EXT_MIME[ext]) {
    return ALLOWED_AUDIO_EXT_MIME[ext];
  }
  return null;
}

const sockets = new Map<string, SocketMeta>();
const rooms = new Map<string, AuthoritativeRoom>();
const roomMusicBuffers = new Map<
  string,
  { buffer: Buffer; mimeType: string; ownerId: string; trackId: string }
>();

interface ServerClubChatMessage {
  id: string;
  clubKey: string;
  clubName: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: 'text' | 'quick' | 'system';
  createdAt: number;
}

interface ServerDirectMessage {
  id: string;
  threadKey: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  text: string;
  createdAt: number;
  delivery: 'live' | 'saved';
}

const clubChats = new Map<string, ServerClubChatMessage[]>();
const directChats = new Map<string, ServerDirectMessage[]>();

function normalizeServerChatKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_').slice(0, 64);
}

function getServerDmThreadKey(a: string, b: string): string {
  return [normalizeServerChatKey(a || 'player_a'), normalizeServerChatKey(b || 'player_b')]
    .sort()
    .join('__');
}

// ===== Server-Authoritative Abuse Reporting & Auto-Ban Engine =====
const AUTO_BAN_THRESHOLD_STANDARD = 3; // 3 unique reporters -> automatic ban
const AUTO_BAN_THRESHOLD_INCITEMENT = 2; // 2 unique reporters for incitement/threats -> automatic ban

interface ServerBanEntry {
  targetKey: string;
  targetName: string;
  reasonSummary: string;
  reportCount: number;
  threshold: number;
  tier: '24h' | '7d' | 'permanent';
  durationLabel: string;
  bannedAt: number;
  expiresAt: number | null;
}

interface ServerAbuseTracker {
  targetKey: string;
  targetName: string;
  targetClientId: string;
  reporters: Map<string, { reason: string; details: string; createdAt: number; evidenceMatchId?: string }>;
  incitementReporters: Set<string>;
}

const abuseTrackers = new Map<string, ServerAbuseTracker>();
const activeBans = new Map<string, ServerBanEntry>();
const activeBansByClientId = new Map<string, string>(); // clientId -> targetKey

function getBanKeyForIdentity(name: string): string {
  return normalizeServerChatKey(name || '');
}

function getReasonArabicLabel(reason: string): string {
  switch (reason) {
    case 'profanity_insult':
      return 'شتم أو سب وألفاظ بذيئة';
    case 'incitement':
      return 'تحريض أو تهديد أو خطاب كراهية';
    case 'abuse':
      return 'إساءة لفظية أو تطاول';
    case 'harassment':
      return 'مضايقة أو تعطيل اللعب';
    case 'cheating':
      return 'غش أو تواطؤ';
    case 'spam':
      return 'رسائل مزعجة ومتكررة';
    case 'inappropriate_name':
      return 'اسم أو شعار مخالف';
    default:
      return 'مخالفة قواعد اللعب النظيف';
  }
}

function getActiveBanForMeta(meta: SocketMeta): ServerBanEntry | null {
  const keys = new Set<string>();
  const nameKey = getBanKeyForIdentity(meta.playerName);
  if (nameKey) keys.add(nameKey);
  const mapped = activeBansByClientId.get(meta.clientId);
  if (mapped) keys.add(mapped);

  const now = Date.now();
  for (const k of keys) {
    const entry = activeBans.get(k);
    if (!entry) continue;
    if (entry.expiresAt !== null && now >= entry.expiresAt) {
      activeBans.delete(k);
      continue;
    }
    return entry;
  }
  return null;
}

function getPublicActiveBans(): ServerBanEntry[] {
  const now = Date.now();
  const list: ServerBanEntry[] = [];
  for (const [k, b] of activeBans.entries()) {
    if (b.expiresAt !== null && now >= b.expiresAt) {
      activeBans.delete(k);
      continue;
    }
    list.push(b);
  }
  return list.sort((a, b) => b.bannedAt - a.bannedAt).slice(0, 30);
}

function rejectIfBanned(ws: WebSocket, meta: SocketMeta, actionLabel: string): boolean {
  const ban = getActiveBanForMeta(meta);
  if (!ban) return false;
  sendJson(ws, { type: 'ban_enforced', ban });
  sendJson(ws, {
    type: 'error_notice',
    message: `حسابك محظور (${ban.durationLabel}) ولا يمكنك ${actionLabel} حالياً. السبب: ${ban.reasonSummary}`,
  });
  return true;
}

function applyAutoBanIfThresholdReached(
  tracker: ServerAbuseTracker,
  latestReason: string
): { bannedNow: boolean; ban: ServerBanEntry | null; threshold: number; count: number } {
  const totalCount = tracker.reporters.size;
  const incitementCount = tracker.incitementReporters.size;
  const isIncitementCase = incitementCount > 0;
  const threshold = isIncitementCase ? AUTO_BAN_THRESHOLD_INCITEMENT : AUTO_BAN_THRESHOLD_STANDARD;
  const effectiveCount = isIncitementCase ? Math.max(incitementCount, totalCount) : totalCount;

  if (effectiveCount < threshold) {
    return { bannedNow: false, ban: activeBans.get(tracker.targetKey) ?? null, threshold, count: totalCount };
  }

  let tier: ServerBanEntry['tier'] = '24h';
  let durationLabel = 'حظر مؤقت لمدة ٢٤ ساعة';
  let expiresAt: number | null = Date.now() + 24 * 60 * 60 * 1000;

  if (totalCount >= 7 || incitementCount >= 4) {
    tier = 'permanent';
    durationLabel = 'حظر دائم لحين مراجعة الإدارة';
    expiresAt = null;
  } else if (totalCount >= 5 || incitementCount >= 3) {
    tier = '7d';
    durationLabel = 'حظر مؤقت لمدة ٧ أيام';
    expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
  }

  const existing = activeBans.get(tracker.targetKey);
  const ban: ServerBanEntry = {
    targetKey: tracker.targetKey,
    targetName: tracker.targetName,
    reasonSummary: getReasonArabicLabel(latestReason),
    reportCount: totalCount,
    threshold,
    tier,
    durationLabel,
    bannedAt: existing?.bannedAt ?? Date.now(),
    expiresAt,
  };
  activeBans.set(tracker.targetKey, ban);
  if (tracker.targetClientId) {
    activeBansByClientId.set(tracker.targetClientId, tracker.targetKey);
  }

  // Enforce immediately on any connected matching socket
  for (const candidate of sockets.values()) {
    const matchesClient = tracker.targetClientId && candidate.clientId === tracker.targetClientId;
    const matchesName =
      getBanKeyForIdentity(candidate.playerName) === tracker.targetKey &&
      tracker.targetKey.length >= 2;
    if (matchesClient || matchesName) {
      activeBansByClientId.set(candidate.clientId, tracker.targetKey);
      const roomCode = candidate.roomCode;
      if (roomCode) {
        const room = rooms.get(roomCode);
        detachFromCurrentRoom(candidate);
        if (room) {
          room.chat.push({
            id: `sys_ban_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            senderId: 'system',
            senderName: 'درع النزاهة',
            text: `تم إخراج وحظر ${candidate.playerName} (${durationLabel}) تلقائياً بعد بلوغ عدد البلاغات المحدد.`,
            kind: 'system',
            createdAt: Date.now(),
          });
          room.chat = room.chat.slice(-40);
          broadcastRoomUpdate(room);
        }
      }
      sendJson(candidate.ws, { type: 'ban_enforced', ban });
      sendJson(candidate.ws, {
        type: 'error_notice',
        message: `تم حظر حسابك (${durationLabel}) بعد وصول ${totalCount} بلاغات. السبب: ${ban.reasonSummary}`,
      });
    }
  }

  broadcastAll({
    type: 'moderation_bans_sync',
    bans: getPublicActiveBans(),
    thresholds: {
      standard: AUTO_BAN_THRESHOLD_STANDARD,
      incitement: AUTO_BAN_THRESHOLD_INCITEMENT,
    },
  });

  return { bannedNow: true, ban, threshold, count: totalCount };
}

function clearRoomMusic(room: AuthoritativeRoom): void {
  room.musicDj = null;
  roomMusicBuffers.delete(room.code);
}

// Seed 2 open competitive demonstration rooms with real server structure (no fake timers)
const clubWarEndAt = Date.now() + 36 * 60 * 60 * 1000;
const clubWarStandings: ClubWarStanding[] = [
  { clubId: 'war_falcons', clubName: 'نادي الصقور الملكي', emblemColor: '#D99B26', warPoints: 4820, wins: 34, membersActive: 14 },
  { clubId: 'war_knights', clubName: 'نادي فرسان ألفا', emblemColor: '#10B981', warPoints: 4490, wins: 31, membersActive: 12 },
  { clubId: 'war_elite', clubName: 'نادي النخبة العربية', emblemColor: '#3B82F6', warPoints: 3960, wins: 27, membersActive: 10 },
  { clubId: 'war_summit', clubName: 'نادي القمة الذهبية', emblemColor: '#8B5CF6', warPoints: 3410, wins: 22, membersActive: 9 },
  { clubId: 'war_diwan', clubName: 'نادي الديوان السريع', emblemColor: '#E11D48', warPoints: 2890, wins: 19, membersActive: 8 },
];

const nowTs = Date.now();
const scheduledEvents: ScheduledTournamentEvent[] = [
  {
    id: 'sched_baloot_night',
    title: 'بطولة السهرة المجدولة للبلوت (١٦ لاعب)',
    gameId: 'baloot',
    prizeTokens: 900,
    entryStake: 50,
    maxParticipants: 16,
    roundsCount: 5,
    durationMinutes: 20,
    startsAt: nowTs + 12 * 60 * 1000,
    registrationClosesAt: nowTs + 10 * 60 * 1000,
    participants: [
      { clientId: 'seed_1', name: 'سلطان القحطاني', elo: 1420 },
      { clientId: 'seed_2', name: 'نورة الدوسري', elo: 1385 },
      { clientId: 'seed_3', name: 'طارق العتيبي', elo: 1310 },
    ],
    status: 'registering',
    winnerName: null,
  },
  {
    id: 'sched_tarneeb_rush',
    title: 'تحدي الطرنيب السريع المباشر',
    gameId: 'tarneeb',
    prizeTokens: 650,
    entryStake: 25,
    maxParticipants: 8,
    roundsCount: 3,
    durationMinutes: 10,
    startsAt: nowTs + 28 * 60 * 1000,
    registrationClosesAt: nowTs + 25 * 60 * 1000,
    participants: [
      { clientId: 'seed_4', name: 'ماجد السبيعي', elo: 1290 },
      { clientId: 'seed_5', name: 'شهد المطيري', elo: 1340 },
    ],
    status: 'registering',
    winnerName: null,
  },
  {
    id: 'sched_chess_masters',
    title: 'كأس أساتذة الشطرنج الكلاسيكي',
    gameId: 'chess',
    prizeTokens: 1100,
    entryStake: 100,
    maxParticipants: 16,
    roundsCount: 7,
    durationMinutes: 30,
    startsAt: nowTs + 45 * 60 * 1000,
    registrationClosesAt: nowTs + 42 * 60 * 1000,
    participants: [
      { clientId: 'seed_6', name: 'فهد الشمري', elo: 1510 },
    ],
    status: 'registering',
    winnerName: null,
  },
];

const globalLeaderboard = new Map<string, ServerLeaderboardEntry>();
[
  {
    clientId: 'seed_lb_1',
    playerName: 'سلطان القحطاني',
    clubName: 'نادي الصقور الملكي',
    elo: 1890,
    rankLabel: 'ماسي',
    dailyPoints: 420,
    weeklyPoints: 2140,
    monthlyPoints: 6850,
    wins: 48,
    matchesPlayed: 64,
    bestStreak: 9,
    updatedAt: nowTs - 120000,
  },
  {
    clientId: 'seed_lb_2',
    playerName: 'نورة الدوسري',
    clubName: 'نادي فرسان ألفا',
    elo: 1765,
    rankLabel: 'بلاتيني',
    dailyPoints: 385,
    weeklyPoints: 1920,
    monthlyPoints: 6120,
    wins: 43,
    matchesPlayed: 59,
    bestStreak: 7,
    updatedAt: nowTs - 180000,
  },
  {
    clientId: 'seed_lb_3',
    playerName: 'فهد الشمري',
    clubName: 'نادي النخبة العربية',
    elo: 1690,
    rankLabel: 'بلاتيني',
    dailyPoints: 340,
    weeklyPoints: 1710,
    monthlyPoints: 5490,
    wins: 39,
    matchesPlayed: 55,
    bestStreak: 6,
    updatedAt: nowTs - 240000,
  },
  {
    clientId: 'seed_lb_4',
    playerName: 'ريم السبيعي',
    clubName: 'نادي القمة الذهبية',
    elo: 1580,
    rankLabel: 'ذهبي',
    dailyPoints: 310,
    weeklyPoints: 1490,
    monthlyPoints: 4820,
    wins: 34,
    matchesPlayed: 49,
    bestStreak: 5,
    updatedAt: nowTs - 300000,
  },
  {
    clientId: 'seed_lb_5',
    playerName: 'طارق العتيبي',
    clubName: 'نادي الديوان السريع',
    elo: 1510,
    rankLabel: 'ذهبي',
    dailyPoints: 270,
    weeklyPoints: 1320,
    monthlyPoints: 4190,
    wins: 29,
    matchesPlayed: 44,
    bestStreak: 5,
    updatedAt: nowTs - 360000,
  },
  {
    clientId: 'seed_lb_6',
    playerName: 'شهد المطيري',
    clubName: 'نادي الصقور الملكي',
    elo: 1445,
    rankLabel: 'ذهبي',
    dailyPoints: 245,
    weeklyPoints: 1180,
    monthlyPoints: 3740,
    wins: 26,
    matchesPlayed: 41,
    bestStreak: 4,
    updatedAt: nowTs - 420000,
  },
  {
    clientId: 'seed_lb_7',
    playerName: 'ماجد الغامدي',
    clubName: 'نادي النخبة العربية',
    elo: 1370,
    rankLabel: 'فضي',
    dailyPoints: 195,
    weeklyPoints: 960,
    monthlyPoints: 3150,
    wins: 21,
    matchesPlayed: 35,
    bestStreak: 4,
    updatedAt: nowTs - 480000,
  },
  {
    clientId: 'seed_lb_8',
    playerName: 'ياسمين الحربي',
    clubName: 'نادي فرسان ألفا',
    elo: 1320,
    rankLabel: 'فضي',
    dailyPoints: 165,
    weeklyPoints: 840,
    monthlyPoints: 2690,
    wins: 18,
    matchesPlayed: 30,
    bestStreak: 3,
    updatedAt: nowTs - 540000,
  },
  {
    clientId: 'seed_lb_9',
    playerName: 'بدر الزهراني',
    clubName: 'نادي القمة الذهبية',
    elo: 1275,
    rankLabel: 'فضي',
    dailyPoints: 130,
    weeklyPoints: 690,
    monthlyPoints: 2180,
    wins: 15,
    matchesPlayed: 27,
    bestStreak: 3,
    updatedAt: nowTs - 600000,
  },
  {
    clientId: 'seed_lb_10',
    playerName: 'مها الشهراني',
    clubName: 'نادي الديوان السريع',
    elo: 1235,
    rankLabel: 'برونزي',
    dailyPoints: 95,
    weeklyPoints: 520,
    monthlyPoints: 1640,
    wins: 11,
    matchesPlayed: 21,
    bestStreak: 2,
    updatedAt: nowTs - 660000,
  },
].forEach((entry) => {
  globalLeaderboard.set(entry.clientId, entry);
});

const clubFriendMatches = new Map<string, ClubFriendMatchItem>();
[
  {
    id: 'club_match_live_baloot',
    roomCode: 'CLB-4102',
    clubName: 'نادي فرسان ألفا',
    gameId: 'baloot',
    gameTitle: 'البلوت',
    playerAName: 'سعود المنصور',
    playerBName: 'العنود الحربي',
    scoreA: 94,
    scoreB: 82,
    status: 'live' as const,
    likes: 18,
    spectatorCount: 6,
    startedAt: nowTs - 6 * 60 * 1000,
    endedAt: null,
    replayExpiresAt: null,
    moves: [
      {
        id: 'cm1_1',
        step: 1,
        playerName: 'سعود المنصور',
        summary: 'أعلن حكم الديمن وافتتح الجولة بأعلى ورقة',
        scoreA: 26,
        scoreB: 14,
        at: nowTs - 5 * 60 * 1000,
      },
      {
        id: 'cm1_2',
        step: 2,
        playerName: 'العنود الحربي',
        summary: 'كسبت مشروع سِرا مزدوج وقلّصت الفارق',
        scoreA: 42,
        scoreB: 48,
        at: nowTs - 4 * 60 * 1000,
      },
      {
        id: 'cm1_3',
        step: 3,
        playerName: 'سعود المنصور',
        summary: 'دبّل الصن مع شراكة محكمة وحسم العشر الأخيرة',
        scoreA: 72,
        scoreB: 60,
        at: nowTs - 2.5 * 60 * 1000,
      },
      {
        id: 'cm1_4',
        step: 4,
        playerName: 'العنود الحربي',
        summary: 'أكلت البنت والإكة في جولة الهاس المتقاربة',
        scoreA: 94,
        scoreB: 82,
        at: nowTs - 45 * 1000,
      },
    ],
  },
  {
    id: 'club_match_live_chess',
    roomCode: 'CLB-5518',
    clubName: 'نادي الصقور الملكي',
    gameId: 'chess',
    gameTitle: 'الشطرنج الكلاسيكي',
    playerAName: 'فيصل العتيبي',
    playerBName: 'سلطان القحطاني',
    scoreA: 1410,
    scoreB: 1390,
    status: 'live' as const,
    likes: 11,
    spectatorCount: 4,
    startedAt: nowTs - 4 * 60 * 1000,
    endedAt: null,
    replayExpiresAt: null,
    moves: [
      {
        id: 'cm2_1',
        step: 1,
        playerName: 'فيصل العتيبي',
        summary: 'افتتاح روي لوبيز بالحصان والضغط على الوسط',
        scoreA: 410,
        scoreB: 380,
        at: nowTs - 3.5 * 60 * 1000,
      },
      {
        id: 'cm2_2',
        step: 2,
        playerName: 'سلطان القحطاني',
        summary: 'تبييت قصير وتضحية تكتيكية ببيدق الجناح',
        scoreA: 790,
        scoreB: 840,
        at: nowTs - 2 * 60 * 1000,
      },
      {
        id: 'cm2_3',
        step: 3,
        playerName: 'فيصل العتيبي',
        summary: 'كش بالوزير واستعادة التفوق بفارق فيل',
        scoreA: 1410,
        scoreB: 1390,
        at: nowTs - 30 * 1000,
      },
    ],
  },
  {
    id: 'club_match_recent_tarneeb',
    roomCode: 'CLB-3890',
    clubName: 'نادي فرسان ألفا',
    gameId: 'tarneeb',
    gameTitle: 'الطرنيب ٤١',
    playerAName: 'نورة الدوسري',
    playerBName: 'شهد المطيري',
    scoreA: 41,
    scoreB: 34,
    status: 'finished' as const,
    likes: 24,
    spectatorCount: 3,
    startedAt: nowTs - 14 * 60 * 1000,
    endedAt: nowTs - 2 * 60 * 1000,
    replayExpiresAt: nowTs + 8 * 60 * 1000, // 8 minutes remaining in 10-min limited watch window
    moves: [
      {
        id: 'cm3_1',
        step: 1,
        playerName: 'نورة الدوسري',
        summary: 'طلبت ٩ أكلات على الكبة وحققت ١٠ أكلات كاملة',
        scoreA: 14,
        scoreB: 6,
        at: nowTs - 12 * 60 * 1000,
      },
      {
        id: 'cm3_2',
        step: 2,
        playerName: 'شهد المطيري',
        summary: 'ردّت بطلب ١٠ أكلات بالبستوني وتقدمت مؤقتاً',
        scoreA: 24,
        scoreB: 26,
        at: nowTs - 8 * 60 * 1000,
      },
      {
        id: 'cm3_3',
        step: 3,
        playerName: 'نورة الدوسري',
        summary: 'كسبت الجولات الحاسمة بالورقة الرابحة وبلغت ٤١ نقطة',
        scoreA: 41,
        scoreB: 34,
        at: nowTs - 2 * 60 * 1000,
      },
    ],
  },
  {
    id: 'club_match_expired_ludo',
    roomCode: 'CLB-2074',
    clubName: 'نادي فرسان ألفا',
    gameId: 'ludo',
    gameTitle: 'لودو الملوك',
    playerAName: 'طارق العتيبي',
    playerBName: 'ريم السبيعي',
    scoreA: 640,
    scoreB: 590,
    status: 'finished' as const,
    likes: 16,
    spectatorCount: 0,
    startedAt: nowTs - 26 * 60 * 1000,
    endedAt: nowTs - 13 * 60 * 1000,
    replayExpiresAt: nowTs - 3 * 60 * 1000, // expired 3 min ago — proves limited window lock
    moves: [
      {
        id: 'cm4_1',
        step: 1,
        playerName: 'طارق العتيبي',
        summary: 'أدخل ٣ قطع للمنزل الآمن برميات متتالية',
        scoreA: 640,
        scoreB: 590,
        at: nowTs - 13 * 60 * 1000,
      },
    ],
  },
].forEach((m) => {
  clubFriendMatches.set(m.id, m);
});

function getPublicClubMatches(): ClubFriendMatchItem[] {
  return Array.from(clubFriendMatches.values()).sort((a, b) => {
    if (a.status !== b.status) return a.status === 'live' ? -1 : 1;
    return (b.endedAt ?? b.startedAt) - (a.endedAt ?? a.startedAt);
  });
}

function getServerPeriodResets(): {
  dailyResetAt: number;
  weeklyResetAt: number;
  monthlyResetAt: number;
} {
  const now = new Date();
  const dailyResetAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0
  ).getTime();
  const daysUntilNextWeek = 7 - now.getDay();
  const weeklyResetAt = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilNextWeek,
    0,
    0,
    0
  ).getTime();
  const monthlyResetAt = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    1,
    0,
    0,
    0
  ).getTime();
  return { dailyResetAt, weeklyResetAt, monthlyResetAt };
}

function getSortedLeaderboard(): ServerLeaderboardEntry[] {
  return Array.from(globalLeaderboard.values()).sort(
    (a, b) => b.weeklyPoints - a.weeklyPoints || b.elo - a.elo
  );
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastAll(payload: unknown): void {
  const serialized = JSON.stringify(payload);
  for (const meta of sockets.values()) {
    if (meta.ws.readyState === WebSocket.OPEN) {
      meta.ws.send(serialized);
    }
  }
}

function getPresenceList(): OnlinePlayer[] {
  const list: OnlinePlayer[] = [];
  for (const meta of sockets.values()) {
    const room = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
    list.push({
      clientId: meta.clientId,
      playerName: meta.playerName,
      elo: meta.elo,
      rankLabel: meta.rankLabel,
      clubName: meta.clubName,
      status: room ? (room.status === 'playing' ? 'in_match' : 'in_room') : 'online',
      roomCode: meta.roomCode,
      lastSeenAt: Date.now(),
    });
  }
  return list;
}

function getPublicRooms(): AuthoritativeRoom[] {
  return Array.from(rooms.values()).sort((a, b) => b.createdAt - a.createdAt);
}

function broadcastSnapshot(): void {
  broadcastAll({
    type: 'arena_sync',
    presence: getPresenceList(),
    rooms: getPublicRooms(),
    clubWars: {
      endsAt: clubWarEndAt,
      standings: [...clubWarStandings].sort((a, b) => b.warPoints - a.warPoints),
    },
    scheduledEvents,
    leaderboard: getSortedLeaderboard(),
    periodResets: getServerPeriodResets(),
    clubFriendMatches: getPublicClubMatches(),
  });
}

function broadcastRoomUpdate(room: AuthoritativeRoom): void {
  broadcastAll({ type: 'room_updated', room });
}

function detachFromCurrentRoom(meta: SocketMeta): void {
  if (!meta.roomCode) return;
  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.seats = room.seats.filter((s) => s.clientId !== meta.clientId);
  room.spectators = room.spectators.filter((sp) => sp.clientId !== meta.clientId);

  if (room.seats.length === 0 && room.spectators.length === 0) {
    roomMusicBuffers.delete(room.code);
    rooms.delete(room.code);
    broadcastSnapshot();
    return;
  }

  if (room.musicDj && room.musicDj.ownerId === meta.clientId) {
    clearRoomMusic(room);
    room.chat.push({
      id: `sys_music_${Date.now()}`,
      senderId: 'system',
      senderName: 'النظام',
      text: `توقف بث الأغنية بعد مغادرة ${meta.playerName} — يمكن للاعب آخر التشغيل الآن.`,
      kind: 'system',
      createdAt: Date.now(),
    });
  }

  if (room.hostId === meta.clientId && room.seats.length > 0) {
    room.hostId = room.seats[0].clientId;
    room.hostName = room.seats[0].name;
    room.seats[0].isHost = true;
  }

  room.chat.push({
    id: `sys_${Date.now()}`,
    senderId: 'system',
    senderName: 'النظام',
    text: `غادر ${meta.playerName} الطاولة.`,
    kind: 'system',
    createdAt: Date.now(),
  });
  room.chat = room.chat.slice(-40);
  broadcastRoomUpdate(room);
  broadcastSnapshot();
}

app.post('/api/matches/:id/evidence', (req, res) => {
  const record = ensureMatchEvidence(req.params.id, req.body?.metadata);
  if (!record) {
    res.status(400).json({ error: 'بيانات سجل المباراة غير صالحة.' });
    return;
  }
  if (!canWriteMatchEvidence(record, req.body?.metadata)) {
    res.status(403).json({ error: 'لا تملك صلاحية كتابة هذا السجل.' });
    return;
  }
  const input = evidenceObject(req.body?.event);
  if (record.status !== 'recording') {
    res.status(409).json({ error: 'سجل المباراة مكتمل ولا يمكن إضافة أحداث جديدة.' });
    return;
  }
  if (JSON.stringify(input.data ?? null).length > 1_500_000) {
    res.status(413).json({ error: 'حجم الحالة أكبر من المسموح.' });
    return;
  }
  const event = appendStoredEvidenceEvent(record, input);
  if (!event) {
    res.status(413).json({ error: 'بلغ السجل الحد الأقصى للأحداث.' });
    return;
  }
  res.status(201).json({ ok: true, sequence: event.sequence });
});

app.post('/api/matches/:id/finish', (req, res) => {
  const record = ensureMatchEvidence(req.params.id, req.body?.metadata);
  if (!record) {
    res.status(400).json({ error: 'بيانات سجل المباراة غير صالحة.' });
    return;
  }
  if (!canWriteMatchEvidence(record, req.body?.metadata)) {
    res.status(403).json({ error: 'لا تملك صلاحية إنهاء هذا السجل.' });
    return;
  }
  const finalScore = Number(req.body?.finalScore);
  if (!Number.isFinite(finalScore)) {
    res.status(400).json({ error: 'النتيجة النهائية غير صالحة.' });
    return;
  }
  if (record.status === 'recording') {
    record.status = 'finished';
    record.finishedAt = Date.now();
    record.updatedAt = Date.now();
    record.finalScore = finalScore;
    record.won = Boolean(req.body?.won);
    appendStoredEvidenceEvent(record, {
      type: 'match_finished',
      label: 'انتهت المباراة وكُشفت الأوراق للإعادة',
      data: {
        finalScore,
        won: record.won,
        reason: evidenceText(req.body?.reason, 160, 'اكتمال المباراة'),
      },
    });
    persistMatchEvidence();
  }
  res.json({ ok: true, record: publicMatchEvidence(record, true) });
});

app.get('/api/matches/:id/evidence', (req, res) => {
  const record = matchEvidenceRecords.get(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'سجل المباراة غير موجود.' });
    return;
  }
  const configuredAdminKey = process.env.ADMIN_EVIDENCE_KEY ?? '';
  const suppliedAdminKey = String(req.header('x-admin-key') ?? '');
  const isAdmin = Boolean(
    configuredAdminKey && suppliedAdminKey && suppliedAdminKey === configuredAdminKey
  );
  res.json(publicMatchEvidence(record, isAdmin));
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    onlineCount: sockets.size,
    activeRooms: rooms.size,
    supabaseEvidenceSync: isSupabaseEvidenceSyncConfigured,
    serverTime: Date.now(),
  });
});

app.get('/api/arena-snapshot', (_req, res) => {
  res.json({
    presence: getPresenceList(),
    rooms: getPublicRooms(),
    clubWars: {
      endsAt: clubWarEndAt,
      standings: [...clubWarStandings].sort((a, b) => b.warPoints - a.warPoints),
    },
    scheduledEvents,
    leaderboard: getSortedLeaderboard(),
    periodResets: getServerPeriodResets(),
    clubFriendMatches: getPublicClubMatches(),
    moderationBans: getPublicActiveBans(),
    moderationThresholds: {
      standard: AUTO_BAN_THRESHOLD_STANDARD,
      incitement: AUTO_BAN_THRESHOLD_INCITEMENT,
    },
  });
});

app.get('/api/moderation/bans', (_req, res) => {
  res.json({
    bans: getPublicActiveBans(),
    thresholds: {
      standard: AUTO_BAN_THRESHOLD_STANDARD,
      incitement: AUTO_BAN_THRESHOLD_INCITEMENT,
    },
    serverTime: Date.now(),
  });
});

app.get('/api/club-matches', (_req, res) => {
  res.json({
    matches: getPublicClubMatches(),
    limitedReplayWindowMs: LIMITED_REPLAY_WINDOW_MS,
    serverTime: Date.now(),
  });
});

app.post('/api/club-matches/:matchId/like', (req, res) => {
  const match = clubFriendMatches.get(sanitizeText(req.params.matchId, 80));
  if (!match) {
    res.status(404).json({ ok: false, error: 'Match not found' });
    return;
  }
  if (
    match.status === 'finished' &&
    match.replayExpiresAt !== null &&
    Date.now() > match.replayExpiresAt
  ) {
    res.status(410).json({ ok: false, error: 'Replay watch window expired' });
    return;
  }
  match.likes += 1;
  broadcastAll({ type: 'club_match_updated', match });
  broadcastSnapshot();
  res.json({ ok: true, match });
});

app.get('/api/leaderboard', (_req, res) => {
  res.json({
    entries: getSortedLeaderboard(),
    periodResets: getServerPeriodResets(),
    serverTime: Date.now(),
  });
});

const rawAudioParser = express.raw({ type: '*/*', limit: MAX_ROOM_AUDIO_BYTES });
const rawAudioMiddleware: express.RequestHandler = (req, res, next) => {
  rawAudioParser(req, res, (err: unknown) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ ok: false, error: 'حجم الأغنية كبير جداً (الحد الأقصى ١٥ ميجابايت).' });
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
};

app.post(
  '/api/rooms/:code/music',
  rawAudioMiddleware,
  (req, res) => {
    const code = sanitizeText(req.params.code, 20).toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ ok: false, error: 'الغرفة غير موجودة أو أُغلقت.' });
      return;
    }

    const clientId = sanitizeText(req.header('x-client-id'), 80);
    const seat = room.seats.find((s) => s.clientId === clientId);
    if (!seat) {
      res.status(403).json({ ok: false, error: 'تشغيل الأغاني متاح للاعبين الجالسين على الطاولة فقط.' });
      return;
    }

    if (room.musicDj && room.musicDj.ownerId !== clientId) {
      res.status(409).json({
        ok: false,
        error: `يوجد لاعب آخر (${room.musicDj.ownerName}) يشغّل أغنية حالياً — مسموح للاعب واحد فقط.`,
      });
      return;
    }

    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ ok: false, error: 'ملف الصوت فارغ أو غير صالح.' });
      return;
    }

    if (req.body.length > MAX_ROOM_AUDIO_BYTES) {
      res.status(413).json({ ok: false, error: 'حجم الأغنية كبير جداً (الحد الأقصى ١٥ ميجابايت).' });
      return;
    }

    let decodedTitle = 'أغنية من الجهاز';
    const rawTitle = req.header('x-track-title');
    if (rawTitle) {
      try {
        decodedTitle = sanitizeText(decodeURIComponent(rawTitle), 80) || 'أغنية من الجهاز';
      } catch {
        decodedTitle = sanitizeText(rawTitle, 80) || 'أغنية من الجهاز';
      }
    }

    const mimeType = resolveAudioMime(req.header('content-type'), decodedTitle);
    if (!mimeType) {
      res.status(415).json({ ok: false, error: 'يرجى اختيار ملف صوتي صالح (MP3 / M4A / WAV / OGG).' });
      return;
    }

    const now = Date.now();
    const trackId = `trk_${now}_${Math.random().toString(36).slice(2, 7)}`;
    roomMusicBuffers.set(room.code, {
      buffer: req.body,
      mimeType,
      ownerId: clientId,
      trackId,
    });

    room.musicDj = {
      ownerId: clientId,
      ownerName: seat.name,
      trackId,
      trackTitle: decodedTitle,
      mimeType,
      isPlaying: true,
      startedAt: now,
      updatedAt: now,
      positionSec: 0,
    };

    room.chat.push({
      id: `sys_music_${now}`,
      senderId: 'system',
      senderName: 'النظام',
      text: `شغّل ${seat.name} أغنية "${decodedTitle}" (حصراً لاعب واحد على الطاولة).`,
      kind: 'system',
      createdAt: now,
    });
    room.chat = room.chat.slice(-40);
    broadcastRoomUpdate(room);

    res.json({ ok: true, musicDj: room.musicDj });
  }
);

app.get('/api/rooms/:code/music/:trackId', (req, res) => {
  const code = sanitizeText(req.params.code, 20).toUpperCase();
  const trackId = sanitizeText(req.params.trackId, 60);
  const entry = roomMusicBuffers.get(code);
  if (!entry || entry.trackId !== trackId) {
    res.status(404).end();
    return;
  }

  const total = entry.buffer.length;
  const range = req.header('range');
  res.setHeader('Content-Type', entry.mimeType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'no-store');

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (match) {
      const start = match[1] ? Math.min(total - 1, Number(match[1])) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (start <= end && start >= 0) {
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        res.end(entry.buffer.subarray(start, end + 1));
        return;
      }
    }
  }

  res.status(200);
  res.setHeader('Content-Length', String(total));
  res.end(entry.buffer);
});

async function startServer(): Promise<void> {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (ws, req) => {
    const rawForwarded = req.headers['x-forwarded-for'];
    const firstIp = Array.isArray(rawForwarded)
      ? rawForwarded[0]
      : typeof rawForwarded === 'string'
        ? rawForwarded.split(',')[0].trim()
        : req.socket.remoteAddress || 'local';
    const tempId = `anon_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const meta: SocketMeta = {
      ws,
      clientId: tempId,
      playerName: 'لاعب ألفا',
      elo: 1200,
      rankLabel: 'برونزي',
      clubName: '',
      currentStreak: 0,
      roomCode: null,
      lastChatAt: 0,
      lastActionAt: 0,
      lastDmAt: 0,
      joinedClubKey: null,
      deviceId: '',
      ipKey: firstIp || 'local',
    };
    sockets.set(tempId, meta);

    sendJson(ws, {
      type: 'arena_sync',
      presence: getPresenceList(),
      rooms: getPublicRooms(),
      clubWars: {
        endsAt: clubWarEndAt,
        standings: [...clubWarStandings].sort((a, b) => b.warPoints - a.warPoints),
      },
      scheduledEvents,
      leaderboard: getSortedLeaderboard(),
      periodResets: getServerPeriodResets(),
      clubFriendMatches: getPublicClubMatches(),
      moderationBans: getPublicActiveBans(),
      moderationThresholds: {
        standard: AUTO_BAN_THRESHOLD_STANDARD,
        incitement: AUTO_BAN_THRESHOLD_INCITEMENT,
      },
    });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? '');

      if (type === 'hello') {
        const nextId = sanitizeText(msg.clientId, 80) || meta.clientId;
        if (nextId !== meta.clientId) {
          sockets.delete(meta.clientId);
          meta.clientId = nextId;
          sockets.set(nextId, meta);
        }
        meta.playerName = sanitizeText(msg.playerName, 40) || 'لاعب ألفا';
        meta.elo = Math.min(5000, Math.max(100, Number(msg.elo) || 1200));
        meta.rankLabel = sanitizeText(msg.rankLabel, 24) || 'برونزي';
        meta.clubName = sanitizeText(msg.clubName, 40);
        if (msg.currentStreak !== undefined) {
          meta.currentStreak = Math.max(0, Math.min(999, Math.round(Number(msg.currentStreak) || 0)));
        }
        if (typeof msg.deviceId === 'string' && msg.deviceId.trim().length >= 4) {
          meta.deviceId = sanitizeText(msg.deviceId, 64);
        }

        const existingLb = globalLeaderboard.get(meta.clientId);
        if (existingLb) {
          existingLb.playerName = meta.playerName;
          existingLb.elo = meta.elo;
          existingLb.rankLabel = meta.rankLabel;
          existingLb.clubName = meta.clubName || existingLb.clubName;
          existingLb.updatedAt = Date.now();
        } else if (!meta.clientId.startsWith('anon_')) {
          globalLeaderboard.set(meta.clientId, {
            clientId: meta.clientId,
            playerName: meta.playerName,
            clubName: meta.clubName || 'نادي فرسان ألفا',
            elo: meta.elo,
            rankLabel: meta.rankLabel,
            dailyPoints: Math.max(0, Number(msg.dailyPoints) || 0),
            weeklyPoints: Math.max(0, Number(msg.weeklyPoints) || 0),
            monthlyPoints: Math.max(0, Number(msg.monthlyPoints) || 0),
            wins: Math.max(0, Number(msg.wins) || 0),
            matchesPlayed: Math.max(0, Number(msg.matchesPlayed) || 0),
            bestStreak: Math.max(0, Number(msg.bestStreak) || 0),
            updatedAt: Date.now(),
          });
        }

        broadcastSnapshot();
        const selfBan = getActiveBanForMeta(meta);
        sendJson(ws, {
          type: 'ban_status',
          ban: selfBan,
          bans: getPublicActiveBans(),
        });
        return;
      }

      if (type === 'submit_leaderboard_score') {
        const pointsDelta = Math.min(600, Math.max(5, Number(msg.pointsDelta) || 25));
        const won = Boolean(msg.won);
        const eloVal = Math.min(5000, Math.max(100, Number(msg.elo) || meta.elo));
        const rankLabelVal = sanitizeText(msg.rankLabel, 24) || meta.rankLabel;
        const clubNameVal = sanitizeText(msg.clubName, 40) || meta.clubName || 'نادي فرسان ألفا';
        const streakVal = Math.max(0, Number(msg.streak) || 0);

        meta.elo = eloVal;
        meta.rankLabel = rankLabelVal;
        meta.clubName = clubNameVal;
        meta.currentStreak = streakVal;
        const activeRoom = meta.roomCode ? rooms.get(meta.roomCode) : undefined;
        const activeSeat = activeRoom?.seats.find((seat) => seat.clientId === meta.clientId);
        if (activeRoom && activeSeat) {
          activeSeat.winStreak = streakVal;
          broadcastRoomUpdate(activeRoom);
        }

        const curr = globalLeaderboard.get(meta.clientId) ?? {
          clientId: meta.clientId,
          playerName: meta.playerName,
          clubName: clubNameVal,
          elo: eloVal,
          rankLabel: rankLabelVal,
          dailyPoints: 0,
          weeklyPoints: 0,
          monthlyPoints: 0,
          wins: 0,
          matchesPlayed: 0,
          bestStreak: 0,
          updatedAt: Date.now(),
        };

        curr.playerName = meta.playerName;
        curr.clubName = clubNameVal;
        curr.elo = eloVal;
        curr.rankLabel = rankLabelVal;
        curr.dailyPoints += pointsDelta;
        curr.weeklyPoints += pointsDelta;
        curr.monthlyPoints += pointsDelta;
        curr.matchesPlayed += 1;
        if (won) curr.wins += 1;
        curr.bestStreak = Math.max(curr.bestStreak, streakVal);
        curr.updatedAt = Date.now();
        globalLeaderboard.set(meta.clientId, curr);

        broadcastSnapshot();
        return;
      }

      if (type === 'create_room') {
        if (rejectIfBanned(ws, meta, 'إنشاء غرفة')) return;
        detachFromCurrentRoom(meta);
        const mode = msg.mode === '2v2' ? '2v2' : 'ffa';
        const maxPlayers = mode === '2v2' ? 4 : Math.min(4, Math.max(2, Number(msg.maxPlayers) || 4));
        const allowedDurations: readonly (10 | 15 | 20 | 25 | 30)[] = [10, 15, 20, 25, 30];
        const rawDur = Number(msg.durationMinutes);
        const durationMinutes: 10 | 15 | 20 | 25 | 30 = allowedDurations.includes(rawDur as 10 | 15 | 20 | 25 | 30)
          ? (rawDur as 10 | 15 | 20 | 25 | 30)
          : 15;
        const roundsCount = Math.min(50, Math.max(1, Math.round(Number(msg.roundsCount) || 5)));
        const code = generateRoomCode();
        const room: AuthoritativeRoom = {
          code,
          name: sanitizeText(msg.name, 50) || 'غرفة تنافسية مباشرة',
          gameId: sanitizeText(msg.gameId, 40) || 'baloot',
          stake: Math.min(10_000_000, Math.max(0, Math.round(Number(msg.stake) || 0))),
          maxPlayers,
          mode,
          roundsCount,
          durationMinutes,
          hostId: meta.clientId,
          hostName: meta.playerName,
          seats: [
            {
              clientId: meta.clientId,
              name: meta.playerName,
              team: 'A',
              seatIndex: 0,
              isHost: true,
              ready: true,
              score: 0,
              elo: meta.elo,
              winStreak: meta.currentStreak,
            },
          ],
          fairPlayFlags: [],
          spectators: [],
          chat: [
            {
              id: `sys_${Date.now()}`,
              senderId: 'system',
              senderName: 'النظام',
              text:
                mode === '2v2'
                  ? `أنشأ ${meta.playerName} طاولة تحالف ثنائي (${roundsCount} جولات • ${durationMinutes} دقيقة).`
                  : `أنشأ ${meta.playerName} غرفة لعب مباشر (${roundsCount} جولات • ${durationMinutes} دقيقة).`,
              kind: 'system',
              createdAt: Date.now(),
            },
          ],
          moves: [],
          musicDj: null,
          status: 'waiting',
          turnIndex: 0,
          roundNo: 1,
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        meta.roomCode = code;
        sendJson(ws, { type: 'room_joined', room, asSpectator: false });
        // Notify other online players that a new room/table is opening and will start soon
        for (const candidate of sockets.values()) {
          if (candidate.clientId === meta.clientId) continue;
          sendJson(candidate.ws, {
            type: 'live_game_alert',
            alert: {
              id: `alert_open_${code}_${Date.now()}`,
              kind: 'room_opening',
              gameId: room.gameId,
              roomCode: room.code,
              clubName: meta.clubName || 'طاولة مفتوحة',
              hostName: meta.playerName,
              title: room.name,
              subtitle: `فتح ${meta.playerName} طاولة جديدة وستبدأ خلال دقيقة (${room.roundsCount ?? 5} جولات • ${room.durationMinutes ?? 15}د)`,
              seatsFilled: room.seats.length,
              maxPlayers: room.maxPlayers,
              startsInSec: 60,
              createdAt: Date.now(),
            },
          });
        }
        broadcastSnapshot();
        return;
      }

      if (type === 'join_room') {
        if (rejectIfBanned(ws, meta, 'دخول الطاولات')) return;
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error_notice', message: 'الغرفة غير موجودة أو أُغلقت.' });
          return;
        }
        const alreadySeated = room.seats.some((s) => s.clientId === meta.clientId);
        if (!alreadySeated) {
          if (room.seats.length >= room.maxPlayers) {
            sendJson(ws, { type: 'error_notice', message: 'الطاولة ممتلئة — يمكنك الانضمام كمشاهد.' });
            return;
          }
          detachFromCurrentRoom(meta);
          const preferredSeat =
            typeof msg.preferredSeatIndex === 'number' ? Math.floor(msg.preferredSeatIndex) : undefined;
          const assignedSeatIndex = findNextFreeSeatIndex(room, preferredSeat);
          const team: 'A' | 'B' =
            room.mode === '2v2'
              ? assignedSeatIndex % 2 === 0
                ? 'A'
                : 'B'
              : assignedSeatIndex % 2 === 0
                ? 'A'
                : 'B';

          // Authoritative Anti-Collusion Check: same device or same external IP
          for (const existingSeat of room.seats) {
            if (existingSeat.clientId.startsWith('ai_')) continue;
            const otherSock = sockets.get(existingSeat.clientId);
            if (!otherSock) continue;
            const sameDevice = Boolean(
              meta.deviceId && otherSock.deviceId && meta.deviceId === otherSock.deviceId
            );
            const sameExtIp = Boolean(
              !isLoopbackIp(meta.ipKey) && meta.ipKey === otherSock.ipKey
            );

            if (sameDevice && room.stake > 0 && room.mode === 'ffa') {
              pushFairPlayFlag(
                room,
                'same_device_collusion',
                'high',
                `منع دخول حسابين من نفس الجهاز على طاولة مراهَن عليها (${room.code}).`
              );
              sendJson(ws, {
                type: 'error_notice',
                message: 'حماية النزاهة: لا يمكن دخول حسابين من نفس الجهاز على نفس الطاولة برهان.',
              });
              broadcastRoomUpdate(room);
              return;
            }
            if (sameDevice && room.stake > 0 && team !== existingSeat.team) {
              pushFairPlayFlag(
                room,
                'same_device_collusion',
                'high',
                'منع جلوس حسابين من نفس الجهاز في فريقين متقابلين.'
              );
              sendJson(ws, {
                type: 'error_notice',
                message: 'حماية النزاهة: لا يُسمح بجهاز واحد على فريقين متقابلين في طاولة برهان.',
              });
              broadcastRoomUpdate(room);
              return;
            }
            if (sameDevice) {
              pushFairPlayFlag(
                room,
                'same_device_collusion',
                'medium',
                `ملاحظة نزاهة: تم رصد اتصال أكثر من لاعب من نفس الجهاز.`
              );
            } else if (sameExtIp) {
              pushFairPlayFlag(
                room,
                'same_ip_warning',
                'medium',
                'تنبيه نزاهة: تواجد لاعبين على نفس الشبكة في هذه الطاولة.'
              );
            }
          }

          room.seats.push({
            clientId: meta.clientId,
            name: meta.playerName,
            team,
            seatIndex: assignedSeatIndex,
            isHost: false,
            ready: true,
            score: 0,
            elo: meta.elo,
            winStreak: meta.currentStreak,
          });
          const compassNames = ['الجنوب', 'الشرق', 'الشمال', 'الغرب'];
          room.chat.push({
            id: `sys_${Date.now()}`,
            senderId: 'system',
            senderName: 'النظام',
            text: `جلس ${meta.playerName} في مقعد ${compassNames[assignedSeatIndex] ?? assignedSeatIndex + 1}${
              room.mode === '2v2' ? ` (الفريق ${team === 'A' ? 'أ' : 'ب'})` : ''
            }.`,
            kind: 'system',
            createdAt: Date.now(),
          });
          room.chat = room.chat.slice(-40);
          meta.roomCode = room.code;
        }
        sendJson(ws, { type: 'room_joined', room, asSpectator: false });
        broadcastRoomUpdate(room);
        broadcastSnapshot();
        return;
      }

      if (type === 'join_spectator') {
        if (rejectIfBanned(ws, meta, 'مشاهدة الغرف')) return;
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'error_notice', message: 'الغرفة غير موجودة.' });
          return;
        }
        detachFromCurrentRoom(meta);
        if (!room.spectators.some((sp) => sp.clientId === meta.clientId)) {
          room.spectators.push({ clientId: meta.clientId, name: meta.playerName });
        }
        meta.roomCode = room.code;
        room.chat.push({
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'النظام',
          text: `انضم ${meta.playerName} كمشاهد مباشر للمباراة.`,
          kind: 'system',
          createdAt: Date.now(),
        });
        room.chat = room.chat.slice(-40);
        sendJson(ws, { type: 'room_joined', room, asSpectator: true });
        broadcastRoomUpdate(room);
        broadcastSnapshot();
        return;
      }

      if (type === 'leave_room') {
        detachFromCurrentRoom(meta);
        sendJson(ws, { type: 'room_left' });
        return;
      }

      if (type === 'select_seat') {
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room) return;
        if (room.status !== 'waiting') {
          pushFairPlayFlag(room, 'seat_locked', 'low', 'المقاعد مقفلة بعد انطلاق المباراة لحماية النزاهة.');
          sendJson(ws, { type: 'error_notice', message: 'تم قفل تبديل المقاعد بعد انطلاق المباراة.' });
          return;
        }
        const targetIndex = Math.floor(Number(msg.seatIndex));
        if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= room.maxPlayers) return;
        const occupiedByOther = room.seats.some(
          (s, i) => s.clientId !== meta.clientId && getNormalizedSeatIndex(s, i) === targetIndex
        );
        if (occupiedByOther) {
          sendJson(ws, { type: 'error_notice', message: 'هذا المقعد مشغول بالفعل — اختر مقعداً فارغاً.' });
          return;
        }
        const existing = room.seats.find((s) => s.clientId === meta.clientId);
        const alignedTeam: 'A' | 'B' = targetIndex % 2 === 0 ? 'A' : 'B';
        const compassNames = ['الجنوب', 'الشرق', 'الشمال', 'الغرب'];
        if (existing) {
          existing.seatIndex = targetIndex;
          if (room.mode === '2v2') {
            existing.team = alignedTeam;
          }
          room.chat.push({
            id: `sys_${Date.now()}`,
            senderId: 'system',
            senderName: 'النظام',
            text: `انتقل ${meta.playerName} إلى مقعد ${compassNames[targetIndex] ?? targetIndex + 1}.`,
            kind: 'system',
            createdAt: Date.now(),
          });
          room.chat = room.chat.slice(-40);
          broadcastRoomUpdate(room);
        } else {
          // Allow spectators to directly pick an open chair
          room.spectators = room.spectators.filter((sp) => sp.clientId !== meta.clientId);
          detachFromCurrentRoom(meta);
          room.seats.push({
            clientId: meta.clientId,
            name: meta.playerName,
            team: alignedTeam,
            seatIndex: targetIndex,
            isHost: false,
            ready: true,
            score: 0,
            elo: meta.elo,
            winStreak: meta.currentStreak,
          });
          meta.roomCode = room.code;
          sendJson(ws, { type: 'room_joined', room, asSpectator: false });
          broadcastRoomUpdate(room);
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'switch_team') {
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room || room.mode !== '2v2' || room.status !== 'waiting') return;
        const seat = room.seats.find((s) => s.clientId === meta.clientId);
        if (!seat) return;
        const targetTeam: 'A' | 'B' = seat.team === 'A' ? 'B' : 'A';
        if (room.seats.filter((s) => s.team === targetTeam).length >= 2) {
          sendJson(ws, { type: 'error_notice', message: 'هذا الفريق مكتمل (٢ لاعبين).' });
          return;
        }
        const preferredIndices = targetTeam === 'A' ? [0, 2] : [1, 3];
        const occupied = new Set(
          room.seats
            .filter((s) => s.clientId !== meta.clientId)
            .map((s, i) => getNormalizedSeatIndex(s, i))
        );
        const freeSlot = preferredIndices.find((idx) => !occupied.has(idx));
        seat.team = targetTeam;
        if (freeSlot !== undefined) {
          seat.seatIndex = freeSlot;
        }
        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'start_match') {
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room || room.hostId !== meta.clientId) return;
        const aiFillRequested = Boolean(msg.fillWithAi) || room.seats.length < room.maxPlayers;
        let aiAdded = 0;
        if (aiFillRequested && room.seats.length < room.maxPlayers) {
          const aiNames = ['كمبيوتر ألفا', 'خصم ذكي ٢', 'خصم ذكي ٣'];
          while (room.seats.length < room.maxPlayers) {
            const freeIdx = findNextFreeSeatIndex(room);
            const aiTeam: 'A' | 'B' = room.mode === '2v2' ? (freeIdx % 2 === 0 ? 'A' : 'B') : 'B';
            room.seats.push({
              clientId: `ai_${room.code}_${freeIdx + 1}`,
              name: aiNames[aiAdded % aiNames.length] || `كمبيوتر ${freeIdx + 1}`,
              team: aiTeam,
              seatIndex: freeIdx,
              isHost: false,
              ready: true,
              score: 0,
              elo: 1200,
            });
            aiAdded += 1;
          }
        }
        room.status = 'playing';
        room.turnIndex = 0;
        room.chat.push({
          id: `sys_${Date.now()}`,
          senderId: 'system',
          senderName: 'النظام',
          text:
            aiAdded > 0
              ? `انطلقت المباراة المباشرة الآن وتم إكمال ${aiAdded} مقاعد ضد الكمبيوتر.`
              : 'انطلقت المباراة المباشرة الآن! بالتوفيق للجميع.',
          kind: 'system',
          createdAt: Date.now(),
        });
        room.chat = room.chat.slice(-40);

        const matchId = `room_${room.code}`;
        const playerA = room.seats[0]?.name || meta.playerName;
        const playerB = room.seats[1]?.name || 'كمبيوتر ألفا';
        clubFriendMatches.set(matchId, {
          id: matchId,
          roomCode: room.code,
          clubName: meta.clubName || 'نادي فرسان ألفا',
          gameId: room.gameId,
          gameTitle: room.name,
          playerAName: playerA,
          playerBName: playerB,
          scoreA: room.seats[0]?.score ?? 0,
          scoreB: room.seats[1]?.score ?? 0,
          status: 'live',
          likes: 0,
          spectatorCount: room.spectators.length,
          startedAt: Date.now(),
          endedAt: null,
          replayExpiresAt: null,
          moves: [],
        });

        broadcastAll({ type: 'match_started', room });
        for (const candidate of sockets.values()) {
          if (candidate.roomCode === room.code) continue;
          sendJson(candidate.ws, {
            type: 'live_game_alert',
            alert: {
              id: `alert_start_${room.code}_${Date.now()}`,
              kind: 'game_started',
              gameId: room.gameId,
              roomCode: room.code,
              clubName: meta.clubName || 'نادي فرسان ألفا',
              hostName: meta.playerName,
              title: `بدأت الآن: ${room.name}`,
              subtitle: `مباراة مباشرة في طاولة ${room.code} — يمكنك الانضمام للمشاهدة`,
              seatsFilled: room.seats.length,
              maxPlayers: room.maxPlayers,
              createdAt: Date.now(),
            },
          });
        }
        broadcastSnapshot();
        return;
      }

      if (type === 'game_action') {
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room) return;
        const seatIdx = room.seats.findIndex((s) => s.clientId === meta.clientId);
        if (seatIdx < 0) return;
        const now = Date.now();
        if (now - meta.lastActionAt < 400) {
          pushFairPlayFlag(
            room,
            'action_rate_limited',
            'medium',
            `ضبط سرعة إجراءات غير طبيعية من ${meta.playerName}.`
          );
          broadcastRoomUpdate(room);
          return;
        }
        meta.lastActionAt = now;
        const rawPoints = Number(msg.pointsDelta) || 0;
        const pointsDelta = Math.min(500, Math.max(0, rawPoints));
        if (rawPoints > 500 || rawPoints < 0) {
          pushFairPlayFlag(
            room,
            'score_anomaly',
            'high',
            `تم صد محاولة تعديل نقاط غير طبيعية من ${meta.playerName}.`
          );
        }
        room.seats[seatIdx].score += pointsDelta;
        room.turnIndex = (room.turnIndex + 1) % Math.max(1, room.seats.length);
        room.roundNo += 1;
        const summaryText = sanitizeText(msg.summary, 90) || 'نفّذ حركة جديدة';
        room.moves.push({
          id: `mv_${now}_${Math.random().toString(36).slice(2, 5)}`,
          playerId: meta.clientId,
          playerName: meta.playerName,
          team: room.seats[seatIdx].team,
          summary: summaryText,
          pointsDelta,
          createdAt: now,
        });
        room.moves = room.moves.slice(-30);

        const feed = clubFriendMatches.get(`room_${room.code}`);
        if (feed) {
          const teamAScore = room.seats
            .filter((s) => s.team === 'A')
            .reduce((sum, s) => sum + s.score, 0);
          const teamBScore = room.seats
            .filter((s) => s.team === 'B')
            .reduce((sum, s) => sum + s.score, 0);
          feed.scoreA = teamAScore;
          feed.scoreB = teamBScore;
          feed.moves.push({
            id: `cmv_${now}_${Math.random().toString(36).slice(2, 5)}`,
            step: feed.moves.length + 1,
            playerName: meta.playerName,
            summary: summaryText,
            scoreA: teamAScore,
            scoreB: teamBScore,
            at: now,
          });
          feed.moves = feed.moves.slice(-24);
          broadcastAll({ type: 'club_match_updated', match: feed });
        }

        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'finish_club_match') {
        const matchIdInput = sanitizeText(msg.matchId, 80);
        const roomCodeInput = sanitizeText(msg.roomCode, 20).toUpperCase();
        const gameIdInput = sanitizeText(msg.gameId, 40) || 'baloot';
        const gameTitleInput = sanitizeText(msg.gameTitle, 60) || 'مباراة الأصدقاء';
        const clubNameInput = sanitizeText(msg.clubName, 50) || meta.clubName || 'نادي فرسان ألفا';
        const scoreAVal = Math.max(0, Number(msg.scoreA) || 0);
        const scoreBVal = Math.max(0, Number(msg.scoreB) || 0);
        const opponentNameInput = sanitizeText(msg.opponentName, 40) || 'بطل النادي المنافس';
        const now = Date.now();

        const targetId = matchIdInput || (roomCodeInput ? `room_${roomCodeInput}` : `club_match_${now}`);
        const existing = clubFriendMatches.get(targetId);
        if (existing) {
          existing.status = 'finished';
          existing.scoreA = Math.max(existing.scoreA, scoreAVal);
          existing.scoreB = Math.max(existing.scoreB, scoreBVal);
          existing.endedAt = now;
          existing.replayExpiresAt = now + LIMITED_REPLAY_WINDOW_MS;
          broadcastAll({ type: 'club_match_updated', match: existing });
        } else {
          const created: ClubFriendMatchItem = {
            id: targetId,
            roomCode: roomCodeInput || `CLB-${Math.floor(1000 + Math.random() * 9000)}`,
            clubName: clubNameInput,
            gameId: gameIdInput,
            gameTitle: gameTitleInput,
            playerAName: meta.playerName,
            playerBName: opponentNameInput,
            scoreA: scoreAVal,
            scoreB: scoreBVal,
            status: 'finished',
            likes: 1,
            spectatorCount: 1,
            startedAt: now - 4 * 60 * 1000,
            endedAt: now,
            replayExpiresAt: now + LIMITED_REPLAY_WINDOW_MS,
            moves: [
              {
                id: `fin_mv_1_${now}`,
                step: 1,
                playerName: meta.playerName,
                summary: 'افتتح الجولة الأولى بتركيز عالٍ وتوازن هجومي',
                scoreA: Math.round(scoreAVal * 0.45),
                scoreB: Math.round(scoreBVal * 0.5),
                at: now - 2 * 60 * 1000,
              },
              {
                id: `fin_mv_2_${now}`,
                step: 2,
                playerName: meta.playerName,
                summary: `حسم المباراة بنتيجة ${scoreAVal} مقابل ${scoreBVal}`,
                scoreA: scoreAVal,
                scoreB: scoreBVal,
                at: now,
              },
            ],
          };
          clubFriendMatches.set(targetId, created);
        }

        if (roomCodeInput && rooms.has(roomCodeInput)) {
          const rm = rooms.get(roomCodeInput)!;
          const wasFinished = rm.status === 'finished';
          rm.status = 'finished';
          const winnerClientId = sanitizeText(msg.winnerClientId, 80);
          const winnerSeat = winnerClientId
            ? rm.seats.find((seat) => seat.clientId === winnerClientId)
            : undefined;
          if (winnerSeat && !wasFinished) {
            rm.seats.forEach((seat) => {
              if (seat.clientId.startsWith('ai_')) return;
              const wonSide =
                rm.mode === '2v2'
                  ? seat.team === winnerSeat.team
                  : seat.clientId === winnerSeat.clientId;
              seat.winStreak = wonSide ? Math.max(0, (seat.winStreak ?? 0) + 1) : 0;
              const seatSocket = sockets.get(seat.clientId);
              if (seatSocket) seatSocket.currentStreak = seat.winStreak;
            });
          }
          // Repeated-matchup / win-trading detector
          const humanIds = rm.seats
            .filter((s) => !s.clientId.startsWith('ai_'))
            .map((s) => s.clientId)
            .sort();
          if (humanIds.length >= 2) {
            const pairKey = humanIds.join('|');
            const recent = (roomPairFinishes.get(pairKey) ?? []).filter(
              (ts) => now - ts < 15 * 60 * 1000
            );
            recent.push(now);
            roomPairFinishes.set(pairKey, recent);
            if (recent.length >= 3) {
              pushFairPlayFlag(
                rm,
                'win_trading_suspected',
                'high',
                'تنبيه تواطؤ: تكررت المواجهات بين نفس اللاعبين ٣ مرات خلال ١٥ دقيقة.'
              );
            }
          }
          broadcastRoomUpdate(rm);
        }
        broadcastSnapshot();
        return;
      }

      if (type === 'spectate_club_match') {
        const matchId = sanitizeText(msg.matchId, 80);
        const match = clubFriendMatches.get(matchId);
        if (!match) {
          sendJson(ws, { type: 'error_notice', message: 'تعذر العثور على مباراة النادي المطلوبة.' });
          return;
        }
        if (
          match.status === 'finished' &&
          match.replayExpiresAt !== null &&
          Date.now() > match.replayExpiresAt
        ) {
          sendJson(ws, {
            type: 'error_notice',
            message: 'انتهت المهلة المحدودة لمشاهدة هذه المباراة بعد انتهائها.',
          });
          return;
        }
        match.spectatorCount += 1;
        sendJson(ws, { type: 'club_match_spectate', match });
        broadcastAll({ type: 'club_match_updated', match });
        broadcastSnapshot();
        return;
      }

      if (type === 'leave_club_spectate') {
        const matchId = sanitizeText(msg.matchId, 80);
        const match = clubFriendMatches.get(matchId);
        if (match) {
          match.spectatorCount = Math.max(0, match.spectatorCount - 1);
          broadcastAll({ type: 'club_match_updated', match });
          broadcastSnapshot();
        }
        return;
      }

      if (type === 'like_club_match') {
        const matchId = sanitizeText(msg.matchId, 80);
        const match = clubFriendMatches.get(matchId);
        if (!match) return;
        if (
          match.status === 'finished' &&
          match.replayExpiresAt !== null &&
          Date.now() > match.replayExpiresAt
        ) {
          sendJson(ws, {
            type: 'error_notice',
            message: 'انتهت مدة التفاعل والمشاهدة لهذه المباراة المنتهية.',
          });
          return;
        }
        match.likes += 1;
        broadcastAll({ type: 'club_match_updated', match });
        broadcastSnapshot();
        return;
      }

      if (type === 'quick_chat') {
        if (rejectIfBanned(ws, meta, 'إرسال الرسائل')) return;
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room) return;
        const now = Date.now();
        if (now - meta.lastChatAt < 1100) {
          sendJson(ws, { type: 'error_notice', message: 'يرجى الانتظار لحظة قبل إرسال رسالة أخرى.' });
          return;
        }
        meta.lastChatAt = now;

        const presetKey = sanitizeText(msg.presetId, 24);
        let text = '';
        let emoji = sanitizeText(msg.emoji, 8);
        let kind: LiveChatMessage['kind'] = 'quick';

        if (presetKey && QUICK_CHAT_PHRASES[presetKey]) {
          text = QUICK_CHAT_PHRASES[presetKey].text;
          emoji = QUICK_CHAT_PHRASES[presetKey].emoji;
        } else {
          text = sanitizeText(msg.text, 80);
          if (!text && !emoji) return;
          if (containsProfanity(text) || containsIncitement(text)) {
            sendJson(ws, {
              type: 'error_notice',
              message: containsIncitement(text)
                ? 'تم حجب الرسالة لاحتوائها على تحريض أو تهديد مخالف لقواعد المنصة.'
                : 'تم حجب الرسالة لاحتوائها على شتم أو سب مخالف لقواعد اللعب النظيف.',
            });
            return;
          }
          if (room.status === 'playing' && detectCollusionSignalServer(text)) {
            pushFairPlayFlag(
              room,
              'chat_signal_blocked',
              'high',
              `تم حجب رسالة تلميح أو اتفاق مشبوه من ${meta.playerName} أثناء المباراة.`
            );
            sendJson(ws, {
              type: 'error_notice',
              message: 'حماية النزاهة: تم حجب الرسالة لاحتوائها على تلميح بالأوراق أو اتفاق غير نزيه.',
            });
            broadcastRoomUpdate(room);
            return;
          }
          if (!text && emoji) {
            kind = 'reaction';
            text = emoji;
          }
        }

        room.chat.push({
          id: `chat_${now}_${Math.random().toString(36).slice(2, 5)}`,
          senderId: meta.clientId,
          senderName: meta.playerName,
          text,
          emoji: emoji || undefined,
          kind,
          createdAt: now,
        });
        room.chat = room.chat.slice(-40);
        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'challenge_invite') {
        if (rejectIfBanned(ws, meta, 'إرسال الدعوات')) return;
        const targetId = sanitizeText(msg.targetClientId, 80);
        const targetName = sanitizeText(msg.targetName, 40);
        let targetSocket = targetId ? sockets.get(targetId) : undefined;
        if (!targetSocket && targetName) {
          for (const candidate of sockets.values()) {
            if (candidate.playerName.toLowerCase() === targetName.toLowerCase()) {
              targetSocket = candidate;
              break;
            }
          }
        }
        if (!targetSocket) {
          sendJson(ws, { type: 'error_notice', message: 'اللاعب غير متصل حالياً — يمكنك مشاركة رابط الدعوة عبر برامج التواصل.' });
          return;
        }
        sendJson(targetSocket.ws, {
          type: 'incoming_challenge',
          fromClientId: meta.clientId,
          fromName: meta.playerName,
          fromElo: meta.elo,
          gameId: sanitizeText(msg.gameId, 40) || 'baloot',
          roomCode: sanitizeText(msg.roomCode, 20) || null,
          mode: msg.mode === '2v2' ? '2v2' : 'ffa',
          stake: Math.min(10_000_000, Math.max(0, Math.round(Number(msg.stake) || 0))),
          createdAt: Date.now(),
        });
        sendJson(ws, { type: 'invite_sent', toName: targetSocket.playerName });
        return;
      }

      if (type === 'gift_sent') {
        if (rejectIfBanned(ws, meta, 'إرسال الهدايا')) return;
        const targetId = sanitizeText(msg.targetClientId, 80);
        const targetName = sanitizeText(msg.targetName, 40);
        const tokensAmount = Math.min(10_000_000, Math.max(1, Math.round(Number(msg.tokensAmount) || 0)));
        if (tokensAmount <= 0 || (!targetId && !targetName)) {
          return;
        }
        let targetSocket = targetId ? sockets.get(targetId) : undefined;
        if (!targetSocket && targetName) {
          for (const candidate of sockets.values()) {
            if (candidate.playerName.toLowerCase() === targetName.toLowerCase()) {
              targetSocket = candidate;
              break;
            }
          }
        }
        const giftLabel = sanitizeText(msg.giftLabel, 50) || 'هدية توكنز';
        const giftEmoji = sanitizeText(msg.giftEmoji, 8) || '🎁';
        const giftId = sanitizeText(msg.giftId, 40) || null;
        const message = sanitizeText(msg.message, 140);
        if (targetSocket && targetSocket.clientId !== meta.clientId) {
          sendJson(targetSocket.ws, {
            type: 'incoming_gift',
            id: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            fromClientId: meta.clientId,
            fromName: meta.playerName,
            giftId,
            giftLabel,
            giftEmoji,
            tokensAmount,
            message,
            createdAt: Date.now(),
          });
          sendJson(ws, {
            type: 'gift_delivered',
            toName: targetSocket.playerName,
            giftLabel,
            tokensAmount,
          });
        } else {
          sendJson(ws, {
            type: 'gift_delivered',
            toName: targetName || 'صديقك',
            giftLabel,
            tokensAmount,
            offline: true,
          });
        }
        return;
      }

      if (type === 'club_chat_join') {
        const clubKey = normalizeServerChatKey(sanitizeText(msg.clubKey || msg.clubName, 64));
        if (!clubKey) return;
        meta.joinedClubKey = clubKey;
        const history = clubChats.get(clubKey) ?? [];
        sendJson(ws, {
          type: 'club_chat_history',
          clubKey,
          messages: history,
        });
        return;
      }

      if (type === 'club_chat_send') {
        if (rejectIfBanned(ws, meta, 'إرسال رسائل داخل النادي')) return;
        const clubNameInput = sanitizeText(msg.clubName, 50) || meta.clubName || 'نادي فرسان ألفا';
        const clubKey = normalizeServerChatKey(sanitizeText(msg.clubKey || clubNameInput, 64));
        const text = sanitizeText(msg.text, 220);
        if (!clubKey || !text) return;

        const now = Date.now();
        if (now - meta.lastChatAt < 850) {
          sendJson(ws, {
            type: 'error_notice',
            message: 'يرجى الانتظار لحظة قبل إرسال رسالة أخرى داخل النادي.',
          });
          return;
        }
        meta.lastChatAt = now;

        if (containsProfanity(text) || containsIncitement(text)) {
          sendJson(ws, {
            type: 'error_notice',
            message: containsIncitement(text)
              ? 'تم حجب الرسالة لاحتوائها على تحريض أو تهديد مخالف لسياسة النادي.'
              : 'تم حجب الرسالة لاحتوائها على شتم أو سب مخالف لقواعد اللعب النظيف.',
          });
          return;
        }

        meta.joinedClubKey = clubKey;
        const message: ServerClubChatMessage = {
          id: `club_${now}_${Math.random().toString(36).slice(2, 6)}`,
          clubKey,
          clubName: clubNameInput,
          senderId: meta.clientId,
          senderName: meta.playerName,
          text,
          kind: msg.kind === 'quick' ? 'quick' : 'text',
          createdAt: now,
        };
        const prev = clubChats.get(clubKey) ?? [];
        prev.push(message);
        clubChats.set(clubKey, prev.slice(-60));

        for (const candidate of sockets.values()) {
          const sameClubName =
            candidate.clubName &&
            normalizeServerChatKey(candidate.clubName) === normalizeServerChatKey(clubNameInput);
          if (candidate.joinedClubKey === clubKey || sameClubName) {
            sendJson(candidate.ws, {
              type: 'club_chat_message',
              clubKey,
              message,
            });
          }
        }
        return;
      }

      if (type === 'direct_message_history') {
        const targetName = sanitizeText(msg.targetName, 40);
        if (!targetName) return;
        const threadKey = getServerDmThreadKey(meta.playerName, targetName);
        sendJson(ws, {
          type: 'direct_message_history',
          threadKey,
          messages: directChats.get(threadKey) ?? [],
        });
        return;
      }

      if (type === 'direct_message_send') {
        if (rejectIfBanned(ws, meta, 'إرسال الرسائل الخاصة')) return;
        const targetId = sanitizeText(msg.targetClientId, 80);
        const targetNameRaw = sanitizeText(msg.targetName, 40);
        const text = sanitizeText(msg.text, 240);
        if ((!targetId && !targetNameRaw) || !text) return;

        const now = Date.now();
        if (now - meta.lastDmAt < 650) {
          sendJson(ws, {
            type: 'error_notice',
            message: 'يرجى الانتظار لحظة قبل إرسال رسالة خاصة أخرى.',
          });
          return;
        }
        meta.lastDmAt = now;

        if (containsProfanity(text) || containsIncitement(text)) {
          sendJson(ws, {
            type: 'error_notice',
            message: containsIncitement(text)
              ? 'تم حجب الرسالة الخاصة لاحتوائها على تحريض أو تهديد.'
              : 'تم حجب الرسالة الخاصة لاحتوائها على شتم أو سب مخالف.',
          });
          return;
        }

        let targetSocket = targetId ? sockets.get(targetId) : undefined;
        if (!targetSocket && targetNameRaw) {
          for (const candidate of sockets.values()) {
            if (candidate.playerName.toLowerCase() === targetNameRaw.toLowerCase()) {
              targetSocket = candidate;
              break;
            }
          }
        }
        const resolvedToName = targetSocket?.playerName || targetNameRaw || 'صديقك';
        const resolvedToId = targetSocket?.clientId || targetId || `offline_${normalizeServerChatKey(resolvedToName)}`;
        const threadKey = getServerDmThreadKey(meta.playerName, resolvedToName);
        const delivery: 'live' | 'saved' =
          targetSocket && targetSocket.clientId !== meta.clientId ? 'live' : 'saved';

        const dm: ServerDirectMessage = {
          id: `dm_${now}_${Math.random().toString(36).slice(2, 6)}`,
          threadKey,
          fromId: meta.clientId,
          fromName: meta.playerName,
          toId: resolvedToId,
          toName: resolvedToName,
          text,
          createdAt: now,
          delivery,
        };

        const list = directChats.get(threadKey) ?? [];
        list.push(dm);
        directChats.set(threadKey, list.slice(-80));

        if (targetSocket && targetSocket.clientId !== meta.clientId) {
          sendJson(targetSocket.ws, {
            type: 'direct_message',
            message: dm,
          });
        }
        sendJson(ws, {
          type: 'direct_message_sent',
          message: dm,
        });
        return;
      }

      if (type === 'contribute_war_points') {
        const clubNameInput = sanitizeText(msg.clubName, 50) || meta.clubName || 'نادي فرسان ألفا';
        const pts = Math.min(250, Math.max(10, Number(msg.points) || 30));
        const won = Boolean(msg.won);
        const existing = clubWarStandings.find((c) => c.clubName === clubNameInput);
        if (existing) {
          existing.warPoints += pts;
          if (won) existing.wins += 1;
        } else {
          clubWarStandings.push({
            clubId: `war_${Date.now()}`,
            clubName: clubNameInput,
            emblemColor: '#D99B26',
            warPoints: pts,
            wins: won ? 1 : 0,
            membersActive: 4,
          });
        }
        broadcastSnapshot();
        return;
      }

      if (type === 'register_scheduled_event') {
        const eventId = sanitizeText(msg.eventId, 60);
        const ev = scheduledEvents.find((e) => e.id === eventId);
        if (!ev) return;
        if (ev.participants.some((p) => p.clientId === meta.clientId)) {
          sendJson(ws, { type: 'error_notice', message: 'أنت مسجل بالفعل في هذه البطولة.' });
          return;
        }
        if (ev.participants.length >= ev.maxParticipants) {
          sendJson(ws, { type: 'error_notice', message: 'اكتمل العدد الأقصى للمشاركين في البطولة.' });
          return;
        }
        ev.participants.push({
          clientId: meta.clientId,
          name: meta.playerName,
          elo: meta.elo,
        });
        broadcastSnapshot();
        return;
      }

      if (type === 'music_toggle') {
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room || !room.musicDj) return;
        const isSeated = room.seats.some((s) => s.clientId === meta.clientId);
        if (!isSeated || room.musicDj.ownerId !== meta.clientId) {
          sendJson(ws, {
            type: 'error_notice',
            message: `التحكم بالأغنية حصري للاعب ${room.musicDj.ownerName} فقط.`,
          });
          return;
        }
        room.musicDj.isPlaying = Boolean(msg.isPlaying);
        room.musicDj.positionSec = Math.max(0, Number(msg.positionSec) || 0);
        room.musicDj.updatedAt = Date.now();
        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'music_stop') {
        const code = sanitizeText(msg.roomCode, 20).toUpperCase();
        const room = rooms.get(code);
        if (!room || !room.musicDj) return;
        const isSeated = room.seats.some((s) => s.clientId === meta.clientId);
        if (!isSeated || room.musicDj.ownerId !== meta.clientId) {
          sendJson(ws, {
            type: 'error_notice',
            message: `لا يمكن إيقاف أغنية ${room.musicDj.ownerName} — مسموح للاعب نفسه فقط.`,
          });
          return;
        }
        clearRoomMusic(room);
        room.chat.push({
          id: `sys_music_${Date.now()}`,
          senderId: 'system',
          senderName: 'النظام',
          text: `أوقف ${meta.playerName} الأغنية — يمكن الآن للاعب واحد اختيار أغنية جديدة.`,
          kind: 'system',
          createdAt: Date.now(),
        });
        room.chat = room.chat.slice(-40);
        broadcastRoomUpdate(room);
        return;
      }

      if (type === 'report_player') {
        const targetId = sanitizeText(msg.targetPlayerId, 80);
        const targetNameInput = sanitizeText(msg.targetPlayerName, 60);
        const reason = sanitizeText(msg.reason, 40) || 'abuse';
        const details = sanitizeText(msg.details, 400);
        const evidenceMatchId = sanitizeText(msg.evidenceMatchId, 120);

        // Resolve target name & socket
        const matchedSocket = targetId ? sockets.get(targetId) : undefined;
        const resolvedName = matchedSocket?.playerName || targetNameInput || targetId || 'لاعب';
        const targetKey = getBanKeyForIdentity(resolvedName || targetId);

        if (!targetKey || targetKey === getBanKeyForIdentity(meta.playerName)) {
          sendJson(ws, {
            type: 'error_notice',
            message: 'لا يمكنك الإبلاغ عن نفسك.',
          });
          return;
        }

        let tracker = abuseTrackers.get(targetKey);
        if (!tracker) {
          tracker = {
            targetKey,
            targetName: resolvedName,
            targetClientId: matchedSocket?.clientId || (targetId.startsWith('plr_') ? '' : targetId),
            reporters: new Map(),
            incitementReporters: new Set(),
          };
          abuseTrackers.set(targetKey, tracker);
        } else {
          if (resolvedName && resolvedName !== 'لاعب') tracker.targetName = resolvedName;
          if (matchedSocket?.clientId) tracker.targetClientId = matchedSocket.clientId;
        }

        const reporterKey = meta.deviceId && meta.deviceId.length >= 6
          ? `dev_${meta.deviceId}`
          : `cid_${meta.clientId}`;

        const duplicate = tracker.reporters.has(reporterKey);
        if (!duplicate) {
          tracker.reporters.set(reporterKey, {
            reason,
            details,
            evidenceMatchId: evidenceMatchId || undefined,
            createdAt: Date.now(),
          });
          if (reason === 'incitement') {
            tracker.incitementReporters.add(reporterKey);
          }
        }

        const outcome = applyAutoBanIfThresholdReached(tracker, reason);
        sendJson(ws, {
          type: 'report_ack',
          targetPlayerId: targetId,
          targetPlayerName: tracker.targetName,
          reason,
          evidenceMatchId: evidenceMatchId || undefined,
          duplicate,
          reportCount: outcome.count,
          threshold: outcome.threshold,
          banned: Boolean(outcome.ban),
          ban: outcome.ban,
          receivedAt: Date.now(),
        });
      }
    });

    ws.on('close', () => {
      detachFromCurrentRoom(meta);
      sockets.delete(meta.clientId);
      broadcastSnapshot();
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        watch: null,
        ws: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Alfa Games server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
