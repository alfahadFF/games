import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Eye,
  Flag,
  Flame,
  Gift,
  Layers,
  MessageSquare,
  Monitor,
  Play,
  Plus,
  Send,
  Share2,
  Shield,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { GAMES } from '../data/gamesCatalog';
import {
  ClubWarStanding,
  LiveOnlineRoom,
  OnlinePlayer,
  ScheduledTournamentEvent,
} from '../types/competitive';
import { ActiveCompetitiveSession } from '../types/social';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { formatTokensAr, TOKEN_STAKE_TIERS } from './RoomSelectionLobby';
import { ReportTargetDraft } from './ReportAbuseModal';
import {
  AllowedDurationMinutes,
  DEFAULT_MATCH_DURATION,
  DEFAULT_ROUNDS_COUNT,
  MatchRulesPicker,
  sanitizeAllowedDuration,
} from './MatchRulesPicker';
import { FairPlayShieldPanel } from './FairPlayShieldPanel';
import {
  CrowdExcitementMeter,
  StreakTableEffects,
  WinStreakBadge,
} from './GroupTableStreak';
import { AudioCommentaryStudioCard } from './AudioCommentaryStudioCard';
import { getRoomIntegrityLevel, SEAT_COMPASS_META } from '../utils/antiCheat';
import { playChannelCue, speakCommentary } from '../utils/audioStudioPro';

const QUICK_CHAT_BUTTONS = [
  { id: 'gl', label: 'بالتوفيق! ✨' },
  { id: 'nice', label: 'حركة ذكية 👏' },
  { id: 'duo', label: 'شراكة قوية 🤝' },
  { id: 'wow', label: 'مفاجأة! 🔥' },
  { id: 'gg', label: 'لعب رائع 🏆' },
];

const REACTION_EMOJIS = ['👏', '🔥', '😎', '🤝', '🏆', '⚡'];

function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${toArabicDigits(hrs)} س ${toArabicDigits(mins)} د`;
  }
  return `${toArabicDigits(String(mins).padStart(2, '0'))}:${toArabicDigits(String(secs).padStart(2, '0'))}`;
}

interface RealtimeLiveRoomsSectionProps {
  connected: boolean;
  clientId: string;
  rooms: LiveOnlineRoom[];
  activeRoom: LiveOnlineRoom | null;
  asSpectator: boolean;
  selfWinStreak?: number;
  selfPlayerName?: string;
  blockedPlayerIds: string[];
  onCreateRoom: (params: {
    name: string;
    gameId: string;
    stake: number;
    maxPlayers: number;
    mode: 'ffa' | '2v2';
    roundsCount?: number;
    durationMinutes?: AllowedDurationMinutes;
  }) => void;
  onJoinRoom: (roomCode: string, preferredSeatIndex?: number) => void;
  onSelectSeat?: (roomCode: string, seatIndex: number) => void;
  onJoinSpectator: (roomCode: string) => void;
  onLeaveRoom: () => void;
  onSwitchTeam: (roomCode: string) => void;
  onStartMatch: (roomCode: string) => void;
  onSendQuickChat: (roomCode: string, payload: { presetId?: string; text?: string; emoji?: string }) => void;
  onReportTarget: (draft: ReportTargetDraft) => void;
  onLaunchCompetitiveGame: (session: ActiveCompetitiveSession) => void;
  friendNames?: string[];
  onAddFriend?: (name: string) => void;
  onOpenPlayerProfile?: (name: string) => void;
  onInviteRoom?: (roomCode: string, gameId: string) => void;
}

export const RealtimeLiveRoomsSection: React.FC<RealtimeLiveRoomsSectionProps> = ({
  connected,
  clientId,
  rooms,
  activeRoom,
  asSpectator,
  selfWinStreak = 0,
  selfPlayerName = 'أنت',
  blockedPlayerIds,
  onCreateRoom,
  onJoinRoom,
  onSelectSeat,
  onJoinSpectator,
  onLeaveRoom,
  onSwitchTeam,
  onStartMatch,
  onSendQuickChat,
  onReportTarget,
  onLaunchCompetitiveGame,
  friendNames = [],
  onAddFriend,
  onOpenPlayerProfile,
  onInviteRoom,
}) => {
  const [roomName, setRoomName] = useState('طاولة الأبطال المباشرة');
  const [gameId, setGameId] = useState('baloot');
  const [stake, setStake] = useState(50);
  const [showLiveAudioStudio, setShowLiveAudioStudio] = useState(false);
  const [useCustomStake, setUseCustomStake] = useState(false);
  const [customStakeVal, setCustomStakeVal] = useState('7500');
  const [mode, setMode] = useState<'ffa' | '2v2'>('2v2');
  const [roundsCount, setRoundsCount] = useState<number>(DEFAULT_ROUNDS_COUNT);
  const [durationMinutes, setDurationMinutes] = useState<AllowedDurationMinutes>(DEFAULT_MATCH_DURATION);
  const [customChat, setCustomChat] = useState('');
  const [activeRoomTab, setActiveRoomTab] = useState<'table' | 'wall'>('table');
  const [waitCountdownSec, setWaitCountdownSec] = useState<number>(60);
  const autoStartedCodeRef = React.useRef<string | null>(null);
  const activeSelfStreak =
    activeRoom?.seats.find((seat) => seat.clientId === clientId)?.winStreak ?? selfWinStreak;

  const isWaitingIncomplete = Boolean(
    activeRoom &&
      !asSpectator &&
      activeRoom.status === 'waiting' &&
      activeRoom.seats.length < activeRoom.maxPlayers
  );

  // Reset 60s countdown whenever entering a new incomplete waiting room
  useEffect(() => {
    if (!isWaitingIncomplete || !activeRoom) {
      setWaitCountdownSec(60);
      autoStartedCodeRef.current = null;
      return;
    }
    setWaitCountdownSec(60);
    autoStartedCodeRef.current = null;
    const timer = window.setInterval(() => {
      setWaitCountdownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeRoom?.code, isWaitingIncomplete]);

  const launchActiveRoomVsAi = React.useCallback(() => {
    if (!activeRoom) return;
    if (activeRoom.hostId === clientId && activeRoom.status === 'waiting') {
      onStartMatch(activeRoom.code);
    }
    onLaunchCompetitiveGame({
      kind: 'room',
      id: activeRoom.code,
      title: activeRoom.name,
      subtitle: `${activeRoom.mode === '2v2' ? 'تحالف ٢ ضد ٢' : 'طاولة مباشرة'} · كود ${activeRoom.code} (تكميل آلي ضد الكمبيوتر)`,
      gameId: activeRoom.gameId,
      stake: asSpectator ? 0 : activeRoom.stake,
      liveRoomCode: activeRoom.code,
      isSpectator: asSpectator,
      roundsCount: activeRoom.roundsCount,
      durationMinutes: activeRoom.durationMinutes
        ? sanitizeAllowedDuration(activeRoom.durationMinutes)
        : undefined,
    });
  }, [activeRoom, asSpectator, clientId, onLaunchCompetitiveGame, onStartMatch]);

  useEffect(() => {
    if (!isWaitingIncomplete || !activeRoom || waitCountdownSec > 0) return;
    if (autoStartedCodeRef.current === activeRoom.code) return;
    autoStartedCodeRef.current = activeRoom.code;
    launchActiveRoomVsAi();
  }, [activeRoom, isWaitingIncomplete, launchActiveRoomVsAi, waitCountdownSec]);

  const effectiveStake = useCustomStake
    ? Math.min(10_000_000, Math.max(0, Math.round(Number(customStakeVal.replace(/[^\d]/g, '')) || 0)))
    : stake;

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom({
      name: roomName,
      gameId,
      stake: effectiveStake,
      maxPlayers: mode === '2v2' ? 4 : 4,
      mode,
      roundsCount,
      durationMinutes,
    });
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !customChat.trim()) return;
    sound.click();
    onSendQuickChat(activeRoom.code, { text: customChat.trim() });
    setCustomChat('');
  };

  return (
    <div className="pro-panel rounded-2xl p-4 sm:p-5 space-y-5">
      {/* Connection Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
              connected
                ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
            }`}
          >
            {connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          </div>
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
              اللعب المباشر عبر الخادم الحي (٢ ضد ٢ + وضع المشاهد + محادثة آمنة)
            </h3>
            <p className="text-[11px] text-slate-400">
              {connected
                ? 'متصل بخادم الساحة المباشر — يمكن للاعبين الدخول والمشاهدة واللعب سوياً لحظياً.'
                : 'جاري المزامنة مع خادم اللعب المباشر...'}
            </p>
          </div>
        </div>

        <span
          className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
            connected
              ? 'bg-emerald-950/50 border-emerald-400/40 text-emerald-300'
              : 'bg-[#0B1117] border-white/10 text-slate-400'
          }`}
        >
          {connected ? 'خادم حي: متصل' : 'بانتظار الاتصال'}
        </span>
      </div>

      {/* Active Seated / Spectating Live Room Panel */}
      {activeRoom ? (
        <div className="pro-panel-recessed rounded-2xl p-4 sm:p-6 space-y-5">
          {/* Tournament / Room Title Header */}
          <div className="flex flex-col items-center text-center gap-1.5 relative">
            <div className="flex items-center justify-center gap-2">
              <Trophy className="w-6 h-6 text-[#F3CB6E] drop-shadow-[0_2px_10px_rgba(217,164,65,0.45)]" />
              <h4 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                {activeRoom.name}
              </h4>
            </div>
            <p className="text-xs text-zinc-400 font-mono tabular-nums">
              #{activeRoom.code} · {GAMES.find((g) => g.id === activeRoom.gameId)?.title ?? activeRoom.gameId} ·{' '}
              {activeRoom.mode === '2v2' ? 'شراكة ٢ ضد ٢' : 'منافسة مفتوحة'}
              {asSpectator ? ' · وضع المشاهدة' : ''}
            </p>
            <div className="flex items-center justify-center gap-2 flex-wrap pt-0.5">
              <WinStreakBadge streak={activeSelfStreak} />
              {activeRoom.roundsCount && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#D99B26]/15 border border-[#D99B26]/35 text-[#FDE68A] text-[11px] font-bold">
                  <Layers className="w-3 h-3" />
                  {toArabicDigits(activeRoom.roundsCount)} جولات
                </span>
              )}
              {activeRoom.durationMinutes && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[11px] font-bold">
                  <Clock className="w-3 h-3" />
                  {toArabicDigits(activeRoom.durationMinutes)} دقيقة
                </span>
              )}
            </div>
          </div>

          {/* 60-Second Incomplete-Table Auto-Start Countdown */}
          {isWaitingIncomplete && (
            <div className="max-w-2xl mx-auto rounded-xl border border-[#F5C542]/45 bg-gradient-to-l from-[#2A1E0C]/90 via-[#171920] to-[#111722] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#FDE68A]">
                  <Clock className="w-4 h-4 text-[#F5C542]" />
                  <span>
                    الطاولة غير مكتملة ({toArabicDigits(activeRoom.seats.length)}/{toArabicDigits(activeRoom.maxPlayers)}) — ستبدأ تلقائياً خلال{' '}
                    <span className="font-mono text-sm text-white tabular-nums">
                      00:{String(waitCountdownSec).padStart(2, '0')}
                    </span>{' '}
                    ولو ضد الكمبيوتر
                  </span>
                </div>
                <button
                  type="button"
                  onClick={launchActiveRoomVsAi}
                  className="h-8 px-3 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#111317] text-[11px] font-black inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>بدء الآن ضد الكمبيوتر</span>
                </button>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#F5C542] via-amber-400 to-emerald-400 transition-all duration-1000 linear"
                  style={{ width: `${Math.max(0, Math.min(100, (waitCountdownSec / 60) * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Side-by-Side Matte Dark Entry / Prize Cards (Screenshot #2 & #4) */}
          <div className="grid grid-cols-2 gap-3 max-w-2xl mx-auto tabular-nums">
            <div className="pro-panel rounded-xl px-4 py-3 text-center space-y-1">
              <p className="text-[11px] font-bold text-zinc-400">رسوم المشاركة</p>
              <p className="inline-flex items-center justify-center gap-1.5 font-mono text-base sm:text-lg font-extrabold text-white">
                <Coins className="w-4 h-4 text-[#F3CB6E]" />
                <span>{activeRoom.stake > 0 ? formatTokensAr(activeRoom.stake) : 'مجاناً'}</span>
              </p>
            </div>
            <div className="pro-panel rounded-xl px-4 py-3 text-center space-y-1">
              <p className="text-[11px] font-bold text-zinc-400">الجائزة المتوقعة</p>
              <p className="inline-flex items-center justify-center gap-1.5 font-mono text-base sm:text-lg font-extrabold text-[#F7DC8B]">
                <Coins className="w-4 h-4 text-[#F3CB6E]" />
                <span>
                  {formatTokensAr(
                    activeRoom.stake > 0
                      ? activeRoom.mode === '2v2'
                        ? Math.floor((activeRoom.stake * 3) / 2)
                        : activeRoom.stake * 3
                      : 50
                  )}
                </span>
              </p>
            </div>
          </div>

          {/* Glossy Royal Indigo Segmented Toggle (المسابقة / الطاولة | الحائط / المحادثة) */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#0E0F13] border border-white/[0.08] max-w-md mx-auto">
            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveRoomTab('table');
              }}
              className={`h-10 rounded-full text-xs sm:text-sm font-extrabold transition-all ${
                activeRoomTab === 'table'
                  ? 'pro-indigo-tab'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              الطاولة والمقاعد
            </button>
            <button
              type="button"
              onClick={() => {
                sound.tabSlide();
                setActiveRoomTab('wall');
              }}
              className={`h-10 rounded-full text-xs sm:text-sm font-extrabold transition-all ${
                activeRoomTab === 'wall'
                  ? 'pro-indigo-tab'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              المحادثة ({toArabicDigits(activeRoom.chat.length)})
            </button>
          </div>

          {/* Action Controls Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {!asSpectator && activeRoom.mode === '2v2' && activeRoom.status === 'waiting' && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  onSwitchTeam(activeRoom.code);
                }}
                className="pro-gunmetal-btn inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-bold"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#F3CB6E]" />
                <span>تبديل الفريق</span>
              </button>
            )}

            {!asSpectator && activeRoom.hostId === clientId && activeRoom.status === 'waiting' && (
              <button
                type="button"
                onClick={() => {
                  sound.victory();
                  onStartMatch(activeRoom.code);
                }}
                className="pro-gold-btn inline-flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-extrabold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>بدء المباراة للجميع</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sound.click();
                onLaunchCompetitiveGame({
                  kind: 'room',
                  id: activeRoom.code,
                  title: activeRoom.name,
                  subtitle: `${activeRoom.mode === '2v2' ? 'تحالف ٢ ضد ٢' : 'طاولة مباشرة'} · كود ${activeRoom.code}`,
                  gameId: activeRoom.gameId,
                  stake: asSpectator ? 0 : activeRoom.stake,
                  liveRoomCode: activeRoom.code,
                  isSpectator: asSpectator,
                  roundsCount: activeRoom.roundsCount,
                  durationMinutes: activeRoom.durationMinutes
                    ? sanitizeAllowedDuration(activeRoom.durationMinutes)
                    : undefined,
                });
              }}
              className="pro-emerald-btn inline-flex items-center gap-1.5 px-5 h-9 rounded-lg text-xs font-extrabold"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{asSpectator ? 'فتح شاشة المشاهدة' : 'دخول الطاولة الآن'}</span>
            </button>

            {onInviteRoom && (
              <button
                type="button"
                onClick={() => onInviteRoom(activeRoom.code, activeRoom.gameId)}
                className="pro-gunmetal-btn inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg text-xs font-bold text-[#F3CB6E]"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>دعوة ومشاركة</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowLiveAudioStudio((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-bold border transition-colors ${
                showLiveAudioStudio
                  ? 'bg-[#5B4CE6]/25 border-[#8B80F9] text-indigo-100'
                  : 'pro-gunmetal-btn text-indigo-200 border-white/12'
              }`}
            >
              <span>التعليق والمكسير</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.click();
                onLeaveRoom();
              }}
              className="pro-gunmetal-btn px-3.5 h-9 rounded-lg text-xs font-semibold text-zinc-300"
            >
              مغادرة
            </button>
          </div>

          <div className="max-w-2xl mx-auto w-full">
            <CrowdExcitementMeter
              roomCode={activeRoom.code}
              chat={activeRoom.chat}
              spectatorCount={activeRoom.spectators.length}
              streak={activeSelfStreak}
              onCheer={() => onSendQuickChat(activeRoom.code, { emoji: '🔥' })}
            />
          </div>

          {/* Inline Precision Audio & Voice Commentary Studio */}
          {showLiveAudioStudio && (
            <div className="max-w-2xl mx-auto">
              <AudioCommentaryStudioCard compact />
            </div>
          )}

          {/* Authoritative Fair-Play & Anti-Collusion Shield */}
          <div className="max-w-2xl mx-auto">
            <FairPlayShieldPanel
              compact
              roomCode={activeRoom.code}
              flags={activeRoom.fairPlayFlags}
              onReportCheating={() => {
                const other = activeRoom.seats.find((s) => s.clientId !== clientId);
                onReportTarget({
                  targetPlayerId: other?.clientId || activeRoom.hostId,
                  targetPlayerName: other?.name || activeRoom.hostName,
                  contextType: 'room',
                  contextId: activeRoom.code,
                });
              }}
            />
          </div>

          {activeRoomTab === 'table' ? (
            <div className="flex flex-col items-center py-3 sm:py-5">
              {/* Upper Final Bracket Table (Dimmed Dark Bevel) */}
              <div className="pro-table-bevel-dark w-52 sm:w-64 opacity-75">
                <div className="rounded-[1.05rem] bg-gradient-to-b from-[#2A2D35] to-[#1A1C21] px-4 py-5 flex items-center justify-between gap-2 relative">
                  <div className="flex flex-col items-center gap-1">
                    <span className="w-9 h-9 rounded-full bg-[#131418] border border-white/15 flex items-center justify-center text-zinc-500">
                      <Monitor className="w-4 h-4" />
                    </span>
                    <span className="pro-seat-capsule px-2 py-0.5 rounded-full text-[9px] text-zinc-400">
                      النهائي
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <Trophy className="w-5 h-5 text-[#F3CB6E]/60" />
                    <span className="text-[10px] font-bold text-zinc-400">مقعد فارغ</span>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="w-9 h-9 rounded-full bg-[#131418] border border-white/15 flex items-center justify-center text-zinc-500">
                      <Monitor className="w-4 h-4" />
                    </span>
                    <span className="pro-seat-capsule px-2 py-0.5 rounded-full text-[9px] text-zinc-400">
                      النهائي
                    </span>
                  </div>
                </div>
              </div>

              {/* Glowing Golden Vertical Bracket Connector Pipe */}
              <div className="w-1.5 h-10 pro-bracket-pipe rounded-full my-0.5" aria-hidden="true" />

              {/* Active Brushed-Chrome Bevelled Emerald Felt Table with 4 Interactive Selectable Chairs */}
              {(() => {
                const seatCount = Math.min(4, activeRoom.maxPlayers);
                const seatByIndex = new Map<number, (typeof activeRoom.seats)[number]>();
                activeRoom.seats.forEach((s, i) => {
                  const idx =
                    typeof s.seatIndex === 'number' && s.seatIndex >= 0 && s.seatIndex < 4
                      ? s.seatIndex
                      : i;
                  seatByIndex.set(idx, s);
                });
                const canPickSeat = activeRoom.status === 'waiting' && Boolean(onSelectSeat);
                const handleChooseChair = (chairIdx: number) => {
                  if (!canPickSeat || !onSelectSeat) return;
                  if (seatByIndex.has(chairIdx)) return;
                  playChannelCue('liveSeatJoin');
                  speakCommentary('seatChange');
                  onSelectSeat(activeRoom.code, chairIdx);
                };

                return (
                  <div className="flex flex-col items-center gap-3 w-full">
                    <div className="relative my-8 mx-10 sm:mx-14">
                      <div className="pro-table-bevel w-[210px] sm:w-[270px] h-[200px] sm:h-[220px]">
                        <div className="pro-table-bevel-inner felt-surface relative w-full h-full flex flex-col items-center justify-center text-center px-4">
                          <StreakTableEffects streak={activeSelfStreak} playerName={selfPlayerName} celebrate={!asSpectator} />
                          <p className="font-display text-sm sm:text-base font-extrabold text-white drop-shadow">
                            {GAMES.find((g) => g.id === activeRoom.gameId)?.title ?? activeRoom.gameId}
                          </p>
                          <p className="text-[11px] font-mono text-[#F7DC8B] mt-1 tabular-nums">
                            {toArabicDigits(activeRoom.seats.length)} / {toArabicDigits(activeRoom.maxPlayers)} مقاعد
                          </p>
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-100/80 mt-2">
                            <Eye className="w-3 h-3" />
                            <span>{toArabicDigits(activeRoom.spectators.length)} مشاهد</span>
                          </span>
                          {canPickSeat && (
                            <span className="text-[9px] text-[#FDE68A]/90 mt-1.5 font-bold">
                              اضغط أي مقعد فارغ للجلوس
                            </span>
                          )}
                        </div>
                      </div>

                      {Array.from({ length: seatCount }).map((_, idx) => {
                        const seat = seatByIndex.get(idx);
                        const compass = SEAT_COMPASS_META[idx] ?? SEAT_COMPASS_META[0];
                        const isMe = seat?.clientId === clientId;
                        const isEmptySelectable = !seat && canPickSeat;
                        return (
                          <div
                            key={seat?.clientId ?? `empty-${idx}`}
                            className={`absolute ${compass.positionClass} flex flex-col items-center z-10`}
                          >
                            <button
                              type="button"
                              disabled={!isEmptySelectable}
                              onClick={() => handleChooseChair(idx)}
                              title={
                                seat
                                  ? `${seat.name} (${compass.label})`
                                  : canPickSeat
                                    ? `اختر مقعد ${compass.label}${activeRoom.mode === '2v2' ? ` • فريق ${compass.team === 'A' ? 'أ' : 'ب'}` : ''}`
                                    : `مقعد ${compass.label}`
                              }
                              className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full p-[2px] shadow-[0_8px_18px_rgba(0,0,0,0.65)] transition-transform ${
                                isEmptySelectable ? 'hover:scale-110 cursor-pointer ring-2 ring-[#F5C542]/45 hover:ring-[#F5C542]' : 'cursor-default'
                              } ${
                                seat
                                  ? isMe
                                    ? 'bg-gradient-to-br from-[#FCE7A2] via-[#E5B44D] to-[#9A6E1B]'
                                    : seat.team === 'A'
                                      ? 'bg-gradient-to-br from-emerald-300 to-emerald-700'
                                      : 'bg-gradient-to-br from-sky-300 to-sky-700'
                                  : 'bg-gradient-to-br from-[#F5C542]/60 to-zinc-700'
                              }`}
                            >
                              <div className="w-full h-full rounded-full bg-[#17191E] flex items-center justify-center overflow-hidden">
                                {seat ? (
                                  <span className="font-display text-sm sm:text-base font-extrabold text-white">
                                    {seat.name.trim().slice(0, 1)}
                                  </span>
                                ) : (
                                  <Monitor className="w-5 h-5 text-[#F3CB6E]" />
                                )}
                              </div>

                              {seat?.isHost && (
                                <span
                                  title="مضيف الطاولة"
                                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#18984C] border border-white/80 flex items-center justify-center shadow"
                                >
                                  <Crown className="w-3 h-3 text-white" />
                                </span>
                              )}
                            </button>

                            <div className="pro-seat-capsule mt-1 px-2.5 py-0.5 rounded-full flex items-center gap-1 whitespace-nowrap">
                              {seat && onOpenPlayerProfile ? (
                                <button
                                  type="button"
                                  data-testid="live-table-player-profile"
                                  data-player-name={seat.name}
                                  onClick={() => onOpenPlayerProfile(seat.name)}
                                  title={`عرض ملف ${seat.name}`}
                                  className={`text-[10px] font-bold max-w-[82px] truncate hover:underline ${
                                    isMe ? 'text-[#F7DC8B]' : 'text-white'
                                  }`}
                                >
                                  {seat.name}
                                </button>
                              ) : (
                                <span
                                  className={`text-[10px] font-bold max-w-[82px] truncate ${
                                    seat ? (isMe ? 'text-[#F7DC8B]' : 'text-white') : 'text-[#FDE68A]'
                                  }`}
                                >
                                  {seat ? seat.name : `اختر ${compass.short}`}
                                </span>
                              )}
                              <WinStreakBadge streak={seat?.winStreak ?? 0} compact />
                              {seat && !isMe && onAddFriend && !friendNames.includes(seat.name) && (
                                <button
                                  type="button"
                                  title={`إضافة ${seat.name} كصديق`}
                                  onClick={() => {
                                    sound.click();
                                    onAddFriend(seat.name);
                                  }}
                                  className="text-emerald-400 hover:text-emerald-200"
                                >
                                  <UserPlus className="w-3 h-3" />
                                </button>
                              )}
                              {seat && !isMe && (
                                <button
                                  type="button"
                                  title={`إبلاغ عن ${seat.name}`}
                                  onClick={() => {
                                    sound.click();
                                    onReportTarget({
                                      targetPlayerId: seat.clientId,
                                      targetPlayerName: seat.name,
                                      contextType: 'room',
                                      contextId: activeRoom.code,
                                    });
                                  }}
                                  className="text-zinc-500 hover:text-rose-400"
                                >
                                  <Flag className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Quick 4-Chair Selector Strip (Great for Mobile) */}
                    {canPickSeat && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-xl pt-2">
                        {Array.from({ length: seatCount }).map((_, idx) => {
                          const seat = seatByIndex.get(idx);
                          const compass = SEAT_COMPASS_META[idx] ?? SEAT_COMPASS_META[0];
                          const isMe = seat?.clientId === clientId;
                          return (
                            <button
                              key={`chair-btn-${idx}`}
                              type="button"
                              disabled={Boolean(seat) && !isMe}
                              onClick={() => handleChooseChair(idx)}
                              className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold flex flex-col items-center gap-0.5 transition-colors ${
                                isMe
                                  ? 'bg-[#D99B26]/22 border-[#F5C542] text-[#FDE68A]'
                                  : seat
                                    ? 'bg-white/5 border-white/10 text-slate-400 cursor-not-allowed'
                                    : 'bg-[#131B24] hover:bg-emerald-500/18 border-emerald-400/35 text-emerald-200'
                              }`}
                            >
                              <span>{compass.label} {activeRoom.mode === '2v2' ? `(ف${compass.team === 'A' ? 'أ' : 'ب'})` : ''}</span>
                              <span className="text-[10px] truncate max-w-full opacity-90">
                                {isMe ? 'مقعدك الحالي' : seat ? seat.name : 'اجلس هنا'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          ) : (
            /* Safe Quick Chat & Emoji Reactions Tab */
            <div className="pro-panel rounded-xl p-4 space-y-3 max-w-2xl mx-auto">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white inline-flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-[#F3CB6E]" />
                  <span>المحادثة الآمنة وردود الفعل</span>
                </span>
                <span className="text-[10px] text-emerald-300">محمي بفلتر آلي وتبليغ فوري</span>
              </div>

              <div className="h-40 overflow-y-auto space-y-1.5 pro-panel-recessed rounded-lg p-3 text-xs">
                {activeRoom.chat
                  .filter((msg) => !blockedPlayerIds.includes(msg.senderId))
                  .map((msg) => (
                    <div key={msg.id} className="flex items-center justify-between gap-2">
                      <p className={msg.kind === 'system' ? 'text-zinc-400 text-[11px]' : 'text-zinc-200'}>
                        {msg.kind !== 'system' && (
                          <strong className="text-[#F3CB6E] ml-1">{msg.senderName}:</strong>
                        )}
                        <span>{msg.text}</span>
                      </p>
                      {msg.kind !== 'system' && msg.senderId !== clientId && (
                        <button
                          type="button"
                          aria-label="إبلاغ عن الرسالة"
                          onClick={() =>
                            onReportTarget({
                              targetPlayerId: msg.senderId,
                              targetPlayerName: msg.senderName,
                              contextType: 'chat',
                              contextId: activeRoom.code,
                              initialReason: 'abuse',
                              snippet: msg.text,
                            })
                          }
                          className="text-zinc-500 hover:text-rose-300 p-0.5 shrink-0"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHAT_BUTTONS.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => {
                      sound.click();
                      onSendQuickChat(activeRoom.code, { presetId: btn.id });
                    }}
                    className="pro-gunmetal-btn px-2.5 py-1 rounded-md text-[11px] font-bold"
                  >
                    {btn.label}
                  </button>
                ))}
                {REACTION_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      sound.click();
                      onSendQuickChat(activeRoom.code, { emoji: em });
                    }}
                    className="pro-gunmetal-btn px-2 py-1 rounded-md text-xs"
                  >
                    {em}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendText} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={customChat}
                  onChange={(e) => setCustomChat(e.target.value)}
                  placeholder="اكتب رسالة سريعة مهذبة..."
                  className="flex-1 h-9 px-3 rounded-lg bg-[#111215] border border-white/[0.12] text-xs text-white placeholder:text-zinc-500"
                />
                <button
                  type="submit"
                  className="pro-gold-btn h-9 px-3.5 rounded-lg font-extrabold text-xs inline-flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>إرسال</span>
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Create Real-Time WebSocket Room */}
          <form
            onSubmit={handleSubmitCreate}
            className="lg:col-span-5 bg-[#0B1117] border border-white/10 rounded-xl p-4 space-y-3 text-xs"
          >
            <div className="flex items-center gap-2 text-white font-extrabold">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>إنشاء طاولة لعب مباشر على الشبكة</span>
            </div>

            <input
              type="text"
              required
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="اسم الطاولة..."
              className="w-full h-9 px-3 rounded-lg bg-[#131B24] border border-white/12 text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-[#131B24] border border-white/12 text-white"
              >
                {GAMES.slice(0, 24).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>

              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as 'ffa' | '2v2')}
                className="h-9 px-2.5 rounded-lg bg-[#131B24] border border-white/12 text-white"
              >
                <option value="2v2">شراكة ٢ ضد ٢</option>
                <option value="ffa">تحدي فردي / جماعي</option>
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {useCustomStake ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customStakeVal}
                    onChange={(e) => setCustomStakeVal(e.target.value)}
                    placeholder="قيمة مخصصة (حتى ١٠٬٠٠٠٬٠٠٠)"
                    className="flex-1 min-w-[140px] h-9 px-2.5 rounded-lg bg-[#131B24] border border-[#D99B26]/55 text-white font-mono"
                  />
                ) : (
                  <select
                    value={stake}
                    onChange={(e) => setStake(Number(e.target.value))}
                    className="flex-1 min-w-[140px] h-9 px-2.5 rounded-lg bg-[#131B24] border border-white/12 text-white"
                  >
                    <option value={0}>بدون رهان (٠ توكن)</option>
                    {TOKEN_STAKE_TIERS.map((tier) => (
                      <option key={tier} value={tier}>
                        رهان {formatTokensAr(tier)} توكن
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setUseCustomStake((v) => !v)}
                  className={`h-9 px-2.5 rounded-lg border font-bold whitespace-nowrap ${
                    useCustomStake
                      ? 'bg-[#D99B26]/20 border-[#D99B26] text-[#FDE68A]'
                      : 'bg-[#131B24] border-white/12 text-slate-300'
                  }`}
                >
                  {useCustomStake ? 'قائمة القيم' : 'قيمة مخصصة'}
                </button>
              </div>
              <MatchRulesPicker
                compact
                roundsCount={roundsCount}
                durationMinutes={durationMinutes}
                onChangeRounds={setRoundsCount}
                onChangeDuration={setDurationMinutes}
              />

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="tabular-nums">
                  {effectiveStake > 0
                    ? `صافي الربح: +${formatTokensAr(mode === '2v2' ? Math.floor((effectiveStake * 3) / 2) : effectiveStake * 3)} توكن`
                    : 'طاولة مجانية'}
                </span>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold whitespace-nowrap"
                >
                  فتح طاولة مباشرة
                </button>
              </div>
            </div>
          </form>

          {/* Active Online WebSocket Rooms List */}
          <div className="lg:col-span-7 space-y-2.5">
            {rooms.length === 0 ? (
              <div className="bg-[#0B1117] border border-white/8 rounded-xl p-6 text-center space-y-1.5">
                <Users className="w-6 h-6 text-emerald-400 mx-auto" />
                <p className="text-xs font-bold text-white">لا توجد طاولات مباشرة مفتوحة الآن</p>
                <p className="text-[11px] text-slate-400">
                  افتح طاولة ٢ ضد ٢ أو فردية من النموذج المجاور لينضم المتصلون والمشاهدون.
                </p>
              </div>
            ) : (
              rooms.map((rm) => {
                const gm = GAMES.find((g) => g.id === rm.gameId) ?? GAMES[0];
                return (
                  <div
                    key={rm.code}
                    className="bg-[#0B1117] border border-white/10 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-[11px] text-[#E9AE3B] font-bold">
                        <span className="font-mono">{rm.code}</span>
                        <span>·</span>
                        <span>{rm.mode === '2v2' ? '٢ ضد ٢' : 'مفتوح'}</span>
                        <span>·</span>
                        <span>{gm.title}</span>
                      </div>
                      <p className="font-display text-sm font-extrabold text-white mt-0.5">{rm.name}</p>
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        المضيف: {rm.hostName} · المقاعد: {toArabicDigits(rm.seats.length)} / {toArabicDigits(rm.maxPlayers)} · المشاهدون: {toArabicDigits(rm.spectators.length)}
                      </p>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[10px] font-bold">
                        {rm.roundsCount && (
                          <span className="px-1.5 py-0.5 rounded bg-[#D99B26]/12 border border-[#D99B26]/30 text-[#FDE68A]">
                            {toArabicDigits(rm.roundsCount)} جولات
                          </span>
                        )}
                        {rm.durationMinutes && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/30 text-emerald-200">
                            {toArabicDigits(rm.durationMinutes)} دقيقة
                          </span>
                        )}
                        {(() => {
                          const integrity = getRoomIntegrityLevel(rm.fairPlayFlags);
                          return (
                            <span
                              className={`px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${
                                integrity.level === 'alert'
                                  ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                                  : integrity.level === 'watch'
                                    ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                                    : 'bg-emerald-500/12 border-emerald-400/30 text-emerald-200'
                              }`}
                            >
                              <Shield className="w-2.5 h-2.5" />
                              {integrity.label}
                            </span>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          onJoinSpectator(rm.code);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#131B24] hover:bg-[#1A2430] border border-white/15 text-xs font-bold text-sky-300"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>مشاهدة</span>
                      </button>
                      <button
                        type="button"
                        disabled={rm.seats.length >= rm.maxPlayers}
                        onClick={() => {
                          sound.click();
                          onJoinRoom(rm.code);
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] disabled:opacity-50 text-[#0B1117] text-xs font-extrabold"
                      >
                        <span>{rm.seats.length >= rm.maxPlayers ? 'ممتلئة' : 'انضمام للعب'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface OnlineFriendsDirectoryProps {
  clientId: string;
  presence: OnlinePlayer[];
  friendNames: string[];
  blockedPlayerIds: string[];
  onChallengePlayer: (player: OnlinePlayer) => void;
  onAddFriend: (name: string) => void;
  onRemoveFriend: (name: string) => void;
  onReportTarget: (draft: ReportTargetDraft) => void;
  onGiftPlayer?: (targetName: string) => void;
  onOpenPlayerProfile?: (targetName: string) => void;
  onOpenShareInvite?: () => void;
}

export const OnlineFriendsDirectory: React.FC<OnlineFriendsDirectoryProps> = ({
  clientId,
  presence,
  friendNames,
  blockedPlayerIds,
  onChallengePlayer,
  onAddFriend,
  onRemoveFriend,
  onReportTarget,
  onGiftPlayer,
  onOpenPlayerProfile,
  onOpenShareInvite,
}) => {
  const [friendDraft, setFriendDraft] = useState('');
  const visibleOnline = presence.filter(
    (p) => p.clientId !== clientId && !blockedPlayerIds.includes(p.clientId)
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Saved Friends List */}
        <div className="lg:col-span-5 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold text-white inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-[#E9AE3B]" />
              <span>قائمة الأصدقاء ({toArabicDigits(friendNames.length)})</span>
            </h3>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!friendDraft.trim()) return;
              sound.click();
              onAddFriend(friendDraft.trim());
              setFriendDraft('');
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={friendDraft}
              onChange={(e) => setFriendDraft(e.target.value)}
              placeholder="أضف اسم صديق للقائمة..."
              className="flex-1 h-9 px-3 rounded-lg bg-[#0B1117] border border-white/12 text-xs text-white"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] font-bold text-xs inline-flex items-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة</span>
            </button>
          </form>

          <div className="space-y-2">
            {friendNames.map((fn) => {
              const onlineMatch = visibleOnline.find((p) => p.playerName === fn);
              return (
                <div
                  key={fn}
                  className="bg-[#0B1117] border border-white/8 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        onlineMatch ? 'bg-emerald-400 animate-pulse' : 'bg-slate-600'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">{fn}</p>
                      <p className="text-[10px] text-slate-400">
                        {onlineMatch ? 'متاح للعب الآن' : 'صديق مسجّل'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onOpenPlayerProfile && (
                      <button
                        type="button"
                        data-testid="saved-friend-profile"
                        data-player-name={fn}
                        onClick={() => onOpenPlayerProfile(fn)}
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[#F3CB6E] text-[11px] font-bold"
                      >
                        ملف
                      </button>
                    )}
                    {onGiftPlayer && (
                      <button
                        type="button"
                        onClick={() => onGiftPlayer(fn)}
                        className="px-2 py-1 rounded-lg bg-[#D9A441]/15 hover:bg-[#D9A441]/25 border border-[#F3CB6E]/40 text-[#F3CB6E] text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Gift className="w-3 h-3" />
                        <span>إهداء</span>
                      </button>
                    )}
                    {onlineMatch && (
                      <button
                        type="button"
                        onClick={() => onChallengePlayer(onlineMatch)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                      >
                        تحدّاه الآن
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveFriend(fn)}
                      className="text-[11px] text-slate-500 hover:text-rose-300 px-1.5"
                    >
                      إزالة
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Real-Time Online Players Now */}
        <div className="lg:col-span-7 bg-[#131B24] border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-white">
                اللاعبون المتصلون الآن ({toArabicDigits(visibleOnline.length)})
              </h3>
              <p className="text-[11px] text-slate-400">
                أرسل دعوة تحدٍ بضغطة واحدة لأي لاعب متاح حالياً على الخادم.
              </p>
            </div>
            {onOpenShareInvite && (
              <button
                type="button"
                onClick={onOpenShareInvite}
                className="pro-emerald-btn h-8 px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>دعوة عبر برامج التواصل</span>
              </button>
            )}
          </div>

          {visibleOnline.length === 0 ? (
            <div className="bg-[#0B1117] border border-white/8 rounded-xl p-6 text-center space-y-1.5">
              <Swords className="w-7 h-7 text-[#E9AE3B] mx-auto" />
              <p className="text-xs font-bold text-white">لا يوجد لاعبون آخرون متصلون في هذه اللحظة</p>
              <p className="text-[11px] text-slate-400">
                شارك رابط غرفتك مع صديق أو افتح نافذة ثانية للتجربة الحية المباشرة!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleOnline.map((player) => (
                <div
                  key={player.clientId}
                  className="bg-[#0B1117] border border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      {onOpenPlayerProfile ? (
                        <button
                          type="button"
                          data-testid="online-player-profile"
                          data-player-name={player.playerName}
                          onClick={() => onOpenPlayerProfile(player.playerName)}
                          className="text-xs font-extrabold text-white truncate hover:text-[#F3CB6E] hover:underline"
                        >
                          {player.playerName}
                        </button>
                      ) : (
                        <p className="text-xs font-extrabold text-white truncate">{player.playerName}</p>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                      {player.rankLabel} · ELO {toArabicDigits(player.elo)}
                    </p>
                    <p className="text-[10px] text-emerald-300 mt-0.5">
                      {player.status === 'in_match'
                        ? 'في مباراة الآن'
                        : player.status === 'in_room'
                          ? 'في غرفة انتظار'
                          : 'متاح للعب الآن'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        sound.click();
                        onChallengePlayer(player);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-[11px] font-extrabold"
                    >
                      تحدّاه
                    </button>
                    {!friendNames.includes(player.playerName) && (
                      <button
                        type="button"
                        title="إضافة لصديق"
                        onClick={() => {
                          sound.click();
                          onAddFriend(player.playerName);
                        }}
                        className="p-1.5 rounded-lg bg-[#131B24] border border-white/10 text-slate-300 hover:text-emerald-300"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title={`إبلاغ عن ${player.playerName}`}
                      onClick={() =>
                        onReportTarget({
                          targetPlayerId: player.clientId,
                          targetPlayerName: player.playerName,
                          contextType: 'profile',
                          contextId: player.clientId,
                        })
                      }
                      className="p-1.5 rounded-lg bg-[#131B24] border border-white/10 text-slate-400 hover:text-rose-300"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ClubWarsLeaderboardPanel: React.FC<{
  standings: ClubWarStanding[];
  endsAt: number;
  activeClubName: string;
  onContributeSampleWin: (clubName: string) => void;
}> = ({ standings, endsAt, activeClubName, onContributeSampleWin }) => {
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="bg-[#131B24] border border-[#D99B26]/40 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
        <div className="flex items-center gap-2.5">
          <Flame className="w-5 h-5 text-orange-400 shrink-0" />
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
              حرب الأندية الأسبوعية المباشرة (٤٨ ساعة)
            </h3>
            <p className="text-[11px] text-slate-400">
              كل انتصار يحققه أعضاء النادي يضيف نقاط حرب حية — النادي المتصدر يحصد كأس الحرب +٥٠٠ توكن لكل عضو!
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-mono font-bold text-[#F5C542] bg-[#0B1117] border border-white/10 px-3 py-1.5 rounded-lg tabular-nums">
            المتبقي: {formatCountdown(endsAt, nowMs)}
          </span>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onContributeSampleWin(activeClubName);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
          >
            دعم {activeClubName} (+٥٠ نقطة)
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {standings.map((st, idx) => (
          <div
            key={st.clubId}
            className={`rounded-xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs tabular-nums ${
              idx === 0
                ? 'bg-[#D99B26]/12 border-[#F5C542]/50'
                : st.clubName === activeClubName
                  ? 'bg-emerald-950/35 border-emerald-400/45'
                  : 'bg-[#0B1117] border-white/8'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-mono font-extrabold text-sm text-[#F5C542] w-6">
                #{toArabicDigits(idx + 1)}
              </span>
              <Shield className="w-4 h-4 shrink-0" style={{ color: st.emblemColor }} />
              <div className="min-w-0">
                <p className="font-extrabold text-white truncate">
                  {st.clubName} {st.clubName === activeClubName ? '(ناديك)' : ''}
                </p>
                <p className="text-[10px] text-slate-400">
                  {toArabicDigits(st.wins)} انتصار · {toArabicDigits(st.membersActive)} عضو نشط
                </p>
              </div>
            </div>

            <div className="text-left shrink-0">
              <p className="font-mono font-extrabold text-sm text-emerald-300">
                {toArabicDigits(st.warPoints)} نقطة حرب
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ScheduledEventsPanel: React.FC<{
  events: ScheduledTournamentEvent[];
  clientId: string;
  onRegisterEvent: (eventId: string) => void;
  onLaunchEventMatch: (ev: ScheduledTournamentEvent) => void;
}> = ({ events, clientId, onRegisterEvent, onLaunchEventMatch }) => {
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="bg-[#131B24] border border-sky-500/30 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="w-5 h-5 text-sky-400 shrink-0" />
          <div>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
              البطولات المجدولة المباشرة (بمواعيد انطلاق محددة)
            </h3>
            <p className="text-[11px] text-slate-400">
              سجّل مقعدك قبل إغلاق نافذة التسجيل وخُض التصفيات للمراكز الثلاثة الأولى.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {events.map((ev) => {
          const gm = GAMES.find((g) => g.id === ev.gameId) ?? GAMES[0];
          const registered = ev.participants.some((p) => p.clientId === clientId);
          return (
            <div
              key={ev.id}
              className="bg-[#0B1117] border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-sky-300">{gm.title}</span>
                  <span className="font-mono text-[#F5C542] tabular-nums">
                    ينطلق خلال {formatCountdown(ev.startsAt, nowMs)}
                  </span>
                </div>
                <h4 className="font-display text-sm font-extrabold text-white leading-snug">
                  {ev.title}
                </h4>
                <p className="text-[11px] text-emerald-300 font-bold tabular-nums">
                  الجائزة الكبرى: +{toArabicDigits(ev.prizeTokens)} توكن
                </p>
                <p className="text-[11px] text-slate-400 tabular-nums">
                  المسجلون: {toArabicDigits(ev.participants.length)} / {toArabicDigits(ev.maxParticipants)} · الرسوم: {toArabicDigits(ev.entryStake)} توكن
                </p>
              </div>

              {registered ? (
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم تسجيل مقعدك بنجاح</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLaunchEventMatch(ev)}
                    className="w-full py-2 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold"
                  >
                    خوض جولة التأهل الآن
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    sound.victory();
                    onRegisterEvent(ev.id);
                  }}
                  className="w-full py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold"
                >
                  تسجيل فوري في البطولة
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
