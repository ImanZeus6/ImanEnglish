import { CardQueryOptions, CardType, ReviewRating, StudyCard } from '../types';

const STORAGE_KEY = 'iman_english_vault_cards_v1';
const DB_NAME = 'ImanEnglishVaultDB';
const DB_VERSION = 1;
const STORE_NAME = 'cards';

const SEED_CARDS: Array<Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'>> = [
  {
    deckName: 'مکالمه روزمره',
    frontEn: 'I really want to speak English clearly.',
    phonetic: '/aɪ ˈrɪəli wɒnt tə spiːk ˈɪŋɡlɪʃ ˈklɪərli/',
    backFa: 'من واقعاً می‌خواهم انگلیسی را واضح صحبت کنم.',
    exampleEn: 'I really want to speak English clearly during daily conversations.',
    exampleFa: 'من واقعاً می‌خواهم در مکالمات روزمره انگلیسی را واضح صحبت کنم.',
    cardType: 'SENTENCE',
    isOfflineReady: true,
  },
  {
    deckName: 'شنیداری و درک مطلب',
    frontEn: 'I really want to listen to native speakers.',
    phonetic: '/aɪ ˈrɪəli wɒnt tə ˈlɪsən tə ˈneɪtɪv ˈspiːkərz/',
    backFa: 'من واقعاً می‌خواهم به صحبت بومی‌زبان‌ها گوش بدهم.',
    exampleEn: 'Listening to native speakers helps you catch natural stress and rhythm.',
    exampleFa: 'گوش دادن به بومی‌زبان‌ها به شما کمک می‌کند تکیه و آهنگ طبیعی را بگیرید.',
    cardType: 'SENTENCE',
    isOfflineReady: true,
  },
  {
    deckName: 'پیشرفت و استمرار',
    frontEn: 'Consistency builds real fluency over time.',
    phonetic: '/kənˈsɪstənsi bɪldz rɪəl ˈfluːənsi ˈəʊvər taɪm/',
    backFa: 'استمرار و پیوستگی به‌مرور زمان روانی واقعی می‌سازد.',
    exampleEn: 'Even twenty minutes of daily practice builds real fluency over time.',
    exampleFa: 'حتی بیست دقیقه تمرین روزانه به‌مرور زمان روانی واقعی می‌سازد.',
    cardType: 'SENTENCE',
    isOfflineReady: true,
  },
  {
    deckName: 'واژگان پایه',
    frontEn: 'fluent',
    phonetic: '/ˈfluːənt/',
    backFa: 'روان، مسلط (در صحبت کردن)',
    exampleEn: 'She is fluent in both English and Persian.',
    exampleFa: 'او به هر دو زبان انگلیسی و فارسی روان صحبت می‌کند.',
    cardType: 'VOCAB',
    isOfflineReady: true,
  },
  {
    deckName: 'واژگان پایه',
    frontEn: 'pronunciation',
    phonetic: '/prəˌnʌnsiˈeɪʃən/',
    backFa: 'تلفظ',
    exampleEn: 'Good pronunciation makes your message easier to understand.',
    exampleFa: 'تلفظ خوب فهمیدن پیام شما را آسان‌تر می‌کند.',
    cardType: 'VOCAB',
    isOfflineReady: true,
  },
  {
    deckName: 'واژگان پایه',
    frontEn: 'acquire',
    phonetic: '/əˈkwaɪər/',
    backFa: 'کسب کردن، فرا گرفتن (طبیعی)',
    exampleEn: 'Children acquire new vocabulary through context.',
    exampleFa: 'کودکان واژگان جدید را از طریق متن و موقعیت فرا می‌گیرند.',
    cardType: 'VOCAB',
    isOfflineReady: true,
  },
];

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function buildInitialCards(): StudyCard[] {
  return SEED_CARDS.map((item, index) => ({
    ...item,
    id: index + 1,
    deckName: normalizeText(item.deckName) || 'عمومی',
    frontEn: normalizeText(item.frontEn),
    phonetic: normalizeText(item.phonetic),
    backFa: normalizeText(item.backFa),
    exampleEn: normalizeText(item.exampleEn),
    exampleFa: normalizeText(item.exampleFa),
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    isOfflineReady: item.isOfflineReady ?? true,
  }));
}

function canUseIndexedDb(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (!canUseIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('cardType', 'cardType', { unique: false });
          store.createIndex('deckName', 'deckName', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function syncCardsToIndexedDb(cards: StudyCard[]): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const card of cards) {
        store.put(card);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function loadCardsFromIndexedDb(): Promise<StudyCard[] | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const result = Array.isArray(req.result) ? (req.result as StudyCard[]) : [];
        db.close();
        resolve(result.length > 0 ? result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

function saveToLocalStorage(cards: StudyCard[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
    }
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function saveAllCards(cards: StudyCard[]): void {
  saveToLocalStorage(cards);
  void syncCardsToIndexedDb(cards);
}

export function loadAllCards(): StudyCard[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as StudyCard[];
        }
      }
    }
  } catch {
    // Fallback to seed cards
  }
  const initial = buildInitialCards();
  saveAllCards(initial);
  return initial;
}

export function isCardOfflineReady(card: StudyCard): boolean {
  return Boolean(card.isOfflineReady || card.frontEn.trim().length > 0);
}

export function countByType(cards: StudyCard[], cardType: CardType): number {
  return cards.filter((c) => c.cardType === cardType).length;
}

export function queryCards(cards: StudyCard[], options: CardQueryOptions = {}): StudyCard[] {
  const { type = null, deckName, search, onlyOffline = false, limit = 20000 } = options;
  const q = (search || '').trim().toLowerCase();

  const filtered = cards.filter((card) => {
    if (type && card.cardType !== type) return false;
    if (deckName && card.deckName !== deckName) return false;
    if (onlyOffline && !isCardOfflineReady(card)) return false;
    if (q) {
      const hay = `${card.frontEn} ${card.backFa} ${card.deckName} ${card.exampleEn} ${card.exampleFa}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return filtered.slice(0, Math.max(1, limit));
}

function nextId(cards: StudyCard[]): number {
  let maxId = 0;
  for (const c of cards) {
    if (typeof c.id === 'number' && c.id > maxId) maxId = c.id;
  }
  return maxId + 1;
}

export function addCardToVault(
  cards: StudyCard[],
  input: Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'>
): { cards: StudyCard[]; added: boolean } {
  const cleanFront = normalizeText(input.frontEn);
  if (!cleanFront) return { cards, added: false };

  const duplicate = cards.some(
    (c) =>
      c.frontEn.toLowerCase() === cleanFront.toLowerCase() &&
      c.cardType === input.cardType
  );
  if (duplicate) return { cards, added: false };

  const newCard: StudyCard = {
    id: nextId(cards),
    deckName: normalizeText(input.deckName) || 'عمومی',
    frontEn: cleanFront,
    phonetic: normalizeText(input.phonetic || ''),
    backFa: normalizeText(input.backFa || ''),
    exampleEn: normalizeText(input.exampleEn || ''),
    exampleFa: normalizeText(input.exampleFa || ''),
    cardType: input.cardType,
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    isOfflineReady: input.isOfflineReady ?? true,
  };

  const next = [newCard, ...cards];
  saveAllCards(next);
  return { cards: next, added: true };
}

export function importDelimitedText(
  cards: StudyCard[],
  rawText: string,
  cardType: CardType,
  deckName: string
): { cards: StudyCard[]; added: number } {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let current = [...cards];
  let addedCount = 0;

  for (const line of lines) {
    const parts = line.includes('|') ? line.split('|') : line.split('\t');
    const frontEn = normalizeText(parts[0] || '');
    if (!frontEn) continue;

    const backFa = normalizeText(parts[1] || '');
    const exampleEn = normalizeText(parts[2] || (cardType === 'SENTENCE' ? frontEn : ''));
    const exampleFa = normalizeText(parts[3] || (cardType === 'SENTENCE' ? backFa : ''));

    const res = addCardToVault(current, {
      deckName: deckName || (cardType === 'SENTENCE' ? 'شدوینگ' : 'واژگان'),
      frontEn,
      phonetic: '',
      backFa,
      exampleEn,
      exampleFa,
      cardType,
      isOfflineReady: true,
    });

    if (res.added) {
      current = res.cards;
      addedCount += 1;
    }
  }

  if (addedCount > 0) {
    saveAllCards(current);
  }
  return { cards: current, added: addedCount };
}

export function updateCardReview(
  cards: StudyCard[],
  cardId: number,
  rating: ReviewRating
): StudyCard[] {
  const nowIso = new Date().toISOString();
  const updated = cards.map((card) => {
    if (card.id !== cardId) return card;

    let nextReps = card.reps;
    let nextInterval = card.intervalDays;
    let nextEase = card.ease;

    if (rating === 1) {
      nextReps = 0;
      nextInterval = 0;
      nextEase = Math.max(1.3, Number((card.ease - 0.2).toFixed(2)));
    } else if (rating === 2) {
      nextReps += 1;
      nextInterval = card.intervalDays <= 0 ? 1 : Math.max(1, Math.round(card.intervalDays * 1.2));
      nextEase = Math.max(1.3, Number((card.ease - 0.15).toFixed(2)));
    } else if (rating === 3) {
      nextReps += 1;
      if (card.reps === 0) nextInterval = 1;
      else if (card.reps === 1) nextInterval = 6;
      else nextInterval = Math.max(1, Math.round(card.intervalDays * card.ease));
    } else {
      nextReps += 1;
      if (card.reps === 0) nextInterval = 4;
      else nextInterval = Math.max(4, Math.round(card.intervalDays * card.ease * 1.3));
      nextEase = Number((card.ease + 0.1).toFixed(2));
    }

    return {
      ...card,
      reps: nextReps,
      intervalDays: nextInterval,
      ease: nextEase,
      lastReviewedAt: nowIso,
    };
  });

  saveAllCards(updated);
  return updated;
}

export function exportBackupJson(cards: StudyCard[]): string {
  return JSON.stringify(
    {
      app: 'Iman.English',
      version: 1,
      exportedAt: new Date().toISOString(),
      cards,
    },
    null,
    2
  );
}

export function restoreFromBackupJson(
  existingCards: StudyCard[],
  jsonText: string
): { cards: StudyCard[]; restored: number } {
  const parsed = JSON.parse(jsonText) as unknown;
  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { cards?: unknown }).cards)
    ? (parsed as { cards: unknown[] }).cards
    : null;

  if (!rawList) {
    throw new Error('Invalid backup structure');
  }

  let current = [...existingCards];
  let restored = 0;

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<StudyCard>;
    const frontEn = normalizeText(String(obj.frontEn || ''));
    if (!frontEn) continue;
    const cardType: CardType = obj.cardType === 'VOCAB' ? 'VOCAB' : 'SENTENCE';

    const res = addCardToVault(current, {
      deckName: normalizeText(String(obj.deckName || 'بک‌آپ')),
      frontEn,
      phonetic: normalizeText(String(obj.phonetic || '')),
      backFa: normalizeText(String(obj.backFa || '')),
      exampleEn: normalizeText(String(obj.exampleEn || '')),
      exampleFa: normalizeText(String(obj.exampleFa || '')),
      cardType,
      isOfflineReady: obj.isOfflineReady ?? true,
    });

    if (res.added) {
      current = res.cards;
      restored += 1;
    }
  }

  if (restored > 0) {
    saveAllCards(current);
  }
  return { cards: current, restored };
}
