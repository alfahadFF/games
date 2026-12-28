import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Lock,
  Music,
  Pause,
  Play,
  Square,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LiveOnlineRoom } from '../types/competitive';
import { toArabicDigits } from '../utils/storage';

const MAX_AUDIO_FILE_BYTES = 15 * 1024 * 1024;

function formatTrackTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '٠٠:٠٠';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return `${toArabicDigits(mm)}:${toArabicDigits(ss)}`;
}

function cleanAudioFileName(fileName: string): string {
  const withoutExt = fileName.replace(/\.[^/.]+$/, '').trim();
  return (withoutExt || fileName || 'أغنية من الجهاز').slice(0, 60);
}

interface LocalTableTrack {
  url: string;
  title: string;
  ownerName: string;
  isPlaying: boolean;
}

interface TableMusicPlayerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  liveRoom: LiveOnlineRoom | null;
  asSpectator: boolean;
  selfClientId: string;
  selfPlayerName: string;
  globalMuted: boolean;
  onToggleRoomMusic?: (roomCode: string, isPlaying: boolean, positionSec?: number) => void;
  onStopRoomMusic?: (roomCode: string) => void;
  onPlaybackActiveChange?: (isPlaying: boolean) => void;
}

export const TableMusicPlayer: React.FC<TableMusicPlayerProps> = ({
  open,
  onOpenChange,
  liveRoom,
  asSpectator,
  selfClientId,
  selfPlayerName,
  globalMuted,
  onToggleRoomMusic,
  onStopRoomMusic,
  onPlaybackActiveChange,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const localUrlRef = useRef<string | null>(null);

  const [localTrack, setLocalTrack] = useState<LocalTableTrack | null>(null);
  const [listenerVolume, setListenerVolume] = useState<number>(0.7);
  const [listenerMuted, setListenerMuted] = useState<boolean>(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number>(0);
  const [durationSec, setDurationSec] = useState<number>(0);
  const [uploading, setUploading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);

  const remoteDj = liveRoom?.musicDj ?? null;
  const isOnline = Boolean(liveRoom);
  const isRemoteOwner = Boolean(remoteDj && remoteDj.ownerId === selfClientId);
  const isLockedByOther = Boolean(remoteDj && remoteDj.ownerId !== selfClientId);

  const activeTrackTitle = isOnline
    ? remoteDj?.trackTitle ?? null
    : localTrack?.title ?? null;

  const activeOwnerName = isOnline
    ? remoteDj?.ownerName ?? null
    : localTrack?.ownerName ?? null;

  const isActuallyPlaying = isOnline
    ? Boolean(remoteDj?.isPlaying)
    : Boolean(localTrack?.isPlaying);

  const canPickSong = isOnline ? !asSpectator && !isLockedByOther : true;
  const canControlPlayback = isOnline ? !asSpectator && isRemoteOwner : Boolean(localTrack);

  // Inform parent GameStage so built-in table ambience yields while a custom song is playing
  useEffect(() => {
    const activeForListener =
      isActuallyPlaying && !globalMuted && !listenerMuted && !autoplayBlocked;
    onPlaybackActiveChange?.(activeForListener);
  }, [isActuallyPlaying, globalMuted, listenerMuted, autoplayBlocked, onPlaybackActiveChange]);

  // Revoke any local ObjectURL on unmount or when switching into an online room
  useEffect(() => {
    if (isOnline && localUrlRef.current) {
      URL.revokeObjectURL(localUrlRef.current);
      localUrlRef.current = null;
      setLocalTrack(null);
    }
  }, [isOnline]);

  useEffect(() => {
    return () => {
      onPlaybackActiveChange?.(false);
      if (localUrlRef.current) {
        URL.revokeObjectURL(localUrlRef.current);
        localUrlRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }
    };
  }, [onPlaybackActiveChange]);

  // Close popover on outside click
  useEffect(() => {
    if (!open) return;
    const handleOutside = (ev: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(ev.target as Node)) {
        onOpenChange(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open, onOpenChange]);

  // Keep element volume & mute synced with global mute + listener's own slider
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = Math.max(0, Math.min(1, listenerVolume));
    el.muted = globalMuted || listenerMuted;
  }, [listenerVolume, listenerMuted, globalMuted]);

  // Sync HTMLAudioElement source and play state cleanly for online room & local mode
  const lastLoadedSrcRef = useRef<string>('');
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const nextSrc = isOnline
      ? remoteDj && liveRoom
        ? `/api/rooms/${encodeURIComponent(liveRoom.code)}/music/${encodeURIComponent(remoteDj.trackId)}`
        : ''
      : localTrack?.url ?? '';

    if (!nextSrc) {
      if (lastLoadedSrcRef.current) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        lastLoadedSrcRef.current = '';
      }
      setCurrentTimeSec(0);
      setDurationSec(0);
      setAutoplayBlocked(false);
      return;
    }

    if (lastLoadedSrcRef.current !== nextSrc) {
      lastLoadedSrcRef.current = nextSrc;
      el.src = nextSrc;
      el.load();
      setCurrentTimeSec(0);
      setAutoplayBlocked(false);
    }

    if (isOnline && remoteDj) {
      const elapsedSinceUpdate = remoteDj.isPlaying
        ? Math.max(0, (Date.now() - remoteDj.updatedAt) / 1000)
        : 0;
      const targetPos = remoteDj.positionSec + elapsedSinceUpdate;
      if (
        Number.isFinite(targetPos) &&
        Math.abs((el.currentTime || 0) - targetPos) > 1.8 &&
        (!el.duration || targetPos < el.duration)
      ) {
        try {
          el.currentTime = targetPos;
        } catch {
          // Ignore until metadata loads
        }
      }
    }

    if (isActuallyPlaying) {
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise
          .then(() => {
            setAutoplayBlocked(false);
          })
          .catch(() => {
            setAutoplayBlocked(true);
          });
      }
    } else {
      el.pause();
    }
  }, [isOnline, liveRoom, remoteDj, localTrack, isActuallyPlaying]);

  const handleFileSelected = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;

      setErrorMsg(null);
      if (file.size > MAX_AUDIO_FILE_BYTES) {
        setErrorMsg('حجم الملف يتجاوز ١٥ ميجابايت — يرجى اختيار أغنية أصغر.');
        return;
      }

      if (!canPickSong) {
        setErrorMsg(
          isLockedByOther && remoteDj
            ? `التحكم محجوز للاعب ${remoteDj.ownerName} حالياً (لاعب واحد فقط).`
            : 'تشغيل الأغاني متاح للاعبين الجالسين فقط.'
        );
        return;
      }

      const title = cleanAudioFileName(file.name);

      if (isOnline && liveRoom) {
        setUploading(true);
        try {
          const res = await fetch(`/api/rooms/${encodeURIComponent(liveRoom.code)}/music`, {
            method: 'POST',
            headers: {
              'Content-Type': file.type || 'application/octet-stream',
              'x-client-id': selfClientId,
              'x-track-title': encodeURIComponent(title),
            },
            body: file,
          });
          const data = (await res.json().catch(() => null)) as
            | { ok?: boolean; error?: string }
            | null;
          if (!res.ok || !data?.ok) {
            setErrorMsg(data?.error || 'تعذر رفع الأغنية على الطاولة.');
          } else {
            setAutoplayBlocked(false);
          }
        } catch {
          setErrorMsg('تعذر الاتصال بالخادم لرفع الأغنية.');
        } finally {
          setUploading(false);
        }
        return;
      }

      // Local / bots table: strictly self holds the sole music controller slot
      if (localUrlRef.current) {
        URL.revokeObjectURL(localUrlRef.current);
      }
      const objUrl = URL.createObjectURL(file);
      localUrlRef.current = objUrl;
      setAutoplayBlocked(false);
      setLocalTrack({
        url: objUrl,
        title,
        ownerName: selfPlayerName || 'أنت',
        isPlaying: true,
      });
    },
    [canPickSong, isLockedByOther, remoteDj, isOnline, liveRoom, selfClientId, selfPlayerName]
  );

  const handleTogglePlayPause = useCallback(() => {
    const el = audioRef.current;
    const pos = el?.currentTime ?? 0;

    if (isOnline && liveRoom && remoteDj) {
      if (!isRemoteOwner) return;
      onToggleRoomMusic?.(liveRoom.code, !remoteDj.isPlaying, pos);
      return;
    }

    if (localTrack) {
      setLocalTrack((prev) => (prev ? { ...prev, isPlaying: !prev.isPlaying } : prev));
    }
  }, [isOnline, liveRoom, remoteDj, isRemoteOwner, onToggleRoomMusic, localTrack]);

  const handleStopAndRelease = useCallback(() => {
    setErrorMsg(null);
    setAutoplayBlocked(false);

    if (isOnline && liveRoom) {
      if (!isRemoteOwner) return;
      onStopRoomMusic?.(liveRoom.code);
      return;
    }

    if (localUrlRef.current) {
      URL.revokeObjectURL(localUrlRef.current);
      localUrlRef.current = null;
    }
    setLocalTrack(null);
    setCurrentTimeSec(0);
    setDurationSec(0);
  }, [isOnline, liveRoom, isRemoteOwner, onStopRoomMusic]);

  const handleSeek = useCallback(
    (nextPos: number) => {
      const el = audioRef.current;
      if (!el || !canControlPlayback) return;
      el.currentTime = nextPos;
      setCurrentTimeSec(nextPos);
      if (isOnline && liveRoom && remoteDj && isRemoteOwner) {
        onToggleRoomMusic?.(liveRoom.code, remoteDj.isPlaying, nextPos);
      }
    },
    [canControlPlayback, isOnline, liveRoom, remoteDj, isRemoteOwner, onToggleRoomMusic]
  );

  const handleManualUnlockListen = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    el.play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => setAutoplayBlocked(true));
  }, []);

  return (
    <div
      ref={popoverRef}
      onPointerDown={(e) => e.stopPropagation()}
      className="relative flex flex-col items-start gap-2"
    >
      <audio
        ref={audioRef}
        preload="auto"
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTimeSec(audioRef.current.currentTime || 0);
          }
        }}
        onLoadedMetadata={() => {
          if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
            setDurationSec(audioRef.current.duration);
          }
        }}
        onEnded={() => {
          if (isOnline && liveRoom && isRemoteOwner) {
            onStopRoomMusic?.(liveRoom.code);
          } else if (!isOnline) {
            setLocalTrack((prev) => (prev ? { ...prev, isPlaying: false } : prev));
          }
        }}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac,.opus"
        onChange={handleFileSelected}
        className="hidden"
      />

      {open && (
        <div
          role="dialog"
          aria-label="أغنية الطاولة من الجهاز"
          className="w-[310px] max-w-[calc(100vw-1.5rem)] bg-[#0B1117]/95 backdrop-blur-md border border-white/15 rounded-2xl p-3.5 shadow-2xl space-y-3 animate-[card-pop_0.18s_cubic-bezier(0.16,1,0.3,1)]"
        >
          {/* Header with clear Single-Player Lock Rule */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Music className="w-4 h-4 text-[#E9AE3B] shrink-0" />
                <h3 className="text-xs font-extrabold text-white truncate">
                  موسيقى الطاولة من الجهاز
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                حصراً لاعب واحد فقط يتحكم بالأغنية على الطاولة
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="إغلاق نافذة الأغنية"
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Lock / Active DJ Status Strip */}
          {activeTrackTitle ? (
            <div
              className={`rounded-xl border p-2.5 space-y-2 ${
                isLockedByOther
                  ? 'bg-amber-950/35 border-[#D99B26]/40'
                  : 'bg-[#131B24] border-emerald-500/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-white truncate">
                    {activeTrackTitle}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    المتحكم الوحيد: <span className="text-[#FDE68A] font-bold">{activeOwnerName}</span>
                  </p>
                </div>
                {isLockedByOther && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#D99B26]/15 border border-[#D99B26]/40 text-[10px] font-extrabold text-[#FDE68A] whitespace-nowrap shrink-0">
                    <Lock className="w-3 h-3" />
                    <span>مقفل للغير</span>
                  </span>
                )}
              </div>

              {/* Playback Timeline (seekable for sole DJ, read-only indicator for listeners) */}
              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={durationSec > 0 ? durationSec : 100}
                  step={0.5}
                  value={Math.min(currentTimeSec, durationSec > 0 ? durationSec : 100)}
                  disabled={!canControlPlayback || durationSec <= 0}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  aria-label="تقدم الأغنية"
                  className="w-full accent-[#D99B26] h-1.5 cursor-pointer disabled:cursor-default disabled:opacity-70"
                />
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                  <span>{formatTrackTime(currentTimeSec)}</span>
                  <span>{isActuallyPlaying ? 'يعمل الآن' : 'متوقف مؤقتاً'}</span>
                  <span>{formatTrackTime(durationSec)}</span>
                </div>
              </div>

              {/* Controls */}
              {canControlPlayback ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#D99B26] hover:bg-[#E9AE3B] text-[#0B1117] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {isActuallyPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>إيقاف مؤقت</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>تشغيل</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleStopAndRelease}
                    title="إيقاف الأغنية وإتاحة الدور للاعب آخر"
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>إيقاف وإتاحة</span>
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-amber-200/90 leading-snug">
                  لا يمكن تشغيل أغنية أخرى الآن حتى ينهي {activeOwnerName} التشغيل.
                </p>
              )}

              {autoplayBlocked && isActuallyPlaying && (
                <button
                  type="button"
                  onClick={handleManualUnlockListen}
                  className="w-full min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/45 text-emerald-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>اضغط للاستماع لأغنية {activeOwnerName}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-[#131B24] border border-white/8 p-2.5 text-[11px] text-slate-300">
              {asSpectator
                ? 'أنت تشاهد الطاولة حالياً — يمكن لأحد اللاعبين الجالسين فقط اختيار أغنية.'
                : 'لا توجد أغنية قيد التشغيل حالياً — أول لاعب يختار أغنية يتحكم بها حصراً.'}
            </div>
          )}

          {/* Device Picker Button */}
          <button
            type="button"
            disabled={!canPickSong || uploading}
            onClick={() => fileInputRef.current?.click()}
            className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors ${
              !canPickSong || uploading
                ? 'bg-[#131B24]/60 border-white/10 text-slate-500 cursor-not-allowed'
                : 'bg-[#131B24] hover:bg-[#1A2430] border-[#D99B26]/50 text-[#FDE68A]'
            }`}
          >
            {isLockedByOther || asSpectator ? (
              <>
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  {asSpectator
                    ? 'متاح للاعبين فقط'
                    : `مقفل — ${remoteDj?.ownerName} يشغّل الآن`}
                </span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 shrink-0" />
                <span>
                  {uploading
                    ? 'جارٍ رفع الأغنية...'
                    : activeTrackTitle
                      ? 'تغيير الأغنية من الجهاز'
                      : 'اختر أغنية من الجهاز'}
                </span>
              </>
            )}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg bg-rose-950/60 border border-rose-500/40 px-2.5 py-1.5 text-[11px] font-bold text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {/* Local Listener Volume (never interrupts or steals DJ lock) */}
          <div className="pt-2 border-t border-white/10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setListenerMuted((m) => !m)}
              aria-label={listenerMuted ? 'إلغاء كتم الأغنية لدي' : 'كتم الأغنية لدي'}
              className="p-1.5 rounded-lg bg-[#131B24] border border-white/10 text-slate-300 hover:text-white shrink-0"
            >
              {listenerMuted || globalMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-300" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#E9AE3B]" />
              )}
            </button>
            <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">
              صوتك:
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={listenerVolume}
              onChange={(e) => {
                setListenerVolume(Number(e.target.value));
                if (listenerMuted && Number(e.target.value) > 0) setListenerMuted(false);
              }}
              aria-label="مستوى صوت الأغنية المحلي"
              className="flex-1 accent-[#D99B26] h-1.5 cursor-pointer"
            />
            <span className="text-[10px] font-mono tabular-nums text-slate-400 w-8 text-left shrink-0">
              {toArabicDigits(Math.round((listenerMuted ? 0 : listenerVolume) * 100))}٪
            </span>
          </div>
        </div>
      )}

      {/* Floating Corner Trigger Button */}
      <button
        type="button"
        onClick={() => onOpenChange(!open)}
        title={
          activeTrackTitle
            ? `أغنية الطاولة: ${activeTrackTitle} (${activeOwnerName})`
            : 'تشغيل أغنية من الجهاز (لاعب واحد فقط)'
        }
        aria-label={
          activeTrackTitle
            ? `أغنية الطاولة: ${activeTrackTitle}`
            : 'تشغيل أغنية من الجهاز'
        }
        className={`w-10 h-10 rounded-full border flex items-center justify-center shadow-lg transition-all active:scale-95 ${
          isActuallyPlaying
            ? 'bg-[#0B1117]/95 border-emerald-400/75 text-emerald-300 ring-2 ring-emerald-500/30 opacity-100'
            : activeTrackTitle || open
              ? 'bg-[#131B24] border-[#D99B26]/70 text-[#E9AE3B] opacity-100'
              : 'bg-[#0B1117]/75 hover:bg-[#131B24] border-white/15 text-slate-300 opacity-75 hover:opacity-100'
        }`}
      >
        <Music className={`w-4 h-4 ${isActuallyPlaying ? 'animate-pulse text-emerald-300' : ''}`} />
      </button>
    </div>
  );
};
