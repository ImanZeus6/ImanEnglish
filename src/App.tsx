import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackupSection,
} from './components/BackupSection';
import { FlashcardSection } from './components/FlashcardSection';
import { OnlineSection } from './components/OnlineSection';
import { ShadowingSection } from './components/ShadowingSection';
import { SpeakingSection } from './components/SpeakingSection';
import { AboutModal } from './components/AboutModal';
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
import { APP_META, CardType, ReviewRating, StudyCard, TabKey } from './types';
import {
  DatabaseBackup,
  Headphones,
  Info,
  Layers,
  Mic,
  Podcast,
} from 'lucide-react';

export default function App() {
  const [cards, setCards] = useState<StudyCard[]>(() => loadAllCards());
  const [selectedTab, setSelectedTab] = useState<TabKey>('shadowing');
  const [speechRate, setSpeechRate] = useState<number>(0.95);
  const [useUkVoice, setUseUkVoice] = useState<boolean>(false);
  const [offlineOnlyMode, setOfflineOnlyMode] = useState<boolean>(false);
  const [showAbout, setShowAbout] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const { speak, stop } = useSpeech(speechRate, useUkVoice);

  const activeCards = useMemo(
    () => (offlineOnlyMode ? cards.filter(isCardOfflineReady) : cards),
    [cards, offlineOnlyMode]
  );

  const totalSentences = useMemo(() => countByType(activeCards, 'SENTENCE'), [activeCards]);
  const totalVocab = useMemo(() => countByType(activeCards, 'VOCAB'), [activeCards]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const sendFeedbackEmail = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(APP_META.FEEDBACK_EMAIL);
      notify(`ایمیل ${APP_META.FEEDBACK_EMAIL} کپی شد و برنامه ایمیل باز می‌شود.`);
    } catch {
      notify(`ایمیل پیشنهادها: ${APP_META.FEEDBACK_EMAIL}`);
    }
    window.location.href = `mailto:${APP_META.FEEDBACK_EMAIL}?subject=${encodeURIComponent(
      `پیشنهاد و تغییر برای ${APP_META.APP_NAME}`
    )}`;
  }, [notify]);

  const handleTabChange = (tab: TabKey) => {
    stop();
    setSelectedTab(tab);
  };

  const toggleOfflineMode = (nextOffline: boolean) => {
    setOfflineOnlyMode(nextOffline);
    notify(
      nextOffline
        ? 'فقط داده‌های آفلاین نمایش داده می‌شوند.'
        : 'حالت ترکیبی (آفلاین + آنلاین) فعال شد.'
    );
  };

  const handleRateCard = (cardId: number, rating: ReviewRating) => {
    setCards((prev) => updateCardReview(prev, cardId, rating));
  };

  const handleAddCard = (
    input: Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'>
  ): boolean => {
    const res = addCardToVault(cards, input);
    setCards(res.cards);
    return res.added;
  };

  const handleImportDelimited = (
    rawText: string,
    cardType: CardType,
    deckName: string
  ) => {
    const res = importDelimitedText(cards, rawText, cardType, deckName);
    setCards(res.cards);
    return res.added;
  };

  const handleRestoreBackup = (jsonText: string) => {
    const res = restoreFromBackupJson(cards, jsonText);
    setCards(res.cards);
    return res.restored;
  };

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'shadowing', label: 'شدوینگ', icon: <Headphones className="w-4 h-4" /> },
    { key: 'flashcards', label: 'کارت Anki', icon: <Layers className="w-4 h-4" /> },
    { key: 'speaking', label: 'مکالمه', icon: <Mic className="w-4 h-4" /> },
    { key: 'online', label: 'آنلاین', icon: <Podcast className="w-4 h-4" /> },
    { key: 'backup', label: 'بک‌آپ و متن', icon: <DatabaseBackup className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#070C18] text-[#F8FAFC] flex flex-col pb-20 md:pb-10">
      {/* Top Navigation Bar (Strict 3-zone contract) */}
      <header className="sticky top-0 z-30 bg-[#0B1324]/95 backdrop-blur-md border-b border-[#1E2E4A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => handleTabChange('shadowing')}
            className="font-en text-lg font-extrabold tracking-tight text-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {APP_META.APP_NAME}
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label="ناوبری اصلی">
            {navItems.map((item) => {
              const active = selectedTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleTabChange(item.key)}
                  className={`py-1.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#38BDF8] border-[#38BDF8]'
                      : 'text-[#94A3B8] border-transparent hover:text-[#F8FAFC]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setShowAbout(true)}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#111B2E] hover:bg-[#1A2942] border border-[#233656] text-xs font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>راهنما و درباره</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Workspace Hero & Accent Toolbar */}
        <section className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-base sm:text-lg font-bold text-[#F8FAFC]">
              خوش آمدید به <span className="font-en text-[#38BDF8]">{APP_META.APP_NAME}</span>
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8] tabular-nums">
              <span className="text-[#F59E0B] font-medium">توسط {APP_META.AUTHOR}</span>
              <span aria-hidden="true">·</span>
              <span>{APP_META.FREE_TAG}</span>
              <span aria-hidden="true">·</span>
              <span>{totalSentences} جمله شدوینگ</span>
              <span aria-hidden="true">·</span>
              <span>{totalVocab} لغت و اصطلاح</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-en text-[#38BDF8]">{APP_META.FEEDBACK_EMAIL}</span>
            </div>
          </div>

          {/* Offline Switch & Voice Accent Switcher */}
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => toggleOfflineMode(!offlineOnlyMode)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                offlineOnlyMode
                  ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#F59E0B]'
                  : 'bg-[#0B1324] border-[#1E2E4A] text-[#38BDF8] hover:border-[#38BDF8]'
              }`}
            >
              {offlineOnlyMode ? 'حالت مخزن آفلاین: روشن' : 'حالت ترکیبی (آفلاین + آنلاین)'}
            </button>

            <div className="inline-flex items-center gap-1 p-1 bg-[#0B1324] border border-[#1E2E4A] rounded-xl">
              <button
                type="button"
                onClick={() => setUseUkVoice(false)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  !useUkVoice
                    ? 'bg-[#22C55E] text-[#070C18]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                لهجه US
              </button>
              <button
                type="button"
                onClick={() => setUseUkVoice(true)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  useUkVoice
                    ? 'bg-[#22C55E] text-[#070C18]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                لهجه UK
              </button>
            </div>
          </div>
        </section>

        {/* Active Tab View */}
        {selectedTab === 'shadowing' && (
          <ShadowingSection
            cards={activeCards}
            speechRate={speechRate}
            onRateChange={setSpeechRate}
            speak={speak}
            stopSpeech={stop}
            onNotify={notify}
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
            onEnableHybrid={() => toggleOfflineMode(false)}
            onAddCard={handleAddCard}
            onNotify={notify}
            onSendFeedback={sendFeedbackEmail}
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

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="ناوبری موبایل"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B1324]/95 backdrop-blur-md border-t border-[#1E2E4A] grid grid-cols-5 h-16"
      >
        {navItems.map((item) => {
          const active = selectedTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleTabChange(item.key)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active ? 'text-[#38BDF8]' : 'text-[#94A3B8]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-[#1A2942] border border-[#38BDF8]/50 text-[#F8FAFC] text-xs sm:text-sm font-medium shadow-xl whitespace-nowrap max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}

      {/* About / Guide Modal */}
      <AboutModal
        open={showAbout}
        onClose={() => setShowAbout(false)}
        onSendFeedback={sendFeedbackEmail}
        onOpenBackup={() => handleTabChange('backup')}
      />
    </div>
  );
}
