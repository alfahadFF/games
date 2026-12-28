import { RewardPrizeItem, TokenPackageItem } from '../types/account';

export const DAILY_FREE_TOKENS = 25;
export const PARENT_WELCOME_TOKENS = 100;
export const CHILD_WELCOME_TOKENS = 50;

export const REWARD_PRIZES: RewardPrizeItem[] = [
  {
    id: 'prize-knight-badge',
    title: 'وسام فارس الألعاب',
    description: 'وسام رقمي مميز يضاف لملفك الشخصي لإظهار مهارتك في التحديات.',
    costTokens: 100,
    category: 'digital',
    requiresParentDelivery: false,
    badgeText: 'فارس الألعاب',
  },
  {
    id: 'prize-extra-playtime',
    title: '٣٠ دقيقة لعب إضافية',
    description: 'جائزة عائلية تُفعّل بموافقة الأب أو الأم لمنح وقت لعب إضافي في نهاية الأسبوع.',
    costTokens: 120,
    category: 'family',
    requiresParentDelivery: true,
  },
  {
    id: 'prize-movie-night',
    title: 'اختيار فيلم السهرة العائلي',
    description: 'حق اختيار فيلم أو نشاط الجلسة المسائية لجميع أفراد الأسرة.',
    costTokens: 150,
    category: 'family',
    requiresParentDelivery: true,
  },
  {
    id: 'prize-royal-table',
    title: 'حزمة الألقاب الملكية',
    description: 'فتح لقب «ملك الطاولة» وتثبيته في قائمة الأوسمة الدائمة.',
    costTokens: 200,
    category: 'digital',
    requiresParentDelivery: false,
    badgeText: 'ملك الطاولة',
  },
  {
    id: 'prize-family-hero',
    title: 'وسام بطل العائلة',
    description: 'أعلى وسام رقمي للتحديات الجماعية ومنافسات الأسرة.',
    costTokens: 280,
    category: 'digital',
    requiresParentDelivery: false,
    badgeText: 'بطل العائلة',
  },
  {
    id: 'prize-favorite-treat',
    title: 'وجبة أو حلوى مفضلة',
    description: 'جائزة واقعية يقدمها الأب أو الأم عند الاستبدال في لوحة العائلة.',
    costTokens: 350,
    category: 'family',
    requiresParentDelivery: true,
  },
  {
    id: 'prize-golden-crown',
    title: 'تاج الذكاء الذهبي',
    description: 'وسام نادر لأبطال ألعاب الشطرنج والسودوكو والألغاز.',
    costTokens: 420,
    category: 'digital',
    requiresParentDelivery: false,
    badgeText: 'تاج الذكاء الذهبي',
  },
  {
    id: 'prize-special-gift',
    title: 'هدية خاصة من الأب أو الأم',
    description: 'مكافأة كبرى تُسلّم بعد موافقة الوالدين في لوحة متابعة العائلة.',
    costTokens: 700,
    category: 'family',
    requiresParentDelivery: true,
  },
];

export const TOKEN_PACKAGES: TokenPackageItem[] = [
  {
    id: 'pack-starter',
    title: 'حزمة البداية',
    baseTokens: 250,
    bonusTokens: 0,
    priceLabel: '٩٫٩٩ ر.س',
  },
  {
    id: 'pack-family',
    title: 'حزمة العائلة',
    baseTokens: 750,
    bonusTokens: 150,
    priceLabel: '٢٤٫٩٩ ر.س',
    highlight: true,
  },
  {
    id: 'pack-gold',
    title: 'الحزمة الذهبية',
    baseTokens: 2000,
    bonusTokens: 500,
    priceLabel: '٤٩٫٩٩ ر.س',
  },
  {
    id: 'pack-champion',
    title: 'حزمة الأبطال',
    baseTokens: 5000,
    bonusTokens: 1500,
    priceLabel: '٩٩٫٩٩ ر.س',
  },
];
