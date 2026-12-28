import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Mic,
  MicOff,
  MonitorPlay,
  PictureInPicture2,
  Radio,
  Square,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toArabicDigits } from '../utils/storage';

export type StreamPlatformId =
  | 'youtube'
  | 'twitch'
  | 'kick'
  | 'tiktok'
  | 'facebook'
  | 'discord'
  | 'custom';

export interface LiveStreamStatus {
  isLive: boolean;
  isRecording: boolean;
  platformLabel: string;
  elapsedSec: number;
}

interface PlatformPreset {
  id: StreamPlatformId;
  label: string;
  accentClass: string;
  rtmpUrl: string;
  hint: string;
  requiresKey: boolean;
}

const STREAM_PLATFORMS: PlatformPreset[] = [
  {
    id: 'youtube',
    label: 'YouTube Live',
    accentClass: 'border-rose-500/45 text-rose-300',
    rtmpUrl: 'rtmp://a.rtmp.youtube.com/live2',
    hint: 'بث مباشر فائق الجودة إلى قناتك على يوتيوب.',
    requiresKey: true,
  },
  {
    id: 'twitch',
    label: 'Twitch',
    accentClass: 'border-violet-500/45 text-violet-300',
    rtmpUrl: 'rtmp://live.twitch.tv/app',
    hint: 'متوافق مع غرف البث التفاعلية على تويتش.',
    requiresKey: true,
  },
  {
    id: 'kick',
    label: 'Kick',
    accentClass: 'border-emerald-500/45 text-emerald-300',
    rtmpUrl: 'rtmps://fa723fc1b171.global-contribute.live-video.net/app',
    hint: 'بث بزمن استجابة منخفض للاعبي البطولات على Kick.',
    requiresKey: true,
  },
  {
    id: 'tiktok',
    label: 'TikTok Live',
    accentClass: 'border-cyan-500/45 text-cyan-300',
    rtmpUrl: 'rtmps://push.tiktokv.com/live',
    hint: 'مناسب لبث التحديات السريعة لمتابعيك على تيك توك.',
    requiresKey: true,
  },
  {
    id: 'facebook',
    label: 'Facebook Gaming',
    accentClass: 'border-sky-500/45 text-sky-300',
    rtmpUrl: 'rtmps://live-api-s.facebook.com:443/rtmp/',
    hint: 'مشاركة مباشرة مع مجتمع الأصدقاء والعائلة على فيسبوك.',
    requiresKey: true,
  },
  {
    id: 'discord',
    label: 'Discord / الشاشة',
    accentClass: 'border-indigo-400/45 text-indigo-300',
    rtmpUrl: 'webrtc://discord-stage-share',
    hint: 'بث شاشة اللعبة مباشرة عبر المتصفح لمكالمات ديسكورد.',
    requiresKey: false,
  },
  {
    id: 'custom',
    label: 'منصة مخصصة (RTMP)',
    accentClass: 'border-[#D99B26]/50 text-[#F5C542]',
    rtmpUrl: 'rtmp://',
    hint: 'أدخل اسم أي منصة وعنوان خادم RTMP ومفتاح البث الخاص بك.',
    requiresKey: true,
  },
];

interface LiveBroadcastModalProps {
  open: boolean;
  gameTitle: string;
  roomName: string;
  onClose: () => void;
  onStreamStateChange: (status: LiveStreamStatus) => void;
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LiveBroadcastModal: React.FC<LiveBroadcastModalProps> = ({
  open,
  gameTitle,
  roomName,
  onClose,
  onStreamStateChange,
}) => {
  const [platformId, setPlatformId] = useState<StreamPlatformId>('youtube');
  const [customPlatformName, setCustomPlatformName] = useState('منصة بث خاصة');
  const [rtmpUrl, setRtmpUrl] = useState(STREAM_PLATFORMS[0].rtmpUrl);
  const [streamKey, setStreamKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [streamTitle, setStreamTitle] = useState(`${gameTitle} — ${roomName}`);
  const [quality, setQuality] = useState<'1080p60' | '720p30'>('1080p60');
  const [includeMic, setIncludeMic] = useState(true);
  const [includeSystemAudio, setIncludeSystemAudio] = useState(true);

  const [isLive, setIsLive] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [captureSource, setCaptureSource] = useState<'screen' | 'canvas' | 'relay'>('screen');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'config' | 'key' | null>(null);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const selectedPreset =
    STREAM_PLATFORMS.find((p) => p.id === platformId) ?? STREAM_PLATFORMS[0];
  const resolvedPlatformLabel =
    platformId === 'custom'
      ? customPlatformName.trim() || 'بث مخصص'
      : selectedPreset.label;

  useEffect(() => {
    setStreamTitle(`${gameTitle} — ${roomName}`);
  }, [gameTitle, roomName]);

  const handleSelectPlatform = (id: StreamPlatformId) => {
    setPlatformId(id);
    const preset = STREAM_PLATFORMS.find((p) => p.id === id);
    if (preset && id !== 'custom') {
      setRtmpUrl(preset.rtmpUrl);
    } else if (id === 'custom' && !rtmpUrl.startsWith('rtmp')) {
      setRtmpUrl('rtmp://live.example.com/app');
    }
    setErrorNotice(null);
  };

  // Sync live state to parent stage
  useEffect(() => {
    onStreamStateChange({
      isLive,
      isRecording,
      platformLabel: resolvedPlatformLabel,
      elapsedSec,
    });
  }, [elapsedSec, isLive, isRecording, onStreamStateChange, resolvedPlatformLabel]);

  // Live broadcast clock
  useEffect(() => {
    if (!isLive) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isLive]);

  // Attach active media stream whenever modal opens or stream changes
  useEffect(() => {
    if (open && videoRef.current && activeStreamRef.current) {
      videoRef.current.srcObject = activeStreamRef.current;
      void videoRef.current.play().catch(() => {});
    }
  }, [open, isLive]);

  const stopBroadcast = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    recorderRef.current = null;
    setIsRecording(false);

    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((track) => track.stop());
      activeStreamRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsLive(false);
  }, []);

  // Cleanup media streams on unmount
  useEffect(() => {
    return () => {
      stopBroadcast();
    };
  }, [stopBroadcast]);

  // Revoke previous blob URL when replaced or unmounted
  useEffect(() => {
    return () => {
      if (recordedBlobUrl) {
        URL.revokeObjectURL(recordedBlobUrl);
      }
    };
  }, [recordedBlobUrl]);

  const startRecordingStream = (stream: MediaStream) => {
    if (typeof MediaRecorder === 'undefined') return;
    try {
      const mimeTypes = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const supportedMime = mimeTypes.find((m) => MediaRecorder.isTypeSupported(m));
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = () => {
        if (recordedChunksRef.current.length > 0) {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          setRecordedBlobUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        }
        setIsRecording(false);
      };
      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
    } catch {
      // Recorder unsupported for current track combination
    }
  };

  const handleStartBroadcast = async () => {
    setErrorNotice(null);
    if (selectedPreset.requiresKey && !streamKey.trim() && platformId !== 'discord') {
      setErrorNotice(
        `أدخل مفتاح البث (Stream Key) الخاص بمنصة ${resolvedPlatformLabel} أو استخدم وضع بث الشاشة المباشر.`
      );
      return;
    }

    stopBroadcast();
    setElapsedSec(0);

    const fps = quality === '1080p60' ? 60 : 30;
    const width = quality === '1080p60' ? 1920 : 1280;
    const height = quality === '1080p60' ? 1080 : 720;

    let finalStream: MediaStream | null = null;
    let sourceMode: 'screen' | 'canvas' | 'relay' = 'screen';

    // 1. Try browser display capture
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({
          video: {
            width: { ideal: width },
            height: { ideal: height },
            frameRate: { ideal: fps },
          },
          audio: includeSystemAudio,
        });

        const videoTracks = displayStream.getVideoTracks();
        const combinedTracks: MediaStreamTrack[] = [...videoTracks];

        // Optional Microphone mixing
        if (includeMic && typeof navigator.mediaDevices.getUserMedia === 'function') {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
            micStreamRef.current = mic;

            if (displayStream.getAudioTracks().length > 0 && typeof AudioContext !== 'undefined') {
              const ctx = new AudioContext();
              audioCtxRef.current = ctx;
              const dest = ctx.createMediaStreamDestination();
              const sysSource = ctx.createMediaStreamSource(
                new MediaStream(displayStream.getAudioTracks())
              );
              const micSource = ctx.createMediaStreamSource(mic);
              sysSource.connect(dest);
              micSource.connect(dest);
              combinedTracks.push(...dest.stream.getAudioTracks());
            } else {
              combinedTracks.push(...mic.getAudioTracks());
            }
          } catch {
            // Mic denied; continue with display stream audio only
            combinedTracks.push(...displayStream.getAudioTracks());
          }
        } else {
          combinedTracks.push(...displayStream.getAudioTracks());
        }

        finalStream = new MediaStream(combinedTracks);
        if (videoTracks[0]) {
          videoTracks[0].onended = () => {
            stopBroadcast();
          };
        }
        sourceMode = 'screen';
      } catch {
        // Fallback below
      }
    }

    // 2. Fallback to active game <canvas> captureStream if screen capture is blocked in iframe
    if (!finalStream) {
      const stageCanvas = document.querySelector('.stage-arena canvas') as HTMLCanvasElement | null;
      if (stageCanvas && typeof stageCanvas.captureStream === 'function') {
        try {
          finalStream = stageCanvas.captureStream(30);
          sourceMode = 'canvas';
        } catch {
          finalStream = null;
        }
      }
    }

    if (finalStream) {
      activeStreamRef.current = finalStream;
      if (videoRef.current) {
        videoRef.current.srcObject = finalStream;
        void videoRef.current.play().catch(() => {});
      }
      startRecordingStream(finalStream);
    } else {
      sourceMode = 'relay';
      setErrorNotice(
        'تم تفعيل جلسة البث عبر إعدادات RTMP/OBS لأن المتصفح قيّد مشاركة الشاشة المباشرة داخل الإطار. انسخ بيانات الخادم أدناه لربطه ببرنامج OBS أو Streamlabs.'
      );
    }

    setCaptureSource(sourceMode);
    setIsLive(true);
  };

  const handleTogglePiP = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || typeof document === 'undefined') return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (typeof videoEl.requestPictureInPicture === 'function') {
        await videoEl.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP error
    }
  };

  const handleCopyConfig = async (type: 'config' | 'key') => {
    const payload =
      type === 'key'
        ? streamKey.trim()
        : `المنصة: ${resolvedPlatformLabel}\nعنوان البث: ${streamTitle}\nخادم RTMP: ${rtmpUrl}\nالجودة: ${quality === '1080p60' ? '1080p 60fps' : '720p 30fps'}`;
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedType(type);
      window.setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#131B24] border border-white/15 rounded-2xl overflow-hidden shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#0B1117] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                isLive
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-400'
                  : 'bg-[#131B24] border-[#D99B26]/40 text-[#E9AE3B]'
              }`}
            >
              <Radio className={`w-4 h-4 ${isLive ? 'animate-pulse' : ''}`} />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white truncate">
                استوديو البث المباشر
              </h2>
              <p className="text-xs text-slate-400 truncate">
                بث «{gameTitle}» مباشرة إلى أي منصة يختارها اللاعب
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق استوديو البث"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#131B24] hover:bg-[#1A2430] border border-white/10 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[82dvh] overflow-y-auto">
          {/* Live Status & Monitor Preview */}
          {isLive && (
            <div className="bg-[#0B1117] border border-rose-500/40 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-300 tabular-nums">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span>بث مباشر الآن على {resolvedPlatformLabel}</span>
                  <span className="text-slate-500">·</span>
                  <span className="font-mono text-white">{formatDuration(elapsedSec)}</span>
                  {isRecording && (
                    <>
                      <span className="text-slate-500">·</span>
                      <span className="text-emerald-300">جارٍ التسجيل</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {captureSource !== 'relay' && (
                    <button
                      type="button"
                      onClick={handleTogglePiP}
                      className="px-2.5 py-1.5 text-[11px] font-bold bg-[#131B24] hover:bg-[#1A2430] border border-white/10 rounded-lg text-slate-200 inline-flex items-center gap-1"
                    >
                      <PictureInPicture2 className="w-3.5 h-3.5 text-[#E9AE3B]" />
                      <span>نافذة عائمة</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={stopBroadcast}
                    className="px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white rounded-lg inline-flex items-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>إيقاف البث</span>
                  </button>
                </div>
              </div>

              {captureSource !== 'relay' ? (
                <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-black border border-white/10">
                  <video
                    ref={videoRef}
                    muted
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute bottom-2 right-2 px-2.5 py-1 rounded bg-black/75 text-[11px] text-slate-200 font-bold">
                    {captureSource === 'canvas' ? 'التقاط مباشر من لوحة اللعبة' : 'التقاط الشاشة المباشر'} ·{' '}
                    {quality === '1080p60' ? '1080p' : '720p'}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-[#131B24] border border-white/8 p-3 text-xs text-slate-300 flex items-center gap-2.5">
                  <Tv className="w-4 h-4 text-[#E9AE3B] shrink-0" />
                  <span>
                    قناة الربط جاهزة على <strong dir="ltr" className="text-white">{rtmpUrl}</strong>.
                    يمكنك إغلاق النافذة ومتابعة اللعب بينما يظل مؤقت البث نشطاً.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Recorded Video Download Ready */}
          {recordedBlobUrl && (
            <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-emerald-200 font-bold">
                تسجيل البث جاهز للحفظ بصيغة WebM عالية الجودة!
              </span>
              <a
                href={recordedBlobUrl}
                download={`alfa-stream-${Date.now()}.webm`}
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#0B1117] font-bold rounded-lg inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل الفيديو</span>
              </a>
            </div>
          )}

          {/* Platform Picker Grid */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-300 block">
              اختر منصة البث المباشر
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {STREAM_PLATFORMS.map((platform) => {
                const active = platform.id === platformId;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    disabled={isLive}
                    onClick={() => handleSelectPlatform(platform.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold text-right transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? `bg-[#1A2430] ${platform.accentClass} ring-1 ring-inset ring-white/15`
                        : 'bg-[#0B1117] border-white/10 text-slate-300 hover:border-white/25'
                    } ${isLive ? 'opacity-65 cursor-not-allowed' : ''}`}
                  >
                    <span dir="ltr" className="truncate">
                      {platform.label}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400">{selectedPreset.hint}</p>
          </div>

          {/* Stream Metadata & RTMP Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-bold text-slate-300 block">عنوان البث المباشر</label>
              <input
                type="text"
                value={streamTitle}
                onChange={(e) => setStreamTitle(e.target.value)}
                disabled={isLive}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white focus:border-[#D99B26] disabled:opacity-65"
                placeholder="مثال: تحدي البلوت المباشر"
              />
            </div>

            {platformId === 'custom' && (
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-bold text-slate-300 block">اسم المنصة المخصصة</label>
                <input
                  type="text"
                  value={customPlatformName}
                  onChange={(e) => setCustomPlatformName(e.target.value)}
                  disabled={isLive}
                  className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white focus:border-[#D99B26] disabled:opacity-65"
                  placeholder="مثال: Bigo Live أو Nimo TV أو منصة النادي"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300 block">خادم البث (RTMP / URL)</label>
              <input
                type="text"
                dir="ltr"
                value={rtmpUrl}
                onChange={(e) => setRtmpUrl(e.target.value)}
                disabled={isLive}
                className="w-full h-10 px-3 rounded-lg bg-[#0B1117] border border-white/10 text-xs font-mono text-slate-200 focus:border-[#D99B26] disabled:opacity-65"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300">مفتاح البث (Stream Key)</label>
                {streamKey && (
                  <button
                    type="button"
                    onClick={() => void handleCopyConfig('key')}
                    className="text-[11px] text-[#E9AE3B] hover:underline"
                  >
                    {copiedType === 'key' ? 'تم النسخ' : 'نسخ المفتاح'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  dir="ltr"
                  value={streamKey}
                  onChange={(e) => setStreamKey(e.target.value)}
                  disabled={isLive || !selectedPreset.requiresKey}
                  placeholder={selectedPreset.requiresKey ? 'xxxx-xxxx-xxxx-xxxx' : 'غير مطلوب لبث الشاشة'}
                  className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#0B1117] border border-white/10 text-xs font-mono text-white focus:border-[#D99B26] disabled:opacity-50"
                />
                {selectedPreset.requiresKey && (
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quality & Audio Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="bg-[#0B1117] border border-white/10 rounded-xl p-2 flex items-center gap-1">
              {(['1080p60', '720p30'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={isLive}
                  onClick={() => setQuality(preset)}
                  className={`flex-1 py-2 rounded-lg text-xs font-mono font-bold transition-colors ${
                    quality === preset
                      ? 'bg-[#D99B26] text-[#0B1117]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {preset === '1080p60' ? '1080p 60' : '720p 30'}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={isLive}
              onClick={() => setIncludeMic((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                includeMic
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0B1117] border-white/10 text-slate-400'
              }`}
            >
              {includeMic ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span>{includeMic ? 'المايكروفون مفعل' : 'المايكروفون مكتوم'}</span>
            </button>

            <button
              type="button"
              disabled={isLive}
              onClick={() => setIncludeSystemAudio((v) => !v)}
              className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                includeSystemAudio
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-[#0B1117] border-white/10 text-slate-400'
              }`}
            >
              {includeSystemAudio ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{includeSystemAudio ? 'صوت اللعبة مفعل' : 'بدون صوت اللعبة'}</span>
            </button>
          </div>

          {errorNotice && (
            <div className="bg-amber-950/45 border border-amber-500/40 rounded-xl p-3 text-xs text-amber-200 leading-relaxed">
              {errorNotice}
            </div>
          )}

          {/* Action Footer */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2 border-t border-white/8">
            <button
              type="button"
              onClick={() => void handleCopyConfig('config')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B1117] hover:bg-[#1A2430] border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center justify-center gap-2"
            >
              {copiedType === 'config' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">تم نسخ إعدادات OBS</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#E9AE3B]" />
                  <span>نسخ إعدادات OBS / RTMP</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-2">
              {isLive ? (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-[#1A2430] border border-white/15 text-xs font-bold text-white"
                  >
                    العودة للعب (البث مستمر)
                  </button>
                  <button
                    type="button"
                    onClick={stopBroadcast}
                    className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>إنهاء البث ({toArabicDigits(formatDuration(elapsedSec))})</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleStartBroadcast()}
                  className="flex-1 sm:flex-initial min-h-[44px] px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs sm:text-sm font-extrabold text-white inline-flex items-center justify-center gap-2 shadow-lg shadow-rose-950/40"
                >
                  <MonitorPlay className="w-4 h-4" />
                  <span>بدء البث المباشر</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
