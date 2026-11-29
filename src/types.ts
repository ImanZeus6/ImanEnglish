export type CardType = 'SENTENCE' | 'VOCAB';

export type ReviewRating = 1 | 2 | 3 | 4;

export type TabKey = 'shadowing' | 'flashcards' | 'speaking' | 'online' | 'backup';

export interface StudyCard {
  id: number;
  deckName: string;
  frontEn: string;
  phonetic: string;
  backFa: string;
  exampleEn: string;
  exampleFa: string;
  cardType: CardType;
  ease: number;
  intervalDays: number;
  reps: number;
  isOfflineReady?: boolean;
}

export interface PodcastEpisode {
  orderNumber: number;
  title: string;
  showName: string;
  summary: string;
  streamUrl: string;
  minutes: number;
  releaseDateLabel: string;
  releaseTimestamp: number;
}

export interface TranslateLookupResult {
  queryText: string;
  englishText: string;
  persianText: string;
  phonetic: string;
}

export const APP_META = {
  APP_NAME: 'Iman.English',
  AUTHOR: 'سید ایمان مشمول',
  FEEDBACK_EMAIL: 'imanmashmoul@gmail.com',
  FREE_TAG: 'کاملاً رایگان · بانک آفلاین واقعی ۷۰۰۰ تایی (۶۰۰۰ جمله + ۱۰۰۰ لغت)',
  BBC_LEARNING_URL: 'https://www.bbc.co.uk/learningenglish',
  BBC_SIX_MIN_URL: 'https://www.bbc.co.uk/learningenglish/english/features/6-minute-english',
  PODCAST_INDEX_URL: 'https://podcastindex.org',
  NPR_PODCASTS_URL: 'https://www.npr.org/podcasts',
  VOA_LEARNING_URL: 'https://learningenglish.voanews.com',
  CULIPS_PODCAST_URL: 'https://culips.com',
  IMPORT_GUIDE: `برای افزودن فایل متنی، یک فایل با پسوند .txt یا .csv بسازید و در هر خط یک مورد را به صورت:
متن انگلیسی | ترجمه فارسی
بنویسید (برای مثال: I need a cup of coffee. | من یک فنجان قهوه می‌خواهم.).
پس از انتخاب فایل، تمام خطوط معتبر به صورت خودکار به دیتابیس داخلی اضافه می‌شوند.
برای پشتیبان‌گیری کامل، از دکمه «گرفتن بک‌آپ» و برای بازگردانی، از «تزریق بک‌آپ» استفاده کنید.
برای ارسال پیشنهاد یا درخواست تغییر جدید، به ایمیل imanmashmoul@gmail.com پیام دهید.`,
};
