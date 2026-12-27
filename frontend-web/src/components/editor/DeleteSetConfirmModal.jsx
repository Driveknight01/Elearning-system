import React, { useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';

export default function DeleteSetConfirmModal({
  open,
  isEditMode,
  loading = false,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, loading, onClose]);

  if (!open) return null;

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="relative w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.26)] px-8 pt-[41px] pb-7 quizlet-popup-drop-in">
        {/* Top-right circular close button */}
        <button
          type="button"
          disabled={loading}
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
        </button>

        {/* Title (+3 size: 26px -> 29px) */}
        <h2 className="text-[29px] font-extrabold tracking-tight text-[#1A1D28] dark:text-white pr-10 leading-tight">
          {isEditMode ? 'Xóa học phần này?' : 'Xóa học phần đang tạo?'}
        </h2>

        {/* Description (+2 size: 15.5px -> 17.5px) */}
        <p className="mt-4 text-[17.5px] leading-relaxed text-[#282E3E] dark:text-[#E2E8F0]">
          {isEditMode
            ? 'Hành động này sẽ xóa và loại bỏ học phần khỏi thư viện của bạn. Bạn không thể hoàn tác.'
            : 'Hành động này sẽ xóa toàn bộ tiêu đề, mô tả và các thẻ bạn vừa nhập. Bạn không thể hoàn tác.'}
        </p>

        {/* Action buttons — bottom right, +25px taller downward */}
        <div className="mt-[56px] flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="h-11 px-6 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[14px] font-bold text-[#586380] dark:text-[#E2E8F0] transition"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="h-11 px-7 rounded-full bg-[#C81E32] hover:bg-[#A91829] disabled:opacity-60 text-white text-[14px] font-bold inline-flex items-center gap-2 transition"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Xóa
          </button>
        </div>
      </div>
    </div>
  );
}
