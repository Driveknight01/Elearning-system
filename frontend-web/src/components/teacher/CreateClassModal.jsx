import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

function CreateClassHeroIcon({ className = 'w-[64px] h-[64px]' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Back lighter cyan person */}
      <circle cx="44" cy="18.5" r="7" fill="#A5E4FF" />
      <path
        d="M34 37.5C34 31.7 38.5 28 44.5 28C50.5 28 55 31.7 55 37.5V41.5C55 43.2 53.6 44.5 52 44.5H36.5"
        fill="#A5E4FF"
      />
      {/* Front bright cyan person */}
      <circle cx="24" cy="22" r="9.2" fill="#45C4F9" />
      <path
        d="M8.5 47.5C8.5 39.2 15.2 34 24 34C32.8 34 39.5 39.2 39.5 47.5V49.5C39.5 51.4 37.9 53 36 53H12C10.1 53 8.5 51.4 8.5 49.5V47.5Z"
        fill="#45C4F9"
      />
      {/* Bottom-right royal blue plus badge */}
      <circle cx="44.5" cy="45.5" r="11.5" fill="#4255FF" />
      <path
        d="M44.5 40V51M39 45.5H50"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function CreateClassModal({ open, onClose, onCreated }) {
  const [className, setClassName] = useState('');
  const [classFocused, setClassFocused] = useState(false);
  const [schoolName, setSchoolName] = useState('');
  const [schoolFocused, setSchoolFocused] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      setClassName('');
      setClassFocused(false);
      setSchoolName('');
      setSchoolFocused(false);
    }
  }, [open]);

  if (!open) return null;

  const canSubmit = className.trim().length > 0;
  const isClassFloating = classFocused || className.length > 0;
  const isSchoolFloating = schoolFocused || schoolName.length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    onCreated?.({
      name: className.trim(),
      schoolName: schoolName.trim(),
    });
    onClose?.();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#282E3E]/60 flex items-center justify-center p-4 quizlet-popup-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-class-modal-title"
        className="font-hurme w-full max-w-[800px] mt-[45px] quizlet-popup-drop-in"
      >
        {/* Main White Modal Card (exact 484px height: pt-48px, icon 64px, content + pb-32px = 372px) */}
        <div className="relative w-full bg-white dark:bg-[#0A082D] rounded-[16px] px-[32px] pt-[48px] pb-[32px] shadow-[0_20px_60px_rgba(15,23,42,0.28)]">
          {/* Top-right Close (X) button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="absolute top-[20px] right-[20px] w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2.2} />
          </button>

          {/* Icon + Title (gap 24px) */}
          <div className="flex flex-col items-center gap-[24px]">
            <CreateClassHeroIcon className="w-[64px] h-[64px] shrink-0" />
            <h2
              id="create-class-modal-title"
              className="text-[28px] sm:text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-center m-0"
            >
              Tạo lớp học miễn phí của bạn
            </h2>
          </div>

          {/* Subtitle (32px below title, max-w 608px) */}
          <p className="mt-[32px] mx-auto max-w-[608px] text-[18px] sm:text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-[#E2E8F0] text-center">
            Trao cho học sinh quyền truy cập không gián đoạn vào chế độ Học và Kiểm tra đối với tất cả nội dung trong lớp của bạn. Hoàn toàn miễn phí!
          </p>

          {/* Form inputs (24px below subtitle, max-w 608px, 24px gap between inputs) */}
          <div className="mt-[24px] mx-auto max-w-[608px] w-full flex flex-col gap-[24px]">
            {/* Input 1: Lớp học mới của bạn (floating label matching Tên trường) */}
            <div
              className={`relative w-full h-[56px] rounded-[8px] border-2 transition-all ${
                classFocused
                  ? 'bg-white dark:bg-[#1A1C3A] border-[#98A4FF]'
                  : 'bg-[#F6F7FB] dark:bg-[#202140] border-transparent'
              }`}
            >
              <label
                htmlFor="create-class-name-input"
                className={`pointer-events-none absolute left-[18px] transition-all duration-150 font-hurme font-semibold ${
                  isClassFloating
                    ? 'top-[6px] text-[12px] leading-[16px] text-[#586380] dark:text-[#A8B1D1]'
                    : 'top-1/2 -translate-y-1/2 text-[16px] leading-[24px] text-[#939BB4] dark:text-[#7E87A3]'
                }`}
              >
                Lớp học mới của bạn
              </label>
              <input
                id="create-class-name-input"
                type="text"
                autoFocus
                value={className}
                onFocus={() => setClassFocused(true)}
                onBlur={() => setClassFocused(false)}
                onChange={(e) => setClassName(e.target.value)}
                className="font-hurme w-full h-full pt-[24px] pb-[8px] px-[18px] bg-transparent text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white outline-none"
              />
            </div>

            {/* Input 2: Tên trường (floating label on focus/value: 24px top, 8px bottom, 18px left/right) */}
            <div
              className={`relative w-full h-[56px] rounded-[8px] border-2 transition-all ${
                schoolFocused
                  ? 'bg-white dark:bg-[#1A1C3A] border-[#98A4FF]'
                  : 'bg-[#F6F7FB] dark:bg-[#202140] border-transparent'
              }`}
            >
              <label
                htmlFor="create-class-school-input"
                className={`pointer-events-none absolute left-[18px] transition-all duration-150 font-hurme font-semibold ${
                  isSchoolFloating
                    ? 'top-[6px] text-[12px] leading-[16px] text-[#586380] dark:text-[#A8B1D1]'
                    : 'top-1/2 -translate-y-1/2 text-[16px] leading-[24px] text-[#586380] dark:text-[#A8B1D1]'
                }`}
              >
                Tên trường
              </label>
              <input
                id="create-class-school-input"
                type="text"
                value={schoolName}
                onFocus={() => setSchoolFocused(true)}
                onBlur={() => setSchoolFocused(false)}
                onChange={(e) => setSchoolName(e.target.value)}
                className="font-hurme w-full h-full pt-[24px] pb-[8px] px-[18px] bg-transparent text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white outline-none"
              />
            </div>
          </div>
        </div>

        {/* Floating "Tạo lớp" button OUTSIDE the white modal card, bottom-right */}
        <div className="mt-[16px] flex justify-end">
          <button
            type="submit"
            disabled={!canSubmit}
            className={`font-hurme h-[44px] px-7 rounded-full text-[15px] font-bold shadow-md transition-colors ${
              canSubmit
                ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer'
                : 'bg-white dark:bg-[#202140] text-[#C8CEDE] dark:text-[#586380] cursor-not-allowed'
            }`}
          >
            Tạo lớp
          </button>
        </div>
      </form>
    </div>
  );
}
