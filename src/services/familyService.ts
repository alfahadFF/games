import {
  linkWithPopup,
  reload,
  sendEmailVerification,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  CHILD_WELCOME_TOKENS,
  DAILY_FREE_TOKENS,
  PARENT_WELCOME_TOKENS,
} from '../data/rewardsCatalog';
import {
  ChildAccount,
  ChildAgeGroup,
  ChildAvatarIcon,
  ParentAccount,
  ParentRole,
  TokenPackageItem,
  TxStatus,
  TxType,
} from '../types/account';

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

export const NO_PIN_HASH = '0'.repeat(64);

export async function hashParentPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  const data = new TextEncoder().encode(`alfa_games_family_pin:${normalized}`);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function mapAuthErrorToArabic(error: unknown, providerLabel = 'الحساب'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code ?? '')
      : '';

  if (code === 'auth/operation-not-allowed') {
    return `ميزة ${providerLabel} غير مفعّلة في إعدادات مشروع Firebase.`;
  }
  if (
    code === 'auth/credential-already-in-use' ||
    code === 'auth/account-exists-with-different-credential'
  ) {
    return 'هذا الحساب مستخدم أو مرتبط بالفعل بحساب آخر. سجّل الدخول بالحساب الأصلي أو اختر حساباً مختلفاً.';
  }
  if (code === 'auth/provider-already-linked') {
    return 'الحساب مربوط بالفعل بهذه المنصة.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إغلاق نافذة المصادقة قبل إتمام العملية.';
  }
  if (code === 'auth/popup-blocked') {
    return 'المتصفح حجب النافذة المنبثقة — يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'النطاق الحالي بحاجة للإضافة ضمن Authorized Domains في إعدادات Firebase.';
  }
  return `تعذر إتمام عملية ${providerLabel}. يرجى المحاولة مرة أخرى.`;
}

export async function signInWithGoogle(): Promise<void> {
  await signInWithPopup(auth, googleProvider);
}

export async function linkAccountWithGoogle(): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('يجب تسجيل الدخول أولاً.');
  }
  await linkWithPopup(auth.currentUser, googleProvider);
}

export async function sendVerificationEmailToCurrentUser(): Promise<void> {
  if (auth.currentUser && !auth.currentUser.emailVerified) {
    await sendEmailVerification(auth.currentUser);
  }
}

export async function reloadCurrentUser(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  return Boolean(auth.currentUser.emailVerified);
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function registerParentAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  parentRole: ParentRole;
  pin?: string;
  initialBonusTokens?: number;
}): Promise<void> {
  const { uid, email, displayName, parentRole, pin, initialBonusTokens = 0 } = params;
  const pinHash = pin && /^\d{4}$/.test(pin.trim()) ? await hashParentPin(pin) : NO_PIN_HASH;
  const welcomeAmount = clampNumber(PARENT_WELCOME_TOKENS + initialBonusTokens, 0, 10000000);
  const userRef = doc(db, 'users', uid);
  const txId = generateSafeId('tx_welcome');
  const txRef = doc(db, 'users', uid, 'transactions', txId);

  const defaultName =
    parentRole === 'father' ? 'الأب' : parentRole === 'mother' ? 'الأم' : 'لاعب';
  const safeName = clampString(displayName, 60, defaultName);

  const batch = writeBatch(db);
  batch.set(userRef, {
    uid,
    email: clampString(email, 150, 'user@alfagames.app'),
    displayName: safeName,
    parentRole,
    parentPinHash: pinHash,
    tokens: welcomeAmount,
    totalEarnedTokens: welcomeAmount,
    lastFreeClaimDate: '',
    dailyCompletedDates: [],
    dailyStreak: 0,
    timeChallengeWins: 0,
    aiChallengeWins: 0,
    masteredRuleIds: [],
    badges: [parentRole === 'player' ? 'لاعب مسجل' : 'مؤسس العائلة'],
    redeemedPrizeIds: [],
    favorites: [],
    recentIds: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(txRef, {
    id: txId,
    parentUid: uid,
    profileId: 'parent',
    profileName: safeName,
    txType: 'welcome_bonus' as TxType,
    amount: welcomeAmount,
    title:
      parentRole === 'player'
        ? 'هدية الترحيب لتسجيل الحساب'
        : 'هدية الترحيب لتسجيل حساب العائلة',
    status: 'completed' as TxStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function registerChildAccount(params: {
  parentUid: string;
  displayName: string;
  ageGroup: ChildAgeGroup;
  avatarIcon: ChildAvatarIcon;
}): Promise<string> {
  const { parentUid, displayName, ageGroup, avatarIcon } = params;
  const childId = generateSafeId('child');
  const childRef = doc(db, 'users', parentUid, 'children', childId);
  const txId = generateSafeId('tx_child_welcome');
  const txRef = doc(db, 'users', parentUid, 'transactions', txId);
  const safeName = clampString(displayName, 50, 'بطل صغير');

  const batch = writeBatch(db);
  batch.set(childRef, {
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
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(txRef, {
    id: txId,
    parentUid,
    profileId: childId,
    profileName: safeName,
    txType: 'welcome_bonus' as TxType,
    amount: CHILD_WELCOME_TOKENS,
    title: `هدية تسجيل حساب الطفل (${safeName})`,
    status: 'completed' as TxStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return childId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${parentUid}/children/${childId}`);
  }
}

export async function deleteChildAccount(parentUid: string, childId: string): Promise<void> {
  const path = `users/${parentUid}/children/${childId}`;
  try {
    await deleteDoc(doc(db, 'users', parentUid, 'children', childId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function claimDailyFreeTokens(params: {
  parentUid: string;
  childId: string | null;
  profileName: string;
  todayKey: string;
}): Promise<number> {
  const { parentUid, childId, profileName, todayKey } = params;
  const profileRef = childId
    ? doc(db, 'users', parentUid, 'children', childId)
    : doc(db, 'users', parentUid);
  const profilePath = childId ? `users/${parentUid}/children/${childId}` : `users/${parentUid}`;
  const txId = generateSafeId('tx_free');
  const txRef = doc(db, 'users', parentUid, 'transactions', txId);

  try {
    const awarded = await runTransaction(db, async (tx) => {
      const snap = await tx.get(profileRef);
      if (!snap.exists()) return 0;
      const data = snap.data() as ParentAccount | ChildAccount;
      if (data.lastFreeClaimDate === todayKey) {
        return 0;
      }

      const nextTokens = clampNumber((data.tokens ?? 0) + DAILY_FREE_TOKENS, 0, 10000000);
      const nextEarned = clampNumber((data.totalEarnedTokens ?? 0) + DAILY_FREE_TOKENS, 0, 10000000);

      tx.update(profileRef, {
        tokens: nextTokens,
        totalEarnedTokens: nextEarned,
        lastFreeClaimDate: clampString(todayKey, 20),
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        id: txId,
        parentUid,
        profileId: childId ?? 'parent',
        profileName: clampString(profileName, 60, 'الحساب'),
        txType: 'free_daily' as TxType,
        amount: DAILY_FREE_TOKENS,
        title: `توكنز مجانية يومية (${todayKey})`,
        status: 'completed' as TxStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return DAILY_FREE_TOKENS;
    });
    return awarded;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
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
  const childRef = doc(db, 'users', parentUid, 'children', childId);
  const txId = generateSafeId('tx_gift');
  const txRef = doc(db, 'users', parentUid, 'transactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(childRef);
      if (!snap.exists()) throw new Error('حساب الطفل غير موجود');
      const data = snap.data() as ChildAccount;
      tx.update(childRef, {
        tokens: clampNumber((data.tokens ?? 0) + safeAmount, 0, 10000000),
        totalEarnedTokens: clampNumber((data.totalEarnedTokens ?? 0) + safeAmount, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
      tx.set(txRef, {
        id: txId,
        parentUid,
        profileId: childId,
        profileName: clampString(childName, 60, 'الطفل'),
        txType: 'parent_gift' as TxType,
        amount: safeAmount,
        title: clampString(reason || 'مكافأة تشجيعية من الأب أو الأم', 120),
        status: 'completed' as TxStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${parentUid}/children/${childId}`);
  }
}

export async function purchaseTokenPackage(params: {
  parentUid: string;
  targetChildId: string | null;
  targetName: string;
  pkg: TokenPackageItem;
}): Promise<number> {
  const { parentUid, targetChildId, targetName, pkg } = params;
  const totalPackTokens = clampNumber(pkg.baseTokens + pkg.bonusTokens, 10, 100000);
  const profileRef = targetChildId
    ? doc(db, 'users', parentUid, 'children', targetChildId)
    : doc(db, 'users', parentUid);
  const profilePath = targetChildId
    ? `users/${parentUid}/children/${targetChildId}`
    : `users/${parentUid}`;
  const txId = generateSafeId('tx_buy');
  const txRef = doc(db, 'users', parentUid, 'transactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(profileRef);
      if (!snap.exists()) throw new Error('الحساب المستهدف غير موجود');
      const data = snap.data() as ParentAccount | ChildAccount;

      tx.update(profileRef, {
        tokens: clampNumber((data.tokens ?? 0) + totalPackTokens, 0, 10000000),
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        id: txId,
        parentUid,
        profileId: targetChildId ?? 'parent',
        profileName: clampString(targetName, 60, 'الحساب'),
        txType: 'purchase' as TxType,
        amount: totalPackTokens,
        title: clampString(`شراء ${pkg.title} (${pkg.priceLabel})`, 120),
        status: 'completed' as TxStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    return totalPackTokens;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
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
  const profileRef = childId
    ? doc(db, 'users', parentUid, 'children', childId)
    : doc(db, 'users', parentUid);
  const profilePath = childId ? `users/${parentUid}/children/${childId}` : `users/${parentUid}`;
  const txId = generateSafeId('tx_redeem');
  const txRef = doc(db, 'users', parentUid, 'transactions', txId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(profileRef);
      if (!snap.exists()) throw new Error('الملف غير موجود');
      const data = snap.data() as ParentAccount | ChildAccount;
      const currentTokens = data.tokens ?? 0;
      if (currentTokens < safeCost) {
        throw new Error('رصيد التوكنز غير كافٍ لاستبدال هذه الجائزة');
      }

      const nextRedeemed = clampStringList(
        [...(data.redeemedPrizeIds ?? []), prizeId],
        60
      );
      const nextBadges =
        badgeText && !(data.badges ?? []).includes(badgeText)
          ? clampStringList([...(data.badges ?? []), badgeText], 30)
          : clampStringList(data.badges ?? [], 30);

      tx.update(profileRef, {
        tokens: clampNumber(currentTokens - safeCost, 0, 10000000),
        redeemedPrizeIds: nextRedeemed,
        badges: nextBadges,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        id: txId,
        parentUid,
        profileId: childId ?? 'parent',
        profileName: clampString(profileName, 60, 'الحساب'),
        txType: 'redeem_prize' as TxType,
        amount: -safeCost,
        title: clampString(`استبدال جائزة: ${prizeTitle}`, 120),
        status: (requiresParentDelivery ? 'pending_delivery' : 'completed') as TxStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('رصيد التوكنز غير كافٍ')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
}

export async function createCustomFamilyPrize(params: {
  parentUid: string;
  title: string;
  description: string;
  costTokens: number;
}): Promise<void> {
  const { parentUid, title, description, costTokens } = params;
  const prizeId = generateSafeId('custom_prize');
  const path = `users/${parentUid}/customPrizes/${prizeId}`;
  try {
    await setDoc(doc(db, 'users', parentUid, 'customPrizes', prizeId), {
      id: prizeId,
      parentUid,
      title: clampString(title, 80, 'جائزة عائلية'),
      description: clampString(description, 200, 'مكافأة خاصة من الوالدين'),
      costTokens: clampNumber(costTokens, 10, 100000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomFamilyPrize(parentUid: string, prizeId: string): Promise<void> {
  const path = `users/${parentUid}/customPrizes/${prizeId}`;
  try {
    await deleteDoc(doc(db, 'users', parentUid, 'customPrizes', prizeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upgradeToFamilyMode(params: {
  uid: string;
  parentRole: 'father' | 'mother';
  pin: string;
}): Promise<void> {
  const { uid, parentRole, pin } = params;
  const pinHash = await hashParentPin(pin);
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      parentRole,
      parentPinHash: pinHash,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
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
  const parentRef = doc(db, 'users', parentUid);
  const childRef = doc(db, 'users', parentUid, 'children', childId);
  const txParentRef = doc(db, 'users', parentUid, 'transactions', generateSafeId('tx_coop_p'));
  const txChildRef = doc(db, 'users', parentUid, 'transactions', generateSafeId('tx_coop_c'));

  try {
    await runTransaction(db, async (tx) => {
      const [pSnap, cSnap] = await Promise.all([tx.get(parentRef), tx.get(childRef)]);
      if (!pSnap.exists() || !cSnap.exists()) return;
      const pData = pSnap.data() as ParentAccount;
      const cData = cSnap.data() as ChildAccount;

      tx.update(parentRef, {
        tokens: clampNumber((pData.tokens ?? 0) + safeAmount, 0, 10000000),
        totalEarnedTokens: clampNumber((pData.totalEarnedTokens ?? 0) + safeAmount, 0, 10000000),
        updatedAt: serverTimestamp(),
      });
      tx.update(childRef, {
        tokens: clampNumber((cData.tokens ?? 0) + safeAmount, 0, 10000000),
        totalEarnedTokens: clampNumber((cData.totalEarnedTokens ?? 0) + safeAmount, 0, 10000000),
        updatedAt: serverTimestamp(),
      });

      tx.set(txParentRef, {
        id: txParentRef.id,
        parentUid,
        profileId: 'parent',
        profileName: clampString(parentName, 60, 'الوالد'),
        txType: 'game_reward' as TxType,
        amount: safeAmount,
        title: clampString(`لعب مشترك مع ${childName}: ${gameTitle}`, 120),
        status: 'completed' as TxStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(txChildRef, {
        id: txChildRef.id,
        parentUid,
        profileId: childId,
        profileName: clampString(childName, 60, 'الطفل'),
        txType: 'game_reward' as TxType,
        amount: safeAmount,
        title: clampString(`لعب مشترك مع ${parentName}: ${gameTitle}`, 120),
        status: 'completed' as TxStatus,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${parentUid}`);
  }
}

export async function markPrizeDelivered(parentUid: string, txId: string): Promise<void> {
  const path = `users/${parentUid}/transactions/${txId}`;
  try {
    await updateDoc(doc(db, 'users', parentUid, 'transactions', txId), {
      status: 'delivered',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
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
  const profileRef = childId
    ? doc(db, 'users', parentUid, 'children', childId)
    : doc(db, 'users', parentUid);
  const path = childId ? `users/${parentUid}/children/${childId}` : `users/${parentUid}`;

  const batch = writeBatch(db);
  batch.update(profileRef, {
    tokens: clampNumber(updates.tokens, 0, 10000000),
    totalEarnedTokens: clampNumber(updates.totalEarnedTokens, 0, 10000000),
    dailyCompletedDates: clampStringList(updates.dailyCompletedDates, 60),
    dailyStreak: clampNumber(updates.dailyStreak, 0, 5000),
    timeChallengeWins: clampNumber(updates.timeChallengeWins, 0, 100000),
    aiChallengeWins: clampNumber(updates.aiChallengeWins, 0, 100000),
    masteredRuleIds: clampStringList(updates.masteredRuleIds, 30),
    badges: clampStringList(updates.badges, 30),
    favorites: clampStringList(updates.favorites, 90),
    recentIds: clampStringList(updates.recentIds, 10),
    updatedAt: serverTimestamp(),
  });

  if (rewardLog && rewardLog.amount > 0) {
    const txId = generateSafeId('tx_reward');
    batch.set(doc(db, 'users', parentUid, 'transactions', txId), {
      id: txId,
      parentUid,
      profileId: childId ?? 'parent',
      profileName: clampString(rewardLog.profileName, 60, 'الحساب'),
      txType: 'game_reward' as TxType,
      amount: clampNumber(rewardLog.amount, 1, 1000000),
      title: clampString(rewardLog.title, 120, 'مكافأة تحدٍ'),
      status: 'completed' as TxStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
