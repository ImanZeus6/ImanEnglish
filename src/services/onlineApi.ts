import { PodcastEpisode, TranslateLookupResult } from '../types';

const FALLBACK_EPISODES: PodcastEpisode[] = [
  {
    orderNumber: 1,
    title: '6 Minute English — Everyday Habits & Focus',
    showName: 'BBC Learning English',
    releaseDateLabel: 'آفلاین آماده',
    minutes: 6,
    summary: 'تمرین شنیداری کوتاه با واژگان کاربردی روزمره و لهجه بریتانیایی.',
    streamUrl: 'https://www.bbc.co.uk/learningenglish/english/features/6-minute-english',
  },
  {
    orderNumber: 2,
    title: 'Learning English Broadcast — Clear Speaking',
    showName: 'VOA Learning English',
    releaseDateLabel: 'آفلاین آماده',
    minutes: 10,
    summary: 'گفتار شمرده و واضح با لهجه آمریکایی برای تقویت درک شنیداری.',
    streamUrl: 'https://learningenglish.voanews.com',
  },
  {
    orderNumber: 3,
    title: 'Culips Everyday English — Natural Phrasals',
    showName: 'Culips English Podcast',
    releaseDateLabel: 'آفلاین آماده',
    minutes: 14,
    summary: 'اصطلاحات و افعال عبارتی پرکاربرد در مکالمات واقعی.',
    streamUrl: 'https://culips.com',
  },
  {
    orderNumber: 4,
    title: 'NPR Short Wave — Science & Curiosity',
    showName: 'NPR Podcasts',
    releaseDateLabel: 'آفلاین آماده',
    minutes: 12,
    summary: 'داستان‌های کوتاه و جذاب برای آشنایی با ریتم طبیعی زبان انگلیسی.',
    streamUrl: 'https://www.npr.org/podcasts',
  },
];

const LOCAL_DICTIONARY: Record<string, { phonetic: string; fa: string }> = {
  fluent: { phonetic: '/ˈfluːənt/', fa: 'روان، مسلط (در صحبت کردن)' },
  pronunciation: { phonetic: '/prəˌnʌnsiˈeɪʃən/', fa: 'تلفظ' },
  acquire: { phonetic: '/əˈkwaɪər/', fa: 'کسب کردن، فرا گرفتن' },
  consistency: { phonetic: '/kənˈsɪstənsi/', fa: 'استمرار، پیوستگی' },
  practice: { phonetic: '/ˈpræktɪs/', fa: 'تمرین کردن' },
  listen: { phonetic: '/ˈlɪsən/', fa: 'گوش دادن' },
  speak: { phonetic: '/spiːk/', fa: 'صحبت کردن' },
  understand: { phonetic: '/ˌʌndərˈstænd/', fa: 'فهمیدن، درک کردن' },
};

export async function lookupTranslation(
  inputText: string,
  direction: 'en-to-fa' | 'fa-to-en' = 'en-to-fa'
): Promise<TranslateLookupResult> {
  const clean = inputText.trim().replace(/\s+/g, ' ');
  if (!clean) {
    return { englishText: '', phonetic: '', persianText: '' };
  }

  const lower = clean.toLowerCase();
  if (direction === 'en-to-fa' && LOCAL_DICTIONARY[lower]) {
    const item = LOCAL_DICTIONARY[lower];
    return {
      englishText: clean,
      phonetic: item.phonetic,
      persianText: item.fa,
    };
  }

  try {
    const sourceLang = direction === 'en-to-fa' ? 'en' : 'fa';
    const targetLang = direction === 'en-to-fa' ? 'fa' : 'en';
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
      clean
    )}&langpair=${sourceLang}|${targetLang}`;

    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        responseData?: { translatedText?: string };
      };
      const translated = (data?.responseData?.translatedText || '').trim();
      if (translated) {
        return direction === 'en-to-fa'
          ? {
              englishText: clean,
              phonetic: '',
              persianText: translated,
            }
          : {
              englishText: translated,
              phonetic: '',
              persianText: clean,
            };
      }
    }
  } catch {
    // Fallback when offline or network restricted
  }

  return direction === 'en-to-fa'
    ? {
        englishText: clean,
        phonetic: '',
        persianText: 'ترجمه آنلاین در دسترس نیست؛ معنی را دستی وارد کنید.',
      }
    : {
        englishText: '',
        phonetic: '',
        persianText: clean,
      };
}

export async function fetchPodcastEpisodes(query = ''): Promise<PodcastEpisode[]> {
  const q = query.trim().toLowerCase();
  try {
    const searchTerm = encodeURIComponent(q || 'english learning');
    const url = `https://itunes.apple.com/search?term=${searchTerm}&media=podcast&limit=8`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{
          trackName?: string;
          collectionName?: string;
          releaseDate?: string;
          feedUrl?: string;
          trackViewUrl?: string;
          primaryGenreName?: string;
        }>;
      };

      if (Array.isArray(data.results) && data.results.length > 0) {
        return data.results.map((item, idx) => ({
          orderNumber: idx + 1,
          title: item.trackName || item.collectionName || `Episode ${idx + 1}`,
          showName: item.collectionName || item.primaryGenreName || 'English Podcast',
          releaseDateLabel: item.releaseDate ? item.releaseDate.slice(0, 10) : 'آنلاین',
          minutes: 10,
          summary: `پادکست آموزشی انگلیسی از مجموعه ${item.collectionName || 'عمومی'}.`,
          streamUrl: item.trackViewUrl || item.feedUrl || 'https://www.bbc.co.uk/learningenglish',
        }));
      }
    }
  } catch {
    // Fallback to curated list
  }

  if (!q) return FALLBACK_EPISODES;
  const filtered = FALLBACK_EPISODES.filter(
    (ep) =>
      ep.title.toLowerCase().includes(q) ||
      ep.showName.toLowerCase().includes(q) ||
      ep.summary.toLowerCase().includes(q)
  );
  return filtered.length > 0 ? filtered : FALLBACK_EPISODES;
}
