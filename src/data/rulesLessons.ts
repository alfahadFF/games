export interface RuleLesson {
  gameId: string;
  title: string;
  categoryLabel: string;
  summary: string;
  keyRules: string[];
  quizQuestion: string;
  quizOptions: string[];
  correctIndex: number;
  explanation: string;
}

export const RULE_LESSONS: RuleLesson[] = [
  {
    gameId: 'baloot',
    title: 'قواعد البلوت (صن وحكم)',
    categoryLabel: 'ورق الشدة',
    summary: 'البلوت تُلعب بـ ٣٢ ورقة (من ٧ إلى A) بين فريقين متقابلين نحو هدف ١٥٢ نقطة.',
    keyRules: [
      'في الصن: الترتيب الأقوى هو A ثم 10 ثم K ثم Q ثم J ثم 9، 8، 7.',
      'في الحكم: أقوى ورقتين في لون الحكم هما الولد (J = ٢٠ نقطة) ثم التسعة (9 = ١٤ نقطة).',
      'المشاريع تُحتسب مثل السرا (٣ أوراق متتالية) والخمسين (٤ أوراق) والمئة وبلوت (K + Q من الحكم).',
    ],
    quizQuestion: 'في جولة «الحكم»، أي ورقة من لون الحكم هي الأقوى على الإطلاق؟',
    quizOptions: ['الآس (A)', 'الولد (J)', 'العشرة (10)', 'الملك (K)'],
    correctIndex: 1,
    explanation: 'في الحكم، الولد (J) من لون الحكم هو الأقوى بقيمة ٢٠ أبنط يليه التسعة (9) بـ ١٤ أبنط.',
  },
  {
    gameId: 'tarneeb',
    title: 'قواعد الطرنيب',
    categoryLabel: 'ورق الشدة',
    summary: 'مزايدة بين ٤ لاعبين لتحديد عدد اللمات المطلوبة (من ٧ إلى ١٣) واختيار اللون الحاكم.',
    keyRules: [
      'تُلعب بـ ٥٢ ورقة كاملة؛ كل لاعب يبدأ بـ ١٣ ورقة.',
      'يجب اتباع نوع الورقة التي افتتحت اللمة إن وُجدت في يدك.',
      'إذا لم تملك من نوع اللمة يمكنك رمي ورقة طرنيب لأكلها.',
    ],
    quizQuestion: 'ما هو الحد الأدنى للطلب في الطرنيب الكلاسيكي؟',
    quizOptions: ['٥ لمات', '٦ لمات', '٧ لمات', '٩ لمات'],
    correctIndex: 2,
    explanation: 'تبدأ المزايدة في الطرنيب الكلاسيكي من ٧ لمات كحد أدنى وحتى ١٣ لمة (كبوت).',
  },
  {
    gameId: 'trix',
    title: 'قواعد التركس',
    categoryLabel: 'ورق الشدة',
    summary: '٤ ممالك لكل لاعب؛ في مملكتك تختار واحداً من ٥ عقود حسب قوة أوراقك.',
    keyRules: [
      'العقود السلبية: شيخ الكبة (-٧٥)، البنات (-٢٥ لكل بنت)، الديناري (-١٠ لكل ورقة)، اللطوش (-١٥ لكل لمة).',
      'عقد التركس: إيجابي حيث تتخلص من أوراقك ببناء سلاسل تبدأ من الولد (J).',
      'صاحب اليد التي تحتوي 7♥ يفتتح أول مملكة.',
    ],
    quizQuestion: 'أي ورقة تبدأ بها كل سلسلة في عقد «التركس» الإيجابي؟',
    quizOptions: ['الآس (A)', 'السبعة (7)', 'الولد (J)', 'الاثنان (2)'],
    correctIndex: 2,
    explanation: 'تُوضع ورقة الولد (J) أولاً على الطاولة في عقد التركس، ثم يبني اللاعبون فوقها وتحتها.',
  },
  {
    gameId: 'basra',
    title: 'قواعد الباصرة',
    categoryLabel: 'ورق الشدة',
    summary: 'التقاط أوراق الأرض بالتطابق أو بجمع الأرقام لتكوين قيمة الورقة الملعوبة.',
    keyRules: [
      'الورقة الرقمية تأكل مثيلتها وأي مجموعة أوراق يساوي مجموعها قيمتها (مثل ١٠ تأكل ٦+٤).',
      'الولد (J) والسبعة ديناري (7♦) يأكلان جميع الأوراق الموجودة على الأرض.',
      'أكل آخر ورقة على الأرض يمنحك ١٠ نقاط باصرة إضافية.',
    ],
    quizQuestion: 'ما الورقتان اللتان تلتقطان كل أوراق الأرض في الباصرة؟',
    quizOptions: ['الآس و K', 'الولد (J) و 7♦', 'البنت (Q) و 10', 'الاثنان و 7♠'],
    correctIndex: 1,
    explanation: 'الولد (J) وورقة السبعة ديناري (كوم الدنيا) يلتقطان جميع أوراق الأرض فوراً.',
  },
  {
    gameId: 'chess',
    title: 'قواعد الشطرنج الأساسية',
    categoryLabel: 'الطاولة',
    summary: 'تحريك القطع الست لحماية الملك وتوجيه كش مات لملك الخصم.',
    keyRules: [
      'الجندي يتحرك للأمام خطوة (أو خطوتين من صفه الأول) ويأكل قطرياً.',
      'الحصان هو القطعة الوحيدة التي تقفز فوق القطع الأخرى على شكل حرف L.',
      'التبييت يحمي الملك وينشط القلعة في نقلة واحدة إذا لم يتحركا من قبل.',
    ],
    quizQuestion: 'أي قطعة شطرنج يمكنها القفز فوق القطع الأخرى؟',
    quizOptions: ['الفيل', 'الوزير', 'الحصان', 'القلعة'],
    correctIndex: 2,
    explanation: 'الحصان يتحرك على شكل حرف L وهو القطعة الوحيدة المسموح لها بالقفز فوق القطع.',
  },
  {
    gameId: 'jackaroo',
    title: 'قواعد الجاكارو',
    categoryLabel: 'الطاولة',
    summary: 'سباق فرق ثنائي لتحريك ٤ كرات حول المسار الدائري حتى بيت الأمان باستخدام ورق الشدة.',
    keyRules: [
      'تُستخدم أوراق A أو K لإخراج كرة من القاعدة إلى نقطة البداية.',
      'ورقة 4 تُرجع الكرة ٤ خطوات للخلف.',
      'الوقوف على خانة عليها كرة خصم يعيدها إلى قاعدتها فوراً.',
    ],
    quizQuestion: 'ما الورقتان اللتان تخرجان الكرة من القاعدة في الجاكارو؟',
    quizOptions: ['2 و 3', 'A و K', 'Q و 10', '4 و 7'],
    correctIndex: 1,
    explanation: 'في الجاكارو والباصرة الحركية، تحتاج إلى الآس (A) أو الملك (K) لإخراج حجر جديد للمسار.',
  },
];

export const TIME_CHALLENGE_IDS = [
  'baloot',
  'tarneeb',
  'tarneeb-41',
  'trix',
  'trix-complex',
  'basra',
  'hand',
  'saudi-hand',
  'concan',
  'arbaameya',
  'pinochle',
  'banakil',
  'mor-mork',
  'kout-bo-6',
  'estimation',
  'bint-al-sbeet',
  'tanj',
];

export const AI_CHALLENGE_IDS = [
  'chess',
  'checkers',
  'baloot',
  'tarneeb',
  'backgammon',
  'jackaroo',
  'connect4',
  'battleship',
  'domino',
  'ping-pong',
  'air-hockey',
  'tic-tac-toe',
];

export const EDUCATIONAL_GAME_IDS = [
  'kids-arithmetic',
  'multiplication-quiz',
  'shopping-math',
  'order-letters',
  'kids-build-words',
  'flags-quiz',
  'geometry-shapes',
  'story-sequence',
  'trivia',
  'kids-trivia',
  'crossword',
  'sudoku',
];

export const BRAIN_BLITZ_IDS = [
  'sudoku',
  'game-2048',
  'block-puzzle',
  'match-3',
  'crossword',
  'word-search',
  'minesweeper',
  'solitaire',
  'spider-solitaire',
  'color-sort',
];
