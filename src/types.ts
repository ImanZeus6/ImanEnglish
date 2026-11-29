export type CardType = 'VOCAB' | 'SENTENCE';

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
  lastReviewedAt?: string;
  isOfflineReady: boolean;
}

export interface PodcastEpisode {
  orderNumber: number;
  title: string;
  showName: string;
  releaseDateLabel: string;
  minutes: number;
  summary: string;
  streamUrl: string;
}

export interface TranslateLookupResult {
  englishText: string;
  phonetic: string;
  persianText: string;
}

export interface CardQueryOptions {
  type?: CardType | null;
  deckName?: string;
  search?: string;
  onlyOffline?: boolean;
  limit?: number;
}

export const APP_META = {
  APP_NAME: 'Iman.English',
  AUTHOR: 'Seyed Iman Mashmoul',
  FREE_TAG: 'رایگان و متن‌باز',
  FEEDBACK_EMAIL: 'imanmashmoul@gmail.com',
  BBC_LEARNING_URL: 'https://www.bbc.co.uk/learningenglish',
  BBC_SIX_MIN_URL: 'https://www.bbc.co.uk/learningenglish/english/features/6-minute-english',
  VOA_LEARNING_URL: 'https://learningenglish.voanews.com',
  NPR_PODCASTS_URL: 'https://www.npr.org/podcasts',
  CULIPS_PODCAST_URL: 'https://culips.com',
  PODCAST_INDEX_URL: 'https://podcastindex.org',
  IMPORT_GUIDE:
    'هر خط را به صورت «متن انگلیسی | معنی فارسی» بنویسید یا فایل .txt / .csv انتخاب کنید.\nبرای گرفتن نسخه پشتیبان، از دکمه «گرفتن بک‌آپ» استفاده کنید و در هر زمان با «تزریق بک‌آپ» آن را بازیابی کنید.',
} as const;
