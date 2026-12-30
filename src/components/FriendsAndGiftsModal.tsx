import React, { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  ExternalLink,
  Flag,
  Gift,
  Heart,
  Mail,
  MessageCircle,
  Send,
  Share2,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GameMeta } from '../types/game';
import { OnlinePlayer } from '../types/competitive';
import {
  buildInviteMessage,
  buildInviteUrl,
  buildSocialShareLinks,
  GIFT_CATALOG,
  GiftItem,
  GiftRecord,
  SocialInvitePayload,
} from '../utils/socialGiftsStorage';
import { toArabicDigits } from '../utils/storage';
import {
  DirectMessage,
  DM_QUICK_PHRASES,
  formatChatTime,
  getDmThreadKey,
} from '../utils/socialChatStorage';
import { ReportTargetDraft } from './ReportAbuseModal';

export type FriendsModalTab = 'friends' | 'messages' | 'gifts' | 'invites';

interface SocialShareButtonsProps {
  payload: SocialInvitePayload;
  compact?: boolean;
}

export const SocialShareButtons: React.FC<SocialShareButtonsProps> = ({
  payload,
  compact = false,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const shareUrl = useMemo(() => buildInviteUrl(payload), [payload]);
  const shareMessage = useMemo(() => buildInviteMessage(payload), [payload]);
  const shareLinks = useMemo(() => buildSocialShareLinks(payload), [payload]);

  const markCopied = (id: string) => {
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
  };

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(id);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        markCopied(id);
      } catch {
        // Ignore copy failure
      }
      document.body.removeChild(textarea);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `دعوة إلى ${payload.gameTitle ?? 'Alfa Games'}`,
          text: shareMessage,
          url: shareUrl,
        });
        markCopied('native');
        return;
      } catch {
        // User cancelled or share unsupported in iframe -> fall back to copy
      }
    }
    await handleCopyText(shareMessage, 'native');
  };

  const getIcon = (id: string) => {
    switch (id) {
      case 'whatsapp':
      case 'messenger':
        return <MessageCircle className="w-3.5 h-3.5 shrink-0" />;
      case 'telegram':
        return <Send className="w-3.5 h-3.5 shrink-0" />;
      case 'sms':
        return <Smartphone className="w-3.5 h-3.5 shrink-0" />;
      case 'email':
        return <Mail className="w-3.5 h-3.5 shrink-0" />;
      default:
        return <ExternalLink className="w-3.5 h-3.5 shrink-0" />;
    }
  };

  return (
    <div className="space-y-3">
      {/* Native Share + Copy Invite Link */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleNativeShare()}
          className="pro-emerald-btn flex-1 min-w-[160px] h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
        >
          {copiedId === 'native' ? (
            <>
              <Check className="w-4 h-4" />
              <span>تم نسخ / مشاركة الدعوة</span>
            </>
          ) : (
            <>
              <Share2 className="w-4 h-4" />
              <span>مشاركة عبر تطبيقات جهازك</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleCopyText(shareUrl, 'link')}
          className="pro-gunmetal-btn h-10 px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          {copiedId === 'link' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">تم نسخ الرابط</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-[#F3CB6E]" />
              <span>نسخ الرابط</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleCopyText(shareMessage, 'msg')}
          className="pro-gunmetal-btn h-10 px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          {copiedId === 'msg' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">تم نسخ الرسالة</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-zinc-300" />
              <span>نسخ نص الدعوة</span>
            </>
          )}
        </button>
      </div>

      {/* Direct Social App Links (Safe anchor tags, zero window.open) */}
      <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {shareLinks.map((item) => (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            className={`min-h-[38px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${item.accentClass}`}
          >
            {getIcon(item.id)}
            <span>{item.label}</span>
          </a>
        ))}

        {/* Snapchat / Instagram / TikTok copy-friendly action */}
        <button
          type="button"
          onClick={() => void handleCopyText(shareMessage, 'social_apps')}
          className={`min-h-[38px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
            copiedId === 'social_apps'
              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
              : 'bg-gradient-to-l from-fuchsia-500/15 via-amber-400/15 to-yellow-300/15 border-amber-300/35 text-amber-100 hover:border-amber-300/65'
          }`}
        >
          {copiedId === 'social_apps' ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>نُسخ للصق!</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>سناب/إنستا/تيك توك</span>
            </>
          )}
        </button>
      </div>

      {!compact && (
        <div className="pro-panel-recessed rounded-xl p-3 space-y-1.5">
          <div className="text-[11px] font-bold text-zinc-400">معاينة رابط الدعوة:</div>
          <div dir="ltr" className="text-[11px] font-mono text-[#F3CB6E] break-all select-all">
            {shareUrl}
          </div>
        </div>
      )}
    </div>
  );
};

interface FriendsAndGiftsModalProps {
  open: boolean;
  initialTab?: FriendsModalTab;
  initialTargetName?: string;
  initialGameId?: string;
  activeRoomCode?: string;
  activeRoomStake?: number;
  selfClientId: string;
  selfPlayerName: string;
  coins: number;
  games: GameMeta[];
  friendNames: string[];
  onlinePresence: OnlinePlayer[];
  giftHistory: GiftRecord[];
  onClose: () => void;
  onAddFriend: (name: string) => void;
  onRemoveFriend: (name: string) => void;
  onSendGift: (params: {
    targetClientId?: string;
    targetName: string;
    giftId: string | null;
    giftLabel: string;
    giftEmoji: string;
    tokensAmount: number;
    message: string;
  }) => { ok: boolean; error?: string };
  onSendInAppInvite: (params: {
    targetClientId?: string;
    targetName?: string;
    gameId: string;
    roomCode?: string;
    mode: 'ffa' | '2v2';
    stake?: number;
  }) => void;
  directMessagesByKey?: Record<string, DirectMessage[]>;
  unreadDmCount?: number;
  onSendDirectMessage?: (params: { targetClientId?: string; targetName: string; text: string }) => void;
  onRequestDirectHistory?: (targetName: string) => void;
  onClearUnreadDm?: () => void;
  onReportTarget?: (draft: ReportTargetDraft) => void;
  onOpenProfile?: (name: string) => void;
}

export const FriendsAndGiftsModal: React.FC<FriendsAndGiftsModalProps> = ({
  open,
  initialTab = 'friends',
  initialTargetName = '',
  initialGameId = 'baloot',
  activeRoomCode,
  activeRoomStake,
  selfClientId,
  selfPlayerName,
  coins,
  games,
  friendNames,
  onlinePresence,
  giftHistory,
  onClose,
  onAddFriend,
  onRemoveFriend,
  onSendGift,
  onSendInAppInvite,
  directMessagesByKey = {},
  unreadDmCount = 0,
  onSendDirectMessage,
  onRequestDirectHistory,
  onClearUnreadDm,
  onReportTarget,
  onOpenProfile,
}) => {
  const [activeTab, setActiveTab] = useState<FriendsModalTab>(initialTab);
  const [friendInput, setFriendInput] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Gifts tab state
  const [giftMode, setGiftMode] = useState<'item' | 'tokens'>('item');
  const [selectedGift, setSelectedGift] = useState<GiftItem>(GIFT_CATALOG[0]);
  const [customTokens, setCustomTokens] = useState('250');
  const [giftRecipient, setGiftRecipient] = useState(initialTargetName);
  const [giftMessage, setGiftMessage] = useState('');

  // Invites tab state
  const [inviteGameId, setInviteGameId] = useState(initialGameId || 'baloot');
  const [inviteMode, setInviteMode] = useState<'ffa' | '2v2'>('2v2');
  const [inviteRoomCode, setInviteRoomCode] = useState(activeRoomCode ?? '');

  // Private DM tab state
  const [dmTargetName, setDmTargetName] = useState(initialTargetName);
  const [dmDraft, setDmDraft] = useState('');
  const dmFeedRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      if (initialTargetName) {
        setGiftRecipient(initialTargetName);
        setDmTargetName(initialTargetName);
      }
      if (initialGameId) setInviteGameId(initialGameId);
      setInviteRoomCode(activeRoomCode ?? '');
      setFeedback(null);
      if (initialTab === 'messages') {
        onClearUnreadDm?.();
      }
    }
  }, [open, initialTab, initialTargetName, initialGameId, activeRoomCode, onClearUnreadDm]);

  React.useEffect(() => {
    if (open && activeTab === 'messages') {
      onClearUnreadDm?.();
      if (dmTargetName.trim()) {
        onRequestDirectHistory?.(dmTargetName.trim());
      }
    }
  }, [open, activeTab, dmTargetName, onClearUnreadDm, onRequestDirectHistory]);

  const activeDmThreadKey = dmTargetName.trim()
    ? getDmThreadKey(selfPlayerName, dmTargetName.trim())
    : '';
  const activeDmMessages = activeDmThreadKey ? directMessagesByKey[activeDmThreadKey] ?? [] : [];

  React.useEffect(() => {
    if (dmFeedRef.current) {
      dmFeedRef.current.scrollTop = dmFeedRef.current.scrollHeight;
    }
  }, [activeDmMessages.length, activeDmThreadKey]);

  const otherOnlinePlayers = useMemo(
    () => onlinePresence.filter((p) => p.clientId !== selfClientId),
    [onlinePresence, selfClientId]
  );

  const selectedGameMeta = useMemo(
    () => games.find((g) => g.id === inviteGameId) ?? games[0],
    [games, inviteGameId]
  );

  const formatNum = (n: number) =>
    toArabicDigits(Math.round(n).toLocaleString('en-US').replace(/,/g, '،'));

  if (!open) return null;

  const showMsg = (kind: 'ok' | 'err', text: string) => {
    setFeedback({ kind, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendInput.trim();
    if (cleaned.length < 2) {
      showMsg('err', 'يرجى إدخال اسم اللاعب أو معرّفه (حرفان على الأقل).');
      return;
    }
    if (cleaned === selfPlayerName) {
      showMsg('err', 'لا يمكنك إضافة نفسك إلى قائمة الأصدقاء.');
      return;
    }
    if (friendNames.includes(cleaned)) {
      showMsg('ok', `${cleaned} موجود بالفعل في قائمة أصدقائك.`);
      return;
    }
    onAddFriend(cleaned);
    setFriendInput('');
    showMsg('ok', `تمت إضافة ${cleaned} إلى أصدقائك بنجاح!`);
  };

  const findOnlineByName = (name: string) =>
    otherOnlinePlayers.find((p) => p.playerName.toLowerCase() === name.trim().toLowerCase());

  const handleSubmitGift = (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = giftRecipient.trim();
    if (targetName.length < 2) {
      showMsg('err', 'اختر صديقاً أو أدخل اسم المستلم أولاً.');
      return;
    }
    if (targetName === selfPlayerName) {
      showMsg('err', 'لا يمكنك إهداء التوكنز لنفسك.');
      return;
    }
    const parsedTokens =
      giftMode === 'item' ? selectedGift.cost : Math.round(Number(customTokens) || 0);
    if (parsedTokens < 10) {
      showMsg('err', 'الحد الأدنى للإهداء هو ١٠ توكنز.');
      return;
    }
    if (parsedTokens > coins) {
      showMsg('err', `رصيدك الحالي (${formatNum(coins)}) لا يكفي لإرسال ${formatNum(parsedTokens)} توكن.`);
      return;
    }

    const onlineMatch = findOnlineByName(targetName);
    const res = onSendGift({
      targetClientId: onlineMatch?.clientId,
      targetName,
      giftId: giftMode === 'item' ? selectedGift.id : null,
      giftLabel: giftMode === 'item' ? selectedGift.label : 'إهداء توكنز مخصص',
      giftEmoji: giftMode === 'item' ? selectedGift.emoji : '🪙',
      tokensAmount: parsedTokens,
      message: giftMessage.trim(),
    });
    if (res.ok) {
      setGiftMessage('');
      showMsg(
        'ok',
        `تم إهداء ${giftMode === 'item' ? `${selectedGift.emoji} ${selectedGift.label}` : `${formatNum(parsedTokens)} توكن`} إلى ${targetName}!`
      );
    } else {
      showMsg('err', res.error ?? 'تعذّر إتمام عملية الإهداء.');
    }
  };

  const sharePayload: SocialInvitePayload = {
    inviterName: selfPlayerName,
    gameId: selectedGameMeta?.id,
    gameTitle: selectedGameMeta?.title,
    roomCode: inviteRoomCode.trim() || undefined,
    stake: activeRoomStake,
  };

  const allRecipientChoices = Array.from(
    new Set([...friendNames, ...otherOnlinePlayers.map((p) => p.playerName)])
  ).filter((name) => name !== selfPlayerName);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="الأصدقاء والهدايا والدعوات"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pro-panel w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-[#16181D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F3CB6E] to-[#9A6E1B] text-[#15120A] flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(217,164,65,0.28)]">
              <Users className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                الأصدقاء والهدايا والدعوات
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                أضف أصدقاءك، أهدِ التوكنز، أو ادعهم داخل المنصة وعبر مواقع التواصل
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111215] border border-white/[0.1] text-xs font-extrabold text-[#F3CB6E] tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              <span className="font-mono">{formatNum(coins)}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-lg bg-[#23262E] hover:bg-[#2F333D] border border-white/[0.09] text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Glossy Royal Indigo Segmented Tabs */}
        <div className="px-4 sm:px-6 pt-3 pb-2 bg-[#16181D] border-b border-white/[0.06]">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-xl bg-[#0F1115] border border-white/[0.07]">
            {(
              [
                { id: 'friends', label: `الأصدقاء (${toArabicDigits(friendNames.length)})`, icon: Users },
                {
                  id: 'messages',
                  label: unreadDmCount > 0 ? `الرسائل (${toArabicDigits(unreadDmCount)})` : 'الرسائل الخاصة',
                  icon: MessageCircle,
                },
                { id: 'gifts', label: 'إهداء وهدايا', icon: Gift },
                { id: 'invites', label: 'الدعوات والمشاركة', icon: Share2 },
              ] as { id: FriendsModalTab; label: string; icon: React.FC<{ className?: string }> }[]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`ui-3d-nav-item min-h-[38px] px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                    active
                      ? 'pro-indigo-tab text-white'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div
              role="status"
              className={`mt-2.5 px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                feedback.kind === 'ok'
                  ? 'bg-emerald-950/60 border-emerald-400/45 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-400/45 text-rose-200'
              }`}
            >
              <span>{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)} className="opacity-70 hover:opacity-100">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {activeTab === 'friends' && (
            <>
              {/* Add Friend Form */}
              <form onSubmit={handleAddFriendSubmit} className="pro-panel-recessed rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                <label className="block text-xs font-extrabold text-zinc-200">
                  إضافة صديق جديد بالاسم أو المعرّف
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={friendInput}
                    onChange={(e) => setFriendInput(e.target.value)}
                    placeholder="مثال: سلطان القحطاني أو Player-104"
                    className="flex-1 h-10 px-3.5 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D9A441]"
                  />
                  <button
                    type="submit"
                    className="pro-emerald-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>إضافة صديق</span>
                  </button>
                </div>
              </form>

              {/* My Friends List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs sm:text-sm font-extrabold text-white">
                    قائمة أصدقائي ({toArabicDigits(friendNames.length)})
                  </h3>
                  <span className="text-[11px] text-zinc-400">
                    متاح الإهداء والدعوة بنقرة واحدة
                  </span>
                </div>

                {friendNames.length === 0 ? (
                  <div className="pro-panel-recessed rounded-xl p-5 text-center space-y-1">
                    <p className="text-xs font-bold text-zinc-300">لا يوجد أصدقاء مضافون بعد</p>
                    <p className="text-[11px] text-zinc-500">
                      أضف صديقاً من الأعلى أو من اللاعبين المتصلين الآن بالأسفل.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {friendNames.map((name) => {
                      const online = findOnlineByName(name);
                      return (
                        <div
                          key={name}
                          className="rounded-xl bg-[#1F2229] border border-white/[0.08] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                online ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]' : 'bg-zinc-600'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                                {name}
                              </div>
                              <div className="text-[10px] text-zinc-400">
                                {online
                                  ? online.status === 'in_match'
                                    ? 'متصل — داخل مباراة'
                                    : online.status === 'in_room'
                                      ? `متصل — في طاولة ${online.roomCode ?? ''}`
                                      : 'متصل الآن وجاهز للعب'
                                  : 'صديق مسجّل'}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {onOpenProfile && (
                              <button
                                type="button"
                                onClick={() => onOpenProfile(name)}
                                aria-label={`زيارة ملف ${name}`}
                                title="زيارة الملف الشخصي"
                                className="h-8 w-8 rounded-lg bg-[#D9A441]/10 hover:bg-[#D9A441]/20 border border-[#F3CB6E]/30 text-[#F3CB6E] inline-flex items-center justify-center"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setDmTargetName(name);
                                setActiveTab('messages');
                              }}
                              className="h-8 px-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/45 text-indigo-200 text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>رسالة</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setGiftRecipient(name);
                                setActiveTab('gifts');
                              }}
                              className="h-8 px-2.5 rounded-lg bg-[#D9A441]/15 hover:bg-[#D9A441]/25 border border-[#F3CB6E]/40 text-[#F3CB6E] text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Gift className="w-3 h-3" />
                              <span>إهداء</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (online) {
                                  onSendInAppInvite({
                                    targetClientId: online.clientId,
                                    targetName: name,
                                    gameId: inviteGameId,
                                    roomCode: inviteRoomCode || undefined,
                                    mode: inviteMode,
                                    stake: activeRoomStake,
                                  });
                                  showMsg('ok', `تم إرسال دعوة لعب إلى ${name}!`);
                                } else {
                                  setActiveTab('invites');
                                  showMsg('ok', `${name} غير متصل حالياً — شارك معه رابط الدعوة بالأسفل.`);
                                }
                              }}
                              className="h-8 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <Send className="w-3 h-3" />
                              <span>دعوة</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveFriend(name)}
                              title="إزالة الصديق"
                              aria-label={`إزالة ${name}`}
                              className="h-8 w-8 rounded-lg bg-[#14161B] hover:bg-rose-950/60 border border-white/[0.08] hover:border-rose-400/40 text-zinc-400 hover:text-rose-300 inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Online Players */}
              <div className="space-y-2.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  اللاعبون المتصلون الآن ({toArabicDigits(otherOnlinePlayers.length)})
                </h3>
                {otherOnlinePlayers.length === 0 ? (
                  <div className="pro-panel-recessed rounded-xl p-4 text-center text-[11px] text-zinc-400">
                    لا يوجد لاعبون آخرون متصلون في هذه اللحظة — يمكنك إضافة الأصدقاء بالاسم أو دعوتهم عبر روابط التواصل.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {otherOnlinePlayers.map((player) => {
                      const isFriend = friendNames.includes(player.playerName);
                      return (
                        <div
                          key={player.clientId}
                          className="rounded-xl bg-[#1F2229] border border-white/[0.08] p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-white truncate">
                              {player.playerName}
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {player.rankLabel} · ELO {toArabicDigits(player.elo)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onOpenProfile && (
                              <button
                                type="button"
                                onClick={() => onOpenProfile(player.playerName)}
                                aria-label={`زيارة ملف ${player.playerName}`}
                                title="زيارة الملف الشخصي"
                                className="h-8 w-8 rounded-lg bg-[#D9A441]/10 hover:bg-[#D9A441]/20 border border-[#F3CB6E]/30 text-[#F3CB6E] inline-flex items-center justify-center"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setDmTargetName(player.playerName);
                                setActiveTab('messages');
                              }}
                              title={`مراسلة ${player.playerName}`}
                              aria-label={`مراسلة ${player.playerName}`}
                              className="h-8 w-8 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/45 text-indigo-200 inline-flex items-center justify-center"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                            {isFriend ? (
                              <span className="h-8 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1">
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>صديق</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  onAddFriend(player.playerName);
                                  showMsg('ok', `تمت إضافة ${player.playerName} كصديق!`);
                                }}
                                className="pro-gold-btn h-8 px-2.5 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>إضافة</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'messages' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 min-h-[380px]">
              {/* Conversations List */}
              <div className="md:col-span-4 pro-panel-recessed rounded-2xl p-3 flex flex-col gap-2">
                <div className="text-xs font-extrabold text-white px-1">
                  اختر صديقاً للمراسلة
                </div>
                {allRecipientChoices.length === 0 ? (
                  <p className="text-[11px] text-zinc-400 px-1 py-4 leading-relaxed">
                    أضف صديقاً من تبويب «الأصدقاء» أو انتظر دخول لاعبين متصلين لبدء محادثة خاصة.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-64 md:max-h-80 overflow-y-auto">
                    {allRecipientChoices.map((name) => {
                      const online = findOnlineByName(name);
                      const key = getDmThreadKey(selfPlayerName, name);
                      const threadMsgs = directMessagesByKey[key] ?? [];
                      const lastMsg = threadMsgs[threadMsgs.length - 1];
                      const active = dmTargetName === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setDmTargetName(name)}
                          className={`w-full text-right rounded-xl px-2.5 py-2 border transition-colors flex items-start gap-2 ${
                            active
                              ? 'bg-[#D9A441]/20 border-[#F3CB6E]/60 text-white'
                              : 'bg-[#171B22] border-white/[0.06] text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                              online ? 'bg-emerald-400' : 'bg-zinc-600'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-extrabold truncate">{name}</div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {lastMsg ? lastMsg.text : online ? 'متصل الآن' : 'محادثة محفوظة'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Active 1-to-1 Thread */}
              <div className="md:col-span-8 rounded-2xl bg-[#0F1319] border border-white/10 flex flex-col overflow-hidden">
                {!dmTargetName.trim() ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-1.5">
                    <MessageCircle className="w-8 h-8 text-[#D99B26]/70" />
                    <p className="text-xs font-bold text-zinc-200">اختر صديقاً لبدء المراسلة الخاصة</p>
                    <p className="text-[11px] text-zinc-500">
                      تصل الرسائل فوراً للمتصلين وتُحفظ في جهازك للبقية.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="px-3.5 py-2.5 bg-[#161C25] border-b border-white/10 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            findOnlineByName(dmTargetName) ? 'bg-emerald-400' : 'bg-zinc-500'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {dmTargetName}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {findOnlineByName(dmTargetName)
                              ? 'متصل الآن — تسليم فوري مباشر'
                              : 'غير متصل حالياً — تُحفظ الرسالة في السجل'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onReportTarget && (
                          <button
                            type="button"
                            onClick={() => {
                              const online = findOnlineByName(dmTargetName);
                              const lastIncoming = [...activeDmMessages]
                                .reverse()
                                .find(
                                  (m) =>
                                    m.fromName.trim().toLowerCase() ===
                                    dmTargetName.trim().toLowerCase()
                                );
                              onReportTarget({
                                targetPlayerId: online?.clientId || `plr_${dmTargetName.replace(/\s+/g, '_')}`,
                                targetPlayerName: dmTargetName,
                                contextType: 'chat',
                                contextId: 'رسالة خاصة',
                                initialReason: 'profanity_insult',
                                snippet: lastIncoming?.text,
                              });
                            }}
                            title="الإبلاغ عن شتم أو سب أو تحريض"
                            className="h-7 px-2 rounded-lg bg-rose-950/60 hover:bg-rose-600 border border-rose-500/40 text-rose-200 text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                          >
                            <Flag className="w-3 h-3" />
                            <span>إبلاغ</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setGiftRecipient(dmTargetName);
                            setActiveTab('gifts');
                          }}
                          className="h-7 px-2.5 rounded-lg bg-[#D9A441]/15 border border-[#F3CB6E]/40 text-[#F3CB6E] text-[10px] font-bold inline-flex items-center gap-1 shrink-0"
                        >
                          <Gift className="w-3 h-3" />
                          <span>إهداء</span>
                        </button>
                      </div>
                    </div>

                    <div ref={dmFeedRef} className="flex-1 min-h-[210px] max-h-[290px] overflow-y-auto p-3 space-y-2">
                      {activeDmMessages.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-center text-[11px] text-zinc-500 px-4">
                          لا توجد رسائل مع {dmTargetName} بعد — ابدأ التحية الآن.
                        </div>
                      ) : (
                        activeDmMessages.map((msg) => {
                          const isMine =
                            msg.fromId === selfClientId ||
                            msg.fromName.trim().toLowerCase() === selfPlayerName.trim().toLowerCase();
                          return (
                            <div
                              key={msg.id}
                              className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                            >
                              <div
                                className={`max-w-[85%] rounded-2xl px-3 py-2 border space-y-0.5 ${
                                  isMine
                                    ? 'bg-[#D9A441]/20 border-[#F3CB6E]/45 text-white rounded-tr-sm'
                                    : 'bg-[#1A2430] border-white/10 text-zinc-100 rounded-tl-sm'
                                }`}
                              >
                                <p className="text-xs leading-relaxed break-words">{msg.text}</p>
                                <div className="flex items-center justify-end gap-1.5 text-[9px] text-zinc-400">
                                  {!isMine && onReportTarget && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onReportTarget({
                                          targetPlayerId: msg.fromId,
                                          targetPlayerName: msg.fromName,
                                          contextType: 'chat',
                                          contextId: 'رسالة خاصة',
                                          initialReason: 'profanity_insult',
                                          snippet: msg.text,
                                        })
                                      }
                                      className="text-rose-300/90 hover:text-rose-200 inline-flex items-center gap-0.5 font-bold"
                                    >
                                      <Flag className="w-2.5 h-2.5" />
                                      <span>إبلاغ</span>
                                    </button>
                                  )}
                                  <span className="font-mono">{formatChatTime(msg.createdAt)}</span>
                                  {isMine && (
                                    <span>{msg.delivery === 'live' ? '· وصلت' : '· محفوظة'}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <div className="px-2.5 py-1.5 bg-[#121720] border-t border-white/[0.06] flex items-center gap-1.5 overflow-x-auto">
                      {DM_QUICK_PHRASES.map((phrase) => (
                        <button
                          key={phrase}
                          type="button"
                          onClick={() => {
                            const online = findOnlineByName(dmTargetName);
                            onSendDirectMessage?.({
                              targetClientId: online?.clientId,
                              targetName: dmTargetName,
                              text: phrase,
                            });
                          }}
                          className="px-2 py-1 rounded-lg bg-[#1A2430] hover:bg-[#D99B26]/20 border border-white/10 text-[10px] font-bold text-zinc-200 whitespace-nowrap shrink-0"
                        >
                          {phrase}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const cleaned = dmDraft.trim();
                        if (!cleaned) return;
                        const online = findOnlineByName(dmTargetName);
                        onSendDirectMessage?.({
                          targetClientId: online?.clientId,
                          targetName: dmTargetName,
                          text: cleaned,
                        });
                        setDmDraft('');
                      }}
                      className="p-2.5 bg-[#161C25] border-t border-white/10 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={240}
                        value={dmDraft}
                        onChange={(e) => setDmDraft(e.target.value)}
                        placeholder={`اكتب رسالة خاصة إلى ${dmTargetName}...`}
                        className="flex-1 h-9 px-3 rounded-xl bg-[#0B1117] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D9A441]"
                      />
                      <button
                        type="submit"
                        disabled={!dmDraft.trim()}
                        className="pro-gold-btn h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-45 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إرسال</span>
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === 'gifts' && (
            <div className="space-y-4">
              <form onSubmit={handleSubmitGift} className="space-y-4">
                {/* Recipient Picker */}
                <div className="pro-panel-recessed rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-white">اختر المستلم</label>
                    <span className="text-[11px] font-bold text-[#F3CB6E] tabular-nums">
                      رصيدك: {formatNum(coins)} توكن
                    </span>
                  </div>
                  <input
                    type="text"
                    value={giftRecipient}
                    onChange={(e) => setGiftRecipient(e.target.value)}
                    placeholder="اكتب اسم الصديق أو اختر من القائمة"
                    className="w-full h-10 px-3.5 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D9A441]"
                  />
                  {allRecipientChoices.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {allRecipientChoices.slice(0, 8).map((name) => {
                        const active = giftRecipient === name;
                        return (
                          <button
                            key={name}
                            type="button"
                            onClick={() => setGiftRecipient(name)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors ${
                              active
                                ? 'bg-[#D9A441]/25 border-[#F3CB6E] text-[#F3CB6E]'
                                : 'bg-[#17191F] border-white/[0.08] text-zinc-300 hover:text-white'
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Gift Mode Toggle */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#0F1115] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setGiftMode('item')}
                    className={`h-9 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${
                      giftMode === 'item'
                        ? 'pro-gold-btn text-[#15120A]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>هدايا المنصة الفاخرة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGiftMode('tokens')}
                    className={`h-9 rounded-lg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 ${
                      giftMode === 'tokens'
                        ? 'pro-gold-btn text-[#15120A]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>إهداء توكنز مخصصة</span>
                  </button>
                </div>

                {giftMode === 'item' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {GIFT_CATALOG.map((gift) => {
                      const active = selectedGift.id === gift.id;
                      const affordable = coins >= gift.cost;
                      return (
                        <button
                          key={gift.id}
                          type="button"
                          onClick={() => setSelectedGift(gift)}
                          className={`rounded-xl p-3 border text-right transition-all flex flex-col gap-1.5 bg-gradient-to-br ${gift.accentClass} ${
                            active
                              ? 'ring-2 ring-[#F3CB6E] scale-[1.01]'
                              : 'opacity-85 hover:opacity-100'
                          } ${!affordable ? 'opacity-55' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-2xl leading-none">{gift.emoji}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/30 text-white/90">
                              {gift.tag}
                            </span>
                          </div>
                          <div className="text-xs font-extrabold text-white">{gift.label}</div>
                          <div className="text-[11px] font-mono font-extrabold text-[#F3CB6E] inline-flex items-center gap-1">
                            <Coins className="w-3 h-3" />
                            <span>{formatNum(gift.cost)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="pro-panel-recessed rounded-2xl p-3.5 space-y-3">
                    <label className="block text-xs font-extrabold text-white">
                      أدخل عدد التوكنز المراد إهداؤها
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={Math.max(10, coins)}
                      value={customTokens}
                      onChange={(e) => setCustomTokens(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#0F1115] border border-white/[0.12] font-mono text-base font-extrabold text-[#F3CB6E] focus:outline-none focus:border-[#D9A441]"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[50, 100, 250, 500, 1000, 5000, 25000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setCustomTokens(String(amt))}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold ${
                            Number(customTokens) === amt
                              ? 'bg-[#D9A441]/25 border-[#F3CB6E] text-[#F3CB6E]'
                              : 'bg-[#17191F] border-white/[0.08] text-zinc-300 hover:text-white'
                          }`}
                        >
                          {formatNum(amt)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <input
                  type="text"
                  maxLength={120}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="أضف رسالة إهداء لطيفة (اختياري)..."
                  className="w-full h-10 px-3.5 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D9A441]"
                />

                <button
                  type="submit"
                  className="pro-emerald-btn w-full h-11 rounded-xl text-sm font-extrabold inline-flex items-center justify-center gap-2"
                >
                  <Heart className="w-4 h-4" />
                  <span>
                    إرسال{' '}
                    {giftMode === 'item'
                      ? `${selectedGift.emoji} ${selectedGift.label} (${formatNum(selectedGift.cost)} توكن)`
                      : `${formatNum(Math.max(0, Number(customTokens) || 0))} توكن`}
                  </span>
                </button>
              </form>

              {/* Gift History */}
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-zinc-200">
                  سجل الهدايا ({toArabicDigits(giftHistory.length)})
                </h3>
                {giftHistory.length === 0 ? (
                  <div className="pro-panel-recessed rounded-xl p-4 text-center text-[11px] text-zinc-500">
                    لا توجد هدايا مرسلة أو مستلمة بعد.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {giftHistory.slice(0, 12).map((rec) => (
                      <div
                        key={rec.id}
                        className="rounded-xl bg-[#1F2229] border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-lg leading-none shrink-0">{rec.giftEmoji}</span>
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {rec.direction === 'sent' ? 'أرسلت إلى ' : 'استلمت من '}
                              <span className="text-[#F3CB6E]">{rec.counterpartName}</span>
                              {' · '}
                              {rec.giftLabel}
                            </div>
                            {rec.message && (
                              <div className="text-[10px] text-zinc-400 truncate">«{rec.message}»</div>
                            )}
                          </div>
                        </div>
                        <span
                          className={`font-mono font-extrabold text-[11px] shrink-0 ${
                            rec.direction === 'sent' ? 'text-rose-300' : 'text-emerald-300'
                          }`}
                        >
                          {rec.direction === 'sent' ? '-' : '+'}
                          {formatNum(rec.tokensAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'invites' && (
            <div className="space-y-5">
              {/* Game & Room Selector for Invites */}
              <div className="pro-panel-recessed rounded-2xl p-4 space-y-3">
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  تجهيز دعوة للعبة أو طاولة
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                      اختر اللعبة
                    </label>
                    <select
                      value={inviteGameId}
                      onChange={(e) => setInviteGameId(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs font-bold text-white focus:outline-none focus:border-[#D9A441]"
                    >
                      {games.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                      النمط
                    </label>
                    <select
                      value={inviteMode}
                      onChange={(e) => setInviteMode(e.target.value === '2v2' ? '2v2' : 'ffa')}
                      className="w-full h-10 px-3 rounded-xl bg-[#0F1115] border border-white/[0.11] text-xs font-bold text-white focus:outline-none focus:border-[#D9A441]"
                    >
                      <option value="2v2">شراكة (٢ ضد ٢)</option>
                      <option value="ffa">مواجهة فردية</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-zinc-400 mb-1">
                    رمز الطاولة (اختياري)
                  </label>
                  <input
                    type="text"
                    value={inviteRoomCode}
                    onChange={(e) => setInviteRoomCode(e.target.value.toUpperCase())}
                    placeholder="مثال: ON-4821"
                    dir="ltr"
                    className="w-full h-9 px-3 rounded-xl bg-[#0F1115] border border-white/[0.1] font-mono text-xs text-[#F3CB6E] placeholder:text-zinc-600 focus:outline-none focus:border-[#D9A441]"
                  />
                </div>
              </div>

              {/* In-Platform Direct Invites */}
              <div className="space-y-2.5">
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  دعوة مباشرة داخل المنصة
                </h3>
                {otherOnlinePlayers.length === 0 ? (
                  <div className="pro-panel-recessed rounded-xl p-3.5 text-xs text-zinc-400">
                    لا يوجد لاعبون متصلون الآن — استخدم خيارات المشاركة بالأسفل لدعوة أصدقائك عبر أي برنامج تواصل.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {otherOnlinePlayers.map((p) => (
                      <div
                        key={p.clientId}
                        className="rounded-xl bg-[#1F2229] border border-white/[0.08] px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-white truncate">
                            {p.playerName}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {p.status === 'online' ? 'متاح الآن' : 'داخل طاولة'} · ELO {toArabicDigits(p.elo)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSendInAppInvite({
                              targetClientId: p.clientId,
                              targetName: p.playerName,
                              gameId: inviteGameId,
                              roomCode: inviteRoomCode.trim() || undefined,
                              mode: inviteMode,
                              stake: activeRoomStake,
                            });
                            showMsg('ok', `تم إرسال دعوة ${selectedGameMeta?.title ?? ''} إلى ${p.playerName}!`);
                          }}
                          className="pro-gold-btn h-8 px-3 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0"
                        >
                          <Send className="w-3 h-3" />
                          <span>دعوة</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Social Media Share Panel */}
              <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                <h3 className="text-xs sm:text-sm font-extrabold text-white">
                  مشاركة الدعوة عبر برامج ومواقع التواصل الاجتماعي
                </h3>
                <SocialShareButtons payload={sharePayload} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
