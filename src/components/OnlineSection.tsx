import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  Image as ImageIcon,
  Mail,
  Pause,
  Play,
  PlusSquare,
  Podcast,
  RotateCcw,
  Search,
  Volume2,
} from 'lucide-react';
import { APP_META, PodcastEpisode, StudyCard, TranslateLookupResult } from '../types';
import {
  searchOfflineCuratedEpisodes,
  searchPodcastsChronological,
  smartTranslateLookup,
} from '../services/onlineApi';

interface OnlineSectionProps {
  offlineOnlyMode: boolean;
  onEnableHybrid: () => void;
  onAddCard: (card: Omit<StudyCard, 'id' | 'ease' | 'intervalDays' | 'reps'>) => boolean;
  onNotify: (msg: string) => void;
  onSendFeedback: () => void;
  speak: (text: string) => void;
}

export const OnlineSection: React.FC<OnlineSectionProps> = ({
  offlineOnlyMode,
  onEnableHybrid,
  onAddCard,
  onNotify,
  onSendFeedback,
  speak,
}) => {
  // Smart two-way translator state
  const [wordInput, setWordInput] = useState('');
  const [translating, setTranslating] = useState(false);
  const [lookupResult, setLookupResult] = useState<TranslateLookupResult | null>(null);

  // Chronological podcast state (Default: زبان نصرت)
  const [podQuery, setPodQuery] = useState('زبان نصرت');
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [loadingPod, setLoadingPod] = useState(false);
  const [fetchLimit, setFetchLimit] = useState(40);
  const [podError, setPodError] = useState(false);
  const [currentEp, setCurrentEp] = useState<PodcastEpisode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState({ current: 0, duration: 0 });
  const playerRef = useRef<HTMLAudioElement | null>(null);

  const loadPodcasts = async (query: string, limit = fetchLimit) => {
    const effectiveQuery = query.trim() || 'زبان نصرت';
    if (offlineOnlyMode) {
      setLoadingPod(false);
      const offlineList = searchOfflineCuratedEpisodes(effectiveQuery);
      setEpisodes(offlineList);
      setPodError(offlineList.length === 0);
      return;
    }

    setLoadingPod(true);
    setPodError(false);
    const list = await searchPodcastsChronological(effectiveQuery, limit);
    setEpisodes(list);
    setLoadingPod(false);
    if (list.length === 0) setPodError(true);
  };

  useEffect(() => {
    void loadPodcasts(podQuery, fetchLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offlineOnlyMode]);

  const handleLoadMore = () => {
    const nextLimit = fetchLimit + 40;
    setFetchLimit(nextLimit);
    void loadPodcasts(podQuery, nextLimit);
  };

  const handleCopyAndOpenSite = async (ep: PodcastEpisode, siteUrl: string) => {
    const exactTitle = `${ep.showName} ${ep.title}`.trim();
    try {
      await navigator.clipboard.writeText(exactTitle);
      onNotify(`عبارت «${exactTitle}» کپی شد؛ در باکس جستجوی سایت پیست کنید.`);
    } catch {
      onNotify(`عنوان قسمت: ${exactTitle}`);
    }
    const win = document.createElement('a');
    win.href = siteUrl;
    win.target = '_blank';
    win.rel = 'noopener noreferrer';
    win.click();
  };

  const handleTranslateLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wordInput.trim()) return;
    setTranslating(true);
    const res = await smartTranslateLookup(wordInput);
    setTranslating(false);
    if (!res) {
      setLookupResult(null);
      onNotify('ترجمه یافت نشد؛ اتصال اینترنت را بررسی کنید.');
    } else {
      setLookupResult(res);
    }
  };

  const handleQuickAddCard = () => {
    if (!lookupResult) return;
    const isSentence = lookupResult.englishText.trim().includes(' ');
    const added = onAddCard({
      deckName: 'ترجمه آنلاین',
      frontEn: lookupResult.englishText,
      phonetic: lookupResult.phonetic,
      backFa: lookupResult.persianText,
      exampleEn: isSentence ? lookupResult.englishText : '',
      exampleFa: isSentence ? lookupResult.persianText : '',
      cardType: isSentence ? 'SENTENCE' : 'VOCAB',
      isOfflineReady: false,
    });
    if (added) {
      onNotify(`«${lookupResult.englishText}» به کارت‌ها اضافه شد.`);
    } else {
      onNotify(`«${lookupResult.englishText}» از قبل در کارت‌ها وجود دارد.`);
    }
  };

  const playEpisode = (ep: PodcastEpisode) => {
    if (!ep.streamUrl) {
      setCurrentEp(ep);
      setIsPlaying(false);
      speak(ep.title);
      onNotify(`اپیزود آفلاین «${ep.title}» با صدای گوینده خوانده شد.`);
      return;
    }
    setCurrentEp(ep);
    setIsPlaying(true);
    setAudioProgress({ current: 0, duration: 0 });
    window.setTimeout(() => {
      if (playerRef.current) {
        playerRef.current.src = ep.streamUrl;
        playerRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
            onNotify('پخش مستقیم این پادکست در مرورگر با محدودیت منبع مواجه شد.');
          });
      }
    }, 50);
  };

  const togglePodcastPlay = () => {
    const el = playerRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => onNotify('خطا در پخش صوت.'));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const rewindPodcast = () => {
    const el = playerRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, el.currentTime - 5);
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5">
      {offlineOnlyMode && (
        <div className="bg-[#1A2942] border border-[#F59E0B]/45 rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#F8FAFC] font-medium">
            حالت مخزن آفلاین فعال است — در این حالت فقط اپیزودهای نمونه آفلاین نمایش داده می‌شوند و ابزارهای آنلاین محدودند.
          </p>
          <button
            type="button"
            onClick={onEnableHybrid}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#070C18] text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            فعال‌سازی حالت ترکیبی (آفلاین + آنلاین)
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Side Column: Feedback + Google Translate + Active Podcast Player */}
      <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
        {/* Feedback Card */}
        <div className="bg-[#111B2E] border border-[#38BDF8]/30 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-bold text-[#F8FAFC] truncate">
              ارسال پیشنهاد و تغییر به {APP_META.APP_NAME}
            </p>
            <p className="text-[11px] font-mono-en text-[#38BDF8] text-left truncate">
              {APP_META.FEEDBACK_EMAIL}
            </p>
          </div>
          <button
            type="button"
            onClick={onSendFeedback}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#070C18] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>پیشنهاد</span>
          </button>
        </div>

        {/* Translator Box */}
        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-5 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#38BDF8] font-bold text-sm">
              <BookOpen className="w-4 h-4" />
              <span>مترجم آنلاین (گوگل ترنسلیت) و افزودن سریع به کارت</span>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              هر کلمه یا جمله را به فارسی (مثلاً: سلام، آب) یا انگلیسی (مثلاً: hello، water) بنویسید تا ترجمه‌اش نمایش داده شود و یک‌ضرب وارد کارت‌هایتان شود.
            </p>
          </div>

          <form onSubmit={handleTranslateLookup} className="flex gap-2">
            <input
              type="text"
              dir="auto"
              value={wordInput}
              onChange={(e) => setWordInput(e.target.value)}
              placeholder="مثلاً: سلام یا آب یا hello..."
              className="flex-1 min-h-[42px] bg-[#0B1324] border border-[#233656] focus:border-[#38BDF8] rounded-xl px-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none"
            />
            <button
              type="submit"
              disabled={translating}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-60 text-[#070C18] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {translating ? '...' : 'جستجو'}
            </button>
          </form>

          {lookupResult && (
            <div className="pt-4 border-t border-[#1E2E4A] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-baseline gap-2 font-en text-left">
                  <span className="text-lg font-bold text-[#38BDF8]">
                    {lookupResult.englishText}
                  </span>
                  {lookupResult.phonetic && (
                    <span className="font-mono-en text-xs text-[#94A3B8]">
                      {lookupResult.phonetic}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => speak(lookupResult.englishText)}
                    title="پخش تلفظ"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A2942] hover:bg-[#233656] flex items-center justify-center text-[#22C55E] cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <a
                    href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
                      lookupResult.englishText
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="تصویر کلمه در گوگل"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A2942] hover:bg-[#233656] flex items-center justify-center text-[#F59E0B]"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </a>
                </div>
              </div>

              <p className="text-sm sm:text-base font-bold text-[#22C55E] leading-relaxed">
                معنی: {lookupResult.persianText}
              </p>

              <button
                type="button"
                onClick={handleQuickAddCard}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#070C18] text-xs font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <PlusSquare className="w-4 h-4" />
                <span>افزودن سریع به کارت‌ها</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Podcast Stream Player */}
        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span className="font-semibold text-[#F59E0B]">پخش‌کننده استریم پادکست</span>
            {currentEp && (
              <span className="font-mono-en tabular-nums">
                {formatTime(audioProgress.current)} / {formatTime(audioProgress.duration)}
              </span>
            )}
          </div>

          <audio
            ref={playerRef}
            onTimeUpdate={(e) =>
              setAudioProgress({
                current: e.currentTarget.currentTime,
                duration: e.currentTarget.duration || 0,
              })
            }
            onLoadedMetadata={(e) =>
              setAudioProgress({
                current: 0,
                duration: e.currentTarget.duration || 0,
              })
            }
            onEnded={() => setIsPlaying(false)}
            onError={() => {
              setIsPlaying(false);
              onNotify('امکان بارگذاری استریم صوتی این قسمت وجود ندارد.');
            }}
            className="hidden"
          />

          {!currentEp ? (
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              یکی از قسمت‌های پادکست را برای استریم آنلاین انتخاب کنید.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="text-xs text-[#F59E0B] font-semibold tabular-nums">
                در حال پخش: #{currentEp.orderNumber} · تاریخ انتشار: {currentEp.releaseDateLabel}
              </div>

              <div>
                <p className="font-en text-sm font-bold text-[#F8FAFC] text-left line-clamp-2">
                  {currentEp.title}
                </p>
                <p className="font-en text-xs text-[#38BDF8] text-left mt-0.5">
                  {currentEp.showName}
                </p>
              </div>

              <input
                type="range"
                min={0}
                max={audioProgress.duration || 100}
                value={audioProgress.current}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (playerRef.current) playerRef.current.currentTime = val;
                }}
                aria-label="زمان پخش پادکست"
                className="w-full h-1.5 rounded-lg bg-[#1A2942] cursor-pointer"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={rewindPodcast}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#1A2942] hover:bg-[#233656] text-[#F8FAFC] text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>۵ ثانیه عقب</span>
                </button>
                <button
                  type="button"
                  onClick={togglePodcastPlay}
                  className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#070C18] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>مکث</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>پخش</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Column: Chronological Podcast Search & Episode Feed */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[#F59E0B] font-bold text-sm">
              <Podcast className="w-4 h-4 shrink-0" />
              <span>استریم آنلاین پادکست (پیش‌فرض: زبان نصرت)</span>
            </div>
            <button
              type="button"
              disabled={loadingPod}
              onClick={handleLoadMore}
              className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-60 text-[#070C18] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              بیشتر (تاریخ)
            </button>
          </div>

          <p className="text-xs text-[#CBD5E1]/85 bg-[#0B1324] border border-[#F59E0B]/25 rounded-xl px-3.5 py-2.5 leading-relaxed">
            دسترسی مستقیم به سایت‌های معتبر پادکست (بدون نیاز به جستجو در گوگل): روی هر سایت زیر کلیک کنید تا مستقیماً وارد همان مرجع شوید و پادکست گوش بدهید. همچنین در لیست قسمت‌ها، یوتیوب هر قسمت دقیقاً به همان قسمت وصل است و دکمه سایت عنوان را کپی می‌کند.
          </p>

          {/* Direct Trusted Podcast Portals */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            <a
              href={APP_META.BBC_LEARNING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-2.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1A2942] border border-[#283C5F] text-[#38BDF8] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
            >
              <span className="font-en">BBC Learning</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={APP_META.VOA_LEARNING_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-2.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1A2942] border border-[#283C5F] text-[#22C55E] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
            >
              <span className="font-en">VOA English</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={APP_META.NPR_PODCASTS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-2.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1A2942] border border-[#283C5F] text-[#F59E0B] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
            >
              <span className="font-en">NPR Podcasts</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={APP_META.CULIPS_PODCAST_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-2.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1A2942] border border-[#283C5F] text-[#38BDF8] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
            >
              <span className="font-en">Culips Podcast</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={APP_META.PODCAST_INDEX_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-2.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#1A2942] border border-[#283C5F] text-[#22C55E] text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
            >
              <span className="font-en">Podcast Index</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
            <a
              href={APP_META.BBC_SIX_MIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-2 sm:col-span-3 lg:col-span-5 min-h-[38px] px-3 py-2 rounded-xl bg-[#16233B] hover:bg-[#1A2942] border border-[#283C5F] text-[#F59E0B] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <span className="font-en">BBC 6-Minute English Direct</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadPodcasts(podQuery, fetchLimit);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                dir="auto"
                value={podQuery}
                onChange={(e) => setPodQuery(e.target.value)}
                placeholder="زبان نصرت یا BBC English..."
                className="w-full min-h-[42px] bg-[#0B1324] border border-[#233656] focus:border-[#38BDF8] rounded-xl pr-10 pl-3.5 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loadingPod}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-60 text-[#070C18] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {loadingPod ? 'در حال دریافت...' : 'جستجو'}
            </button>
          </form>

          {/* Preset Quick Buttons */}
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPodQuery('زبان نصرت');
                void loadPodcasts('زبان نصرت', fetchLimit);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                podQuery === 'زبان نصرت'
                  ? 'bg-[#F59E0B]/15 border-[#F59E0B] text-[#F59E0B]'
                  : 'bg-[#16233B] border-[#283C5F] text-[#F59E0B] hover:bg-[#1A2942]'
              }`}
            >
              زبان نصرت
            </button>
            <button
              type="button"
              onClick={() => {
                setPodQuery('BBC 6 Minute English');
                void loadPodcasts('BBC 6 Minute English', fetchLimit);
              }}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                podQuery === 'BBC 6 Minute English'
                  ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]'
                  : 'bg-[#16233B] border-[#283C5F] text-[#38BDF8] hover:bg-[#1A2942]'
              }`}
            >
              BBC 6 Min
            </button>
          </div>
        </div>

        {loadingPod && episodes.length === 0 ? (
          <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
            در حال دریافت فهرست قسمت‌های پادکست...
          </div>
        ) : podError ? (
          <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-8 text-center text-sm text-[#94A3B8]">
            پادکستی یافت نشد یا اتصال برقرار نشد. عبارت دیگری جستجو کنید.
          </div>
        ) : (
          <div className="space-y-3">
            {episodes.map((ep, idx) => {
              const isSelected = currentEp?.streamUrl === ep.streamUrl;
              return (
                <div
                  key={`${ep.orderNumber}-${ep.streamUrl}-${idx}`}
                  className={`rounded-2xl p-5 border transition-colors ${
                    isSelected
                      ? 'bg-[#1A2942] border-[#38BDF8]'
                      : 'bg-[#111B2E] border-[#1E2E4A]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2 tabular-nums">
                    <span className="text-[#F59E0B] font-bold">
                      ترتیب زمانی: #{ep.orderNumber} · تاریخ: {ep.releaseDateLabel}
                    </span>
                    {ep.minutes > 0 && (
                      <span className="text-[#94A3B8]">{ep.minutes} دقیقه</span>
                    )}
                  </div>

                  <h3 className="font-en text-base font-bold text-[#F8FAFC] text-left leading-snug">
                    {ep.title}
                  </h3>
                  <p className="font-en text-xs text-[#38BDF8] font-medium text-left mt-0.5">
                    {ep.showName}
                  </p>

                  {ep.summary && (
                    <p className="font-en text-xs text-[#94A3B8] text-left mt-2 line-clamp-2 leading-relaxed">
                      {ep.summary}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    <button
                      type="button"
                      onClick={() => playEpisode(ep)}
                      className="flex-1 min-h-[40px] px-4 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#070C18] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>استریم</span>
                    </button>

                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                        `${ep.showName} ${ep.title}`.trim()
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#233656] border border-[#283C5F] text-[#F59E0B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>یوتیوب</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopyAndOpenSite(ep, APP_META.BBC_LEARNING_URL)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#16233B] hover:bg-[#233656] border border-[#283C5F] text-[#22C55E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <span>سایت BBC</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {episodes.length > 0 && (
              <button
                type="button"
                disabled={loadingPod}
                onClick={handleLoadMore}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] disabled:opacity-60 text-[#070C18] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
                <span>
                  {loadingPod
                    ? 'در حال بارگذاری قسمت‌های بیشتر...'
                    : 'قسمت‌های بیشتر (تاریخ)'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
      </div>
    </div>
  );
};
