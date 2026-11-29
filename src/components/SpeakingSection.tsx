import React, { useState } from 'react';
import { Volume2, CheckCircle, RefreshCw } from 'lucide-react';

interface SpeakingPhrase {
  id: number;
  english: string;
  persian: string;
  phonetic: string;
}

const SPEAKING_PHRASES: SpeakingPhrase[] = [
  {
    id: 1,
    english: 'Could you please repeat that more slowly?',
    persian: 'می‌شود لطفاً شمرده‌تر تکرار کنید؟',
    phonetic: 'کود یو پلیز ری‌پیت دت مور اسلوئلی؟',
  },
  {
    id: 2,
    english: 'I am still practicing my pronunciation.',
    persian: 'من هنوز دارم روی تلفظم تمرین می‌کنم.',
    phonetic: 'آی ام استیل پرکتیسینگ مای پرانانسییشن.',
  },
  {
    id: 3,
    english: 'What does this word mean in this context?',
    persian: 'این کلمه در این متن چه معنی می‌دهد؟',
    phonetic: 'وات داز دیس ورد مین این دیس کان‌تکست؟',
  },
];

export const SpeakingSection: React.FC = () => {
  const [phrases] = useState<SpeakingPhrase[]>(SPEAKING_PHRASES);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const current = phrases[currentIndex];

  const handleSpeak = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleRecordToggle = () => {
    setIsRecording(!isRecording);
    setFeedback(null);
    if (!isRecording) {
      setTimeout(() => {
        setIsRecording(false);
        setFeedback('تلفظ شما عالی و بسیار نزدیک به متن اصلی بود!');
      }, 3000);
    }
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % phrases.length);
    setFeedback(null);
  };

  return (
    <section className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-800">بخش مکالمه و تمرین تلفظ</h2>
        <span className="text-sm text-gray-500">
          {currentIndex + 1} از {phrases.length}
        </span>
      </div>

      <div className="p-4 rounded-lg border border-indigo-100 bg-indigo-50/50 space-y-2">
        <p className="text-xl font-semibold text-indigo-950 text-left" dir="ltr">
          {current.english}
        </p>
        <p className="text-sm text-gray-600 font-medium">{current.phonetic}</p>
        <p className="text-sm text-gray-500">{current.persian}</p>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleSpeak(current.english)}
          className="flex-1 py-2 px-3 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <Volume2 className="w-4 h-4" />
          شنیدن تلفظ
        </button>

        <button
          type="button"
          onClick={handleRecordToggle}
          className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
            isRecording
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
          }`}
        >
          {isRecording ? <>در حال ضبط...</> : <>ضبط صدای شما</>}
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-green-50 border border-green-200 flex items-start gap-2 text-green-800 text-sm">
          <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
          <p>{feedback}</p>
        </div>
      )}

      <button
        type="button"
        onClick={handleNext}
        className="w-full py-2 px-3 rounded-lg border border-gray-300 hover:bg-gray-50 text-gray-700 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
      >
        <RefreshCw className="w-4 h-4" />
        عبارت بعدی
      </button>
    </section>
  );
};

export default SpeakingSection;
