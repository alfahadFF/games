import React, { useEffect, useState } from 'react';
import {
  Award,
  Coins,
  Gift,
  Search,
  Settings,
  Swords,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { OnlinePlayer } from '../types/competitive';
import { toArabicDigits } from '../utils/storage';
import type { FriendsModalTab } from './FriendsAndGiftsModal';

interface PlayerProfileModalProps {
  open: boolean;
  onClose: () => void;
  selfClientId: string;
  selfPlayerName: string;
  selfTokens: number;
  selfLevel: number;
  selfLevelTitle: string;
  selfBadges: string[];
  selfAvatarUrl?: string | null;
  selfMatchesPlayed: number;
  selfWins: number;
  friendNames: string[];
  onlinePlayers: OnlinePlayer[];
  targetName?: string | null;
  onVisitPlayer: (name: string) => void;
  onAddFriend: (name: string) => void;
  onOpenFriends: (tab: FriendsModalTab, targetName?: string) => void;
  onManageAccount: () => void;
}

const formatNumber = (value: number) =>
  toArabicDigits(Math.round(value).toLocaleString('en-US').replace(/,/g, '،'));

const statusLabel = (player: OnlinePlayer) => {
  if (player.status === 'in_match') return 'متصل — داخل مباراة';
  if (player.status === 'in_room') return `متصل — في طاولة ${player.roomCode ?? ''}`;
  return 'متصل الآن';
};

/**
 * A visitable player profile. Friend and gift actions deliberately delegate to
 * the existing FriendsAndGiftsModal so there is only one social data flow.
 */
export const PlayerProfileModal: React.FC<PlayerProfileModalProps> = ({
  open,
  onClose,
  selfClientId,
  selfPlayerName,
  selfTokens,
  selfLevel,
  selfLevelTitle,
  selfBadges,
  selfAvatarUrl,
  selfMatchesPlayed,
  selfWins,
  friendNames,
  onlinePlayers,
  targetName,
  onVisitPlayer,
  onAddFriend,
  onOpenFriends,
  onManageAccount,
}) => {
  const [visitName, setVisitName] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedName = targetName?.trim() || selfPlayerName;
  const isSelf = selectedName === selfPlayerName;
  const selectedOnlinePlayer = onlinePlayers.find(
    (player) =>
      player.clientId !== selfClientId && player.playerName === selectedName
  );
  const isFriend = friendNames.includes(selectedName);
  const otherOnlinePlayers = onlinePlayers.filter(
    (player) => player.clientId !== selfClientId && player.playerName !== selfPlayerName
  );
  const otherFriends = friendNames.filter((name) => name !== selfPlayerName);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ملف اللاعب"
      data-testid="player-profile-modal"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-5 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="pro-panel w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-[#16181D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#F3CB6E] to-[#9A6E1B] text-[#15120A] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                {isSelf ? 'ملفي الشخصي' : 'ملف اللاعب'}
              </h2>
              <p className="text-[11px] text-zinc-400 truncate">
                زيارة الملف، إضافة الأصدقاء وإهداء الهدايا
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الملف الشخصي"
            className="w-9 h-9 rounded-lg bg-[#23262E] hover:bg-[#2F333D] border border-white/[0.09] text-zinc-300 hover:text-white flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const name = visitName.trim();
              if (!name) return;
              onVisitPlayer(name === selfPlayerName ? selfPlayerName : name);
              setVisitName('');
            }}
            className="rounded-2xl border border-white/10 bg-[#0B1117] p-3.5 space-y-2.5"
          >
            <label htmlFor="visit-player-name" className="block text-xs font-extrabold text-white">
              زيارة ملف لاعب بالاسم
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="visit-player-name"
                  type="text"
                  value={visitName}
                  onChange={(event) => setVisitName(event.target.value)}
                  placeholder="اكتب اسم اللاعب أو معرّفه"
                  className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#131B24] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:border-[#D99B26]/60"
                />
              </div>
              <button
                type="submit"
                disabled={!visitName.trim()}
                className="pro-gold-btn h-10 px-4 rounded-xl text-xs font-extrabold disabled:opacity-45"
              >
                زيارة الملف
              </button>
            </div>
          </form>

          <section className="rounded-2xl border border-[#F3CB6E]/30 bg-gradient-to-br from-[#2B200B]/80 via-[#131B24] to-[#0B1117] p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-br from-[#F3CB6E] via-[#D9A441] to-[#8C6214] shrink-0">
                <div className="w-full h-full rounded-full bg-[#111215] overflow-hidden flex items-center justify-center text-[#F3CB6E]">
                  {isSelf && selfAvatarUrl ? (
                    <img
                      src={selfAvatarUrl}
                      alt={selfPlayerName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserCheck className="w-7 h-7" />
                  )}
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-extrabold text-white break-words">
                    {selectedName}
                  </h3>
                  {isFriend && !isSelf && (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                      <UserCheck className="w-3 h-3" />
                      صديق مضاف
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  {isSelf
                    ? 'هذا هو ملفك الشخصي في Alfa Games'
                    : selectedOnlinePlayer
                      ? statusLabel(selectedOnlinePlayer)
                      : isFriend
                        ? 'صديق مسجّل في قائمتك'
                        : 'لاعب في ساحة Alfa Games'}
                </p>
                {!isSelf && selectedOnlinePlayer && (
                  <p className="text-[11px] text-zinc-500 mt-1">
                    {selectedOnlinePlayer.clubName || 'نادي ألفا'}
                  </p>
                )}
              </div>
            </div>

            {isSelf ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3">
                  <Coins className="w-4 h-4 text-[#F3CB6E] mb-2" />
                  <p className="text-[10px] text-zinc-500">الرصيد</p>
                  <p className="text-sm font-extrabold text-[#F3CB6E] mt-0.5">
                    {formatNumber(selfTokens)} توكن
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3">
                  <Award className="w-4 h-4 text-[#F3CB6E] mb-2" />
                  <p className="text-[10px] text-zinc-500">المستوى</p>
                  <p className="text-sm font-extrabold text-white mt-0.5">
                    {toArabicDigits(selfLevel)} · {selfLevelTitle}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3">
                  <Swords className="w-4 h-4 text-emerald-400 mb-2" />
                  <p className="text-[10px] text-zinc-500">المباريات</p>
                  <p className="text-sm font-extrabold text-white mt-0.5">
                    {toArabicDigits(selfMatchesPlayed)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3">
                  <UserCheck className="w-4 h-4 text-sky-400 mb-2" />
                  <p className="text-[10px] text-zinc-500">الانتصارات</p>
                  <p className="text-sm font-extrabold text-white mt-0.5">
                    {toArabicDigits(selfWins)}
                  </p>
                </div>
              </div>
            ) : selectedOnlinePlayer ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mt-5">
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3">
                  <p className="text-[10px] text-zinc-500">ELO</p>
                  <p className="text-sm font-extrabold text-[#F3CB6E] mt-1 font-mono">
                    {toArabicDigits(selectedOnlinePlayer.elo)}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3">
                  <p className="text-[10px] text-zinc-500">التصنيف</p>
                  <p className="text-sm font-extrabold text-white mt-1">
                    {selectedOnlinePlayer.rankLabel}
                  </p>
                </div>
                <div className="rounded-xl bg-[#0B1117]/80 border border-white/10 p-3 sm:col-span-1">
                  <p className="text-[10px] text-zinc-500">الحالة</p>
                  <p className="text-xs font-bold text-emerald-300 mt-1 leading-relaxed">
                    {statusLabel(selectedOnlinePlayer)}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500 mt-5 leading-relaxed">
                الملف محفوظ باسم {selectedName}. يمكنك إضافة اللاعب إلى أصدقائك أو إرسال هدية منه.
              </p>
            )}

            {isSelf && selfBadges.length > 0 && (
              <div className="mt-5 pt-4 border-t border-white/10">
                <p className="text-xs font-extrabold text-zinc-300 mb-2.5 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#F3CB6E]" />
                  أوسمة الإنجازات
                </p>
                <div className="flex flex-wrap gap-2">
                  {selfBadges.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#D99B26]/10 border border-[#F3CB6E]/30 text-[#FDE68A] text-[11px] font-bold"
                    >
                      <Award className="w-3.5 h-3.5" />
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 mt-5 pt-4 border-t border-white/10">
              {isSelf ? (
                <>
                  <button
                    type="button"
                    onClick={onManageAccount}
                    className="pro-gold-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <Settings className="w-4 h-4" />
                    <span>إدارة الحساب</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFriends('friends')}
                    className="pro-emerald-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <Users className="w-4 h-4" />
                    <span>الأصدقاء والهدايا</span>
                  </button>
                </>
              ) : (
                <>
                  {!isFriend && (
                    <button
                      type="button"
                      data-testid="profile-add-friend"
                      onClick={() => onAddFriend(selectedName)}
                      className="pro-emerald-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>إضافة صديق</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="profile-send-gift"
                    onClick={() => onOpenFriends('gifts', selectedName)}
                    className="pro-gold-btn h-10 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <Gift className="w-4 h-4" />
                    <span>إهداء هدية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenFriends('friends', selectedName)}
                    className="h-10 px-4 rounded-xl bg-[#131B24] hover:bg-[#1A2430] border border-white/10 text-xs font-bold text-zinc-300 inline-flex items-center justify-center gap-2"
                  >
                    <Users className="w-4 h-4" />
                    <span>قائمة الأصدقاء</span>
                  </button>
                </>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#F3CB6E]" />
                زيارة ملف صديق
              </h3>
              <span className="text-[11px] text-zinc-500">
                {toArabicDigits(otherFriends.length)} صديق
              </span>
            </div>
            {otherFriends.length === 0 ? (
              <p className="rounded-xl bg-[#0B1117] border border-white/10 p-4 text-xs text-zinc-500 text-center">
                أضف أصدقاءك من نافذة الأصدقاء والهدايا لتتمكن من زيارة ملفاتهم.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {otherFriends.map((name) => {
                  const online = otherOnlinePlayers.find((player) => player.playerName === name);
                  return (
                    <button
                      type="button"
                      key={name}
                      onClick={() => onVisitPlayer(name)}
                      aria-label={`زيارة ملف ${name}`}
                      className="rounded-xl bg-[#1F2229] hover:bg-[#252A33] border border-white/10 hover:border-[#F3CB6E]/40 p-3 text-right flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-extrabold text-white truncate">{name}</span>
                        <span className="block text-[10px] text-zinc-500 mt-1">
                          {online ? statusLabel(online) : 'صديق مسجّل'}
                        </span>
                      </span>
                      <span className="text-[10px] font-bold text-[#F3CB6E] shrink-0">زيارة الملف</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-400" />
                اللاعبون المتصلون
              </h3>
              <span className="text-[11px] text-zinc-500">
                {toArabicDigits(otherOnlinePlayers.length)} متصل
              </span>
            </div>
            {otherOnlinePlayers.length === 0 ? (
              <p className="rounded-xl bg-[#0B1117] border border-white/10 p-4 text-xs text-zinc-500 text-center">
                لا يوجد لاعبون آخرون متصلون حالياً. يمكنك زيارة ملفات أصدقائك المسجلين أعلاه.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {otherOnlinePlayers.map((player) => (
                  <button
                    type="button"
                    key={player.clientId}
                    onClick={() => onVisitPlayer(player.playerName)}
                    aria-label={`زيارة ملف ${player.playerName}`}
                    className="rounded-xl bg-[#1F2229] hover:bg-[#252A33] border border-white/10 hover:border-[#F3CB6E]/40 p-3 text-right flex items-center justify-between gap-2 transition-colors"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-extrabold text-white truncate">
                        {player.playerName}
                      </span>
                      <span className="block text-[10px] text-zinc-500 mt-1 truncate">
                        {player.rankLabel} · ELO {toArabicDigits(player.elo)}
                      </span>
                    </span>
                    <span className="text-[10px] font-bold text-[#F3CB6E] shrink-0">زيارة الملف</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
