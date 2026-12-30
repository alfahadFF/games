import { playAlertTone, setAudioStudioProMasterMuted, speakCommentary } from './audioStudioPro';
import { emitMatchEvidenceAudioEvent } from './matchEvidence';

export type CardSoundPresetId = 'classic' | 'crisp_snap' | 'velvet_slide' | 'royal_wood';
export type BadgeSoundPresetId = 'golden_fanfare' | 'crystal_chime' | 'orchestral_rise' | 'arcade_spark';
export type TableAmbiencePresetId =
  | 'silent'
  | 'majlis_warm'
  | 'royal_lounge'
  | 'night_breeze'
  | 'championship_crowd';
export type VictorySoundPresetId =
  | 'majestic_triumph'
  | 'royal_coronation'
  | 'stadium_fireworks'
  | 'lightning_glory'
  | 'spatial_3d_crown';
export type PowerEffectId = 'sword_power' | 'ko_strike' | 'falcon' | 'dragon' | 'lion';
export type PowerTriggerChoice = PowerEffectId | 'off';
export type PowerSituationKey = 'clutch_steal' | 'attempt_foiled' | 'victory';
export type PowerVisualContext = 'manual' | 'clutch_steal' | 'attempt_foiled' | 'victory';

export interface PowerSoundTuning {
  echoLevel: number; // 0 to 1 (0.01 step precision)
  toneShift: number; // -6 to +6 semitones (0.5 step precision)
}

export interface AudioPresetMeta<T extends string> {
  id: T;
  label: string;
  tag: string;
  description: string;
}

export interface AudioPreferences {
  masterVolume: number; // 0.1 to 1
  cardPreset: CardSoundPresetId;
  cardEchoLevel: number; // 0 to 1
  cardToneShift: number; // -5 to +5 semitones
  badgePreset: BadgeSoundPresetId;
  badgeEchoLevel: number; // 0 to 1
  badgeToneShift: number; // -5 to +5 semitones
  tableAmbiencePreset: TableAmbiencePresetId;
  tableAmbienceVolume: number; // 0.05 to 1
  tableAmbienceWarmth: number; // 0 to 1
  victoryPreset: VictorySoundPresetId;
  victoryEchoLevel: number; // 0 to 1
  victoryToneShift: number; // -5 to +5 semitones
  activePowerEffect: PowerEffectId;
  uiSoundsEnabled: boolean;
  cardSoundsEnabled: boolean;
  autoPowerTriggersEnabled: boolean;
  powerFxEnabledInGame: boolean;
  koSoundEnabled: boolean;
  majorEventsSoundEnabled: boolean;
  powerTriggers: Record<PowerSituationKey, PowerTriggerChoice>;
  powerTuning: Record<PowerEffectId, PowerSoundTuning>;
  powerEchoLevel: number; // mirrors activePowerEffect.echoLevel for compatibility
  powerToneShift: number; // mirrors activePowerEffect.toneShift for compatibility
  playPowerOnVictory: boolean;
}

export const CARD_SOUND_PRESETS: AudioPresetMeta<CardSoundPresetId>[] = [
  {
    id: 'classic',
    label: 'الكلاسيكي المتوازن',
    tag: 'افتراضي',
    description: 'نبرة رمي متوازنة وواضحة لكل أوراق الشدة.',
  },
  {
    id: 'crisp_snap',
    label: 'خطفة الورق الاحترافية',
    tag: 'احترافي',
    description: 'صوت رمي خاطف وسريع يحاكي ضرب الورقة على الطاولة.',
  },
  {
    id: 'velvet_slide',
    label: 'انزلاق مخملي ناعم',
    tag: 'ناعم',
    description: 'سحبة هادئة ولطيفة على البساط تناسب الجلسات الطويلة.',
  },
  {
    id: 'royal_wood',
    label: 'نقرة الطاولة الملكية',
    tag: 'فاخر',
    description: 'رنين خشبي دافئ وعميق يبرز لحظة وضع الورقة الحاسمة.',
  },
];

export const BADGE_SOUND_PRESETS: AudioPresetMeta<BadgeSoundPresetId>[] = [
  {
    id: 'golden_fanfare',
    label: 'النفير الذهبي الكلاسيكي',
    tag: 'افتراضي',
    description: 'تدرّج موسيقي ذهبي احتفالي عند فتح الأوسمة الجديدة.',
  },
  {
    id: 'crystal_chime',
    label: 'رنين الكريستال الملكي',
    tag: 'كريستال',
    description: 'أجراس بلورية صافية عالية النقاء وبريق تصاعدي.',
  },
  {
    id: 'orchestral_rise',
    label: 'صعود الأبطال الأوركسترالي',
    tag: 'ملحمي',
    description: 'تآلف طبقي غني يمنح لحظة التتويج طابعاً بطولياً.',
  },
  {
    id: 'arcade_spark',
    label: 'وميض الانتصار السريع',
    tag: 'سريع',
    description: 'نغمة احتفالية مشرقة وسريعة بإيقاع عصري.',
  },
];

export const TABLE_AMBIENCE_PRESETS: AudioPresetMeta<TableAmbiencePresetId>[] = [
  {
    id: 'silent',
    label: 'هدوء تام',
    tag: 'صامت',
    description: 'إيقاف جميع مؤثرات خلفية الطاولة للتركيز الكامل.',
  },
  {
    id: 'majlis_warm',
    label: 'مجلس السمر الدافئ',
    tag: 'مجلس',
    description: 'رنين دافئ خافت يحاكي هدوء الجلسات التراثية ودفء المجالس.',
  },
  {
    id: 'royal_lounge',
    label: 'صالة القصر الهادئة',
    tag: 'فاخر',
    description: 'نغمات خلفية مخملية متناغمة تمنح الطاولة فخامة ووقاراً.',
  },
  {
    id: 'night_breeze',
    label: 'نسيم الليل الهادئ',
    tag: 'ليلي',
    description: 'همس هوائي متموج ولطيف مناسب لجولات الشطرنج والذكاء.',
  },
  {
    id: 'championship_crowd',
    label: 'أجواء البطولة الكبرى',
    tag: 'حماسي',
    description: 'خلفية قاعة منافسات مفعمة بالتركيز والنبض التنافسي.',
  },
];

export const VICTORY_SOUND_PRESETS: AudioPresetMeta<VictorySoundPresetId>[] = [
  {
    id: 'majestic_triumph',
    label: 'انتصار الأبطال الكلاسيكي',
    tag: 'افتراضي',
    description: 'تدرّج نصر متصاعد ومألوف يتوّج الفوز في كل الجولات.',
  },
  {
    id: 'royal_coronation',
    label: 'تتويج الملوك الفاخر',
    tag: 'ملكي',
    description: 'طبول وأجراس احتفالية فخمة مع رنين نهائي مهيب.',
  },
  {
    id: 'stadium_fireworks',
    label: 'مفرقعات واحتفال المنصة',
    tag: 'احتفالي',
    description: 'شرارات متلاحقة وبريق ألعاب نارية مع نغمة فرح متصاعدة.',
  },
  {
    id: 'lightning_glory',
    label: 'هتاف الفوز الخاطف',
    tag: 'حماسي',
    description: 'انفجار موسيقي سريع وحماسي يليق بانتصارات التحديات السريعة.',
  },
  {
    id: 'spatial_3d_crown',
    label: 'احتفال ثلاثي الأبعاد ملكي',
    tag: '٣D مكاني',
    description: 'نغمة انتصار محيطية تدور حولك بأجراس ذهبية وتصفيق بطولات فخم.',
  },
];

export const POWER_EFFECT_PRESETS: AudioPresetMeta<PowerEffectId>[] = [
  {
    id: 'sword_power',
    label: 'قوة السيف',
    tag: 'سلاح حاد',
    description: 'سحب نصل فولاذي لامع وصليل سيف مزدوج برنين معدني قاطع.',
  },
  {
    id: 'ko_strike',
    label: 'الضربة القاضية',
    tag: 'ضربة قاضية',
    description: 'اندفاع هوائي خاطف يتبعه ارتطام زلزالي ثقيل ينهي المواجهة.',
  },
  {
    id: 'falcon',
    label: 'صقر',
    tag: 'انقضاض',
    description: 'صيحة صقر حادة شاهقة تتبعها رفرفة أجنحة سريعة تخترق الهواء.',
  },
  {
    id: 'dragon',
    label: 'تنين',
    tag: 'أسطوري',
    description: 'زئير تنين عميق يهز الأركان مع نفث لهب ناري متوهّج.',
  },
  {
    id: 'lion',
    label: 'أسد',
    tag: 'هيبة',
    description: 'زئير أسد مهيب وقوي بنبرة صدرية غليظة تفرض الهيبة على الطاولة.',
  },
];

export const DEFAULT_POWER_TUNING: Record<PowerEffectId, PowerSoundTuning> = {
  sword_power: { echoLevel: 0.45, toneShift: 0 },
  ko_strike: { echoLevel: 0.6, toneShift: -1 },
  falcon: { echoLevel: 0.55, toneShift: 1 },
  dragon: { echoLevel: 0.72, toneShift: -1.5 },
  lion: { echoLevel: 0.62, toneShift: -0.5 },
};

const AUDIO_PREFS_STORAGE_KEY = 'alfa_audio_prefs_v2';

const DEFAULT_AUDIO_PREFS: AudioPreferences = {
  masterVolume: 0.85,
  cardPreset: 'classic',
  cardEchoLevel: 0.25,
  cardToneShift: 0,
  badgePreset: 'golden_fanfare',
  badgeEchoLevel: 0.45,
  badgeToneShift: 0,
  tableAmbiencePreset: 'silent',
  tableAmbienceVolume: 0.45,
  tableAmbienceWarmth: 0.55,
  victoryPreset: 'majestic_triumph',
  victoryEchoLevel: 0.5,
  victoryToneShift: 0,
  activePowerEffect: 'sword_power',
  uiSoundsEnabled: false,
  cardSoundsEnabled: false,
  autoPowerTriggersEnabled: false,
  powerFxEnabledInGame: false,
  koSoundEnabled: false,
  majorEventsSoundEnabled: false,
  powerTriggers: {
    clutch_steal: 'off',
    attempt_foiled: 'off',
    victory: 'off',
  },
  powerTuning: {
    sword_power: { ...DEFAULT_POWER_TUNING.sword_power },
    ko_strike: { ...DEFAULT_POWER_TUNING.ko_strike },
    falcon: { ...DEFAULT_POWER_TUNING.falcon },
    dragon: { ...DEFAULT_POWER_TUNING.dragon },
    lion: { ...DEFAULT_POWER_TUNING.lion },
  },
  powerEchoLevel: DEFAULT_POWER_TUNING.sword_power.echoLevel,
  powerToneShift: DEFAULT_POWER_TUNING.sword_power.toneShift,
  playPowerOnVictory: false,
};

function clampUnit(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(1, Math.max(0, Math.round(val * 100) / 100));
}

function clampSemitones(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(5, Math.max(-5, Math.round(val)));
}

function clampFineSemitones(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(6, Math.max(-6, Math.round(val * 2) / 2));
}

function loadAudioPrefs(): AudioPreferences {
  if (typeof window === 'undefined') {
    return {
      ...DEFAULT_AUDIO_PREFS,
      powerTuning: {
        sword_power: { ...DEFAULT_POWER_TUNING.sword_power },
        ko_strike: { ...DEFAULT_POWER_TUNING.ko_strike },
        falcon: { ...DEFAULT_POWER_TUNING.falcon },
        dragon: { ...DEFAULT_POWER_TUNING.dragon },
        lion: { ...DEFAULT_POWER_TUNING.lion },
      },
    };
  }
  try {
    const raw = window.localStorage.getItem(AUDIO_PREFS_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_AUDIO_PREFS,
        powerTuning: {
          sword_power: { ...DEFAULT_POWER_TUNING.sword_power },
          ko_strike: { ...DEFAULT_POWER_TUNING.ko_strike },
          falcon: { ...DEFAULT_POWER_TUNING.falcon },
          dragon: { ...DEFAULT_POWER_TUNING.dragon },
          lion: { ...DEFAULT_POWER_TUNING.lion },
        },
      };
    }
    const parsed = JSON.parse(raw) as Omit<Partial<AudioPreferences>, 'activePowerEffect'> & {
      activePowerEffect?: string;
    };
    const cardIds = new Set<CardSoundPresetId>(['classic', 'crisp_snap', 'velvet_slide', 'royal_wood']);
    const badgeIds = new Set<BadgeSoundPresetId>([
      'golden_fanfare',
      'crystal_chime',
      'orchestral_rise',
      'arcade_spark',
    ]);
    const ambienceIds = new Set<TableAmbiencePresetId>([
      'silent',
      'majlis_warm',
      'royal_lounge',
      'night_breeze',
      'championship_crowd',
    ]);
    const victoryIds = new Set<VictorySoundPresetId>([
      'majestic_triumph',
      'royal_coronation',
      'stadium_fireworks',
      'lightning_glory',
    ]);
    const powerIds = new Set<PowerEffectId>([
      'sword_power',
      'ko_strike',
      'falcon',
      'dragon',
      'lion',
    ]);

    let resolvedActivePower: PowerEffectId = DEFAULT_AUDIO_PREFS.activePowerEffect;
    if (parsed.activePowerEffect === 'sword_ko') {
      resolvedActivePower = 'sword_power';
    } else if (
      parsed.activePowerEffect &&
      powerIds.has(parsed.activePowerEffect as PowerEffectId)
    ) {
      resolvedActivePower = parsed.activePowerEffect as PowerEffectId;
    }

    const rawTuning = parsed.powerTuning ?? ({} as Partial<Record<PowerEffectId, PowerSoundTuning>>);
    const powerTuning: Record<PowerEffectId, PowerSoundTuning> = {
      sword_power: {
        echoLevel: clampUnit(
          rawTuning.sword_power?.echoLevel,
          DEFAULT_POWER_TUNING.sword_power.echoLevel
        ),
        toneShift: clampFineSemitones(
          rawTuning.sword_power?.toneShift,
          DEFAULT_POWER_TUNING.sword_power.toneShift
        ),
      },
      ko_strike: {
        echoLevel: clampUnit(
          rawTuning.ko_strike?.echoLevel,
          DEFAULT_POWER_TUNING.ko_strike.echoLevel
        ),
        toneShift: clampFineSemitones(
          rawTuning.ko_strike?.toneShift,
          DEFAULT_POWER_TUNING.ko_strike.toneShift
        ),
      },
      falcon: {
        echoLevel: clampUnit(rawTuning.falcon?.echoLevel, DEFAULT_POWER_TUNING.falcon.echoLevel),
        toneShift: clampFineSemitones(
          rawTuning.falcon?.toneShift,
          DEFAULT_POWER_TUNING.falcon.toneShift
        ),
      },
      dragon: {
        echoLevel: clampUnit(rawTuning.dragon?.echoLevel, DEFAULT_POWER_TUNING.dragon.echoLevel),
        toneShift: clampFineSemitones(
          rawTuning.dragon?.toneShift,
          DEFAULT_POWER_TUNING.dragon.toneShift
        ),
      },
      lion: {
        echoLevel: clampUnit(rawTuning.lion?.echoLevel, DEFAULT_POWER_TUNING.lion.echoLevel),
        toneShift: clampFineSemitones(
          rawTuning.lion?.toneShift,
          DEFAULT_POWER_TUNING.lion.toneShift
        ),
      },
    };

    const activeTune = powerTuning[resolvedActivePower];

    const validTriggerChoices = new Set<PowerTriggerChoice>([
      'off',
      'sword_power',
      'ko_strike',
      'falcon',
      'dragon',
      'lion',
    ]);
    const legacyPlayVictory =
      typeof parsed.playPowerOnVictory === 'boolean'
        ? parsed.playPowerOnVictory
        : DEFAULT_AUDIO_PREFS.playPowerOnVictory;
    const rawTriggers = parsed.powerTriggers as Partial<Record<PowerSituationKey, PowerTriggerChoice>> | undefined;
    const powerTriggers: Record<PowerSituationKey, PowerTriggerChoice> = {
      clutch_steal:
        rawTriggers?.clutch_steal && validTriggerChoices.has(rawTriggers.clutch_steal)
          ? rawTriggers.clutch_steal
          : DEFAULT_AUDIO_PREFS.powerTriggers.clutch_steal,
      attempt_foiled:
        rawTriggers?.attempt_foiled && validTriggerChoices.has(rawTriggers.attempt_foiled)
          ? rawTriggers.attempt_foiled
          : DEFAULT_AUDIO_PREFS.powerTriggers.attempt_foiled,
      victory:
        rawTriggers?.victory && validTriggerChoices.has(rawTriggers.victory)
          ? rawTriggers.victory
          : legacyPlayVictory
            ? resolvedActivePower
            : DEFAULT_AUDIO_PREFS.powerTriggers.victory,
    };

    return {
      masterVolume:
        typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)
          ? Math.min(1, Math.max(0.1, parsed.masterVolume))
          : DEFAULT_AUDIO_PREFS.masterVolume,
      cardPreset:
        parsed.cardPreset && cardIds.has(parsed.cardPreset)
          ? parsed.cardPreset
          : DEFAULT_AUDIO_PREFS.cardPreset,
      cardEchoLevel: clampUnit(parsed.cardEchoLevel, DEFAULT_AUDIO_PREFS.cardEchoLevel),
      cardToneShift: clampSemitones(parsed.cardToneShift, DEFAULT_AUDIO_PREFS.cardToneShift),
      badgePreset:
        parsed.badgePreset && badgeIds.has(parsed.badgePreset)
          ? parsed.badgePreset
          : DEFAULT_AUDIO_PREFS.badgePreset,
      badgeEchoLevel: clampUnit(parsed.badgeEchoLevel, DEFAULT_AUDIO_PREFS.badgeEchoLevel),
      badgeToneShift: clampSemitones(parsed.badgeToneShift, DEFAULT_AUDIO_PREFS.badgeToneShift),
      tableAmbiencePreset:
        parsed.tableAmbiencePreset && ambienceIds.has(parsed.tableAmbiencePreset)
          ? parsed.tableAmbiencePreset
          : DEFAULT_AUDIO_PREFS.tableAmbiencePreset,
      tableAmbienceVolume: Math.max(
        0.05,
        clampUnit(parsed.tableAmbienceVolume, DEFAULT_AUDIO_PREFS.tableAmbienceVolume)
      ),
      tableAmbienceWarmth: clampUnit(
        parsed.tableAmbienceWarmth,
        DEFAULT_AUDIO_PREFS.tableAmbienceWarmth
      ),
      victoryPreset:
        parsed.victoryPreset && victoryIds.has(parsed.victoryPreset)
          ? parsed.victoryPreset
          : DEFAULT_AUDIO_PREFS.victoryPreset,
      victoryEchoLevel: clampUnit(parsed.victoryEchoLevel, DEFAULT_AUDIO_PREFS.victoryEchoLevel),
      victoryToneShift: clampSemitones(
        parsed.victoryToneShift,
        DEFAULT_AUDIO_PREFS.victoryToneShift
      ),
      activePowerEffect: resolvedActivePower,
      uiSoundsEnabled:
        typeof parsed.uiSoundsEnabled === 'boolean'
          ? parsed.uiSoundsEnabled
          : DEFAULT_AUDIO_PREFS.uiSoundsEnabled,
      cardSoundsEnabled:
        typeof parsed.cardSoundsEnabled === 'boolean'
          ? parsed.cardSoundsEnabled
          : DEFAULT_AUDIO_PREFS.cardSoundsEnabled,
      autoPowerTriggersEnabled:
        typeof parsed.autoPowerTriggersEnabled === 'boolean'
          ? parsed.autoPowerTriggersEnabled
          : DEFAULT_AUDIO_PREFS.autoPowerTriggersEnabled,
      powerFxEnabledInGame:
        typeof parsed.powerFxEnabledInGame === 'boolean'
          ? parsed.powerFxEnabledInGame
          : DEFAULT_AUDIO_PREFS.powerFxEnabledInGame,
      koSoundEnabled:
        typeof parsed.koSoundEnabled === 'boolean'
          ? parsed.koSoundEnabled
          : DEFAULT_AUDIO_PREFS.koSoundEnabled,
      majorEventsSoundEnabled:
        typeof parsed.majorEventsSoundEnabled === 'boolean'
          ? parsed.majorEventsSoundEnabled
          : DEFAULT_AUDIO_PREFS.majorEventsSoundEnabled,
      powerTriggers,
      powerTuning,
      powerEchoLevel: activeTune.echoLevel,
      powerToneShift: activeTune.toneShift,
      playPowerOnVictory: powerTriggers.victory !== 'off',
    };
  } catch {
    return {
      ...DEFAULT_AUDIO_PREFS,
      powerTriggers: { ...DEFAULT_AUDIO_PREFS.powerTriggers },
      powerTuning: {
        sword_power: { ...DEFAULT_POWER_TUNING.sword_power },
        ko_strike: { ...DEFAULT_POWER_TUNING.ko_strike },
        falcon: { ...DEFAULT_POWER_TUNING.falcon },
        dragon: { ...DEFAULT_POWER_TUNING.dragon },
        lion: { ...DEFAULT_POWER_TUNING.lion },
      },
    };
  }
}

function saveAudioPrefs(prefs: AudioPreferences) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

type EchoCategory = 'card' | 'badge' | 'victory' | 'power';

interface EchoBusNodes {
  input: GainNode;
  wetGain: GainNode;
  feedbackA: GainNode;
  feedbackB: GainNode;
}

interface ActiveAmbienceGraph {
  preset: TableAmbiencePresetId;
  masterGain: GainNode;
  filter: BiquadFilterNode;
  stopNodes: Array<{ stop: () => void }>;
  disconnectNodes: AudioNode[];
}

export interface PowerTriggerEvent {
  id: number;
  effect: PowerEffectId;
  context: PowerVisualContext;
  isPreview: boolean;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = true;
  private prefs: AudioPreferences = loadAudioPrefs();
  private listeners = new Set<() => void>();
  private armedListeners = new Set<() => void>();
  private powerTriggerListeners = new Set<(event: PowerTriggerEvent) => void>();
  private powerTriggerSeq = 0;
  private lastClutchBurstAt = 0;
  private lastSpatial3DAt = 0;
  private armedNextMoveEffect: PowerEffectId | null = null;
  private humanArenaActionAt = 0;
  private echoBuses: Partial<Record<EchoCategory, EchoBusNodes>> = {};
  private ambienceGraph: ActiveAmbienceGraph | null = null;
  private ambiencePlaying = false;

  constructor() {
    setAudioStudioProMasterMuted(this.muted);
  }

  subscribePrefs(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeArmedEffect(listener: () => void): () => void {
    this.armedListeners.add(listener);
    return () => {
      this.armedListeners.delete(listener);
    };
  }

  getArmedNextEffect(): PowerEffectId | null {
    return this.armedNextMoveEffect;
  }

  armNextMoveEffect(effect: PowerEffectId | null) {
    this.armedNextMoveEffect = effect;
    this.armedListeners.forEach((fn) => fn());
  }

  markHumanArenaAction() {
    this.humanArenaActionAt = Date.now();
  }

  private consumeArmedEffectIfHumanMove() {
    if (!this.armedNextMoveEffect) return;
    if (Date.now() - this.humanArenaActionAt > 450) return;
    const effectToFire = this.armedNextMoveEffect;
    this.armedNextMoveEffect = null;
    this.humanArenaActionAt = 0;
    this.lastClutchBurstAt = Date.now();
    this.armedListeners.forEach((fn) => fn());
    // Player explicitly armed this effect for their own move
    this.powerEffect(effectToFire, 'manual', true);
  }

  subscribePowerTrigger(listener: (event: PowerTriggerEvent) => void): () => void {
    this.powerTriggerListeners.add(listener);
    return () => {
      this.powerTriggerListeners.delete(listener);
    };
  }

  private emitPowerTrigger(
    effect: PowerEffectId,
    isPreview: boolean,
    context: PowerVisualContext = 'manual'
  ) {
    const event: PowerTriggerEvent = {
      id: ++this.powerTriggerSeq,
      effect,
      context,
      isPreview,
    };
    this.powerTriggerListeners.forEach((fn) => fn(event));
  }

  private notifyPrefs() {
    this.listeners.forEach((fn) => fn());
  }

  setMuted(value: boolean) {
    this.muted = value;
    setAudioStudioProMasterMuted(value);
    if (value) {
      this.stopTableAmbience(true);
    }
    this.notifyPrefs();
  }

  isMuted() {
    return this.muted;
  }

  isAmbiencePlaying() {
    return this.ambiencePlaying;
  }

  getPrefs(): AudioPreferences {
    return {
      ...this.prefs,
      powerTriggers: { ...this.prefs.powerTriggers },
      powerTuning: {
        sword_power: { ...this.prefs.powerTuning.sword_power },
        ko_strike: { ...this.prefs.powerTuning.ko_strike },
        falcon: { ...this.prefs.powerTuning.falcon },
        dragon: { ...this.prefs.powerTuning.dragon },
        lion: { ...this.prefs.powerTuning.lion },
      },
    };
  }

  getPowerTuning(effect: PowerEffectId): PowerSoundTuning {
    return { ...this.prefs.powerTuning[effect] };
  }

  setMasterVolume(vol: number) {
    const clamped = Math.min(1, Math.max(0.1, Math.round(vol * 100) / 100));
    this.prefs = { ...this.prefs, masterVolume: clamped };
    this.syncAmbienceParams();
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setCardSoundPreset(preset: CardSoundPresetId) {
    this.prefs = { ...this.prefs, cardPreset: preset };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setCardEchoLevel(level: number) {
    this.prefs = { ...this.prefs, cardEchoLevel: clampUnit(level, 0.25) };
    this.syncEchoBus('card');
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setCardToneShift(semitones: number) {
    this.prefs = { ...this.prefs, cardToneShift: clampSemitones(semitones, 0) };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setBadgeSoundPreset(preset: BadgeSoundPresetId) {
    this.prefs = { ...this.prefs, badgePreset: preset };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setBadgeEchoLevel(level: number) {
    this.prefs = { ...this.prefs, badgeEchoLevel: clampUnit(level, 0.45) };
    this.syncEchoBus('badge');
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setBadgeToneShift(semitones: number) {
    this.prefs = { ...this.prefs, badgeToneShift: clampSemitones(semitones, 0) };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setTableAmbiencePreset(preset: TableAmbiencePresetId) {
    this.prefs = { ...this.prefs, tableAmbiencePreset: preset };
    saveAudioPrefs(this.prefs);
    if (preset === 'silent') {
      this.stopTableAmbience();
    } else if (this.ambiencePlaying) {
      this.startTableAmbience(true);
    }
    this.notifyPrefs();
  }

  setTableAmbienceVolume(vol: number) {
    this.prefs = {
      ...this.prefs,
      tableAmbienceVolume: Math.max(0.05, clampUnit(vol, 0.45)),
    };
    this.syncAmbienceParams();
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setTableAmbienceWarmth(warmth: number) {
    this.prefs = {
      ...this.prefs,
      tableAmbienceWarmth: clampUnit(warmth, 0.55),
    };
    this.syncAmbienceParams();
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setVictorySoundPreset(preset: VictorySoundPresetId) {
    this.prefs = { ...this.prefs, victoryPreset: preset };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setVictoryEchoLevel(level: number) {
    this.prefs = { ...this.prefs, victoryEchoLevel: clampUnit(level, 0.5) };
    this.syncEchoBus('victory');
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setVictoryToneShift(semitones: number) {
    this.prefs = { ...this.prefs, victoryToneShift: clampSemitones(semitones, 0) };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setActivePowerEffect(effect: PowerEffectId) {
    const activeTune = this.prefs.powerTuning[effect];
    this.prefs = {
      ...this.prefs,
      activePowerEffect: effect,
      powerEchoLevel: activeTune.echoLevel,
      powerToneShift: activeTune.toneShift,
    };
    this.syncEchoBus('power', activeTune.echoLevel);
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setUiSoundsEnabled(enabled: boolean) {
    this.prefs = { ...this.prefs, uiSoundsEnabled: enabled };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setCardSoundsEnabled(enabled: boolean) {
    this.prefs = { ...this.prefs, cardSoundsEnabled: enabled };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setAutoPowerTriggersEnabled(enabled: boolean) {
    this.prefs = { ...this.prefs, autoPowerTriggersEnabled: enabled };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setPowerFxEnabledInGame(enabled: boolean) {
    this.prefs = { ...this.prefs, powerFxEnabledInGame: enabled };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setKoSoundEnabled(enabled: boolean) {
    this.prefs = { ...this.prefs, koSoundEnabled: enabled };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  isKoSoundEnabled(): boolean {
    return this.prefs.koSoundEnabled;
  }

  setMajorEventsSoundEnabled(enabled: boolean) {
    this.prefs = { ...this.prefs, majorEventsSoundEnabled: enabled };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  isMajorEventsSoundEnabled(): boolean {
    return this.prefs.majorEventsSoundEnabled;
  }

  setPowerEffectEcho(effect: PowerEffectId, level: number) {
    const prev = this.prefs.powerTuning[effect];
    const nextEcho = clampUnit(level, prev.echoLevel);
    const nextTuning: Record<PowerEffectId, PowerSoundTuning> = {
      ...this.prefs.powerTuning,
      [effect]: { ...prev, echoLevel: nextEcho },
    };
    this.prefs = {
      ...this.prefs,
      powerTuning: nextTuning,
      powerEchoLevel:
        effect === this.prefs.activePowerEffect ? nextEcho : this.prefs.powerEchoLevel,
    };
    this.syncEchoBus('power', nextEcho);
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setPowerEffectTone(effect: PowerEffectId, semitones: number) {
    const prev = this.prefs.powerTuning[effect];
    const nextTone = clampFineSemitones(semitones, prev.toneShift);
    const nextTuning: Record<PowerEffectId, PowerSoundTuning> = {
      ...this.prefs.powerTuning,
      [effect]: { ...prev, toneShift: nextTone },
    };
    this.prefs = {
      ...this.prefs,
      powerTuning: nextTuning,
      powerToneShift:
        effect === this.prefs.activePowerEffect ? nextTone : this.prefs.powerToneShift,
    };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setPowerEchoLevel(level: number) {
    this.setPowerEffectEcho(this.prefs.activePowerEffect, level);
  }

  setPowerToneShift(semitones: number) {
    this.setPowerEffectTone(this.prefs.activePowerEffect, semitones);
  }

  resetPowerEffectTuning(effect: PowerEffectId) {
    const def = DEFAULT_POWER_TUNING[effect];
    const nextTuning: Record<PowerEffectId, PowerSoundTuning> = {
      ...this.prefs.powerTuning,
      [effect]: { ...def },
    };
    this.prefs = {
      ...this.prefs,
      powerTuning: nextTuning,
      powerEchoLevel:
        effect === this.prefs.activePowerEffect ? def.echoLevel : this.prefs.powerEchoLevel,
      powerToneShift:
        effect === this.prefs.activePowerEffect ? def.toneShift : this.prefs.powerToneShift,
    };
    this.syncEchoBus('power', def.echoLevel);
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setPowerSituationTrigger(situation: PowerSituationKey, choice: PowerTriggerChoice) {
    const nextTriggers: Record<PowerSituationKey, PowerTriggerChoice> = {
      ...this.prefs.powerTriggers,
      [situation]: choice,
    };
    this.prefs = {
      ...this.prefs,
      powerTriggers: nextTriggers,
      playPowerOnVictory: nextTriggers.victory !== 'off',
    };
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  setPlayPowerOnVictory(enabled: boolean) {
    const nextChoice: PowerTriggerChoice = enabled ? this.prefs.activePowerEffect : 'off';
    this.setPowerSituationTrigger('victory', nextChoice);
  }

  resetCategoryAudio(category: 'card' | 'badge' | 'ambience' | 'victory' | 'power') {
    if (category === 'card') {
      this.prefs = {
        ...this.prefs,
        cardEchoLevel: DEFAULT_AUDIO_PREFS.cardEchoLevel,
        cardToneShift: DEFAULT_AUDIO_PREFS.cardToneShift,
      };
      this.syncEchoBus('card');
    } else if (category === 'badge') {
      this.prefs = {
        ...this.prefs,
        badgeEchoLevel: DEFAULT_AUDIO_PREFS.badgeEchoLevel,
        badgeToneShift: DEFAULT_AUDIO_PREFS.badgeToneShift,
      };
      this.syncEchoBus('badge');
    } else if (category === 'ambience') {
      this.prefs = {
        ...this.prefs,
        tableAmbienceVolume: DEFAULT_AUDIO_PREFS.tableAmbienceVolume,
        tableAmbienceWarmth: DEFAULT_AUDIO_PREFS.tableAmbienceWarmth,
      };
      this.syncAmbienceParams();
    } else if (category === 'victory') {
      this.prefs = {
        ...this.prefs,
        victoryEchoLevel: DEFAULT_AUDIO_PREFS.victoryEchoLevel,
        victoryToneShift: DEFAULT_AUDIO_PREFS.victoryToneShift,
      };
      this.syncEchoBus('victory');
    } else {
      this.resetPowerEffectTuning(this.prefs.activePowerEffect);
      return;
    }
    saveAudioPrefs(this.prefs);
    this.notifyPrefs();
  }

  private getCtx(forceUnmuted = false): AudioContext | null {
    if ((!forceUnmuted && this.muted) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.echoBuses = {};
      this.ambienceGraph = null;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getEchoBus(ctx: AudioContext, category: EchoCategory, overrideLevel?: number): EchoBusNodes {
    const existing = this.echoBuses[category];
    if (existing) {
      return existing;
    }

    const input = ctx.createGain();
    const delayA = ctx.createDelay(1.2);
    const delayB = ctx.createDelay(1.2);
    const delayTimes: Record<EchoCategory, [number, number, number]> = {
      card: [0.068, 0.125, 3600],
      badge: [0.135, 0.245, 4400],
      victory: [0.155, 0.285, 4800],
      power: [0.145, 0.275, 3400],
    };
    const [tA, tB, cutoff] = delayTimes[category];
    delayA.delayTime.value = tA;
    delayB.delayTime.value = tB;

    const damping = ctx.createBiquadFilter();
    damping.type = 'lowpass';
    damping.frequency.value = cutoff;

    const feedbackA = ctx.createGain();
    const feedbackB = ctx.createGain();
    const wetGain = ctx.createGain();

    // Dual-tap damped echo network
    input.connect(delayA);
    delayA.connect(damping);
    delayA.connect(feedbackA);
    feedbackA.connect(delayB);

    delayB.connect(damping);
    delayB.connect(feedbackB);
    feedbackB.connect(delayA);

    damping.connect(wetGain);
    wetGain.connect(ctx.destination);

    const nodes: EchoBusNodes = { input, wetGain, feedbackA, feedbackB };
    this.echoBuses[category] = nodes;
    this.syncEchoBus(category, overrideLevel);
    return nodes;
  }

  private getEchoLevelFor(category: EchoCategory): number {
    switch (category) {
      case 'card':
        return this.prefs.cardEchoLevel;
      case 'badge':
        return this.prefs.badgeEchoLevel;
      case 'victory':
        return this.prefs.victoryEchoLevel;
      case 'power':
        return this.prefs.powerTuning[this.prefs.activePowerEffect].echoLevel;
    }
  }

  private syncEchoBus(category: EchoCategory, overrideLevel?: number) {
    const ctx = this.ctx;
    const bus = this.echoBuses[category];
    if (!ctx || !bus) return;
    const level =
      typeof overrideLevel === 'number' ? clampUnit(overrideLevel, 0.5) : this.getEchoLevelFor(category);
    const now = ctx.currentTime;
    const wetTarget = level <= 0.01 ? 0 : 0.12 + level * 0.58;
    const fbATarget = level <= 0.01 ? 0 : 0.16 + level * 0.44;
    const fbBTarget = level <= 0.01 ? 0 : 0.12 + level * 0.35;
    bus.wetGain.gain.setTargetAtTime(wetTarget, now, 0.012);
    bus.feedbackA.gain.setTargetAtTime(fbATarget, now, 0.012);
    bus.feedbackB.gain.setTargetAtTime(fbBTarget, now, 0.012);
  }

  private semitoneRatio(semitones: number): number {
    return Math.pow(2, semitones / 12);
  }

  // --- Continuous Procedural Table Background Ambience ---

  startTableAmbience(forceUnmuted = false, overridePreset?: TableAmbiencePresetId) {
    const preset = overridePreset ?? this.prefs.tableAmbiencePreset;
    if (preset === 'silent') {
      this.stopTableAmbience();
      return;
    }
    const ctx = this.getCtx(forceUnmuted);
    if (!ctx) return;

    this.tearDownAmbienceImmediate();

    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;

    const now = ctx.currentTime;
    const targetGain = this.computeAmbienceGain();
    const targetCutoff = this.computeAmbienceCutoff(preset);

    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(Math.max(0.002, targetGain), now + 0.65);
    filter.frequency.setValueAtTime(targetCutoff, now);

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    const stopNodes: Array<{ stop: () => void }> = [];
    const disconnectNodes: AudioNode[] = [filter, masterGain];

    const bufferLen = Math.floor(ctx.sampleRate * 2.5);
    const noiseBuffer = ctx.createBuffer(1, bufferLen, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.035 * white) / 1.035;
      data[i] = lastOut * 2.4;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuffer;
    noiseSrc.loop = true;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value =
      preset === 'night_breeze'
        ? 0.42
        : preset === 'championship_crowd'
          ? 0.5
          : preset === 'majlis_warm'
            ? 0.25
            : 0.2;

    noiseSrc.connect(noiseGain);
    noiseGain.connect(filter);
    noiseSrc.start(now);
    stopNodes.push(noiseSrc);
    disconnectNodes.push(noiseSrc, noiseGain);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = preset === 'night_breeze' ? 0.22 : preset === 'championship_crowd' ? 0.65 : 0.16;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = preset === 'night_breeze' ? 180 : 90;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);
    stopNodes.push(lfo);
    disconnectNodes.push(lfo, lfoGain);

    if (preset === 'majlis_warm') {
      [110, 164.81, 220].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.12 : 0.065;
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        stopNodes.push(osc);
        disconnectNodes.push(osc, g);
      });
    } else if (preset === 'royal_lounge') {
      [130.81, 196, 246.94, 293.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.1 : 0.05;
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        stopNodes.push(osc);
        disconnectNodes.push(osc, g);
      });
    } else if (preset === 'championship_crowd') {
      [82.41, 123.47].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.14 : 0.07;
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        stopNodes.push(osc);
        disconnectNodes.push(osc, g);
      });
    }

    this.ambienceGraph = {
      preset,
      masterGain,
      filter,
      stopNodes,
      disconnectNodes,
    };
    this.ambiencePlaying = true;
    this.notifyPrefs();
  }

  private computeAmbienceGain(): number {
    return Math.min(0.28, Math.max(0.01, this.prefs.tableAmbienceVolume * this.prefs.masterVolume * 0.22));
  }

  private computeAmbienceCutoff(preset: TableAmbiencePresetId): number {
    const baseMin = preset === 'night_breeze' ? 320 : preset === 'championship_crowd' ? 420 : 260;
    const span = preset === 'royal_lounge' ? 1100 : 950;
    return baseMin + this.prefs.tableAmbienceWarmth * span;
  }

  private syncAmbienceParams() {
    if (!this.ctx || !this.ambienceGraph || !this.ambiencePlaying) return;
    const now = this.ctx.currentTime;
    this.ambienceGraph.masterGain.gain.setTargetAtTime(this.computeAmbienceGain(), now, 0.06);
    this.ambienceGraph.filter.frequency.setTargetAtTime(
      this.computeAmbienceCutoff(this.ambienceGraph.preset),
      now,
      0.06
    );
  }

  private tearDownAmbienceImmediate() {
    if (!this.ambienceGraph) return;
    const old = this.ambienceGraph;
    this.ambienceGraph = null;
    old.stopNodes.forEach((n) => {
      try {
        n.stop();
      } catch {
        // Ignore already stopped
      }
    });
    old.disconnectNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // Ignore disconnect cleanup
      }
    });
  }

  stopTableAmbience(silentUpdate = false) {
    if (!this.ambienceGraph && !this.ambiencePlaying) return;
    const graph = this.ambienceGraph;
    this.ambiencePlaying = false;
    if (graph && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        graph.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore
      }
      this.ambienceGraph = null;
      window.setTimeout(() => {
        graph.stopNodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            // Ignore
          }
        });
        graph.disconnectNodes.forEach((n) => {
          try {
            n.disconnect();
          } catch {
            // Ignore
          }
        });
      }, 280);
    } else {
      this.tearDownAmbienceImmediate();
    }
    if (!silentUpdate) {
      this.notifyPrefs();
    }
  }

  togglePreviewAmbience(preset?: TableAmbiencePresetId) {
    if (this.ambiencePlaying && (!preset || this.ambienceGraph?.preset === preset)) {
      this.stopTableAmbience();
    } else {
      const chosen = preset ?? this.prefs.tableAmbiencePreset;
      if (chosen !== 'silent') {
        this.startTableAmbience(true, chosen);
      }
    }
  }

  // --- Core Sound Generators ---

  playTone(
    freq: number,
    duration = 0.08,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    forceUnmuted = false,
    echoCategory?: EchoCategory,
    overrideEchoLevel?: number
  ) {
    const ctx = this.getCtx(forceUnmuted);
    if (!ctx) return;
    const scaledVolume = Math.max(0.0005, volume * this.prefs.masterVolume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(36, Math.min(8200, freq)), now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledVolume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (echoCategory) {
      const echoLevel =
        typeof overrideEchoLevel === 'number'
          ? overrideEchoLevel
          : this.getEchoLevelFor(echoCategory);
      if (echoLevel > 0.01) {
        const bus = this.getEchoBus(ctx, echoCategory, echoLevel);
        this.syncEchoBus(echoCategory, echoLevel);
        gain.connect(bus.input);
      }
    }

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playSpatialTone(
    freq: number,
    duration = 0.2,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    pan = 0,
    forceUnmuted = false,
    echoCategory?: EchoCategory,
    overrideEchoLevel?: number
  ) {
    const ctx = this.getCtx(forceUnmuted);
    if (!ctx) return;
    const scaledVolume = Math.max(0.0005, volume * this.prefs.masterVolume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(36, Math.min(8200, freq)), now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledVolume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);

    const clampedPan = Math.max(-1, Math.min(1, pan));
    let outputNode: AudioNode = gain;
    if (typeof ctx.createStereoPanner === 'function') {
      try {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(clampedPan, now);
        gain.connect(panner);
        outputNode = panner;
      } catch {
        outputNode = gain;
      }
    }
    outputNode.connect(ctx.destination);

    if (echoCategory) {
      const echoLevel =
        typeof overrideEchoLevel === 'number'
          ? overrideEchoLevel
          : this.getEchoLevelFor(echoCategory);
      if (echoLevel > 0.01) {
        const bus = this.getEchoBus(ctx, echoCategory, echoLevel);
        this.syncEchoBus(echoCategory, echoLevel);
        outputNode.connect(bus.input);
      }
    }

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playPitchSweep(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    forceUnmuted = false,
    echoCategory?: EchoCategory,
    overrideEchoLevel?: number
  ) {
    const ctx = this.getCtx(forceUnmuted);
    if (!ctx) return;
    const scaledVolume = Math.max(0.0005, volume * this.prefs.masterVolume);
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(32, Math.min(8200, startFreq)), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(28, Math.min(8200, endFreq)), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(scaledVolume, now + Math.min(0.025, duration * 0.18));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (echoCategory) {
      const echoLevel =
        typeof overrideEchoLevel === 'number'
          ? overrideEchoLevel
          : this.getEchoLevelFor(echoCategory);
      if (echoLevel > 0.01) {
        const bus = this.getEchoBus(ctx, echoCategory, echoLevel);
        this.syncEchoBus(echoCategory, echoLevel);
        gain.connect(bus.input);
      }
    }

    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playFilteredNoise(
    duration = 0.055,
    filterFreq = 1800,
    q = 1.6,
    volume = 0.06,
    delay = 0,
    forceUnmuted = false,
    echoCategory?: EchoCategory,
    endFilterFreq?: number,
    overrideEchoLevel?: number
  ) {
    const ctx = this.getCtx(forceUnmuted);
    if (!ctx) return;
    const frameCount = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      channel[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startCut = Math.max(120, Math.min(8200, filterFreq));
    filter.frequency.setValueAtTime(startCut, now);
    if (typeof endFilterFreq === 'number') {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(120, Math.min(8200, endFilterFreq)),
        now + duration
      );
    }
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    const scaled = Math.max(0.0005, volume * this.prefs.masterVolume);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.exponentialRampToValueAtTime(scaled, now + Math.min(0.018, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    if (echoCategory) {
      const echoLevel =
        typeof overrideEchoLevel === 'number'
          ? overrideEchoLevel
          : this.getEchoLevelFor(echoCategory);
      if (echoLevel > 0.01) {
        const bus = this.getEchoBus(ctx, echoCategory, echoLevel);
        this.syncEchoBus(echoCategory, echoLevel);
        gain.connect(bus.input);
      }
    }

    source.start(now);
    source.stop(now + duration + 0.02);
  }

  click() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(540, 0.045, 'triangle', 0.06);
  }

  private playCardSignature(preset: CardSoundPresetId, forceUnmuted = false) {
    const ratio = this.semitoneRatio(this.prefs.cardToneShift);
    switch (preset) {
      case 'crisp_snap': {
        this.playFilteredNoise(0.045, 2900 * ratio, 1.4, 0.095, 0, forceUnmuted, 'card');
        this.playTone(760 * ratio, 0.038, 'triangle', 0.075, 0, forceUnmuted, 'card');
        this.playTone(1120 * ratio, 0.032, 'sine', 0.045, 0.014, forceUnmuted, 'card');
        break;
      }
      case 'velvet_slide': {
        this.playFilteredNoise(0.085, 1150 * ratio, 2.2, 0.06, 0, forceUnmuted, 'card');
        this.playTone(330 * ratio, 0.065, 'sine', 0.048, 0.012, forceUnmuted, 'card');
        this.playTone(465 * ratio, 0.05, 'sine', 0.035, 0.038, forceUnmuted, 'card');
        break;
      }
      case 'royal_wood': {
        this.playTone(165 * ratio, 0.075, 'triangle', 0.11, 0, forceUnmuted, 'card');
        this.playTone(255 * ratio, 0.055, 'sine', 0.07, 0.01, forceUnmuted, 'card');
        this.playFilteredNoise(0.03, 950 * ratio, 2.8, 0.055, 0, forceUnmuted, 'card');
        break;
      }
      case 'classic':
      default: {
        this.playTone(290 * ratio, 0.06, 'triangle', 0.08, 0, forceUnmuted, 'card');
        this.playTone(420 * ratio, 0.05, 'sine', 0.05, 0.02, forceUnmuted, 'card');
        break;
      }
    }
  }

  cardPlay(overridePreset?: CardSoundPresetId) {
    if (!this.muted && this.prefs.cardSoundsEnabled) {
      emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'صوت رمي ورقة', data: { sound: 'cardPlay' } });
      this.playCardSignature(overridePreset ?? this.prefs.cardPreset, false);
    }
    if (!overridePreset) {
      this.consumeArmedEffectIfHumanMove();
    }
  }

  previewCardSound(preset?: CardSoundPresetId) {
    this.playCardSignature(preset ?? this.prefs.cardPreset, true);
  }

  cardFlip() {
    if (this.muted || !this.prefs.cardSoundsEnabled) return;
    emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'صوت قلب ورقة', data: { sound: 'cardFlip' } });
    const ratio = this.semitoneRatio(this.prefs.cardToneShift);
    this.playFilteredNoise(0.055, 1950 * ratio, 1.8, 0.068, 0, false, 'card', 3600 * ratio);
    this.playTone(540 * ratio, 0.045, 'triangle', 0.048, 0.012, false, 'card');
    this.playTone(820 * ratio, 0.036, 'sine', 0.032, 0.032, false, 'card');
  }

  cardDraw(source: 'deck' | 'discard' = 'deck') {
    if (this.muted || !this.prefs.cardSoundsEnabled) return;
    emitMatchEvidenceAudioEvent({ kind: 'sound', label: `سحب من ${source === 'deck' ? 'الكوم' : 'الأرض'}`, data: { sound: 'cardDraw', source } });
    const ratio = this.semitoneRatio(this.prefs.cardToneShift);
    if (source === 'deck') {
      // Crisp light slide off the top of the draw deck + subtle air lift
      this.playFilteredNoise(0.085, 1650 * ratio, 2.0, 0.072, 0, false, 'card', 3400 * ratio);
      this.playPitchSweep(420 * ratio, 680 * ratio, 0.07, 'sine', 0.04, 0.01, false, 'card');
      this.playTone(980 * ratio, 0.028, 'triangle', 0.03, 0.055, false, 'card');
    } else {
      // Warmer velvet pickup flick from the table discard pile
      this.playFilteredNoise(0.095, 1180 * ratio, 1.9, 0.076, 0, false, 'card', 2400 * ratio);
      this.playPitchSweep(310 * ratio, 540 * ratio, 0.08, 'triangle', 0.052, 0.008, false, 'card');
      this.playTone(690 * ratio, 0.034, 'sine', 0.036, 0.05, false, 'card');
    }
  }

  cardDrop() {
    if (this.muted || !this.prefs.cardSoundsEnabled) return;
    emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'إنزال ورقة على الطاولة', data: { sound: 'cardDrop' } });
    const ratio = this.semitoneRatio(this.prefs.cardToneShift);
    // Soft low felt thump + crisp cardstock settle
    this.playPitchSweep(195 * ratio, 78 * ratio, 0.075, 'sine', 0.095, 0, false, 'card');
    this.playFilteredNoise(0.045, 1450 * ratio, 2.1, 0.068, 0.008, false, 'card', 720 * ratio);
    this.playTone(360 * ratio, 0.04, 'triangle', 0.04, 0.014, false, 'card');
  }

  cardSort() {
    if (this.muted || !this.prefs.cardSoundsEnabled) return;
    const ratio = this.semitoneRatio(this.prefs.cardToneShift);
    // Gentle paper tick while reordering cards in hand
    this.playFilteredNoise(0.035, 2850 * ratio, 2.6, 0.042, 0, false, 'card', 4100 * ratio);
    this.playTone(740 * ratio, 0.026, 'sine', 0.028, 0.004, false, 'card');
  }

  cardShuffleDeal(cardCount = 8) {
    if (this.muted || !this.prefs.cardSoundsEnabled) return;
    emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'توزيع الأوراق', data: { sound: 'cardShuffleDeal', cardCount } });
    const ratio = this.semitoneRatio(this.prefs.cardToneShift);
    const steps = Math.max(4, Math.min(10, cardCount));
    for (let i = 0; i < steps; i++) {
      const delay = i * 0.042;
      const pitchJitter = 1 + ((i % 3) - 1) * 0.08;
      this.playFilteredNoise(
        0.048,
        1900 * ratio * pitchJitter,
        2.1,
        0.052,
        delay,
        false,
        'card',
        3300 * ratio * pitchJitter
      );
      this.playTone(
        (390 + i * 24) * ratio,
        0.03,
        'triangle',
        0.024,
        delay + 0.006,
        false,
        'card'
      );
    }
  }

  trickWin(withCommentary = true) {
    // This method is used by gameplay captures and major moves. Round-summary
    // callers pass false because they are not necessarily successful moves.
    if (withCommentary) speakCommentary('majorMove');
    if (!this.muted && this.prefs.uiSoundsEnabled) {
      emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'صوت حسم اللمة', data: { sound: 'trickWin' } });
      this.playTone(440, 0.08, 'triangle', 0.08, 0);
      this.playTone(554.37, 0.09, 'triangle', 0.08, 0.06);
      this.playTone(659.25, 0.14, 'triangle', 0.09, 0.12);
    }
    const chosen = this.prefs.powerTriggers.clutch_steal;
    if (
      !this.muted &&
      this.prefs.autoPowerTriggersEnabled &&
      this.prefs.powerFxEnabledInGame &&
      chosen !== 'off'
    ) {
      const nowMs = Date.now();
      if (nowMs - this.lastClutchBurstAt > 900) {
        this.lastClutchBurstAt = nowMs;
        this.powerEffect(chosen, 'clutch_steal');
      }
    }
  }

  tileMerge(level = 1) {
    if (!this.muted && this.prefs.uiSoundsEnabled) {
      const base = 400 + level * 55;
      this.playTone(base, 0.07, 'sine', 0.07, 0);
      this.playTone(base * 1.35, 0.09, 'sine', 0.07, 0.04);
    }
    this.consumeArmedEffectIfHumanMove();
  }

  jump() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    gain.gain.setValueAtTime(0.08 * this.prefs.masterVolume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  coin() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(987.77, 0.07, 'sine', 0.07, 0);
    this.playTone(1318.51, 0.16, 'sine', 0.08, 0.06);
  }

  pop() {
    if (!this.muted && this.prefs.uiSoundsEnabled) {
      this.playTone(760, 0.06, 'sine', 0.09, 0);
      this.playTone(980, 0.05, 'triangle', 0.06, 0.03);
    }
    this.consumeArmedEffectIfHumanMove();
  }

  dice() {
    if (!this.muted && this.prefs.uiSoundsEnabled) {
      this.playTone(220, 0.04, 'square', 0.04, 0);
      this.playTone(310, 0.04, 'square', 0.04, 0.05);
      this.playTone(260, 0.05, 'square', 0.04, 0.1);
    }
    this.consumeArmedEffectIfHumanMove();
  }

  success() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(523.25, 0.09, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.09, 0.07);
  }

  error() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(210, 0.12, 'sawtooth', 0.06, 0);
    this.playTone(165, 0.16, 'sawtooth', 0.06, 0.09);
  }

  timerTick(urgent = false) {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    if (urgent) {
      this.playTone(960, 0.04, 'triangle', 0.075, 0);
      this.playTone(1240, 0.045, 'sine', 0.055, 0.045);
    } else {
      this.playTone(740, 0.035, 'triangle', 0.055, 0);
    }
  }

  timeoutAuto() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(340, 0.08, 'triangle', 0.07, 0);
    this.playTone(240, 0.12, 'sine', 0.06, 0.06);
  }

  playerJoined(isHuman = true) {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    if (isHuman) {
      this.playTone(523.25, 0.09, 'sine', 0.085, 0);
      this.playTone(659.25, 0.09, 'triangle', 0.075, 0.065);
      this.playTone(783.99, 0.11, 'sine', 0.085, 0.13);
      this.playTone(1046.5, 0.18, 'sine', 0.09, 0.2);
    } else {
      this.playTone(440, 0.08, 'triangle', 0.075, 0);
      this.playTone(659.25, 0.1, 'sine', 0.08, 0.06);
      this.playTone(880, 0.15, 'sine', 0.07, 0.13);
    }
  }

  roomReady() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(587.33, 0.1, 'triangle', 0.085, 0);
    this.playTone(739.99, 0.1, 'triangle', 0.08, 0.07);
    this.playTone(880, 0.12, 'sine', 0.085, 0.14);
    this.playTone(1174.66, 0.24, 'sine', 0.095, 0.21);
  }

  sectionSwitch(sectionKey = 'default') {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const baseFreqMap: Record<string, number> = {
      games: 440,
      challenges: 493.88,
      social: 523.25,
      store: 587.33,
    };
    const base = baseFreqMap[sectionKey] ?? 466.16;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(base, now + 0.085);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06 * this.prefs.masterVolume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    this.playTone(base * 1.5, 0.09, 'triangle', 0.045, 0.035);
  }

  tabSlide() {
    if (this.muted || !this.prefs.uiSoundsEnabled) return;
    this.playTone(460, 0.045, 'sine', 0.045, 0);
    this.playTone(690, 0.055, 'triangle', 0.04, 0.025);
  }

  private playBadgeSignature(preset: BadgeSoundPresetId, forceUnmuted = false) {
    const ratio = this.semitoneRatio(this.prefs.badgeToneShift);
    switch (preset) {
      case 'crystal_chime': {
        const notes = [880, 1108.73, 1318.51, 1760, 2217.46];
        notes.forEach((n, idx) => {
          this.playTone(n * ratio, 0.22 + idx * 0.03, 'sine', 0.075, idx * 0.055, forceUnmuted, 'badge');
        });
        break;
      }
      case 'orchestral_rise': {
        this.playTone(261.63 * ratio, 0.14, 'triangle', 0.09, 0, forceUnmuted, 'badge');
        this.playTone(329.63 * ratio, 0.14, 'triangle', 0.085, 0.055, forceUnmuted, 'badge');
        this.playTone(392.0 * ratio, 0.16, 'triangle', 0.09, 0.11, forceUnmuted, 'badge');
        this.playTone(523.25 * ratio, 0.24, 'triangle', 0.095, 0.175, forceUnmuted, 'badge');
        this.playTone(783.99 * ratio, 0.3, 'sine', 0.08, 0.22, forceUnmuted, 'badge');
        this.playTone(1046.5 * ratio, 0.34, 'sine', 0.065, 0.24, forceUnmuted, 'badge');
        break;
      }
      case 'arcade_spark': {
        const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
        notes.forEach((n, idx) => {
          this.playTone(
            n * ratio,
            idx === notes.length - 1 ? 0.19 : 0.065,
            idx % 2 === 0 ? 'square' : 'triangle',
            idx === notes.length - 1 ? 0.075 : 0.055,
            idx * 0.042,
            forceUnmuted,
            'badge'
          );
        });
        break;
      }
      case 'golden_fanfare':
      default: {
        this.playTone(392.0 * ratio, 0.09, 'triangle', 0.085, 0, forceUnmuted, 'badge');
        this.playTone(493.88 * ratio, 0.09, 'triangle', 0.085, 0.065, forceUnmuted, 'badge');
        this.playTone(587.33 * ratio, 0.1, 'triangle', 0.09, 0.13, forceUnmuted, 'badge');
        this.playTone(783.99 * ratio, 0.16, 'sine', 0.1, 0.195, forceUnmuted, 'badge');
        this.playTone(987.77 * ratio, 0.22, 'sine', 0.075, 0.25, forceUnmuted, 'badge');
        this.playTone(1174.66 * ratio, 0.28, 'sine', 0.065, 0.28, forceUnmuted, 'badge');
        break;
      }
    }
  }

  achievementUnlocked(overridePreset?: BadgeSoundPresetId) {
    if (this.muted || !this.prefs.majorEventsSoundEnabled) return;
    this.playBadgeSignature(overridePreset ?? this.prefs.badgePreset, false);
  }

  previewBadgeSound(preset?: BadgeSoundPresetId) {
    this.playBadgeSignature(preset ?? this.prefs.badgePreset, true);
  }

  // --- Victory & Celebration Sound Engine ---

  private playVictorySignature(preset: VictorySoundPresetId, forceUnmuted = false) {
    const ratio = this.semitoneRatio(this.prefs.victoryToneShift);
    switch (preset) {
      case 'royal_coronation': {
        this.playTone(196 * ratio, 0.18, 'triangle', 0.1, 0, forceUnmuted, 'victory');
        this.playTone(392 * ratio, 0.18, 'triangle', 0.085, 0, forceUnmuted, 'victory');
        this.playTone(493.88 * ratio, 0.16, 'triangle', 0.085, 0.11, forceUnmuted, 'victory');
        this.playTone(587.33 * ratio, 0.18, 'triangle', 0.09, 0.22, forceUnmuted, 'victory');
        this.playTone(783.99 * ratio, 0.38, 'sine', 0.105, 0.33, forceUnmuted, 'victory');
        this.playTone(1174.66 * ratio, 0.42, 'sine', 0.07, 0.37, forceUnmuted, 'victory');
        this.playTone(1567.98 * ratio, 0.36, 'sine', 0.045, 0.42, forceUnmuted, 'victory');
        break;
      }
      case 'stadium_fireworks': {
        this.playFilteredNoise(0.14, 1400 * ratio, 1.2, 0.075, 0, forceUnmuted, 'victory', 4600 * ratio);
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, idx) => {
          this.playTone(
            n * ratio,
            idx === 4 ? 0.32 : 0.09,
            idx % 2 === 0 ? 'triangle' : 'sine',
            0.085,
            0.07 + idx * 0.065,
            forceUnmuted,
            'victory'
          );
        });
        this.playFilteredNoise(0.22, 3400 * ratio, 0.9, 0.08, 0.31, forceUnmuted, 'victory', 1100 * ratio);
        this.playFilteredNoise(0.18, 4200 * ratio, 1.1, 0.065, 0.45, forceUnmuted, 'victory', 1500 * ratio);
        break;
      }
      case 'lightning_glory': {
        const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
        notes.forEach((n, i) => {
          this.playTone(
            n * ratio,
            i === notes.length - 1 ? 0.28 : 0.075,
            i % 2 === 0 ? 'sawtooth' : 'triangle',
            i === notes.length - 1 ? 0.075 : 0.05,
            i * 0.055,
            forceUnmuted,
            'victory'
          );
        });
        this.playPitchSweep(240 * ratio, 92 * ratio, 0.16, 'sine', 0.11, 0.22, forceUnmuted, 'victory');
        break;
      }
      case 'spatial_3d_crown': {
        this.playSpatial3DVictorySignature(forceUnmuted);
        break;
      }
      case 'majestic_triumph':
      default: {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => {
          this.playTone(
            n * ratio,
            i === notes.length - 1 ? 0.32 : 0.16,
            'triangle',
            0.09,
            i * 0.09,
            forceUnmuted,
            'victory'
          );
        });
        this.playTone(1318.51 * ratio, 0.3, 'sine', 0.06, 0.31, forceUnmuted, 'victory');
        break;
      }
    }
  }

  private playSpatial3DVictorySignature(forceUnmuted = false) {
    const ratio = this.semitoneRatio(this.prefs.victoryToneShift);
    const echo = Math.max(0.55, this.prefs.victoryEchoLevel);
    // 1. Centered warm timpani sub-impact
    this.playPitchSweep(165 * ratio, 58 * ratio, 0.28, 'sine', 0.14, 0, forceUnmuted, 'victory', echo);
    this.playSpatialTone(196 * ratio, 0.24, 'triangle', 0.09, 0, 0, forceUnmuted, 'victory', echo);
    // 2. Ascending royal brass/bell arpeggio sweeping left -> right -> center
    const sweep: Array<{ f: number; pan: number; delay: number; type: OscillatorType; dur: number; vol: number }> = [
      { f: 392.0, pan: -0.82, delay: 0.05, type: 'triangle', dur: 0.24, vol: 0.09 },
      { f: 493.88, pan: -0.45, delay: 0.13, type: 'triangle', dur: 0.24, vol: 0.09 },
      { f: 587.33, pan: 0.0, delay: 0.21, type: 'triangle', dur: 0.28, vol: 0.095 },
      { f: 783.99, pan: 0.48, delay: 0.29, type: 'triangle', dur: 0.34, vol: 0.1 },
      { f: 987.77, pan: 0.84, delay: 0.37, type: 'sine', dur: 0.38, vol: 0.095 },
      { f: 1174.66, pan: 0.22, delay: 0.45, type: 'sine', dur: 0.48, vol: 0.105 },
      { f: 1567.98, pan: -0.18, delay: 0.52, type: 'sine', dur: 0.54, vol: 0.085 },
    ];
    sweep.forEach((step) => {
      this.playSpatialTone(
        step.f * ratio,
        step.dur,
        step.type,
        step.vol,
        step.delay,
        step.pan,
        forceUnmuted,
        'victory',
        echo
      );
    });
    // 3. Sparkling high bell droplets alternating L/R in stereo space
    const sparkles: Array<{ f: number; pan: number; delay: number }> = [
      { f: 2093.0, pan: -0.9, delay: 0.34 },
      { f: 2349.32, pan: 0.9, delay: 0.42 },
      { f: 2637.02, pan: -0.68, delay: 0.5 },
      { f: 3135.96, pan: 0.68, delay: 0.58 },
      { f: 2637.02, pan: 0.0, delay: 0.68 },
    ];
    sparkles.forEach((sp) => {
      this.playSpatialTone(
        sp.f * ratio,
        0.28,
        'sine',
        0.048,
        sp.delay,
        sp.pan,
        forceUnmuted,
        'victory',
        echo
      );
    });
    // 4. Wide-stereo sustaining major-9th finale chord
    this.playSpatialTone(523.25 * ratio, 0.95, 'triangle', 0.082, 0.64, -0.7, forceUnmuted, 'victory', echo);
    this.playSpatialTone(659.25 * ratio, 0.95, 'sine', 0.072, 0.64, 0.7, forceUnmuted, 'victory', echo);
    this.playSpatialTone(783.99 * ratio, 0.98, 'triangle', 0.078, 0.64, -0.25, forceUnmuted, 'victory', echo);
    this.playSpatialTone(987.77 * ratio, 1.0, 'sine', 0.056, 0.66, 0.3, forceUnmuted, 'victory', echo);
    this.playSpatialTone(1174.66 * ratio, 1.05, 'sine', 0.068, 0.68, 0.0, forceUnmuted, 'victory', echo);
  }

  victory3DDecisive(forceUnmuted = false) {
    if (!forceUnmuted && (this.muted || !this.prefs.majorEventsSoundEnabled)) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!forceUnmuted && now - this.lastSpatial3DAt < 2500) return;
    this.lastSpatial3DAt = now;
    this.playSpatial3DVictorySignature(forceUnmuted);
  }

  victory(overridePreset?: VictorySoundPresetId) {
    if (!overridePreset) {
      playAlertTone('victory');
    }
    if (this.muted || !this.prefs.majorEventsSoundEnabled) return;
    emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'مؤثر الفوز', data: { sound: 'victory' } });
    this.playVictorySignature(overridePreset ?? this.prefs.victoryPreset, false);
    const victoryChoice = this.prefs.powerTriggers.victory;
    if (
      !overridePreset &&
      this.prefs.autoPowerTriggersEnabled &&
      this.prefs.powerFxEnabledInGame &&
      victoryChoice !== 'off'
    ) {
      window.setTimeout(() => {
        this.powerEffect(victoryChoice, 'victory');
      }, 240);
    }
  }

  jackpotVictory() {
    if (this.muted || !this.prefs.majorEventsSoundEnabled) return;
    const ratio = this.semitoneRatio(this.prefs.victoryToneShift);
    // Stage 1: fireworks launch burst
    this.playFilteredNoise(0.22, 1600 * ratio, 1.1, 0.09, 0, false, 'victory', 5200 * ratio);
    // Stage 2: ascending royal coronation brass/bell arpeggio
    const fanfare = [392, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98];
    fanfare.forEach((n, idx) => {
      const delay = 0.06 + idx * 0.075;
      this.playTone(n * ratio, idx >= 5 ? 0.52 : 0.22, idx % 2 === 0 ? 'triangle' : 'sine', idx >= 5 ? 0.115 : 0.095, delay, false, 'victory');
      if (idx >= 3) {
        this.playTone(n * 0.5 * ratio, 0.34, 'triangle', 0.07, delay, false, 'victory');
      }
    });
    // Stage 3: golden coin cascade shimmer
    const coins = [1318.51, 1760, 1567.98, 2093, 1975.53, 2637.02, 2349.32, 3135.96];
    coins.forEach((freq, idx) => {
      this.playTone(freq * ratio, 0.18, 'sine', 0.048, 0.36 + idx * 0.055, false, 'victory');
    });
    // Stage 4: twin stadium fireworks booms
    this.playFilteredNoise(0.28, 3600 * ratio, 0.9, 0.095, 0.56, false, 'victory', 950 * ratio);
    this.playFilteredNoise(0.32, 4400 * ratio, 0.95, 0.085, 0.86, false, 'victory', 1200 * ratio);
    this.playPitchSweep(180 * ratio, 56 * ratio, 0.32, 'sine', 0.15, 0.56, false, 'victory');
    // Stage 5: warm sustaining triumphant chord
    this.playTone(523.25 * ratio, 0.72, 'triangle', 0.085, 0.92, false, 'victory');
    this.playTone(659.25 * ratio, 0.72, 'sine', 0.075, 0.92, false, 'victory');
    this.playTone(783.99 * ratio, 0.76, 'triangle', 0.08, 0.92, false, 'victory');
    this.playTone(1046.5 * ratio, 0.84, 'sine', 0.09, 0.95, false, 'victory');
  }

  previewVictorySound(preset?: VictorySoundPresetId) {
    this.playVictorySignature(preset ?? this.prefs.victoryPreset, true);
  }

  // --- Power & Signature Impact FX (Sword Power, KO Strike, Falcon, Dragon, Lion) ---

  private playPowerSignature(effect: PowerEffectId, forceUnmuted = false) {
    const tune = this.prefs.powerTuning[effect];
    const ratio = this.semitoneRatio(tune.toneShift);
    const echo = tune.echoLevel;

    switch (effect) {
      case 'sword_power': {
        this.playFilteredNoise(0.11, 1550 * ratio, 2.5, 0.09, 0, forceUnmuted, 'power', 5200 * ratio, echo);
        this.playPitchSweep(1820 * ratio, 2650 * ratio, 0.13, 'triangle', 0.08, 0.025, forceUnmuted, 'power', echo);
        this.playTone(2940 * ratio, 0.26, 'sine', 0.075, 0.055, forceUnmuted, 'power', echo);
        this.playTone(4380 * ratio, 0.22, 'sine', 0.05, 0.06, forceUnmuted, 'power', echo);
        this.playPitchSweep(2350 * ratio, 1780 * ratio, 0.14, 'triangle', 0.065, 0.13, forceUnmuted, 'power', echo);
        this.playTone(3460 * ratio, 0.24, 'sine', 0.055, 0.14, forceUnmuted, 'power', echo);
        break;
      }
      case 'ko_strike': {
        this.playFilteredNoise(0.08, 2200 * ratio, 1.3, 0.095, 0, forceUnmuted, 'power', 640 * ratio, echo);
        this.playPitchSweep(210 * ratio, 34 * ratio, 0.34, 'sine', 0.22, 0.055, forceUnmuted, 'power', echo);
        this.playPitchSweep(145 * ratio, 42 * ratio, 0.28, 'triangle', 0.16, 0.06, forceUnmuted, 'power', echo);
        this.playFilteredNoise(0.22, 620 * ratio, 0.85, 0.145, 0.055, forceUnmuted, 'power', 140 * ratio, echo);
        this.playTone(98 * ratio, 0.26, 'sawtooth', 0.055, 0.065, forceUnmuted, 'power', echo);
        break;
      }
      case 'falcon': {
        this.playPitchSweep(2520 * ratio, 3120 * ratio, 0.11, 'triangle', 0.09, 0, forceUnmuted, 'power', echo);
        this.playPitchSweep(3120 * ratio, 1760 * ratio, 0.28, 'sawtooth', 0.055, 0.105, forceUnmuted, 'power', echo);
        this.playPitchSweep(2700 * ratio, 1940 * ratio, 0.24, 'sine', 0.085, 0.105, forceUnmuted, 'power', echo);
        this.playFilteredNoise(0.09, 980 * ratio, 1.5, 0.075, 0.24, forceUnmuted, 'power', 1950 * ratio, echo);
        this.playFilteredNoise(0.09, 800 * ratio, 1.4, 0.065, 0.36, forceUnmuted, 'power', 1620 * ratio, echo);
        break;
      }
      case 'dragon': {
        this.playPitchSweep(168 * ratio, 54 * ratio, 0.46, 'sawtooth', 0.105, 0, forceUnmuted, 'power', echo);
        this.playPitchSweep(114 * ratio, 44 * ratio, 0.5, 'triangle', 0.155, 0.02, forceUnmuted, 'power', echo);
        this.playTone(80 * ratio, 0.44, 'sine', 0.125, 0.05, forceUnmuted, 'power', echo);
        this.playFilteredNoise(0.4, 520 * ratio, 0.85, 0.12, 0.14, forceUnmuted, 'power', 2400 * ratio, echo);
        this.playFilteredNoise(0.25, 1900 * ratio, 1.1, 0.08, 0.29, forceUnmuted, 'power', 400 * ratio, echo);
        break;
      }
      case 'lion': {
        this.playPitchSweep(198 * ratio, 82 * ratio, 0.33, 'sawtooth', 0.1, 0, forceUnmuted, 'power', echo);
        this.playPitchSweep(140 * ratio, 66 * ratio, 0.36, 'triangle', 0.15, 0.015, forceUnmuted, 'power', echo);
        this.playFilteredNoise(0.29, 640 * ratio, 1.2, 0.09, 0.02, forceUnmuted, 'power', 290 * ratio, echo);
        this.playPitchSweep(150 * ratio, 60 * ratio, 0.29, 'sawtooth', 0.07, 0.24, forceUnmuted, 'power', echo);
        this.playFilteredNoise(0.23, 460 * ratio, 1.1, 0.07, 0.25, forceUnmuted, 'power', 220 * ratio, echo);
        break;
      }
    }
  }

  powerEffect(
    overrideEffect?: PowerEffectId,
    context: PowerVisualContext = 'manual',
    forceExplicit = false
  ) {
    const target = overrideEffect ?? this.prefs.activePowerEffect;
    if (context !== 'manual') {
      const isKoSilenced = target === 'ko_strike' && !this.prefs.koSoundEnabled;
      const isAutoSilenced =
        this.muted || !this.prefs.autoPowerTriggersEnabled || !this.prefs.majorEventsSoundEnabled;
      if (isKoSilenced || isAutoSilenced) return;
    } else if (!forceExplicit && this.muted) {
      return;
    }
    this.playPowerSignature(target, forceExplicit);
    this.emitPowerTrigger(target, false, context);
  }

  previewPowerEffect(effect?: PowerEffectId, context: PowerVisualContext = 'manual') {
    const target = effect ?? this.prefs.activePowerEffect;
    this.playPowerSignature(target, true);
    this.emitPowerTrigger(target, true, context);
  }

  triggerSituation(situation: PowerSituationKey, previewMode = false) {
    const configured = this.prefs.powerTriggers[situation];
    const target: PowerEffectId = configured === 'off' ? this.prefs.activePowerEffect : configured;
    const context: PowerVisualContext = situation;
    if (previewMode) {
      this.previewPowerEffect(target, context);
    } else if (configured !== 'off') {
      this.powerEffect(target, context);
    }
  }

  levelUp() {
    if (this.muted || !this.prefs.majorEventsSoundEnabled) return;
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.playTone(n, 0.11 + i * 0.02, i % 2 === 0 ? 'triangle' : 'sine', 0.075, i * 0.055);
    });
  }

  gameOver() {
    if (this.muted || !this.prefs.majorEventsSoundEnabled) return;
    emitMatchEvidenceAudioEvent({ kind: 'sound', label: 'مؤثر نهاية المباراة', data: { sound: 'gameOver' } });
    this.playTone(330, 0.14, 'triangle', 0.08, 0);
    this.playTone(261.63, 0.16, 'triangle', 0.08, 0.11);
    this.playTone(196, 0.24, 'triangle', 0.08, 0.22);
    const foiledChoice = this.prefs.powerTriggers.attempt_foiled;
    if (
      this.prefs.autoPowerTriggersEnabled &&
      this.prefs.powerFxEnabledInGame &&
      foiledChoice !== 'off'
    ) {
      window.setTimeout(() => {
        this.powerEffect(foiledChoice, 'attempt_foiled');
      }, 150);
    }
  }
}

export const sound = new SoundEngine();
