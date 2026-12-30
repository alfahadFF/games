import type {
  ChildAccount,
  CustomPrize,
  ParentAccount,
  TokenTransaction,
} from '../types/account';
import { getSupabaseClient, isSupabaseAuthConfigured } from './supabaseAuth';

export const FAMILY_DATA_EVENT = 'alfa_family_data_changed';
const LOCAL_KEY_PREFIX = 'alfa_family_data_v2_';
const LEGACY_KEY_PREFIXES = ['alfa_family_data_', 'alfa_family_'];

export interface FamilyData {
  parent: ParentAccount | null;
  children: ChildAccount[];
  customPrizes: CustomPrize[];
  transactions: TokenTransaction[];
  updatedAt: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : value == null ? fallback : String(value);
}

function numberValue(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function stringList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item).trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function timestampValue(value: unknown): string | undefined {
  if (typeof value === 'string' && value) return value;
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value).toISOString();
  if (isRecord(value) && typeof value.toMillis === 'function') {
    try {
      return new Date((value.toMillis as () => number)()).toISOString();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function normalizeParent(value: unknown, uid: string): ParentAccount | null {
  if (!isRecord(value)) return null;
  const now = new Date().toISOString();
  return {
    uid: text(value.uid, uid) || uid,
    email: text(value.email),
    displayName: text(value.displayName, 'لاعب ألفا').slice(0, 60) || 'لاعب ألفا',
    parentRole:
      value.parentRole === 'father' || value.parentRole === 'mother' ? value.parentRole : 'player',
    parentPinHash: text(value.parentPinHash, '0'.repeat(64)).slice(0, 128),
    tokens: Math.max(0, numberValue(value.tokens)),
    totalEarnedTokens: Math.max(0, numberValue(value.totalEarnedTokens)),
    lastFreeClaimDate: text(value.lastFreeClaimDate),
    dailyCompletedDates: stringList(value.dailyCompletedDates, 60),
    dailyStreak: Math.max(0, numberValue(value.dailyStreak)),
    timeChallengeWins: Math.max(0, numberValue(value.timeChallengeWins)),
    aiChallengeWins: Math.max(0, numberValue(value.aiChallengeWins)),
    masteredRuleIds: stringList(value.masteredRuleIds, 30),
    badges: stringList(value.badges, 30),
    redeemedPrizeIds: stringList(value.redeemedPrizeIds, 60),
    favorites: stringList(value.favorites, 90),
    recentIds: stringList(value.recentIds, 10),
    createdAt: timestampValue(value.createdAt) ?? now,
    updatedAt: timestampValue(value.updatedAt) ?? now,
  };
}

function normalizeChild(value: unknown, uid: string): ChildAccount | null {
  if (!isRecord(value)) return null;
  const id = text(value.id);
  if (!id) return null;
  const now = new Date().toISOString();
  return {
    id,
    parentUid: text(value.parentUid, uid) || uid,
    displayName: text(value.displayName, 'بطل صغير').slice(0, 50) || 'بطل صغير',
    ageGroup:
      value.ageGroup === '4-6' || value.ageGroup === '7-9' || value.ageGroup === '10-12'
        ? value.ageGroup
        : '7-9',
    avatarIcon:
      typeof value.avatarIcon === 'string' &&
      ['star', 'rocket', 'crown', 'shield', 'sparkles', 'gamepad'].includes(value.avatarIcon)
        ? (value.avatarIcon as ChildAccount['avatarIcon'])
        : 'star',
    tokens: Math.max(0, numberValue(value.tokens)),
    totalEarnedTokens: Math.max(0, numberValue(value.totalEarnedTokens)),
    lastFreeClaimDate: text(value.lastFreeClaimDate),
    dailyCompletedDates: stringList(value.dailyCompletedDates, 60),
    dailyStreak: Math.max(0, numberValue(value.dailyStreak)),
    timeChallengeWins: Math.max(0, numberValue(value.timeChallengeWins)),
    aiChallengeWins: Math.max(0, numberValue(value.aiChallengeWins)),
    masteredRuleIds: stringList(value.masteredRuleIds, 30),
    badges: stringList(value.badges, 30),
    redeemedPrizeIds: stringList(value.redeemedPrizeIds, 60),
    favorites: stringList(value.favorites, 90),
    recentIds: stringList(value.recentIds, 10),
    createdAt: timestampValue(value.createdAt) ?? now,
    updatedAt: timestampValue(value.updatedAt) ?? now,
  };
}

function normalizePrize(value: unknown, uid: string): CustomPrize | null {
  if (!isRecord(value)) return null;
  const id = text(value.id);
  if (!id) return null;
  return {
    id,
    parentUid: text(value.parentUid, uid) || uid,
    title: text(value.title, 'جائزة عائلية').slice(0, 80) || 'جائزة عائلية',
    description: text(value.description, 'مكافأة خاصة من الوالدين').slice(0, 200),
    costTokens: Math.max(0, numberValue(value.costTokens)),
    createdAt: timestampValue(value.createdAt),
    updatedAt: timestampValue(value.updatedAt),
  };
}

function normalizeTransaction(value: unknown, uid: string): TokenTransaction | null {
  if (!isRecord(value)) return null;
  const id = text(value.id);
  if (!id) return null;
  return {
    id,
    parentUid: text(value.parentUid, uid) || uid,
    profileId: text(value.profileId, 'parent'),
    profileName: text(value.profileName, 'الحساب').slice(0, 60) || 'الحساب',
    txType: text(value.txType, 'game_reward') as TokenTransaction['txType'],
    amount: numberValue(value.amount),
    title: text(value.title, 'مكافأة').slice(0, 120) || 'مكافأة',
    status:
      value.status === 'pending_delivery' || value.status === 'delivered'
        ? value.status
        : 'completed',
    createdAt: timestampValue(value.createdAt),
    updatedAt: timestampValue(value.updatedAt),
  };
}

export function normalizeFamilyData(value: unknown, uid: string): FamilyData {
  const raw = isRecord(value) ? value : {};
  const parentValue = raw.parent ?? raw.parentAccount ?? raw.user;
  const childrenValue = raw.children ?? raw.childrenList;
  const prizesValue = raw.customPrizes ?? raw.prizes;
  const transactionsValue = raw.transactions;
  return {
    parent: normalizeParent(parentValue, uid),
    children: (Array.isArray(childrenValue) ? childrenValue : [])
      .map((item) => normalizeChild(item, uid))
      .filter((item): item is ChildAccount => Boolean(item))
      .slice(0, 20),
    customPrizes: (Array.isArray(prizesValue) ? prizesValue : [])
      .map((item) => normalizePrize(item, uid))
      .filter((item): item is CustomPrize => Boolean(item))
      .slice(0, 30),
    transactions: (Array.isArray(transactionsValue) ? transactionsValue : [])
      .map((item) => normalizeTransaction(item, uid))
      .filter((item): item is TokenTransaction => Boolean(item))
      .sort((a, b) => {
        const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
        const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
        return bTime - aTime;
      })
      .slice(0, 40),
    updatedAt: timestampValue(raw.updatedAt) ?? '',
  };
}

export function emptyFamilyData(): FamilyData {
  return { parent: null, children: [], customPrizes: [], transactions: [], updatedAt: '' };
}

function localKey(uid: string): string {
  return `${LOCAL_KEY_PREFIX}${uid}`;
}

function readLocalFamilyData(uid: string): FamilyData | null {
  if (typeof window === 'undefined') return null;
  const keys = [localKey(uid), ...LEGACY_KEY_PREFIXES.map((prefix) => `${prefix}${uid}`)];
  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as unknown;
      const data = normalizeFamilyData(parsed, uid);
      if (data.parent || data.children.length || data.customPrizes.length || data.transactions.length) {
        return data;
      }
    } catch {
      // Try the next legacy key.
    }
  }
  return null;
}

function writeLocalFamilyData(uid: string, data: FamilyData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(localKey(uid), JSON.stringify(data));
  } catch {
    // Local storage can be unavailable in private browsing; cloud sync still works.
  }
}

function notifyLocal(uid: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(FAMILY_DATA_EVENT, { detail: { uid } }));
}

function timeValue(value: string): number {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function cloudSessionUid(): Promise<string | null> {
  if (!isSupabaseAuthConfigured) return null;
  try {
    const { data } = await getSupabaseClient().auth.getSession();
    return data.session?.user.id ?? null;
  } catch {
    return null;
  }
}

async function upsertCloudFamilyData(uid: string, data: FamilyData): Promise<boolean> {
  if (!isSupabaseAuthConfigured || (await cloudSessionUid()) !== uid) return false;
  const { error } = await getSupabaseClient()
    .from('alfa_family_data')
    .upsert(
      { user_id: uid, data, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
  if (error) {
    console.warn('[FamilyStore] Cloud sync unavailable; local backup retained.', error.message);
    return false;
  }
  return true;
}

export async function loadFamilyData(uid: string): Promise<FamilyData> {
  const local = readLocalFamilyData(uid);
  if (!isSupabaseAuthConfigured || (await cloudSessionUid()) !== uid) {
    return local ?? emptyFamilyData();
  }

  try {
    const { data: row, error } = await getSupabaseClient()
      .from('alfa_family_data')
      .select('data,updated_at')
      .eq('user_id', uid)
      .maybeSingle();
    if (error) throw error;
    if (!row) {
      if (local) await upsertCloudFamilyData(uid, local);
      return local ?? emptyFamilyData();
    }
    const cloud = normalizeFamilyData(row.data, uid);
    cloud.updatedAt = text(row.updated_at);
    if (!local || timeValue(cloud.updatedAt) >= timeValue(local.updatedAt)) {
      writeLocalFamilyData(uid, cloud);
      return cloud;
    }
    // A newer local backup is migrated to Supabase instead of being discarded.
    await upsertCloudFamilyData(uid, local);
    return local;
  } catch (error) {
    console.warn('[FamilyStore] Using local family data backup.', error);
    return local ?? emptyFamilyData();
  }
}

export async function saveFamilyData(uid: string, value: FamilyData): Promise<boolean> {
  const data = normalizeFamilyData(value, uid);
  data.updatedAt = new Date().toISOString();
  writeLocalFamilyData(uid, data);
  notifyLocal(uid);
  return upsertCloudFamilyData(uid, data);
}

const mutationQueues = new Map<string, Promise<void>>();

export async function mutateFamilyData<T>(
  uid: string,
  updater: (data: FamilyData) => T | Promise<T>
): Promise<T> {
  const previous = (mutationQueues.get(uid) ?? Promise.resolve()).catch(() => {});
  let result: T | undefined;
  const run = previous.then(async () => {
    const current = await loadFamilyData(uid);
    result = await updater(current);
    await saveFamilyData(uid, current);
  });
  const settled = run.then(
    () => undefined,
    () => undefined
  );
  mutationQueues.set(uid, settled);
  try {
    await run;
    return result as T;
  } finally {
    if (mutationQueues.get(uid) === settled) mutationQueues.delete(uid);
  }
}

export function subscribeFamilyData(
  uid: string,
  callback: (data: FamilyData) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = (event: Event) => {
    const detail = (event as CustomEvent<{ uid?: string }>).detail;
    if (detail?.uid && detail.uid !== uid) return;
    void loadFamilyData(uid).then(callback).catch(() => {});
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === localKey(uid)) void loadFamilyData(uid).then(callback).catch(() => {});
  };
  window.addEventListener(FAMILY_DATA_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  const interval = window.setInterval(() => {
    void loadFamilyData(uid).then(callback).catch(() => {});
  }, 5000);
  return () => {
    window.removeEventListener(FAMILY_DATA_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
    window.clearInterval(interval);
  };
}
