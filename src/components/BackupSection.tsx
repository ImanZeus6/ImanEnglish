import React, { useRef, useState } from 'react';
import { Download, Upload, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

export const BackupSection: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleExport = () => {
    try {
      const backupData: Record<string, string | null> = {};
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key) {
          backupData[key] = localStorage.getItem(key);
        }
      }

      const blob = new Blob([JSON.stringify(backupData, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `iman-english-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);

      setStatusMessage({
        type: 'success',
        text: 'فایل پشتیبان با موفقیت دانلود شد.',
      });
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'خطا در تهیه فایل پشتیبان رخ داد.',
      });
    }
  };

  const handleImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (typeof parsed !== 'object' || parsed === null) {
          throw new Error('Invalid format');
        }

        Object.entries(parsed).forEach(([key, value]) => {
          if (typeof value === 'string') {
            localStorage.setItem(key, value);
          }
        });

        setStatusMessage({
          type: 'success',
          text: 'اطلاعات پشتیبان بازیابی شد. برای دیدن تغییرات صفحه را رفرش کنید.',
        });
      } catch {
        setStatusMessage({
          type: 'error',
          text: 'فایل انتخاب‌شده معتبر نیست.',
        });
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleReset = () => {
    localStorage.clear();
    setStatusMessage({
      type: 'success',
      text: 'داده‌های ذخیره شده در مرورگر پاک شدند.',
    });
  };

  return (
    <section className="p-4 rounded-xl border border-gray-200 bg-white shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-gray-800">پشتیبان‌گیری و مدیریت داده‌ها</h2>
        <span className="text-xs text-gray-500">JSON</span>
      </div>

      <p className="text-xs text-gray-600 leading-relaxed">
        از پیشرفت تمرین‌ها خروجی بگیرید، فایل قبلی را برگردانید یا حافظه محلی مرورگر را خالی کنید.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>دانلود پشتیبان</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <Upload className="w-4 h-4" />
          <span>بازیابی فایل</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="py-2 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span>پاک‌سازی</span>
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        onChange={handleImport}
        className="hidden"
      />

      {statusMessage && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
            statusMessage.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}
    </section>
  );
};

export default BackupSection;
