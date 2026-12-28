import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  ChildAccount,
  CustomPrize,
  ParentAccount,
  TokenTransaction,
} from '../types/account';
import { hashParentPin, NO_PIN_HASH } from '../services/familyService';

interface FamilyContextValue {
  authReady: boolean;
  authUser: User | null;
  linkedProviders: string[];
  parentAccount: ParentAccount | null;
  parentLoading: boolean;
  parentResolved: boolean;
  hasPinSet: boolean;
  childrenList: ChildAccount[];
  customPrizes: CustomPrize[];
  transactions: TokenTransaction[];
  activeChildId: string | null;
  activeChild: ChildAccount | null;
  isChildMode: boolean;
  coPlayChildId: string | null;
  coPlayChild: ChildAccount | null;
  activeAvatarUrl: string | null;
  hasCustomAvatar: boolean;
  authModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  switchToChild: (childId: string) => void;
  switchToParentWithPin: (pin: string) => Promise<boolean>;
  verifyParentPin: (pin: string) => Promise<boolean>;
  startCoPlay: (childId: string) => void;
  stopCoPlay: () => void;
  setActiveAvatar: (dataUrl: string) => void;
  clearActiveAvatar: () => void;
  refreshAuthUser: () => void;
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

const ACTIVE_CHILD_STORAGE_KEY = 'alfa_games_active_child_id';
const COPLAY_CHILD_STORAGE_KEY = 'alfa_games_coplay_child_id';
const AVATARS_STORAGE_KEY = 'alfa_profile_avatars_v1';

function loadAvatarMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AVATARS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.startsWith('data:image/')) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export const FamilyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authVersion, setAuthVersion] = useState(0);
  const [avatarMap, setAvatarMap] = useState<Record<string, string>>(() => loadAvatarMap());
  const [parentAccount, setParentAccount] = useState<ParentAccount | null>(null);
  const [parentLoading, setParentLoading] = useState(false);
  const [parentResolvedUid, setParentResolvedUid] = useState<string | null>(null);
  const [childrenList, setChildrenList] = useState<ChildAccount[]>([]);
  const [customPrizes, setCustomPrizes] = useState<CustomPrize[]>([]);
  const [transactions, setTransactions] = useState<TokenTransaction[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeChildId, setActiveChildId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(ACTIVE_CHILD_STORAGE_KEY) || null;
  });
  const [coPlayChildId, setCoPlayChildId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(COPLAY_CHILD_STORAGE_KEY) || null;
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthVersion((v) => v + 1);
      setAuthReady(true);
      if (!user) {
        setParentAccount(null);
        setChildrenList([]);
        setCustomPrizes([]);
        setTransactions([]);
        setParentLoading(false);
        setParentResolvedUid(null);
        setActiveChildId(null);
        setCoPlayChildId(null);
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(ACTIVE_CHILD_STORAGE_KEY);
          window.sessionStorage.removeItem(COPLAY_CHILD_STORAGE_KEY);
        }
      }
    });
    return unsub;
  }, []);

  const uid = authUser?.uid ?? null;
  const emailVerified = Boolean(authUser?.emailVerified);

  useEffect(() => {
    if (!authReady || !uid || !emailVerified) {
      setParentLoading(false);
      return;
    }

    setParentLoading(true);
    const parentPath = `users/${uid}`;
    const unsubParent = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        setParentAccount(snap.exists() ? (snap.data() as ParentAccount) : null);
        setParentResolvedUid(uid);
        setParentLoading(false);
      },
      (err) => {
        setParentResolvedUid(uid);
        setParentLoading(false);
        console.warn(`[FamilyContext] Failed to listen to ${parentPath}:`, err);
      }
    );

    const childrenPath = `users/${uid}/children`;
    const unsubChildren = onSnapshot(
      query(collection(db, 'users', uid, 'children'), limit(20)),
      (snap) => {
        setChildrenList(snap.docs.map((d) => d.data() as ChildAccount));
      },
      (err) => console.warn(`[FamilyContext] Failed to listen to ${childrenPath}:`, err)
    );

    const prizesPath = `users/${uid}/customPrizes`;
    const unsubPrizes = onSnapshot(
      query(collection(db, 'users', uid, 'customPrizes'), limit(30)),
      (snap) => {
        setCustomPrizes(snap.docs.map((d) => d.data() as CustomPrize));
      },
      (err) => console.warn(`[FamilyContext] Failed to listen to ${prizesPath}:`, err)
    );

    const txPath = `users/${uid}/transactions`;
    const unsubTx = onSnapshot(
      query(collection(db, 'users', uid, 'transactions'), orderBy('createdAt', 'desc'), limit(40)),
      (snap) => {
        setTransactions(snap.docs.map((d) => d.data() as TokenTransaction));
      },
      (err) => console.warn(`[FamilyContext] Failed to listen to ${txPath}:`, err)
    );

    return () => {
      unsubParent();
      unsubChildren();
      unsubPrizes();
      unsubTx();
    };
  }, [authReady, uid, emailVerified]);

  const activeChild = useMemo(
    () => (activeChildId ? childrenList.find((c) => c.id === activeChildId) ?? null : null),
    [activeChildId, childrenList]
  );

  const coPlayChild = useMemo(
    () => (coPlayChildId ? childrenList.find((c) => c.id === coPlayChildId) ?? null : null),
    [coPlayChildId, childrenList]
  );

  useEffect(() => {
    if (activeChildId && childrenList.length > 0 && !activeChild) {
      setActiveChildId(null);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(ACTIVE_CHILD_STORAGE_KEY);
      }
    }
  }, [activeChildId, activeChild, childrenList.length]);

  useEffect(() => {
    if (coPlayChildId && childrenList.length > 0 && !coPlayChild) {
      setCoPlayChildId(null);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(COPLAY_CHILD_STORAGE_KEY);
      }
    }
  }, [coPlayChildId, coPlayChild, childrenList.length]);

  const hasPinSet = Boolean(parentAccount && parentAccount.parentPinHash !== NO_PIN_HASH);

  const switchToChild = useCallback((childId: string) => {
    setCoPlayChildId(null);
    setActiveChildId(childId);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(COPLAY_CHILD_STORAGE_KEY);
      window.sessionStorage.setItem(ACTIVE_CHILD_STORAGE_KEY, childId);
    }
  }, []);

  const startCoPlay = useCallback((childId: string) => {
    setActiveChildId(null);
    setCoPlayChildId(childId);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(ACTIVE_CHILD_STORAGE_KEY);
      window.sessionStorage.setItem(COPLAY_CHILD_STORAGE_KEY, childId);
    }
  }, []);

  const stopCoPlay = useCallback(() => {
    setCoPlayChildId(null);
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(COPLAY_CHILD_STORAGE_KEY);
    }
  }, []);

  const verifyParentPin = useCallback(
    async (pin: string): Promise<boolean> => {
      if (!parentAccount) return false;
      if (parentAccount.parentPinHash === NO_PIN_HASH) return true;
      const hashed = await hashParentPin(pin);
      return hashed === parentAccount.parentPinHash;
    },
    [parentAccount]
  );

  const switchToParentWithPin = useCallback(
    async (pin: string): Promise<boolean> => {
      const ok = await verifyParentPin(pin);
      if (ok) {
        setActiveChildId(null);
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(ACTIVE_CHILD_STORAGE_KEY);
        }
      }
      return ok;
    },
    [verifyParentPin]
  );

  const activeAvatarKey =
    activeChild ? `child:${activeChild.id}` : authUser ? `parent:${authUser.uid}` : 'guest';

  const customAvatarForActive = avatarMap[activeAvatarKey] ?? null;
  const activeAvatarUrl =
    customAvatarForActive || (!activeChild ? authUser?.photoURL ?? null : null);

  const setActiveAvatar = useCallback(
    (dataUrl: string) => {
      setAvatarMap((prev) => {
        const next = { ...prev, [activeAvatarKey]: dataUrl };
        try {
          window.localStorage.setItem(AVATARS_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [activeAvatarKey]
  );

  const clearActiveAvatar = useCallback(() => {
    setAvatarMap((prev) => {
      const next = { ...prev };
      delete next[activeAvatarKey];
      try {
        window.localStorage.setItem(AVATARS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, [activeAvatarKey]);

  const refreshAuthUser = useCallback(() => {
    setAuthUser(auth.currentUser);
    setAuthVersion((v) => v + 1);
  }, []);

  const linkedProviders = useMemo(() => {
    void authVersion;
    return auth.currentUser?.providerData?.map((p) => p.providerId).filter(Boolean) ?? [];
  }, [authVersion, authUser]);

  const openAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);
  const parentResolved = Boolean(uid && emailVerified && parentResolvedUid === uid && !parentLoading);

  const value: FamilyContextValue = {
    authReady,
    authUser,
    linkedProviders,
    parentAccount,
    parentLoading,
    parentResolved,
    hasPinSet,
    childrenList,
    customPrizes,
    transactions,
    activeChildId: activeChild ? activeChild.id : null,
    activeChild,
    isChildMode: Boolean(activeChild),
    coPlayChildId: coPlayChild ? coPlayChild.id : null,
    coPlayChild,
    activeAvatarUrl,
    hasCustomAvatar: Boolean(customAvatarForActive),
    authModalOpen,
    openAuthModal,
    closeAuthModal,
    switchToChild,
    switchToParentWithPin,
    verifyParentPin,
    startCoPlay,
    stopCoPlay,
    setActiveAvatar,
    clearActiveAvatar,
    refreshAuthUser,
  };

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
};

export function useFamily(): FamilyContextValue {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error('useFamily must be used inside FamilyProvider');
  return ctx;
}
