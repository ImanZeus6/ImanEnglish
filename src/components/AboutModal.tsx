import React from 'react';
import { Mail, X } from 'lucide-react';
import { APP_META } from '../types';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
  onSendFeedback: () => void;
  onOpenBackup: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  onClose,
  onSendFeedback,
  onOpenBackup,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#111B2E] border border-[#233656] rounded-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#38BDF8] font-en text-left">
            {APP_META.APP_NAME} — درباره برنامه
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#1A2942] hover:bg-[#233656] flex items-center justify-center text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-bold text-[#F8FAFC]">
            نویسنده و سازنده: {APP_META.AUTHOR}
          </p>
          <p className="text-xs text-[#38BDF8] font-mono-en text-left">
            {APP_META.FEEDBACK_EMAIL}
          </p>
          <p className="text-xs text-[#22C55E] font-medium">{APP_META.FREE_TAG}</p>
        </div>

        <div className="pt-3 border-t border-[#1E2E4A]">
          <p className="text-xs sm:text-sm text-[#94A3B8] whitespace-pre-line leading-7">
            {APP_META.IMPORT_GUIDE}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
          >
            بستن
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBackup();
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1A2942] hover:bg-[#233656] border border-[#283C5F] text-[#F8FAFC] text-xs font-semibold cursor-pointer"
          >
            بک‌آپ و ورود فایل
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSendFeedback();
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#070C18] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>ارسال پیشنهاد</span>
          </button>
        </div>
      </div>
    </div>
  );
};
