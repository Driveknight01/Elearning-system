import React, { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';

export default function DeleteFolderModal({
  open,
  deleting = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !deleting) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, deleting, onCancel]);

  if (!open) return null;

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) {
          onCancel?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-folder-modal-title"
        className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in px-8 sm:px-9 pt-10 pb-8"
      >
        <h2
          id="delete-folder-modal-title"
          className="text-[28px] sm:text-[31px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white leading-tight"
        >
          Xóa thư mục này?
        </h2>

        <p className="mt-4 text-[16px] sm:text-[17px] font-normal text-[#282E3E] dark:text-[#D5DBEC] leading-[1.55] max-w-[660px]">
          Thư mục này sẽ bị xóa vĩnh viễn, nhưng bạn vẫn có thể tìm thấy các mục bên trong đó trong thư viện của mình.
        </p>

        <div className="mt-11 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="h-[44px] px-6 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] text-[14.5px] font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center justify-center gap-2 h-[44px] px-6 rounded-full bg-[#B00020] hover:bg-[#93001A] text-white text-[14.5px] font-bold transition-colors shadow-xs cursor-pointer disabled:opacity-60"
          >
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Xóa thư mục</span>
          </button>
        </div>
      </div>
    </div>
  );
}
