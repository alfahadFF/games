import React, { useEffect, useRef, useState } from 'react';
import {
  Flag,
  MessageCircle,
  Send,
  Shield,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ReportTargetDraft } from './ReportAbuseModal';
import {
  CLUB_QUICK_PHRASES,
  ClubChatMessage,
  formatChatTime,
  normalizeChatKey,
} from '../utils/socialChatStorage';
import { toArabicDigits } from '../utils/storage';

interface ClubGroupChatPanelProps {
  clubCode: string;
  clubName: string;
  selfClientId: string;
  selfPlayerName: string;
  membersCount: number;
  connected: boolean;
  messages: ClubChatMessage[];
  onJoinClubChat: (clubKey: string, clubName: string) => void;
  onSendClubMessage: (clubKey: string, clubName: string, text: string, kind?: 'text' | 'quick') => void;
  onOpenDirectMessage?: (targetName: string) => void;
  onReportMessage?: (draft: ReportTargetDraft) => void;
}

export const ClubGroupChatPanel: React.FC<ClubGroupChatPanelProps> = ({
  clubCode,
  clubName,
  selfClientId,
  selfPlayerName,
  membersCount,
  connected,
  messages,
  onJoinClubChat,
  onSendClubMessage,
  onOpenDirectMessage,
  onReportMessage,
}) => {
  const [draft, setDraft] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const clubKey = normalizeChatKey(clubCode || clubName || 'alfa_club');

  useEffect(() => {
    onJoinClubChat(clubKey, clubName);
  }, [clubKey, clubName, onJoinClubChat, connected]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages.length]);

  const handleSend = (textRaw: string, kind: 'text' | 'quick' = 'text') => {
    const cleaned = textRaw.trim();
    if (!cleaned) return;
    if (cleaned.length > 220) {
      setErrMsg('الرسالة طويلة جداً (الحد الأقصى ٢٢٠ حرفاً).');
      return;
    }
    setErrMsg(null);
    onSendClubMessage(clubKey, clubName, cleaned, kind);
    if (kind === 'text') setDraft('');
  };

  return (
    <div className="rounded-2xl bg-[#0B1117] border border-[#D99B26]/30 overflow-hidden shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
      {/* Header */}
      <div className="px-4 py-3 bg-[#131B24] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[#D99B26]/20 border border-[#D99B26]/45 text-[#F3CB6E] flex items-center justify-center shrink-0">
            <MessageCircle className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h4 className="font-display text-xs sm:text-sm font-extrabold text-white truncate">
              دردشة {clubName} الجماعية
            </h4>
            <p className="text-[10px] text-zinc-400 flex items-center gap-1.5">
              <Shield className="w-3 h-3 text-[#E9AE3B]" />
              <span>{toArabicDigits(membersCount)} أعضاء · {toArabicDigits(messages.length)} رسالة</span>
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
            connected
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
              : 'bg-zinc-800 border-white/10 text-zinc-400'
          }`}
        >
          {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          <span>{connected ? 'بث مباشر' : 'حفظ محلي'}</span>
        </span>
      </div>

      {/* Messages Feed */}
      <div
        ref={feedRef}
        className="h-60 overflow-y-auto p-3.5 space-y-2.5 bg-gradient-to-b from-[#090E14] to-[#0D131B]"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-1.5 px-4">
            <Sparkles className="w-6 h-6 text-[#D99B26]/75" />
            <p className="text-xs font-bold text-zinc-300">
              لا توجد رسائل في غرفة النادي بعد
            </p>
            <p className="text-[11px] text-zinc-500">
              ابدأ المحادثة مع أعضاء ناديك أو اختر عبارة سريعة بالأسفل لتنظيم الجولات والبطولات.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isSelf =
              m.senderId === selfClientId ||
              m.senderName.trim().toLowerCase() === selfPlayerName.trim().toLowerCase();
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isSelf ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 border space-y-1 ${
                    isSelf
                      ? 'bg-[#D99B26]/18 border-[#F3CB6E]/40 text-white rounded-tr-sm'
                      : 'bg-[#17212D] border-white/10 text-zinc-100 rounded-tl-sm'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[10px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`font-extrabold truncate ${
                          isSelf ? 'text-[#F3CB6E]' : 'text-emerald-300'
                        }`}
                      >
                        {isSelf ? 'أنت' : m.senderName}
                      </span>
                      {!isSelf && onOpenDirectMessage && (
                        <button
                          type="button"
                          onClick={() => onOpenDirectMessage(m.senderName)}
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/30 hover:bg-[#D99B26] hover:text-[#0B1117] text-amber-200 transition-colors whitespace-nowrap"
                        >
                          رسالة خاصة
                        </button>
                      )}
                      {!isSelf && onReportMessage && (
                        <button
                          type="button"
                          onClick={() =>
                            onReportMessage({
                              targetPlayerId: m.senderId,
                              targetPlayerName: m.senderName,
                              contextType: 'club',
                              contextId: clubCode || clubName,
                              initialReason: 'profanity_insult',
                              snippet: m.text,
                            })
                          }
                          title="الإبلاغ عن شتم أو سب أو تحريض"
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-rose-950/60 hover:bg-rose-600 text-rose-200 inline-flex items-center gap-0.5 transition-colors whitespace-nowrap"
                        >
                          <Flag className="w-2.5 h-2.5" />
                          <span>إبلاغ</span>
                        </button>
                      )}
                    </div>
                    <span className="text-zinc-400 font-mono shrink-0">
                      {formatChatTime(m.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed break-words">{m.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Phrases */}
      <div className="px-3 py-2 bg-[#10161F] border-t border-white/[0.06] flex items-center gap-1.5 overflow-x-auto">
        {CLUB_QUICK_PHRASES.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => handleSend(phrase, 'quick')}
            className="px-2.5 py-1 rounded-lg bg-[#1A2430] hover:bg-[#D99B26]/25 border border-white/10 hover:border-[#F3CB6E]/45 text-[10px] font-bold text-zinc-200 whitespace-nowrap shrink-0 transition-colors"
          >
            {phrase}
          </button>
        ))}
      </div>

      {errMsg && (
        <div className="px-3 py-1.5 bg-rose-950/60 border-t border-rose-500/35 text-[11px] font-bold text-rose-200">
          {errMsg}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(draft, 'text');
        }}
        className="p-2.5 bg-[#131B24] border-t border-white/10 flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          maxLength={220}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="اكتب رسالة جماعية لأعضاء النادي..."
          className="flex-1 h-10 px-3.5 rounded-xl bg-[#0B1117] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D99B26]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="pro-gold-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-45 disabled:pointer-events-none shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>إرسال</span>
        </button>
      </form>
    </div>
  );
};
