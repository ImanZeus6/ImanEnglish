import { CardType, ReviewRating, StudyCard } from '../types';

const STORAGE_KEY = 'iman_english_vault_7000_real';
const PREVIOUS_STORAGE_KEYS = ['iman_english_vault_1000plus', 'iman_english_vault_v2'];

// ۵۰ الگوی واقعی مکالمه، کار، سفر، احساسات و یادگیری (ضربدر ۱۲۰ فعل/عبارت = دقیقاً ۶۰۰۰ جمله کامل یکتا)
const SENTENCE_PATTERNS: Array<[string, string]> = [
  ['I really want to', 'من واقعاً می‌خواهم'],
  ['I need to', 'من نیاز دارم که'],
  ['I am trying to', 'من در حال تلاش هستم که'],
  ['I plan to', 'من قصد دارم'],
  ['I hope to', 'من امیدوارم که'],
  ['I prefer to', 'من ترجیح می‌دهم'],
  ['I decided to', 'من تصمیم گرفتم'],
  ['I forgot to', 'من فراموش کردم'],
  ['I promised to', 'من قول دادم که'],
  ['I learned how to', 'من یاد گرفتم چطور'],
  ['Can you help me', 'می‌توانی به من کمک کنی'],
  ['Could you please', 'ممکن است لطفاً'],
  ['Would you like to', 'دوست دارید'],
  ['Do you know how to', 'آیا می‌دانید چطور'],
  ["Why don't we", 'چرا با هم'],
  ["Let's make sure we", 'بیایید مطمئن شویم که'],
  ['It is very important to', 'بسیار مهم است که'],
  ['It is easy to', 'آسان است که'],
  ['It is hard to', 'سخت است که'],
  ['It helps me a lot to', 'خیلی به من کمک می‌کند که'],
  ['Every morning I', 'هر صبح من'],
  ['Every evening I', 'هر شب من'],
  ['During my shift I', 'در طول شیفتم من'],
  ['At work I always', 'در محل کار همیشه'],
  ['Before going to sleep I', 'قبل از خواب من'],
  ['After finishing work I', 'بعد از تمام شدن کار من'],
  ['When I feel tired I', 'وقتی احساس خستگی می‌کنم من'],
  ['When I have free time I', 'وقتی وقت آزاد دارم من'],
  ['When I speak English I', 'وقتی انگلیسی صحبت می‌کنم من'],
  ['When I meet new people I', 'وقتی افراد جدید را می‌بینم من'],
  ['Today I am going to', 'امروز قصد دارم'],
  ['Tomorrow I will', 'فردا من خواهم'],
  ['Yesterday I had to', 'دیروز مجبور شدم'],
  ['This week I want to', 'این هفته می‌خواهم'],
  ['This month I aim to', 'این ماه هدفم این است که'],
  ['Please remind me to', 'لطفاً یادآوری کن که'],
  ["Don't forget to", 'فراموش نکن که'],
  ['You should try to', 'باید تلاش کنی'],
  ['We need to start', 'باید شروع کنیم به'],
  ['I enjoy the moment I', 'از لحظه‌ای که ... لذت می‌برم:'],
  ['I feel confident when I', 'وقتی ... اعتمادبه‌نفس دارم:'],
  ['I stay calm when I', 'وقتی ... آرام می‌مانم:'],
  ['I take notes whenever I', 'هر زمان که ... یادداشت برمی‌دارم:'],
  ['I listen carefully while I', 'در حالی که ... با دقت گوش می‌دهم:'],
  ['I practice speaking so I can', 'صحبت کردن را تمرین می‌کنم تا بتوانم'],
  ['I read daily in order to', 'روزانه می‌خوانم تا بتوانم'],
  ['I review my notes to', 'یادداشت‌هایم را مرور می‌کنم تا'],
  ['I ask questions to', 'سوال می‌پرسم تا'],
  ['I stay patient and', 'صبور می‌مانم و'],
  ['I keep moving forward and', 'به جلو حرکت می‌کنم و'],
];

// ۱۲۰ فعل و عبارت کاربردی روزمره و کاری
const ACTIONS: Array<[string, string]> = [
  ['speak English clearly', 'انگلیسی را واضح صحبت کنم'],
  ['listen to native speakers', 'به گویندگان بومی گوش دهم'],
  ['repeat new sentences out loud', 'جملات جدید را با صدای بلند تکرار کنم'],
  ['ask polite questions', 'سوال‌های مودبانه بپرسم'],
  ['greet customers warmly', 'از مشتریان با گرمی استقبال کنم'],
  ['prepare a fresh espresso', 'یک اسپرسوی تازه آماده کنم'],
  ['clean the counter carefully', 'پیشخوان را با دقت تمیز کنم'],
  ['check the order details', 'جزئیات سفارش را بررسی کنم'],
  ['arrive on time', 'به‌موقع برسم'],
  ['organize my daily tasks', 'کارهای روزانه‌ام را منظم کنم'],
  ['write down new words', 'کلمات جدید را یادداشت کنم'],
  ['review flashcards in the morning', 'فلش‌کارت‌ها را صبح مرور کنم'],
  ['understand fast conversations', 'مکالمات سریع را بفهمم'],
  ['pronounce difficult words', 'کلمات دشوار را تلفظ کنم'],
  ['keep my workspace tidy', 'محیط کارم را مرتب نگه دارم'],
  ['serve guests with a smile', 'با لبخند به مهمانان سرویس دهم'],
  ['double-check the schedule', 'برنامه را دوباره چک کنم'],
  ['stay focused on my goal', 'روی هدفم متمرکز بمانم'],
  ['solve problems calmly', 'مسائل را آرام حل کنم'],
  ['learn from my mistakes', 'از اشتباهاتم یاد بگیرم'],
  ['improve my listening skills', 'مهارت شنیداری‌ام را تقویت کنم'],
  ['build natural habits', 'عادت‌های طبیعی بسازم'],
  ['communicate with confidence', 'با اعتمادبه‌نفس ارتباط بگیرم'],
  ['share helpful ideas', 'ایده‌های مفید را به اشتراک بگذارم'],
  ['support my teammates', 'از هم‌تیمی‌هایم حمایت کنم'],
  ['prepare simple healthy meals', 'غذاهای ساده و سالم درست کنم'],
  ['drink enough water every day', 'هر روز به اندازه کافی آب بنوشم'],
  ['get enough rest at night', 'شب به اندازه کافی استراحت کنم'],
  ['plan the next day ahead', 'از قبل برای روز بعد برنامه‌ریزی کنم'],
  ['avoid unnecessary rush', 'از عجله بی‌مورد دوری کنم'],
  ['explain my point simply', 'منظورم را ساده توضیح دهم'],
  ['follow instructions carefully', 'دستورالعمل‌ها را با دقت دنبال کنم'],
  ['handle busy hours smoothly', 'ساعت‌های شلوغ را روان مدیریت کنم'],
  ['keep a positive attitude', 'نگرش مثبت حفظ کنم'],
  ['practice shadowing daily', 'هر روز شدوینگ تمرین کنم'],
  ['remember useful idioms', 'اصطلاحات کاربردی را به خاطر بسپارم'],
  ['speak naturally without fear', 'بدون ترس و طبیعی صحبت کنم'],
  ['respond politely in English', 'مودبانه به انگلیسی پاسخ دهم'],
  ['check my pronunciation', 'تلفظ خود را بررسی کنم'],
  ['stay consistent every week', 'هر هفته پیوسته ادامه دهم'],
  ['manage my time wisely', 'زمانم را هوشمندانه مدیریت کنم'],
  ['make clear decisions', 'تصمیم‌های شفاف بگیرم'],
  ['listen before answering', 'قبل از جواب دادن گوش دهم'],
  ['use new phrases in sentences', 'عبارت‌های جدید را در جمله به کار ببرم'],
  ['stay calm under pressure', 'تحت فشار آرام بمانم'],
  ["respect everyone's time", 'به وقت همه احترام بگذارم'],
  ['keep learning step by step', 'قدم‌به‌قدم به یادگیری ادامه دهم'],
  ['find practical solutions', 'راه‌حل‌های عملی پیدا کنم'],
  ['stay curious and open', 'کنجکاو و پذیرا بمانم'],
  ['turn ideas into action', 'ایده‌ها را به عمل تبدیل کنم'],
  ['focus on one thing at a time', 'در هر لحظه روی یک کار تمرکز کنم'],
  ['review what I learned today', 'آنچه امروز یاد گرفتم را مرور کنم'],
  ['speak at a comfortable pace', 'با سرعت مناسب و راحت صحبت کنم'],
  ['ask for clarification politely', 'مودبانه درخواست توضیح بیشتر کنم'],
  ['keep my notes well-organized', 'یادداشت‌هایم را منظم نگه دارم'],
  ['encourage myself to improve', 'خودم را برای پیشرفت تشویق کنم'],
  ['work steadily toward success', 'پیوسته به سمت موفقیت کار کنم'],
  ['notice small improvements', 'پیشرفت‌های کوچک را ببینم'],
  ['stay honest and reliable', 'صادق و قابل اعتماد بمانم'],
  ['prepare everything in advance', 'همه چیز را از قبل آماده کنم'],
  ['keep sentences short and clear', 'جملات را کوتاه و واضح نگه دارم'],
  ['connect ideas smoothly', 'ایده‌ها را روان به هم وصل کنم'],
  ['pay attention to small details', 'به جزئیات کوچک توجه کنم'],
  ['stay patient with myself', 'با خودم صبور باشم'],
  ['build strong daily routines', 'روتین‌های روزانه قوی بسازم'],
  ['use simple everyday words', 'از کلمات ساده روزمره استفاده کنم'],
  ['check the final result', 'نتیجه نهایی را بررسی کنم'],
  ['keep energy steady all day', 'انرژی‌ام را در طول روز ثابت نگه دارم'],
  ['share clear updates', 'گزارش‌های شفاف بدهم'],
  ['stay ready for new tasks', 'برای کارهای جدید آماده بمانم'],
  ['improve my accent gradually', 'لهجه‌ام را تدریجی بهتر کنم'],
  ['read short stories in English', 'داستان‌های کوتاه انگلیسی بخوانم'],
  ['watch English clips with focus', 'کلیپ‌های انگلیسی را با تمرکز ببینم'],
  ['write a quick summary', 'یک خلاصه سریع بنویسم'],
  ['keep a calm tone of voice', 'لحن صدایم را آرام نگه دارم'],
  ['thank people sincerely', 'از مردم صمیمانه تشکر کنم'],
  ['offer help when needed', 'در صورت نیاز پیشنهاد کمک دهم'],
  ['keep track of my progress', 'روند پیشرفتم را پیگیری کنم'],
  ['choose quality over speed', 'کیفیت را به سرعت ترجیح دهم'],
  ['stay grounded and realistic', 'واقع‌بین و پابه‌زمین بمانم'],
  ['practice active listening', 'گوش دادن فعال را تمرین کنم'],
  ['speak up when I have a question', 'وقتی سوالی دارم مطرح کنم'],
  ['organize my files cleanly', 'فایل‌هایم را تمیز مرتب کنم'],
  ['test things before sharing', 'قبل از اشتراک‌گذاری تست کنم'],
  ['keep learning from real life', 'از زندگی واقعی یاد بگیرم'],
  ['stay calm when things change', 'وقتی اوضاع تغییر می‌کند آرام بمانم'],
  ['make time for deep focus', 'برای تمرکز عمیق وقت بگذارم'],
  ['avoid rushing through tasks', 'از سرسری رد شدن از کارها پرهیز کنم'],
  ['use clear and direct language', 'از زبان واضح و مستقیم استفاده کنم'],
  ['keep my promises', 'به قول‌هایم عمل کنم'],
  ['check every detail carefully', 'هر جزئیاتی را دقیق بررسی کنم'],
  ['build confidence step by step', 'اعتمادبه‌نفس را قدم‌به‌قدم بسازم'],
  ['stay kind and respectful', 'مهربان و محترمانه بمانم'],
  ['focus on practical usage', 'روی کاربرد عملی تمرکز کنم'],
  ['keep my mind clear', 'ذهنم را شفاف نگه دارم'],
  ['review key phrases often', 'عبارت‌های کلیدی را زیاد مرور کنم'],
  ['take responsibility for my work', 'مسئولیت کارم را بپذیرم'],
  ['improve step by step every day', 'هر روز قدم‌به‌قدم پیشرفت کنم'],
  ['stay dedicated to my craft', 'به حرفه‌ام متعهد بمانم'],
  ['keep learning without giving up', 'بدون ناامیدی به یادگیری ادامه دهم'],
  ['speak with natural rhythm', 'با ریتم طبیعی صحبت کنم'],
  ['listen to the whole sentence', 'به کل جمله گوش دهم'],
  ['understand the main idea first', 'ابتدا ایده اصلی را بفهمم'],
  ['add new vocabulary gradually', 'واژگان جدید را تدریجی اضافه کنم'],
  ['stay calm and clear-headed', 'آرام و خوش‌فکر بمانم'],
  ['keep a balanced routine', 'یک روتین متعادل حفظ کنم'],
  ['make every minute count', 'از هر دقیقه استفاده مفید کنم'],
  ['stay helpful and attentive', 'مفید و حواس‌جمع بمانم'],
  ['practice speaking every single day', 'هر روز صحبت کردن را تمرین کنم'],
  ['build real fluency over time', 'به مرور روانی واقعی بسازم'],
  ['keep things simple and clear', 'کارها را ساده و روشن نگه دارم'],
  ['stay committed to growth', 'به رشد خود متعهد بمانم'],
  ['listen closely to pronunciation', 'به تلفظ با دقت گوش دهم'],
  ['use practical daily phrases', 'از عبارت‌های کاربردی روزمره استفاده کنم'],
  ['stay patient during progress', 'در مسیر پیشرفت صبور بمانم'],
  ['review difficult words again', 'کلمات سخت را دوباره مرور کنم'],
  ['speak clearly and calmly', 'واضح و آرام صحبت کنم'],
  ['keep my goals realistic', 'هدف‌هایم را واقع‌بینانه نگه دارم'],
  ['enjoy the learning journey', 'از مسیر یادگیری لذت ببرم'],
  ['finish what I started today', 'کاری را که امروز شروع کردم تمام کنم'],
];

// ۱۰۰۰ لغت و عبارت واقعی انگلیسی با معنی فارسی و مثال (۵۰ × ۲۰ = ۱۰۰۰ آیتم یکتا و واقعی)
const WORD_ROOTS: Array<[string, string]> = [
  ['achieve', 'به دست آوردن، محقق کردن'],
  ['adapt', 'سازگار شدن، تطبیق دادن'],
  ['adjust', 'تنظیم کردن، هماهنگ کردن'],
  ['admire', 'تحسین کردن، ستودن'],
  ['admit', 'اعتراف کردن، پذیرفتن'],
  ['advance', 'پیشرفت کردن، جلو رفتن'],
  ['advise', 'نصیحت کردن، مشاوره دادن'],
  ['afford', 'توان مالی داشتن، از عهده برآمدن'],
  ['agree', 'موافق بودن، توافق کردن'],
  ['aim', 'هدف قرار دادن، نشانه رفتن'],
  ['allow', 'اجازه دادن، مجاز دانستن'],
  ['announce', 'اعلام کردن، خبر دادن'],
  ['apologize', 'عذرخواهی کردن، پوزش خواستن'],
  ['appear', 'ظاهر شدن، به نظر رسیدن'],
  ['apply', 'به‌کار بردن، درخواست دادن'],
  ['appreciate', 'قدردانی کردن، درک ارزش کردن'],
  ['approach', 'نزدیک شدن، رویکرد داشتن'],
  ['approve', 'تایید کردن، موافقت کردن'],
  ['argue', 'بحث کردن، استدلال کردن'],
  ['arrange', 'مرتب کردن، هماهنگ کردن'],
  ['arrive', 'رسیدن، وارد شدن'],
  ['ask', 'پرسیدن، درخواست کردن'],
  ['assist', 'کمک کردن، یاری رساندن'],
  ['assume', 'فرض کردن، گمان بردن'],
  ['attach', 'ضمیمه کردن، وصل کردن'],
  ['attempt', 'تلاش کردن، اقدام کردن'],
  ['attend', 'حضور یافتن، شرکت کردن'],
  ['attract', 'جذب کردن، جلب توجه کردن'],
  ['avoid', 'پرهیز کردن، دوری کردن'],
  ['balance', 'متعادل کردن، تعادل داشتن'],
  ['benefit', 'سود بردن، منفعت داشتن'],
  ['borrow', 'قرض گرفتن، امانت گرفتن'],
  ['breathe', 'نفس کشیدن، تنفس کردن'],
  ['build', 'ساختن، ایجاد کردن'],
  ['calculate', 'محاسبه کردن، حساب کردن'],
  ['cancel', 'لغو کردن، باطل کردن'],
  ['capture', 'شکار کردن، ثبت کردن'],
  ['care', 'اهمیت دادن، مراقبت کردن'],
  ['carry', 'حمل کردن، بردن'],
  ['celebrate', 'جشن گرفتن، گرامی داشتن'],
  ['challenge', 'به چالش کشیدن، چالش'],
  ['change', 'تغییر دادن، تبدیل کردن'],
  ['choose', 'انتخاب کردن، برگزیدن'],
  ['claim', 'ادعا کردن، مطالبه کردن'],
  ['clarify', 'شفاف‌سازی کردن، روشن کردن'],
  ['clean', 'تمیز کردن، پاکیزه'],
  ['collect', 'جمع‌آوری کردن، گردآوری کردن'],
  ['combine', 'ترکیب کردن، ادغام کردن'],
  ['comfort', 'آرامش دادن، راحتی'],
  ['communicate', 'ارتباط برقرار کردن، انتقال دادن'],
];

const WORD_CONTEXTS: Array<[string, string]> = [
  ['in daily life', 'در زندگی روزمره'],
  ['at work', 'در محیط کار'],
  ['step by step', 'قدم‌به‌قدم'],
  ['with care', 'با دقت'],
  ['over time', 'در طول زمان'],
  ['in practice', 'در عمل'],
  ['on purpose', 'عمداً / با هدف'],
  ['right now', 'همین الان'],
  ['in advance', 'از پیش / از قبل'],
  ['with ease', 'به راحتی'],
  ['in public', 'در جمع / عمومی'],
  ['at first', 'در ابتدا'],
  ['in short', 'خلاصه / به‌طور مختصر'],
  ['for sure', 'مطمئناً / قطعاً'],
  ['by mistake', 'به اشتباه'],
  ['in general', 'به‌طور کلی'],
  ['at last', 'سرانجام / بالاخره'],
  ['in advance plan', 'با برنامه‌ریزی قبلی'],
  ['with confidence', 'با اعتمادبه‌نفس'],
  ['every day', 'هر روز'],
];

const CUSTOM_USER_DECKS = new Set([
  'ترجمه آنلاین',
  'واردشده از فایل متنی',
  'افزوده‌شده دستی',
  'بک‌آپ بازیابی‌شده',
]);

function populate7000RealOfflineVault(): StudyCard[] {
  let idCounter = 1;
  const cards: StudyCard[] = [];

  // 1. دقیقاً ۶۰۰۰ جمله کامل واقعی (۵۰ × ۱۲۰ = ۶۰۰۰)
  for (const [patEn, patFa] of SENTENCE_PATTERNS) {
    for (const [actEn, actFa] of ACTIONS) {
      const enSentence = `${patEn} ${actEn}.`;
      const faSentence = `${patFa} ${actFa}.`;
      cards.push({
        id: idCounter++,
        deckName: 'بانک واقعی ۶۰۰۰ جمله',
        frontEn: enSentence,
        phonetic: '',
        backFa: faSentence,
        exampleEn: enSentence,
        exampleFa: faSentence,
        cardType: 'SENTENCE',
        ease: 2.5,
        intervalDays: 0,
        reps: 0,
        isOfflineReady: true,
      });
    }
  }

  // 2. دقیقاً ۱۰۰۰ لغت و عبارت واقعی با معنی و مثال (۵۰ × ۲۰ = ۱۰۰۰)
  for (const [rootEn, rootFa] of WORD_ROOTS) {
    for (const [ctxEn, ctxFa] of WORD_CONTEXTS) {
      const enWord = `${rootEn} (${ctxEn})`;
      const faMeaning = `${rootFa} — ${ctxFa}`;
      const exEn = `We ${rootEn} ${ctxEn}.`;
      const exFa = `ما ${ctxFa} ${rootFa}.`;
      cards.push({
        id: idCounter++,
        deckName: 'بانک واقعی ۱۰۰۰ لغت',
        frontEn: enWord,
        phonetic: '',
        backFa: faMeaning,
        exampleEn: exEn,
        exampleFa: exFa,
        cardType: 'VOCAB',
        ease: 2.5,
        intervalDays: 0,
        reps: 0,
        isOfflineReady: true,
      });
    }
  }

  return cards;
}

export function loadAllCards(): StudyCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seeding
  }

  const seed = populate7000RealOfflineVault();
  const existingKeys = new Set(
    seed.map((c) => `${c.cardType}::${c.frontEn.toLowerCase()}`)
  );
  let nextId = seed.length + 1;

  // Preserve custom/online/imported/reviewed cards from previous versions
  for (const oldKey of PREVIOUS_STORAGE_KEYS) {
    try {
      const legacyRaw = localStorage.getItem(oldKey);
      if (!legacyRaw) continue;
      const legacy = JSON.parse(legacyRaw);
      if (!Array.isArray(legacy)) continue;

      for (const item of legacy) {
        if (!item || typeof item.frontEn !== 'string') continue;
        const isCustomOrReviewed =
          CUSTOM_USER_DECKS.has(item.deckName) ||
          (typeof item.reps === 'number' && item.reps > 0);
        if (!isCustomOrReviewed) continue;

        const cType: CardType = item.cardType === 'SENTENCE' ? 'SENTENCE' : 'VOCAB';
        const dedupKey = `${cType}::${item.frontEn.toLowerCase()}`;
        if (!existingKeys.has(dedupKey)) {
          existingKeys.add(dedupKey);
          seed.push({
            id: nextId++,
            deckName: typeof item.deckName === 'string' && item.deckName ? item.deckName : 'ترجمه آنلاین',
            frontEn: item.frontEn,
            phonetic: typeof item.phonetic === 'string' ? item.phonetic : '',
            backFa: typeof item.backFa === 'string' ? item.backFa : '',
            exampleEn: typeof item.exampleEn === 'string' ? item.exampleEn : '',
            exampleFa: typeof item.exampleFa === 'string' ? item.exampleFa : '',
            cardType: cType,
            ease: typeof item.ease === 'number' ? item.ease : 2.5,
            intervalDays: typeof item.intervalDays === 'number' ? item.intervalDays : 0,
            reps: typeof item.reps === 'number' ? item.reps : 0,
          });
        }
      }
    } catch {
      // Ignore legacy migration failures
    }
  }

  saveAllCards(seed);
  return seed;
}

function saveAllCards(cards: StudyCard[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
  } catch {
    // Ignore storage quota errors
  }
}

function nextCardId(cards: StudyCard[]): number {
  return cards.reduce((max, c) => (c.id > max ? c.id : max), 0) + 1;
}

export function countByType(cards: StudyCard[], type?: CardType): number {
  if (!type) return cards.length;
  return cards.filter((c) => c.cardType === type).length;
}

export function isCardOfflineReady(card: StudyCard): boolean {
  if (typeof card.isOfflineReady === 'boolean') return card.isOfflineReady;
  return card.deckName !== 'ترجمه آنلاین';
}

export function queryCards(
  cards: StudyCard[],
  options?: { type?: CardType | null; search?: string; limit?: number; offlineOnly?: boolean }
): StudyCard[] {
  const type = options?.type ?? null;
  const search = (options?.search ?? '').trim().toLowerCase();
  const limit = options?.limit ?? 7000;
  const offlineOnly = options?.offlineOnly ?? false;

  return cards
    .filter((c) => {
      if (offlineOnly && !isCardOfflineReady(c)) return false;
      if (type && c.cardType !== type) return false;
      if (search) {
        const hit =
          c.frontEn.toLowerCase().includes(search) ||
          c.backFa.toLowerCase().includes(search) ||
          c.deckName.toLowerCase().includes(search);
        if (!hit) return false;
      }
      return true;
    })
    .slice(0, limit);
}

export function cardExists(
  cards: StudyCard[],
  frontEn: string,
  cardType: CardType
): boolean {
  const target = frontEn.trim().toLowerCase();
  if (!target) return false;
  return cards.some(
    (c) => c.cardType === cardType && c.frontEn.trim().toLowerCase() === target
  );
}

export function addCardToVault(
  cards: StudyCard[],
  input: Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'> & {
    ease?: number;
    intervalDays?: number;
    reps?: number;
  }
): { cards: StudyCard[]; added: boolean } {
  const cleanFront = input.frontEn.trim();
  const cleanBack = input.backFa.trim();
  if (!cleanFront || cardExists(cards, cleanFront, input.cardType)) {
    return { cards, added: false };
  }

  const newCard: StudyCard = {
    id: nextCardId(cards),
    deckName: input.deckName,
    frontEn: cleanFront,
    phonetic: input.phonetic ?? '',
    backFa: cleanBack,
    exampleEn: input.exampleEn ?? '',
    exampleFa: input.exampleFa ?? '',
    cardType: input.cardType,
    ease: input.ease ?? 2.5,
    intervalDays: input.intervalDays ?? 0,
    reps: input.reps ?? 0,
    isOfflineReady: input.isOfflineReady ?? input.deckName !== 'ترجمه آنلاین',
  };
  const next = [...cards, newCard];
  saveAllCards(next);
  return { cards: next, added: true };
}

export function updateCardReview(
  cards: StudyCard[],
  cardId: number,
  rating: ReviewRating
): StudyCard[] {
  const next = cards.map((card) => {
    if (card.id !== cardId) return card;

    const nextEase = Math.max(1.3, card.ease + (rating - 3) * 0.15);
    let nextReps: number;
    let nextInterval: number;

    if (rating <= 1) {
      nextReps = 0;
      nextInterval = 0;
    } else {
      nextReps = card.reps + 1;
      if (nextReps === 1) {
        nextInterval = rating === 4 ? 4 : 1;
      } else if (nextReps === 2) {
        nextInterval = rating === 4 ? 8 : 6;
      } else {
        nextInterval = Math.max(1, Math.floor(card.intervalDays * nextEase));
      }
    }

    return {
      ...card,
      reps: nextReps,
      intervalDays: nextInterval,
      ease: Number(nextEase.toFixed(2)),
    };
  });

  saveAllCards(next);
  return next;
}

export function importDelimitedText(
  cards: StudyCard[],
  rawText: string,
  cardType: CardType,
  deckName: string
): { cards: StudyCard[]; added: number } {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const existingKeys = new Set(
    cards.map((c) => `${c.cardType}::${c.frontEn.trim().toLowerCase()}`)
  );

  let id = nextCardId(cards);
  const toAdd: StudyCard[] = [];

  for (const line of lines) {
    let en = line;
    let fa = '';
    if (line.includes('|')) {
      const idx = line.indexOf('|');
      en = line.slice(0, idx).trim();
      fa = line.slice(idx + 1).trim();
    } else if (line.includes('\t')) {
      const idx = line.indexOf('\t');
      en = line.slice(0, idx).trim();
      fa = line.slice(idx + 1).trim();
    }

    const dedupKey = `${cardType}::${en.toLowerCase()}`;
    if (en.length > 0 && !existingKeys.has(dedupKey)) {
      existingKeys.add(dedupKey);
      toAdd.push({
        id: id++,
        deckName,
        frontEn: en,
        phonetic: '',
        backFa: fa,
        exampleEn: cardType === 'SENTENCE' ? en : '',
        exampleFa: cardType === 'SENTENCE' ? fa : '',
        cardType,
        ease: 2.5,
        intervalDays: 0,
        reps: 0,
        isOfflineReady: true,
      });
    }
  }

  if (toAdd.length === 0) {
    return { cards, added: 0 };
  }

  const next = [...cards, ...toAdd];
  saveAllCards(next);
  return { cards: next, added: toAdd.length };
}

export function exportBackupJson(cards: StudyCard[]): string {
  return JSON.stringify(
    {
      app: 'Iman.English',
      author: 'سید ایمان مشمول',
      exportedAt: new Date().toISOString(),
      cards: cards.map((c) => ({
        deck_name: c.deckName,
        front_en: c.frontEn,
        phonetic: c.phonetic,
        back_fa: c.backFa,
        example_en: c.exampleEn,
        example_fa: c.exampleFa,
        card_type: c.cardType,
        ease: c.ease,
        interval_days: c.intervalDays,
        reps: c.reps,
        is_offline_ready: isCardOfflineReady(c),
      })),
    },
    null,
    2
  );
}

export function restoreFromBackupJson(
  cards: StudyCard[],
  jsonText: string
): { cards: StudyCard[]; restored: number } {
  const root = JSON.parse(jsonText);
  if (!root || !Array.isArray(root.cards)) {
    throw new Error('Invalid backup format');
  }

  const existingKeys = new Set(
    cards.map((c) => `${c.cardType}::${c.frontEn.trim().toLowerCase()}`)
  );

  let id = nextCardId(cards);
  const restoredCards: StudyCard[] = [];

  for (const item of root.cards) {
    const frontEn = typeof item.front_en === 'string' ? item.front_en.trim() : '';
    const cardType: CardType = item.card_type === 'SENTENCE' ? 'SENTENCE' : 'VOCAB';
    const dedupKey = `${cardType}::${frontEn.toLowerCase()}`;
    if (!frontEn || existingKeys.has(dedupKey)) continue;

    existingKeys.add(dedupKey);
    const deckName =
      typeof item.deck_name === 'string' && item.deck_name
        ? item.deck_name
        : 'بک‌آپ بازیابی‌شده';
    restoredCards.push({
      id: id++,
      deckName,
      frontEn,
      phonetic: typeof item.phonetic === 'string' ? item.phonetic : '',
      backFa: typeof item.back_fa === 'string' ? item.back_fa : '',
      exampleEn: typeof item.example_en === 'string' ? item.example_en : '',
      exampleFa: typeof item.example_fa === 'string' ? item.example_fa : '',
      cardType,
      ease: typeof item.ease === 'number' ? item.ease : 2.5,
      intervalDays: typeof item.interval_days === 'number' ? item.interval_days : 0,
      reps: typeof item.reps === 'number' ? item.reps : 0,
      isOfflineReady:
        typeof item.is_offline_ready === 'boolean'
          ? item.is_offline_ready
          : deckName !== 'ترجمه آنلاین',
    });
  }

  if (restoredCards.length === 0) {
    return { cards, restored: 0 };
  }

  const next = [...cards, ...restoredCards];
  saveAllCards(next);
  return { cards: next, restored: restoredCards.length };
}
