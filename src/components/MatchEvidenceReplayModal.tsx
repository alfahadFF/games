import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  History,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  X,
} from 'lucide-react';
import type { MatchEvidenceEvent, MatchEvidenceRecord } from '../types/matchEvidence';
import { getMatchEvidence } from '../utils/matchEvidence';
import {
  getAudioStudioProSettings,
  playChannelCue,
  speakCommentary,
} from '../utils/audioStudioPro';
import { toArabicDigits } from '../utils/storage';

interface MatchEvidenceReplayModalProps {
  open: boolean;
  matchId: string | null;
  onClose: () => void;
}

interface HandGroup {
  label: string;
  cards: unknown[];
}

const SUIT_LABELS: Record<string, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function cardLabel(value: unknown): string {
  const card = asRecord(value);
  if (!card) return String(value ?? '');
  if (card.isJoker || card.rank === '★' || card.rank === '☆') {
    return card.jokerType === 'black' ? 'ميكر' : 'جوكر';
  }
  if (card.rank !== undefined) {
    const suit = String(card.suit ?? '');
    return `${String(card.rank)} ${SUIT_LABELS[suit] ?? suit}`.trim();
  }
  if (card.num !== undefined || card.color !== undefined) {
    return `${String(card.num ?? '')} ${String(card.color ?? '')}`.trim();
  }
  return String(card.id ?? 'ورقة');
}

function cardsFrom(value: unknown): unknown[] {
  if (!Array.isArray(value)) return [];
  return value;
}

function findHandGroups(value: unknown): HandGroup[] {
  const root = asRecord(value);
  if (!root) return [];
  const groups: HandGroup[] = [];
  const hands = root.hands;
  if (Array.isArray(hands)) {
    hands.forEach((hand, index) => {
      const cards = cardsFrom(hand);
      if (cards.length > 0) groups.push({ label: `اللاعب ${toArabicDigits(index + 1)}`, cards });
    });
  } else {
    const handRecord = asRecord(hands);
    if (handRecord) {
      Object.entries(handRecord).forEach(([seat, hand]) => {
        const cards = cardsFrom(hand);
        if (cards.length > 0) groups.push({ label: `المقعد ${seat}`, cards });
      });
    }
  }
  if (Array.isArray(root.cols)) {
    root.cols.forEach((column, index) => {
      const cards = cardsFrom(column);
      if (cards.length > 0) groups.push({ label: `العمود ${toArabicDigits(index + 1)}`, cards });
    });
  }
  if (Array.isArray(root.playerHand) && root.playerHand.length > 0) {
    groups.push({ label: 'يد اللاعب', cards: root.playerHand });
  }
  if (Array.isArray(root.botHand) && root.botHand.length > 0) {
    groups.push({ label: 'يد الخصم', cards: root.botHand });
  }
  return groups;
}

function latestHands(record: MatchEvidenceRecord): HandGroup[] {
  for (let index = record.events.length - 1; index >= 0; index -= 1) {
    const groups = findHandGroups(record.events[index]?.data);
    if (groups.length > 0) return groups;
  }
  return [];
}

function eventTime(value: number): string {
  return new Date(value).toLocaleTimeString('ar-SA', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const MatchEvidenceReplayModal: React.FC<MatchEvidenceReplayModalProps> = ({
  open,
  matchId,
  onClose,
}) => {
  const [record, setRecord] = useState<MatchEvidenceRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!matchId) return;
    setLoading(true);
    setError(null);
    try {
      const next = await getMatchEvidence(matchId);
      setRecord(next);
      setSelectedIndex(Math.max(0, next.events.length - 1));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحميل سجل المباراة.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    if (!open || !matchId) return;
    setPlaying(false);
    void load();
  }, [load, matchId, open]);

  useEffect(() => {
    if (!playing || !record || record.events.length === 0) return;
    if (selectedIndex >= record.events.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSelectedIndex((index) => Math.min(index + 1, record.events.length - 1));
      playChannelCue('cardFlip', false, true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [playing, record, selectedIndex]);

  const selectedEvent: MatchEvidenceEvent | undefined = record?.events[selectedIndex];
  const hands = useMemo(() => (record ? latestHands(record) : []), [record]);

  if (!open || !matchId) return null;

  const playCommentary = () => {
    if (!record) return;
    const text = `إعادة ${record.gameTitle}. تحتوي المباراة على ${toArabicDigits(record.events.length)} حالة مسجلة. ${record.revealed ? 'الأوراق الآن مكشوفة للمراجعة.' : 'الأوراق ما زالت مخفية حتى انتهاء المباراة.'}`;
    const settings = getAudioStudioProSettings().commentary;
    if (!settings.enabled || !settings.events.fairPlay) {
      setAudioNotice('التعليق الصوتي غير مفعّل — يمكنك تفعيله من إعدادات الصوت.');
      return;
    }
    // This is an explicit replay request: bypass the cooldown and the global
    // mute, while still respecting the player's commentary/event settings above.
    const started = speakCommentary('fairPlay', text, true, true);
    setAudioNotice(
      started
        ? 'جارٍ تشغيل التعليق الصوتي.'
        : 'تعذر تشغيل التعليق على هذا المتصفح.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="إعادة المباراة والأدلة"
    >
      <div
        dir="rtl"
        className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-2xl border border-[#D9A441]/35 bg-[#111820] text-slate-200 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-white/10 bg-[#111820]/98 px-4 py-3 backdrop-blur-md">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#F3CB6E]">
              <History className="w-5 h-5 shrink-0" />
              <h2 className="font-display text-base font-extrabold">إعادة المباراة والأدلة</h2>
            </div>
            <p className="mt-1 truncate text-[11px] text-slate-400">
              {record?.gameTitle ?? 'جارٍ تحميل المباراة'} · {matchId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق إعادة المباراة"
            className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {loading && <p className="text-sm text-slate-400">جارٍ تحميل السجل…</p>}
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 p-3 text-sm text-rose-200">
              {error}
            </div>
          )}
          {record && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <span className="block text-slate-500">الحالة</span>
                  <strong className="mt-1 block text-emerald-300">
                    {record.revealed ? 'مكشوفة للإعادة' : 'قيد التسجيل'}
                  </strong>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <span className="block text-slate-500">الأحداث</span>
                  <strong className="mt-1 block text-[#F3CB6E]">
                    {toArabicDigits(record.events.length)} حدثاً
                  </strong>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <span className="block text-slate-500">سلامة السلسلة</span>
                  <strong
                    className={`mt-1 flex items-center gap-1.5 ${
                      record.integrityValid ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {record.integrityValid ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                    {record.integrityValid ? 'متسلسلة ومتحقق منها' : 'تحقق مطلوب'}
                  </strong>
                </div>
              </div>

              {!record.revealed && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
                  <EyeOff className="w-4 h-4 shrink-0" />
                  الأوراق مخفية خلال اللعب. ستصبح مكشوفة تلقائياً عند اكتمال المباراة.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((value) => !value)}
                  disabled={record.events.length < 2}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-3 py-2 text-xs font-bold text-emerald-200 disabled:opacity-40"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {playing ? 'إيقاف الإعادة' : 'تشغيل الإعادة'}
                </button>
                <button
                  type="button"
                  onClick={playCommentary}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D9A441]/15 border border-[#D9A441]/40 px-3 py-2 text-xs font-bold text-[#FDE68A]"
                >
                  <Volume2 className="w-4 h-4" />
                  تعليق صوتي
                </button>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
                >
                  <RefreshCw className="w-4 h-4" />
                  تحديث السجل
                </button>
              </div>
              {audioNotice && <p className="text-[11px] text-slate-400">{audioNotice}</p>}

              {record.revealed && hands.length > 0 && (
                <section className="rounded-xl border border-emerald-500/25 bg-emerald-950/15 p-3">
                  <h3 className="mb-2 flex items-center gap-2 text-xs font-extrabold text-emerald-200">
                    <Eye className="w-4 h-4" /> الأوراق المكشوفة في آخر حالة
                  </h3>
                  <div className="space-y-2">
                    {hands.map((group) => (
                      <div key={group.label}>
                        <span className="mb-1 block text-[10px] text-slate-400">{group.label}</span>
                        <div className="flex flex-wrap gap-1">
                          {group.cards.map((card, index) => (
                            <span
                              key={`${String(asRecord(card)?.id ?? index)}-${index}`}
                              className="rounded-md border border-white/10 bg-black/30 px-2 py-1 font-mono text-[10px] text-slate-200"
                            >
                              {cardLabel(card)}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="mb-2 text-xs font-extrabold text-slate-300">التسلسل الزمني</h3>
                <div className="max-h-72 space-y-1 overflow-y-auto pl-1">
                  {record.events.map((event, index) => (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setSelectedIndex(index);
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-right text-xs transition-colors ${
                        index === selectedIndex
                          ? 'border-[#D9A441]/55 bg-[#D9A441]/10 text-[#FDE68A]'
                          : 'border-white/8 bg-black/15 text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-bold">{event.label}</span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-500">
                          {toArabicDigits(event.sequence)} · {eventTime(event.at)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              {selectedEvent && (
                <section className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-[#F3CB6E]">تفاصيل الحالة المحددة</h3>
                    <span className="font-mono text-[10px] text-slate-500">
                     #{toArabicDigits(selectedEvent.sequence)}
                    </span>
                  </div>
                  <pre
                    dir="ltr"
                    className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[#080D12] p-3 text-left font-mono text-[10px] leading-relaxed text-slate-300"
                  >
                    {JSON.stringify(selectedEvent.data ?? { label: selectedEvent.label }, null, 2)}
                  </pre>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
