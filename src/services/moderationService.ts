import type {
  AbuseReportRecord,
  GlobalLeaderboardEntry,
  ReportContextType,
  ReportReason,
  SeasonDivisionId,
} from '../types/competitive';
import { getCachedSupabaseUser } from './supabaseAuth';

const REPORT_ARCHIVE_KEY = 'alfa_moderation_reports_v1';
const BLOCKED_PLAYERS_KEY = 'alfa_moderation_blocked_v1';
const COMPETITIVE_PROFILE_KEY = 'alfa_competitive_profile_local_v1';

function safeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`.replace(
    /[^a-zA-Z0-9_\-]/g,
    ''
  );
}

function safeDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : safeId('target');
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Keep the in-memory result when storage is unavailable.
  }
}

export async function submitAbuseReport(params: {
  reporterName: string;
  targetPlayerId: string;
  targetPlayerName: string;
  reason: ReportReason;
  contextType: ReportContextType;
  contextId: string;
  evidenceMatchId?: string;
  details: string;
}): Promise<AbuseReportRecord> {
  const currentUser = getCachedSupabaseUser();
  const reportId = safeId('rpt');
  const record: AbuseReportRecord = {
    id: reportId,
    reporterUid: currentUser?.uid ?? 'guest_local',
    reporterName: params.reporterName.trim().slice(0, 60) || 'لاعب ألفا',
    targetPlayerId: safeDocId(params.targetPlayerId),
    targetPlayerName: params.targetPlayerName.trim().slice(0, 60) || 'لاعب',
    reason: params.reason,
    contextType: params.contextType,
    contextId: params.contextId.trim().slice(0, 128) || 'general',
    evidenceMatchId: params.evidenceMatchId?.trim().slice(0, 120) || undefined,
    details: params.details.trim().slice(0, 500),
    status: 'submitted',
    // Reports remain local after removing the Google/Firestore dependency.
    syncedToCloud: false,
    createdAtMs: Date.now(),
  };
  const archive = readJson<AbuseReportRecord[]>(REPORT_ARCHIVE_KEY, []);
  writeJson(REPORT_ARCHIVE_KEY, [record, ...archive].slice(0, 100));
  return record;
}

export async function fetchMyCloudReports(): Promise<AbuseReportRecord[]> {
  const currentUser = getCachedSupabaseUser();
  const archive = readJson<AbuseReportRecord[]>(REPORT_ARCHIVE_KEY, []);
  if (!currentUser) return archive.slice(0, 25);
  return archive.filter((report) => report.reporterUid === currentUser.uid).slice(0, 25);
}

export async function syncBlockedPlayersCloud(blockedPlayerIds: string[]): Promise<void> {
  const cleanIds = blockedPlayerIds
    .map((id) => id.trim().slice(0, 64))
    .filter((id) => id.length > 0)
    .slice(0, 50);
  writeJson(BLOCKED_PLAYERS_KEY, { blockedPlayerIds: cleanIds, updatedAt: Date.now() });
}

export async function syncCompetitiveProfileCloud(params: {
  displayName: string;
  elo: number;
  seasonId: string;
  seasonTier: SeasonDivisionId;
  seasonXp: number;
  battlePassTier: number;
  wins: number;
  matchesPlayed: number;
}): Promise<void> {
  const currentUser = getCachedSupabaseUser();
  if (!currentUser) return;
  writeJson(COMPETITIVE_PROFILE_KEY, {
    uid: currentUser.uid,
    ...params,
    displayName: params.displayName.trim().slice(0, 60) || 'لاعب ألفا',
    updatedAt: Date.now(),
  });
}

export async function fetchGlobalFirestoreLeaderboard(): Promise<GlobalLeaderboardEntry[]> {
  // The former global Firestore leaderboard is intentionally not contacted.
  // Local competitive state and the realtime arena remain available.
  return [];
}
