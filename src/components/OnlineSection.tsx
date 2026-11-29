import React, { useState } from 'react';
import { Globe, ExternalLink, BookOpen, Headphones } from 'lucide-react';

interface ResourceItem {
  id: number;
  title: string;
  category: string;
  description: string;
  url: string;
}

const RESOURCES: ResourceItem[] = [
  {
    id: 1,
    title: 'BBC Learning English',
    category: 'Listening & Vocabulary',
    description: 'تمرین شنیداری، تلفظ و واژگان روزمره با لهجه استاندارد.',
    url: 'https://www.bbc.co.uk/learningenglish',
  },
  {
    id: 2,
    title: 'Cambridge Dictionary',
    category: 'Dictionary',
    description: 'بررسی معنی دقیق، مثال‌های کاربردی و تلفظ صوتی کلمات.',
    url: 'https://dictionary.cambridge.org',
  },
  {
    id: 3,
    title: 'YouGlish',
    category: 'Pronunciation',
    description: 'شنیدن تلفظ واقعی کلمات در ویدیوهای انگلیسی با زیرنویس.',
    url: 'https://youglish.com',
  },
];

export const OnlineSection: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', 'Listening & Vocabulary', 'Dictionary', 'Pronunciation'];

  const filtered =
    selectedCategory === 'All'
      ? RESOURCES
      : RESOURCES.filter((item) => item.category === selectedCategory);

  return (
    <section className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-emerald-600" />
          <h2 className="text-lg font-bold text-gray-800">منابع آنلاین یادگیری</h2>
        </div>
        <span className="text-xs text-gray-500">{filtered.length} منبع</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              selectedCategory === cat
                ? 'bg-emerald-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {cat === 'All' ? 'همه' : cat}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="p-3 rounded-lg border border-gray-100 bg-gray-50/70 flex items-start justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-1.5">
                {item.category.includes('Listening') ? (
                  <Headphones className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <BookOpen className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <h3 className="font-semibold text-sm text-gray-900">{item.title}</h3>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed">{item.description}</p>
            </div>

            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 px-2.5 py-1.5 rounded-md bg-white border border-gray-200 hover:bg-gray-100 text-xs font-medium text-gray-700 flex items-center gap-1"
            >
              <span>باز کردن</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ))}
      </div>
    </section>
  );
};

export default OnlineSection;
