import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Volume2 } from 'lucide-react';
import { CardType, ReviewRating, StudyCard } from '../types';
import { queryCards } from '../data/vaultDb';

interface FlashcardSectionProps {
  cards: StudyCard[];
  speak: (text: string, onComplete?: () => void) => void;
  onRateCard: (cardId: number, rating: ReviewRating) => void;
}

export const FlashcardSection: React.FC<FlashcardSectionProps> = ({
  cards,
  speak,
  onRateCard,
}) => {
  const [filterType, setFilterType] = useState<CardType | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const filteredCards = useMemo(() => {
    return queryCards(cards, { type: filterType, limit: 20000 });
  }, [cards, filterType]);

  const vocabCount = useMemo(
    () => cards.filter((c) => c.cardType === 'VOCAB').length,
    [cards]
  );
  const sentenceCount = useMemo(
    () => cards.filter((c) => c.cardType === 'SENTENCE').length,
    [cards]
  );

  const currentCard =
    filteredCards.length > 0 ? filteredCards[index % filteredCards.length] : null;

  const handleFilterChange = (next: CardType | null) => {
    setFilterType(next);
    setIndex(0);
    setRevealed(false);
  };

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;
    onRateCard(currentCard.id, rating);
    setRevealed(false);
    setIndex((prev) => prev + 1);
  };

  const handleStep = (delta: number) => {
    if (filteredCards.length === 0) return;
    setRevealed(false);
    setIndex((prev) => (prev + delta + filteredCards.length) % filteredCards.length);
  };

  const ratings: Array<{
    label: string;
    hint: string;
    rating: ReviewRating;
    btnClass: string;
  }> = [
    {
      label: 'دوباره',
      hint: 'مرور فوری',
      rating: 1,
      btnClass: 'bg-[#EF4444] hover:bg-[#DC2626] text-white',
    },
    {
      label: 'سخت',
      hint: 'فاصله کوتاه',
      rating: 2,
      btnClass: 'bg-[#F59E0B] hover:bg-[#D97706] text-[#070C18]',
    },
    {
      label: 'خوب',
      hint: 'مسیر عادی',
      rating: 3,
      btnClass: 'bg-[#22C55E] hover:bg-[#16A34A] text-[#070C18]',
    },
    {
      label: 'آسان',
      hint: 'فاصله بلندتر',
      rating: 4,
      btnClass: 'bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#070C18]',
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#111B2E] border border-[#1E2E4A] rounded-xl">
          <button
            type="button"
            onClick={() => handleFilterChange(null)}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              filterType === null
                ? 'bg-[#38BDF8] text-[#070C18]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            همه ({cards.length})
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange('VOCAB')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              filterType === 'VOCAB'
                ? 'bg-[#38BDF8] text-[#070C18]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            لغات ({vocabCount})
          </button>
          <button
            type="button"
            onClick={() => handleFilterChange('SENTENCE')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              filterType === 'SENTENCE'
                ? 'bg-[#38BDF8] text-[#070C18]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            جملات ({sentenceCount})
          </button>
        </div>

        {filteredCards.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-[#94A3B8] tabular-nums">
            <button
              type="button"
              onClick={() => handleStep(-1)}
              aria-label="کارت قبلی"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#111B2E] border border-[#1E2E4A] hover:border-[#38BDF8] flex items-center justify-center text-[#F8FAFC] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="px-2">
              کارت {(index % filteredCards.length) + 1} از {filteredCards.length}
            </span>
            <button
              type="button"
              onClick={() => handleStep(1)}
              aria-label="کارت بعدی"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#111B2E] border border-[#1E2E4A] hover:border-[#38BDF8] flex items-center justify-center text-[#F8FAFC] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Flashcard Stage */}
      {!currentCard ? (
        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-10 text-center text-[#94A3B8]">
          کارتی در این دسته یافت نشد.
        </div>
      ) : (
        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-3xl p-6 sm:p-10 text-center space-y-6">
          {/* Clean Unboxed Metadata */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#94A3B8] tabular-nums">
            <span className="text-[#F59E0B] font-medium">{currentCard.deckName}</span>
            <span aria-hidden="true">·</span>
            <span>تکرار: {currentCard.reps}</span>
            <span aria-hidden="true">·</span>
            <span>فاصله مرور: {currentCard.intervalDays} روز</span>
            <span aria-hidden="true">·</span>
            <span>ضریب: {currentCard.ease.toFixed(2)}</span>
          </div>

          <div className="space-y-2 py-4">
            <h2 className="font-en text-2xl sm:text-3xl font-bold text-[#38BDF8] leading-snug text-center">
              {currentCard.frontEn}
            </h2>
            {currentCard.phonetic && (
              <p className="font-mono-en text-sm text-[#94A3B8] text-center">
                {currentCard.phonetic}
              </p>
            )}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => speak(currentCard.frontEn)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1A2942] hover:bg-[#233656] border border-[#283C5F] text-[#F8FAFC] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[#38BDF8]" />
              <span>تلفظ صوتی</span>
            </button>
          </div>

          {!revealed ? (
            <div className="pt-4">
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-[#1A2942] hover:bg-[#233656] border border-[#2C4268] text-[#F8FAFC] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#38BDF8]" />
                <span>نمایش معنی و مثال</span>
              </button>
            </div>
          ) : (
            <div className="pt-6 border-t border-[#1E2E4A] space-y-6">
              <div className="space-y-3">
                <p className="text-xl sm:text-2xl font-bold text-[#22C55E] leading-relaxed">
                  {currentCard.backFa || 'بدون ترجمه ثبت‌شده'}
                </p>

                {currentCard.exampleEn && (
                  <div className="space-y-1.5 pt-2">
                    <p className="font-en text-sm sm:text-base text-[#F8FAFC] text-center leading-relaxed">
                      {currentCard.exampleEn}
                    </p>
                    {currentCard.exampleFa && (
                      <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
                        {currentCard.exampleFa}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                {ratings.map((r) => (
                  <button
                    key={r.rating}
                    type="button"
                    onClick={() => handleRate(r.rating)}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl font-bold text-sm flex flex-col items-center justify-center transition-colors cursor-pointer ${r.btnClass}`}
                  >
                    <span>{r.label}</span>
                    <span className="text-[11px] opacity-80 font-normal">{r.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
