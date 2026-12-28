import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type TableThemeId =
  | 'emerald'
  | 'navy'
  | 'walnut'
  | 'crimson'
  | 'obsidian'
  | 'royal_oak'
  | 'celestial_starlight';

export type FrameThemeId =
  | 'gold_royal'
  | 'emerald_vip'
  | 'crimson_velvet'
  | 'diamond_silver'
  | 'cyber_neon'
  | 'carved_mahogany_frame'
  | 'cosmic_aurora_frame';

export type CardThemeId =
  | 'royal_navy'
  | 'crimson_arabesque'
  | 'emerald_palace'
  | 'obsidian_gold'
  | 'ivory_vintage'
  | 'sapphire_prism'
  | 'amethyst_crown'
  | 'copper_bronze';

export type FeltPatternId =
  | 'classic'
  | 'arabesque'
  | 'diamond_weave'
  | 'sunburst'
  | 'marble_vein'
  | 'starlight';

export type RimFinishId =
  | 'gold'
  | 'chrome'
  | 'walnut'
  | 'obsidian'
  | 'rose_copper';

export type CardPatternId =
  | 'arabesque'
  | 'diamond_royal'
  | 'compass_rose'
  | 'geometric_mosaic'
  | 'minimal_crest'
  | 'ottoman_lattice'
  | 'royal_falcon'
  | 'starburst_sun'
  | 'ocean_waves'
  | 'carbon_hex';

export type CardFaceStyleId =
  | 'classic_ivory'
  | 'warm_parchment'
  | 'slate_luxury'
  | 'obsidian_edge'
  | 'midnight_obsidian'
  | 'emerald_velvet'
  | 'pearl_hologram'
  | 'marble_imperial';

export type CardCornerStyleId = 'classic' | 'jumbo_pro' | 'royal_gold';

export type CardDepthFinishId = 'matte_linen' | 'gold_foil' | 'holo_prism' | 'embossed_3d';

export type TableLightingPresetId =
  | 'balanced'
  | 'warm_majlis'
  | 'royal_spotlight'
  | 'cool_studio'
  | 'midnight_noir'
  | 'golden_hour';

export type CameraMode3DId =
  | 'top_flat'
  | 'classic_3d'
  | 'broadcast_low'
  | 'closeup_focus'
  | 'cinematic_tilt';

export interface TableCustomizationPrefs {
  tableTheme: TableThemeId;
  frameTheme: FrameThemeId;
  cardTheme: CardThemeId;
  useCustomFelt: boolean;
  customFeltPrimary: string;
  customFeltSecondary: string;
  customFeltAccent: string;
  feltPattern: FeltPatternId;
  rimFinish: RimFinishId;
  useCustomCardColors: boolean;
  customCardPrimary: string;
  customCardAccent: string;
  cardPattern: CardPatternId;
  cardFaceStyle: CardFaceStyleId;
  cardCornerStyle: CardCornerStyleId;
  cardDepthFinish: CardDepthFinishId;
  tableLighting: TableLightingPresetId;
  lightingIntensity: number;
  spotlightFocus: boolean;
  cameraMode: CameraMode3DId;
  cameraTiltStrength: number;
}

export interface StudioStyleOption<T extends string> {
  id: T;
  label: string;
  description: string;
  swatchPrimary?: string;
  swatchSecondary?: string;
}

export interface CustomFeltPalettePreset {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
}

export const CUSTOM_FELT_PALETTES: CustomFeltPalettePreset[] = [
  { id: 'emerald_silk', label: 'زمرد حريري', primary: '#0C4A2F', secondary: '#1B8C57', accent: '#F3CB6E' },
  { id: 'royal_sapphire', label: 'ياقوت ملكي', primary: '#0B2447', secondary: '#1E56A0', accent: '#93C5FD' },
  { id: 'velvet_burgundy', label: 'مخمل عنابي', primary: '#4B0E20', secondary: '#8E1F42', accent: '#FDA4AF' },
  { id: 'imperial_amethyst', label: 'بنفسجي إمبراطوري', primary: '#261447', secondary: '#552E91', accent: '#D8B4FE' },
  { id: 'turkish_teal', label: 'فيروزي داكن', primary: '#0A3B40', secondary: '#12737A', accent: '#5EEAD4' },
  { id: 'aged_copper', label: 'نحاس معتّق', primary: '#3B1E10', secondary: '#7B3E1F', accent: '#FDBA74' },
  { id: 'midnight_gold', label: 'فحمي مذهّب', primary: '#13161D', secondary: '#2A303D', accent: '#F5C542' },
  { id: 'desert_jade', label: 'يشم صحراوي', primary: '#1A3B31', secondary: '#346B57', accent: '#E9C46A' },
];

export const CUSTOM_CARD_PALETTES: CustomFeltPalettePreset[] = [
  { id: 'gold_midnight', label: 'كحلي مذهّب', primary: '#122640', secondary: '#0A1625', accent: '#F3CB6E' },
  { id: 'ruby_crown', label: 'ياقوت أحمر', primary: '#691026', secondary: '#360714', accent: '#FDE68A' },
  { id: 'emerald_foil', label: 'زمرد لامع', primary: '#0B462B', secondary: '#052214', accent: '#F5C542' },
  { id: 'obsidian_lux', label: 'أوبسيديان فاخر', primary: '#151922', secondary: '#080A0F', accent: '#F5C542' },
  { id: 'amethyst_silk', label: 'أرجواني ملكي', primary: '#331A5E', secondary: '#1A0C33', accent: '#E9D5FF' },
  { id: 'sapphire_ice', label: 'سماوي كريستال', primary: '#0E3A66', secondary: '#071D36', accent: '#7DD3FC' },
  { id: 'copper_noir', label: 'برونزي كلاسيكي', primary: '#572C14', secondary: '#2B1408', accent: '#FCD34D' },
  { id: 'rose_velvet', label: 'وردي مخملي', primary: '#4D1833', secondary: '#260A19', accent: '#FBCFE8' },
];

export const FELT_PATTERNS: StudioStyleOption<FeltPatternId>[] = [
  { id: 'classic', label: 'لبّاد ناعم', description: 'إضاءة دائرية ناعمة كلاسيكية مريحة للعين.' },
  { id: 'arabesque', label: 'أرابيسك هندسي', description: 'خطوط معيّنات هندسية عربية دقيقة فوق القماش.' },
  { id: 'diamond_weave', label: 'نسيج ألماسي', description: 'ملمس نسيج مخملي متقاطع بأسلوب الصالات العالمية.' },
  { id: 'sunburst', label: 'إشعاع مركزي', description: 'أشعة ضوئية متوازنة تبرز مركز رمي الأوراق.' },
  { id: 'marble_vein', label: 'عروق رخامية', description: 'لمسات رخامية هادئة ممزوجة بالظل الذهبي.' },
  { id: 'starlight', label: 'نجوم ليلية', description: 'بريق نجوم دقيقة يمنح الطاولة عمقاً سماوياً.' },
];

export const RIM_FINISHES: StudioStyleOption<RimFinishId>[] = [
  { id: 'gold', label: 'ذهب مصقول', description: 'إطار معدني ذهبي فاخر.', swatchPrimary: '#F3CB6E', swatchSecondary: '#8A5E12' },
  { id: 'chrome', label: 'كروم فضي', description: 'معدن فضي مصقول بلمعة عصرية.', swatchPrimary: '#E2E8F0', swatchSecondary: '#475569' },
  { id: 'walnut', label: 'خشب جوز', description: 'حافة خشبية دافئة بطابع تراثي.', swatchPrimary: '#B87344', swatchSecondary: '#3E2212' },
  { id: 'obsidian', label: 'أوبسيديان داكن', description: 'إطار فحمي مطفي بحواف دقيقة.', swatchPrimary: '#525866', swatchSecondary: '#14161B' },
  { id: 'rose_copper', label: 'نحاس وردي', description: 'تدرج نحاسي وردي دافئ وراقٍ.', swatchPrimary: '#E8A598', swatchSecondary: '#7A3E36' },
];

export const CARD_PATTERNS: StudioStyleOption<CardPatternId>[] = [
  { id: 'arabesque', label: 'النجمة الإسلامية', description: 'ميدالية ثمانية كلاسيكية بزخرفة دقيقة.' },
  { id: 'diamond_royal', label: 'المعيّنات الملكية', description: 'شبكة معيّنات متماثلة بإطار مزدوج.' },
  { id: 'compass_rose', label: 'وردة البوصلة', description: 'شعار بوصلة ذهبي متوهج في المركز.' },
  { id: 'geometric_mosaic', label: 'الفسيفساء الهندسية', description: 'نسيج فسيفساء متناغم بزوايا حادة.' },
  { id: 'minimal_crest', label: 'الشعار المذهّب', description: 'تصميم هادئ وعصري يركز على النقاء.' },
  { id: 'ottoman_lattice', label: 'مشربية عثمانية', description: 'أقواس متداخلة فاخرة بلمسة تراثية بارزة.' },
  { id: 'royal_falcon', label: 'الصقر الملكي', description: 'شعار صقر هندسي متماثل وسط إطار ذهبي.' },
  { id: 'starburst_sun', label: 'شمس الإشراق', description: 'أشعة ذهبية دائرية منبثقة من المركز.' },
  { id: 'ocean_waves', label: 'أمواج اللؤلؤ', description: 'تموجات متراصة مستوحاة من اللآلئ البحرية.' },
  { id: 'carbon_hex', label: 'سداسي البطولات', description: 'نسيج ألياف كربونية سداسية بطابع احترافي.' },
];

export const CARD_FACE_STYLES: StudioStyleOption<CardFaceStyleId>[] = [
  { id: 'classic_ivory', label: 'عاجي كلاسيكي', description: 'سطح أبيض عاجي واضح وعالي التباين.', swatchPrimary: '#FFFFFF', swatchSecondary: '#EFE8D8' },
  { id: 'warm_parchment', label: 'رقّ تراثي', description: 'درجة دافئة مستوحاة من الأوراق الكلاسيكية.', swatchPrimary: '#FCF6E6', swatchSecondary: '#E7D4A8' },
  { id: 'slate_luxury', label: 'لؤلؤي فضي', description: 'خلفية باردة ناعمة بحواف معدنية.', swatchPrimary: '#F8FAFC', swatchSecondary: '#CBD5E1' },
  { id: 'obsidian_edge', label: 'حافة ذهبية فاخرة', description: 'تباين أبيض عاجي مع إطار مذهّب بارز.', swatchPrimary: '#FFFDF7', swatchSecondary: '#D9A441' },
  { id: 'midnight_obsidian', label: 'أسود ملكي ٣D', description: 'وجه مخملي داكن برموز مضيئة وعالية التباين.', swatchPrimary: '#181E2B', swatchSecondary: '#F5C542' },
  { id: 'emerald_velvet', label: 'زمرد مخملي', description: 'إطار زمردي ملكي يبرز وضوح الأرقام والرموز.', swatchPrimary: '#F1FAF5', swatchSecondary: '#0F766E' },
  { id: 'pearl_hologram', label: 'لؤلؤ هولوغرامي', description: 'بريق قزحي لطيف يتفاعل مع زاوية الإمالة ٣D.', swatchPrimary: '#F8FAFC', swatchSecondary: '#C4B5FD' },
  { id: 'marble_imperial', label: 'رخام إمبراطوري', description: 'عروق رخام عاجي هادئ مع زوايا ذهبية مصقولة.', swatchPrimary: '#FAF7F0', swatchSecondary: '#D4B982' },
];

export const CARD_CORNER_STYLES: StudioStyleOption<CardCornerStyleId>[] = [
  { id: 'classic', label: 'كلاسيكي متوازن', description: 'حجم الأرقام والرموز التقليدي في الزوايا.' },
  { id: 'jumbo_pro', label: 'كبير واضح للعب', description: 'أرقام ورموز مكبّرة لقراءة فورية أثناء المباريات السريعة.' },
  { id: 'royal_gold', label: 'شارة زاوية ذهبية', description: 'تأطير ذهبي أنيق يبرز قيمة كل ورقة بوضوح.' },
];

export const CARD_DEPTH_FINISHES: StudioStyleOption<CardDepthFinishId>[] = [
  { id: 'matte_linen', label: 'كتّان مطفي', description: 'ملمس ورق تقليدي ناعم ومريح للعين.' },
  { id: 'gold_foil', label: 'بريق ذهبي ٣D', description: 'حافة مذهّبة سميكة ولمعان معدني مائل.' },
  { id: 'holo_prism', label: 'هولوغرام لامع', description: 'توهّج طيفي ثلاثي الأبعاد يتحرك مع المؤشر.' },
  { id: 'embossed_3d', label: 'بارز مجسّم', description: 'سماكة ثلاثية الأبعاد بظل عميق يعطي ثقلاً ملموساً.' },
];

export const TABLE_LIGHTING_PRESETS: StudioStyleOption<TableLightingPresetId>[] = [
  {
    id: 'balanced',
    label: 'إضاءة متوازنة',
    description: 'توزيع ضوئي ناعم ومتعادل مريح للجلسات الطويلة.',
    swatchPrimary: '#E2E8F0',
    swatchSecondary: '#334155',
  },
  {
    id: 'warm_majlis',
    label: 'مجلس دافئ',
    description: 'وهج كهرماني دافئ مستوحى من مصابيح المجالس الفاخرة.',
    swatchPrimary: '#FCD34D',
    swatchSecondary: '#78350F',
  },
  {
    id: 'royal_spotlight',
    label: 'كشاف البطولات',
    description: 'تركيز ضوئي بارز في وسط الطاولة مع ظلال محيطية عميقة.',
    swatchPrimary: '#FEF3C7',
    swatchSecondary: '#111827',
  },
  {
    id: 'cool_studio',
    label: 'استوديو بارد',
    description: 'إضاءة سماوية ناصعة تمنح تبايناً عالياً للأوراق والأرقام.',
    swatchPrimary: '#BAE6FD',
    swatchSecondary: '#0C4A6E',
  },
  {
    id: 'midnight_noir',
    label: 'ليل سينمائي',
    description: 'إضاءة ليلية خافتة مع هالة هادئة حول مركز اللعب.',
    swatchPrimary: '#818CF8',
    swatchSecondary: '#090D16',
  },
  {
    id: 'golden_hour',
    label: 'إشراقة ذهبية',
    description: 'شعاع مائل دافئ يمنح الطاولة بريقاً ثلاثي الأبعاد أنيقاً.',
    swatchPrimary: '#FDE68A',
    swatchSecondary: '#92400E',
  },
];

export const CAMERA_3D_MODES: StudioStyleOption<CameraMode3DId>[] = [
  {
    id: 'top_flat',
    label: 'علوي مسطّح',
    description: 'زاوية عمودية كلاسيكية واضحة ١٠٠٪ دون ميلان.',
  },
  {
    id: 'classic_3d',
    label: 'طاولة ٣D متوازنة',
    description: 'ميلان لطيف يبرز عمق الإطار والأوراق أثناء اللعب.',
  },
  {
    id: 'broadcast_low',
    label: 'بث منخفض ٣D',
    description: 'منظور بطولات منخفض يمنح حضوراً مسرحياً ومشوقاً.',
  },
  {
    id: 'closeup_focus',
    label: 'تقريب مركّز',
    description: 'تكبير مريح لمركز اللعب مع زاوية ارتفاع خفيفة.',
  },
  {
    id: 'cinematic_tilt',
    label: 'مائل سينمائي',
    description: 'زاوية جانبية درامية تُظهر أبعاد الطاولة بشكل استعراضي.',
  },
];

export interface ThemeOption<T extends string> {
  id: T;
  unlockKey: string;
  label: string;
  description: string;
  costTokens: number;
  tierLabel: 'مجاني' | 'مميز' | 'فاخر';
  swatchPrimary: string;
  swatchSecondary: string;
  accentHex: string;
}

export const TABLE_THEMES: ThemeOption<TableThemeId>[] = [
  {
    id: 'emerald',
    unlockKey: 'cos_table_emerald',
    label: 'الزمرد الملكي',
    description: 'لبّاد أخضر كلاسيكي ناعم مريح للعين ومناسب لجميع الجلسات.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#0E4A2E',
    swatchSecondary: '#197648',
    accentHex: '#34D399',
  },
  {
    id: 'navy',
    unlockKey: 'cos_table_navy',
    label: 'الياقوت الأزرق',
    description: 'سطح ياقوتي أزرق داكن بتباين واضح للأوراق والقطع.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#0D2448',
    swatchSecondary: '#1D4E89',
    accentHex: '#60A5FA',
  },
  {
    id: 'walnut',
    unlockKey: 'cos_table_walnut',
    label: 'خشب الجوز الدافئ',
    description: 'طاولة جوز دافئة بطابع المجالس التراثية الكلاسيكية.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#3D2314',
    swatchSecondary: '#6F4023',
    accentHex: '#E9AE3B',
  },
  {
    id: 'crimson',
    unlockKey: 'cos_table_crimson',
    label: 'الديوان القرمزي',
    description: 'مخمل قرمزي عميق مستوحى من الصالونات التنافسية الراقية.',
    costTokens: 120,
    tierLabel: 'مميز',
    swatchPrimary: '#4A0F1F',
    swatchSecondary: '#8B1E3F',
    accentHex: '#FB7185',
  },
  {
    id: 'obsidian',
    unlockKey: 'cos_table_obsidian',
    label: 'الأسود VIP الماسي',
    description: 'خلفية أوبسيديان داكنة مع لمسات ذهبية مخصصة للمحترفين.',
    costTokens: 180,
    tierLabel: 'مميز',
    swatchPrimary: '#13171F',
    swatchSecondary: '#272F3D',
    accentHex: '#F5C542',
  },
  {
    id: 'royal_oak',
    unlockKey: 'cos_table_royal_oak',
    label: 'الطراز الخشبي الملكي',
    description: 'خشب ماهوجني وبلوط ملكي محفور بحواف نحاسية مذهّبة.',
    costTokens: 260,
    tierLabel: 'فاخر',
    swatchPrimary: '#2E160B',
    swatchSecondary: '#6C371C',
    accentHex: '#F5C542',
  },
  {
    id: 'celestial_starlight',
    unlockKey: 'cos_table_celestial_starlight',
    label: 'الطراز النجمي الفاخر',
    description: 'خلفية ليلية كونية مرصعة بالنجوم الذهبية وهالة مجرية هادئة.',
    costTokens: 350,
    tierLabel: 'فاخر',
    swatchPrimary: '#090D24',
    swatchSecondary: '#1E2758',
    accentHex: '#FDE68A',
  },
];

export const FRAME_THEMES: ThemeOption<FrameThemeId>[] = [
  {
    id: 'gold_royal',
    unlockKey: 'cos_frame_gold_royal',
    label: 'الذهبي الكلاسيكي',
    description: 'إطار ذهبي أنيق متوازن للمقعد وصورة اللاعب.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#F5C542',
    swatchSecondary: '#2A1D12',
    accentHex: '#F5C542',
  },
  {
    id: 'emerald_vip',
    unlockKey: 'cos_frame_emerald_vip',
    label: 'الزمرد الأنيق',
    description: 'إطار زمردي هادئ يتناغم مع طاولات اللعب الكلاسيكية.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#34D399',
    swatchSecondary: '#0A2E20',
    accentHex: '#34D399',
  },
  {
    id: 'crimson_velvet',
    unlockKey: 'cos_frame_crimson_velvet',
    label: 'المخمل الأحمر',
    description: 'إطار قرمزي فخم يبرز دور اللاعب بإضاءة دافئة.',
    costTokens: 90,
    tierLabel: 'مميز',
    swatchPrimary: '#FB7185',
    swatchSecondary: '#3E101E',
    accentHex: '#FB7185',
  },
  {
    id: 'diamond_silver',
    unlockKey: 'cos_frame_diamond_silver',
    label: 'الفضي الماسي',
    description: 'حواف فضية بلورية تمنح مظهراً معدنياً مصقولاً.',
    costTokens: 140,
    tierLabel: 'مميز',
    swatchPrimary: '#E2E8F0',
    swatchSecondary: '#1E293B',
    accentHex: '#E2E8F0',
  },
  {
    id: 'cyber_neon',
    unlockKey: 'cos_frame_cyber_neon',
    label: 'الأفق السماوي',
    description: 'إطار سماوي حديث بإضاءة محيطة دقيقة حول الصورة.',
    costTokens: 160,
    tierLabel: 'مميز',
    swatchPrimary: '#22D3EE',
    swatchSecondary: '#131C31',
    accentHex: '#22D3EE',
  },
  {
    id: 'carved_mahogany_frame',
    unlockKey: 'cos_frame_carved_mahogany',
    label: 'إطار الخشب الملكي المنقوش',
    description: 'إطار ماهوجني ملكي مطعّم بالبرونز والذهب المعتّق.',
    costTokens: 220,
    tierLabel: 'فاخر',
    swatchPrimary: '#D99B26',
    swatchSecondary: '#3E1E0F',
    accentHex: '#FDE68A',
  },
  {
    id: 'cosmic_aurora_frame',
    unlockKey: 'cos_frame_cosmic_aurora',
    label: 'الإطار النجمي الفاخر',
    description: 'إطار سماوي مرصع ببريق النجوم الذهبية والأرجوان الملكي.',
    costTokens: 300,
    tierLabel: 'فاخر',
    swatchPrimary: '#FDE68A',
    swatchSecondary: '#181B3F',
    accentHex: '#FDE68A',
  },
];

export const CARD_THEMES: ThemeOption<CardThemeId>[] = [
  {
    id: 'royal_navy',
    unlockKey: 'cos_card_royal_navy',
    label: 'الكلاسيكي الأزرق',
    description: 'ظهر ورق أزرق ملكي مجاني.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#162C44',
    swatchSecondary: '#E9AE3B',
    accentHex: '#E9AE3B',
  },
  {
    id: 'crimson_arabesque',
    unlockKey: 'cos_card_crimson_arabesque',
    label: 'القرمزي العربي',
    description: 'زخرفة عربية قرمزية.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#5A1123',
    swatchSecondary: '#F5C542',
    accentHex: '#F5C542',
  },
  {
    id: 'emerald_palace',
    unlockKey: 'cos_card_emerald_palace',
    label: 'القصر الزمردي',
    description: 'تصميم زمردي أنيق.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#0D442B',
    swatchSecondary: '#FDE68A',
    accentHex: '#FDE68A',
  },
  {
    id: 'obsidian_gold',
    unlockKey: 'cos_card_obsidian_gold',
    label: 'الأسود المذهب',
    description: 'ورق داكن بخطوط ذهبية.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#11141A',
    swatchSecondary: '#F5C542',
    accentHex: '#F5C542',
  },
  {
    id: 'ivory_vintage',
    unlockKey: 'cos_card_ivory_vintage',
    label: 'العاجي التراثي',
    description: 'ورق عاجي دافئ كلاسيكي.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#432D1B',
    swatchSecondary: '#E9AE3B',
    accentHex: '#E9AE3B',
  },
  {
    id: 'sapphire_prism',
    unlockKey: 'cos_card_sapphire_prism',
    label: 'الياقوت السماوي',
    description: 'درجات سماوية باردة بلمسة فضية ذهبية.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#0F3C6E',
    swatchSecondary: '#7DD3FC',
    accentHex: '#7DD3FC',
  },
  {
    id: 'amethyst_crown',
    unlockKey: 'cos_card_amethyst_crown',
    label: 'التاج البنفسجي',
    description: 'أرجواني ملكي فاخر بنقوش ذهبية.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#361963',
    swatchSecondary: '#E9D5FF',
    accentHex: '#F5C542',
  },
  {
    id: 'copper_bronze',
    unlockKey: 'cos_card_copper_bronze',
    label: 'البرونز الملكي',
    description: 'مظهر نحاسي دافئ مستوحى من الطاولات المعتّقة.',
    costTokens: 0,
    tierLabel: 'مجاني',
    swatchPrimary: '#5E2E14',
    swatchSecondary: '#FDBA74',
    accentHex: '#FCD34D',
  },
];

const STORAGE_KEY = 'alfa_table_customization_v1';
const UNLOCKS_STORAGE_KEY = 'alfa_unlocked_cosmetics_v1';

export const DEFAULT_TABLE_PREFS: TableCustomizationPrefs = {
  tableTheme: 'emerald',
  frameTheme: 'gold_royal',
  cardTheme: 'royal_navy',
  useCustomFelt: false,
  customFeltPrimary: '#0C4A2F',
  customFeltSecondary: '#1B8C57',
  customFeltAccent: '#F3CB6E',
  feltPattern: 'classic',
  rimFinish: 'gold',
  useCustomCardColors: false,
  customCardPrimary: '#122640',
  customCardAccent: '#F3CB6E',
  cardPattern: 'arabesque',
  cardFaceStyle: 'classic_ivory',
  cardCornerStyle: 'classic',
  cardDepthFinish: 'matte_linen',
  tableLighting: 'balanced',
  lightingIntensity: 100,
  spotlightFocus: true,
  cameraMode: 'top_flat',
  cameraTiltStrength: 65,
};

function sanitizeHex(val: unknown, fallback: string): string {
  if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  return fallback;
}

function loadPrefs(): TableCustomizationPrefs {
  if (typeof window === 'undefined') return DEFAULT_TABLE_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_TABLE_PREFS;
    const parsed = JSON.parse(raw) as Partial<TableCustomizationPrefs>;
    return {
      tableTheme: TABLE_THEMES.some((t) => t.id === parsed.tableTheme) ? parsed.tableTheme! : 'emerald',
      frameTheme: FRAME_THEMES.some((f) => f.id === parsed.frameTheme) ? parsed.frameTheme! : 'gold_royal',
      cardTheme: CARD_THEMES.some((c) => c.id === parsed.cardTheme) ? parsed.cardTheme! : 'royal_navy',
      useCustomFelt: Boolean(parsed.useCustomFelt),
      customFeltPrimary: sanitizeHex(parsed.customFeltPrimary, DEFAULT_TABLE_PREFS.customFeltPrimary),
      customFeltSecondary: sanitizeHex(parsed.customFeltSecondary, DEFAULT_TABLE_PREFS.customFeltSecondary),
      customFeltAccent: sanitizeHex(parsed.customFeltAccent, DEFAULT_TABLE_PREFS.customFeltAccent),
      feltPattern: FELT_PATTERNS.some((p) => p.id === parsed.feltPattern) ? parsed.feltPattern! : 'classic',
      rimFinish: RIM_FINISHES.some((r) => r.id === parsed.rimFinish) ? parsed.rimFinish! : 'gold',
      useCustomCardColors: Boolean(parsed.useCustomCardColors),
      customCardPrimary: sanitizeHex(parsed.customCardPrimary, DEFAULT_TABLE_PREFS.customCardPrimary),
      customCardAccent: sanitizeHex(parsed.customCardAccent, DEFAULT_TABLE_PREFS.customCardAccent),
      cardPattern: CARD_PATTERNS.some((p) => p.id === parsed.cardPattern) ? parsed.cardPattern! : 'arabesque',
      cardFaceStyle: CARD_FACE_STYLES.some((f) => f.id === parsed.cardFaceStyle)
        ? parsed.cardFaceStyle!
        : 'classic_ivory',
      cardCornerStyle: CARD_CORNER_STYLES.some((c) => c.id === parsed.cardCornerStyle)
        ? parsed.cardCornerStyle!
        : 'classic',
      cardDepthFinish: CARD_DEPTH_FINISHES.some((d) => d.id === parsed.cardDepthFinish)
        ? parsed.cardDepthFinish!
        : 'matte_linen',
      tableLighting: TABLE_LIGHTING_PRESETS.some((l) => l.id === parsed.tableLighting)
        ? parsed.tableLighting!
        : 'balanced',
      lightingIntensity:
        typeof parsed.lightingIntensity === 'number' && Number.isFinite(parsed.lightingIntensity)
          ? Math.min(135, Math.max(65, Math.round(parsed.lightingIntensity)))
          : DEFAULT_TABLE_PREFS.lightingIntensity,
      spotlightFocus:
        typeof parsed.spotlightFocus === 'boolean'
          ? parsed.spotlightFocus
          : DEFAULT_TABLE_PREFS.spotlightFocus,
      cameraMode: CAMERA_3D_MODES.some((c) => c.id === parsed.cameraMode)
        ? parsed.cameraMode!
        : 'top_flat',
      cameraTiltStrength:
        typeof parsed.cameraTiltStrength === 'number' && Number.isFinite(parsed.cameraTiltStrength)
          ? Math.min(100, Math.max(0, Math.round(parsed.cameraTiltStrength)))
          : DEFAULT_TABLE_PREFS.cameraTiltStrength,
    };
  } catch {
    return DEFAULT_TABLE_PREFS;
  }
}

function loadLocalUnlocks(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(UNLOCKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function applyRootThemeVars(prefs: TableCustomizationPrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.feltPattern = prefs.feltPattern;
  root.dataset.rimFinish = prefs.rimFinish;
  root.dataset.customFelt = prefs.useCustomFelt ? 'on' : 'off';
  root.dataset.tableLighting = prefs.tableLighting;
  root.dataset.spotlightFocus = prefs.spotlightFocus ? 'on' : 'off';
  root.dataset.cameraMode = prefs.cameraMode;
  root.dataset.cardDepthFinish = prefs.cardDepthFinish;
  root.dataset.cardCornerStyle = prefs.cardCornerStyle;
  root.style.setProperty('--custom-felt-p', prefs.customFeltPrimary);
  root.style.setProperty('--custom-felt-s', prefs.customFeltSecondary);
  root.style.setProperty('--custom-felt-accent', prefs.customFeltAccent);
  root.style.setProperty('--custom-card-p', prefs.customCardPrimary);
  root.style.setProperty('--custom-card-accent', prefs.customCardAccent);
  const clampedBrightness = Math.min(1.22, Math.max(0.76, 0.72 + (prefs.lightingIntensity / 100) * 0.28));
  root.style.setProperty('--table-light-brightness', clampedBrightness.toFixed(3));
  root.style.setProperty('--table-light-opacity', (prefs.lightingIntensity / 100).toFixed(3));
  root.style.setProperty('--camera-tilt-factor', (prefs.cameraTiltStrength / 100).toFixed(3));
}

interface TablePrefsContextValue {
  prefs: TableCustomizationPrefs;
  setTableTheme: (id: TableThemeId) => void;
  setFrameTheme: (id: FrameThemeId) => void;
  setCardTheme: (id: CardThemeId) => void;
  updateCustomStudio: (patch: Partial<TableCustomizationPrefs>) => void;
  resetCustomization: () => void;
  unlockedCosmetics: string[];
  isCosmeticUnlocked: (unlockKey: string, costTokens: number) => boolean;
  unlockCosmetic: (unlockKey: string) => void;
  mergeCloudCosmetics: (redeemedPrizeIds: string[]) => void;
  turnDurationMs: number;
  setTurnDurationMs: (ms: number) => void;
  playerBadges: string[];
  setPlayerBadges: (badges: string[]) => void;
  stageOpenNonce: number;
  bumpStageOpenNonce: () => void;
}

const TablePrefsContext = createContext<TablePrefsContextValue>({
  prefs: DEFAULT_TABLE_PREFS,
  setTableTheme: () => {},
  setFrameTheme: () => {},
  setCardTheme: () => {},
  updateCustomStudio: () => {},
  resetCustomization: () => {},
  unlockedCosmetics: [],
  isCosmeticUnlocked: (_k, cost) => cost === 0,
  unlockCosmetic: () => {},
  mergeCloudCosmetics: () => {},
  turnDurationMs: 15000,
  setTurnDurationMs: () => {},
  playerBadges: [],
  setPlayerBadges: () => {},
  stageOpenNonce: 1,
  bumpStageOpenNonce: () => {},
});

export const TablePrefsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<TableCustomizationPrefs>(() => loadPrefs());
  const [unlockedCosmetics, setUnlockedCosmetics] = useState<string[]>(() => loadLocalUnlocks());
  const [turnDurationMs, setTurnDurationMs] = useState<number>(15000);
  const [playerBadges, setPlayerBadges] = useState<string[]>([]);
  const [stageOpenNonce, setStageOpenNonce] = useState<number>(1);

  useEffect(() => {
    applyRootThemeVars(prefs);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage errors
    }
  }, [prefs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(UNLOCKS_STORAGE_KEY, JSON.stringify(unlockedCosmetics));
    } catch {
      // Ignore storage errors
    }
  }, [unlockedCosmetics]);

  const setTableTheme = useCallback((tableTheme: TableThemeId) => {
    setPrefs((prev) => ({ ...prev, tableTheme, useCustomFelt: false }));
  }, []);

  const setFrameTheme = useCallback((frameTheme: FrameThemeId) => {
    setPrefs((prev) => ({ ...prev, frameTheme }));
  }, []);

  const setCardTheme = useCallback((cardTheme: CardThemeId) => {
    setPrefs((prev) => ({ ...prev, cardTheme, useCustomCardColors: false }));
  }, []);

  const updateCustomStudio = useCallback((patch: Partial<TableCustomizationPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetCustomization = useCallback(() => {
    setPrefs(DEFAULT_TABLE_PREFS);
  }, []);

  const isCosmeticUnlocked = useCallback(
    (unlockKey: string, costTokens: number) => {
      if (costTokens <= 0) return true;
      return unlockedCosmetics.includes(unlockKey);
    },
    [unlockedCosmetics]
  );

  const unlockCosmetic = useCallback((unlockKey: string) => {
    setUnlockedCosmetics((prev) => (prev.includes(unlockKey) ? prev : [...prev, unlockKey]));
  }, []);

  const mergeCloudCosmetics = useCallback((redeemedPrizeIds: string[]) => {
    const cosmeticIds = redeemedPrizeIds.filter((id) => id.startsWith('cos_'));
    if (cosmeticIds.length === 0) return;
    setUnlockedCosmetics((prev) => {
      const next = new Set([...prev, ...cosmeticIds]);
      return next.size === prev.length ? prev : Array.from(next);
    });
  }, []);

  const bumpStageOpenNonce = useCallback(() => {
    setStageOpenNonce((n) => n + 1);
  }, []);

  const contextValue = useMemo<TablePrefsContextValue>(
    () => ({
      prefs,
      setTableTheme,
      setFrameTheme,
      setCardTheme,
      updateCustomStudio,
      resetCustomization,
      unlockedCosmetics,
      isCosmeticUnlocked,
      unlockCosmetic,
      mergeCloudCosmetics,
      turnDurationMs,
      setTurnDurationMs,
      playerBadges,
      setPlayerBadges,
      stageOpenNonce,
      bumpStageOpenNonce,
    }),
    [
      prefs,
      setTableTheme,
      setFrameTheme,
      setCardTheme,
      updateCustomStudio,
      resetCustomization,
      unlockedCosmetics,
      isCosmeticUnlocked,
      unlockCosmetic,
      mergeCloudCosmetics,
      turnDurationMs,
      playerBadges,
      stageOpenNonce,
      bumpStageOpenNonce,
    ]
  );

  return (
    <TablePrefsContext.Provider value={contextValue}>
      {children}
    </TablePrefsContext.Provider>
  );
};

export function useTablePrefs(): TablePrefsContextValue {
  return useContext(TablePrefsContext);
}
