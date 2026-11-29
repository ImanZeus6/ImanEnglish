import React, { useState } from 'react';
import {
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Radio,
  Search,
  ExternalLink,
  Youtube,
  Globe,
} from 'lucide-react';

interface PodcastEpisode {
  id: number;
  order: number;
  date: string;
  duration: string;
  title: string;
  subtitle: string;
  description: string;
}

const SAMPLE_EPISODES: PodcastEpisode[] = [
  {
    id: 1,
    order: 99,
    date: '2026/02/05',
    duration: '30 دقیقه',
    title: 'Easy English 3',
    subtitle: 'آموزش زبان انگلیسی | Easy English',
    description: 'برای پیشنهادها و تبلیغات در پادکست فارسی با ما در ارتباط باشید...',
  },
  {
    id: 2,
    order: 100,
    date: '2026/06/16',
    duration: '22 دقیقه',
    title: 'Easy English 5 appearance and clothes',
    subtitle: 'آموزش زبان انگلیسی | Easy English',
    description: 'مکالمات روزمره و اصطلاحات کاربردی درباره ظاهر و پوشش افراد.',
  },
];

export const OnlineSection: React.FC = () => {
  const [dictQuery, setDictQuery] = useState('');
  const [podcastQuery, setPodcastQuery] = useState('انگلیسی');
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(65);
  const [currentTrack, setCurrentTrack] = useState({
    title: 'آموزش زبان انگلیسی نصرت پیشرفته (۱۵)',
    subtitle: 'Learn to speak English - آموزش زبان انگلیسی نصرت به همراه متن',
    currentTime: '5:10',
    totalTime: '20:36',
  });

  const handleDictionarySearch = () => {
    if (!dictQuery.trim()) return;
    window.open(`https://dictionary.cambridge.org/dictionary/english/${encodeURIComponent(dictQuery)}`, '_blank');
  };

  const handleStreamEpisode = (ep: PodcastEpisode) => {
    setCurrentTrack({
      title: ep.title,
      subtitle: ep.subtitle,
      currentTime: '0:00',
      totalTime: ep.duration,
    });
    setProgress(5);
    setIsPlaying(true);
  };

  return (
    <div className="space-y-4">
      {/* کارت ۱: دیکشنری آنلاین و تصویر کلمه */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] space-y-3">
        <div className="flex items-center gap-2 text-[#38bdf8] font-bold text-sm">
          <BookOpen className="w-4 h-4" />
          <span>دیکشنری آنلاین و تصویر کلمه</span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={dictQuery}
            onChange={(e) => setDictQuery(e.target.value)}
            placeholder="کلمه انگلیسی (مثلاً consistent)..."
            className="flex-1 bg-[#060b14] border border-[#1e293b] focus:border-[#38bdf8] rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-500 outline-none transition-colors"
          />
          <button
            onClick={handleDictionarySearch}
            className="px-5 py-2.5 rounded-xl bg-[#22c55e] hover:bg-emerald-500 text-slate-950 font-bold text-sm transition-colors shrink-0"
          >
            جستجو
          </button>
        </div>
      </div>

      {/* کارت ۲: پخش‌کننده استریم پادکست */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] space-y-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="text-amber-400 font-bold">پخش‌کننده استریم پادکست</span>
          <span className="text-slate-400 font-mono" dir="ltr">
            {currentTrack.currentTime} / {currentTrack.totalTime}
          </span>
        </div>

        <div className="space-y-1">
          <h3 className="font-bold text-slate-100 text-base">{currentTrack.title}</h3>
          <p className="text-xs text-[#38bdf8] leading-relaxed">{currentTrack.subtitle}</p>
        </div>

        {/* نوار پیشرفت (Slider) */}
        <div className="py-1">
          <input
            type="range"
            min={0}
            max={100}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-[#38bdf8] h-1.5 bg-[#1e293b] rounded-lg cursor-pointer"
            dir="ltr"
          />
        </div>

        {/* دکمه‌های کنترل پخش */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="py-2.5 px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                <span>مکث</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>پخش</span>
              </>
            )}
          </button>

          <button
            onClick={() => setProgress((prev) => Math.max(0, prev - 5))}
            className="py-2.5 px-4 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-slate-200 font-medium text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>۵ ثانیه عقب</span>
          </button>
        </div>
      </div>

      {/* کارت ۳: جستجوی پادکست‌های آنلاین */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] space-y-3.5">
        <div className="flex items-start gap-2 text-amber-400 font-bold text-sm leading-snug">
          <Radio className="w-5 h-5 shrink-0 mt-0.5" />
          <span>استریم آنلاین پادکست‌های رایگان (بدون اشغال حافظه)</span>
        </div>

        <div className="p-3 rounded-xl bg-[#060b14]/80 border border-[#1e293b] text-xs text-slate-400 leading-relaxed">
          اینجا هر موضوعی به فارسی یا انگلیسی بنویسید، نتایج بر اساس تاریخ انتشار مرتب و شماره‌گذاری می‌شوند (#1 قدیمی‌تر تا جدیدتر) تا بفهمید کدام قسمت زودتر بارگذاری شده است.
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={podcastQuery}
              onChange={(e) => setPodcastQuery(e.target.value)}
              placeholder="موضوع به فارسی یا انگلیسی..."
              className="w-full bg-[#060b14] border border-[#1e293b] focus:border-[#38bdf8] rounded-xl pr-10 pl-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-500 outline-none"
            />
          </div>
          <button className="px-5 py-2.5 rounded-xl bg-[#38bdf8] hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors shrink-0">
            جستجو
          </button>
        </div>
      </div>

      {/* کارت‌های اپیزودهای پادکست */}
      <div className="space-y-3">
        {SAMPLE_EPISODES.map((ep) => (
          <div
            key={ep.id}
            className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] space-y-3"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-amber-400 font-bold">
                ترتیب زمانی: #{ep.order} • تاریخ: {ep.date}
              </span>
              <span className="text-slate-400">{ep.duration}</span>
            </div>

            <div className="space-y-1">
              <h4 className="font-bold text-slate-100 text-base text-left" dir="ltr">
                {ep.title}
              </h4>
              <p className="text-xs text-[#38bdf8]">{ep.subtitle}</p>
              <p className="text-xs text-slate-400 pt-1 line-clamp-2">{ep.description}</p>
            </div>

            {/* دکمه‌های سه‌تایی کارت */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                onClick={() => handleStreamEpisode(ep)}
                className="py-2 px-2 rounded-xl bg-[#38bdf8] hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>استریم</span>
              </button>

              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ep.title)}`}
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-amber-400 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Youtube className="w-3.5 h-3.5" />
                <span>یوتیوب</span>
              </a>

              <a
                href="https://www.bbc.co.uk/learningenglish"
                target="_blank"
                rel="noreferrer"
                className="py-2 px-2 rounded-xl bg-[#1e293b] hover:bg-slate-700 text-emerald-400 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>سایت BBC</span>
              </a>
            </div>
          </div>
        ))}
      </div>

      {/* دکمه نمایش قسمت‌های بیشتر */}
      <button className="w-full py-3 rounded-2xl bg-[#0f172a] border border-[#1e293b] hover:border-sky-500/40 text-[#38bdf8] text-xs font-medium transition-colors">
        نمایش قسمت‌های بیشتر (مرتب‌شده بر اساس تاریخ)
      </button>

      {/* لینک سایت‌های بیشتر */}
      <div className="pt-2 space-y-2">
        <p className="text-xs text-slate-400 px-1">منابع و سایت‌های بیشتر (فراتر از یوتیوب):</p>
        <a
          href="https://www.bbc.co.uk/learningenglish"
          target="_blank"
          rel="noreferrer"
          className="w-full py-3 rounded-2xl bg-[#0f172a] border border-[#1e293b] hover:border-sky-500/40 text-[#38bdf8] text-xs font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <ExternalLink className="w-4 h-4" />
          <span>سایت BBC Learning</span>
        </a>
      </div>
    </div>
  );
};

export default OnlineSection;
