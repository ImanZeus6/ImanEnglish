import { PodcastEpisode, TranslateLookupResult } from '../types';

function containsPersian(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function parseIsoDateToMillis(isoDate: string): number {
  if (!isoDate) return 0;
  const ms = Date.parse(isoDate);
  return Number.isFinite(ms) ? ms : 0;
}

function formatDateLabel(millis: number): string {
  if (!millis || millis <= 0) return 'نامشخص';
  try {
    const d = new Date(millis);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${yyyy}/${mm}/${dd}`;
  } catch {
    return 'نامشخص';
  }
}

async function googleTranslate(
  text: string,
  sourceLang: string,
  targetLang: string
): Promise<string> {
  try {
    const q = encodeURIComponent(text.trim());
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang}&tl=${targetLang}&dt=t&q=${q}`;
    const res = await fetch(url);
    if (!res.ok) return '';
    const outer = await res.json();
    const segs = Array.isArray(outer?.[0]) ? outer[0] : [];
    let out = '';
    for (const item of segs) {
      if (Array.isArray(item) && typeof item[0] === 'string') {
        out += item[0];
      }
    }
    return out.trim();
  } catch {
    return '';
  }
}

async function fetchPhonetic(word: string): Promise<string> {
  try {
    const cleanWord =
      word
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '')
        .split(/\s+/)[0] || '';
    if (!cleanWord) return '';
    const enc = encodeURIComponent(cleanWord);
    const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${enc}`;
    const res = await fetch(url);
    if (!res.ok) return '';

    const arr = await res.json();
    if (!Array.isArray(arr) || arr.length === 0) return '';

    const first = arr[0];
    let phonetic = typeof first.phonetic === 'string' ? first.phonetic : '';
    if (!phonetic && Array.isArray(first.phonetics)) {
      for (const pObj of first.phonetics) {
        if (typeof pObj.text === 'string' && pObj.text.trim()) {
          phonetic = pObj.text.trim();
          break;
        }
      }
    }
    return phonetic;
  } catch {
    return '';
  }
}

export async function smartTranslateLookup(
  input: string
): Promise<TranslateLookupResult | null> {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const isFa = containsPersian(trimmed);
  let enText = '';
  let faText = '';

  if (isFa) {
    faText = trimmed;
    enText = await googleTranslate(trimmed, 'fa', 'en');
  } else {
    enText = trimmed;
    faText = await googleTranslate(trimmed, 'en', 'fa');
  }

  if (!enText && !faText) return null;

  const effectiveEn = enText || trimmed;
  const phonetic = await fetchPhonetic(effectiveEn);

  return {
    queryText: trimmed,
    englishText: effectiveEn,
    persianText: faText || 'ترجمه‌ای یافت نشد',
    phonetic,
  };
}

interface RawPodcastItem {
  title: string;
  showName: string;
  summary: string;
  streamUrl: string;
  minutes: number;
  releaseMillis: number;
}

async function queryItunesRaw(term: string, limitCount: number): Promise<RawPodcastItem[]> {
  const enc = encodeURIComponent(term);
  const url = `https://itunes.apple.com/search?media=podcast&entity=podcastEpisode&limit=${limitCount}&term=${enc}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  const list: RawPodcastItem[] = [];

  for (const item of results) {
    const epUrl = typeof item.episodeUrl === 'string' ? item.episodeUrl : '';
    if (epUrl.startsWith('http')) {
      const mins = Math.round((Number(item.trackTimeMillis) || 0) / 60000);
      const releaseMillis = parseIsoDateToMillis(
        typeof item.releaseDate === 'string' ? item.releaseDate : ''
      );
      const rawSummary = typeof item.description === 'string' ? item.description : '';
      const cleanSummary = rawSummary
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      list.push({
        title: item.trackName || 'Episode',
        showName: item.collectionName || 'Podcast',
        summary: cleanSummary,
        streamUrl: epUrl,
        minutes: mins,
        releaseMillis,
      });
    }
  }
  return list;
}

export async function searchPodcastsChronological(
  term: string,
  limitCount = 40
): Promise<PodcastEpisode[]> {
  try {
    const cleanTerm = term.trim();
    if (!cleanTerm) return [];

    let rawList: RawPodcastItem[] = [];
    if (containsPersian(cleanTerm)) {
      const translated = await googleTranslate(cleanTerm, 'fa', 'en');
      if (translated) {
        rawList = await queryItunesRaw(`${cleanTerm} ${translated}`, limitCount);
        if (rawList.length === 0) {
          rawList = await queryItunesRaw(cleanTerm, limitCount);
        }
        if (rawList.length === 0) {
          rawList = await queryItunesRaw(translated, limitCount);
        }
      } else {
        rawList = await queryItunesRaw(cleanTerm, limitCount);
      }
    } else {
      rawList = await queryItunesRaw(cleanTerm, limitCount);
    }

    const sorted = [...rawList].sort((a, b) => a.releaseMillis - b.releaseMillis);
    return sorted.map((r, index) => ({
      orderNumber: index + 1,
      title: r.title,
      showName: r.showName,
      summary: r.summary,
      streamUrl: r.streamUrl,
      minutes: r.minutes,
      releaseDateLabel: formatDateLabel(r.releaseMillis),
      releaseTimestamp: r.releaseMillis,
    }));
  } catch {
    return [];
  }
}

const OFFLINE_CURATED_EPISODES: Array<{
  title: string;
  showName: string;
  uploadDate: string;
  summary: string;
  minutes: number;
}> = [
  {
    title: 'Daily Routines',
    showName: 'Iman.English Offline Core',
    uploadDate: '2026-10-01',
    summary: 'مکالمات روزمره و عادت‌های صبحگاهی',
    minutes: 6,
  },
  {
    title: 'Cafe & Hospitality',
    showName: 'Iman.English Offline Core',
    uploadDate: '2026-10-15',
    summary: 'عبارت‌های کاربردی کافه و برخورد با مشتری',
    minutes: 8,
  },
  {
    title: 'Shadowing Practice',
    showName: 'Iman.English Offline Core',
    uploadDate: '2026-11-02',
    summary: 'تمرین شنیداری و ریتم طبیعی صحبت کردن',
    minutes: 7,
  },
  {
    title: 'Confidence at Work',
    showName: 'Iman.English Offline Core',
    uploadDate: '2026-11-20',
    summary: 'ارتباط موثر و اعتمادبه‌نفس در محیط کار',
    minutes: 9,
  },
];

export function searchOfflineCuratedEpisodes(term: string): PodcastEpisode[] {
  const q = term.trim().toLowerCase();
  const filtered =
    !q || q === 'زبان نصرت'
      ? OFFLINE_CURATED_EPISODES
      : OFFLINE_CURATED_EPISODES.filter(
          (ep) =>
            ep.title.toLowerCase().includes(q) ||
            ep.summary.toLowerCase().includes(q) ||
            ep.showName.toLowerCase().includes(q)
        );

  return [...filtered]
    .sort((a, b) => a.uploadDate.localeCompare(b.uploadDate))
    .map((ep, idx) => ({
      orderNumber: idx + 1,
      title: ep.title,
      showName: ep.showName,
      summary: ep.summary,
      streamUrl: '',
      minutes: ep.minutes,
      releaseDateLabel: ep.uploadDate.replace(/-/g, '/'),
      releaseTimestamp: Date.parse(ep.uploadDate) || 0,
    }));
}
