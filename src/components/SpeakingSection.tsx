import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Mic, MicOff, Volume2 } from 'lucide-react';
import { StudyCard } from '../types';

interface SpeakingSectionProps {
  cards: StudyCard[];
  useUkVoice: boolean;
  speak: (text: string, onComplete?: () => void) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SpeakingSection: React.FC<SpeakingSectionProps> = ({
  cards,
  useUkVoice,
  speak,
}) => {
  const [pos, setPos] = useState(0);
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('روی دکمه «صحبت کن» بزنید و جمله را با صدای بلند بخوانید.');
  const [spoken, setSpoken] = useState('');
  const [manualText, setManualText] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const activeCards = useMemo<StudyCard[]>(() => {
    if (cards.length > 0) return cards;
    return [
      {
        id: 0,
        deckName: 'عمومی',
        frontEn: 'Practice makes progress every single day.',
        phonetic: '',
        backFa: 'تمرین هر روز باعث پیشرفت می‌شود.',
        exampleEn: '',
        exampleFa: '',
        cardType: 'SENTENCE',
        ease: 2.5,
        intervalDays: 0,
        reps: 0,
      },
    ];
  }, [cards]);

  const target = activeCards[pos % activeCards.length];

  const evaluateSpoken = (text: string) => {
    setSpoken(text);
    const tWords = target.frontEn
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const sSet = new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s']/g, '')
        .split(/\s+/)
        .filter(Boolean)
    );
    const acc =
      tWords.length === 0
        ? 0
        : Math.round((tWords.filter((w) => sSet.has(w)).length / tWords.length) * 100);

    if (acc >= 80) {
      setStatus('عالی بود — تلفظ و کلمات شما بسیار دقیق تشخیص داده شد.');
    } else {
      setStatus('خوب بود — کلمات نارنجی را دوباره بشنوید و تمرین کنید.');
    }
  };

  const accuracy = useMemo(() => {
    if (!spoken) return -1;
    const tWords = target.frontEn
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, '')
      .split(/\s+/)
      .filter(Boolean);
    const sSet = new Set(
      spoken
        .toLowerCase()
        .replace(/[^a-z0-9\s']/g, '')
        .split(/\s+/)
        .filter(Boolean)
    );
    if (tWords.length === 0) return 0;
    return Math.round((tWords.filter((w) => sSet.has(w)).length / tWords.length) * 100);
  }, [spoken, target.frontEn]);

  const spokenWordSet = useMemo(() => {
    return new Set(
      spoken
        .toLowerCase()
        .replace(/[^a-z0-9\s']/g, '')
        .split(/\s+/)
        .filter(Boolean)
    );
  }, [spoken]);

  const startMic = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setStatus(
        'مرورگر فعلی از تشخیص گفتار زنده پشتیبانی نمی‌کند؛ می‌توانید از کادر نوشتاری پایین برای بررسی تطابق کلمات استفاده کنید.'
      );
      return;
    }

    try {
      const rec = new RecognitionCtor();
      rec.lang = useUkVoice ? 'en-GB' : 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setListening(true);
        setStatus('در حال گوش دادن — جمله انگلیسی را بخوانید...');
      };
      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setListening(false);
        if (transcript) {
          evaluateSpoken(transcript);
        } else {
          setStatus('صدایی دریافت نشد؛ دوباره تلاش کنید.');
        }
      };
      rec.onerror = (err) => {
        setListening(false);
        if (err.error === 'not-allowed') {
          setStatus('دسترسی میکروفون مسدود است؛ لطفاً مجوز میکروفون مرورگر را فعال کنید.');
        } else {
          setStatus('تشخیص گفتار کامل نشد؛ دوباره دکمه میکروفون را بزنید.');
        }
      };
      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setStatus('امکان راه‌اندازی میکروفون در این مرورگر وجود ندارد.');
    }
  };

  const moveCard = (delta: number) => {
    setSpoken('');
    setManualText('');
    setStatus('روی دکمه «صحبت کن» بزنید و جمله را با صدای بلند بخوانید.');
    setPos((prev) => (prev + delta + activeCards.length) % activeCards.length);
  };

  const targetWords = target.frontEn.split(' ');

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="text-xs text-[#94A3B8] tabular-nums">
            <span className="text-[#38BDF8] font-bold">
              مورد {(pos % activeCards.length) + 1} از {activeCards.length}
            </span>
            <span className="mx-2" aria-hidden="true">
              ·
            </span>
            <span>{target.deckName}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => moveCard(-1)}
              aria-label="مورد قبلی"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#16233B] border border-[#283C5F] hover:border-[#38BDF8] flex items-center justify-center text-[#F8FAFC] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => moveCard(1)}
              aria-label="مورد بعدی"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[#16233B] border border-[#283C5F] hover:border-[#38BDF8] flex items-center justify-center text-[#F8FAFC] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Word-by-word highlighted English prompt */}
        <div className="py-2">
          <p className="font-en text-xl sm:text-2xl font-bold leading-relaxed text-left">
            {targetWords.map((w, i) => {
              const clean = w.toLowerCase().replace(/[^a-z0-9']/g, '');
              const colorClass = !spoken
                ? 'text-[#F8FAFC]'
                : spokenWordSet.has(clean)
                ? 'text-[#22C55E]'
                : 'text-[#F59E0B]';
              return (
                <React.Fragment key={`${w}-${i}`}>
                  <span className={colorClass}>{w}</span>
                  {i < targetWords.length - 1 ? ' ' : ''}
                </React.Fragment>
              );
            })}
          </p>
          {target.backFa && (
            <p className="text-sm text-[#94A3B8] mt-3 leading-relaxed">{target.backFa}</p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => speak(target.frontEn)}
            className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1A2942] hover:bg-[#233656] border border-[#283C5F] text-[#F8FAFC] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#38BDF8]" />
            <span>گوش دادن</span>
          </button>

          <button
            type="button"
            onClick={startMic}
            className={`flex-1 min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
              listening
                ? 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                : 'bg-[#22C55E] hover:bg-[#16A34A] text-[#070C18]'
            }`}
          >
            {listening ? (
              <>
                <MicOff className="w-4 h-4" />
                <span>توقف ضبط...</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span>صحبت کن</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Feedback Panel */}
      <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-[#F8FAFC] font-medium">{status}</p>
          {accuracy >= 0 && (
            <span
              className={`text-sm font-bold tabular-nums ${
                accuracy >= 80 ? 'text-[#22C55E]' : 'text-[#F59E0B]'
              }`}
            >
              تطابق کلمات: {accuracy}%
            </span>
          )}
        </div>

        {spoken && (
          <div className="pt-3 border-t border-[#1E2E4A] space-y-1">
            <div className="text-xs text-[#94A3B8]">متن تشخیص‌داده‌شده:</div>
            <p className="font-en text-base text-[#38BDF8] text-left">{spoken}</p>
          </div>
        )}

        {/* Fallback text check for browsers without Web Speech Recognition */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manualText.trim()) evaluateSpoken(manualText.trim());
          }}
          className="pt-3 border-t border-[#1E2E4A] flex flex-col sm:flex-row gap-2.5"
        >
          <input
            type="text"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="تایپ تمرینی یا املایی جمله به انگلیسی (برای بررسی بدون میکروفون)..."
            className="flex-1 min-h-[42px] bg-[#0B1324] border border-[#233656] focus:border-[#38BDF8] rounded-xl px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none font-en text-left"
          />
          <button
            type="submit"
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1A2942] hover:bg-[#233656] border border-[#283C5F] text-[#38BDF8] text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            بررسی تطابق
          </button>
        </form>
      </div>
    </div>
  );
};
