import { emitMatchEvidenceAudioEvent } from './matchEvidence';

export type CardEventSoundKey =
  | 'cardDeal'
  | 'cardPlay'
  | 'cardFlip'
  | 'trickCapture'
  | 'liveSeatJoin'
  | 'liveTurnAlert'
  | 'liveChatPing';

export type CommentaryStyleId = 'classic' | 'hype' | 'majlis' | 'concise';
export type CommentaryEventKey =
  | 'deal'
  | 'majorMove'
  | 'seatChange'
  | 'victory'
  | 'fairPlay';

export interface ChannelTuning {
  enabled: boolean;
  volume: number; // 0..100
  pitchShift: number; // -6..+6 semitones
}

export interface CommentarySettings {
  enabled: boolean;
  style: CommentaryStyleId;
  volume: number; // 0..100
  rate: number; // 0.75..1.35
  pitch: number; // 0.75..1.35
  cooldownSec: 3 | 6 | 12;
  events: Record<CommentaryEventKey, boolean>;
}

export type ShuffleSfxPackId =
  | 'classic_riffle'
  | 'velvet_casino'
  | 'royal_snap'
  | 'bamboo_fan'
  | 'silent';

export type DealSfxPackId =
  | 'swift_slide'
  | 'silk_fan'
  | 'heavy_slam'
  | 'gold_flutter'
  | 'silent';

export type PieceSfxPackId =
  | 'walnut_wood'
  | 'marble_clack'
  | 'obsidian_stone'
  | 'crystal_chime'
  | 'silent';

export interface ExclusiveSfxPackMeta<T extends string> {
  id: T;
  label: string;
  tag: string;
  description: string;
  accent: string;
}

export interface ExclusiveSfxSettings {
  enabled: boolean;
  volume: number; // 0..100
  speed: 0.85 | 1.0 | 1.25;
  shufflePack: ShuffleSfxPackId;
  dealPack: DealSfxPackId;
  piecePack: PieceSfxPackId;
}

export type TurnTimeoutToneId =
  | 'brass_bell'
  | 'urgent_pulse'
  | 'soft_tick'
  | 'digital_beep'
  | 'silent';

export type VictoryAlertToneId =
  | 'royal_fanfare'
  | 'golden_chord'
  | 'oud_celebration'
  | 'crystal_triumph'
  | 'silent';

export type GameStartToneId =
  | 'arena_chime'
  | 'gong_rise'
  | 'drum_call'
  | 'velvet_ready'
  | 'silent';

export type OtherGameAlertToneId =
  | 'gentle_ping'
  | 'double_bell'
  | 'club_horn'
  | 'soft_chime'
  | 'silent';

export type AlertToneCategory =
  | 'turnTimeout'
  | 'victory'
  | 'gameStart'
  | 'otherGameAlert';

export interface AlertToneOption {
  id: string;
  label: string;
  desc: string;
}

export interface AlertTonesSettings {
  enabled: boolean; // master opt-in switch (OFF / silent by default!)
  volume: number; // 0..100
  notificationsPopupEnabled: boolean; // visual toast for other room/club/table starts (ON by default!)
  turnTimeout: TurnTimeoutToneId;
  victory: VictoryAlertToneId;
  gameStart: GameStartToneId;
  otherGameAlert: OtherGameAlertToneId;
}

export interface AudioStudioProSettings {
  channels: Record<CardEventSoundKey, ChannelTuning>;
  commentary: CommentarySettings;
  exclusiveSfx: ExclusiveSfxSettings;
  alertTones: AlertTonesSettings;
}

export interface ChannelMeta {
  key: CardEventSoundKey;
  label: string;
  group: 'cards' | 'live';
  description: string;
  sampleFreq: number;
}

export const CARD_EVENT_CHANNELS: ChannelMeta[] = [
  {
    key: 'cardDeal',
    label: 'توزيع الأوراق',
    group: 'cards',
    description: 'حركة انزلاق وتوزيع الرزمة على المقاعد.',
    sampleFreq: 520,
  },
  {
    key: 'cardPlay',
    label: 'رمي الورقة',
    group: 'cards',
    description: 'نقرة وضع الورقة في منتصف الطاولة.',
    sampleFreq: 390,
  },
  {
    key: 'cardFlip',
    label: 'قلب وكشف الورقة',
    group: 'cards',
    description: 'صوت كشف ورقة الأرض أو الورقة المخفية.',
    sampleFreq: 690,
  },
  {
    key: 'trickCapture',
    label: 'كسب اللمّة',
    group: 'cards',
    description: 'نغمة سريعة عند سحب اللمّة أو البصرة.',
    sampleFreq: 810,
  },
  {
    key: 'liveSeatJoin',
    label: 'تبديل أو دخول مقعد',
    group: 'live',
    description: 'إشارة خفيفة عند الجلوس أو تبديل المقعد بالطاولة الحية.',
    sampleFreq: 610,
  },
  {
    key: 'liveTurnAlert',
    label: 'تنبيه دورك المباشر',
    group: 'live',
    description: 'رنين هادئ ينبّهك لحظة وصول الدور إليك.',
    sampleFreq: 740,
  },
  {
    key: 'liveChatPing',
    label: 'رسائل الطاولة الحية',
    group: 'live',
    description: 'إشعار لطيف عند وصول عبارة جديدة بالطاولة.',
    sampleFreq: 880,
  },
];

export const COMMENTARY_STYLES: { id: CommentaryStyleId; label: string; sample: string }[] = [
  {
    id: 'classic',
    label: 'كلاسيكي متوازن',
    sample: 'توزيع جديد على الطاولة، بالتوفيق لجميع اللاعبين في هذه الجولة.',
  },
  {
    id: 'hype',
    label: 'حماسي للبطولات',
    sample: 'يا سلام على الحركة القوية! إثارة كبيرة على طاولة البطولة الآن.',
  },
  {
    id: 'majlis',
    label: 'أسلوب الديوانية',
    sample: 'سمّ بالله وتوكل، الدور صار عندك والحساب على الطاولة.',
  },
  {
    id: 'concise',
    label: 'مختصر للحسم',
    sample: 'جولة حاسمة الآن.',
  },
];

export const COMMENTARY_EVENT_LABELS: Record<CommentaryEventKey, string> = {
  deal: 'بداية التوزيع',
  majorMove: 'الحركات الكبرى واللمّة',
  seatChange: 'الجلوس وتبديل المقعد',
  victory: 'إعلان الفوز',
  fairPlay: 'تنبيهات النزاهة',
};

export const SHUFFLE_SFX_PACKS: ExclusiveSfxPackMeta<ShuffleSfxPackId>[] = [
  {
    id: 'classic_riffle',
    label: 'خلط كازينو متتابع',
    tag: 'حصري · واقعي',
    description: 'نبضات ورق متلاحقة تحاكي خلط الرزمة السريع باليدين.',
    accent: 'from-amber-500/20 to-yellow-600/10 border-amber-400/40',
  },
  {
    id: 'velvet_casino',
    label: 'مخمل هادئ فاخر',
    tag: 'دافئ · ناعم',
    description: 'احتكاك ورقي مكتوم ومريح يناسب الجلسات الطويلة.',
    accent: 'from-emerald-500/20 to-teal-700/10 border-emerald-400/40',
  },
  {
    id: 'royal_snap',
    label: 'خلط ملكي خاطف',
    tag: 'حماسي · حاد',
    description: 'تتابع سريع ينتهي بضمّة حادة متقنة للرزمة.',
    accent: 'from-indigo-500/25 to-violet-700/10 border-indigo-400/45',
  },
  {
    id: 'bamboo_fan',
    label: 'مروحة الخيزران',
    tag: 'شرقي · متدرّج',
    description: 'انزلاق متدرج بنبرة خشبية لطيفة تشبه أوراق البامبو.',
    accent: 'from-sky-500/20 to-cyan-700/10 border-sky-400/40',
  },
  {
    id: 'silent',
    label: 'بدون صوت خلط',
    tag: 'صامت',
    description: 'إيقاف مؤثر الخلط مع بقاء المؤثرات الأخرى كما اخترت.',
    accent: 'from-zinc-700/25 to-zinc-900/25 border-white/15',
  },
];

export const DEAL_SFX_PACKS: ExclusiveSfxPackMeta<DealSfxPackId>[] = [
  {
    id: 'swift_slide',
    label: 'انزلاق سريع للجوخ',
    tag: 'دقيق · كلاسيكي',
    description: 'تمريرة خفيفة متكررة لكل ورقة تهبط على الجوخ.',
    accent: 'from-amber-500/20 to-orange-700/10 border-amber-400/40',
  },
  {
    id: 'silk_fan',
    label: 'نثر حريري انسيابي',
    tag: 'ناعم · فخم',
    description: 'هسهسة حريرية ناعمة تتصاعد بنعومة عبر المقاعد.',
    accent: 'from-fuchsia-500/20 to-indigo-700/10 border-fuchsia-400/35',
  },
  {
    id: 'heavy_slam',
    label: 'توزيع احترافي متين',
    tag: 'قوي · واثق',
    description: 'نزول متزن وثابت للأوراق يمنح كل جولة هيبة البطولات.',
    accent: 'from-rose-500/20 to-amber-700/10 border-rose-400/40',
  },
  {
    id: 'gold_flutter',
    label: 'رفرفة ذهبية لامعة',
    tag: 'حصري · مميز',
    description: 'انزلاق ورقي يتبعه بريق نغمي خفيف لكل مقعد.',
    accent: 'from-yellow-400/20 to-amber-600/15 border-yellow-300/45',
  },
  {
    id: 'silent',
    label: 'بدون صوت توزيع',
    tag: 'صامت',
    description: 'كتم صوت التوزيع مع استمرار رسوم الأوراق على الطاولة.',
    accent: 'from-zinc-700/25 to-zinc-900/25 border-white/15',
  },
];

export const PIECE_SFX_PACKS: ExclusiveSfxPackMeta<PieceSfxPackId>[] = [
  {
    id: 'walnut_wood',
    label: 'خشب الجوز المصقول',
    tag: 'طاولة · شطرنج',
    description: 'نقرة خشبية دافئة ومجوفة تناسب الشطرنج والطاولة والداما.',
    accent: 'from-amber-700/25 to-stone-800/30 border-amber-500/45',
  },
  {
    id: 'marble_clack',
    label: 'رخام ملكي نقي',
    tag: 'أحجار · نرد',
    description: 'تصادم رخامي ناصع ومشرق مثالي للقطع الثقيلة والدومينو.',
    accent: 'from-slate-400/20 to-zinc-700/20 border-slate-300/40',
  },
  {
    id: 'obsidian_stone',
    label: 'حجر الأوبسيديان الثقيل',
    tag: 'عميق · حاسم',
    description: 'ضربة حجرية عميقة تمنح حركات الأسر وزناً وهيبة.',
    accent: 'from-indigo-900/40 to-zinc-900/50 border-indigo-400/40',
  },
  {
    id: 'crystal_chime',
    label: 'كريستال الديوانية',
    tag: 'حصري · لامع',
    description: 'نقرة بلورية راقية مع رنين قصير يضيء لحظة التثبيت.',
    accent: 'from-cyan-400/20 to-sky-700/15 border-cyan-300/45',
  },
  {
    id: 'silent',
    label: 'بدون صوت قطع',
    tag: 'صامت',
    description: 'إبقاء تحريك القطع والنرد صامتاً بالكامل.',
    accent: 'from-zinc-700/25 to-zinc-900/25 border-white/15',
  },
];

const STORAGE_KEY = 'alfa_audio_studio_pro_v1';

// Strictly silent / opt-in by default across every channel, exclusive SFX & commentary!
export function createDefaultStudioProSettings(): AudioStudioProSettings {
  return {
    channels: {
      cardDeal: { enabled: false, volume: 65, pitchShift: 0 },
      cardPlay: { enabled: false, volume: 75, pitchShift: 0 },
      cardFlip: { enabled: false, volume: 60, pitchShift: 0 },
      trickCapture: { enabled: false, volume: 75, pitchShift: 0 },
      liveSeatJoin: { enabled: false, volume: 60, pitchShift: 0 },
      liveTurnAlert: { enabled: false, volume: 65, pitchShift: 0 },
      liveChatPing: { enabled: false, volume: 50, pitchShift: 0 },
    },
    commentary: {
      enabled: false,
      style: 'classic',
      volume: 80,
      rate: 1.0,
      pitch: 1.0,
      cooldownSec: 6,
      events: {
        deal: false,
        majorMove: false,
        seatChange: false,
        victory: false,
        fairPlay: false,
      },
    },
    exclusiveSfx: {
      enabled: false,
      volume: 75,
      speed: 1.0,
      shufflePack: 'classic_riffle',
      dealPack: 'swift_slide',
      piecePack: 'walnut_wood',
    },
    alertTones: {
      enabled: false, // strictly silent by default
      volume: 75,
      notificationsPopupEnabled: true, // silent visual banners ON by default
      turnTimeout: 'brass_bell',
      victory: 'royal_fanfare',
      gameStart: 'arena_chime',
      otherGameAlert: 'gentle_ping',
    },
  };
}

export const ALERT_TONE_CATALOG: Record<
  AlertToneCategory,
  { title: string; subtitle: string; options: AlertToneOption[] }
> = {
  turnTimeout: {
    title: 'انتهاء وقت الدور',
    subtitle: 'نغمة تنبّهك قبل أو لحظة انتهاء عدّاد دورك على الطاولة.',
    options: [
      { id: 'brass_bell', label: 'جرس نحاسي كلاسيكي', desc: 'نغمتان متدرجتان واضحتان للانتباه السريع.' },
      { id: 'urgent_pulse', label: 'نبضة سريعة حاسمة', desc: 'ثلاث ومضات صوتية متتابعة لآخر ثانية.' },
      { id: 'soft_tick', label: 'تكتكة ساعة هادئة', desc: 'نغمة قصيرة لطيفة وغير مزعجة.' },
      { id: 'digital_beep', label: 'إشارة بطولات رقمية', desc: 'رنين إلكتروني نقي ودقيق للبطولات.' },
      { id: 'silent', label: 'بدون نغمة', desc: 'كتم تنبيه انتهاء الدور فقط.' },
    ],
  },
  victory: {
    title: 'الفوز والانتصار',
    subtitle: 'احتفالية صوتية مخصصة عند حسم الجولة أو البطولة لصالحك.',
    options: [
      { id: 'royal_fanfare', label: 'نفير ملكي صاعد', desc: 'تدرج احتفالي فخم يليق بالنصر الكبير.' },
      { id: 'golden_chord', label: 'وتر ذهبي متكامل', desc: 'رنين دافئ ومتوازن يعلن التتويج.' },
      { id: 'oud_celebration', label: 'تقسيمة شرقية مبهجة', desc: 'نغمات عربية دافئة بروح الديوانية.' },
      { id: 'crystal_triumph', label: 'بريق كريستالي لامع', desc: 'أوتار بلورية مشرقة وسريعة.' },
      { id: 'silent', label: 'بدون نغمة', desc: 'الاحتفال بصرياً فقط عند الفوز.' },
    ],
  },
  gameStart: {
    title: 'بدء لعبة جديدة',
    subtitle: 'تعمل لحظة دخولك أو بدء مباراة جديدة على الطاولة.',
    options: [
      { id: 'arena_chime', label: 'رنين الساحة الافتتاحي', desc: 'ثلاث نغمات صاعدة ترحّب ببداية التحدي.' },
      { id: 'gong_rise', label: 'جرس البداية العميق', desc: 'ضربة عميقة فاخرة تمنح الجولة هيبة.' },
      { id: 'drum_call', label: 'إيقاع الانطلاق الحماسي', desc: 'نبضتان إيقاعيتان لإشعال الحماس.' },
      { id: 'velvet_ready', label: 'همسة جاهزية ناعمة', desc: 'نغمة مريحة وخفيفة لبداية هادئة.' },
      { id: 'silent', label: 'بدون نغمة', desc: 'بدء اللعبة بصمت تام.' },
    ],
  },
  otherGameAlert: {
    title: 'إشعار بدء لعبة في غرفة أو نادٍ آخر',
    subtitle: 'نغمة الإشعار عند فتح طاولة جديدة أو انطلاق مباراة في نادٍ أو غرفة أخرى.',
    options: [
      { id: 'gentle_ping', label: 'إشعار هادئ نقي', desc: 'نقرة رنين لطيفة لا تقاطع تركيزك.' },
      { id: 'double_bell', label: 'جرس مزدوج خفيف', desc: 'نغمتان قصيرتان لإعلامك ببدء اللعب.' },
      { id: 'club_horn', label: 'نداء النادي القصير', desc: 'إشارة مميزة لبطولات ومباريات الأندية.' },
      { id: 'soft_chime', label: 'نسيم زجاجي', desc: 'رنين ناعم جداً ومريح للأذن.' },
      { id: 'silent', label: 'بصري فقط (بدون صوت)', desc: 'إظهار الإشعار على الشاشة بصمت تام.' },
    ],
  },
};

let cachedSettings: AudioStudioProSettings | null = null;
let sharedAudioCtx: AudioContext | null = null;
let lastCommentAtMs = 0;
let masterMuted = true;
let cachedArabicVoice: SpeechSynthesisVoice | null = null;
let voicesListenerAttached = false;
const listeners = new Set<() => void>();

export function setAudioStudioProMasterMuted(value: boolean): void {
  // App progress updates often call setMuted with the same value. Do not cancel
  // an explicit preview or notify subscribers when the mute state did not change.
  if (masterMuted === value) return;
  masterMuted = value;
  if (value) stopCommentary();
  listeners.forEach((listener) => listener());
}

export function isAudioStudioProMasterMuted(): boolean {
  return masterMuted;
}

function getArabicVoice(): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const synthesis = window.speechSynthesis;
  if (!synthesis) return undefined;

  const selectVoice = () => {
    const voices = synthesis.getVoices();
    const language = (item: SpeechSynthesisVoice) => item.lang.toLowerCase().replaceAll('_', '-');
    const voice =
      voices.find((item) => language(item) === 'ar-sa') ??
      voices.find((item) => language(item).startsWith('ar'));
    if (voice) cachedArabicVoice = voice;
    return voice;
  };

  // Some browsers populate speech voices asynchronously. Keep the best Arabic
  // voice for later utterances instead of permanently falling back to a default.
  if (!voicesListenerAttached && typeof synthesis.addEventListener === 'function') {
    synthesis.addEventListener('voiceschanged', () => {
      cachedArabicVoice = null;
      selectVoice();
    });
    voicesListenerAttached = true;
  }

  // Re-read the list on each utterance so a newly available Saudi voice is
  // preferred; retain the cache only as a fallback while voices are loading.
  return selectVoice() ?? cachedArabicVoice ?? undefined;
}

function clamp(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!sharedAudioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function getAudioStudioProSettings(): AudioStudioProSettings {
  if (cachedSettings) return cachedSettings;
  const fallback = createDefaultStudioProSettings();
  if (typeof window === 'undefined') {
    cachedSettings = fallback;
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedSettings = fallback;
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<AudioStudioProSettings>;
    const next = createDefaultStudioProSettings();
    if (parsed.channels) {
      for (const meta of CARD_EVENT_CHANNELS) {
        const ch = parsed.channels[meta.key];
        if (ch && typeof ch === 'object') {
          next.channels[meta.key] = {
            enabled: Boolean(ch.enabled),
            volume: Math.round(clamp(Number(ch.volume), 0, 100, next.channels[meta.key].volume)),
            pitchShift: Math.round(clamp(Number(ch.pitchShift), -6, 6, 0)),
          };
        }
      }
    }
    if (parsed.commentary && typeof parsed.commentary === 'object') {
      const c = parsed.commentary;
      const validStyles: CommentaryStyleId[] = ['classic', 'hype', 'majlis', 'concise'];
      const validCooldowns = [3, 6, 12];
      next.commentary = {
        enabled: Boolean(c.enabled),
        style: validStyles.includes(c.style as CommentaryStyleId) ? (c.style as CommentaryStyleId) : 'classic',
        volume: Math.round(clamp(Number(c.volume), 0, 100, 80)),
        rate: Math.round(clamp(Number(c.rate), 0.75, 1.35, 1.0) * 100) / 100,
        pitch: Math.round(clamp(Number(c.pitch), 0.75, 1.35, 1.0) * 100) / 100,
        cooldownSec: validCooldowns.includes(Number(c.cooldownSec)) ? (Number(c.cooldownSec) as 3 | 6 | 12) : 6,
        events: {
          deal: Boolean(c.events?.deal),
          majorMove: Boolean(c.events?.majorMove),
          seatChange: Boolean(c.events?.seatChange),
          victory: Boolean(c.events?.victory),
          fairPlay: Boolean(c.events?.fairPlay),
        },
      };
    }
    if (parsed.exclusiveSfx && typeof parsed.exclusiveSfx === 'object') {
      const ex = parsed.exclusiveSfx;
      const validShuffle: ShuffleSfxPackId[] = SHUFFLE_SFX_PACKS.map((p) => p.id);
      const validDeal: DealSfxPackId[] = DEAL_SFX_PACKS.map((p) => p.id);
      const validPiece: PieceSfxPackId[] = PIECE_SFX_PACKS.map((p) => p.id);
      const validSpeeds: (0.85 | 1.0 | 1.25)[] = [0.85, 1.0, 1.25];
      next.exclusiveSfx = {
        enabled: Boolean(ex.enabled),
        volume: Math.round(clamp(Number(ex.volume), 0, 100, 75)),
        speed: validSpeeds.includes(ex.speed as 0.85 | 1.0 | 1.25)
          ? (ex.speed as 0.85 | 1.0 | 1.25)
          : 1.0,
        shufflePack: validShuffle.includes(ex.shufflePack as ShuffleSfxPackId)
          ? (ex.shufflePack as ShuffleSfxPackId)
          : 'classic_riffle',
        dealPack: validDeal.includes(ex.dealPack as DealSfxPackId)
          ? (ex.dealPack as DealSfxPackId)
          : 'swift_slide',
        piecePack: validPiece.includes(ex.piecePack as PieceSfxPackId)
          ? (ex.piecePack as PieceSfxPackId)
          : 'walnut_wood',
      };
    }
    if (parsed.alertTones && typeof parsed.alertTones === 'object') {
      const at = parsed.alertTones;
      const validTurn: TurnTimeoutToneId[] = ['brass_bell', 'urgent_pulse', 'soft_tick', 'digital_beep', 'silent'];
      const validVic: VictoryAlertToneId[] = ['royal_fanfare', 'golden_chord', 'oud_celebration', 'crystal_triumph', 'silent'];
      const validStart: GameStartToneId[] = ['arena_chime', 'gong_rise', 'drum_call', 'velvet_ready', 'silent'];
      const validOther: OtherGameAlertToneId[] = ['gentle_ping', 'double_bell', 'club_horn', 'soft_chime', 'silent'];
      next.alertTones = {
        enabled: Boolean(at.enabled),
        volume: Math.round(clamp(Number(at.volume), 0, 100, 75)),
        notificationsPopupEnabled:
          at.notificationsPopupEnabled !== undefined ? Boolean(at.notificationsPopupEnabled) : true,
        turnTimeout: validTurn.includes(at.turnTimeout as TurnTimeoutToneId)
          ? (at.turnTimeout as TurnTimeoutToneId)
          : 'brass_bell',
        victory: validVic.includes(at.victory as VictoryAlertToneId)
          ? (at.victory as VictoryAlertToneId)
          : 'royal_fanfare',
        gameStart: validStart.includes(at.gameStart as GameStartToneId)
          ? (at.gameStart as GameStartToneId)
          : 'arena_chime',
        otherGameAlert: validOther.includes(at.otherGameAlert as OtherGameAlertToneId)
          ? (at.otherGameAlert as OtherGameAlertToneId)
          : 'gentle_ping',
      };
    }
    cachedSettings = next;
    return next;
  } catch {
    cachedSettings = fallback;
    return fallback;
  }
}

function saveSettings(next: AudioStudioProSettings): void {
  cachedSettings = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn());
}

export function subscribeAudioStudioPro(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function updateStudioChannel(
  key: CardEventSoundKey,
  patch: Partial<ChannelTuning>
): AudioStudioProSettings {
  const curr = getAudioStudioProSettings();
  const prev = curr.channels[key];
  const next: AudioStudioProSettings = {
    ...curr,
    channels: {
      ...curr.channels,
      [key]: {
        enabled: patch.enabled !== undefined ? patch.enabled : prev.enabled,
        volume:
          patch.volume !== undefined
            ? Math.round(clamp(patch.volume, 0, 100, prev.volume))
            : prev.volume,
        pitchShift:
          patch.pitchShift !== undefined
            ? Math.round(clamp(patch.pitchShift, -6, 6, prev.pitchShift))
            : prev.pitchShift,
      },
    },
  };
  saveSettings(next);
  return next;
}

export function updateCommentarySettings(
  patch: Partial<Omit<CommentarySettings, 'events'>> & {
    events?: Partial<Record<CommentaryEventKey, boolean>>;
  }
): AudioStudioProSettings {
  const curr = getAudioStudioProSettings();
  const next: AudioStudioProSettings = {
    ...curr,
    commentary: {
      ...curr.commentary,
      ...patch,
      volume:
        patch.volume !== undefined
          ? Math.round(clamp(patch.volume, 0, 100, curr.commentary.volume))
          : curr.commentary.volume,
      rate:
        patch.rate !== undefined
          ? Math.round(clamp(patch.rate, 0.75, 1.35, curr.commentary.rate) * 100) / 100
          : curr.commentary.rate,
      pitch:
        patch.pitch !== undefined
          ? Math.round(clamp(patch.pitch, 0.75, 1.35, curr.commentary.pitch) * 100) / 100
          : curr.commentary.pitch,
      events: {
        ...curr.commentary.events,
        ...(patch.events ?? {}),
      },
    },
  };
  saveSettings(next);
  return next;
}

export function muteAllStudioPro(): AudioStudioProSettings {
  stopCommentary();
  const next = createDefaultStudioProSettings();
  saveSettings(next);
  return next;
}

export function playChannelCue(
  key: CardEventSoundKey,
  forcePreview = false,
  evidencePreview = false
): void {
  if (masterMuted && !forcePreview && !evidencePreview) return;
  const settings = getAudioStudioProSettings();
  const ch = settings.channels[key];
  if (!forcePreview && !ch.enabled) return;
  emitMatchEvidenceAudioEvent({
    kind: 'sound',
    label: `مؤثر صوتي: ${key}`,
    data: { channel: key, preview: forcePreview || evidencePreview },
  });

  const ctx = getAudioCtx();
  if (!ctx) return;

  const meta = CARD_EVENT_CHANNELS.find((c) => c.key === key);
  const baseFreq = (meta?.sampleFreq ?? 520) * Math.pow(2, ch.pitchShift / 12);
  const vol = clamp((ch.volume / 100) * 0.22, 0.005, 0.24, 0.12);
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = key === 'cardPlay' || key === 'cardDeal' ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(baseFreq, now);

  if (key === 'trickCapture' || key === 'liveTurnAlert') {
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, now + 0.11);
  } else if (key === 'cardFlip') {
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.09);
  } else if (key === 'cardDeal') {
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.07);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (key === 'trickCapture' ? 0.24 : 0.14));

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + (key === 'trickCapture' ? 0.26 : 0.16));
}

export function stopCommentary(): void {
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore unsupported environments
  }
}

export function speakCommentary(
  eventKey: CommentaryEventKey,
  customText?: string,
  forcePreview = false,
  allowWhileMuted = false
): boolean {
  if (masterMuted && !allowWhileMuted) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const settings = getAudioStudioProSettings().commentary;
  const isPreview = forcePreview;
  if (!forcePreview) {
    if (!settings.enabled || !settings.events[eventKey]) return false;
    const now = Date.now();
    // A result or integrity alert must not be swallowed by an earlier deal or
    // trick announcement. Other automatic events still use the cooldown.
    const isPriorityEvent = eventKey === 'victory' || eventKey === 'fairPlay';
    if (!isPriorityEvent && now - lastCommentAtMs < settings.cooldownSec * 1000) return false;
  }

  const linesByEvent: Record<CommentaryEventKey, Record<CommentaryStyleId, string>> = {
    deal: {
      classic: 'بدأت الجولة وجرى توزيع الأوراق.',
      hype: 'انطلاق التوزيع! استعدوا لجولة نارية.',
      majlis: 'جولة جديدة على بركة الله.',
      concise: 'توزيع جديد.',
    },
    majorMove: {
      classic: 'حركة موفقة! متابعة ممتازة على الطاولة.',
      hype: 'ضربة معلم! حركة قوية تقلب الموازين.',
      majlis: 'عاشت إيدك، خوش رمية.',
      concise: 'حركة كبرى.',
    },
    seatChange: {
      classic: 'تم تحديث المقعد على الطاولة.',
      hype: 'اللاعبون يتمركزون على الطاولة الحية!',
      majlis: 'أهلاً بك في مقعدك.',
      concise: 'تم اختيار المقعد.',
    },
    victory: {
      classic: 'مبروك الفوز في هذه الجولة.',
      hype: 'انتصار مستحق وتتويج رائع!',
      majlis: 'ألف مبروك النصر، تستاهلون.',
      concise: 'مبروك الفوز.',
    },
    fairPlay: {
      classic: 'تنبيه نزاهة: تم ضبط رسالة أو حركة مخالفة.',
      hype: 'درع النزاهة يتدخل لحماية عدالة المباراة.',
      majlis: 'الرجاء الالتزام باللعب النظيف.',
      concise: 'تنبيه نزاهة.',
    },
  };

  const text = customText?.trim() || linesByEvent[eventKey][settings.style];
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ar-SA';
    utter.volume = clamp(settings.volume / 100, 0, 1, 0.8);
    utter.rate = clamp(settings.rate, 0.75, 1.35, 1.0);
    utter.pitch = clamp(settings.pitch, 0.75, 1.35, 1.0);

    const arVoice = getArabicVoice();
    if (arVoice) {
      utter.voice = arVoice;
      // Keep the utterance language aligned with the selected Arabic voice.
      utter.lang = arVoice.lang.replaceAll('_', '-');
    }

    window.speechSynthesis.speak(utter);
    if (!isPreview) lastCommentAtMs = Date.now();
    emitMatchEvidenceAudioEvent({
      kind: 'commentary',
      label: `تعليق صوتي: ${eventKey}`,
      data: { eventKey, text, style: settings.style, preview: isPreview },
    });
    return true;
  } catch {
    return false;
  }
}

export function previewCommentaryStyle(style?: CommentaryStyleId): boolean {
  const activeStyle = style ?? getAudioStudioProSettings().commentary.style;
  const meta = COMMENTARY_STYLES.find((s) => s.id === activeStyle) ?? COMMENTARY_STYLES[0];
  return speakCommentary('majorMove', meta.sample, true, true);
}

export function updateExclusiveSfxSettings(
  patch: Partial<ExclusiveSfxSettings>
): AudioStudioProSettings {
  const curr = getAudioStudioProSettings();
  const next: AudioStudioProSettings = {
    ...curr,
    exclusiveSfx: {
      ...curr.exclusiveSfx,
      ...patch,
      volume:
        patch.volume !== undefined
          ? Math.round(clamp(patch.volume, 0, 100, curr.exclusiveSfx.volume))
          : curr.exclusiveSfx.volume,
    },
  };
  saveSettings(next);
  return next;
}

function getNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function triggerFilteredNoiseBurst(
  ctx: AudioContext,
  startAt: number,
  duration: number,
  freq: number,
  q: number,
  gainPeak: number,
  type: BiquadFilterType = 'bandpass'
): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx, duration + 0.02);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, startAt);
  filter.Q.setValueAtTime(q, startAt);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0005, gainPeak), startAt + Math.min(0.008, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(startAt);
  src.stop(startAt + duration + 0.015);
}

/**
 * Play exclusive card shuffle sound effect pack.
 * Strictly silent unless user enabled exclusiveSfx OR clicked preview (`forcePreview = true`).
 */
export function playShuffleSfx(packOverride?: ShuffleSfxPackId, forcePreview = false): void {
  if (masterMuted && !forcePreview) return;
  const ex = getAudioStudioProSettings().exclusiveSfx;
  if (!forcePreview && !ex.enabled) return;
  const pack = packOverride ?? ex.shufflePack;
  if (pack === 'silent') return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const vol = clamp((ex.volume / 100) * 0.28, 0.01, 0.32, 0.18);
  const speed = ex.speed || 1.0;
  const now = ctx.currentTime + 0.01;

  if (pack === 'classic_riffle') {
    const count = 11;
    for (let i = 0; i < count; i++) {
      const t = now + (i * 0.036) / speed;
      const freq = 1450 + i * 115 + (i % 2) * 180;
      triggerFilteredNoiseBurst(ctx, t, 0.032 / speed, freq, 2.4, vol * (0.65 + (i / count) * 0.35));
    }
    triggerFilteredNoiseBurst(ctx, now + (count * 0.036) / speed + 0.02, 0.055 / speed, 720, 1.5, vol * 0.9, 'lowpass');
  } else if (pack === 'velvet_casino') {
    const count = 8;
    for (let i = 0; i < count; i++) {
      const t = now + (i * 0.052) / speed;
      triggerFilteredNoiseBurst(ctx, t, 0.068 / speed, 680 + i * 45, 1.1, vol * 0.72, 'lowpass');
    }
  } else if (pack === 'royal_snap') {
    const count = 12;
    for (let i = 0; i < count; i++) {
      const t = now + (i * 0.026) / speed;
      triggerFilteredNoiseBurst(ctx, t, 0.024 / speed, 2100 + i * 130, 3.2, vol * 0.78);
    }
    const snapT = now + (count * 0.026) / speed + 0.025;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, snapT);
    osc.frequency.exponentialRampToValueAtTime(140, snapT + 0.07);
    g.gain.setValueAtTime(0.0001, snapT);
    g.gain.exponentialRampToValueAtTime(vol * 0.7, snapT + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, snapT + 0.085);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(snapT);
    osc.stop(snapT + 0.1);
  } else if (pack === 'bamboo_fan') {
    const count = 7;
    for (let i = 0; i < count; i++) {
      const t = now + (i * 0.048) / speed;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(460 + i * 70, t);
      osc.frequency.exponentialRampToValueAtTime(320 + i * 55, t + 0.04);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * 0.34, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
      triggerFilteredNoiseBurst(ctx, t, 0.028 / speed, 1200 + i * 110, 2.2, vol * 0.42);
    }
  }
}

/**
 * Play exclusive card dealing sound effect pack.
 * Strictly silent unless user enabled exclusiveSfx OR clicked preview (`forcePreview = true`).
 */
export function playDealSfx(
  packOverride?: DealSfxPackId,
  forcePreview = false,
  cardCount = 4
): void {
  if (masterMuted && !forcePreview) return;
  const ex = getAudioStudioProSettings().exclusiveSfx;
  if (!forcePreview && !ex.enabled) return;
  const pack = packOverride ?? ex.dealPack;
  if (pack === 'silent') return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const vol = clamp((ex.volume / 100) * 0.25, 0.01, 0.3, 0.16);
  const speed = ex.speed || 1.0;
  const now = ctx.currentTime + 0.01;
  const n = Math.min(6, Math.max(1, cardCount));

  for (let i = 0; i < n; i++) {
    const gap = pack === 'silk_fan' ? 0.095 : pack === 'heavy_slam' ? 0.115 : 0.082;
    const t = now + (i * gap) / speed;
    if (pack === 'swift_slide') {
      triggerFilteredNoiseBurst(ctx, t, 0.055 / speed, 1650 + i * 120, 1.8, vol * 0.8);
    } else if (pack === 'silk_fan') {
      triggerFilteredNoiseBurst(ctx, t, 0.085 / speed, 1100 + i * 180, 1.1, vol * 0.58, 'bandpass');
    } else if (pack === 'heavy_slam') {
      triggerFilteredNoiseBurst(ctx, t, 0.048 / speed, 520, 1.2, vol * 0.9, 'lowpass');
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(195 - i * 6, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.065);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * 0.55, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    } else if (pack === 'gold_flutter') {
      triggerFilteredNoiseBurst(ctx, t, 0.042 / speed, 2100 + i * 90, 2.2, vol * 0.52);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880 + i * 110, t + 0.01);
      g.gain.setValueAtTime(0.0001, t + 0.01);
      g.gain.exponentialRampToValueAtTime(vol * 0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t + 0.01);
      osc.stop(t + 0.16);
    }
  }
}

/**
 * Play exclusive board piece / domino / dice placement sound effect pack.
 * Strictly silent unless user enabled exclusiveSfx OR clicked preview (`forcePreview = true`).
 */
export function playPieceSfx(packOverride?: PieceSfxPackId, forcePreview = false): void {
  if (masterMuted && !forcePreview) return;
  const ex = getAudioStudioProSettings().exclusiveSfx;
  if (!forcePreview && !ex.enabled) return;
  const pack = packOverride ?? ex.piecePack;
  if (pack === 'silent') return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const vol = clamp((ex.volume / 100) * 0.26, 0.01, 0.32, 0.18);
  const now = ctx.currentTime + 0.005;

  if (pack === 'walnut_wood') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.065);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol * 0.85, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    triggerFilteredNoiseBurst(ctx, now, 0.022, 1100, 3.0, vol * 0.45);
  } else if (pack === 'marble_clack') {
    [1380, 1940].forEach((f, idx) => {
      const t = now + idx * 0.018;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.055);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * (idx === 0 ? 0.65 : 0.45), t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
    triggerFilteredNoiseBurst(ctx, now, 0.016, 3200, 4.0, vol * 0.35);
  } else if (pack === 'obsidian_stone') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.12);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol * 1.0, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
    triggerFilteredNoiseBurst(ctx, now, 0.032, 620, 1.8, vol * 0.52, 'lowpass');
  } else if (pack === 'crystal_chime') {
    [1046, 1568].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(vol * (idx === 0 ? 0.4 : 0.28), now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (idx === 0 ? 0.26 : 0.19));
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    });
  }
}

export function updateAlertTonesSettings(
  patch: Partial<AlertTonesSettings>
): AudioStudioProSettings {
  const curr = getAudioStudioProSettings();
  const next: AudioStudioProSettings = {
    ...curr,
    alertTones: {
      ...curr.alertTones,
      ...patch,
      volume:
        patch.volume !== undefined
          ? Math.round(clamp(patch.volume, 0, 100, curr.alertTones.volume))
          : curr.alertTones.volume,
    },
  };
  saveSettings(next);
  return next;
}

function playNoteSeq(
  ctx: AudioContext,
  notes: { freq: number; at: number; dur: number; type?: OscillatorType; gain?: number }[],
  baseVol: number
): void {
  const now = ctx.currentTime + 0.01;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = n.type ?? 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.at);
    const peak = Math.max(0.002, baseVol * (n.gain ?? 1));
    g.gain.setValueAtTime(0.0001, now + n.at);
    g.gain.exponentialRampToValueAtTime(peak, now + n.at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now + n.at);
    osc.stop(now + n.at + n.dur + 0.02);
  }
}

/**
 * Play custom alert tone for turn timeout, victory, game start, or other-room game alerts.
 * Strictly silent unless user enabled alertTones OR clicked preview (`forcePreview = true`).
 */
export function playAlertTone(
  category: AlertToneCategory,
  toneOverride?: string,
  forcePreview = false
): void {
  if (masterMuted && !forcePreview) return;
  const at = getAudioStudioProSettings().alertTones;
  if (!forcePreview && !at.enabled) return;
  const tone = toneOverride ?? at[category];
  if (!tone || tone === 'silent') return;

  const ctx = getAudioCtx();
  if (!ctx) return;
  const vol = clamp((at.volume / 100) * 0.22, 0.01, 0.26, 0.15);

  // Turn Timeout Tones
  if (category === 'turnTimeout') {
    if (tone === 'brass_bell') {
      playNoteSeq(ctx, [
        { freq: 659, at: 0, dur: 0.22, type: 'triangle', gain: 0.9 },
        { freq: 494, at: 0.16, dur: 0.28, type: 'triangle', gain: 0.85 },
      ], vol);
    } else if (tone === 'urgent_pulse') {
      playNoteSeq(ctx, [
        { freq: 880, at: 0, dur: 0.09, type: 'square', gain: 0.35 },
        { freq: 880, at: 0.13, dur: 0.09, type: 'square', gain: 0.42 },
        { freq: 1046, at: 0.26, dur: 0.14, type: 'square', gain: 0.5 },
      ], vol);
    } else if (tone === 'soft_tick') {
      playNoteSeq(ctx, [
        { freq: 520, at: 0, dur: 0.06, type: 'triangle', gain: 0.7 },
        { freq: 440, at: 0.18, dur: 0.08, type: 'triangle', gain: 0.6 },
      ], vol);
    } else if (tone === 'digital_beep') {
      playNoteSeq(ctx, [
        { freq: 1175, at: 0, dur: 0.12, type: 'sine', gain: 0.75 },
        { freq: 988, at: 0.14, dur: 0.16, type: 'sine', gain: 0.65 },
      ], vol);
    }
    return;
  }

  // Victory Tones
  if (category === 'victory') {
    if (tone === 'royal_fanfare') {
      playNoteSeq(ctx, [
        { freq: 523.25, at: 0, dur: 0.16, type: 'triangle', gain: 0.75 },
        { freq: 659.25, at: 0.14, dur: 0.16, type: 'triangle', gain: 0.8 },
        { freq: 783.99, at: 0.28, dur: 0.2, type: 'triangle', gain: 0.85 },
        { freq: 1046.5, at: 0.44, dur: 0.52, type: 'triangle', gain: 1.0 },
      ], vol);
    } else if (tone === 'golden_chord') {
      playNoteSeq(ctx, [
        { freq: 392, at: 0, dur: 0.65, type: 'sine', gain: 0.65 },
        { freq: 493.88, at: 0.04, dur: 0.62, type: 'sine', gain: 0.6 },
        { freq: 587.33, at: 0.08, dur: 0.58, type: 'sine', gain: 0.6 },
        { freq: 783.99, at: 0.12, dur: 0.56, type: 'triangle', gain: 0.5 },
      ], vol);
    } else if (tone === 'oud_celebration') {
      playNoteSeq(ctx, [
        { freq: 440, at: 0, dur: 0.16, type: 'triangle', gain: 0.8 },
        { freq: 493.88, at: 0.14, dur: 0.14, type: 'triangle', gain: 0.75 },
        { freq: 554.37, at: 0.27, dur: 0.16, type: 'triangle', gain: 0.8 },
        { freq: 659.25, at: 0.41, dur: 0.2, type: 'triangle', gain: 0.85 },
        { freq: 880, at: 0.57, dur: 0.45, type: 'triangle', gain: 0.9 },
      ], vol);
    } else if (tone === 'crystal_triumph') {
      playNoteSeq(ctx, [
        { freq: 1046.5, at: 0, dur: 0.26, type: 'sine', gain: 0.55 },
        { freq: 1318.5, at: 0.09, dur: 0.3, type: 'sine', gain: 0.55 },
        { freq: 1568, at: 0.18, dur: 0.42, type: 'sine', gain: 0.65 },
      ], vol);
    }
    return;
  }

  // Game Start Tones
  if (category === 'gameStart') {
    if (tone === 'arena_chime') {
      playNoteSeq(ctx, [
        { freq: 440, at: 0, dur: 0.18, type: 'sine', gain: 0.7 },
        { freq: 554.37, at: 0.11, dur: 0.22, type: 'sine', gain: 0.75 },
        { freq: 659.25, at: 0.22, dur: 0.38, type: 'triangle', gain: 0.85 },
      ], vol);
    } else if (tone === 'gong_rise') {
      playNoteSeq(ctx, [
        { freq: 146.83, at: 0, dur: 0.68, type: 'sine', gain: 1.0 },
        { freq: 293.66, at: 0.02, dur: 0.55, type: 'triangle', gain: 0.48 },
        { freq: 587.33, at: 0.06, dur: 0.42, type: 'sine', gain: 0.28 },
      ], vol);
    } else if (tone === 'drum_call') {
      playNoteSeq(ctx, [
        { freq: 190, at: 0, dur: 0.12, type: 'triangle', gain: 0.95 },
        { freq: 245, at: 0.15, dur: 0.16, type: 'triangle', gain: 1.0 },
        { freq: 392, at: 0.31, dur: 0.26, type: 'sine', gain: 0.65 },
      ], vol);
    } else if (tone === 'velvet_ready') {
      playNoteSeq(ctx, [
        { freq: 523.25, at: 0, dur: 0.26, type: 'sine', gain: 0.5 },
        { freq: 659.25, at: 0.14, dur: 0.34, type: 'sine', gain: 0.55 },
      ], vol);
    }
    return;
  }

  // Other Room / Club / Table Starting Alert Tones
  if (category === 'otherGameAlert') {
    if (tone === 'gentle_ping') {
      playNoteSeq(ctx, [
        { freq: 784, at: 0, dur: 0.22, type: 'sine', gain: 0.65 },
      ], vol);
    } else if (tone === 'double_bell') {
      playNoteSeq(ctx, [
        { freq: 740, at: 0, dur: 0.14, type: 'sine', gain: 0.65 },
        { freq: 988, at: 0.12, dur: 0.24, type: 'sine', gain: 0.72 },
      ], vol);
    } else if (tone === 'club_horn') {
      playNoteSeq(ctx, [
        { freq: 392, at: 0, dur: 0.18, type: 'triangle', gain: 0.75 },
        { freq: 523.25, at: 0.16, dur: 0.28, type: 'triangle', gain: 0.85 },
      ], vol);
    } else if (tone === 'soft_chime') {
      playNoteSeq(ctx, [
        { freq: 1046.5, at: 0, dur: 0.3, type: 'sine', gain: 0.42 },
        { freq: 1318.5, at: 0.08, dur: 0.28, type: 'sine', gain: 0.32 },
      ], vol);
    }
  }
}

type LocalAlertPreviewListener = () => void;
const alertPreviewListeners = new Set<LocalAlertPreviewListener>();

export function subscribeLiveGameAlertPreview(fn: LocalAlertPreviewListener): () => void {
  alertPreviewListeners.add(fn);
  return () => {
    alertPreviewListeners.delete(fn);
  };
}

export function triggerLiveGameAlertPreview(): void {
  alertPreviewListeners.forEach((fn) => fn());
}


