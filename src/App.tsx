import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Headphones,
  MessageSquare,
  Sparkles,
  Volume2,
  Search,
  Play,
  Pause,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Trophy,
  Globe,
  RotateCcw,
} from 'lucide-react';

type TabType = 'dictionary' | 'podcasts' | 'speaking' | 'practice';

interface WordItem {
  id: number;
  word: string;
  phonetic: string;
  meaning: string;
  category: string;
  exampleEn: string;
  exampleFa: string;
}

interface PodcastItem {
  id: number;
  title: string;
  subtitle: string;
  duration: string;
  level: string;
  streamUrl: string;
  transcript: string;
}

const SAMPLE_WORDS: WordItem[] = [
  {
    id: 1,
    word: 'Resilient',
    phonetic: '/rɪˈzɪl.jənt/',
    meaning: 'انعطاف‌پذیر، تاب‌آور، مقاوم در برابر سختی',
    category: 'B1 · Intermediate',
    exampleEn: 'She remained resilient despite all the challenges at work.',
    exampleFa: 'او با وجود تمام چالش‌های محل کار، همچنان مقاوم و تاب‌آور ماند.',
  },
  {
    id: 2,
    word: 'Hospitality',
    phonetic: '/ˌhɒs.pɪˈtæl.ə.ti/',
    meaning: 'مهمان‌نوازی، صنعت هتلداری و کافه‌داری',
    category: 'Workplace · Café',
    exampleEn: 'Great hospitality makes every customer feel welcome.',
    exampleFa: 'مهمان‌نوازی عالی باعث می‌شود هر مشتری احساس خوشایندی داشته باشد.',
  },
  {
    id: 3,
    word: 'Consistent',
    phonetic: '/kənˈsɪs.tənt/',
    meaning: 'پیوسته، منظم، باثبات',
    category: 'B1 · Daily Habit',
    exampleEn: 'Consistent daily practice is the key to mastering English.',
    exampleFa: 'تمرین روزانه و پیوسته کلید تسلط بر زبان انگلیسی است.',
  },
  {
    id: 4,
    word: 'Steaming',
    phonetic: '/ˈstiː.mɪŋ/',
    meaning: 'بخار دادن (شیر)، داغ و بخارآلود',
    category: 'Barista · Coffee',
    exampleEn: 'Steaming milk to the right temperature creates silky microfoam.',
    exampleFa: 'بخار دادن شیر تا دمای مناسب، فوم مخملی و یکدستی ایجاد می‌کند.',
  },
];

const PODCAST_STREAMS: PodcastItem[] = [
  {
    id: 1,
    title: '6 Minute English · Daily Life',
    subtitle: 'تمرین شنیداری و اصطلاحات کاربردی روزمره',
    duration: '06:15',
    level: 'Intermediate',
    streamUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    transcript: 'Welcome to 6 Minute English. Today we talk about building strong daily habits and improving your speaking confidence step by step.',
  },
  {
    id: 2,
    title: 'Café & Customer Conversations',
    subtitle: 'مکالمات واقعی محیط کار و سفارش‌گیری',
    duration: '04:40',
    level: 'A2 - B1',
    streamUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    transcript: 'Welcome, please take a seat and scan the QR code from the menu. Press the call button when you are ready to order.',
  },
];

const CAFE_SCRIPT = [
  {
    en: 'Welcome, please take a seat and scan the QR code from the menu.',
    fa: 'خوش آمدید، لطفاً بنشینید و کد QR روی منو را اسکن کنید.',
  },
  {
    en: "Press the call button when you're ready to order.",
    fa: 'هر زمان برای سفارش آماده بودید، دکمه فراخوان را فشار دهید.',
  },
  {
    en: 'Would you like your coffee hot or iced today?',
    fa: 'امروز قهوه‌تان را گرم میل دارید یا سرد؟',
  },
  {
    en: 'Your order will be ready in just a few minutes.',
    fa: 'سفارش شما تا چند دقیقه دیگر آماده خواهد شد.',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dictionary');
  const [searchQuery, setSearchQuery] = useState('');
  const [savedIds, setSavedIds] = useState<number[]>([1, 2]);
  const [playingPodcastId, setPlayingPodcastId] = useState<number | null>(null);
  const [audioObj, setAudioObj] = useState<HTMLAudioElement | null>(null);
  const [flippedCard, setFlippedCard] = useState(false);
  const [currentCardIdx, setCurrentCardIdx] = useState(0);

  useEffect(() => {
    return () => {
      if (audioObj) {
        audioObj.pause();
      }
    };
  }, [audioObj]);

  const speakText = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.92;
      window.speechSynthesis.speak(utterance);
    }
  };

  const togglePodcast = (item: PodcastItem) => {
    if (playingPodcastId === item.id) {
      audioObj?.pause();
      setPlayingPodcastId(null);
      return;
    }

    if (audioObj) {
      audioObj.pause();
    }

    const newAudio = new Audio(item.streamUrl);
    newAudio.play().catch(() => {});
    newAudio.onended = () => setPlayingPodcastId(null);
    setAudioObj(newAudio);
    setPlayingPodcastId(item.id);
  };

  const toggleSaveWord = (id: number) => {
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const filteredWords = SAMPLE_WORDS.filter(
    (item) =>
      item.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.meaning.includes(searchQuery)
  );

  const activeWord = SAMPLE_WORDS[currentCardIdx];

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#060b14] text-slate-100 flex flex-col pb-24 selection:bg-sky-500/30"
    >
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#060b14]/90 backdrop-blur-xl border-b border-sky-500/15 px-4 py-3.5">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center shadow-lg shadow-sky-500/25">
              <Globe className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                iman<span className="text-sky-400">.english</span>
              </h1>
              <p className="text-xs text-slate-400">مسیر هوشمند تسلط بر انگلیسی</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-900/90 border border-amber-500/25 px-3 py-1.5 rounded-xl">
              <Flame className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-amber-300">12 روز</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-900/90 border border-sky-500/25 px-3 py-1.5 rounded-xl">
              <Trophy className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-bold text-sky-300">B1</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-xl w-full mx-auto px-4 pt-5 space-y-5">
        {/* Banner Card */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-600/25 via-blue-900/30 to-slate-900 border border-sky-400/20 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/20">
                <Sparkles className="w-3.5 h-3.5" />
                تمرین روزانه فعال
              </span>
              <h2 className="text-base font-bold text-white pt-1">
                واژگان کاربردی و مکالمه حرفه‌ای
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                تلفظ دقیق، پادکست‌های شنیداری و تمرین جملات واقعی محیط کار در یک محیط یکپارچه.
              </p>
            </div>
          </div>
        </section>

        {/* TAB 1: DICTIONARY */}
        {activeTab === 'dictionary' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="جستجوی لغت انگلیسی یا معنی فارسی..."
                className="w-full bg-slate-900/90 border border-slate-800 focus:border-sky-500/60 rounded-2xl py-3 pr-10 pl-4 text-sm text-white placeholder:text-slate-500 outline-none transition"
              />
            </div>

            <div className="space-y-3">
              {filteredWords.map((item) => {
                const isSaved = savedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-slate-900/75 border border-slate-800/90 hover:border-sky-500/30 p-4 transition space-y-3"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h3
                            dir="ltr"
                            className="text-lg font-bold text-sky-400 tracking-wide"
                          >
                            {item.word}
                          </h3>
                          <span
                            dir="ltr"
                            className="text-xs text-slate-400 font-mono"
                          >
                            {item.phonetic}
                          </span>
                        </div>
                        <p className="text-sm text-slate-200 font-medium mt-1">
                          {item.meaning}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => speakText(item.word)}
                          className="p-2 rounded-xl bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 transition"
                          title="شنیدن تلفظ"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleSaveWord(item.id)}
                          className={`p-2 rounded-xl transition ${
                            isSaved
                              ? 'bg-amber-500/20 text-amber-400'
                              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                          title="ذخیره لغت"
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#070d19] border border-slate-800/80 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          dir="ltr"
                          className="text-xs text-slate-200 leading-relaxed text-left flex-1"
                        >
                          {item.exampleEn}
                        </p>
                        <button
                          onClick={() => speakText(item.exampleEn)}
                          className="text-sky-400 hover:text-sky-300 shrink-0"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400">{item.exampleFa}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: PODCASTS */}
        {activeTab === 'podcasts' && (
          <div className="space-y-3.5">
            <h3 className="text-sm font-bold text-slate-200 px-1">
              پادکست‌های تقویت مهارت شنیداری (Listening)
            </h3>

            {PODCAST_STREAMS.map((podcast) => {
              const isPlaying = playingPodcastId === podcast.id;
              return (
                <div
                  key={podcast.id}
                  className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded-md">
                        {podcast.level} · {podcast.duration}
                      </span>
                      <h4
                        dir="ltr"
                        className="text-base font-bold text-white text-left"
                      >
                        {podcast.title}
                      </h4>
                      <p className="text-xs text-slate-400">{podcast.subtitle}</p>
                    </div>

                    <button
                      onClick={() => togglePodcast(podcast)}
                      className="w-12 h-12 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center shadow-lg shadow-sky-500/25 shrink-0 transition"
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      )}
                    </button>
                  </div>

                  <div className="rounded-xl bg-[#070d19] border border-slate-800/80 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-slate-400">متن فایل صوتی (Transcript)</span>
                      <button
                        onClick={() => speakText(podcast.transcript)}
                        className="text-xs text-sky-400 flex items-center gap-1"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        خوانش متن
                      </button>
                    </div>
                    <p
                      dir="ltr"
                      className="text-xs text-slate-300 leading-relaxed text-left"
                    >
                      {podcast.transcript}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: SPEAKING & WORKPLACE */}
        {activeTab === 'speaking' && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-200">
                مکالمه و خوش‌آمدگویی در کافه (Shadowing)
              </h3>
              <span className="text-xs text-sky-400">روی صدا بزن و تکرار کن</span>
            </div>

            {CAFE_SCRIPT.map((line, index) => (
              <div
                key={index}
                className="rounded-2xl bg-slate-900/80 border border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p
                    dir="ltr"
                    className="text-sm font-semibold text-white leading-relaxed text-left flex-1"
                  >
                    {line.en}
                  </p>
                  <button
                    onClick={() => speakText(line.en)}
                    className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400 hover:bg-sky-500/25 shrink-0 transition"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-400 border-t border-slate-800/80 pt-2">
                  {line.fa}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: FLASHCARD PRACTICE */}
        {activeTab === 'practice' && activeWord && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-slate-400">
                کارت {currentCardIdx + 1} از {SAMPLE_WORDS.length}
              </span>
              <button
                onClick={() => {
                  setCurrentCardIdx(0);
                  setFlippedCard(false);
                }}
                className="text-xs text-sky-400 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                شروع مجدد
              </button>
            </div>

            <div
              onClick={() => setFlippedCard(!flippedCard)}
              className="min-h-[240px] rounded-3xl bg-gradient-to-b from-slate-900 to-[#091224] border border-sky-500/30 p-6 flex flex-col items-center justify-center text-center cursor-pointer shadow-xl transition"
            >
              {!flippedCard ? (
                <div className="space-y-3">
                  <span className="text-xs px-3 py-1 rounded-full bg-sky-500/15 text-sky-300">
                    {activeWord.category}
                  </span>
                  <h3 dir="ltr" className="text-3xl font-extrabold text-white">
                    {activeWord.word}
                  </h3>
                  <p dir="ltr" className="text-sm text-slate-400 font-mono">
                    {activeWord.phonetic}
                  </p>
                  <p className="text-xs text-sky-400 pt-4">
                    برای دیدن معنی و مثال ضربه بزنید
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <h4 className="text-lg font-bold text-sky-400">
                    {activeWord.meaning}
                  </h4>
                  <p dir="ltr" className="text-sm text-slate-200">
                    {activeWord.exampleEn}
                  </p>
                  <p className="text-xs text-slate-400">{activeWord.exampleFa}</p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => speakText(activeWord.word)}
                className="flex-1 py-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-sky-400 font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Volume2 className="w-4 h-4" />
                تلفظ لغت
              </button>
              <button
                onClick={() => {
                  setFlippedCard(false);
                  setCurrentCardIdx((prev) => (prev + 1) % SAMPLE_WORDS.length);
                }}
                className="flex-1 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-1.5 transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                کارت بعدی
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#060b14]/95 backdrop-blur-xl border-t border-slate-800/90 px-2 py-2">
        <div className="max-w-xl mx-auto grid grid-cols-4 gap-1">
          <button
            onClick={() => setActiveTab('dictionary')}
            className={`flex flex-col items-center justify-center py-2 rounded-2xl text-xs font-medium transition ${
              activeTab === 'dictionary'
                ? 'bg-sky-500/15 text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-5 h-5 mb-1" />
            دیکشنری
          </button>

          <button
            onClick={() => setActiveTab('podcasts')}
            className={`flex flex-col items-center justify-center py-2 rounded-2xl text-xs font-medium transition ${
              activeTab === 'podcasts'
                ? 'bg-sky-500/15 text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="w-5 h-5 mb-1" />
            پادکست
          </button>

          <button
            onClick={() => setActiveTab('speaking')}
            className={`flex flex-col items-center justify-center py-2 rounded-2xl text-xs font-medium transition ${
              activeTab === 'speaking'
                ? 'bg-sky-500/15 text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <MessageSquare className="w-5 h-5 mb-1" />
            مکالمه
          </button>

          <button
            onClick={() => setActiveTab('practice')}
            className={`flex flex-col items-center justify-center py-2 rounded-2xl text-xs font-medium transition ${
              activeTab === 'practice'
                ? 'bg-sky-500/15 text-sky-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-5 h-5 mb-1" />
            فلش‌کارت
          </button>
        </div>
      </nav>
    </div>
  );
}
