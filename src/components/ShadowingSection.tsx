import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  FileAudio,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Square,
  Volume2,
} from 'lucide-react';
import { StudyCard } from '../types';
import { queryCards } from '../data/vaultDb';

interface ShadowingSectionProps {
  cards: StudyCard[];
  speechRate: number;
  onRateChange: (rate: number) => void;
  speak: (text: string, onComplete?: () => void) => void;
  stopSpeech: () => void;
  onNotify: (msg: string) => void;
}

export const ShadowingSection: React.FC<ShadowingSectionProps> = ({
  cards,
  speechRate,
  onRateChange,
  speak,
  stopSpeech,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [deckFilter, setDeckFilter] = useState<string>('ALL');
  const [activeIdx, setActiveIdx] = useState(0);
  const [runningLoop, setRunningLoop] = useState(false);
  const [loopPhase, setLoopPhase] = useState<'idle' | 'listening' | 'repeating' | 'done'>('idle');
  const [status, setStatus] = useState('روی هر جمله کلیک کنید تا پخش شود یا شدوینگ خودکار را روشن کنید.');

  // Local audio player state
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null);
  const [localAudioName, setLocalAudioName] = useState<string>('');
  const [isLocalPlaying, setIsLocalPlaying] = useState(false);
  const [localTime, setLocalTime] = useState({ current: 0, duration: 0 });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loopAbortRef = useRef(false);
  const repeatTimerRef = useRef<number | null>(null);

  const [visibleLimit, setVisibleLimit] = useState(80);
  const [tapToRevealMeaning, setTapToRevealMeaning] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Set<number>>(() => new Set());

  const revealCardMeaning = (id: number) => {
    setRevealedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const sentenceCards = useMemo(() => {
    const base = queryCards(cards, { type: 'SENTENCE', search, limit: 20000 });
    if (deckFilter === 'ALL') return base;
    return base.filter((c) => c.deckName === deckFilter);
  }, [cards, search, deckFilter]);

  const visibleSentences = useMemo(() => {
    const effectiveLimit = Math.max(visibleLimit, activeIdx + 20);
    return sentenceCards.slice(0, effectiveLimit);
  }, [sentenceCards, visibleLimit, activeIdx]);

  const decks = useMemo(() => {
    const set = new Set<string>();
    cards.filter((c) => c.cardType === 'SENTENCE').forEach((c) => set.add(c.deckName));
    return Array.from(set);
  }, [cards]);

  useEffect(() => {
    if (activeIdx >= sentenceCards.length && sentenceCards.length > 0) {
      setActiveIdx(0);
    }
  }, [sentenceCards.length, activeIdx]);

  useEffect(() => {
    return () => {
      loopAbortRef.current = true;
      if (repeatTimerRef.current) window.clearTimeout(repeatTimerRef.current);
      stopSpeech();
      if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    };
  }, [stopSpeech, localAudioUrl]);

  const handleStopLoop = () => {
    loopAbortRef.current = true;
    if (repeatTimerRef.current) window.clearTimeout(repeatTimerRef.current);
    setRunningLoop(false);
    setLoopPhase('idle');
    stopSpeech();
    setStatus('پخش خودکار متوقف شد.');
  };

  const runShadowingStep = (idx: number, list: StudyCard[]) => {
    if (loopAbortRef.current || idx >= list.length) {
      if (!loopAbortRef.current) {
        setRunningLoop(false);
        setLoopPhase('done');
        setStatus('پایان دور شدوینگ — تمام جملات این فهرست مرور شدند.');
      }
      return;
    }

    setActiveIdx(idx);
    const sentence = list[idx].frontEn;
    setLoopPhase('listening');
    setStatus(`در حال پخش (${idx + 1} از ${list.length}) — با دقت گوش دهید`);

    speak(sentence, () => {
      if (loopAbortRef.current) return;
      const baseWait = Math.min(6500, Math.max(1800, sentence.length * 65));
      const clampedRate = Math.min(1.3, Math.max(0.6, speechRate));
      const waitMs = Math.min(8000, Math.max(1400, Math.round(baseWait / clampedRate)));
      setLoopPhase('repeating');
      setStatus(`نوبت تکرار شما (${Math.round(waitMs / 1000)} ثانیه فرصت) — با صدای بلند تکرار کنید`);

      repeatTimerRef.current = window.setTimeout(() => {
        if (loopAbortRef.current) return;
        runShadowingStep(idx + 1, list);
      }, waitMs);
    });
  };

  const startLoop = () => {
    if (sentenceCards.length === 0) {
      onNotify('جمله‌ای برای شدوینگ در این فیلتر وجود ندارد.');
      return;
    }
    if (runningLoop) {
      handleStopLoop();
      return;
    }
    loopAbortRef.current = false;
    setRunningLoop(true);
    runShadowingStep(activeIdx, sentenceCards);
  };

  const handleRepeatTwice = (idx: number, text: string) => {
    if (runningLoop) handleStopLoop();
    setActiveIdx(idx);
    setStatus('پخش جمله و تکرار مجدد بعد از مکث کوتاه...');
    speak(text, () => {
      repeatTimerRef.current = window.setTimeout(() => {
        speak(text);
      }, 1800);
    });
  };

  const handleLocalAudioSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (localAudioUrl) URL.revokeObjectURL(localAudioUrl);
    const url = URL.createObjectURL(file);
    setLocalAudioUrl(url);
    setLocalAudioName(file.name);
    setIsLocalPlaying(false);
    setLocalTime({ current: 0, duration: 0 });
    onNotify('فایل صوتی آماده پخش شد.');
  };

  const toggleLocalAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => setIsLocalPlaying(true)).catch(() => onNotify('خطا در پخش فایل صوتی.'));
    } else {
      el.pause();
      setIsLocalPlaying(false);
    }
  };

  const rewindLocalAudio = () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, el.currentTime - 5);
  };

  const formatSeconds = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Control Deck */}
      <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-5 space-y-5">
          <div className="space-y-1.5">
            <div className="text-xs text-[#94A3B8] font-medium">وضعیت تمرین شدوینگ</div>
            <p
              className={`text-sm font-semibold leading-relaxed ${
                loopPhase === 'repeating'
                  ? 'text-[#F59E0B]'
                  : loopPhase === 'listening'
                  ? 'text-[#38BDF8]'
                  : loopPhase === 'done'
                  ? 'text-[#22C55E]'
                  : 'text-[#22C55E]'
              }`}
            >
              {status}
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#1E2E4A]">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94A3B8]">سرعت گوینده</span>
              <span className="font-mono-en text-[#38BDF8] font-semibold tabular-nums">
                {speechRate.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.3}
              step={0.05}
              value={speechRate}
              onChange={(e) => onRateChange( parseFloat(e.target.value) )}
              aria-label="سرعت گوینده"
              className="w-full h-2 rounded-lg bg-[#1A2942] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-[#64748B] font-mono-en">
              <span>0.60x</span>
              <span>0.95x</span>
              <span>1.30x</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={startLoop}
              className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                runningLoop
                  ? 'bg-[#EF4444] text-white hover:bg-[#DC2626]'
                  : 'bg-[#38BDF8] text-[#070C18] hover:bg-[#0EA5E9]'
              }`}
            >
              {runningLoop ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <span>توقف شدوینگ</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>شدوینگ خودکار</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#283C5F] bg-[#16233B] text-[#38BDF8] hover:bg-[#1A2942] text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileAudio className="w-4 h-4" />
              <span>صوت از دستگاه</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleLocalAudioSelect}
              className="hidden"
            />
          </div>

          {localAudioUrl && (
            <div className="pt-4 border-t border-[#1E2E4A] space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#F8FAFC] font-medium truncate">{localAudioName}</span>
                <span className="font-mono-en text-[#94A3B8] tabular-nums shrink-0">
                  {formatSeconds(localTime.current)} / {formatSeconds(localTime.duration)}
                </span>
              </div>
              <audio
                ref={audioRef}
                src={localAudioUrl}
                onTimeUpdate={(e) =>
                  setLocalTime({
                    current: e.currentTarget.currentTime,
                    duration: e.currentTarget.duration || 0,
                  })
                }
                onLoadedMetadata={(e) =>
                  setLocalTime({
                    current: 0,
                    duration: e.currentTarget.duration || 0,
                  })
                }
                onEnded={() => setIsLocalPlaying(false)}
                className="hidden"
              />
              <input
                type="range"
                min={0}
                max={localTime.duration || 100}
                value={localTime.current}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                aria-label="پیشرفت فایل صوتی"
                className="w-full h-1.5 rounded-lg bg-[#1A2942] cursor-pointer"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={rewindLocalAudio}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#1A2942] hover:bg-[#233656] text-[#F8FAFC] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>۵ ثانیه عقب</span>
                </button>
                <button
                  type="button"
                  onClick={toggleLocalAudio}
                  className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#070C18] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isLocalPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>مکث</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>پخش صوت</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Search and Deck Filter */}
          <div className="pt-4 border-t border-[#1E2E4A] space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setActiveIdx(0);
                }}
                placeholder="جستجو در جملات انگلیسی یا فارسی..."
                className="w-full min-h-[42px] bg-[#0B1324] border border-[#233656] focus:border-[#38BDF8] rounded-xl pr-10 pl-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none transition-colors"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDeckFilter('ALL');
                  setActiveIdx(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  deckFilter === 'ALL'
                    ? 'bg-[#38BDF8] text-[#070C18] font-bold'
                    : 'bg-[#16233B] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                همه دسته‌ها
              </button>
              {decks.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDeckFilter(d);
                    setActiveIdx(0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    deckFilter === d
                      ? 'bg-[#38BDF8] text-[#070C18] font-bold'
                      : 'bg-[#16233B] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setTapToRevealMeaning((prev) => !prev);
                setRevealedIds(new Set());
              }}
              className={`w-full min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                tapToRevealMeaning
                  ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#F59E0B]'
                  : 'bg-[#0B1324] border-[#233656] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {tapToRevealMeaning ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>
                {tapToRevealMeaning
                  ? 'تمرین شنیداری: معنی فارسی با لمس/پخش باز می‌شود'
                  : 'حالت مخفی‌سازی معنی فارسی (برای تست شنیداری)'}
              </span>
            </button>
          </div>
        </div>
      </aside>

      {/* Sentence Feed */}
      <section className="lg:col-span-8 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#94A3B8] px-1">
          <span>فهرست جملات شدوینگ</span>
          <span className="tabular-nums">{sentenceCards.length} جمله آماده تمرین</span>
        </div>

        {sentenceCards.length === 0 ? (
          <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-8 text-center text-[#94A3B8] text-sm">
            جمله‌ای با این عبارت جستجو پیدا نشد.
          </div>
        ) : (
          <div className="space-y-3">
            {visibleSentences.map((card, idx) => {
              const isCurrent = idx === activeIdx;
              return (
                <div
                  key={card.id}
                  onClick={() => {
                    if (runningLoop) handleStopLoop();
                    setActiveIdx(idx);
                    revealCardMeaning(card.id);
                    speak(card.frontEn);
                  }}
                  className={`rounded-2xl p-5 transition-colors cursor-pointer border ${
                    isCurrent
                      ? 'bg-[#1A2942] border-[#38BDF8]'
                      : 'bg-[#111B2E] border-[#1E2E4A] hover:border-[#2C4268]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8] mb-2">
                    <span className="text-[#F59E0B] font-medium">{card.deckName}</span>
                    <span className="tabular-nums">#{idx + 1}</span>
                  </div>

                  <p className="font-en text-base sm:text-lg font-semibold text-[#F8FAFC] leading-relaxed text-left">
                    {card.frontEn}
                  </p>

                  {card.backFa && (
                    !tapToRevealMeaning || revealedIds.has(card.id) ? (
                      <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">{card.backFa}</p>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          revealCardMeaning(card.id);
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>ترجمه فارسی: (برای دیدن ضربه بزنید)</span>
                      </button>
                    )
                  )}

                  <div
                    className="flex items-center gap-2.5 mt-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (runningLoop) handleStopLoop();
                        setActiveIdx(idx);
                        revealCardMeaning(card.id);
                        speak(card.frontEn);
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#233656] border border-[#283C5F] text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4 text-[#38BDF8]" />
                      <span>شنیدن</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        revealCardMeaning(card.id);
                        handleRepeatTwice(idx, card.frontEn);
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#233656] border border-[#283C5F] text-[#F8FAFC] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Repeat className="w-4 h-4 text-[#22C55E]" />
                      <span>تکرار دوبار</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {visibleSentences.length < sentenceCards.length && (
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 100)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#283C5F] bg-[#111B2E] hover:bg-[#1A2942] text-[#38BDF8] text-xs font-bold transition-colors cursor-pointer tabular-nums"
              >
                نمایش جملات بیشتر ({visibleSentences.length} از {sentenceCards.length})
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
