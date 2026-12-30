import {
  CHILD_WELCOME_TOKENS,
  DAILY_FREE_TOKENS,
  PARENT_WELCOME_TOKENS,
} from '../data/rewardsCatalog';
import type {
  ChildAccount,
  ChildAgeGroup,
  ChildAvatarIcon,
  ParentAccount,
  ParentRole,
  TokenPackageItem,
  TokenTransaction,
} from '../types/account';
import type { AppAuthUser } from '../types/auth';
import type { UserProgress } from '../types/game';
import { loadFamilyData, mutateFamilyData } from './familyStore';
import {
  mapSupabaseAuthError,
  refreshSupabaseUser,
  sendSupabaseVerificationEmail,
  signInWithEmail,
  signOutSupabase,
  signUpWithEmail,
} from './supabaseAuth';

export { signInWithEmail, signUpWithEmail } from './supabaseAuth';

function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function clampString(val: string, maxLen: number, fallback = ''): string {
  const trimmed = String(val ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function clampStringList(list: string[], maxItems: number, maxItemLen = 64): string[] {
  const cleaned = list
    .map((item) => String(item ?? '').trim().slice(0, maxItemLen))
    .filter((item) => item.length > 0);
  return cleaned.slice(0, maxItems);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function now(): string {
  return new Date().toISOString();
}

export const NO_PIN_HASH = '0'.repeat(64);

export async function hashParentPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  const data = new TextEncoder().encode(`alfa_games_family_pin:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function mapAuthErrorToArabic(error: unknown, providerLabel = 'الحساب'): string {
  return mapSupabaseAuthError(error, providerLabel);
}

export async function sendVerificationEmailToCurrentUser(): Promise<void> {
  const user = await refreshSupabaseUser();
  if (!user?.email) throw new Error('يجب تسجيل الدخول أولاً.');
  await sendSupabaseVerificationEmail(user.email);
}

export async function reloadCurrentUser(): Promise<boolean> {
  const user = await refreshSupabaseUser();
  return Boolean(user?.emailVerified);
}

export async function signOutAccount(): Promise<void> {
  await signOutSupabase();
}

function transaction(
  parentUid: string,
  profileId: string,
  profileName: string,
  txType: TokenTransaction['txType'],
  amount: number,
  title: string,
  status: TokenTransaction['status'] = 'completed'
): TokenTransaction {
  const timestamp = now();
  return {
    id: generateSafeId('tx'),
    parentUid,
    profileId,
    profileName: clampString(profileName, 60, 'الحساب'),
    txType,
    amount,
    title: clampString(title, 120, 'مكافأة'),
    status,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function addTransaction(data: { transactions: TokenTransaction[] }, tx: TokenTransaction): void {
  data.transactions = [tx, ...data.transactions].slice(0, 40);
}

function profileFor(
  data: { parent: ParentAccount | null; children: ChildAccount[] },
  childId: string | null
): ParentAccount | ChildAccount | null {
  return childId ? data.children.find((child) => child.id === childId) ?? null : data.parent;
}

export async function registerParentAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  parentRole: ParentRole;
  pin?: string;
  initialBonusTokens?: number;
  initialProgress?: UserProgress;
}): Promise<void> {
  const { uid, email, displayName, parentRole, pin, initialBonusTokens = 0, initialProgress } = params;
  const pinHash = pin && /^\d{4}$/.test(pin.trim()) ? await hashParentPin(pin) : NO_PIN_HASH;
  const welcomeAmount = clampNumber(PARENT_WELCOME_TOKENS + initialBonusTokens, 0, 10000000);
  const safeName = clampString(
    displayName,
    60,
    parentRole === 'father' ? 'الأب' : parentRole === 'mother' ? 'الأم' : 'لاعب'
  );

  await mutateFamilyData(uid, (data) => {
    const existing = data.parent;
    const timestamp = now();
    const legacyCoins = clampNumber(initialProgress?.coins ?? 0, 0, 10000000);
    const carriedCoins = clampNumber(initialBonusTokens, 0, 10000000);
    const startingTokens = existing
      ? existing.tokens
      : clampNumber(
          welcomeAmount + Math.max(0, legacyCoins - carriedCoins),
          0,
          10000000
        );
    const registrationBadge = parentRole === 'player' ? 'لاعب مسجل' : 'مؤسس العائلة';
    data.parent = {
      uid,
      email: clampString(email, 150, 'user@alfagames.app'),
      displayName: safeName,
      parentRole,
      parentPinHash: pinHash,
      tokens: startingTokens,
      totalEarnedTokens: existing ? existing.totalEarnedTokens : startingTokens,
      lastFreeClaimDate: existing?.lastFreeClaimDate ?? '',
      dailyCompletedDates:
        existing?.dailyCompletedDates ?? initialProgress?.dailyCompletedDates ?? [],
      dailyStreak: existing?.dailyStreak ?? initialProgress?.dailyStreak ?? 0,
      timeChallengeWins:
        existing?.timeChallengeWins ?? initialProgress?.timeChallengeWins ?? 0,
      aiChallengeWins: existing?.aiChallengeWins ?? initialProgress?.aiChallengeWins ?? 0,
      masteredRuleIds:
        existing?.masteredRuleIds ?? initialProgress?.masteredRuleIds ?? [],
      badges: existing?.badges?.length
        ? existing.badges
        : clampStringList([...(initialProgress?.badges ?? []), registrationBadge], 30),
      redeemedPrizeIds: existing?.redeemedPrizeIds ?? [],
      favorites: existing?.favorites ?? initialProgress?.favorites ?? [],
      recentIds: existing?.recentIds ?? initialProgress?.recentIds ?? [],
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    };
    if (!existing) {
      addTransaction(
        data,
        transaction(
          uid,
          'parent',
          safeName,
          'welcome_bonus',
          welcomeAmount,
          parentRole === 'player'
            ? 'هدية الترحيب لتسجيل الحساب'
            : 'هدية الترحيب لتسجيل حساب العائلة'
        )
      );
    }
  });
}

export async function registerChildAccount(params: {
  parentUid: string;
  displayName: string;
  ageGroup: ChildAgeGroup;
  avatarIcon: ChildAvatarIcon;
}): Promise<string> {
  const { parentUid, displayName, ageGroup, avatarIcon } = params;
  const childId = generateSafeId('child');
  const safeName = clampString(displayName, 50, 'بطل صغير');
  await mutateFamilyData(parentUid, (data) => {
    if (!data.parent) throw new Error('أكمل إنشاء الحساب الرئيسي أولاً.');
    const timestamp = now();
    data.children = [
      ...data.children,
      {
        id: childId,
        parentUid,
        displayName: safeName,
        ageGroup,
        avatarIcon,
        tokens: CHILD_WELCOME_TOKENS,
        totalEarnedTokens: CHILD_WELCOME_TOKENS,
        lastFreeClaimDate: '',
        dailyCompletedDates: [],
        dailyStreak: 0,
        timeChallengeWins: 0,
        aiChallengeWins: 0,
        masteredRuleIds: [],
        badges: ['نجم العائلة'],
        redeemedPrizeIds: [],
        favorites: [],
        recentIds: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      },
    ].slice(0, 20);
    addTransaction(
      data,
      transaction(
        parentUid,
        childId,
        safeName,
        'welcome_bonus',
        CHILD_WELCOME_TOKENS,
        `هدية تسجيل حساب الطفل (${safeName})`
      )
    );
  });
  return childId;
}

export async function deleteChildAccount(parentUid: string, childId: string): Promise<void> {
  await mutateFamilyData(parentUid, (data) => {
    data.children = data.children.filter((child) => child.id !== childId);
  });
}

export async function claimDailyFreeTokens(params: {
  parentUid: string;
  childId: string | null;
  profileName: string;
  todayKey: string;
}): Promise<number> {
  const { parentUid, childId, profileName, todayKey } = params;
  return mutateFamilyData(parentUid, (data) => {
    const profile = profileFor(data, childId);
    if (!profile || profile.lastFreeClaimDate === todayKey) return 0;
    profile.tokens = clampNumber(profile.tokens + DAILY_FREE_TOKENS, 0, 10000000);
    profile.totalEarnedTokens = clampNumber(
      profile.totalEarnedTokens + DAILY_FREE_TOKENS,
      0,
      10000000
    );
    profile.lastFreeClaimDate = clampString(todayKey, 20);
    profile.updatedAt = now();
    addTransaction(
      data,
      transaction(
        parentUid,
        childId ?? 'parent',
        profileName,
        'free_daily',
        DAILY_FREE_TOKENS,
        `توكنز مجانية يومية (${todayKey})`
      )
    );
    return DAILY_FREE_TOKENS;
  });
}

export async function giftTokensToChild(params: {
  parentUid: string;
  childId: string;
  childName: string;
  amount: number;
  reason: string;
}): Promise<void> {
  const { parentUid, childId, childName, amount, reason } = params;
  const safeAmount = clampNumber(amount, 5, 5000);
  await mutateFamilyData(parentUid, (data) => {
    const child = data.children.find((item) => item.id === childId);
    if (!child) throw new Error('حساب الطفل غير موجود');
    child.tokens = clampNumber(child.tokens + safeAmount, 0, 10000000);
    child.totalEarnedTokens = clampNumber(child.totalEarnedTokens + safeAmount, 0, 10000000);
    child.updatedAt = now();
    addTransaction(
      data,
      transaction(
        parentUid,
        childId,
        childName,
        'parent_gift',
        safeAmount,
        reason || 'مكافأة تشجيعية من الأب أو الأم'
      )
    );
  });
}

export async function purchaseTokenPackage(params: {
  parentUid: string;
  targetChildId: string | null;
  targetName: string;
  pkg: TokenPackageItem;
}): Promise<number> {
  const { parentUid, targetChildId, targetName, pkg } = params;
  const totalPackTokens = clampNumber(pkg.baseTokens + pkg.bonusTokens, 10, 100000);
  return mutateFamilyData(parentUid, (data) => {
    const profile = profileFor(data, targetChildId);
    if (!profile) throw new Error('الحساب المستهدف غير موجود');
    profile.tokens = clampNumber(profile.tokens + totalPackTokens, 0, 10000000);
    profile.updatedAt = now();
    addTransaction(
      data,
      transaction(
        parentUid,
        targetChildId ?? 'parent',
        targetName,
        'purchase',
        totalPackTokens,
        `شراء ${pkg.title} (${pkg.priceLabel})`
      )
    );
    return totalPackTokens;
  });
}

export async function redeemPrizeWithTokens(params: {
  parentUid: string;
  childId: string | null;
  profileName: string;
  prizeId: string;
  prizeTitle: string;
  costTokens: number;
  requiresParentDelivery: boolean;
  badgeText?: string;
}): Promise<void> {
  const {
    parentUid,
    childId,
    profileName,
    prizeId,
    prizeTitle,
    costTokens,
    requiresParentDelivery,
    badgeText,
  } = params;
  const safeCost = clampNumber(costTokens, 1, 1000000);
  await mutateFamilyData(parentUid, (data) => {
    const profile = profileFor(data, childId);
    if (!profile) throw new Error('الملف غير موجود');
    if (profile.tokens < safeCost) {
      throw new Error('رصيد التوكنز غير كافٍ لاستبدال هذه الجائزة');
    }
    profile.tokens = clampNumber(profile.tokens - safeCost, 0, 10000000);
    profile.redeemedPrizeIds = clampStringList(
      [...profile.redeemedPrizeIds, prizeId],
      60
    );
    if (badgeText && !profile.badges.includes(badgeText)) {
      profile.badges = clampStringList([...profile.badges, badgeText], 30);
    }
    profile.updatedAt = now();
    addTransaction(
      data,
      transaction(
        parentUid,
        childId ?? 'parent',
        profileName,
        'redeem_prize',
        -safeCost,
        `استبدال جائزة: ${prizeTitle}`,
        requiresParentDelivery ? 'pending_delivery' : 'completed'
      )
    );
  });
}

export async function createCustomFamilyPrize(params: {
  parentUid: string;
  title: string;
  description: string;
  costTokens: number;
}): Promise<void> {
  const { parentUid, title, description, costTokens } = params;
  await mutateFamilyData(parentUid, (data) => {
    if (!data.parent) throw new Error('الحساب الرئيسي غير موجود');
    const timestamp = now();
    data.customPrizes = [
      {
        id: generateSafeId('custom_prize'),
        parentUid,
        title: clampString(title, 80, 'جائزة عائلية'),
        description: clampString(description, 200, 'مكافأة خاصة من الوالدين'),
        costTokens: clampNumber(costTokens, 10, 100000),
        createdAt: timestamp,
        updatedAt: timestamp,
      },
      ...data.customPrizes,
    ].slice(0, 30);
  });
}

export async function deleteCustomFamilyPrize(parentUid: string, prizeId: string): Promise<void> {
  await mutateFamilyData(parentUid, (data) => {
    data.customPrizes = data.customPrizes.filter((prize) => prize.id !== prizeId);
  });
}

export async function upgradeToFamilyMode(params: {
  uid: string;
  parentRole: 'father' | 'mother';
  pin: string;
}): Promise<void> {
  const { uid, parentRole, pin } = params;
  const pinHash = await hashParentPin(pin);
  await mutateFamilyData(uid, (data) => {
    if (!data.parent) throw new Error('الحساب الرئيسي غير موجود');
    data.parent.parentRole = parentRole;
    data.parent.parentPinHash = pinHash;
    data.parent.updatedAt = now();
  });
}

export async function awardCoPlayBonus(params: {
  parentUid: string;
  childId: string;
  parentName: string;
  childName: string;
  amount: number;
  gameTitle: string;
}): Promise<void> {
  const { parentUid, childId, parentName, childName, amount, gameTitle } = params;
  const safeAmount = clampNumber(amount, 5, 1000);
  await mutateFamilyData(parentUid, (data) => {
    const parent = data.parent;
    const child = data.children.find((item) => item.id === childId);
    if (!parent || !child) return;
    for (const profile of [parent, child]) {
      profile.tokens = clampNumber(profile.tokens + safeAmount, 0, 10000000);
      profile.totalEarnedTokens = clampNumber(
        profile.totalEarnedTokens + safeAmount,
        0,
        10000000
      );
      profile.updatedAt = now();
    }
    addTransaction(
      data,
      transaction(
        parentUid,
        'parent',
        parentName,
        'game_reward',
        safeAmount,
        `لعب مشترك مع ${childName}: ${gameTitle}`
      )
    );
    addTransaction(
      data,
      transaction(
        parentUid,
        childId,
        childName,
        'game_reward',
        safeAmount,
        `لعب مشترك مع ${parentName}: ${gameTitle}`
      )
    );
  });
}

export async function markPrizeDelivered(parentUid: string, txId: string): Promise<void> {
  await mutateFamilyData(parentUid, (data) => {
    const tx = data.transactions.find((item) => item.id === txId);
    if (tx) {
      tx.status = 'delivered';
      tx.updatedAt = now();
    }
  });
}

export async function syncWalletAndProgress(params: {
  parentUid: string;
  childId: string | null;
  updates: {
    tokens: number;
    totalEarnedTokens: number;
    dailyCompletedDates: string[];
    dailyStreak: number;
    timeChallengeWins: number;
    aiChallengeWins: number;
    masteredRuleIds: string[];
    badges: string[];
    favorites: string[];
    recentIds: string[];
  };
  rewardLog?: {
    profileName: string;
    amount: number;
    title: string;
  };
}): Promise<void> {
  const { parentUid, childId, updates, rewardLog } = params;
  await mutateFamilyData(parentUid, (data) => {
    const profile = profileFor(data, childId);
    if (!profile) return;
    profile.tokens = clampNumber(updates.tokens, 0, 10000000);
    profile.totalEarnedTokens = clampNumber(updates.totalEarnedTokens, 0, 10000000);
    profile.dailyCompletedDates = clampStringList(updates.dailyCompletedDates, 60);
    profile.dailyStreak = clampNumber(updates.dailyStreak, 0, 5000);
    profile.timeChallengeWins = clampNumber(updates.timeChallengeWins, 0, 100000);
    profile.aiChallengeWins = clampNumber(updates.aiChallengeWins, 0, 100000);
    profile.masteredRuleIds = clampStringList(updates.masteredRuleIds, 30);
    profile.badges = clampStringList(updates.badges, 30);
    profile.favorites = clampStringList(updates.favorites, 90);
    profile.recentIds = clampStringList(updates.recentIds, 10);
    profile.updatedAt = now();
    if (rewardLog && rewardLog.amount > 0) {
      addTransaction(
        data,
        transaction(
          parentUid,
          childId ?? 'parent',
          rewardLog.profileName,
          'game_reward',
          clampNumber(rewardLog.amount, 1, 1000000),
          rewardLog.title
        )
      );
    }
  });
}

// Kept for callers that need to inspect the current account without Firebase.
export async function getCurrentAccountUser(): Promise<AppAuthUser | null> {
  return refreshSupabaseUser();
}

// Exposed for migration tools and diagnostics; no credentials are included.
export { loadFamilyData };
