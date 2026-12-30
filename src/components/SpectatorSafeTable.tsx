import React from 'react';
import { Check, Crown, Eye, ShieldCheck, UserPlus, Users } from 'lucide-react';
import { LiveOnlineRoom } from '../types/competitive';
import { GameMeta } from '../types/game';
import { sound } from '../utils/sound';
import { toArabicDigits } from '../utils/storage';
import { PlayingCard } from '../games/cards/PlayingCard';

interface SpectatorSafeTableProps {
  game: GameMeta;
  liveRoom: LiveOnlineRoom | null;
  selfClientId?: string;
  friendNames?: string[];
  onAddFriend?: (name: string) => void;
  onOpenPlayerProfile?: (name: string) => void;
}

const MaskedCardBackStack: React.FC<{ count: number }> = ({ count }) => {
  const shown = Math.max(3, Math.min(5, count));
  const half = (shown - 1) / 2;
  return (
    <div className="flex items-end justify-center pt-0.5" aria-label="أوراق مخفية">
      {Array.from({ length: shown }).map((_, idx) => {
        const offset = idx - half;
        const rot = Number((-offset * 5).toFixed(1));
        const arcY = Math.round(Math.abs(offset) * Math.abs(offset) * 1.4);
        return (
          <div
            key={idx}
            style={{
              marginInlineStart: idx === 0 ? 0 : '-18px',
              transform: `translateY(${arcY}px) rotate(${rot}deg)`,
              transformOrigin: 'bottom center',
              zIndex: idx + 1,
            }}
            className="shrink-0 drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          >
            <PlayingCard faceDown size="sm" />
          </div>
        );
      })}
    </div>
  );
};

export const SpectatorSafeTable: React.FC<SpectatorSafeTableProps> = ({
  game,
  liveRoom,
  selfClientId = '',
  friendNames = [],
  onAddFriend,
  onOpenPlayerProfile,
}) => {
  const seats = liveRoom?.seats ?? [];
  const fallbackSeats =
    seats.length > 0
      ? seats
      : [
          { clientId: 's1', name: 'اللاعب ١', team: 'A' as const, elo: 1200, score: 0, isHost: true },
          { clientId: 's2', name: 'اللاعب ٢', team: 'B' as const, elo: 1180, score: 0, isHost: false },
          { clientId: 's3', name: 'اللاعب ٣', team: 'A' as const, elo: 1210, score: 0, isHost: false },
          { clientId: 's4', name: 'اللاعب ٤', team: 'B' as const, elo: 1195, score: 0, isHost: false },
        ];

  const recentFeed = liveRoom?.chat.slice(-4) ?? [];
  const seatPositions = [
    'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2',
    'right-0 top-1/2 translate-x-1/2 -translate-y-1/2',
    'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2',
    'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2',
  ];

  return (
    <div className="bg-[#18191D] border border-white/[0.08] rounded-none md:rounded-2xl p-4 sm:p-6 min-h-[480px] sm:min-h-[560px] flex flex-col justify-between gap-5 relative overflow-hidden">
      {/* Calm Matte Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pro-panel-recessed rounded-xl px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-white font-extrabold">
          <Eye className="w-4 h-4 text-[#F3CB6E] shrink-0" />
          <span>مشاهدة مباشرة: {game.title}</span>
          {liveRoom && <span className="font-mono text-zinc-400">#{liveRoom.code}</span>}
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>الأوراق مخفية لحماية نزاهة اللعب</span>
        </div>
      </div>

      {/* Centered Brushed-Chrome Bevelled Emerald Felt Table with Straddling Avatars */}
      <div className="flex items-center justify-center py-10 sm:py-12 px-10 sm:px-20">
        <div className="relative w-full max-w-[460px]">
          <div className="pro-table-bevel w-full">
            <div className="pro-table-bevel-inner felt-surface min-h-[240px] sm:min-h-[270px] flex flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="pro-panel-recessed rounded-xl px-6 py-3 border border-white/15">
                <p className="font-display text-sm sm:text-base font-extrabold text-white">
                  {game.title}
                </p>
                <p className="text-[11px] text-[#F7DC8B] font-mono tabular-nums mt-0.5">
                  المشاهدون: {toArabicDigits(liveRoom?.spectators.length ?? 1)}
                </p>
              </div>
              <MaskedCardBackStack count={4} />
            </div>
          </div>

          {fallbackSeats.slice(0, 4).map((p, idx) => {
            const isMe = p.clientId === selfClientId;
            const isFriend = friendNames.includes(p.name);
            return (
              <div
                key={p.clientId}
                className={`absolute ${seatPositions[idx]} flex flex-col items-center z-10`}
              >
                <div
                  className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full p-[2px] shadow-[0_10px_22px_rgba(0,0,0,0.68)] ${
                    p.team === 'A'
                      ? 'bg-gradient-to-br from-emerald-300 via-emerald-500 to-emerald-800'
                      : 'bg-gradient-to-br from-[#FCE7A2] via-[#D9A441] to-[#8C5F12]'
                  }`}
                >
                  <div className="w-full h-full rounded-full bg-[#15171C] flex items-center justify-center">
                    <span className="font-display text-base font-extrabold text-white">
                      {p.name.trim().slice(0, 1)}
                    </span>
                  </div>
                  {p.isHost && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[#18984C] border border-white/80 flex items-center justify-center">
                      <Crown className="w-3 h-3 text-white" />
                    </span>
                  )}
                </div>

                <div className="pro-seat-capsule mt-1 px-2.5 py-0.5 rounded-full flex items-center gap-1.5 whitespace-nowrap">
                  {onOpenPlayerProfile ? (
                    <button
                      type="button"
                      data-testid="spectator-player-profile"
                      data-player-name={p.name}
                      onClick={() => onOpenPlayerProfile(p.name)}
                      title={`عرض ملف ${p.name}`}
                      className="text-[10px] sm:text-[11px] font-bold text-white max-w-[82px] truncate hover:text-[#F3CB6E] hover:underline"
                    >
                      {p.name}
                    </button>
                  ) : (
                    <span className="text-[10px] sm:text-[11px] font-bold text-white max-w-[82px] truncate">
                      {p.name}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-[#F7DC8B] tabular-nums">
                    {toArabicDigits(p.score)}
                  </span>
                  {!isMe && onAddFriend && (
                    <button
                      type="button"
                      disabled={isFriend}
                      title={isFriend ? 'صديق' : 'إضافة صديق'}
                      onClick={() => {
                        sound.click();
                        onAddFriend(p.name);
                      }}
                      className={
                        isFriend
                          ? 'text-emerald-400 cursor-default'
                          : 'text-emerald-300 hover:text-white'
                      }
                    >
                      {isFriend ? <Check className="w-3 h-3" /> : <UserPlus className="w-3 h-3" />}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quiet Bottom Event Strip */}
      <div className="pro-panel-recessed rounded-xl px-4 py-2.5 space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-[#F3CB6E] inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>مجريات الطاولة العامة</span>
          </span>
          <span className="text-zinc-400">بث مباشر بدون كشف الأوراق</span>
        </div>
        {recentFeed.length === 0 ? (
          <p className="text-[11px] text-zinc-400 text-center py-1">
            بانتظار بدء التحركات المباشرة على الطاولة...
          </p>
        ) : (
          <div className="space-y-1 max-h-20 overflow-y-auto text-[11px]">
            {recentFeed.map((msg) => (
              <p key={msg.id} className="text-zinc-200">
                {msg.kind !== 'system' && (
                  <strong className="text-[#F3CB6E] ml-1">{msg.senderName}:</strong>
                )}
                <span>{msg.text}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
