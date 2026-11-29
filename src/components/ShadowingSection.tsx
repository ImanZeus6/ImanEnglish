import React, { useState } from 'react';

interface ShadowingPhrase {
  id: number;
  english: string;
  persian: string;
  tip?: string;
}

const DEFAULT_PHRASES: ShadowingPhrase[] = [
  {
    id: 1,
    english: "Welcome, please take a seat and scan the QR code from the menu.",
    persian: "خوش آمدید، لطفاً بنشینید و QR کد منو را اسکن کنید.",
    tip: "روی کلمات Welcome و scan کمی مکث و تاکید داشته باش.",
  },
  {
    id: 2,
    english: "Press the call button when you're ready to order.",
    persian: "هر زمان آماده سفارش بودید، دکمه صدا زدن را فشار دهید.",
    tip: "عبارت when you're را روان و پیوسته تلفظ کن.",
  },
  {
    id: 3,
    english: "Would you like that hot or iced?",
    persian: "آن را گرم می‌خواهید یا سرد (آیس)؟",
    tip: "آهنگ صدا را در انتهای سوال کمی بالا ببر.",
  },
];

export const ShadowingSection: React.FC = () => {
  const [phrases] = useState<ShadowingPhrase[]>(DEFAULT_PHRASES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showTranslation, setShowTranslation] = useState(true);
  const [practicedIds, setPracticedIds] = useState<number[]>([]);

  const current = phrases[currentIndex];
  const isPracticed = practicedIds.includes(current.id);

  const handleSpeak = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(current.english);
      utterance.lang = 'en-US';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  const togglePracticed = () => {
    setPracticedIds((prev) =>
      prev.includes(current.id) ? prev.filter((id) => id !== current.id) : [...prev, current.id]
    );
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % phrases.length);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + phrases.length) % phrases.length);
  };

  return (
    <section className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Shadowing Practice</h2>
        <span className="text-sm text-gray-500">
          {currentIndex + 1} / {phrases.length}
        </span>
      </div>

      <div className="p-5 rounded-lg border border-gray-200 bg-gray-50 space-y-2">
        <p className="text-lg font-semibold leading-relaxed">{current.english}</p>
        {showTranslation && (
          <p className="text-sm text-gray-600">{current.persian}</p>
        )}
        {current.tip && (
          <p className="text-xs text-gray-500 pt-1">نکته: {current.tip}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleSpeak}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          پخش تلفظ
        </button>
        <button
          type="button"
          onClick={() => setShowTranslation((prev) => !prev)}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          {showTranslation ? 'مخفی کردن ترجمه' : 'نمایش ترجمه'}
        </button>
        <button
          type="button"
          onClick={togglePracticed}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          {isPracticed ? 'تمرین‌شده ✓' : 'علامت زدن به عنوان تمرین‌شده'}
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handlePrev}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          قبلی
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          بعدی
        </button>
      </div>
    </section>
  );
};

export default ShadowingSection;
