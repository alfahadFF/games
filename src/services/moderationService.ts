import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AbuseReportRecord,
  GlobalLeaderboardEntry,
  ReportContextType,
  ReportReason,
  SeasonDivisionId,
} from '../types/competitive';
import { CURRENT_SEASON_ID, getSeasonDivision } from '../utils/competitiveStorage';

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
  const reportId = safeId('rpt');
  const currentUser = auth.currentUser;
  const targetId = safeDocId(params.targetPlayerId);
  const record: AbuseReportRecord = {
    id: reportId,
    reporterUid: currentUser?.uid ?? 'guest_local',
    reporterName: params.reporterName.trim().slice(0, 60) || 'لاعب ألفا',
    targetPlayerId: targetId,
    targetPlayerName: params.targetPlayerName.trim().slice(0, 60) || 'لاعب',
    reason: params.reason,
    contextType: params.contextType,
    contextId: params.contextId.trim().slice(0, 128) || 'general',
    evidenceMatchId: params.evidenceMatchId?.trim().slice(0, 120) || undefined,
    details: params.details.trim().slice(0, 500),
    status: 'submitted',
    syncedToCloud: false,
    createdAtMs: Date.now(),
  };

  if (currentUser && currentUser.emailVerified) {
    const path = `reports/${reportId}`;
    const cloudReason =
      record.reason === 'profanity_insult' || record.reason === 'incitement'
        ? 'abuse'
        : record.reason;
    const categoryTag =
      record.reason === 'profanity_insult'
        ? '[شتم / سب] '
        : record.reason === 'incitement'
          ? '[تحريض / تهديد] '
          : '';
    const cloudDetails = `${categoryTag}${record.details}`.trim().slice(0, 500);
    try {
      await setDoc(doc(db, 'reports', reportId), {
        id: reportId,
        reporterUid: currentUser.uid,
        reporterName: record.reporterName,
        targetPlayerId: record.targetPlayerId,
        targetPlayerName: record.targetPlayerName,
        reason: cloudReason,
        contextType: record.contextType,
        contextId: record.contextId,
        evidenceMatchId: record.evidenceMatchId ?? null,
        details: cloudDetails,
        status: 'submitted',
        createdAt: serverTimestamp(),
      });
      record.syncedToCloud = true;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return record;
}

export async function fetchMyCloudReports(): Promise<AbuseReportRecord[]> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return [];
  const path = 'reports';
  try {
    const q = query(
      collection(db, path),
      where('reporterUid', '==', currentUser.uid),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAt = data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now();
      return {
        id: String(data.id ?? d.id),
        reporterUid: String(data.reporterUid ?? currentUser.uid),
        reporterName: String(data.reporterName ?? 'أنت'),
        targetPlayerId: String(data.targetPlayerId ?? ''),
        targetPlayerName: String(data.targetPlayerName ?? 'لاعب'),
        reason: (data.reason as ReportReason) ?? 'other',
        contextType: (data.contextType as ReportContextType) ?? 'room',
        contextId: String(data.contextId ?? ''),
        evidenceMatchId: data.evidenceMatchId ? String(data.evidenceMatchId) : undefined,
        details: String(data.details ?? ''),
        status: data.status === 'under_review' ? 'under_review' : 'submitted',
        syncedToCloud: true,
        createdAtMs: createdAt,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncBlockedPlayersCloud(blockedPlayerIds: string[]): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const uid = currentUser.uid;
  const path = `users/${uid}/moderation/settings`;
  const cleanIds = blockedPlayerIds
    .map((id) => id.trim().slice(0, 64))
    .filter((id) => id.length > 0)
    .slice(0, 50);

  try {
    await setDoc(doc(db, 'users', uid, 'moderation', 'settings'), {
      ownerUid: uid,
      blockedPlayerIds: cleanIds,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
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
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return;
  const uid = currentUser.uid;
  const path = `competitiveProfiles/${uid}`;
  try {
    await setDoc(doc(db, 'competitiveProfiles', uid), {
      uid,
      displayName: params.displayName.trim().slice(0, 60) || 'لاعب ألفا',
      elo: Math.min(5000, Math.max(100, Math.round(params.elo))),
      seasonId: params.seasonId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 32),
      seasonTier: params.seasonTier,
      seasonXp: Math.min(1000000, Math.max(0, Math.round(params.seasonXp))),
      battlePassTier: Math.min(50, Math.max(1, Math.round(params.battlePassTier))),
      wins: Math.min(100000, Math.max(0, Math.round(params.wins))),
      matchesPlayed: Math.min(200000, Math.max(0, Math.round(params.matchesPlayed))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchGlobalFirestoreLeaderboard(): Promise<GlobalLeaderboardEntry[]> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return [];
  const path = 'competitiveProfiles';
  try {
    const q = query(
      collection(db, path),
      where('seasonId', '==', CURRENT_SEASON_ID),
      where('elo', '>=', 100),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const elo = Number(data.elo) || 1200;
        const seasonXp = Number(data.seasonXp) || 0;
        const wins = Number(data.wins) || 0;
        const matchesPlayed = Number(data.matchesPlayed) || 0;
        const updatedAt = data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now();
        return {
          clientId: String(data.uid ?? d.id),
          playerName: String(data.displayName ?? 'لاعب ألفا'),
          clubName: 'نخبة الموسم السحابية',
          elo,
          rankLabel: getSeasonDivision(elo).label,
          dailyPoints: Math.min(900, Math.round(seasonXp * 0.14 + wins * 18)),
          weeklyPoints: Math.min(3500, Math.round(seasonXp * 0.42 + wins * 35)),
          monthlyPoints: Math.max(seasonXp, wins * 55),
          wins,
          matchesPlayed,
          bestStreak: Math.max(1, Math.min(12, Math.floor(wins / 2))),
          updatedAt,
        };
      })
      .sort((a, b) => b.weeklyPoints - a.weeklyPoints || b.elo - a.elo);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
