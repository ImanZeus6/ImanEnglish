import React, { useState } from 'react';

interface FlashcardItem {
  id: number;
  english: string;
  persian: string;
  example?: string;
}

const DEFAULT_CARDS: FlashcardItem[] = [
  {
    id: 1,
    english: 'Order',
    persian: 'سفارش / سفارش دادن',
    example: "Are you ready to order?",
  },
  {
    id: 2,
    english: 'Receipt',
    persian: 'رسید',
    example: 'Would you like your receipt?',
  },
  {
    id: 3,
    english: 'Available',
    persian: 'در دسترس / موجود',
    example: 'Is this table available?',
  },
];

export const FlashcardSection: React.FC = () => {
  const [cards] = useState<FlashcardItem[]>(DEFAULT_CARDS);
  const [index, setIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);

  const current = cards[index];

  const handleNext = () => {
    setShowBack(false);
    setIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setShowBack(false);
    setIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  return (
    <section className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Flashcards</h2>
        <span className="text-sm text-gray-500">
          {index + 1} / {cards.length}
        </span>
      </div>

      <div
        onClick={() => setShowBack((prev) => !prev)}
        className="p-6 rounded-lg border border-dashed border-gray-300 bg-gray-50 cursor-pointer text-center space-y-2 select-none"
      >
        <p className="text-xl font-semibold">
          {showBack ? current.persian : current.english}
        </p>
        {current.example && (
          <p className="text-sm text-gray-600">{current.example}</p>
        )}
        <p className="text-xs text-gray-400 pt-2">
          برای دیدن ترجمه / روی کارت بزن
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={handlePrev}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          قبلی
        </button>
        <button
          type="button"
          onClick={() => setShowBack((prev) => !prev)}
          className="px-4 py-2 rounded-lg border border-gray-300 text-sm"
        >
          برگرداندن کارت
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

export default FlashcardSection;
