import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ShadowingSection } from './components/ShadowingSection';
import { FlashcardSection } from './components/FlashcardSection';
import { SpeakingSection } from './components/SpeakingSection';
import { OnlineSection } from './components/OnlineSection';
import { BackupSection } from './components/BackupSection';
import {
  addCardToVault,
  countByType,
  importDelimitedText,
  isCardOfflineReady,
  loadAllCards,
  restoreFromBackupJson,
  updateCardReview,
} from './data/vaultDb';
import { useSpeech } from './hooks/useSpeech';
import { CardType, ReviewRating, StudyCard, TabKey } from './types';

export default function App() {
  const [cards, setCards] = useState<StudyCard[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedTab, setSelectedTab] = useState<TabKey>('shadowing');
  const [speechRate, setSpeechRate] = useState<number>(0.95);
  const [useUkVoice, setUseUkVoice] = useState<boolean>(false);
  const [offlineOnlyMode, setOfflineOnlyMode] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const { speak, stop } = useSpeech(speechRate, useUkVoice);

  useEffect(() => {
    const initCards = async () => {
      const data = loadAllCards();
      setCards(data);
      setIsLoaded(true);
    };
    initCards();
  }, []);

  const activeCards = useMemo(
    () => (offlineOnlyMode ? cards.filter(isCardOfflineReady) : cards),
    [cards, offlineOnlyMode]
  );

  const totalSentences = useMemo(() => countByType(activeCards, 'SENTENCE'), [activeCards]);
  const totalVocab = useMemo(() => countByType(activeCards, 'VOCAB'), [activeCards]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const handleTabChange = (tab: TabKey) => {
    stop();
    setSelectedTab(tab);
  };

  const handleRateCard = (cardId: number, rating: ReviewRating) => {
    setCards((prev) => updateCardReview(prev, cardId, rating));
    notify('وضعیت مرور کارت به‌روزرسانی شد.');
  };

  const handleSaveCardSingle = (
    input: Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'>
  ) => {
    const res = addCardToVault(cards, input);
    if (res.added) {
      setCards(res.cards);
      notify('مورد جدید با موفقیت ذخیره شد.');
    } else {
      notify('این مورد قبلاً در مخزن وجود داشته است.');
    }
  };

  const handleImportDelimited = (
    rawText: string,
    cardType: CardType,
    deckName: string
  ): number => {
    const res = importDelimitedText(cards, rawText, cardType, deckName);
    setCards(res.cards);
    return res.added;
  };

  const handleRestoreBackup = (jsonText: string): number => {
    const res = restoreFromBackupJson(cards, jsonText);
    setCards(res.cards);
    return res.restored;
  };

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4 text-center">
        <div>در حال بارگذاری پایگاه داده...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans pb-24">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-900/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-bold text-lg text-white shadow-lg shadow-blue-500/30">
              I
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight">Iman.English</h1>
              <p className="text-xs text-slate-400">یادگیری هوشمند و ماندگار</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => toggleOfflineMode(!offlineOnlyMode)}
              className={`rounded-lg border px-3 py-1.5 font-medium transition-colors ${
                offlineOnlyMode
                  ? 'border-amber-500/50 bg-amber-500/10 text-amber-400'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              {offlineOnlyMode ? 'حالت آفلاین: فعال' : 'حالت ترکیبی'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-5xl overflow-x-auto border-t border-slate-800/60 px-4 py-2 gap-2 scrollbar-none">
          {(
            [
              ['shadowing', 'شدوینگ'],
              ['flashcards', 'فلش‌کارت'],
              ['speaking', 'مکالمه'],
              ['online', 'آنلاین'],
              ['backup', 'داده و بک‌آپ'],
            ] as const
          ).map(([key, label]) => {
            const isActive = selectedTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleTabChange(key)}
                className={`flex-1 min-w-[90px] rounded-lg px-3 py-2 text-center text-xs font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto flex-1 w-full max-w-5xl p-4 sm:p-6 space-y-6">
        {/* Workspace Summary Banner */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-base">مرکز مدیریت و تمرین</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              مجموع کل: {totalSentences} جمله شدوینگ و {totalVocab} واژه و اصطلاح
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUseUkVoice((v) => !v)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              لهجه: {useUkVoice ? 'بریتانیایی (UK)' : 'آمریکایی (US)'}
            </button>
          </div>
        </div>

        {/* Active View */}
        {selectedTab === 'shadowing' && (
          <ShadowingSection
            cards={activeCards}
            onSaveCard={handleSaveCardSingle}
          />
        )}
        {selectedTab === 'flashcards' && (
          <FlashcardSection
            cards={activeCards}
            speak={speak}
            onRateCard={handleRateCard}
          />
        )}
        {selectedTab === 'speaking' && (
          <SpeakingSection
            cards={activeCards}
            useUkVoice={useUkVoice}
            speak={speak}
          />
        )}
        {selectedTab === 'online' && (
          <OnlineSection
            offlineOnlyMode={offlineOnlyMode}
            onEnableHybrid={() => setOfflineOnlyMode(false)}
            onAddCard={handleSaveCardSingle}
            onNotify={notify}
            speak={speak}
          />
        )}
        {selectedTab === 'backup' && (
          <BackupSection
            cards={cards}
            onImportDelimited={handleImportDelimited}
            onRestoreBackup={handleRestoreBackup}
            onNotify={notify}
          />
        )}
      </main>

      {/* Global Toast Notification */}
      {toast && (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 shadow-2xl text-xs sm:text-sm font-medium whitespace-nowrap animate-bounce"
        >
          {toast}
        </aside>
      )}
    </div>
  );
}
