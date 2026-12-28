import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ArrowRight, Award, BookOpen, Bot, Check, Clock, Coins, Eye, Flag, Flame, Heart, HelpCircle, MessageCircle, Music, Palette, Radio, RotateCcw, Send, Sliders, Sparkles, Timer, UserPlus, Users, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { CATEGORIES } from '../data/gamesCatalog';
import { RULE_LESSONS } from '../data/rulesLessons';
import { useFamily } from '../contexts/FamilyContext';
import { useTablePrefs } from '../contexts/TablePrefsContext';
import { awardCoPlayBonus } from '../services/familyService';
import { LiveOnlineRoom } from '../types/competitive';
import { GameMeta, GameStats, LaunchMode } from '../types/game';
import { ActiveCompetitiveSession } from '../types/social';
import { GameRankTier, PlayerLevelInfo } from '../utils/progression';
import { toArabicDigits } from '../utils/storage';
import { POWER_EFFECT_PRESETS, PowerEffectId, sound } from '../utils/sound';
import {
  isVisual3DFxEnabled,
  setVisual3DFxEnabled,
  subscribeVisualFx,
  triggerMajorMoveFx,
} from '../utils/visualFx';
import { renderPowerIcon } from './AdvancedAudioPanelModal';
import { GameCard } from './GameCard';
import { LiveBroadcastModal, LiveStreamStatus } from './LiveBroadcastModal';
import { LiveCameraLightingBar } from './LiveCameraLightingBar';
import { LiveCardDeckQuickPicker } from './LiveCardDeckQuickPicker';
import { OfficialRulesEncyclopedia } from './OfficialRulesEncyclopedia';
import { PlayerAchievements } from './PlayerAchievements';
import { ReportTargetDraft } from './ReportAbuseModal';
import { RoomSelectionLobby, RoomTier, ThemeCustomizerModal } from './RoomSelectionLobby';
import { TableMusicPlayer } from './TableMusicPlayer';
import { SpectatorSafeTable } from './SpectatorSafeTable';
import { VictoryCelebrationModal } from './VictoryCelebrationModal';

// Category 1: Card Games (#1 - #12)
import { TarneebGame } from '../games/cards/TarneebGame';
import { TrixGame } from '../games/cards/TrixGame';
import { HandRummyGame } from '../games/cards/HandRummyGame';
import { BalootGame } from '../games/cards/BalootGame';
import { BasraGame } from '../games/cards/BasraGame';
import { PinochleTanjGame } from '../games/cards/PinochleTanjGame';
import { BanakilGame } from '../games/cards/BanakilGame';
import { PinochleGame } from '../games/cards/PinochleGame';
import { MorMorkGame } from '../games/cards/MorMorkGame';
import { KoutBo6Game } from '../games/cards/KoutBo6Game';
import { EstimationGame } from '../games/cards/EstimationGame';
import { BintAlSbeetGame } from '../games/cards/BintAlSbeetGame';
import { UnoGame } from '../games/cards/UnoGame';

// Category 2: Board Games (#13 - #22)
import { LudoParcheesiGame } from '../games/board/LudoParcheesiGame';
import { ChessGame } from '../games/board/ChessGame';
import { CheckersGame } from '../games/board/CheckersGame';
import { DominoGame } from '../games/board/DominoGame';
import { BackgammonGame } from '../games/board/BackgammonGame';
import { JackarooGame } from '../games/board/JackarooGame';
import { MahjongGame } from '../games/board/MahjongGame';
import { BankAlHazzGame } from '../games/board/BankAlHazzGame';

// Category 3: Family & Party Games (#23 - #40)
import { PartyWordGame } from '../games/family/PartyWordGame';
import { DrawAndGuessGame } from '../games/family/DrawAndGuessGame';
import { CategoriesStopGame } from '../games/family/CategoriesStopGame';
import { TriviaGame } from '../games/family/TriviaGame';
import { BattleshipGame } from '../games/family/BattleshipGame';
import { Connect4Game } from '../games/family/Connect4Game';
import { SnakesLaddersGame } from '../games/family/SnakesLaddersGame';
import { WordBuilderGame } from '../games/family/WordBuilderGame';
import { DotsAndBoxesGame } from '../games/family/DotsAndBoxesGame';
import { MafiaGame } from '../games/family/MafiaGame';
import { TicTacToeGame } from '../games/family/TicTacToeGame';
import { VisualProverbsQuizGame } from '../games/family/VisualProverbsQuizGame';
import { MemorySequenceGame, ReactionReflexGame } from '../games/family/ReactionAndMemoryGames';

// Category 4: Kids & Parents Co-op Games (#41 - #70)
import { KidsMemoryGame } from '../games/kids/KidsMemoryGame';
import { ColoringStudioGame } from '../games/kids/ColoringStudioGame';
import { KidsPuzzleShapesGame } from '../games/kids/KidsPuzzleShapesGame';
import { ShapeColorMatchGame } from '../games/kids/ShapeColorMatchGame';
import { AnimalQuizSoundGame } from '../games/kids/AnimalQuizSoundGame';
import { MazeRaceGame } from '../games/kids/MazeRaceGame';
import { SpotDiffAndHiddenGame } from '../games/kids/SpotDiffAndHiddenGame';
import { ConnectDotsAndCompleteDrawGame } from '../games/kids/ConnectDotsAndCompleteDrawGame';
import { KidsMathSuiteGame } from '../games/kids/KidsMathSuiteGame';
import { KidsArabicWordsGame } from '../games/kids/KidsArabicWordsGame';
import { KidsCarRaceAndFishingGame } from '../games/kids/KidsCarRaceAndFishingGame';
import { BalloonPopGame } from '../games/kids/BalloonPopGame';
import { KidsBlockAndTreasureGame } from '../games/kids/KidsBlockAndTreasureGame';
import { StoryAndFlagsGame } from '../games/kids/StoryAndFlagsGame';
import { CoopAdventureCookingGame } from '../games/kids/CoopAdventureCookingGame';
import { CoopSimBuilderGame } from '../games/kids/CoopSimBuilderGame';

// Category 5: Sports & Arcade Games (#71 - #78)
import { BilliardsGame } from '../games/sports/BilliardsGame';
import { AirHockeyAndPingPongGame } from '../games/sports/AirHockeyAndPingPongGame';
import { PenaltyAndBowlingGame } from '../games/sports/PenaltyAndBowlingGame';
import { DartsAndMiniGolfGame } from '../games/sports/DartsAndMiniGolfGame';

// Category 6: Brain & Puzzle Games (#79 - #88)
import { SudokuGame } from '../games/brain/SudokuGame';
import { Game2048 } from '../games/brain/Game2048';
import { BlockPuzzleGame } from '../games/brain/BlockPuzzleGame';
import { Match3Game } from '../games/brain/Match3Game';
import { CrosswordAndWordSearchGame } from '../games/brain/CrosswordAndWordSearchGame';
import { MinesweeperGame } from '../games/brain/MinesweeperGame';
import { SolitaireGame } from '../games/brain/SolitaireGame';
import { ColorSortGame } from '../games/brain/ColorSortGame';

interface MatchCompletePayload {
  gameId: string;
  gameTitle: string;
  finalScore: number;
  won: boolean;
  mode: LaunchMode;
  room: RoomTier;
  timeExpired: boolean;
  durationMs?: number;
}

interface GameStageProps {
  game: GameMeta;
  coins: number;
  stats?: GameStats;
  gameXp?: number;
  allStats: Record<string, GameStats>;
  allGameXp?: Record<string, number>;
  playerLevelInfo?: PlayerLevelInfo;
  favorites: string[];
  muted: boolean;
  relatedGames: GameMeta[];
  launchMode?: LaunchMode;
  isDailyDone?: boolean;
  activeCompetitive?: ActiveCompetitiveSession | null;
  liveRoom?: LiveOnlineRoom | null;
  asSpectator?: boolean;
  selfClientId?: string;
  selfPlayerName?: string;
  onSendQuickChat?: (roomCode: string, payload: { presetId?: string; text?: string; emoji?: string }) => void;
  onSendLiveAction?: (roomCode: string, summary: string, pointsDelta?: number) => void;
  onToggleRoomMusic?: (roomCode: string, isPlaying: boolean, positionSec?: number) => void;
  onStopRoomMusic?: (roomCode: string) => void;
  onOpenReportModal?: (draft?: ReportTargetDraft) => void;
  onOpenReplayCoach?: () => void;
  onOpenAudioPanel?: () => void;
  onOpenFriendsModal?: (tab?: 'friends' | 'gifts' | 'invites') => void;
  friendNames?: string[];
  onAddFriend?: (name: string) => void;
  onBack: () => void;
  onBackToArena?: () => void;
  onToggleMute: () => void;
  onToggleFavorite: (gameId: string) => void;
  onScoreSave: (gameId: string, score: number, incrementPlay: boolean) => void;
  onSpendRoomStake: (stake: number) => boolean;
  onCompleteMatch: (payload: MatchCompletePayload) => {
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
  };
  onSelectGame: (gameId: string) => void;
}

interface RoundResultSummary {
  won: boolean;
  rawScore: number;
  multipliedScore: number;
  roomTokensWon: number;
  challengeTokensWon: number;
  coPlayBonusWon: number;
  competitiveBonusTokens: number;
  competitiveSummary?: string;
  xpGained: number;
  gameRank: GameRankTier;
  newlyUnlockedBadges: string[];
  leveledUp: boolean;
  rankedUp: boolean;
}

export const GameStage: React.FC<GameStageProps> = ({
  game,
  coins,
  stats,
  gameXp = 0,
  allStats,
  allGameXp = {},
  playerLevelInfo,
  favorites,
  muted,
  relatedGames,
  launchMode = 'standard',
  isDailyDone = false,
  activeCompetitive,
  liveRoom = null,
  asSpectator = false,
  selfClientId = 'local_player',
  selfPlayerName = 'أنت',
  onSendQuickChat,
  onSendLiveAction,
  onToggleRoomMusic,
  onStopRoomMusic,
  onOpenReportModal,
  onOpenReplayCoach,
  onOpenAudioPanel,
  onOpenFriendsModal,
  friendNames = [],
  onAddFriend,
  onBack,
  onBackToArena,
  onToggleMute,
  onToggleFavorite,
  onScoreSave,
  onSpendRoomStake,
  onCompleteMatch,
  onSelectGame,
}) => {
  const { parentAccount, childrenList, coPlayChild, startCoPlay, stopCoPlay } = useFamily();
  const { prefs, setTurnDurationMs, bumpStageOpenNonce } = useTablePrefs();
  const [selectedRoom, setSelectedRoom] = useState<RoomTier | null>(null);
  const [stageRunId, setStageRunId] = useState(1);
  const [restartKey, setRestartKey] = useState(0);
  const initialModeSeconds = launchMode === 'brain_blitz' ? 60 : 45;
  const [liveScore, setLiveScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(initialModeSeconds);
  const [timerExpired, setTimerExpired] = useState(false);
  const [roundCompleted, setRoundCompleted] = useState(false);
  const [roundResult, setRoundResult] = useState<RoundResultSummary | null>(null);
  const [coPlayRewarded, setCoPlayRewarded] = useState(false);
  const [coTurn, setCoTurn] = useState<'parent' | 'child'>('parent');
  const [showInlineRules, setShowInlineRules] = useState(launchMode === 'learning');
  const [showRulesEncyclopedia, setShowRulesEncyclopedia] = useState(false);
  const [showMobileInfo, setShowMobileInfo] = useState(false);
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [showLiveModal, setShowLiveModal] = useState(false);
  const [stageChatDraft, setStageChatDraft] = useState('');
  const roundStartMsRef = useRef<number>(Date.now());
  const liveScoreRef = useRef<number>(0);
  const [liveStreamStatus, setLiveStreamStatus] = useState<LiveStreamStatus>({
    isLive: false,
    isRecording: false,
    platformLabel: '',
    elapsedSec: 0,
  });

  const [audioPrefs, setAudioPrefs] = useState(() => sound.getPrefs());
  const [armedEffect, setArmedEffect] = useState<PowerEffectId | null>(() =>
    sound.getArmedNextEffect()
  );
  const [showQuickSoundPicker, setShowQuickSoundPicker] = useState(false);
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  const [showCameraLighting, setShowCameraLighting] = useState(false);
  const [showCardDeckPicker, setShowCardDeckPicker] = useState(false);
  const [customSongPlaying, setCustomSongPlaying] = useState(false);
  const [visual3DEnabled, setVisual3DEnabled] = useState<boolean>(() => isVisual3DFxEnabled());
  const [arenaRecoil, setArenaRecoil] = useState<{ id: number; strength: 'soft' | 'medium' | 'heavy' } | null>(null);
  const recoilTimerRef = useRef<number | null>(null);
  const quickPickerRef = useRef<HTMLDivElement>(null);

  const compDurationMins = activeCompetitive?.durationMinutes ?? null;
  const compRoundsCount = activeCompetitive?.roundsCount ?? null;
  const [compDurationLeftSec, setCompDurationLeftSec] = useState<number | null>(() =>
    compDurationMins ? compDurationMins * 60 : null
  );

  useEffect(() => {
    if (!compDurationMins) {
      setCompDurationLeftSec(null);
      return;
    }
    setCompDurationLeftSec(compDurationMins * 60);
    const interval = window.setInterval(() => {
      setCompDurationLeftSec((prev) => {
        if (prev === null) return null;
        return prev <= 1 ? 0 : prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeCompetitive?.id, compDurationMins]);

  const handleStreamStateChange = useCallback((status: LiveStreamStatus) => {
    setLiveStreamStatus(status);
  }, []);

  useEffect(() => {
    return subscribeVisualFx((msg) => {
      if (msg.type === 'pref_changed') {
        setVisual3DEnabled(msg.enabled);
      } else if (msg.type === 'arena_recoil') {
        if (recoilTimerRef.current !== null) {
          window.clearTimeout(recoilTimerRef.current);
        }
        setArenaRecoil(msg.payload);
        recoilTimerRef.current = window.setTimeout(() => {
          setArenaRecoil(null);
          recoilTimerRef.current = null;
        }, 560);
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (recoilTimerRef.current !== null) {
        window.clearTimeout(recoilTimerRef.current);
      }
    };
  }, []);

  const handleToggleVisual3D = useCallback(() => {
    setVisual3DFxEnabled(!visual3DEnabled);
  }, [visual3DEnabled]);

  useEffect(() => {
    return sound.subscribePrefs(() => {
      setAudioPrefs(sound.getPrefs());
    });
  }, []);

  useEffect(() => {
    return sound.subscribeArmedEffect(() => {
      setArmedEffect(sound.getArmedNextEffect());
    });
  }, []);

  useEffect(() => {
    if (!showQuickSoundPicker) return;
    const handleOutside = (ev: PointerEvent) => {
      if (quickPickerRef.current && !quickPickerRef.current.contains(ev.target as Node)) {
        setShowQuickSoundPicker(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [showQuickSoundPicker]);

  useEffect(() => {
    return () => {
      sound.armNextMoveEffect(null);
    };
  }, [game.id, launchMode]);

  useEffect(() => {
    if (
      !selectedRoom ||
      muted ||
      customSongPlaying ||
      audioPrefs.tableAmbiencePreset === 'silent'
    ) {
      sound.stopTableAmbience();
      return;
    }
    sound.startTableAmbience(false, audioPrefs.tableAmbiencePreset);
    return () => {
      sound.stopTableAmbience();
    };
  }, [selectedRoom, muted, customSongPlaying, audioPrefs.tableAmbiencePreset]);

  const armedEffectMeta = armedEffect
    ? POWER_EFFECT_PRESETS.find((p) => p.id === armedEffect) ?? null
    : null;

  const handleArmSoundForNextPlay = useCallback(
    (effectId: PowerEffectId) => {
      sound.click();
      if (armedEffect === effectId) {
        sound.armNextMoveEffect(null);
      } else {
        sound.setActivePowerEffect(effectId);
        sound.armNextMoveEffect(effectId);
        const meta = POWER_EFFECT_PRESETS.find((p) => p.id === effectId);
        if (meta) {
          triggerMajorMoveFx({
            kind: effectId === 'ko_strike' ? 'ko_strike' : 'power_move',
            title: meta.label,
            subtitle: 'تجهيز حركة كبرى ثلاثية الأبعاد',
            color:
              effectId === 'ko_strike'
                ? '#FB7185'
                : effectId === 'dragon'
                  ? '#FB923C'
                  : effectId === 'lion'
                    ? '#F5C542'
                    : effectId === 'falcon'
                      ? '#22D3EE'
                      : '#38BDF8',
            accentColor: '#FDE68A',
          });
        }
      }
      setShowQuickSoundPicker(false);
    },
    [armedEffect]
  );

  const handleDisarmSound = useCallback(() => {
    sound.click();
    sound.armNextMoveEffect(null);
    setShowQuickSoundPicker(false);
  }, []);

  useEffect(() => {
    setTurnDurationMs(launchMode === 'time_challenge' ? 10000 : 15000);
    return () => setTurnDurationMs(15000);
  }, [launchMode, setTurnDurationMs]);

  useEffect(() => {
    setSelectedRoom(null);
    setStageRunId((r) => r + 1);
    setRestartKey(0);
    liveScoreRef.current = 0;
    setLiveScore(0);
    setTimeLeft(launchMode === 'brain_blitz' ? 60 : 45);
    setTimerExpired(false);
    setRoundCompleted(false);
    setRoundResult(null);
    setCoPlayRewarded(false);
    setShowInlineRules(launchMode === 'learning');
    setShowMobileInfo(false);
    setShowThemeModal(false);
    roundStartMsRef.current = Date.now();
  }, [game.id, launchMode]);

  const isTimedChallenge = launchMode === 'time_challenge' || launchMode === 'brain_blitz';

  useEffect(() => {
    if (!selectedRoom || !isTimedChallenge || timerExpired || roundCompleted) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setTimerExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [selectedRoom, isTimedChallenge, timerExpired, roundCompleted, stageRunId, restartKey, game.id]);

  const handleSelectRoom = useCallback(
    (room: RoomTier) => {
      if (!onSpendRoomStake(room.stake)) return;
      bumpStageOpenNonce();
      roundStartMsRef.current = Date.now();
      setSelectedRoom(room);
      setStageRunId((r) => r + 1);
      setRestartKey(0);
      liveScoreRef.current = 0;
      setLiveScore(0);
      setTimeLeft(launchMode === 'brain_blitz' ? 60 : 45);
      setTimerExpired(false);
      setRoundCompleted(false);
      setRoundResult(null);
      setCoPlayRewarded(false);
    },
    [bumpStageOpenNonce, launchMode, onSpendRoomStake]
  );

  const handleRestart = useCallback(() => {
    if (!selectedRoom) return;
    sound.armNextMoveEffect(null);
    setShowQuickSoundPicker(false);
    bumpStageOpenNonce();
    roundStartMsRef.current = Date.now();
    setRestartKey((k) => k + 1);
    setStageRunId((r) => r + 1);
    liveScoreRef.current = 0;
    setLiveScore(0);
    setTimeLeft(launchMode === 'brain_blitz' ? 60 : 45);
    setTimerExpired(false);
    setRoundCompleted(false);
    setRoundResult(null);
    setCoPlayRewarded(false);
  }, [bumpStageOpenNonce, launchMode, selectedRoom]);

  const handleReplayFromVictory = useCallback(() => {
    if (!selectedRoom) return;
    if (!onSpendRoomStake(selectedRoom.stake)) {
      setSelectedRoom(null);
      setRoundResult(null);
      setRoundCompleted(false);
      return;
    }
    sound.click();
    sound.armNextMoveEffect(null);
    setShowQuickSoundPicker(false);
    bumpStageOpenNonce();
    roundStartMsRef.current = Date.now();
    setStageRunId((r) => r + 1);
    setRestartKey(0);
    liveScoreRef.current = 0;
    setLiveScore(0);
    setTimeLeft(launchMode === 'brain_blitz' ? 60 : 45);
    setTimerExpired(false);
    setRoundCompleted(false);
    setRoundResult(null);
    setCoPlayRewarded(false);
  }, [bumpStageOpenNonce, launchMode, onSpendRoomStake, selectedRoom]);

  const handleScoreUpdate = useCallback(
    (score: number) => {
      const prev = liveScoreRef.current;
      const delta = score - prev;
      liveScoreRef.current = score;
      setLiveScore(score);
      onScoreSave(game.id, score, false);

      // Purely visual 3D burst for major score jumps across all 93 games
      if (prev >= 0 && delta >= 80) {
        triggerMajorMoveFx({
          kind: 'power_move',
          title: `+${toArabicDigits(delta)} نقطة!`,
          subtitle: 'حركة كبرى مذهلة',
          color: '#F5C542',
          accentColor: '#34D399',
        });
      } else if (prev > 0 && delta >= 25) {
        triggerMajorMoveFx({
          kind: 'combo',
          title: `+${toArabicDigits(delta)} نقطة`,
          subtitle: 'تقدّم متواصل',
          color: '#A78BFA',
          accentColor: '#FDE68A',
          recoil: false,
        });
      }
    },
    [game.id, onScoreSave]
  );

  const handleGameComplete = useCallback(
    (finalScore: number, won = true) => {
      if (!selectedRoom || roundCompleted) return;
      setLiveScore(finalScore);
      setRoundCompleted(true);
      const durationMs = Math.max(4000, Date.now() - roundStartMsRef.current);

      if (won) {
        triggerMajorMoveFx(
          selectedRoom.stake >= 1_000_000
            ? {
                kind: 'jackpot',
                title: 'فوز أسطوري بالمليون!',
                subtitle: game.title,
                color: '#FDE047',
                accentColor: '#FB923C',
              }
            : {
                kind: 'round_win',
                title: 'انتصار مستحق!',
                subtitle: `${game.title} · ${toArabicDigits(finalScore)} نقطة`,
                color: '#F5C542',
                accentColor: '#34D399',
              }
        );
        if (
          game.category === 'cards' ||
          game.category === 'board' ||
          Boolean(activeCompetitive?.liveRoomCode) ||
          selectedRoom.stake >= 1000
        ) {
          sound.victory3DDecisive();
        }
      }

      const payout = onCompleteMatch({
        gameId: game.id,
        gameTitle: game.title,
        finalScore,
        won,
        mode: launchMode,
        room: selectedRoom,
        timeExpired: timerExpired,
        durationMs,
      });

      if (activeCompetitive?.liveRoomCode && onSendLiveAction && !asSpectator) {
        onSendLiveAction(
          activeCompetitive.liveRoomCode,
          `أنهى الجولة (${won ? 'فوز' : 'إتمام'}) بنتيجة ${toArabicDigits(payout.multipliedScore)}`,
          payout.multipliedScore
        );
      }

      let coPlayBonusWon = 0;
      if (parentAccount && coPlayChild && !coPlayRewarded) {
        setCoPlayRewarded(true);
        coPlayBonusWon = 25;
        void awardCoPlayBonus({
          parentUid: parentAccount.uid,
          childId: coPlayChild.id,
          parentName: parentAccount.displayName,
          childName: coPlayChild.displayName,
          amount: 25,
          gameTitle: game.title,
        });
      }

      setRoundResult({
        won,
        rawScore: finalScore,
        multipliedScore: payout.multipliedScore,
        roomTokensWon: payout.roomTokensWon,
        challengeTokensWon: payout.challengeTokensWon,
        coPlayBonusWon,
        competitiveBonusTokens: payout.competitiveBonusTokens,
        competitiveSummary: payout.competitiveSummary,
        xpGained: payout.xpGained,
        gameRank: payout.gameRank,
        newlyUnlockedBadges: payout.newlyUnlockedBadges,
        leveledUp: payout.leveledUp,
        rankedUp: payout.rankedUp,
      });
    },
    [
      activeCompetitive?.liveRoomCode,
      asSpectator,
      coPlayChild,
      coPlayRewarded,
      game.category,
      game.id,
      game.title,
      launchMode,
      onCompleteMatch,
      onSendLiveAction,
      parentAccount,
      roundCompleted,
      selectedRoom,
      timerExpired,
    ]
  );

  // Auto-conclude 60-second Brain Blitz when the clock reaches 0
  useEffect(() => {
    if (
      launchMode === 'brain_blitz' &&
      timerExpired &&
      selectedRoom &&
      !roundCompleted
    ) {
      const accumulated = Math.max(0, liveScoreRef.current);
      const qualifiedWin = accumulated >= 100;
      if (qualifiedWin) {
        if (selectedRoom.stake >= 1_000_000) {
          sound.jackpotVictory();
        } else {
          sound.victory();
        }
      } else {
        sound.click();
      }
      handleGameComplete(accumulated, qualifiedWin);
    }
  }, [handleGameComplete, launchMode, roundCompleted, selectedRoom, timerExpired]);

  const cat = CATEGORIES.find((c) => c.id === game.category);
  const ruleLesson = RULE_LESSONS.find((r) => r.gameId === game.id);
  const bestScore = stats?.bestScore ?? 0;
  const isFav = favorites.includes(game.id);

  const commonProps = {
    onScoreUpdate: handleScoreUpdate,
    onGameComplete: handleGameComplete,
    bestScore,
    restartKey,
  };

  const renderGame = () => {
    switch (game.id) {
      // ١ - ١٢: ورق الشدة
      case 'tarneeb':
        return <TarneebGame key={game.id} {...commonProps} variant="classic" />;
      case 'tarneeb-41':
        return <TarneebGame key={game.id} {...commonProps} variant="syrian41" />;
      case 'trix':
        return <TrixGame key={game.id} {...commonProps} complexMode={false} />;
      case 'trix-complex':
        return <TrixGame key={game.id} {...commonProps} complexMode />;
      case 'hand':
        return <HandRummyGame key={game.id} {...commonProps} variant="hand" />;
      case 'saudi-hand':
        return <HandRummyGame key={game.id} {...commonProps} variant="saudi_hand" />;
      case 'baloot':
        return <BalootGame key={game.id} {...commonProps} />;
      case 'arbaameya':
        return <TarneebGame key={game.id} {...commonProps} variant="arbaameya" />;
      case 'pinochle':
        return <PinochleGame key={game.id} {...commonProps} />;
      case 'banakil':
        return <BanakilGame key={game.id} {...commonProps} />;
      case 'mor-mork':
        return <MorMorkGame key={game.id} {...commonProps} />;
      case 'kout-bo-6':
        return <KoutBo6Game key={game.id} {...commonProps} />;
      case 'estimation':
        return <EstimationGame key={game.id} {...commonProps} />;
      case 'bint-al-sbeet':
        return <BintAlSbeetGame key={game.id} {...commonProps} />;
      case 'basra':
        return <BasraGame key={game.id} {...commonProps} />;
      case 'concan':
        return <HandRummyGame key={game.id} {...commonProps} variant="concan" />;
      case 'tanj':
        return <PinochleTanjGame key={game.id} {...commonProps} variant="tanj" />;

      // ١٣ - ٢٢: ألعاب الطاولة
      case 'ludo':
        return <LudoParcheesiGame key={game.id} {...commonProps} variant="ludo" />;
      case 'chess':
        return <ChessGame key={game.id} {...commonProps} />;
      case 'checkers':
        return <CheckersGame key={game.id} {...commonProps} />;
      case 'domino':
        return <DominoGame key={game.id} {...commonProps} />;
      case 'backgammon':
        return <BackgammonGame key={game.id} {...commonProps} />;
      case 'jackaroo':
        return <JackarooGame key={game.id} {...commonProps} />;
      case 'parcheesi':
        return <LudoParcheesiGame key={game.id} {...commonProps} variant="parcheesi" />;
      case 'mahjong':
        return <MahjongGame key={game.id} {...commonProps} />;
      case 'okey':
        return <HandRummyGame key={game.id} {...commonProps} variant="okey" />;
      case 'bank-al-hazz':
        return <BankAlHazzGame key={game.id} {...commonProps} />;

      // ٢٣ - ٤٠: ألعاب العائلة والجلسات الجماعية
      case 'charades':
        return <PartyWordGame key={game.id} {...commonProps} mode="charades" />;
      case 'draw-and-guess':
        return <DrawAndGuessGame key={game.id} {...commonProps} />;
      case 'categories-stop':
        return <CategoriesStopGame key={game.id} {...commonProps} />;
      case 'trivia':
        return <TriviaGame key={game.id} {...commonProps} kidsMode={false} />;
      case 'battleship':
        return <BattleshipGame key={game.id} {...commonProps} />;
      case 'connect4':
        return <Connect4Game key={game.id} {...commonProps} />;
      case 'uno-colors':
        return <UnoGame key={game.id} {...commonProps} />;
      case 'snakes-ladders':
        return <SnakesLaddersGame key={game.id} {...commonProps} />;
      case 'word-builder-family':
        return <WordBuilderGame key={game.id} {...commonProps} />;
      case 'dots-and-boxes':
        return <DotsAndBoxesGame key={game.id} {...commonProps} />;
      case 'mafia':
        return <MafiaGame key={game.id} {...commonProps} />;
      case 'tic-tac-toe':
        return <TicTacToeGame key={game.id} {...commonProps} />;
      case 'picture-quiz':
        return <VisualProverbsQuizGame key={game.id} {...commonProps} mode="pictures" />;
      case 'who-am-i':
        return <PartyWordGame key={game.id} {...commonProps} mode="whoami" />;
      case 'reaction-reflex':
        return <ReactionReflexGame key={game.id} {...commonProps} />;
      case 'proverbs-guess':
        return <VisualProverbsQuizGame key={game.id} {...commonProps} mode="proverbs" />;
      case 'taboo-word':
        return <PartyWordGame key={game.id} {...commonProps} mode="taboo" />;
      case 'memory-sequence':
        return <MemorySequenceGame key={game.id} {...commonProps} />;

      // ٤١ - ٧٠: ألعاب الأطفال بمشاركة الأب والأم
      case 'kids-memory':
        return <KidsMemoryGame key={game.id} {...commonProps} variant="pictures" />;
      case 'coloring-studio':
        return <ColoringStudioGame key={game.id} {...commonProps} />;
      case 'kids-jigsaw':
        return <KidsPuzzleShapesGame key={game.id} {...commonProps} mode="jigsaw" />;
      case 'shape-color-match':
        return <ShapeColorMatchGame key={game.id} {...commonProps} />;
      case 'animal-sounds':
        return <AnimalQuizSoundGame key={game.id} {...commonProps} mode="sounds" />;
      case 'maze-race':
        return <MazeRaceGame key={game.id} {...commonProps} />;
      case 'spot-differences':
        return <SpotDiffAndHiddenGame key={game.id} {...commonProps} mode="differences" />;
      case 'hidden-objects':
        return <SpotDiffAndHiddenGame key={game.id} {...commonProps} mode="hidden" />;
      case 'connect-dots':
        return <ConnectDotsAndCompleteDrawGame key={game.id} {...commonProps} mode="dots" />;
      case 'kids-arithmetic':
        return <KidsMathSuiteGame key={game.id} {...commonProps} mode="arithmetic" />;
      case 'order-letters':
        return <KidsArabicWordsGame key={game.id} {...commonProps} mode="order_letters" />;
      case 'kids-build-words':
        return <KidsArabicWordsGame key={game.id} {...commonProps} mode="build_words" />;
      case 'visual-memory':
        return <KidsMemoryGame key={game.id} {...commonProps} variant="visual_grid" />;
      case 'kids-car-race':
        return <KidsCarRaceAndFishingGame key={game.id} {...commonProps} mode="cars" />;
      case 'balloon-pop':
        return <BalloonPopGame key={game.id} {...commonProps} />;
      case 'kids-blocks':
        return <KidsBlockAndTreasureGame key={game.id} {...commonProps} mode="blocks" />;
      case 'kids-fishing':
        return <KidsCarRaceAndFishingGame key={game.id} {...commonProps} mode="fishing" />;
      case 'treasure-hunt':
        return <KidsBlockAndTreasureGame key={game.id} {...commonProps} mode="treasure" />;
      case 'story-sequence':
        return <StoryAndFlagsGame key={game.id} {...commonProps} mode="story" />;
      case 'complete-drawings':
        return <ConnectDotsAndCompleteDrawGame key={game.id} {...commonProps} mode="complete_drawing" />;
      case 'guess-animals':
        return <AnimalQuizSoundGame key={game.id} {...commonProps} mode="animals" />;
      case 'flags-quiz':
        return <StoryAndFlagsGame key={game.id} {...commonProps} mode="flags" />;
      case 'multiplication-quiz':
        return <KidsMathSuiteGame key={game.id} {...commonProps} mode="multiplication" />;
      case 'geometry-shapes':
        return <KidsPuzzleShapesGame key={game.id} {...commonProps} mode="geometry" />;
      case 'coop-adventure':
        return <CoopAdventureCookingGame key={game.id} {...commonProps} mode="adventure" />;
      case 'cooking-challenge':
        return <CoopAdventureCookingGame key={game.id} {...commonProps} mode="cooking" />;
      case 'shopping-math':
        return <KidsMathSuiteGame key={game.id} {...commonProps} mode="shopping" />;
      case 'coop-farm':
        return <CoopSimBuilderGame key={game.id} {...commonProps} mode="farm" />;
      case 'coop-city':
        return <CoopSimBuilderGame key={game.id} {...commonProps} mode="city" />;
      case 'kids-trivia':
        return <TriviaGame key={game.id} {...commonProps} kidsMode />;

      // ٧١ - ٧٨: الألعاب الرياضية والترفيهية
      case 'billiards-8ball':
        return <BilliardsGame key={game.id} {...commonProps} variant="8ball" />;
      case 'billiards-9ball':
        return <BilliardsGame key={game.id} {...commonProps} variant="9ball" />;
      case 'air-hockey':
        return <AirHockeyAndPingPongGame key={game.id} {...commonProps} mode="air_hockey" />;
      case 'ping-pong':
        return <AirHockeyAndPingPongGame key={game.id} {...commonProps} mode="ping_pong" />;
      case 'penalty-kicks':
        return <PenaltyAndBowlingGame key={game.id} {...commonProps} mode="penalty" />;
      case 'bowling':
        return <PenaltyAndBowlingGame key={game.id} {...commonProps} mode="bowling" />;
      case 'darts':
        return <DartsAndMiniGolfGame key={game.id} {...commonProps} mode="darts" />;
      case 'mini-golf':
        return <DartsAndMiniGolfGame key={game.id} {...commonProps} mode="minigolf" />;

      // ٧٩ - ٨٨: ألعاب الذكاء والألغاز
      case 'sudoku':
        return <SudokuGame key={game.id} {...commonProps} />;
      case 'game-2048':
        return <Game2048 key={game.id} {...commonProps} />;
      case 'block-puzzle':
        return <BlockPuzzleGame key={game.id} {...commonProps} />;
      case 'match-3':
        return <Match3Game key={game.id} {...commonProps} />;
      case 'crossword':
        return <CrosswordAndWordSearchGame key={game.id} {...commonProps} mode="crossword" />;
      case 'word-search':
        return <CrosswordAndWordSearchGame key={game.id} {...commonProps} mode="word_search" />;
      case 'minesweeper':
        return <MinesweeperGame key={game.id} {...commonProps} />;
      case 'solitaire':
        return <SolitaireGame key={game.id} {...commonProps} variant="klondike" />;
      case 'spider-solitaire':
        return <SolitaireGame key={game.id} {...commonProps} variant="spider" />;
      case 'color-sort':
        return <ColorSortGame key={game.id} {...commonProps} />;

      default:
        return <BalootGame key={game.id} {...commonProps} />;
    }
  };

  const isFamilyOrKidsGame = game.category === 'family' || game.category === 'kids';

  const rewardCoins = roundResult
    ? roundResult.roomTokensWon + roundResult.challengeTokensWon
    : null;

  if (!selectedRoom) {
    return (
      <RoomSelectionLobby
        game={game}
        coins={coins}
        bestScore={bestScore}
        stats={stats}
        gameXp={gameXp}
        launchMode={launchMode}
        activeCompetitive={activeCompetitive}
        muted={muted}
        onToggleMute={onToggleMute}
        onSelectRoom={handleSelectRoom}
        onBack={onBack}
      />
    );
  }

  return (
    <div
      data-table-theme={prefs.tableTheme}
      className="w-full max-w-[1280px] mx-auto px-0 md:px-8 py-0 md:py-8 flex-1 md:flex-initial flex flex-col md:block md:space-y-8 min-h-[100dvh] md:min-h-0"
    >
      {/* Compact Full-Screen Mobile Control Bar (< md) */}
      <div className="md:hidden sticky top-0 z-30 h-12 px-2.5 bg-[#141519]/96 backdrop-blur-md border-b border-white/[0.08] flex items-center justify-between gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setSelectedRoom(null)}
          className="pro-gunmetal-btn inline-flex items-center gap-1 min-h-[36px] px-2.5 text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
        >
          <ArrowRight className="w-4 h-4 text-[#F3CB6E]" />
          <span>الغرف</span>
        </button>

        <div className="min-w-0 flex-1 flex items-center justify-center gap-1.5 text-center">
          <h1 className="font-display text-xs font-extrabold text-white truncate">
            {game.title}
          </h1>
          <span className="text-[10px] font-mono text-emerald-300 tabular-nums shrink-0">
            +{toArabicDigits(selectedRoom.prize)}
          </span>
          {(launchMode === 'time_challenge' || launchMode === 'brain_blitz') ? (
            <span
              className={`text-[11px] font-mono font-bold tabular-nums shrink-0 ${
                timerExpired
                  ? 'text-rose-400'
                  : timeLeft <= 12
                    ? 'text-amber-300'
                    : launchMode === 'brain_blitz'
                      ? 'text-violet-300'
                      : 'text-[#E9AE3B]'
              }`}
            >
              {timerExpired
                ? 'انتهى'
                : `${toArabicDigits(timeLeft)}ث${launchMode === 'brain_blitz' ? ` · ${toArabicDigits(liveScore * 2)}×٢` : ''}`}
            </span>
          ) : liveScore > 0 ? (
            <span className="text-[11px] font-mono font-bold text-[#E9AE3B] tabular-nums shrink-0">
              {toArabicDigits(liveScore)}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowLiveModal(true)}
            aria-label="البث المباشر للعبة"
            className={`min-w-[38px] min-h-[38px] px-1.5 flex items-center justify-center gap-1 rounded-lg border transition-colors ${
              liveStreamStatus.isLive
                ? 'bg-rose-600/25 border-rose-500/60 text-rose-300'
                : 'bg-[#131B24] border-white/10 text-slate-200'
            }`}
          >
            <Radio className={`w-4 h-4 ${liveStreamStatus.isLive ? 'animate-pulse text-rose-400' : 'text-rose-400'}`} />
            {liveStreamStatus.isLive && (
              <span className="text-[10px] font-bold">مباشر</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowThemeModal(true)}
            aria-label="تخصيص شكل الطاولة والورق"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#131B24] border border-[#D99B26]/35 text-[#E9AE3B]"
          >
            <Palette className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowMobileInfo(true)}
            aria-label="طريقة اللعب والخيارات"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#131B24] border border-white/10 text-slate-200"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleRestart}
            aria-label="إعادة اللعبة"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#131B24] border border-white/10 text-slate-200"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          {onOpenReportModal && (
            <button
              type="button"
              onClick={() =>
                onOpenReportModal({
                  targetPlayerId: liveRoom?.hostId ?? `room_${game.id}`,
                  targetPlayerName: liveRoom?.hostName ?? `طاولة ${game.title}`,
                  contextType: 'room',
                  contextId: liveRoom?.code ?? game.id,
                })
              }
              aria-label="الإبلاغ عن غش أو إساءة"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#131B24] border border-rose-500/35 text-rose-300"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-[#131B24] border border-white/10 text-slate-200"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Slim mobile timer hairline when in time challenge or 60s brain blitz */}
      {(launchMode === 'time_challenge' || launchMode === 'brain_blitz') && (
        <div className="md:hidden w-full h-1 bg-[#07150E] shrink-0">
          <div
            className={`h-full transition-all duration-1000 ${
              timeLeft <= 12
                ? 'bg-rose-500'
                : launchMode === 'brain_blitz'
                  ? 'bg-violet-400'
                  : 'bg-[#E9AE3B]'
            }`}
            style={{
              width: `${Math.max(0, (timeLeft / (launchMode === 'brain_blitz' ? 60 : 45)) * 100)}%`,
            }}
          />
        </div>
      )}

      {/* Desktop Stage Top Bar (md+) */}
      <div className="hidden md:flex flex-row items-center justify-between gap-3 pro-panel rounded-2xl px-4 py-3">
        <div className="flex items-center justify-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="pro-gunmetal-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg whitespace-nowrap shrink-0"
          >
            <ArrowRight className="w-4 h-4 text-[#F3CB6E]" />
            <span>المكتبة</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedRoom(null)}
            className="px-3 py-2 text-xs font-bold bg-[#232018] hover:bg-[#2F2A1D] border border-[#D9A441]/45 rounded-lg text-[#FCE7A2] transition-colors whitespace-nowrap shrink-0"
          >
            تغيير الغرفة
          </button>

          <div className="min-w-0 text-right">
            <h1 className="font-display text-xl font-extrabold text-white truncate">
              {game.title}
            </h1>
            <p className="text-[11px] text-zinc-400 truncate">
              {cat?.shortLabel} · {selectedRoom.name} · الجائزة +{toArabicDigits(selectedRoom.prize)} توكن (×{toArabicDigits(selectedRoom.multiplier)})
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 shrink-0">
          <PlayerAchievements compact showEmptyStarter={false} />

          <div className="pro-panel-recessed flex items-center gap-2 text-xs text-zinc-300 tabular-nums px-3 py-2 rounded-lg">
            <Coins className="w-3.5 h-3.5 text-[#F3CB6E]" />
            <span className="font-mono font-bold text-[#F7DC8B]">{toArabicDigits(coins)}</span>
            <span aria-hidden="true">·</span>
            <span>الحالي: <strong className="text-[#F3CB6E] font-mono">{toArabicDigits(liveScore)}</strong></span>
            <span aria-hidden="true">·</span>
            <span>الأفضل: <strong className="text-white font-mono">{toArabicDigits(bestScore)}</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLiveModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold border rounded-lg transition-colors whitespace-nowrap ${
                liveStreamStatus.isLive
                  ? 'bg-rose-600/20 hover:bg-rose-600/30 border-rose-500/60 text-rose-200'
                  : 'bg-[#131B24] hover:bg-[#1A2430] border-rose-500/35 text-rose-300'
              }`}
            >
              <Radio className={`w-4 h-4 ${liveStreamStatus.isLive ? 'animate-pulse text-rose-400' : 'text-rose-400'}`} />
              <span>
                {liveStreamStatus.isLive
                  ? `مباشر · ${liveStreamStatus.platformLabel}`
                  : 'بث مباشر'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowRulesEncyclopedia(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-emerald-500/35 rounded-lg text-emerald-300 transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>القوانين الرسمية</span>
            </button>

            <button
              type="button"
              onClick={() => setShowThemeModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-[#D99B26]/40 rounded-lg text-[#FDE68A] transition-colors"
            >
              <Palette className="w-4 h-4 text-[#E9AE3B]" />
              <span>المظهر</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="إعادة اللعبة"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-[#131B24] hover:bg-[#1A2430] border border-white/10 rounded-lg text-slate-200 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>إعادة</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(game.id)}
              aria-label="المفضلة"
              className={`p-2 rounded-lg border transition-colors ${
                isFav
                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-400'
                  : 'bg-[#131B24] border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
            </button>

            {onOpenReportModal && (
              <button
                type="button"
                onClick={() =>
                  onOpenReportModal({
                    targetPlayerId: liveRoom?.hostId ?? `room_${game.id}`,
                    targetPlayerName: liveRoom?.hostName ?? `طاولة ${game.title}`,
                    contextType: 'room',
                    contextId: liveRoom?.code ?? game.id,
                  })
                }
                title="الإبلاغ عن إساءة أو غش"
                aria-label="الإبلاغ عن إساءة أو غش"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#131B24] hover:bg-rose-500/15 border border-rose-500/30 text-xs font-bold text-rose-300 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>إبلاغ</span>
              </button>
            )}

            {onOpenFriendsModal && (
              <button
                type="button"
                onClick={() => onOpenFriendsModal('invites')}
                title="الأصدقاء والهدايا والدعوات"
                aria-label="الأصدقاء والهدايا والدعوات"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/10 hover:border-[#D9A441]/50 text-xs font-bold text-[#F3CB6E] transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>أصدقاء ودعوة</span>
              </button>
            )}

            {onOpenAudioPanel && (
              <button
                type="button"
                onClick={onOpenAudioPanel}
                title="لوحة التحكم الصوتية المتقدمة (الورق والأوسمة وخلفية الطاولة ومؤثرات القوة)"
                aria-label="لوحة التحكم الصوتية المتقدمة"
                className="p-2 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/10 hover:border-[#D99B26]/50 text-slate-300 hover:text-[#F5C542] transition-colors"
              >
                <Sliders className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleVisual3D}
              aria-pressed={visual3DEnabled}
              title={visual3DEnabled ? 'إيقاف مؤثرات 3D البصرية' : 'تشغيل مؤثرات 3D البصرية'}
              aria-label={visual3DEnabled ? 'إيقاف مؤثرات 3D البصرية' : 'تشغيل مؤثرات 3D البصرية'}
              className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-extrabold transition-colors whitespace-nowrap ${
                visual3DEnabled
                  ? 'bg-[#D99B26]/18 border-[#F5C542]/55 text-[#FDE68A] hover:bg-[#D99B26]/28'
                  : 'bg-[#131B24] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>3D</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              className="p-2 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/10 text-slate-300 hover:text-white transition-colors"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Parent-Child Co-Play Session Strip (Desktop, or toggled from mobile sheet) */}
      {parentAccount && coPlayChild ? (
        <div className="hidden md:flex bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-4 py-3 flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <Users className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="font-bold text-emerald-300">
                لعب عائلي مشترك: {parentAccount.displayName} × {coPlayChild.displayName}
              </span>
              <span className="text-slate-400 mx-2 hidden sm:inline">·</span>
              <span className="block sm:inline text-xs text-slate-300">
                إتمام الجولة معاً يمنح كل واحد منكما +٢٥ توكن!
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCoTurn((t) => (t === 'parent' ? 'child' : 'parent'))}
              className="px-3 py-1.5 text-xs font-bold bg-[#0B1117] border border-emerald-400/40 text-emerald-200 rounded-lg"
            >
              الدور: {coTurn === 'parent' ? parentAccount.displayName : coPlayChild.displayName} (تبديل)
            </button>
            <button
              type="button"
              onClick={stopCoPlay}
              className="px-2.5 py-1.5 text-xs text-slate-400 hover:text-white"
            >
              إنهاء
            </button>
          </div>
        </div>
      ) : (
        isFamilyOrKidsGame &&
        parentAccount &&
        childrenList.length > 0 && (
          <div className="hidden md:flex bg-[#131B24] border border-white/10 rounded-xl px-4 py-3 flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Users className="w-4 h-4 text-[#E9AE3B] shrink-0" />
              <span>ألعاب العائلة والأطفال أجمل معاً — شارك طفلك اللعب لتربحا +٢٥ توكن معاً:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {childrenList.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => startCoPlay(ch.id)}
                  className="px-3 py-1.5 text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-emerald-200 rounded-lg transition-colors"
                >
                  العب مع {ch.displayName}
                </button>
              ))}
            </div>
          </div>
        )
      )}

      {/* Special Challenge / Learning Mode Strip (Desktop) */}
      {launchMode !== 'standard' && (
        <div className="hidden md:block bg-[#131B24] border border-[#D99B26]/35 rounded-xl px-5 py-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm">
              {launchMode === 'daily' && (
                <>
                  <Flame className="w-4 h-4 text-[#E9AE3B] shrink-0" />
                  <div>
                    <span className="font-bold text-[#E9AE3B]">تحدي اليوم</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-200">
                      {isDailyDone
                        ? 'تمت مكافأتك اليوم بالفعل — يمكنك اللعب لتحسين رقمك.'
                        : 'أكمل الجولة للنهاية لربح +٥٠ توكن ووسام البطل اليومي.'}
                    </span>
                  </div>
                </>
              )}

              {launchMode === 'time_challenge' && (
                <>
                  <Timer className="w-4 h-4 text-[#E9AE3B] shrink-0" />
                  <div>
                    <span className="font-bold text-[#E9AE3B]">تحدي الزمن السريع (١٠ ثوانٍ للحركة)</span>
                    <span className="text-slate-400 mx-2 hidden sm:inline">·</span>
                    <span className="block sm:inline text-slate-200">
                      العب بإيقاع خاطف واكسب +٣٥ توكن قبل انتهاء المؤقت!
                    </span>
                  </div>
                </>
              )}

              {launchMode === 'brain_blitz' && (
                <>
                  <Zap className="w-4 h-4 text-violet-400 shrink-0" />
                  <div>
                    <span className="font-bold text-violet-300">تحدي الذكاء السريع (٦٠ ثانية · نقاط ×٢)</span>
                    <span className="text-slate-400 mx-2 hidden sm:inline">·</span>
                    <span className="block sm:inline text-slate-200 tabular-nums">
                      النقاط المضاعفة الحالية: <strong className="text-[#F5C542]">{toArabicDigits(liveScore * 2)}</strong> · حقق ٢٠٠ نقطة مضاعفة لكسب +٤٥ توكن!
                    </span>
                  </div>
                </>
              )}

              {launchMode === 'ai_challenge' && (
                <>
                  <Bot className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <span className="font-bold text-sky-400">تحدي الذكاء الاصطناعي</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-200">
                      الفوز في هذه المواجهة يضيف +٤٠ توكن لرصيدك.
                    </span>
                  </div>
                </>
              )}

              {launchMode === 'learning' && (
                <>
                  <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <span className="font-bold text-emerald-400">وضع التعلم وفهم القواعد</span>
                    <span className="text-slate-400 mx-2">·</span>
                    <span className="text-slate-200">
                      استعن بملخص القواعد التوضيحي أثناء اللعب.
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              {(launchMode === 'time_challenge' || launchMode === 'brain_blitz') && (
                <div
                  className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold tabular-nums ${
                    timerExpired
                      ? 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                      : timeLeft <= 12
                        ? 'bg-amber-950/60 border-amber-400/50 text-amber-300'
                        : launchMode === 'brain_blitz'
                          ? 'bg-violet-950/50 border-violet-400/45 text-violet-200'
                          : 'bg-[#0B1117] border-white/10 text-white'
                  }`}
                >
                  {timerExpired
                    ? 'انتهى الوقت'
                    : launchMode === 'brain_blitz'
                      ? `المتبقي: ${toArabicDigits(timeLeft)} ث (×٢)`
                      : `البرق: ${toArabicDigits(timeLeft)} ث`}
                </div>
              )}

              {launchMode === 'brain_blitz' && !roundCompleted && liveScore > 0 && (
                <button
                  type="button"
                  onClick={() => handleGameComplete(liveScore, liveScore >= 100)}
                  className="px-3 py-1.5 text-xs font-extrabold bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] rounded-lg transition-colors whitespace-nowrap"
                >
                  احتساب النقاط الآن
                </button>
              )}

              {launchMode === 'learning' && (
                <button
                  type="button"
                  onClick={() => setShowInlineRules((v) => !v)}
                  className="px-3 py-1.5 text-xs font-bold bg-[#0B1117] hover:bg-[#1A2430] border border-white/10 rounded-lg text-emerald-300 transition-colors"
                >
                  {showInlineRules ? 'إخفاء دليل القواعد' : 'إظهار دليل القواعد'}
                </button>
              )}
            </div>
          </div>

          {(launchMode === 'time_challenge' || launchMode === 'brain_blitz') && (
            <div className="w-full h-1.5 bg-[#0B1117] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ${
                  timeLeft <= 12
                    ? 'bg-rose-500'
                    : launchMode === 'brain_blitz'
                      ? 'bg-violet-400'
                      : 'bg-[#E9AE3B]'
                }`}
                style={{
                  width: `${Math.max(0, (timeLeft / (launchMode === 'brain_blitz' ? 60 : 45)) * 100)}%`,
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Time Expired Notice */}
      {launchMode === 'time_challenge' && timerExpired && (
        <div className="bg-rose-950/85 md:bg-rose-950/40 border-b md:border border-rose-500/40 rounded-none md:rounded-xl px-3.5 sm:px-5 py-2.5 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <p className="text-xs sm:text-sm text-rose-200 font-bold">
            انتهى مؤقت الـ ٤٥ ثانية قبل إتمام الجولة!
          </p>
          <button
            type="button"
            onClick={handleRestart}
            className="px-3.5 py-1.5 text-xs font-bold bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] rounded-lg transition-colors"
          >
            إعادة تحدي البرق
          </button>
        </div>
      )}

      {/* Earned Co-Play Bonus Banner */}
      {coPlayRewarded && coPlayChild && parentAccount && (
        <div className="bg-emerald-950/85 md:bg-emerald-950/45 border-b md:border border-emerald-500/45 rounded-none md:rounded-xl px-3.5 sm:px-5 py-2.5 sm:py-3.5 flex items-center gap-3 text-xs sm:text-sm text-emerald-200 font-bold shrink-0">
          <Users className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
          <span>
            أحسنتما! تم منح +٢٥ توكن لكل من {parentAccount.displayName} و {coPlayChild.displayName}.
          </span>
        </div>
      )}

      {/* Earned Symbolic Reward Banner */}
      {rewardCoins !== null && rewardCoins > 0 && (
        <div className="bg-emerald-950/85 md:bg-emerald-950/45 border-b md:border border-emerald-500/45 rounded-none md:rounded-xl px-3.5 sm:px-5 py-2.5 sm:py-3.5 flex items-center gap-3 text-xs sm:text-sm text-emerald-200 font-bold shrink-0">
          <Award className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
          <span>
            مبارك! حصلت على +{toArabicDigits(rewardCoins)} توكن
            {launchMode === 'daily' ? ' ووسام البطل اليومي' : ''} في رصيدك.
          </span>
        </div>
      )}

      {/* Inline Learning Rules Panel (Desktop) */}
      {showInlineRules && (
        <div className="hidden md:block bg-[#131B24] border border-emerald-500/30 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-emerald-300">
              {ruleLesson ? ruleLesson.title : `دليل قواعد ${game.title}`}
            </h2>
            <button
              type="button"
              onClick={() => setShowRulesEncyclopedia(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-bold text-emerald-200 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>فتح القوانين الرسمية الكاملة</span>
            </button>
          </div>
          {ruleLesson && (
            <p className="text-sm text-slate-300 leading-relaxed">
              {ruleLesson.summary}
            </p>
          )}
          <ul className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-200">
            {(ruleLesson ? ruleLesson.keyRules : game.instructions).map((rule, idx) => (
              <li
                key={idx}
                className="bg-[#0B1117] border border-white/8 rounded-lg p-3 flex items-start gap-2"
              >
                <span className="font-mono text-emerald-400 font-bold shrink-0">
                  {toArabicDigits(idx + 1)}.
                </span>
                <span className="leading-relaxed">{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Competitive Match Rules Strip (Free Round Count & Strict Duration Tier) */}
      {(compRoundsCount || compDurationMins) && (
        <div className="bg-[#12161E] border border-[#D99B26]/30 rounded-none md:rounded-xl px-3.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {compRoundsCount && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#D99B26]/15 border border-[#D99B26]/35 text-[#FDE68A] font-extrabold">
                عدد الجولات: {toArabicDigits(compRoundsCount)}
              </span>
            )}
            {compDurationMins && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 font-extrabold">
                مدة المباراة: {toArabicDigits(compDurationMins)} دقيقة
              </span>
            )}
          </div>
          {compDurationLeftSec !== null && (
            <span
              className={`inline-flex items-center gap-1.5 font-mono font-black tabular-nums px-2.5 py-0.5 rounded-lg border ${
                compDurationLeftSec <= 60
                  ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                  : 'bg-black/40 border-white/15 text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[#F5C542]" />
              <span>
                {String(Math.floor(compDurationLeftSec / 60)).padStart(2, '0')}:
                {String(compDurationLeftSec % 60).padStart(2, '0')}
              </span>
            </span>
          )}
        </div>
      )}

      {/* Live Online Multiplayer / 2v2 / Spectator & Safe Quick-Chat Strip */}
      {liveRoom && activeCompetitive?.liveRoomCode === liveRoom.code && (
        <div className="bg-[#131B24] border border-emerald-500/35 rounded-none md:rounded-xl px-3.5 sm:px-5 py-3 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {asSpectator ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-500/15 border border-sky-400/35 text-sky-300 font-extrabold">
                  <Eye className="w-3.5 h-3.5" />
                  <span>وضع المشاهد المباشر</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 font-extrabold">
                  <Users className="w-3.5 h-3.5" />
                  <span>{liveRoom.mode === '2v2' ? 'مباراة فرق ٢×٢ مباشرة' : 'غرفة أونلاين مباشرة'}</span>
                </span>
              )}
              <span className="font-bold text-white">{liveRoom.name}</span>
              <span className="font-mono text-[11px] text-[#E9AE3B]">#{liveRoom.code}</span>
              {liveRoom.musicDj && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0B1117] border border-[#D99B26]/35 text-[11px] text-[#FDE68A]">
                  <Music className="w-3 h-3 text-[#E9AE3B]" />
                  <span>
                    {liveRoom.musicDj.ownerName}: {liveRoom.musicDj.trackTitle}
                  </span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {liveRoom.seats.map((p) => (
                <span
                  key={p.clientId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B1117] border border-white/10 text-[11px]"
                >
                  {liveRoom.mode === '2v2' && (
                    <span className={p.team === 'A' ? 'text-sky-300 font-extrabold' : 'text-amber-300 font-extrabold'}>
                      {p.team === 'A' ? 'أ' : 'ب'}
                    </span>
                  )}
                  <span className="font-bold text-white">{p.name}</span>
                  <span className="font-mono text-[#E9AE3B]">{toArabicDigits(p.score)}</span>
                  {p.clientId !== selfClientId && onAddFriend && (
                    <button
                      type="button"
                      disabled={friendNames.includes(p.name)}
                      onClick={() => {
                        sound.click();
                        onAddFriend(p.name);
                      }}
                      title={friendNames.includes(p.name) ? 'صديق مضاف' : `إضافة ${p.name} كصديق`}
                      className={
                        friendNames.includes(p.name)
                          ? 'text-emerald-400 cursor-default'
                          : 'text-emerald-300 hover:text-white'
                      }
                    >
                      {friendNames.includes(p.name) ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <UserPlus className="w-3 h-3" />
                      )}
                    </button>
                  )}
                  {onOpenReportModal && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReportModal({
                          targetPlayerId: p.clientId,
                          targetPlayerName: p.name,
                          contextType: 'room',
                          contextId: liveRoom.code,
                        })
                      }
                      title={`إبلاغ عن ${p.name}`}
                      className="text-slate-500 hover:text-rose-300"
                    >
                      <Flag className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          </div>

          {onSendQuickChat && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'gg', label: '👏 أحسنت' },
                  { id: 'fire', label: '🔥 حركة ذكية' },
                  { id: 'gl', label: '🤝 حظاً طيباً' },
                  { id: 'wow', label: '⚡ سريع!' },
                ].map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onSendQuickChat(liveRoom.code, { presetId: q.id })}
                    className="px-2.5 py-1 rounded-md bg-[#0B1117] hover:bg-[#1A2430] border border-white/10 text-[11px] font-bold text-slate-200"
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!stageChatDraft.trim()) return;
                  onSendQuickChat(liveRoom.code, { text: stageChatDraft.trim() });
                  setStageChatDraft('');
                }}
                className="flex items-center gap-1.5"
              >
                <div className="relative">
                  <MessageCircle className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={80}
                    value={stageChatDraft}
                    onChange={(e) => setStageChatDraft(e.target.value)}
                    placeholder="رسالة سريعة..."
                    className="h-8 pr-8 pl-2.5 w-40 sm:w-48 rounded-lg bg-[#0B1117] border border-white/12 text-[11px] text-white"
                  />
                </div>
                <button
                  type="submit"
                  aria-label="إرسال رسالة"
                  className="h-8 px-2.5 rounded-lg bg-[#D99B26] text-[#0B1117] font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}

          {liveRoom.chat.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
              {liveRoom.chat.slice(-3).map((msg) => (
                <span key={msg.id} className="px-2 py-0.5 rounded bg-[#0B1117] border border-white/6">
                  <strong className="text-[#E9AE3B]">{msg.senderName}:</strong> {msg.text}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Playable Canvas / Table (Full-screen flex stretch on mobile) */}
      <div className="relative flex-1 flex flex-col">
        <div
          key={`${game.id}-${stageRunId}`}
          onPointerDownCapture={() => !asSpectator && sound.markHumanArenaAction()}
          onKeyDownCapture={() => !asSpectator && sound.markHumanArenaAction()}
          className={`stage-arena live-3d-camera-stage live-lighting-stage flex-1 flex flex-col md:p-1.5 md:rounded-[1.5rem] md:bg-gradient-to-br md:from-[#3A3E48] md:via-[#1F2127] md:to-[#2D3038] md:shadow-[0_22px_50px_rgba(0,0,0,0.62)] [&>*]:flex-1 [&>*]:rounded-none md:[&>*]:rounded-[1.2rem] ${
            asSpectator && game.category !== 'cards' ? 'pointer-events-none select-none opacity-95' : ''
          } ${
            arenaRecoil
              ? arenaRecoil.strength === 'heavy'
                ? 'fx-3d-arena-recoil-heavy'
                : arenaRecoil.strength === 'medium'
                  ? 'fx-3d-arena-recoil-medium'
                  : 'fx-3d-arena-recoil-soft'
              : ''
          }`}
        >
          {asSpectator && game.category === 'cards' ? (
            <SpectatorSafeTable
              game={game}
              liveRoom={liveRoom}
              selfClientId={selfClientId}
              friendNames={friendNames}
              onAddFriend={onAddFriend}
            />
          ) : (
            renderGame()
          )}
        </div>

        {/* Unobtrusive Bottom-Left Quick Controls Cluster (3D Cards + Lighting/3D Camera + Music DJ + Pre-Throw Power FX) */}
        <div className="absolute bottom-3 left-3 z-30 flex items-end gap-2">
          {game.category === 'cards' && (
            <LiveCardDeckQuickPicker
              open={showCardDeckPicker}
              onOpenChange={(nextOpen) => {
                setShowCardDeckPicker(nextOpen);
                if (nextOpen) {
                  setShowCameraLighting(false);
                  setShowMusicPlayer(false);
                  setShowQuickSoundPicker(false);
                }
              }}
              onOpenFullStudio={() => setShowThemeModal(true)}
            />
          )}

          <LiveCameraLightingBar
            open={showCameraLighting}
            onOpenChange={(nextOpen) => {
              setShowCameraLighting(nextOpen);
              if (nextOpen) {
                setShowCardDeckPicker(false);
                setShowMusicPlayer(false);
                setShowQuickSoundPicker(false);
              }
            }}
            onOpenFullStudio={() => setShowThemeModal(true)}
          />

          <TableMusicPlayer
            open={showMusicPlayer}
            onOpenChange={(nextOpen) => {
              setShowMusicPlayer(nextOpen);
              if (nextOpen) {
                setShowCardDeckPicker(false);
                setShowQuickSoundPicker(false);
                setShowCameraLighting(false);
              }
            }}
            liveRoom={liveRoom}
            asSpectator={asSpectator}
            selfClientId={selfClientId}
            selfPlayerName={selfPlayerName}
            globalMuted={muted}
            onToggleRoomMusic={onToggleRoomMusic}
            onStopRoomMusic={onStopRoomMusic}
            onPlaybackActiveChange={setCustomSongPlaying}
          />

          {audioPrefs.powerFxEnabledInGame && !asSpectator && (
            <div
              ref={quickPickerRef}
              onPointerDown={(e) => e.stopPropagation()}
              className="relative flex flex-col items-start gap-2"
            >
              {showQuickSoundPicker && (
                <div
                  role="dialog"
                  aria-label="تجهيز مؤثر الورقة القادمة"
                  className="bg-[#0B1117]/95 backdrop-blur-md border border-white/15 rounded-2xl p-2.5 shadow-2xl space-y-2 max-w-[calc(100vw-1.5rem)] animate-[card-pop_0.18s_cubic-bezier(0.16,1,0.3,1)]"
                >
                  <div className="flex items-center justify-between gap-3 px-1">
                    <span className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
                      اختر صوتاً للرمية القادمة
                    </span>
                    <div className="flex items-center gap-1.5">
                      {armedEffect && (
                        <button
                          type="button"
                          onClick={handleDisarmSound}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 text-[10px] font-bold text-slate-300 whitespace-nowrap shrink-0"
                        >
                          <X className="w-3 h-3" />
                          <span>إلغاء</span>
                        </button>
                      )}
                      {onOpenAudioPanel && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowQuickSoundPicker(false);
                            onOpenAudioPanel();
                          }}
                          title="فتح لوحة التحكم الصوتية المتقدمة"
                          aria-label="فتح لوحة التحكم الصوتية المتقدمة"
                          className="p-1.5 rounded-md bg-white/5 hover:bg-white/10 text-[#E9AE3B]"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {POWER_EFFECT_PRESETS.map((fx) => {
                      const isArmed = armedEffect === fx.id;
                      return (
                        <button
                          key={fx.id}
                          type="button"
                          onClick={() => handleArmSoundForNextPlay(fx.id)}
                          title={
                            isArmed
                              ? `إلغاء تجهيز ${fx.label}`
                              : `تجهيز ${fx.label} عند رمي الورقة القادمة`
                          }
                          className={`flex flex-col items-center justify-center gap-1 min-w-[58px] min-h-[54px] px-2 py-1.5 rounded-xl border text-[10px] font-extrabold whitespace-nowrap shrink-0 active:scale-95 transition-colors ${
                            isArmed
                              ? 'bg-[#D99B26]/20 border-[#D99B26] text-[#FDE68A]'
                              : 'bg-[#131B24]/90 hover:bg-[#1A2430] border-white/10 text-slate-200'
                          }`}
                        >
                          {renderPowerIcon(fx.id)}
                          <span>{fx.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !audioPrefs.koSoundEnabled;
                        sound.setKoSoundEnabled(next);
                      }}
                      aria-pressed={audioPrefs.koSoundEnabled}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                        audioPrefs.koSoundEnabled
                          ? 'bg-rose-500/15 border-rose-400/50 text-rose-200 hover:bg-rose-500/25'
                          : 'bg-[#0B1117] border-white/15 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 min-w-0 truncate">
                        {audioPrefs.koSoundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">الضربة القاضية</span>
                      </span>
                      <span className="text-[10px] font-extrabold shrink-0">
                        {audioPrefs.koSoundEnabled ? 'مفعّل' : 'صامت'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !audioPrefs.majorEventsSoundEnabled;
                        sound.setMajorEventsSoundEnabled(next);
                      }}
                      aria-pressed={audioPrefs.majorEventsSoundEnabled}
                      className={`flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors ${
                        audioPrefs.majorEventsSoundEnabled
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/25'
                          : 'bg-[#0B1117] border-white/15 text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 min-w-0 truncate">
                        {audioPrefs.majorEventsSoundEnabled ? (
                          <Volume2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className="truncate">الأحداث الكبرى</span>
                      </span>
                      <span className="text-[10px] font-extrabold shrink-0">
                        {audioPrefs.majorEventsSoundEnabled ? 'مفعّل' : 'صامت'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const next = !showQuickSoundPicker;
                  setShowQuickSoundPicker(next);
                  if (next) {
                    setShowCardDeckPicker(false);
                    setShowMusicPlayer(false);
                    setShowCameraLighting(false);
                  }
                }}
                title={
                  armedEffectMeta
                    ? `مجهّز للرمية القادمة: ${armedEffectMeta.label} (اضغط للتغيير أو الإلغاء)`
                    : 'تجهيز مؤثر صوتي قبل رمي الورقة'
                }
                aria-label={
                  armedEffectMeta
                    ? `مجهّز للرمية القادمة: ${armedEffectMeta.label}`
                    : 'تجهيز مؤثر صوتي قبل رمي الورقة'
                }
                className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
                  armedEffectMeta
                    ? 'bg-[#0B1117]/95 border-[#D99B26] text-[#FDE68A] ring-2 ring-[#D99B26]/35 opacity-100'
                    : showQuickSoundPicker
                      ? 'bg-[#131B24] border-[#D99B26]/70 text-[#E9AE3B] opacity-100'
                      : 'bg-[#0B1117]/75 hover:bg-[#131B24] border-white/15 text-slate-300 opacity-75 hover:opacity-100'
                }`}
              >
                {armedEffectMeta ? (
                  renderPowerIcon(armedEffectMeta.id)
                ) : (
                  <Zap className="w-4 h-4 text-[#E9AE3B]" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Desktop Instructions Strip */}
      <section className="hidden md:block pro-panel rounded-2xl p-6 space-y-3">
        <h2 className="font-display text-base font-extrabold text-white">طريقة اللعب</h2>
        <div className="grid grid-cols-3 gap-4 text-sm text-slate-300 leading-relaxed">
          {game.instructions.map((step, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span className="font-mono text-[#E9AE3B] font-bold shrink-0">
                {toArabicDigits(i + 1)}.
              </span>
              <span>{step}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Desktop Related Games */}
      {relatedGames.length > 0 && (
        <section className="hidden md:block space-y-4 pt-4 border-t border-white/8">
          <h2 className="font-display text-lg font-bold text-white">ألعاب مقترحة</h2>
          <div className="grid grid-cols-3 gap-6">
            {relatedGames.map((rel) => (
              <GameCard
                key={rel.id}
                game={rel}
                stats={allStats[rel.id]}
                gameXp={allGameXp[rel.id] ?? 0}
                isFavorite={favorites.includes(rel.id)}
                onPlay={onSelectGame}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* On-demand Mobile Rules & Options Sheet */}
      {showMobileInfo && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end"
          onClick={() => setShowMobileInfo(false)}
        >
          <div
            className="w-full bg-[#131B24] border-t border-white/15 rounded-t-2xl p-4 pb-6 space-y-4 max-h-[80dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-extrabold text-white">{game.title}</h2>
                <p className="text-xs text-slate-400">
                  {cat?.shortLabel} · {game.playersLabel} · الأفضل: {toArabicDigits(bestScore)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMobileInfo(false)}
                aria-label="إغلاق"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-[#0B1117] border border-white/10 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(game.id)}
                className={`flex-1 py-2.5 px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                  isFav
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                    : 'bg-[#0B1117] border-white/10 text-slate-200'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                <span>{isFav ? 'في المفضلة' : 'أضف للمفضلة'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileInfo(false);
                  onBack();
                }}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#D99B26] text-[#0B1117] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <ArrowRight className="w-4 h-4" />
                <span>الخروج للرئيسية</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowMobileInfo(false);
                  setShowLiveModal(true);
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-rose-600/20 border border-rose-500/45 text-rose-200 text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Radio className="w-4 h-4 text-rose-400" />
                <span>
                  {liveStreamStatus.isLive
                    ? `إدارة البث المباشر (${liveStreamStatus.platformLabel})`
                    : 'بث اللعبة مباشرة على أي منصة'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMobileInfo(false);
                  setShowQuickSoundPicker(false);
                  setShowMusicPlayer(true);
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-[#0B1117] border border-emerald-500/35 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <Music className="w-4 h-4 text-emerald-400" />
                <span>
                  {liveRoom?.musicDj
                    ? `أغنية الطاولة: ${liveRoom.musicDj.ownerName}`
                    : 'تشغيل أغنية من الجهاز (لاعب واحد)'}
                </span>
              </button>

              {audioPrefs.powerFxEnabledInGame && !asSpectator && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileInfo(false);
                    setShowMusicPlayer(false);
                    setShowQuickSoundPicker(true);
                  }}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#0B1117] border border-[#D99B26]/35 text-[#FDE68A] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4 text-[#E9AE3B]" />
                  <span>
                    {armedEffectMeta
                      ? `مجهّز للرمية القادمة: ${armedEffectMeta.label}`
                      : 'تجهيز مؤثر قبل رمي الورقة'}
                  </span>
                </button>
              )}

              {onOpenFriendsModal && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileInfo(false);
                    onOpenFriendsModal('invites');
                  }}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#0B1117] border border-emerald-400/35 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>الأصدقاء والهدايا والدعوات</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleToggleVisual3D}
                aria-pressed={visual3DEnabled}
                className={`w-full py-2.5 px-3 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-2 ${
                  visual3DEnabled
                    ? 'bg-[#D99B26]/20 border-[#F5C542]/50 text-[#FDE68A]'
                    : 'bg-[#0B1117] border-white/15 text-slate-300'
                }`}
              >
                <Sparkles className="w-4 h-4 text-[#F5C542]" />
                <span>
                  {visual3DEnabled ? 'مؤثرات 3D البصرية: مفعّلة (بدون صوت)' : 'مؤثرات 3D البصرية: متوقفة'}
                </span>
              </button>

              {onOpenAudioPanel && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMobileInfo(false);
                    onOpenAudioPanel();
                  }}
                  className="w-full py-2.5 px-3 rounded-lg bg-[#0B1117] border border-[#D99B26]/40 text-[#FDE68A] text-xs font-bold inline-flex items-center justify-center gap-2"
                >
                  <Sliders className="w-4 h-4 text-[#E9AE3B]" />
                  <span>إعدادات الصوت المتقدمة</span>
                </button>
              )}
            </div>

            {parentAccount && coPlayChild ? (
              <div className="bg-emerald-950/40 border border-emerald-500/35 rounded-xl p-3 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-300">
                  مشترك: {parentAccount.displayName} × {coPlayChild.displayName}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCoTurn((t) => (t === 'parent' ? 'child' : 'parent'))}
                    className="px-2.5 py-1 text-[11px] font-bold bg-[#0B1117] border border-emerald-400/40 text-emerald-200 rounded-md"
                  >
                    الدور: {coTurn === 'parent' ? parentAccount.displayName : coPlayChild.displayName}
                  </button>
                  <button
                    type="button"
                    onClick={stopCoPlay}
                    className="px-2 py-1 text-[11px] text-slate-400"
                  >
                    إنهاء
                  </button>
                </div>
              </div>
            ) : (
              isFamilyOrKidsGame &&
              parentAccount &&
              childrenList.length > 0 && (
                <div className="bg-[#0B1117] border border-white/10 rounded-xl p-3 space-y-2">
                  <p className="text-xs text-slate-300">شارك طفلك اللعب (+٢٥ توكن):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {childrenList.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => startCoPlay(ch.id)}
                        className="px-3 py-1.5 text-xs font-bold bg-emerald-600/20 border border-emerald-500/35 text-emerald-200 rounded-lg"
                      >
                        العب مع {ch.displayName}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}

            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#E9AE3B]">
                {ruleLesson ? ruleLesson.title : 'طريقة اللعب'}
              </h3>
              {ruleLesson && (
                <p className="text-xs text-slate-300 leading-relaxed">{ruleLesson.summary}</p>
              )}
              <ul className="space-y-2 text-xs text-slate-200">
                {(ruleLesson ? ruleLesson.keyRules : game.instructions).map((step, i) => (
                  <li key={i} className="bg-[#0B1117] border border-white/8 rounded-lg p-2.5 flex items-start gap-2">
                    <span className="font-mono text-[#E9AE3B] font-bold shrink-0">
                      {toArabicDigits(i + 1)}.
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  setShowMobileInfo(false);
                  setShowRulesEncyclopedia(true);
                }}
                className="w-full py-2.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                <BookOpen className="w-4 h-4 text-emerald-400" />
                <span>عرض القوانين الرسمية الكاملة (٥٦ لعبة)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Theme & Audio Customizer Modal */}
      <ThemeCustomizerModal
        open={showThemeModal}
        muted={muted}
        onToggleMute={onToggleMute}
        onClose={() => setShowThemeModal(false)}
      />

      {/* Multi-Platform Live Broadcast Studio */}
      <LiveBroadcastModal
        open={showLiveModal}
        gameTitle={game.title}
        roomName={selectedRoom.name}
        onClose={() => setShowLiveModal(false)}
        onStreamStateChange={handleStreamStateChange}
      />

      {/* Full Official Rules Encyclopedia Modal */}
      <OfficialRulesEncyclopedia
        variant="modal"
        open={showRulesEncyclopedia}
        initialGameId={game.id}
        initialGameTitle={game.title}
        onClose={() => setShowRulesEncyclopedia(false)}
      />

      {/* Festive Victory / Result Celebration Modal */}
      {roundResult && (
        <VictoryCelebrationModal
          gameTitle={game.title}
          scoreUnit={game.scoreUnit}
          won={roundResult.won}
          rawScore={roundResult.rawScore}
          multipliedScore={roundResult.multipliedScore}
          bestScore={bestScore}
          room={selectedRoom}
          roomTokensWon={roundResult.roomTokensWon}
          challengeTokensWon={roundResult.challengeTokensWon}
          coPlayBonusWon={roundResult.coPlayBonusWon}
          competitiveBonusTokens={roundResult.competitiveBonusTokens}
          competitiveSummary={roundResult.competitiveSummary}
          xpGained={roundResult.xpGained}
          levelInfo={playerLevelInfo}
          gameRank={roundResult.gameRank}
          newlyUnlockedBadges={roundResult.newlyUnlockedBadges}
          leveledUp={roundResult.leveledUp}
          rankedUp={roundResult.rankedUp}
          launchMode={launchMode}
          canAffordReplay={coins >= selectedRoom.stake}
          onReplay={handleReplayFromVictory}
          onChangeRoom={() => {
            setSelectedRoom(null);
            setRoundResult(null);
            setRoundCompleted(false);
          }}
          onBackToLibrary={onBack}
          onBackToArena={onBackToArena}
          onOpenReplayCoach={onOpenReplayCoach}
        />
      )}
    </div>
  );
};
