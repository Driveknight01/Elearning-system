import React, { useEffect, useRef, useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import folderApi from '../../api/folderApi';
import { useFolderStore } from '../../store/useFolderStore';
import { extractApiErrorMessage } from '../../utils/userHelpers';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';

export default function FolderModal({ open, initialFolder, onClose, onSaved }) {
  const isEdit = Boolean(initialFolder?.id);
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setName(initialFolder?.name || '');
    setError('');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, initialFolder]);

  useEffect(() => {
    if (!open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape' && !submitting) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const canSubmit = Boolean(name.trim()) && !submitting;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tiêu đề thư mục không được để trống.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name: name.trim(),
        description: initialFolder?.description || null,
        visibility: initialFolder?.visibility || 'PUBLIC',
      };
      const res = isEdit
        ? await folderApi.updateFolder(initialFolder.id, payload)
        : await folderApi.createFolder(payload);
      if (res?.data) {
        useFolderStore.getState().upsertFolder(res.data);
      }
      onSaved?.(res?.data);
      onClose?.();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể lưu thư mục.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose?.();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="folder-modal-title"
        className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] relative quizlet-popup-drop-in overflow-hidden"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
        </button>

        <form onSubmit={handleSubmit}>
          <div className="px-8 sm:px-9 pt-10 pb-10">
            <h3
              id="folder-modal-title"
              className="text-[26px] sm:text-[28px] font-extrabold tracking-[-0.02em] text-[#282E3E] dark:text-white pr-10"
            >
              {isEdit ? 'Chỉnh sửa thư mục' : 'Tạo thư mục mới'}
            </h3>

            {error && (
              <div className="mt-4 rounded-xl bg-red-50 dark:bg-[#431F25] px-4 py-2.5 text-[13px] font-semibold text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="mt-6">
              <input
                ref={inputRef}
                type="text"
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tiêu đề"
                className="w-full h-[50px] px-4 rounded-[10px] bg-white dark:bg-[#0A082D] border-[1.5px] border-[#9AA7FF] focus:border-[#4255FF] dark:border-[#4B5884] dark:focus:border-[#8C9EFF] text-[15px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] dark:placeholder:text-[#7E89AC] outline-none transition-colors"
              />
            </div>
          </div>

          <div className="pl-8 sm:pl-9 pr-5 sm:pr-6 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-end">
            <button
              type="submit"
              disabled={!canSubmit}
              className={`inline-flex items-center justify-center gap-2 h-[42px] px-6 rounded-full text-[14px] font-bold transition-colors ${
                canSubmit
                  ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer shadow-xs'
                  : 'bg-[#F6F7FB] dark:bg-[#2E3856]/60 text-[#C4CADB] dark:text-[#64708D] cursor-not-allowed'
              }`}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isEdit ? 'Lưu thay đổi' : 'Tạo thư mục'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
