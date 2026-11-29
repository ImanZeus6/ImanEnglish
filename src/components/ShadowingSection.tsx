import React, { useMemo, useState } from 'react';
import { StudyCard } from '../types';
import { useSpeech } from '../hooks/useSpeech';

interface ShadowingSectionProps {
  cards: StudyCard[];
  onSaveCard: (input: Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'>) => void;
}

export const ShadowingSection: React.FC<ShadowingSectionProps> = ({ cards, onSaveCard }) => {
  const sentenceCards = useMemo(
    () => cards.filter((c) => c.cardType === 'SENTENCE'),
    [cards]
  );

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [rate, setRate] = useState(0.95);
  const [useUkVoice, setUseUkVoice] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);

  const [customEn, setCustomEn] = useState('');
  const [customFa, setCustomFa] = useState('');
  const [customDeck, setCustomDeck] = useState('شدوینگ');

  const { speak, stop } = useSpeech(rate, useUkVoice);

  const activeCard = sentenceCards[selectedIndex] || sentenceCards[0] || null;
  const textToPractice = customEn.trim() || activeCard?.frontEn || '';
  const translationToShow = customFa.trim() || activeCard?.backFa || '';

  const handlePlay = () => {
    if (!textToPractice) return;
    setIsPlaying(true);
    speak(textToPractice, () => setIsPlaying(false));
  };

  const handleStop = () => {
    stop();
    setIsPlaying(false);
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEn = customEn.trim();
    if (!cleanEn) return;

    onSaveCard({
      deckName: customDeck.trim() || 'شدوینگ',
      frontEn: cleanEn,
      phonetic: '',
      backFa: customFa.trim(),
      exampleEn: cleanEn,
      exampleFa: customFa.trim(),
      cardType: 'SENTENCE',
      isOfflineReady: true,
    });

    setCustomEn('');
    setCustomFa('');
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">تمرین شدوینگ (Shadowing)</h2>
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setUseUkVoice((v) => !v)}
            className="rounded border px-2.5 py-1"
          >
            لهجه: {useUkVoice ? 'بریتانیایی (UK)' : 'آمریکایی (US)'}
          </button>
          <button
            type="button"
            onClick={() => setShowTranslation((v) => !v)}
            className="rounded border px-2.5 py-1"
          >
            {showTranslation ? 'مخفی کردن ترجمه' : 'نمایش ترجمه'}
          </button>
        </div>
      </div>

      <div className="rounded-lg border p-4 space-y-3">
        <div className="text-xs opacity-75">
          {activeCard ? `دسته: ${activeCard.deckName}` : 'جمله سفارشی'}
        </div>
        <p className="text-base font-semibold leading-relaxed" dir="ltr">
          {textToPractice || 'جمله‌ای برای تمرین انتخاب نشده است.'}
        </p>
        {activeCard?.phonetic && !customEn.trim() && (
          <p className="text-xs opacity-75" dir="ltr">
            {activeCard.phonetic}
          </p>
        )}
        {showTranslation && translationToShow && (
          <p className="text-sm opacity-90">{translationToShow}</p>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handlePlay}
            disabled={!textToPractice}
            className="rounded bg-emerald-600 px-3 py-1.5 text-sm text-white disabled:opacity-50"
          >
            {isPlaying ? 'در حال پخش...' : 'پخش و تکرار'}
          </button>
          <button
            type="button"
            onClick={handleStop}
            className="rounded border px-3 py-1.5 text-sm"
          >
            توقف
          </button>

          <label className="flex items-center gap-2 text-xs">
            <span>سرعت: {rate.toFixed(2)}x</span>
            <input
              type="range"
              min={0.6}
              max={1.4}
              step={0.05}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
            />
          </label>
        </div>
      </div>

      {sentenceCards.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sentenceCards.map((card, idx) => (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setCustomEn('');
                setCustomFa('');
                setSelectedIndex(idx);
              }}
              className={`rounded border px-2.5 py-1 text-xs ${
                !customEn.trim() && idx === selectedIndex ? 'bg-emerald-600 text-white' : ''
              }`}
            >
              جمله {idx + 1}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSaveCustom} className="rounded-lg border p-4 space-y-2.5">
        <div className="text-sm font-semibold">افزودن جمله جدید به مخزن شدوینگ</div>
        <input
          type="text"
          value={customEn}
          onChange={(e) => setCustomEn(e.target.value)}
          placeholder="جمله انگلیسی (مثلاً: Could you repeat that slowly?)"
          dir="ltr"
          className="w-full rounded border px-3 py-1.5 text-sm"
        />
        <input
          type="text"
          value={customFa}
          onChange={(e) => setCustomFa(e.
