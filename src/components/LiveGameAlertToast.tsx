import React, { useEffect, useState } from 'react';
import { BellRing, Clock, Eye, Play, Radio, Users, X } from 'lucide-react';
import { LiveGameAlert } from '../types/competitive';
import {
  getAudioStudioProSettings,
  playAlertTone,
  subscribeLiveGameAlertPreview,
} from '../utils/audioStudioPro';
import { toArabicDigits } from '../utils/storage';

interface LiveGameAlertToastProps {
  alerts: LiveGameAlert[];
  onDismiss: (id: string) => void;
  onJoinOrWatchRoom: (roomCode: string, kind: LiveGameAlert['kind']) => void;
  onOpenRoomsTab: () => void;
}

/**
 * Floating real-time alert when another room opens, a match begins,
 * or a club table is about to start. Strictly silent unless the user
 * opted into `alertTones.enabled` in the Audio Control Panel.
 */
export const LiveGameAlertToast: React.FC<LiveGameAlertToastProps> = ({
  alerts,
  onDismiss,
  onJoinOrWatchRoom,
  onOpenRoomsTab,
}) => {
  const [previewAlert, setPreviewAlert] = useState<LiveGameAlert | null>(null);
  const [popupEnabled, setPopupEnabled] = useState(
    () => getAudioStudioProSettings().alertTones.notificationsPopupEnabled
  );

  useEffect(() => {
    const unsub = subscribeLiveGameAlertPreview(() => {
      setPopupEnabled(true);
      setPreviewAlert({
        id: `preview_${Date.now()}`,
        kind: 'room_opening',
        gameId: 'baloot',
        roomCode: 'ON-4082',
        clubName: 'نادي فرسان ألفا',
        hostName: 'مشعل العتيبي',
        title: 'طاولة بلوت حماسية (معاينة)',
        subtitle: 'ستبدأ اللعبة خلال دقيقة في نادي فرسان ألفا — انضم قبل امتلاء المقاعد.',
        seatsFilled: 2,
        maxPlayers: 4,
        startsInSec: 60,
        createdAt: Date.now(),
        isPreview: true,
      });
    });
    return unsub;
  }, []);

  // Play optional custom alert tone when a new live server alert arrives
  const latestAlertId = alerts[0]?.id;
  useEffect(() => {
    if (!latestAlertId) return;
    const settings = getAudioStudioProSettings().alertTones;
    setPopupEnabled(settings.notificationsPopupEnabled);
    if (settings.enabled) {
      playAlertTone('otherGameAlert');
    }
  }, [latestAlertId]);

  const activeAlert = previewAlert ?? (popupEnabled ? alerts[0] ?? null : null);
  if (!activeAlert) return null;

  const isStartingSoon = activeAlert.kind === 'room_opening' || activeAlert.kind === 'tournament_starting';
  const handleClose = () => {
    if (activeAlert.isPreview) {
      setPreviewAlert(null);
    } else {
      onDismiss(activeAlert.id);
    }
  };

  return (
    <div
      dir="rtl"
      role="status"
      aria-live="polite"
      className="fixed bottom-[74px] lg:bottom-4 right-4 left-4 sm:left-auto sm:w-[390px] z-[110] pointer-events-auto"
    >
      <div
        className={`rounded-2xl border backdrop-blur-xl p-3.5 text-white shadow-[0_18px_48px_rgba(0,0,0,0.68)] ${
          isStartingSoon
            ? 'border-sky-400/55 bg-gradient-to-l from-[#101C2C]/95 via-[#131822]/95 to-[#161B26]/95'
            : 'border-emerald-400/55 bg-gradient-to-l from-[#0F241D]/95 via-[#131822]/95 to-[#161B26]/95'
        }`}
      >
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                isStartingSoon
                  ? 'bg-sky-500/20 border-sky-400/45 text-sky-300'
                  : 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
              }`}
            >
              {isStartingSoon ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <Radio className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div
                className={`text-[10px] font-extrabold ${
                  isStartingSoon ? 'text-sky-300' : 'text-emerald-300'
                }`}
              >
                {activeAlert.kind === 'room_opening'
                  ? 'طاولة جديدة ستبدأ قريباً'
                  : activeAlert.kind === 'tournament_starting'
                    ? 'بطولة نادي تقترب من البدء'
                    : 'لعبة بدأت الآن في غرفة أخرى'}
                {activeAlert.clubName ? ` · ${activeAlert.clubName}` : ''}
              </div>
              <div className="text-xs sm:text-sm font-black truncate">{activeAlert.title}</div>
              <p className="text-[11px] text-zinc-300 leading-snug">{activeAlert.subtitle}</p>
              <div className="flex items-center gap-3 pt-0.5 text-[10px] text-zinc-400 font-bold">
                {typeof activeAlert.seatsFilled === 'number' && typeof activeAlert.maxPlayers === 'number' && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-[#F3CB6E]" />
                    {toArabicDigits(activeAlert.seatsFilled)}/{toArabicDigits(activeAlert.maxPlayers)} لاعبين
                  </span>
                )}
                {typeof activeAlert.startsInSec === 'number' && (
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <Clock className="w-3 h-3" />
                    تبدأ خلال {toArabicDigits(activeAlert.startsInSec)} ث
                  </span>
                )}
                {activeAlert.roomCode && (
                  <span className="font-mono text-[#F3CB6E]">{activeAlert.roomCode}</span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق الإشعار"
            className="w-7 h-7 rounded-lg bg-white/8 hover:bg-white/15 flex items-center justify-center text-zinc-300 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const target = activeAlert;
              handleClose();
              if (target.isPreview) {
                onOpenRoomsTab();
              } else if (target.roomCode) {
                onJoinOrWatchRoom(target.roomCode, target.kind);
              } else {
                onOpenRoomsTab();
              }
            }}
            className="pro-gold-btn flex-1 h-8 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5"
          >
            {activeAlert.kind === 'game_started' ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>مشاهدة المباراة</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>انضمام للطاولة</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="h-8 px-3 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-zinc-200 text-[11px] font-bold"
          >
            إخفاء
          </button>
        </div>
      </div>
    </div>
  );
};
