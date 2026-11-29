import React, { useState } from 'react';
import { Sparkles, Play, Search, Volume2 } from 'lucide-react';

interface Sentence {
  id: number;
  en: string;
  fa: string;
}

const SAMPLE_SENTENCES: Sentence[] = [
  {
    id: 1,
    en: 'I really want to speak English clearly.',
    fa: 'من واقعاً می‌خواهم انگلیسی را واضح صحبت کنم.',
  },
  {
    id: 2,
    en: 'Consistent practice is the secret to success.',
    fa: 'تمرین مداوم راز موفقیت است.',
  },
];

export default function ShadowingSection() {
  const [speed, setSpeed] = useState(0.95);
  const [accent, setAccent] = useState<'US' | 'UK'>('US');
  const [searchQuery, setSearchQuery] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = accent === 'US' ? 'en-US' : 'en-GB';
      utterance.rate = speed;
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="space-y-4">
      {/* خوش‌آمدگویی و اطلاعات کلی */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] space-y-2">
        <h2 className="text-lg font-bold text-white">خوش آمدید به Iman.English</h2>
        <p className="text-xs text-slate-400">بانک آفلاین و آنلاین ۶۰۰۰ جمله کاربردی</p>
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => setAccent('US')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              accent === 'US'
                ? 'bg-[#38bdf8] text-slate-950'
                : 'bg-[#1e293b] text-slate-300'
            }`}
          >
            لهجه US
          </button>
          <button
            onClick={() => setAccent('UK')}
            className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              accent === 'UK'
                ? 'bg-[#38bdf8] text-slate-950'
                : 'bg-[#1e293b] text-slate-300'
            }`}
          >
            لهجه UK
          </button>
        </div>
      </div>

      {/* تنظیمات سرعت و شدوینگ خودکار */}
      <div className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] space-y-4">
        <div className="flex justify-between items-center text-xs">
          <span className="text-emerald-400 font-medium">وضعیت تمرین شدوینگ</span>
          <span className="font-mono text-[#38bdf8] font-bold">{speed}x</span>
        </div>

        <input
          type="range"
          min="0.6"
          max="1.3"
          step="0.05"
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          className="w-full h-2 bg-[#1e293b] rounded-lg appearance-none cursor-pointer accent-[#38bdf8]"
        />

        <div className="flex gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="flex-1 py-3 rounded-xl bg-[#38bdf8] hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-colors shadow-lg shadow-sky-500/20"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{isPlaying ? 'توقف شدوینگ' : 'شدوینگ خودکار'}</span>
          </button>
        </div>
      </div>

      {/* جستجو و دسته‌ها */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در جملات انگلیسی یا فارسی..."
            className="w-full bg-[#0f172a] border border-[#1e293b] focus:border-[#38bdf8] rounded-xl pr-10 pl-3 py-2.5 text-xs text-white placeholder-slate-500 outline-none transition-colors"
          />
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
          <span className="px-3 py-1 rounded-lg bg-[#38bdf8] text-slate-950 font-bold shrink-0">
            همه دسته‌ها
          </span>
          <span className="px-3 py-1 rounded-lg bg-[#0f172a] border border-[#1e293b] text-slate-400 shrink-0">
            بانک واقعی ۶۰۰۰ جمله
          </span>
        </div>
      </div>

      {/* لیست جملات */}
      <div className="space-y-3">
        {SAMPLE_SENTENCES.map((item) => (
          <div
            key={item.id}
            onClick={() => speak(item.en)}
            className="p-4 rounded-2xl bg-[#0f172a] border border-[#1e293b] hover:border-[#38bdf8]/50 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex justify-between items-start gap-2">
              <span className="text-xs text-amber-400 font-mono font-bold">
                #{item.id}
              </span>
              <Volume2 className="w-4 h-4 text-[#38bdf8] shrink-0" />
            </div>
            <p className="text-sm font-bold text-white text-left font-sans" dir="ltr">
              {item.en}
            </p>
            <p className="text-xs text-slate-400 pt-1 border-t border-[#1e293b]/50">
              {item.fa}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
