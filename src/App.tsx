import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { ArrowUpDown, Award, Gift, Search, SlidersHorizontal, Sparkles, Swords, X } from 'lucide-react';
import { CATEGORIES, GAMES } from './data/gamesCatalog';
import { FilterId, GameCategoryId, LaunchMode, UserProgress } from './types/game';
import {
  CompetitiveState,
  GlobalLeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardPrizeClaim,
} from './types/competitive';
import { ActiveCompetitiveSession, InviteKind, SocialArenaState } from './types/social';
import {
  clearProgress,
  getDailyChallengeGame,
  getTodayDateKey,
  getYesterdayDateKey,
  loadProgress,
  saveProgress,
  toArabicDigits,
} from './utils/storage';
import {
  buildMatchReplayRecord,
  CURRENT_SEASON_ID,
  getBattlePassTierNumber,
  getLeaderboardPeriodKeys,
  getOrCreateClientId,
  getSeasonDivision,
  loadCompetitiveState,
  saveCompetitiveState,
  TOP3_LEADERBOARD_PRIZES,
} from './utils/competitiveStorage';
import {
  CatalogSortId,
  DifficultyFilterId,
  getGameCatalogProfile,
} from './utils/gameMetadata';
import {
  AchievementBadgeSpec,
  computeEffectiveTotalXp,
  GameRankTier,
  getBadgeSpec,
  getGameRankTier,
  getPlayerLevelInfo,
} from './utils/progression';
import {
  advanceTournamentMatch,
  loadSocialArenaState,
  parseInviteHash,
  saveSocialArenaState,
} from './utils/socialStorage';
import { sound } from './utils/sound';
import {
  loadLastRandomGameId,
  pickRandomGame,
  saveLastRandomGameId,
} from './utils/randomGame';
import { appendGiftRecord, GiftRecord, loadGiftHistory } from './utils/socialGiftsStorage';
import { useFamily } from './contexts/FamilyContext';
import { useTablePrefs } from './contexts/TablePrefsContext';
import { syncWalletAndProgress } from './services/familyService';
import {
  fetchGlobalFirestoreLeaderboard,
  fetchMyCloudReports,
  submitAbuseReport,
  syncBlockedPlayersCloud,
  syncCompetitiveProfileCloud,
} from './services/moderationService';
import {
  loadLocalCustomTournaments,
  recordCustomTournamentMatchResult,
} from './services/customTournamentService';
import { useRealtimeArena } from './hooks/useRealtimeArena';
import { useFingerScroll } from './hooks/useFingerScroll';
import { Header, HomeSectionId, MobileBottomDock } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { ChallengesAndLearningHub } from './components/ChallengesAndLearningHub';
import { RewardsAndTokenStore } from './components/RewardsAndTokenStore';
import { SocialArenaHub } from './components/SocialArenaHub';
import { AccountAuthModal } from './components/AccountAuthModal';
import { GameCard } from './components/GameCard';
import { RoomTier } from './components/RoomSelectionLobby';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ReportAbuseModal, ReportTargetDraft } from './components/ReportAbuseModal';
import { MatchReplayCoachModal } from './components/MatchReplayCoachModal';
import { AdvancedAudioPanelModal } from './components/AdvancedAudioPanelModal';
import { ThemeCustomizerModal } from './components/RoomSelectionLobby';
import { FriendsAndGiftsModal, FriendsModalTab } from './components/FriendsAndGiftsModal';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { RandomGamePreviewModal } from './components/RandomGamePreviewModal';
import { PerformanceStatsDashboard } from './components/PerformanceStatsDashboard';
import { Action3DFxOverlay } from './components/Action3DFxOverlay';
import { PowerEffectVisualOverlay } from './components/PowerEffectVisualOverlay';
import { TournamentReminderToast } from './components/TournamentReminderToast';
import { LiveGameAlertToast } from './components/LiveGameAlertToast';
import { playAlertTone } from './utils/audioStudioPro';

const GameStage = React.lazy(() =>
  import('./components/GameStage').then((module) => ({ default: module.GameStage }))
);

function readGameIdFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.hash.match(/^#game=([a-z0-9-]+)$/i);
  if (!match) return null;
  return GAMES.some((g) => g.id === match[1]) ? match[1] : null;
}

export function App() {
  const [progress, setProgress] = useState<UserProgress>(() => {
    const loaded = loadProgress();
    sound.setMuted(loaded.muted);
    return loaded;
  });
  const [socialArena, setSocialArena] = useState<SocialArenaState>(() => loadSocialArenaState());
  const [pendingInvite, setPendingInvite] = useState<{
    kind: InviteKind;
    code: string;
    title: string;
    gameId?: string;
  } | null>(() => (typeof window !== 'undefined' ? parseInviteHash(window.location.hash) : null));

  const [homeSection, setHomeSection] = useState<HomeSectionId>(() =>
    typeof window !== 'undefined' && parseInviteHash(window.location.hash) ? 'social' : 'games'
  );
  const [activeGameId, setActiveGameId] = useState<string | null>(() => readGameIdFromHash());
  const [activeLaunchMode, setActiveLaunchMode] = useState<LaunchMode>('standard');
  const [activeCompetitive, setActiveCompetitive] = useState<ActiveCompetitiveSession | null>(null);
  const [activeFilter, setActiveFilter] = useState<FilterId>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilterId>('all');
  const [sortBy, setSortBy] = useState<CatalogSortId>('default');
  const [showAllGamesCatalog, setShowAllGamesCatalog] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const gameCardsRail = useFingerScroll<HTMLDivElement>(true);
  const categoryRail = useFingerScroll<HTMLDivElement>(false);

  const {
    authUser,
    parentAccount,
    parentResolved,
    activeChild,
    isChildMode,
    activeAvatarUrl,
    openAuthModal,
  } = useFamily();
  const { setPlayerBadges, mergeCloudCosmetics, unlockCosmetic } = useTablePrefs();

  const activeProfile = isChildMode && activeChild ? activeChild : parentAccount;
  const playerName = activeProfile ? activeProfile.displayName : 'لاعب ألفا';
  const promptedOnboardingRef = useRef<string | null>(null);
  const [competitive, setCompetitive] = useState<CompetitiveState>(() => loadCompetitiveState());
  const [cloudLeaderboard, setCloudLeaderboard] = useState<GlobalLeaderboardEntry[]>([]);
  const [leaderboardRewardToast, setLeaderboardRewardToast] = useState<string | null>(null);
  const awardedLeaderboardKeysRef = useRef<Set<string>>(new Set());
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportTargetDraft | null>(null);
  const [replayModalOpen, setReplayModalOpen] = useState(false);
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [themeStudioOpen, setThemeStudioOpen] = useState(false);
  const [friendsModalState, setFriendsModalState] = useState<{
    open: boolean;
    tab: FriendsModalTab;
    targetName?: string;
    gameId?: string;
  }>({ open: false, tab: 'friends' });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileTargetName, setProfileTargetName] = useState<string | null>(null);
  const [randomPreviewGameId, setRandomPreviewGameId] = useState<string | null>(null);
  const [lastRandomGameId, setLastRandomGameId] = useState<string | null>(() => loadLastRandomGameId());
  const [giftHistory, setGiftHistory] = useState<GiftRecord[]>(() => loadGiftHistory());
  const handledGiftIdsRef = useRef<Set<string>>(new Set());
  const [achievementToasts, setAchievementToasts] = useState<
    { id: string; badge: AchievementBadgeSpec }[]
  >([]);
  const prevBadgesRef = useRef<Set<string> | null>(null);
  const prevBadgeProfileKeyRef = useRef<string | null>(null);

  const clientId = useMemo(() => getOrCreateClientId(), []);
  const activeClubName = useMemo(
    () =>
      socialArena.clubs.find((c) => c.id === socialArena.activeClubId)?.name ??
      socialArena.clubs[0]?.name ??
      'نادي ألفا',
    [socialArena.activeClubId, socialArena.clubs]
  );
  const playerDivision = useMemo(() => getSeasonDivision(competitive.elo), [competitive.elo]);
  const realtime = useRealtimeArena({
    clientId,
    playerName,
    elo: competitive.elo,
    rankLabel: playerDivision.label,
    clubName: activeClubName,
    dailyPoints: competitive.periodStats.dailyPoints,
    weeklyPoints: competitive.periodStats.weeklyPoints,
    monthlyPoints: competitive.periodStats.monthlyPoints,
    wins: competitive.wins,
    matchesPlayed: competitive.matchesPlayed,
    bestStreak: competitive.winStreak,
    currentStreak: competitive.winStreak,
  });

  useEffect(() => {
    if (
      authUser &&
      authUser.emailVerified &&
      parentResolved &&
      !parentAccount &&
      !activeGameId &&
      promptedOnboardingRef.current !== authUser.uid
    ) {
      promptedOnboardingRef.current = authUser.uid;
      openAuthModal();
    }
  }, [authUser, parentResolved, parentAccount, activeGameId, openAuthModal]);

  const effectiveProgress = useMemo<UserProgress>(() => {
    if (!activeProfile) return progress;
    return {
      ...progress,
      coins: activeProfile.tokens,
      dailyCompletedDates: activeProfile.dailyCompletedDates,
      dailyStreak: activeProfile.dailyStreak,
      timeChallengeWins: activeProfile.timeChallengeWins,
      aiChallengeWins: activeProfile.aiChallengeWins,
      masteredRuleIds: activeProfile.masteredRuleIds,
      badges: activeProfile.badges,
      favorites: activeProfile.favorites,
      recentIds: activeProfile.recentIds,
    };
  }, [activeProfile, progress]);

  const totalXp = useMemo(() => computeEffectiveTotalXp(effectiveProgress), [effectiveProgress]);
  const playerLevelInfo = useMemo(() => getPlayerLevelInfo(totalXp), [totalXp]);

  useEffect(() => {
    setPlayerBadges(effectiveProgress.badges);
  }, [effectiveProgress.badges, setPlayerBadges]);

  useEffect(() => {
    if (activeProfile?.redeemedPrizeIds?.length) {
      mergeCloudCosmetics(activeProfile.redeemedPrizeIds);
    }
  }, [activeProfile?.redeemedPrizeIds, mergeCloudCosmetics]);

  const profileBadgeKey = isChildMode && activeChild
    ? `child:${activeChild.id}`
    : parentAccount
      ? `parent:${parentAccount.uid}`
      : 'guest';

  useEffect(() => {
    const currentSet = new Set(effectiveProgress.badges);
    if (
      prevBadgeProfileKeyRef.current !== profileBadgeKey ||
      prevBadgesRef.current === null
    ) {
      prevBadgeProfileKeyRef.current = profileBadgeKey;
      prevBadgesRef.current = currentSet;
      return;
    }

    const newlyUnlocked = effectiveProgress.badges.filter(
      (b) => !prevBadgesRef.current!.has(b)
    );
    prevBadgesRef.current = currentSet;

    if (newlyUnlocked.length > 0) {
      sound.achievementUnlocked();
      const now = Date.now();
      const created = newlyUnlocked.map((b, idx) => ({
        id: `ach_${now}_${idx}_${b}`,
        badge: getBadgeSpec(b),
      }));
      setAchievementToasts((prev) => [...created, ...prev].slice(0, 2));
      const createdIds = new Set(created.map((c) => c.id));
      window.setTimeout(() => {
        setAchievementToasts((prev) => prev.filter((item) => !createdIds.has(item.id)));
      }, 5000);
    }
  }, [effectiveProgress.badges, profileBadgeKey]);

  useEffect(() => {
    saveSocialArenaState(socialArena);
  }, [socialArena]);

  useEffect(() => {
    saveCompetitiveState(competitive);
  }, [competitive]);

  useEffect(() => {
    if (!authUser?.emailVerified) return;
    let cancelled = false;
    void fetchMyCloudReports()
      .then((cloudReports) => {
        if (cancelled || cloudReports.length === 0) return;
        setCompetitive((prev) => {
          const existingIds = new Set(prev.reports.map((r) => r.id));
          const merged = [
            ...cloudReports.filter((r) => !existingIds.has(r.id)),
            ...prev.reports,
          ].slice(0, 40);
          return { ...prev, reports: merged };
        });
      })
      .catch(() => {
        // Ignore Firestore transient errors while hydrating local history
      });

    void fetchGlobalFirestoreLeaderboard()
      .then((cloudEntries) => {
        if (!cancelled && cloudEntries.length > 0) {
          setCloudLeaderboard(cloudEntries);
        }
      })
      .catch(() => {
        // Ignore transient Firestore query errors
      });

    return () => {
      cancelled = true;
    };
  }, [authUser?.emailVerified]);

  const syncActiveCloud = useCallback(
    (
      nextState: UserProgress,
      rewardLog?: { amount: number; title: string }
    ) => {
      if (!parentAccount || !activeProfile) return;
      void syncWalletAndProgress({
        parentUid: parentAccount.uid,
        childId: isChildMode && activeChild ? activeChild.id : null,
        updates: {
          tokens: nextState.coins,
          totalEarnedTokens:
            (activeProfile.totalEarnedTokens ?? 0) + (rewardLog?.amount ?? 0),
          dailyCompletedDates: nextState.dailyCompletedDates,
          dailyStreak: nextState.dailyStreak,
          timeChallengeWins: nextState.timeChallengeWins,
          aiChallengeWins: nextState.aiChallengeWins,
          masteredRuleIds: nextState.masteredRuleIds,
          badges: nextState.badges,
          favorites: nextState.favorites,
          recentIds: nextState.recentIds,
        },
        rewardLog: rewardLog
          ? {
              profileName: activeProfile.displayName,
              amount: rewardLog.amount,
              title: rewardLog.title,
            }
          : undefined,
      });
    },
    [activeChild, activeProfile, isChildMode, parentAccount]
  );

  const todayKey = getTodayDateKey();
  const dailyGame = useMemo(() => getDailyChallengeGame(GAMES, todayKey), [todayKey]);

  useEffect(() => {
    saveProgress(progress);
    sound.setMuted(progress.muted);
  }, [progress]);

  useEffect(() => {
    const onHashChange = () => {
      const parsedInvite = parseInviteHash(window.location.hash);
      if (parsedInvite) {
        setPendingInvite(parsedInvite);
        setActiveGameId(null);
        setHomeSection('social');
        return;
      }
      const nextId = readGameIdFromHash();
      setActiveGameId(nextId);
      if (!nextId) {
        setActiveLaunchMode('standard');
        setActiveCompetitive(null);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openGame = useCallback(
    (
      gameId: string,
      mode: LaunchMode = 'standard',
      competitiveSession: ActiveCompetitiveSession | null = null
    ) => {
      sound.click();
      playAlertTone('gameStart');
      setActiveGameId(gameId);
      setActiveLaunchMode(mode);
      setActiveCompetitive(competitiveSession);
      window.location.hash = `game=${gameId}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const nextRecent = [
        gameId,
        ...effectiveProgress.recentIds.filter((id) => id !== gameId),
      ].slice(0, 6);
      if (activeProfile) {
        syncActiveCloud({ ...effectiveProgress, recentIds: nextRecent });
      } else {
        setProgress((prev) => ({
          ...prev,
          recentIds: nextRecent,
        }));
      }
    },
    [activeProfile, effectiveProgress, syncActiveCloud]
  );

  const goHome = useCallback((targetSection: HomeSectionId = 'games') => {
    sound.sectionSwitch(targetSection);
    setActiveGameId(null);
    setActiveLaunchMode('standard');
    setActiveCompetitive(null);
    setHomeSection(targetSection);
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectSection = useCallback(
    (section: HomeSectionId) => {
      goHome(section);
    },
    [goHome]
  );

  const selectCategoryAndScroll = useCallback((cat: GameCategoryId) => {
    sound.sectionSwitch('games');
    setHomeSection('games');
    setActiveFilter(cat);
    setSearchQuery('');
    setActiveGameId(null);
    setActiveCompetitive(null);
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    window.setTimeout(() => {
      const el = document.getElementById('catalog');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const playRandomGame = useCallback(() => {
    const chosen = pickRandomGame([
      activeGameId,
      effectiveProgress.recentIds[0],
      lastRandomGameId,
      randomPreviewGameId,
    ]);
    if (chosen) {
      setRandomPreviewGameId(chosen.id);
      setProfileModalOpen(false);
    }
  }, [activeGameId, effectiveProgress.recentIds, lastRandomGameId, randomPreviewGameId]);

  const startRandomGame = useCallback(() => {
    const chosen = GAMES.find((game) => game.id === randomPreviewGameId);
    if (!chosen || chosen.category === 'kids') return;
    saveLastRandomGameId(chosen.id);
    setLastRandomGameId(chosen.id);
    setRandomPreviewGameId(null);
    openGame(chosen.id);
  }, [openGame, randomPreviewGameId]);

  const rerollRandomGame = useCallback(() => {
    const chosen = pickRandomGame([
      activeGameId,
      effectiveProgress.recentIds[0],
      lastRandomGameId,
      randomPreviewGameId,
    ]);
    if (chosen) setRandomPreviewGameId(chosen.id);
  }, [activeGameId, effectiveProgress.recentIds, lastRandomGameId, randomPreviewGameId]);

  const toggleFavorite = useCallback(
    (gameId: string) => {
      sound.click();
      const exists = effectiveProgress.favorites.includes(gameId);
      const nextFavs = exists
        ? effectiveProgress.favorites.filter((id) => id !== gameId)
        : [...effectiveProgress.favorites, gameId];
      if (activeProfile) {
        syncActiveCloud({ ...effectiveProgress, favorites: nextFavs });
      } else {
        setProgress((prev) => ({
          ...prev,
          favorites: nextFavs,
        }));
      }
    },
    [activeProfile, effectiveProgress, syncActiveCloud]
  );

  const toggleMute = useCallback(() => {
    const nextMuted = !effectiveProgress.muted;
    setProgress((prev) => ({ ...prev, muted: nextMuted }));
    // Apply the mute immediately; the progress effect will confirm the same value.
    sound.setMuted(nextMuted);
    if (!nextMuted) sound.click();
  }, [effectiveProgress.muted]);

  const handleScoreSave = useCallback((gameId: string, score: number, incrementPlay: boolean) => {
    setProgress((prev) => {
      const cur = prev.stats[gameId] || { bestScore: 0, plays: 0, lastPlayed: Date.now() };
      return {
        ...prev,
        stats: {
          ...prev.stats,
          [gameId]: {
            bestScore: Math.max(cur.bestScore, score),
            plays: incrementPlay ? cur.plays + 1 : cur.plays,
            lastPlayed: Date.now(),
            xp: cur.xp ?? 0,
          },
        },
      };
    });
  }, []);

  const handleMasterRule = useCallback(
    (gameId: string) => {
      if (effectiveProgress.masteredRuleIds.includes(gameId)) return;
      const nextMastered = [...effectiveProgress.masteredRuleIds, gameId];
      const nextBadges =
        nextMastered.length >= 3 && !effectiveProgress.badges.includes('متقن القواعد')
          ? [...effectiveProgress.badges, 'متقن القواعد']
          : effectiveProgress.badges;
      const nextState: UserProgress = {
        ...effectiveProgress,
        coins: effectiveProgress.coins + 20,
        masteredRuleIds: nextMastered,
        badges: nextBadges,
        xp: (effectiveProgress.xp ?? 0) + 30,
      };
      setProgress((prev) => ({ ...prev, xp: (prev.xp ?? 0) + 30 }));
      if (activeProfile) {
        syncActiveCloud(nextState, {
          amount: 20,
          title: 'مكافأة إتقان قواعد اللعبة',
        });
      } else {
        setProgress(nextState);
      }
    },
    [activeProfile, effectiveProgress, syncActiveCloud]
  );

  const handleSpendRoomStake = useCallback(
    (stake: number): boolean => {
      if (stake <= 0) return true;
      if (effectiveProgress.coins < stake) return false;
      const nextState: UserProgress = {
        ...effectiveProgress,
        coins: effectiveProgress.coins - stake,
      };
      if (activeProfile) {
        syncActiveCloud(nextState);
      } else {
        setProgress(nextState);
      }
      return true;
    },
    [activeProfile, effectiveProgress, syncActiveCloud]
  );

  const creditCompetitiveTokens = useCallback(
    (amount: number, reasonTitle: string) => {
      if (amount <= 0) return;
      const nextState: UserProgress = {
        ...effectiveProgress,
        coins: effectiveProgress.coins + amount,
      };
      if (activeProfile) {
        syncActiveCloud(nextState, { amount, title: reasonTitle });
      } else {
        setProgress((prev) => ({ ...prev, coins: prev.coins + amount }));
      }
    },
    [activeProfile, effectiveProgress, syncActiveCloud]
  );

  const openFriendsModal = useCallback(
    (opts?: { tab?: FriendsModalTab; targetName?: string; gameId?: string }) => {
      sound.click();
      setProfileModalOpen(false);
      setFriendsModalState({
        open: true,
        tab: opts?.tab ?? 'friends',
        targetName: opts?.targetName,
        gameId: opts?.gameId ?? activeGameId ?? 'baloot',
      });
    },
    [activeGameId]
  );

  const openProfile = useCallback((targetName?: string) => {
    sound.click();
    setProfileTargetName(targetName?.trim() || null);
    setProfileModalOpen(true);
    setFriendsModalState((prev) => ({ ...prev, open: false }));
  }, []);

  const handleAddFriend = useCallback((name: string) => {
    const cleanedName = name.trim();
    if (!cleanedName || cleanedName === playerName) return;
    setCompetitive((prev) => ({
      ...prev,
      friendNames: prev.friendNames.includes(cleanedName)
        ? prev.friendNames
        : [...prev.friendNames, cleanedName],
    }));
  }, [playerName]);

  const handleSendGift = useCallback(
    (params: {
      targetClientId?: string;
      targetName: string;
      giftId: string | null;
      giftLabel: string;
      giftEmoji: string;
      tokensAmount: number;
      message: string;
    }): { ok: boolean; error?: string } => {
      const amount = Math.round(params.tokensAmount);
      if (amount <= 0) return { ok: false, error: 'قيمة الهدية غير صالحة.' };
      if (!handleSpendRoomStake(amount)) {
        return { ok: false, error: 'رصيد التوكنز الحالي غير كافٍ لإرسال هذه الهدية.' };
      }
      const rec: GiftRecord = {
        id: `sent_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        direction: 'sent',
        counterpartName: params.targetName,
        giftId: params.giftId,
        giftLabel: params.giftLabel,
        giftEmoji: params.giftEmoji,
        tokensAmount: amount,
        message: params.message,
        createdAt: Date.now(),
      };
      setGiftHistory(appendGiftRecord(rec));
      realtime.sendGift({
        targetClientId: params.targetClientId,
        targetName: params.targetName,
        giftId: params.giftId,
        giftLabel: params.giftLabel,
        giftEmoji: params.giftEmoji,
        tokensAmount: amount,
        message: params.message,
      });
      return { ok: true };
    },
    [handleSpendRoomStake, realtime]
  );

  // Process incoming real-time gifts once per gift id
  useEffect(() => {
    const gift = realtime.incomingGift;
    if (!gift || handledGiftIdsRef.current.has(gift.id)) return;
    handledGiftIdsRef.current.add(gift.id);
    creditCompetitiveTokens(gift.tokensAmount, `هدية من ${gift.fromName}: ${gift.giftLabel}`);
    const rec: GiftRecord = {
      id: gift.id,
      direction: 'received',
      counterpartName: gift.fromName,
      giftId: gift.giftId,
      giftLabel: gift.giftLabel,
      giftEmoji: gift.giftEmoji,
      tokensAmount: gift.tokensAmount,
      message: gift.message,
      createdAt: gift.createdAt,
    };
    setGiftHistory(appendGiftRecord(rec));
  }, [realtime.incomingGift, creditCompetitiveTokens]);

  const handlePurchaseGuestCosmetic = useCallback(
    (costTokens: number, unlockKey: string): boolean => {
      if (costTokens <= 0) {
        unlockCosmetic(unlockKey);
        return true;
      }
      if (progress.coins < costTokens) return false;
      setProgress((prev) => ({
        ...prev,
        coins: Math.max(0, prev.coins - costTokens),
      }));
      unlockCosmetic(unlockKey);
      return true;
    },
    [progress.coins, unlockCosmetic]
  );

  // Automatic Top-3 Global Leaderboard Token Rewards
  useEffect(() => {
    if (realtime.leaderboard.length === 0 && cloudLeaderboard.length === 0) return;

    const periodKeys = getLeaderboardPeriodKeys();
    const minScoreThresholds: Record<LeaderboardPeriod, number> = {
      daily: 90,
      weekly: 150,
      monthly: 250,
    };

    const periodsToCheck: { period: LeaderboardPeriod; periodKey: string; selfScore: number }[] = [
      { period: 'daily', periodKey: periodKeys.dailyKey, selfScore: competitive.periodStats.dailyPoints },
      { period: 'weekly', periodKey: periodKeys.weeklyKey, selfScore: competitive.periodStats.weeklyPoints },
      { period: 'monthly', periodKey: periodKeys.monthlyKey, selfScore: competitive.periodStats.monthlyPoints },
    ];

    const newClaims: LeaderboardPrizeClaim[] = [];
    let totalAwarded = 0;
    const summaryLabels: string[] = [];

    for (const check of periodsToCheck) {
      if (check.selfScore < minScoreThresholds[check.period]) continue;
      const claimKey = `${check.period}:${check.periodKey}`;
      if (awardedLeaderboardKeysRef.current.has(claimKey)) continue;
      if (
        competitive.claimedLeaderboardPrizes.some(
          (c) => c.period === check.period && c.periodKey === check.periodKey
        )
      ) {
        awardedLeaderboardKeysRef.current.add(claimKey);
        continue;
      }

      const combined = new Map<string, GlobalLeaderboardEntry>();
      for (const e of [...realtime.leaderboard, ...cloudLeaderboard]) {
        const existing = combined.get(e.clientId);
        if (!existing) combined.set(e.clientId, e);
        else {
          combined.set(e.clientId, {
            ...existing,
            dailyPoints: Math.max(existing.dailyPoints, e.dailyPoints),
            weeklyPoints: Math.max(existing.weeklyPoints, e.weeklyPoints),
            monthlyPoints: Math.max(existing.monthlyPoints, e.monthlyPoints),
          });
        }
      }
      combined.set(clientId, {
        clientId,
        playerName,
        clubName: activeClubName,
        elo: competitive.elo,
        rankLabel: playerDivision.label,
        dailyPoints: competitive.periodStats.dailyPoints,
        weeklyPoints: competitive.periodStats.weeklyPoints,
        monthlyPoints: competitive.periodStats.monthlyPoints,
        wins: competitive.wins,
        matchesPlayed: competitive.matchesPlayed,
        bestStreak: competitive.winStreak,
        updatedAt: Date.now(),
      });

      const getScore = (item: GlobalLeaderboardEntry) =>
        check.period === 'daily'
          ? item.dailyPoints
          : check.period === 'weekly'
            ? item.weeklyPoints
            : item.monthlyPoints;

      const sorted = Array.from(combined.values()).sort(
        (a, b) => getScore(b) - getScore(a) || b.elo - a.elo
      );
      const rankIdx = sorted.findIndex((x) => x.clientId === clientId);
      if (rankIdx >= 0 && rankIdx < 3) {
        const rank = (rankIdx + 1) as 1 | 2 | 3;
        const prizeTokens = TOP3_LEADERBOARD_PRIZES[check.period][rank];
        awardedLeaderboardKeysRef.current.add(claimKey);
        newClaims.push({
          id: `lb_prize_${check.period}_${check.periodKey}`,
          period: check.period,
          periodKey: check.periodKey,
          rank,
          prizeTokens,
          score: check.selfScore,
          awardedAt: Date.now(),
        });
        totalAwarded += prizeTokens;
        const pLabel =
          check.period === 'daily'
            ? 'اليومي'
            : check.period === 'weekly'
              ? 'الأسبوعي'
              : 'الشهري';
        summaryLabels.push(`المركز #${toArabicDigits(rank)} في الترتيب ${pLabel}`);
      }
    }

    if (newClaims.length > 0) {
      sound.achievementUnlocked();
      setCompetitive((prev) => ({
        ...prev,
        claimedLeaderboardPrizes: [...newClaims, ...prev.claimedLeaderboardPrizes].slice(0, 24),
      }));
      creditCompetitiveTokens(
        totalAwarded,
        `جائزة المتصدرين التلقائية (${summaryLabels.join(' و ')})`
      );
      const toastMsg = `تهانينا! حققت ${summaryLabels.join(' و ')} وحصلت تلقائياً على +${toArabicDigits(totalAwarded)} توكن!`;
      setLeaderboardRewardToast(toastMsg);
      window.setTimeout(() => {
        setLeaderboardRewardToast((curr) => (curr === toastMsg ? null : curr));
      }, 6500);
    }
  }, [
    activeClubName,
    clientId,
    cloudLeaderboard,
    competitive.claimedLeaderboardPrizes,
    competitive.elo,
    competitive.matchesPlayed,
    competitive.periodStats.dailyPoints,
    competitive.periodStats.monthlyPoints,
    competitive.periodStats.weeklyPoints,
    competitive.winStreak,
    competitive.wins,
    creditCompetitiveTokens,
    playerDivision.label,
    playerName,
    realtime.leaderboard,
  ]);

  const handleOpenReportModal = useCallback((draft?: ReportTargetDraft) => {
    sound.click();
    setReportDraft(draft ?? null);
    setReportModalOpen(true);
  }, []);

  const handleSubmitReport = useCallback(
    async (payload: {
      targetPlayerId: string;
      targetPlayerName: string;
      reason: CompetitiveState['reports'][number]['reason'];
      contextType: CompetitiveState['reports'][number]['contextType'];
      contextId: string;
      evidenceMatchId?: string;
      details: string;
      alsoBlock: boolean;
    }) => {
      const record = await submitAbuseReport({
        reporterName: playerName,
        targetPlayerId: payload.targetPlayerId,
        targetPlayerName: payload.targetPlayerName,
        reason: payload.reason,
        contextType: payload.contextType,
        contextId: payload.contextId,
        evidenceMatchId: payload.evidenceMatchId,
        details: payload.details,
      });
      const serverOutcome = await realtime.notifyServerReport(
        payload.targetPlayerId,
        payload.reason,
        payload.targetPlayerName,
        `${payload.details}${payload.evidenceMatchId ? `\nمعرف سجل المباراة: ${payload.evidenceMatchId}` : ''}`,
        payload.evidenceMatchId
      );

      const enrichedRecord: CompetitiveState['reports'][number] = serverOutcome
        ? {
            ...record,
            status: serverOutcome.banned ? 'auto_banned' : record.status,
            serverReportCount: serverOutcome.reportCount,
            serverThreshold: serverOutcome.threshold,
            triggeredAutoBan: serverOutcome.banned,
            banDurationLabel: serverOutcome.ban?.durationLabel,
          }
        : record;

      const nextBlocked =
        payload.alsoBlock && !competitive.blockedPlayerIds.includes(payload.targetPlayerId)
          ? [...competitive.blockedPlayerIds, payload.targetPlayerId]
          : competitive.blockedPlayerIds;

      setCompetitive((prev) => ({
        ...prev,
        reports: [enrichedRecord, ...prev.reports].slice(0, 40),
        blockedPlayerIds: nextBlocked,
      }));
      if (payload.alsoBlock) {
        void syncBlockedPlayersCloud(nextBlocked).catch(() => {});
      }
      return enrichedRecord;
    },
    [competitive.blockedPlayerIds, playerName, realtime]
  );

  const handleUnblockPlayer = useCallback(
    (targetPlayerId: string) => {
      const nextBlocked = competitive.blockedPlayerIds.filter((id) => id !== targetPlayerId);
      setCompetitive((prev) => ({ ...prev, blockedPlayerIds: nextBlocked }));
      void syncBlockedPlayersCloud(nextBlocked).catch(() => {});
    },
    [competitive.blockedPlayerIds]
  );

  const handleClaimBattlePassTier = useCallback(
    (tier: number, rewardTokens: number) => {
      if (competitive.claimedBattlePassTiers.includes(tier)) return;
      sound.achievementUnlocked();
      setCompetitive((prev) => ({
        ...prev,
        claimedBattlePassTiers: [...prev.claimedBattlePassTiers, tier],
      }));
      creditCompetitiveTokens(
        rewardTokens,
        `جائزة بطاقة الموسم — المستوى ${toArabicDigits(tier)}`
      );
    },
    [competitive.claimedBattlePassTiers, creditCompetitiveTokens]
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      const target = competitive.missions.find((m) => m.id === missionId);
      if (!target || target.claimed || target.progress < target.target) return;
      sound.achievementUnlocked();
      setCompetitive((prev) => ({
        ...prev,
        seasonXp: prev.seasonXp + target.rewardSeasonXp,
        missions: prev.missions.map((m) =>
          m.id === missionId ? { ...m, claimed: true } : m
        ),
      }));
      creditCompetitiveTokens(target.rewardTokens, `مكافأة مهمة: ${target.title}`);
    },
    [competitive.missions, creditCompetitiveTokens]
  );

  const handleClaimClubReward = useCallback(
    (clubId: string, rewardId: string, tokens: number, title: string) => {
      const existingClaims = socialArena.claimedClubRewards?.[clubId] ?? [];
      if (existingClaims.includes(rewardId)) return;
      sound.achievementUnlocked();
      setSocialArena((prev) => ({
        ...prev,
        claimedClubRewards: {
          ...(prev.claimedClubRewards ?? {}),
          [clubId]: [...(prev.claimedClubRewards?.[clubId] ?? []), rewardId],
        },
      }));
      creditCompetitiveTokens(tokens, title);
      const toastMsg = `تم فتح ${title} وحصلت على +${toArabicDigits(tokens)} توكن!`;
      setLeaderboardRewardToast(toastMsg);
      window.setTimeout(() => {
        setLeaderboardRewardToast((curr) => (curr === toastMsg ? null : curr));
      }, 5500);
    },
    [creditCompetitiveTokens, socialArena.claimedClubRewards]
  );

  const handleCompleteMatch = useCallback(
    (params: {
      gameId: string;
      gameTitle: string;
      finalScore: number;
      won: boolean;
      mode: LaunchMode;
      room: RoomTier;
      timeExpired: boolean;
      durationMs?: number;
    }): {
      multipliedScore: number;
      roomTokensWon: number;
      challengeTokensWon: number;
      competitiveBonusTokens: number;
      competitiveSummary?: string;
      xpGained: number;
      gameRank: GameRankTier;
      newlyUnlockedBadges: string[];
      leveledUp: boolean;
      rankedUp: boolean;
    } => {
      const blitzMultiplier = params.mode === 'brain_blitz' ? 2 : 1;
      const multipliedScore =
        Math.round(Math.max(0, params.finalScore) * params.room.multiplier * blitzMultiplier) +
        (params.won ? params.room.bonusPoints : 0);

      handleScoreSave(params.gameId, multipliedScore, true);

      const roomTokensWon = params.won
        ? params.room.totalReturn ?? (params.room.stake + params.room.prize)
        : 0;
      let challengeTokensWon = 0;
      let competitiveBonusTokens = 0;
      let competitiveSummary: string | undefined;

      let nextDailyDates = effectiveProgress.dailyCompletedDates;
      let nextDailyStreak = effectiveProgress.dailyStreak;
      let nextTimeWins = effectiveProgress.timeChallengeWins;
      let nextAiWins = effectiveProgress.aiChallengeWins;
      let nextBrainBlitzWins = effectiveProgress.brainBlitzWins ?? 0;
      let nextBestBrainBlitzScore = effectiveProgress.bestBrainBlitzScore ?? 0;
      const nextBadges = [...effectiveProgress.badges];

      if (params.won && !nextBadges.includes('نجم الفوز الأول')) {
        nextBadges.push('نجم الفوز الأول');
      }

      const allowChallenge = !(params.mode === 'time_challenge' && params.timeExpired);

      if (allowChallenge && params.mode === 'daily') {
        if (!effectiveProgress.dailyCompletedDates.includes(todayKey)) {
          const yesterdayKey = getYesterdayDateKey();
          const hadYesterday = effectiveProgress.dailyCompletedDates.includes(yesterdayKey);
          nextDailyDates = [...effectiveProgress.dailyCompletedDates, todayKey];
          nextDailyStreak = hadYesterday ? effectiveProgress.dailyStreak + 1 : 1;
          if (!nextBadges.includes('بطل تحدي اليوم')) {
            nextBadges.push('بطل تحدي اليوم');
          }
          challengeTokensWon = 50;
        }
      } else if (allowChallenge && params.mode === 'time_challenge' && params.won) {
        nextTimeWins = effectiveProgress.timeChallengeWins + 1;
        if (!nextBadges.includes('قاهر الزمن')) {
          nextBadges.push('قاهر الزمن');
        }
        challengeTokensWon = 35;
      } else if (params.mode === 'brain_blitz') {
        nextBestBrainBlitzScore = Math.max(nextBestBrainBlitzScore, multipliedScore);
        if (params.won || multipliedScore >= 200) {
          nextBrainBlitzWins = nextBrainBlitzWins + 1;
          if (!nextBadges.includes('عبقري الـ ٦٠ ثانية')) {
            nextBadges.push('عبقري الـ ٦٠ ثانية');
          }
          challengeTokensWon = 45;
        }
      } else if (allowChallenge && params.mode === 'ai_challenge' && params.won) {
        nextAiWins = effectiveProgress.aiChallengeWins + 1;
        if (!nextBadges.includes('متفوق الذكاء')) {
          nextBadges.push('متفوق الذكاء');
        }
        challengeTokensWon = 40;
      }

      // Advance active 8-Match Contest or 32-Game Inter-Club Tournament
      if (activeCompetitive?.kind === 'contest') {
        const target = socialArena.contests.find((c) => c.id === activeCompetitive.id);
        if (target) {
          const pendingIdx = target.matches.findIndex((m) => m.status === 'pending');
          if (pendingIdx >= 0) {
            const updatedMatches = target.matches.map((m, idx) =>
              idx === pendingIdx
                ? {
                    ...m,
                    status: params.won ? ('won' as const) : ('lost' as const),
                    score: multipliedScore,
                  }
                : m
            );
            const doneCount = updatedMatches.filter((m) => m.status !== 'pending').length;
            const wonCount = updatedMatches.filter((m) => m.status === 'won').length;
            const completedAll = doneCount === 8;
            if (completedAll && !target.rewardClaimed) {
              competitiveBonusTokens = wonCount >= 4 ? target.prizeTokens : Math.round(target.prizeTokens * 0.4);
              if (wonCount >= 4 && !nextBadges.includes('بطل المسابقة')) {
                nextBadges.push('بطل المسابقة');
              }
              competitiveSummary = `اكتملت المسابقة (٨/٨)! فزت في ${toArabicDigits(wonCount)} مباريات وحصدت +${toArabicDigits(competitiveBonusTokens)} توكن.`;
            } else {
              competitiveSummary = `تقدّم المسابقة: أتممت ${toArabicDigits(doneCount)} من ٨ مباريات.`;
            }
            setSocialArena((prev) => ({
              ...prev,
              contests: prev.contests.map((c) =>
                c.id === target.id
                  ? { ...c, matches: updatedMatches, rewardClaimed: completedAll ? true : c.rewardClaimed }
                  : c
              ),
            }));
          }
        }
      } else if (activeCompetitive?.kind === 'tournament') {
        if (activeCompetitive.id.includes('::')) {
          const [customTid, customMatchId] = activeCompetitive.id.split('::');
          const customTrn = loadLocalCustomTournaments().find((t) => t.id === customTid);
          const customMatch = customTrn?.matches.find((m) => m.id === customMatchId);
          if (customTrn && customMatch && customMatch.status !== 'completed') {
            const playerIsA = customMatch.playerA === playerName;
            const winnerName = params.won
              ? playerIsA
                ? customMatch.playerA
                : customMatch.playerB
              : playerIsA
                ? customMatch.playerB
                : customMatch.playerA;
            const scoreA = playerIsA ? multipliedScore : Math.max(40, Math.round(multipliedScore * 0.72));
            const scoreB = playerIsA ? Math.max(40, Math.round(multipliedScore * 0.72)) : multipliedScore;
            const isFinal =
              customMatch.roundLabel.includes('النهائي الكبير') &&
              (customTrn.format === 'knockout' || customTrn.format === '2v2_knockout');
            if (params.won && isFinal && customTrn.firstPrizeTokens > 0) {
              competitiveBonusTokens = customTrn.firstPrizeTokens;
              competitiveSummary = `تُوِّجت بطلاً لبطولة «${customTrn.title}» (+${toArabicDigits(customTrn.firstPrizeTokens)} توكن)!`;
            } else if (params.won) {
              competitiveSummary = `تم اعتماد فوزك في ${customMatch.roundLabel} من بطولة «${customTrn.title}».`;
            } else {
              competitiveSummary = `تم تسجيل نتيجة المباراة في بطولة «${customTrn.title}».`;
            }
            void recordCustomTournamentMatchResult({
              tournament: customTrn,
              matchId: customMatchId,
              winnerName,
              scoreA,
              scoreB,
            }).catch((err) => {
              console.warn('[App] failed to sync custom tournament match result:', err);
            });
          }
        }
        const trn = socialArena.tournaments.find((t) => t.id === activeCompetitive.id);
        if (trn && !trn.champion) {
          const advanced = advanceTournamentMatch(trn, params.won, multipliedScore);
          const clubWonCup = advanced.champion === trn.userClubName;
          if (clubWonCup && !advanced.rewardClaimed) {
            competitiveBonusTokens = trn.prizeTokens;
            if (!nextBadges.includes('بطل الأندية')) {
              nextBadges.push('بطل الأندية');
            }
            competitiveSummary = `تُوج ${trn.userClubName} بطلاً لبطولة الـ ٣٢ لعبة (+${toArabicDigits(trn.prizeTokens)} توكن)!`;
          } else if (params.won) {
            competitiveSummary = `تأهل ${trn.userClubName} إلى الدور التالي في بطولة الأندية!`;
          } else {
            competitiveSummary = `انتهت مشاركة ${trn.userClubName} في هذا الدور من البطولة.`;
          }
          setSocialArena((prev) => ({
            ...prev,
            clubs: prev.clubs.map((c) => {
              if (c.name !== trn.userClubName) return c;
              const clubDeltaXp = params.won ? 80 : 25;
              const updatedMembers = c.members.map((m, idx) =>
                m.role === 'leader' || m.name === playerName || idx === 0
                  ? {
                      ...m,
                      xpContributed: m.xpContributed + clubDeltaXp,
                      wins: m.wins + (params.won ? 1 : 0),
                      matchesPlayed: m.matchesPlayed + 1,
                      tournamentsWon: m.tournamentsWon + (clubWonCup ? 1 : 0),
                      finalsPlayed: m.finalsPlayed + 1,
                      finalsReactionMs: Math.max(
                        950,
                        Math.round(m.finalsReactionMs * 0.85 + (params.won ? 1280 : 2100) * 0.15)
                      ),
                      finalsAccuracyPct: Math.min(
                        99,
                        Math.max(
                          60,
                          Math.round(m.finalsAccuracyPct * 0.82 + (params.won ? 94 : 72) * 0.18)
                        )
                      ),
                    }
                  : m
              );
              return {
                ...c,
                clubXp: c.clubXp + clubDeltaXp,
                trophies: clubWonCup ? c.trophies + 1 : c.trophies,
                members: updatedMembers,
              };
            }),
            tournaments: prev.tournaments.map((t) =>
              t.id === trn.id
                ? { ...advanced, rewardClaimed: clubWonCup ? true : advanced.rewardClaimed }
                : t
            ),
          }));
        }
      } else {
        if (activeCompetitive?.kind === 'room') {
          competitiveSummary = `انتهت الجولة في ${activeCompetitive.title}.`;
        }
        if (socialArena.activeClubId) {
          const memberDeltaXp = params.won ? 45 : 15;
          setSocialArena((prev) => ({
            ...prev,
            clubs: prev.clubs.map((c) => {
              if (c.id !== prev.activeClubId) return c;
              return {
                ...c,
                clubXp: c.clubXp + memberDeltaXp,
                members: c.members.map((m, idx) =>
                  m.role === 'leader' || m.name === playerName || idx === 0
                    ? {
                        ...m,
                        xpContributed: m.xpContributed + memberDeltaXp,
                        wins: m.wins + (params.won ? 1 : 0),
                        matchesPlayed: m.matchesPlayed + 1,
                      }
                    : m
                ),
              };
            }),
          }));
        }
      }

      const xpGained = (params.won ? 60 : 20) + Math.round(params.room.multiplier * 15);
      const prevGameXp = progress.gameXp?.[params.gameId] ?? 0;
      const nextGameXp = prevGameXp + xpGained;
      const nextTotalXp = Math.max(totalXp, progress.xp ?? 0) + xpGained;

      const prevLevel = playerLevelInfo.level;
      const nextLevel = getPlayerLevelInfo(nextTotalXp).level;
      const leveledUp = nextLevel > prevLevel;

      if (
        (nextDailyStreak >= 3 || nextLevel >= 5) &&
        !nextBadges.includes('سلسلة الانتصارات')
      ) {
        nextBadges.push('سلسلة الانتصارات');
      }

      const newlyUnlockedBadges = nextBadges.filter(
        (b) => !effectiveProgress.badges.includes(b)
      );

      const prevStats = effectiveProgress.stats[params.gameId];
      const prevGameRank = getGameRankTier(prevStats, prevGameXp);
      const updatedStats = {
        bestScore: Math.max(prevStats?.bestScore ?? 0, multipliedScore),
        plays: (prevStats?.plays ?? 0) + 1,
        lastPlayed: Date.now(),
        xp: nextGameXp,
      };
      const gameRank = getGameRankTier(updatedStats, nextGameXp);
      const rankedUp = gameRank.id !== prevGameRank.id;

      if (newlyUnlockedBadges.length === 0 && (leveledUp || rankedUp)) {
        sound.levelUp();
      }

      const totalTokensAdded = roomTokensWon + challengeTokensWon + competitiveBonusTokens;

      setProgress((prev) => ({
        ...prev,
        xp: nextTotalXp,
        gameXp: {
          ...(prev.gameXp || {}),
          [params.gameId]: nextGameXp,
        },
        brainBlitzWins: nextBrainBlitzWins,
        bestBrainBlitzScore: nextBestBrainBlitzScore,
        ...(!activeProfile
          ? {
              coins: prev.coins + totalTokensAdded,
              dailyCompletedDates: nextDailyDates,
              dailyStreak: nextDailyStreak,
              timeChallengeWins: nextTimeWins,
              aiChallengeWins: nextAiWins,
              badges: nextBadges,
            }
          : {}),
      }));

      if (
        activeProfile &&
        (totalTokensAdded > 0 ||
          challengeTokensWon > 0 ||
          competitiveBonusTokens > 0 ||
          newlyUnlockedBadges.length > 0 ||
          nextDailyDates.length !== effectiveProgress.dailyCompletedDates.length ||
          nextTimeWins !== effectiveProgress.timeChallengeWins ||
          nextAiWins !== effectiveProgress.aiChallengeWins ||
          nextBrainBlitzWins !== (effectiveProgress.brainBlitzWins ?? 0))
      ) {
        const nextState: UserProgress = {
          ...effectiveProgress,
          coins: effectiveProgress.coins + totalTokensAdded,
          dailyCompletedDates: nextDailyDates,
          dailyStreak: nextDailyStreak,
          timeChallengeWins: nextTimeWins,
          aiChallengeWins: nextAiWins,
          brainBlitzWins: nextBrainBlitzWins,
          bestBrainBlitzScore: nextBestBrainBlitzScore,
          badges: nextBadges,
          xp: nextTotalXp,
          gameXp: {
            ...(effectiveProgress.gameXp || {}),
            [params.gameId]: nextGameXp,
          },
        };
        syncActiveCloud(
          nextState,
          totalTokensAdded > 0
            ? {
                amount: totalTokensAdded,
                title: `فوز في ${params.gameTitle} (${params.room.name})`,
              }
            : undefined
        );
      }

      const eloDelta = params.won ? 24 : -12;
      const nextElo = Math.max(800, competitive.elo + eloDelta);
      const seasonXpDelta = params.won ? 65 : 25;
      const nextSeasonXp = competitive.seasonXp + seasonXpDelta;
      const nextWins = competitive.wins + (params.won ? 1 : 0);
      const nextMatchesPlayed = competitive.matchesPlayed + 1;
      const gameCategory = GAMES.find((g) => g.id === params.gameId)?.category ?? 'cards';
      const isCardOrBoard = gameCategory === 'cards' || gameCategory === 'board';

      const periodKeys = getLeaderboardPeriodKeys();
      const periodPointsDelta =
        (params.won ? 48 : 16) +
        Math.round(params.room.multiplier * 12) +
        (params.mode === 'time_challenge' && params.won ? 15 : 0) +
        (params.mode === 'brain_blitz' ? (params.won ? 30 : 12) : 0);

      const selfLiveSeat = realtime.activeRoom?.seats.find((seat) => seat.clientId === clientId);
      const roomOpponent = realtime.activeRoom?.seats.find(
        (seat) =>
          seat.clientId !== clientId &&
          (realtime.activeRoom?.mode !== '2v2' || seat.team !== selfLiveSeat?.team)
      );
      const opponentScore = params.won
        ? Math.max(10, Math.round(multipliedScore * 0.78))
        : multipliedScore + 25;
      const replayEntry = buildMatchReplayRecord({
        gameId: params.gameId,
        gameTitle: params.gameTitle,
        gameCategory,
        roomName: params.room.name,
        mode: params.mode,
        won: params.won,
        rawScore: params.finalScore,
        multipliedScore,
        eloDelta,
        durationMs: params.durationMs ?? 38000,
        opponentName: roomOpponent?.name ?? 'منافس الساحة',
        opponentClientId: roomOpponent?.clientId,
        opponentScore,
      });

      setCompetitive((prev) => {
        const sameDaily = prev.periodStats.dailyKey === periodKeys.dailyKey;
        const sameWeekly = prev.periodStats.weeklyKey === periodKeys.weeklyKey;
        const sameMonthly = prev.periodStats.monthlyKey === periodKeys.monthlyKey;
        return {
          ...prev,
          elo: nextElo,
          peakElo: Math.max(prev.peakElo, nextElo),
          seasonXp: nextSeasonXp,
          wins: nextWins,
          matchesPlayed: nextMatchesPlayed,
          winStreak: params.won ? prev.winStreak + 1 : 0,
          periodStats: {
            dailyKey: periodKeys.dailyKey,
            dailyPoints: (sameDaily ? prev.periodStats.dailyPoints : 0) + periodPointsDelta,
            dailyWins: (sameDaily ? prev.periodStats.dailyWins : 0) + (params.won ? 1 : 0),
            weeklyKey: periodKeys.weeklyKey,
            weeklyPoints: (sameWeekly ? prev.periodStats.weeklyPoints : 0) + periodPointsDelta,
            weeklyWins: (sameWeekly ? prev.periodStats.weeklyWins : 0) + (params.won ? 1 : 0),
            monthlyKey: periodKeys.monthlyKey,
            monthlyPoints: (sameMonthly ? prev.periodStats.monthlyPoints : 0) + periodPointsDelta,
            monthlyWins: (sameMonthly ? prev.periodStats.monthlyWins : 0) + (params.won ? 1 : 0),
          },
          missions: prev.missions.map((m) => {
            if (m.id === 'd_play_2' || m.id === 'w_play_10') {
              return { ...m, progress: Math.min(m.target, m.progress + 1) };
            }
            if ((m.id === 'd_win_1' || m.id === 'w_win_5') && params.won) {
              return { ...m, progress: Math.min(m.target, m.progress + 1) };
            }
            if (m.id === 'd_card_or_board' && isCardOrBoard) {
              return { ...m, progress: Math.min(m.target, m.progress + 1) };
            }
            return m;
          }),
          replays: [replayEntry, ...prev.replays].slice(0, 50),
        };
      });

      realtime.contributeWarPoints(activeClubName, params.won ? 60 : 20, params.won);
      if (!activeCompetitive?.isSpectator && (activeCompetitive?.liveRoomCode || socialArena.activeClubId)) {
        realtime.finishClubMatch({
          roomCode: activeCompetitive?.liveRoomCode,
          gameId: params.gameId,
          gameTitle: params.gameTitle,
          clubName: activeClubName,
          scoreA: multipliedScore,
          scoreB: opponentScore,
          opponentName: roomOpponent?.name ?? 'خصم النادي',
          winnerClientId: params.won ? clientId : roomOpponent?.clientId,
        });
      }
      realtime.submitLeaderboardScore({
        pointsDelta: periodPointsDelta,
        won: params.won,
        elo: nextElo,
        rankLabel: getSeasonDivision(nextElo).label,
        clubName: activeClubName,
        streak: params.won ? competitive.winStreak + 1 : 0,
      });

      if (authUser?.emailVerified) {
        void syncCompetitiveProfileCloud({
          displayName: playerName,
          elo: nextElo,
          seasonId: CURRENT_SEASON_ID,
          seasonTier: getSeasonDivision(nextElo).id,
          seasonXp: nextSeasonXp,
          battlePassTier: getBattlePassTierNumber(nextSeasonXp),
          wins: nextWins,
          matchesPlayed: nextMatchesPlayed,
        }).catch(() => {});
      }

      return {
        multipliedScore,
        roomTokensWon,
        challengeTokensWon,
        competitiveBonusTokens,
        competitiveSummary,
        xpGained,
        gameRank,
        newlyUnlockedBadges,
        leveledUp,
        rankedUp,
      };
    },
    [
      activeClubName,
      activeCompetitive,
      activeProfile,
      authUser?.emailVerified,
      clientId,
      competitive.elo,
      competitive.matchesPlayed,
      competitive.seasonXp,
      competitive.wins,
      effectiveProgress,
      handleScoreSave,
      playerLevelInfo.level,
      playerName,
      progress.gameXp,
      progress.xp,
      realtime,
      socialArena.activeClubId,
      socialArena.contests,
      socialArena.tournaments,
      syncActiveCloud,
      todayKey,
      totalXp,
    ]
  );

  const activeGame = useMemo(
    () => (activeGameId ? GAMES.find((g) => g.id === activeGameId) ?? null : null),
    [activeGameId]
  );

  const randomPreviewGame = useMemo(
    () => GAMES.find((game) => game.id === randomPreviewGameId) ?? null,
    [randomPreviewGameId]
  );

  const relatedGames = useMemo(() => {
    if (!activeGame) return [];
    const sameCat = GAMES.filter((g) => g.category === activeGame.category && g.id !== activeGame.id);
    const others = GAMES.filter((g) => g.category !== activeGame.category);
    return [...sameCat, ...others].slice(0, 3);
  }, [activeGame]);

  const recentGames = useMemo(
    () =>
      effectiveProgress.recentIds
        .map((id) => GAMES.find((g) => g.id === id))
        .filter((g): g is (typeof GAMES)[number] => Boolean(g))
        .slice(0, 3),
    [effectiveProgress.recentIds]
  );

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = GAMES.filter((g) => {
      if (activeFilter === 'favorites' && !effectiveProgress.favorites.includes(g.id)) return false;
      if (activeFilter !== 'all' && activeFilter !== 'favorites' && g.category !== activeFilter) {
        return false;
      }
      if (difficultyFilter !== 'all') {
        const meta = getGameCatalogProfile(g, effectiveProgress.stats[g.id]?.plays ?? 0);
        if (meta.difficulty !== difficultyFilter) return false;
      }
      if (!q) return true;
      const cat = CATEGORIES.find((c) => c.id === g.category);
      const numMatch = String(g.number) === q || toArabicDigits(g.number) === q;
      return (
        numMatch ||
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        (cat ? cat.title.toLowerCase().includes(q) : false)
      );
    });

    if (sortBy === 'default') return matched;

    return [...matched].sort((a, b) => {
      const statsA = effectiveProgress.stats[a.id];
      const statsB = effectiveProgress.stats[b.id];
      const metaA = getGameCatalogProfile(a, statsA?.plays ?? 0);
      const metaB = getGameCatalogProfile(b, statsB?.plays ?? 0);

      if (sortBy === 'popular') {
        return metaB.popularity - metaA.popularity || a.number - b.number;
      }
      if (sortBy === 'difficulty_asc') {
        return metaA.difficultyScore - metaB.difficultyScore || metaB.popularity - metaA.popularity;
      }
      if (sortBy === 'difficulty_desc') {
        return metaB.difficultyScore - metaA.difficultyScore || metaB.popularity - metaA.popularity;
      }
      if (sortBy === 'best_score') {
        const scoreA = statsA?.bestScore ?? 0;
        const scoreB = statsB?.bestScore ?? 0;
        return scoreB - scoreA || metaB.popularity - metaA.popularity;
      }
      return 0;
    });
  }, [
    activeFilter,
    difficultyFilter,
    effectiveProgress.favorites,
    effectiveProgress.stats,
    searchQuery,
    sortBy,
  ]);

  const isDefaultCatalogView =
    activeFilter === 'all' &&
    difficultyFilter === 'all' &&
    sortBy === 'default' &&
    !searchQuery.trim();

  // Keep default 'all' catalog concise (12 curated games across 6 categories) unless filtered/sorted/expanded
  const displayedGames = useMemo(() => {
    if (!isDefaultCatalogView || showAllGamesCatalog) {
      return filteredGames;
    }
    const curated: typeof GAMES = [];
    for (const cat of CATEGORIES) {
      curated.push(...filteredGames.filter((g) => g.category === cat.id).slice(0, 2));
    }
    return curated;
  }, [filteredGames, isDefaultCatalogView, showAllGamesCatalog]);

  const filterTabs: { id: FilterId; label: string; count: number }[] = [
    { id: 'all', label: 'الكل', count: GAMES.length },
    ...CATEGORIES.map((c) => ({
      id: c.id as FilterId,
      label: c.shortLabel,
      count: GAMES.filter((g) => g.category === c.id).length,
    })),
    { id: 'favorites', label: 'المفضلة', count: effectiveProgress.favorites.length },
  ];

  const handleResetScores = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    const fresh = clearProgress();
    setProgress(fresh);
    setConfirmReset(false);
    sound.click();
  };

  return (
    <div className={`min-h-screen flex flex-col bg-[#111215] text-[#F4F5F7] ${activeGame ? '' : 'pb-[70px] lg:pb-0'}`}>
      {/* Animated Floating Golden Achievement Unlock Toast */}
      {achievementToasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-16 sm:top-20 right-3 sm:right-6 z-50 w-[calc(100vw-1.5rem)] max-w-xs sm:max-w-sm space-y-2 pointer-events-none"
        >
          {achievementToasts.map((item) => (
            <div
              key={item.id}
              className="pointer-events-auto animate-lobby-toast-in relative overflow-hidden rounded-2xl border border-[#F5C542]/75 bg-gradient-to-br from-[#2B200B]/95 via-[#171C24]/95 to-[#0D131A]/95 backdrop-blur-md p-3.5 shadow-[0_14px_38px_rgba(245,197,66,0.24)]"
            >
              <div className="flex items-start gap-3">
                <div className="animate-badge-reveal relative w-10 h-10 rounded-full border border-[#FDE68A]/85 bg-gradient-to-br from-[#FFF3B0] via-[#F5C542] to-[#B47811] text-[#1A1104] flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(245,197,66,0.5)]">
                  <Award className="w-5 h-5 stroke-[2.3]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#F5C542]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>إنجاز جديد مكتسب!</span>
                    </span>
                    <button
                      type="button"
                      aria-label="إغلاق تنبيه الإنجاز"
                      onClick={() =>
                        setAchievementToasts((prev) => prev.filter((t) => t.id !== item.id))
                      }
                      className="text-slate-400 hover:text-white p-0.5 rounded"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-extrabold text-white truncate mt-0.5">
                    {item.badge.title}
                  </p>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {item.badge.description}
                  </p>
                </div>
              </div>
              <div className="animate-lobby-countdown absolute bottom-0 inset-x-0 h-0.5 bg-[#F5C542]" />
            </div>
          ))}
        </div>
      )}

      {/* Live Incoming Challenge & Server Notice Toasts */}
      {realtime.incomingChallenge && (
        <div className="fixed bottom-[74px] lg:bottom-4 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[#F5C542]/70 bg-[#131B24]/95 backdrop-blur-md p-4 shadow-2xl space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#F5C542]">
              <Swords className="w-4 h-4" />
              <span>تحدٍ مباشر من {realtime.incomingChallenge.fromName}!</span>
            </div>
            <button
              type="button"
              onClick={realtime.dismissChallenge}
              aria-label="رفض التحدي"
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-300">
            يدعوك لمواجهة {realtime.incomingChallenge.mode === '2v2' ? '٢×٢' : 'فردية'} في لعبة{' '}
            <strong className="text-white">
              {GAMES.find((g) => g.id === realtime.incomingChallenge?.gameId)?.title ?? 'لعبة تنافسية'}
            </strong>
            .
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const ch = realtime.incomingChallenge;
                if (!ch) return;
                if (ch.roomCode) {
                  realtime.joinLiveRoom(ch.roomCode);
                }
                realtime.dismissChallenge();
                openGame(ch.gameId, 'standard', {
                  kind: 'room',
                  id: ch.roomCode ?? ch.fromClientId,
                  title: `تحدي ${ch.fromName}`,
                  subtitle: 'مواجهة مباشرة أونلاين',
                  gameId: ch.gameId,
                  stake: 15,
                  liveRoomCode: ch.roomCode ?? undefined,
                });
              }}
              className="flex-1 py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
            >
              قبول ودخول الطاولة
            </button>
            <button
              type="button"
              onClick={realtime.dismissChallenge}
              className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-slate-300"
            >
              لاحقاً
            </button>
          </div>
        </div>
      )}

      {realtime.incomingGift && (
        <div className="fixed bottom-20 left-4 sm:left-6 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-[#F3CB6E]/75 bg-[#191B20]/96 backdrop-blur-md p-4 shadow-2xl space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#F3CB6E]">
              <Gift className="w-4 h-4" />
              <span>هدية جديدة من {realtime.incomingGift.fromName}!</span>
            </div>
            <button
              type="button"
              onClick={realtime.dismissGift}
              aria-label="إغلاق إشعار الهدية"
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-3xl leading-none">{realtime.incomingGift.giftEmoji}</span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white">
                {realtime.incomingGift.giftLabel} (+{toArabicDigits(realtime.incomingGift.tokensAmount)} توكن)
              </div>
              {realtime.incomingGift.message && (
                <p className="text-xs text-zinc-300 mt-0.5">«{realtime.incomingGift.message}»</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={realtime.dismissGift}
            className="pro-gold-btn w-full h-9 rounded-lg text-xs font-extrabold"
          >
            استلام وإغلاق
          </button>
        </div>
      )}

      {realtime.serverNotice && (
        <div
          role="status"
          className="fixed bottom-[74px] lg:bottom-16 right-4 sm:right-6 z-40 rounded-xl border border-emerald-400/45 bg-emerald-950/90 backdrop-blur-md px-4 py-2.5 text-xs font-bold text-emerald-100 shadow-xl"
        >
          {realtime.serverNotice}
        </div>
      )}

      <div className={activeGame ? 'hidden md:block' : ''}>
        <Header
          activeSection={homeSection}
          inGame={Boolean(activeGame)}
          guestTokens={progress.coins}
          muted={effectiveProgress.muted}
          onToggleMute={toggleMute}
          friendCount={competitive.friendNames.length}
          onOpenFriendsModal={() => openFriendsModal({ tab: 'friends' })}
          onGoHome={() => goHome('games')}
          onSelectSection={handleSelectSection}
          onPlayRandom={playRandomGame}
          onOpenProfile={() => openProfile()}
          onOpenReportCenter={() => handleOpenReportModal()}
          onOpenThemeStudio={() => setThemeStudioOpen(true)}
          onOpenAudioPanel={() => {
            sound.click();
            setAudioPanelOpen(true);
          }}
        />
      </div>

      {leaderboardRewardToast && (
        <div
          role="status"
          className="fixed bottom-28 right-4 sm:right-6 z-50 max-w-sm rounded-2xl border border-[#F5C542]/70 bg-gradient-to-br from-[#2B200B]/95 to-[#131B24]/95 backdrop-blur-md px-4 py-3 text-xs sm:text-sm font-extrabold text-[#FDE68A] shadow-2xl"
        >
          {leaderboardRewardToast}
        </div>
      )}

      <main className={activeGame ? 'flex-1 flex flex-col' : 'flex-1'}>
        {activeGame ? (
          <React.Suspense fallback={<div role="status" className="p-8 text-center text-sm text-slate-300">جارٍ تحميل شاشة اللعبة...</div>}>
          <GameStage
            game={activeGame}
            coins={effectiveProgress.coins}
            stats={effectiveProgress.stats[activeGame.id]}
            gameXp={progress.gameXp?.[activeGame.id] ?? 0}
            allStats={effectiveProgress.stats}
            allGameXp={progress.gameXp ?? {}}
            playerLevelInfo={playerLevelInfo}
            favorites={effectiveProgress.favorites}
            muted={effectiveProgress.muted}
            relatedGames={relatedGames}
            launchMode={activeLaunchMode}
            isDailyDone={effectiveProgress.dailyCompletedDates.includes(todayKey)}
            activeCompetitive={activeCompetitive}
            liveRoom={realtime.activeRoom}
            asSpectator={Boolean(realtime.asSpectator || activeCompetitive?.isSpectator)}
            selfClientId={clientId}
            selfPlayerName={playerName}
            selfWinStreak={competitive.winStreak}
            friendNames={competitive.friendNames}
            onAddFriend={handleAddFriend}
            onOpenPlayerProfile={openProfile}
            onSendQuickChat={realtime.sendQuickChat}
            onSendLiveAction={realtime.sendLiveGameAction}
            onToggleRoomMusic={realtime.toggleRoomMusic}
            onStopRoomMusic={realtime.stopRoomMusic}
            onOpenReportModal={handleOpenReportModal}
            onOpenReplayCoach={() => setReplayModalOpen(true)}
            onOpenAudioPanel={() => {
              sound.click();
              setAudioPanelOpen(true);
            }}
            onOpenFriendsModal={(tab) => openFriendsModal({ tab: tab ?? 'invites', gameId: activeGame.id })}
            onBack={() => goHome(activeCompetitive ? 'social' : 'games')}
            onBackToArena={activeCompetitive ? () => goHome('social') : undefined}
            onSelectSection={handleSelectSection}
            onPlayRandom={playRandomGame}
            onToggleMute={toggleMute}
            onToggleFavorite={toggleFavorite}
            onScoreSave={handleScoreSave}
            onSpendRoomStake={handleSpendRoomStake}
            onCompleteMatch={handleCompleteMatch}
            onSelectGame={(id) => openGame(id, 'standard')}
          />
          </React.Suspense>
        ) : homeSection === 'challenges' ? (
          <ChallengesAndLearningHub
            games={GAMES}
            dailyGame={dailyGame}
            todayKey={todayKey}
            progress={effectiveProgress}
            competitive={competitive}
            leaderboardEntries={realtime.leaderboard}
            cloudLeaderboardEntries={cloudLeaderboard}
            selfClientId={clientId}
            selfPlayerName={playerName}
            selfClubName={activeClubName}
            periodResets={realtime.periodResets}
            onLaunchGame={(id, mode) => openGame(id, mode)}
            onMasterRule={handleMasterRule}
            onClaimBattlePassTier={handleClaimBattlePassTier}
            onClaimMission={handleClaimMission}
            onReportTarget={handleOpenReportModal}
            onOpenAudioPanel={() => {
              sound.click();
              setAudioPanelOpen(true);
            }}
          />
        ) : homeSection === 'stats' ? (
          <PerformanceStatsDashboard
            playerName={playerName}
            progress={effectiveProgress}
            competitive={competitive}
            socialArena={socialArena}
            clubWarStandings={realtime.clubWarStandings}
            clubFriendMatches={realtime.clubFriendMatches}
            games={GAMES}
            onLaunchGame={(id, mode) => openGame(id, mode ?? 'standard')}
            onOpenClubs={() => handleSelectSection('social')}
            onOpenChallenges={() => handleSelectSection('challenges')}
          />
        ) : homeSection === 'social' ? (
          <SocialArenaHub
            arena={socialArena}
            playerName={playerName}
            muted={effectiveProgress.muted}
            onToggleMute={toggleMute}
            onOpenAudioPanel={() => {
              sound.click();
              setAudioPanelOpen(true);
            }}
            onOpenFriendsModal={openFriendsModal}
            onOpenPlayerProfile={openProfile}
            pendingInvite={pendingInvite}
            onDismissInvite={() => {
              setPendingInvite(null);
              if (window.location.hash.startsWith('#invite=')) {
                window.history.pushState(null, '', window.location.pathname + window.location.search);
              }
            }}
            onUpdateArena={(updater) => setSocialArena(updater)}
            onLaunchCompetitiveGame={(session) => openGame(session.gameId, 'standard', session)}
            realtimeConnected={realtime.connected}
            realtimeClientId={clientId}
            liveRooms={realtime.rooms}
            activeLiveRoom={realtime.activeRoom}
            asSpectator={realtime.asSpectator}
            onlinePresence={realtime.presence}
            friendNames={competitive.friendNames}
            blockedPlayerIds={competitive.blockedPlayerIds}
            clubWarEndsAt={realtime.clubWarEndsAt}
            clubWarStandings={realtime.clubWarStandings}
            scheduledEvents={realtime.scheduledEvents}
            leaderboardEntries={realtime.leaderboard}
            cloudLeaderboardEntries={cloudLeaderboard}
            selfElo={competitive.elo}
            selfWins={competitive.wins}
            selfMatchesPlayed={competitive.matchesPlayed}
            selfBestStreak={competitive.winStreak}
            selfWinStreak={competitive.winStreak}
            friendMatchReplays={competitive.replays}
            selfAvgRoundScore={
              competitive.replays.length > 0
                ? Math.round(
                    competitive.replays.reduce((acc, r) => acc + r.multipliedScore, 0) /
                      competitive.replays.length
                  )
                : Math.max(145, Math.round(competitive.periodStats.weeklyPoints / Math.max(1, competitive.matchesPlayed) * 2.1 + 95))
            }
            selfDecisionSpeedMs={
              competitive.replays.length > 0
                ? Math.round(
                    competitive.replays.reduce((acc, r) => acc + r.avgReactionMs, 0) /
                      competitive.replays.length
                  )
                : 1540
            }
            selfDecisionAccuracyPct={
              competitive.replays.length > 0
                ? Math.round(
                    competitive.replays.reduce((acc, r) => acc + r.decisionAccuracyPct, 0) /
                      competitive.replays.length
                  )
                : 86
            }
            periodStats={competitive.periodStats}
            claimedLeaderboardPrizes={competitive.claimedLeaderboardPrizes}
            periodResets={realtime.periodResets}
            onCreateLiveRoom={realtime.createLiveRoom}
            onJoinLiveRoom={realtime.joinLiveRoom}
            onSelectLiveSeat={realtime.selectLiveSeat}
            onJoinSpectator={realtime.joinAsSpectator}
            onLeaveLiveRoom={realtime.leaveLiveRoom}
            onSwitchTeam2v2={realtime.switchTeam2v2}
            onStartLiveMatch={realtime.startLiveMatch}
            onSendQuickChat={realtime.sendQuickChat}
            onChallengePlayer={(target) => {
              realtime.sendChallengeInvite({
                targetClientId: target.clientId,
                gameId: 'baloot',
                roomCode: realtime.activeRoom?.code,
                mode: realtime.activeRoom?.mode ?? 'ffa',
              });
            }}
            onAddFriend={handleAddFriend}
            onRemoveFriend={(name) =>
              setCompetitive((prev) => ({
                ...prev,
                friendNames: prev.friendNames.filter((f) => f !== name),
              }))
            }
            onContributeWarPoints={(clubName) =>
              realtime.contributeWarPoints(clubName, 35, true)
            }
            onRegisterScheduledEvent={realtime.registerScheduledEvent}
            onReportTarget={handleOpenReportModal}
            clubFriendMatches={realtime.clubFriendMatches}
            onSpectateClubMatch={realtime.spectateClubMatch}
            onLeaveClubSpectate={realtime.leaveClubSpectate}
            onLikeClubMatch={realtime.likeClubMatch}
            onClaimClubReward={handleClaimClubReward}
            clubMessagesByKey={realtime.clubMessagesByKey}
            onJoinClubChat={realtime.joinClubChat}
            onSendClubChat={realtime.sendClubChat}
            onAwardTournamentPrize={creditCompetitiveTokens}
          />
        ) : homeSection === 'store' ? (
          <RewardsAndTokenStore
            guestTokens={progress.coins}
            muted={effectiveProgress.muted}
            onToggleMute={toggleMute}
            onPurchaseGuestCosmetic={handlePurchaseGuestCosmetic}
          />
        ) : (
          <>
            <HeroSection
              onPlayFeatured={playRandomGame}
              onOpenChallenges={() => goHome('challenges')}
              onOpenSocial={() => goHome('social')}
              onOpenStore={() => goHome('store')}
              onOpenThemeStudio={() => setThemeStudioOpen(true)}
            />

            {recentGames.length > 0 && (
              <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pb-6">
                <div className="border-t border-white/[0.07] pt-5 space-y-3">
                  <h2 className="font-display text-base font-extrabold text-white">تابع اللعب</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {recentGames.map((g) => {
                      const st = progress.stats[g.id];
                      const rank = getGameRankTier(st, progress.gameXp?.[g.id] ?? 0);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => openGame(g.id)}
                          className="ui-3d-card pro-panel hover:border-[#E5B44D]/55 rounded-xl px-4 py-3 text-right transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-white truncate">
                              {g.title}
                            </p>
                            <p className="text-xs text-zinc-400 tabular-nums mt-0.5">
                              <span className={rank.textClass}>{rank.label}</span>
                              {st && st.bestScore > 0
                                ? ` · الأفضل: ${toArabicDigits(st.bestScore)}`
                                : ` · ${g.playersLabel}`}
                            </p>
                          </div>
                          <span className="text-xs font-extrabold text-[#F3CB6E] whitespace-nowrap shrink-0">
                            متابعة ←
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            )}

            {/* Main Games Catalog (Concise & Filterable) */}
            <section
              id="catalog"
              className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 border-t border-white/[0.07] space-y-6 scroll-mt-16"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                    {activeFilter === 'all'
                      ? 'مكتبة الألعاب المختارة'
                      : activeFilter === 'favorites'
                        ? 'ألعابك المفضلة'
                        : CATEGORIES.find((c) => c.id === activeFilter)?.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-400">
                    {activeFilter === 'all'
                      ? `اختر القسم لعرض جميع ألعابه أو ابحث باسم اللعبة أو رقمها (١–${toArabicDigits(GAMES.length)}).`
                      : activeFilter === 'favorites'
                        ? 'الألعاب التي حفظتها للعودة إليها بسرعة.'
                        : CATEGORIES.find((c) => c.id === activeFilter)?.description}
                  </p>
                </div>

                <div className="relative w-full lg:w-72 shrink-0">
                  <Search className="w-4 h-4 text-zinc-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`ابحث بالاسم أو الرقم (١–${toArabicDigits(GAMES.length)})...`}
                    aria-label="ابحث عن لعبة"
                    className="w-full h-10 pr-10 pl-9 rounded-xl bg-[#191B20] border border-white/[0.1] text-sm text-white placeholder:text-zinc-500 focus:border-[#E5B44D] transition-colors"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="مسح البحث"
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Category Segmented Filter Bar (Glossy Royal Indigo Active Tab) */}
              <div
                {...categoryRail}
                className="finger-scroll-rail flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
              >
                <div className="inline-flex items-center gap-1 p-1 pro-panel-recessed rounded-xl">
                  {filterTabs.map((tab) => {
                    const active = activeFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sound.tabSlide();
                          setActiveFilter(tab.id);
                          setShowAllGamesCatalog(false);
                        }}
                        className={`px-3.5 py-2 text-xs sm:text-sm rounded-lg transition-all whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? 'pro-indigo-tab font-extrabold'
                            : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06] font-semibold'
                        }`}
                      >
                        {tab.label} ({toArabicDigits(tab.count)})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Advanced Difficulty Filter & Sort Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pro-panel rounded-xl px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-400">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#F3CB6E]" />
                    <span>الصعوبة:</span>
                  </span>
                  <div className="inline-flex items-center gap-1 p-0.5 pro-panel-recessed rounded-lg">
                    {(
                      [
                        { id: 'all', label: 'الكل' },
                        { id: 'easy', label: 'سهل' },
                        { id: 'medium', label: 'متوسط' },
                        { id: 'hard', label: 'متقدم' },
                      ] as const
                    ).map((lvl) => {
                      const active = difficultyFilter === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => {
                            sound.tabSlide();
                            setDifficultyFilter(lvl.id);
                          }}
                          className={`px-2.5 py-1 text-xs font-bold rounded-md transition-colors ${
                            active
                              ? 'pro-gold-btn'
                              : 'ui-3d-nav-item text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
                  <div className="flex items-center gap-2">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#F3CB6E] shrink-0" />
                    <select
                      aria-label="فرز الألعاب"
                      value={sortBy}
                      onChange={(e) => {
                        sound.tabSlide();
                        setSortBy(e.target.value as CatalogSortId);
                      }}
                      className="h-9 px-3 rounded-lg bg-[#121317] border border-white/[0.1] text-xs font-bold text-white focus:border-[#E5B44D]"
                    >
                      <option value="default">الترتيب: الافتراضي</option>
                      <option value="popular">الأكثر شعبية</option>
                      <option value="difficulty_asc">الصعوبة: من الأسهل للأصعب</option>
                      <option value="difficulty_desc">الصعوبة: من الأصعب للأسهل</option>
                      <option value="best_score">أعلى نقاطي المسجلة</option>
                    </select>
                  </div>

                  <span className="text-[11px] text-slate-400 tabular-nums">
                    عرض {toArabicDigits(displayedGames.length)} لعبة
                  </span>

                  {!isDefaultCatalogView && (
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        setActiveFilter('all');
                        setDifficultyFilter('all');
                        setSortBy('default');
                        setSearchQuery('');
                      }}
                      className="text-xs font-bold text-[#E9AE3B] hover:text-white transition-colors"
                    >
                      مسح التصفية
                    </button>
                  )}
                </div>
              </div>

              {displayedGames.length > 0 ? (
                <div className="space-y-6">
                  <div
                    key={`${activeFilter}-${difficultyFilter}-${sortBy}-${showAllGamesCatalog ? 'all' : 'curated'}`}
                    {...gameCardsRail}
                    className="finger-scroll-rail flex flex-col gap-2.5 pb-1 sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 sm:items-start sm:gap-3 sm:overflow-visible sm:pb-0"
                  >
                    {displayedGames.map((game, idx) => (
                      <div
                        key={game.id}
                        data-finger-snap
                        className="h-auto w-full sm:h-auto sm:min-w-0 sm:max-w-none"
                      >
                        <GameCard
                          game={game}
                          stats={progress.stats[game.id]}
                          gameXp={progress.gameXp?.[game.id] ?? 0}
                          isFavorite={progress.favorites.includes(game.id)}
                          animationIndex={idx}
                          onPlay={openGame}
                          onToggleFavorite={toggleFavorite}
                        />
                      </div>
                    ))}
                  </div>

                  {isDefaultCatalogView && (
                    <div className="flex justify-center pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setShowAllGamesCatalog((v) => !v);
                        }}
                        className="px-6 py-2.5 text-xs sm:text-sm font-bold bg-[#131B24] hover:bg-[#1A2430] border border-[#D99B26]/40 text-[#E9AE3B] rounded-xl transition-colors"
                      >
                        {showAllGamesCatalog
                          ? 'عرض القائمة المختصرة (١٢ لعبة)'
                          : `عرض جميع الـ ${toArabicDigits(GAMES.length)} لعبة`}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-[#131B24] border border-white/8 rounded-xl py-12 px-6 text-center space-y-3">
                  <p className="font-display text-lg font-bold text-white">
                    {activeFilter === 'favorites'
                      ? 'لا توجد ألعاب في المفضلة بعد'
                      : 'لم نجد لعبة مطابقة لخيارات التصفية'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFilter('all');
                      setDifficultyFilter('all');
                      setSortBy('default');
                      setSearchQuery('');
                    }}
                    className="mt-2 px-5 py-2 text-xs font-bold bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] rounded-lg"
                  >
                    عرض جميع الألعاب
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className={`${activeGame ? 'hidden md:block ' : ''}border-t border-white/[0.07] bg-[#0D0E11]`}>
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-400">
          <div className="flex items-center gap-3">
            <span dir="ltr" className="font-display font-bold text-sm text-white">
              Alfa Games
            </span>
            <span aria-hidden="true">·</span>
            <span>© ٢٠٢٦ جميع الحقوق محفوظة</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategoryAndScroll(cat.id)}
                className="hover:text-white transition-colors whitespace-nowrap"
              >
                {cat.shortLabel}
              </button>
            ))}
            <span aria-hidden="true" className="text-white/15">|</span>
            <button
              type="button"
              onClick={() => handleSelectSection('store')}
              className="text-[#E9AE3B] hover:text-white transition-colors whitespace-nowrap font-bold"
            >
              متجر التوكنز
            </button>
            <button
              type="button"
              onClick={handleResetScores}
              className={`transition-colors whitespace-nowrap ${
                confirmReset ? 'text-rose-400 font-bold' : 'hover:text-white'
              }`}
            >
              {confirmReset ? 'اضغط مجدداً لتأكيد المسح' : 'إعادة ضبط النتائج'}
            </button>
          </div>
        </div>
      </footer>
      {/* Anchored 5-Tab Mobile Bottom Dock (home / store / games / clubs / challenges) */}
      {!activeGame && (
        <MobileBottomDock
          activeSection={homeSection}
          onSelectSection={handleSelectSection}
          onGoHome={() => goHome('games')}
        />
      )}

      {/* Offline PWA Status Banner */}
      <OfflineIndicator />

      {/* Account & Family Auth Modal */}
      <AccountAuthModal guestTokensCarryover={progress.coins} />

      {/* Random quick-play selection is confirmed before the game starts. */}
      {randomPreviewGame && (
        <RandomGamePreviewModal
          game={randomPreviewGame}
          onClose={() => setRandomPreviewGameId(null)}
          onStart={startRandomGame}
          onReroll={rerollRandomGame}
        />
      )}

      {/* Visitable Player Profile & Social Actions */}
      <PlayerProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        selfClientId={clientId}
        selfPlayerName={playerName}
        selfTokens={effectiveProgress.coins}
        selfLevel={playerLevelInfo.level}
        selfLevelTitle={playerLevelInfo.title}
        selfBadges={effectiveProgress.badges}
        selfAvatarUrl={activeAvatarUrl}
        selfMatchesPlayed={competitive.matchesPlayed}
        selfWins={competitive.wins}
        friendNames={competitive.friendNames}
        onlinePlayers={realtime.presence}
        targetName={profileTargetName}
        onVisitPlayer={(name) => {
          sound.click();
          setProfileTargetName(name);
        }}
        onAddFriend={handleAddFriend}
        onOpenFriends={(tab, targetName) =>
          openFriendsModal({ tab, targetName, gameId: activeGameId ?? 'baloot' })
        }
        onManageAccount={() => {
          setProfileModalOpen(false);
          openAuthModal();
        }}
      />

      {/* Abuse, Cheating & Conduct Reporting Modal */}
      <ReportAbuseModal
        open={reportModalOpen}
        target={reportDraft}
        reportsHistory={competitive.reports}
        blockedPlayerIds={competitive.blockedPlayerIds}
        moderationBans={realtime.moderationBans}
        moderationThresholds={realtime.moderationThresholds}
        onClose={() => setReportModalOpen(false)}
        onSubmitReport={handleSubmitReport}
        onUnblockPlayer={handleUnblockPlayer}
      />

      {/* Smart Post-Match Replay & Decision Coach Modal */}
      <MatchReplayCoachModal
        open={replayModalOpen}
        replays={competitive.replays}
        onClose={() => setReplayModalOpen(false)}
        onReportMatch={(draft) => {
          setReplayModalOpen(false);
          handleOpenReportModal(draft);
        }}
      />

      {/* Advanced Audio Control Panel Modal */}
      <AdvancedAudioPanelModal
        open={audioPanelOpen}
        muted={effectiveProgress.muted}
        onToggleMute={toggleMute}
        onClose={() => setAudioPanelOpen(false)}
      />

      {/* Global Interactive 3D Table & Card Theme Studio Modal */}
      <ThemeCustomizerModal
        open={themeStudioOpen}
        muted={effectiveProgress.muted}
        onToggleMute={toggleMute}
        onClose={() => setThemeStudioOpen(false)}
      />

      {/* Friends, Gifts & Social Invites Modal */}
      <FriendsAndGiftsModal
        open={friendsModalState.open}
        initialTab={friendsModalState.tab}
        initialTargetName={friendsModalState.targetName}
        initialGameId={friendsModalState.gameId}
        activeRoomCode={realtime.activeRoom?.code}
        activeRoomStake={realtime.activeRoom?.stake}
        selfClientId={clientId}
        selfPlayerName={playerName}
        coins={effectiveProgress.coins}
        games={GAMES}
        friendNames={competitive.friendNames}
        onlinePresence={realtime.presence}
        giftHistory={giftHistory}
        onClose={() => setFriendsModalState((prev) => ({ ...prev, open: false }))}
        onAddFriend={handleAddFriend}
        onRemoveFriend={(name) =>
          setCompetitive((prev) => ({
            ...prev,
            friendNames: prev.friendNames.filter((f) => f !== name),
          }))
        }
        onSendGift={handleSendGift}
        onSendInAppInvite={(params) => realtime.sendChallengeInvite(params)}
        directMessagesByKey={realtime.directMessagesByKey}
        unreadDmCount={realtime.unreadDmCount}
        onSendDirectMessage={realtime.sendDirectMessage}
        onRequestDirectHistory={realtime.requestDirectHistory}
        onClearUnreadDm={realtime.clearUnreadDmCount}
        onOpenProfile={openProfile}
        onReportTarget={(draft) => {
          setFriendsModalState((prev) => ({ ...prev, open: false }));
          handleOpenReportModal(draft);
        }}
      />

      {/* Persistent Active Ban Notice if Current Account Was Auto-Banned */}
      {realtime.selfBan && (
        <div
          role="alert"
          className="fixed bottom-[74px] lg:bottom-4 left-4 right-4 z-[70] max-w-xl mx-auto rounded-2xl bg-rose-950/95 border border-rose-400/70 shadow-2xl p-4 text-right text-xs sm:text-sm text-white backdrop-blur-md"
        >
          <div className="font-extrabold text-rose-200 mb-1">
            تم حظر حسابك تلقائياً ({realtime.selfBan.durationLabel})
          </div>
          <p className="text-rose-100 leading-relaxed">
            السبب: {realtime.selfBan.reasonSummary} — عدد البلاغات الموثقة: {realtime.selfBan.reportCount}. تم إيقاف دخول الطاولات والدردشات حتى انتهاء مدة الحظر أو مراجعة الإدارة.
          </p>
        </div>
      )}

      {/* Purely Visual 3D Card-Tap & Major-Move Effects (Silent by Design) */}
      <Action3DFxOverlay />

      {/* Screen-wide Animated Visual Effects for Power Sounds */}
      <PowerEffectVisualOverlay />

      {/* Silent Visual Reminders for Daily Club Tournaments */}
      {/* Reminder banners are for the lobby screens only — they must never
          float over a table somebody is playing on. */}
      {!activeGame && (
        <TournamentReminderToast
          onEnterTournament={(gameId, session) => openGame(gameId, 'standard', session)}
        />
      )}

      {/* Real-time Alerts When Another Room/Club Table Opens or Starts
          (kept off the table while a game is being played) */}
      {!activeGame && (
        <LiveGameAlertToast
          alerts={realtime.liveGameAlerts}
          onDismiss={realtime.dismissLiveGameAlert}
          onJoinOrWatchRoom={(roomCode, kind) => {
            goHome('social');
            if (kind === 'game_started') {
              realtime.joinAsSpectator(roomCode);
            } else {
              realtime.joinLiveRoom(roomCode);
            }
          }}
          onOpenRoomsTab={() => goHome('social')}
        />
      )}
    </div>
  );
}

export default App;
