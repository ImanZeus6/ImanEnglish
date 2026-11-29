import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileText,
  FolderUp,
  Info,
  Upload,
} from 'lucide-react';
import { APP_META, CardType, StudyCard } from '../types';
import { exportBackupJson } from '../data/vaultDb';

interface BackupSectionProps {
  cards: StudyCard[];
  onImportDelimited: (rawText: string, cardType: CardType, deckName: string) => number;
  onRestoreBackup: (jsonText: string) => number;
  onNotify: (msg: string) => void;
}

export const BackupSection: React.FC<BackupSectionProps> = ({
  cards,
  onImportDelimited,
  onRestoreBackup,
  onNotify,
}) => {
  const [targetType, setTargetType] = useState<CardType>('SENTENCE');
  const [rawText, setRawText] = useState('');
  const [lastBackupJson, setLastBackupJson] = useState('');

  const txtFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);

  const handleTxtUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      if (content.trim()) {
        const added = onImportDelimited(content, targetType, 'واردشده از فایل متنی');
        onNotify(`${added} مورد جدید با موفقیت به دیتابیس اضافه شد.`);
      }
    } catch {
      onNotify('خطا در خواندن فایل متنی.');
    } finally {
      e.target.value = '';
    }
  };

  const handleBackupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const jsonText = await file.text();
      const restored = onRestoreBackup(jsonText);
      onNotify(`${restored} مورد جدید از فایل بک‌آپ تزریق شد.`);
    } catch {
      onNotify('فایل بک‌آپ معتبر نیست.');
    } finally {
      e.target.value = '';
    }
  };

  const handleManualImport = () => {
    if (!rawText.trim()) return;
    const added = onImportDelimited(rawText, targetType, 'افزوده‌شده دستی');
    setRawText('');
    onNotify(`${added} مورد جدید به دیتابیس داخلی اضافه شد.`);
  };

  const handleExportBackup = () => {
    const json = exportBackupJson(cards);
    setLastBackupJson(json);

    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iman-english-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('فایل بک‌آپ دانلود شد و در پایین هم آماده کپی است.');
  };

  const handleCopyBackup = async () => {
    if (!lastBackupJson) return;
    try {
      await navigator.clipboard.writeText(lastBackupJson);
      onNotify('متن بک‌آپ در حافظه کپی شد.');
    } catch {
      onNotify('امکان کپی خودکار وجود ندارد؛ متن را دستی انتخاب کنید.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Guide + Backup & Restore */}
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-[#1A2942] border border-[#38BDF8]/40 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#38BDF8] font-bold text-sm">
            <Info className="w-4 h-4" />
            <span>راهنمای سریع افزودن فایل و بک‌آپ</span>
          </div>
          <p className="text-xs sm:text-sm text-[#F8FAFC] whitespace-pre-line leading-7">
            {APP_META.IMPORT_GUIDE}
          </p>
        </div>

        <div className="bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-5 space-y-4">
          <div className="text-sm font-bold text-[#F59E0B]">بک‌آپ‌گیری و تزریق بک‌آپ</div>
          <p className="text-xs text-[#94A3B8] tabular-nums">
            کل موارد موجود در دیتابیس فعلی: {cards.length} کارت
          </p>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex-1 min-h-[44px] px-3 py-2.5 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#070C18] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>گرفتن بک‌آپ</span>
            </button>

            <button
              type="button"
              onClick={() => backupFileRef.current?.click()}
              className="flex-1 min-h-[44px] px-3 py-2.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#070C18] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>تزریق بک‌آپ</span>
            </button>
            <input
              ref={backupFileRef}
              type="file"
              accept=".json,.txt,application/json,text/plain"
              onChange={handleBackupUpload}
              className="hidden"
            />
          </div>

          {lastBackupJson && (
            <div className="pt-3 border-t border-[#1E2E4A] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#22C55E]">
                  متن بک‌آپ آماده است (قابل ذخیره به عنوان فایل .json یا .txt)
                </span>
                <button
                  type="button"
                  onClick={handleCopyBackup}
                  className="px-2.5 py-1 rounded-lg bg-[#1A2942] hover:bg-[#233656] text-[#38BDF8] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>کپی</span>
                </button>
              </div>
              <textarea
                readOnly
                value={lastBackupJson}
                rows={4}
                className="w-full bg-[#0B1324] border border-[#233656] rounded-xl p-2.5 text-[11px] font-mono-en text-[#94A3B8] outline-none"
              />
            </div>
          )}
        </div>
      </div>

      {/* Add Delimited Text or Upload TXT/CSV */}
      <div className="lg:col-span-7 bg-[#111B2E] border border-[#1E2E4A] rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-2 text-[#22C55E] font-bold text-sm">
          <FileText className="w-4 h-4" />
          <span>افزودن متن یا لغت جدید به دیتابیس</span>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#0B1324] border border-[#1E2E4A] rounded-xl">
          <button
            type="button"
            onClick={() => setTargetType('SENTENCE')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              targetType === 'SENTENCE'
                ? 'bg-[#38BDF8] text-[#070C18]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            بخش شدوینگ / جمله
          </button>
          <button
            type="button"
            onClick={() => setTargetType('VOCAB')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              targetType === 'VOCAB'
                ? 'bg-[#38BDF8] text-[#070C18]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            بخش لغت / Anki
          </button>
        </div>

        <div>
          <button
            type="button"
            onClick={() => txtFileRef.current?.click()}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#283C5F] bg-[#16233B] hover:bg-[#1A2942] text-[#38BDF8] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <FolderUp className="w-4 h-4" />
            <span>انتخاب فایل متنی (.txt / .csv) از دستگاه</span>
          </button>
          <input
            ref={txtFileRef}
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            onChange={handleTxtUpload}
            className="hidden"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs text-[#94A3B8]">
            یا متن خود را خط‌به‌خط با جداکننده | یا Tab اینجا بنویسید:
          </label>
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={6}
            placeholder={
              'I speak English every day. | من هر روز انگلیسی صحبت می‌کنم.\nConsistency builds fluency. | پیوستگی باعث روانی کلام می‌شود.'
            }
            className="w-full bg-[#0B1324] border border-[#233656] focus:border-[#38BDF8] rounded-xl p-3.5 text-sm text-[#F8FAFC] placeholder-[#64748B] outline-none leading-relaxed"
          />
        </div>

        <button
          type="button"
          onClick={handleManualImport}
          disabled={!rawText.trim()}
          className="w-full min-h-[46px] px-5 py-3 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-[#070C18] text-sm font-bold transition-colors cursor-pointer"
        >
          ذخیره خطوط در دیتابیس داخلی
        </button>
      </div>
    </div>
  );
};
