import React, { useState } from 'react';
import { Headphones, Layers, Mic, Radio, Database, Info } from 'lucide-react';
import ShadowingSection from './components/ShadowingSection';
import FlashcardSection from './components/FlashcardSection';
import SpeakingSection from './components/SpeakingSection';
import OnlineSection from './components/OnlineSection';
import BackupSection from './components/BackupSection';

type TabType = 'shadowing' | 'anki' | 'speaking' | 'online' | 'backup';

export function App() {
  const [activeTab, setActiveTab] = useState<TabType>('online');
  const [showAbout, setShowAbout] = useState(false);

  return (
    <div className="min-h-screen bg-[#060b14] text-slate-100 flex flex-col pb-24" dir="rtl">
      {/* هدر ثابت بالا */}
      <header className="sticky top-0 z-40 bg-[#060b14]/95 backdrop-blur-md border-b border-[#1e293b] px-4 py-3.5 flex items-center justify-between">
        <button
          onClick={() => setShowAbout(!showAbout)}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0f172a] border border-[#1e293b] text-slate-300 text-xs font-medium hover:border-sky-500/50 transition-colors"
        >
          <Info className="w-4 h-4 text-sky-400" />
          <span>راهنما و درباره</span>
        </button>

        <div className="text-xl font-bold tracking-wide text-[#38bdf8]" dir="ltr">
          iman.english
        </div>
      </header>

      {/* مودال راهنما در صورت کلیک */}
      {showAbout && (
        <div className="mx-4 mt-4 p-4 rounded-2xl bg-[#0f172a] border border-sky-500/30 text-sm text-slate-300 space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-amber-400">درباره برنامه iman.english</h3>
            <button onClick={() => setShowAbout(false)} className="text-xs text-slate-400">بستن ✕</button>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">
            پلتفرم جامع یادگیری زبان انگلیسی با تمرکز بر تکنیک شدوینگ، مرور هوشمند فلش‌کارت، تمرین مکالمه و دسترسی مستقیم به پادکست‌ها و منابع آنلاین بدون اشغال حافظه.
          </p>
        </div>
      )}

      {/* محتوای اصلی تب‌ها */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-4 space-y-4">
        {activeTab === 'shadowing' && <ShadowingSection />}
        {activeTab === 'anki' && <FlashcardSection />}
        {activeTab === 'speaking' && <SpeakingSection />}
        {activeTab === 'online' && <OnlineSection />}
        {activeTab === 'backup' && <BackupSection />}
      </main>

      {/* منوی ناوبری ثابت پایین صفحه */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-[#09101d]/95 backdrop-blur-md border-t border-[#1e293b] px-2 py-2">
        <div className="max-w-2xl mx-auto grid grid-cols-5 gap-1">
          <button
            onClick={() => setActiveTab('shadowing')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
              activeTab === 'shadowing' ? 'text-[#38bdf8]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Headphones className="w-5 h-5 mb-1" />
            <span className="text-[11px] font-medium">شدوینگ</span>
          </button>

          <button
            onClick={() => setActiveTab('anki')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
              activeTab === 'anki' ? 'text-[#38bdf8]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-5 h-5 mb-1" />
            <span className="text-[11px] font-medium">کارت Anki</span>
          </button>

          <button
            onClick={() => setActiveTab('speaking')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
              activeTab === 'speaking' ? 'text-[#38bdf8]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic className="w-5 h-5 mb-1" />
            <span className="text-[11px] font-medium">مکالمه</span>
          </button>

          <button
            onClick={() => setActiveTab('online')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
              activeTab === 'online' ? 'text-[#38bdf8]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-5 h-5 mb-1" />
            <span className="text-[11px] font-medium">آنلاین</span>
          </button>

          <button
            onClick={() => setActiveTab('backup')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
              activeTab === 'backup' ? 'text-[#38bdf8]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Database className="w-5 h-5 mb-1" />
            <span className="text-[11px] font-medium">بک‌آپ و متن</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default App;
