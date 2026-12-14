import React, { useEffect, useState } from 'react';
import { ChevronDown, Copy, Check, RefreshCw } from 'lucide-react';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';

const VISIBILITY_CHOICES = [
  {
    value: 'PUBLIC',
    label: 'Mọi người',
    description: 'Mọi người dùng ELearner có thể sử dụng học phần này',
  },
  {
    value: 'CERTAIN_CLASSES',
    label: 'Một số lớp học nhất định',
    description: 'Chỉ thành viên trong các lớp học được chọn mới có thể sử dụng học phần này',
    disabled: true,
  },
  {
    value: 'LINK_ONLY',
    label: 'Người có liên kết',
    description: 'Chỉ những người có liên kết chia sẻ mới có thể xem học phần này',
  },
  {
    value: 'PRIVATE',
    label: 'Chỉ tôi',
    description: 'Chỉ bạn mới có thể xem và sử dụng học phần này',
  },
];

const EDITABLE_CHOICES = [
  {
    value: 'PASSWORD',
    label: 'Người có mật khẩu',
    description: 'Những người có mật khẩu có thể chỉnh sửa học phần này',
  },
  {
    value: 'JUST_ME',
    label: 'Chỉ tôi',
    description: 'Chỉ bạn mới có thể chỉnh sửa học phần này',
  },
];

export default function AccessControlModal({
  open,
  onClose,
  visibility,
  onSaveVisibility,
  isEditMode,
  setId,
  shareToken,
  regenerateShareToken,
  setRegenerateShareToken,
}) {
  const [draftVisibility, setDraftVisibility] = useState(visibility || 'PUBLIC');
  const [draftEditableBy, setDraftEditableBy] = useState('JUST_ME');
  const [openMenu, setOpenMenu] = useState(null); // null | 'visibility' | 'editable'
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setDraftVisibility(visibility || 'PUBLIC');
      setOpenMenu(null);
    }
  }, [open, visibility]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        if (openMenu) {
          setOpenMenu(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, openMenu, onClose]);

  if (!open) return null;

  const activeChoice =
    VISIBILITY_CHOICES.find((c) => c.value === draftVisibility) || VISIBILITY_CHOICES[0];
  const activeEditableChoice =
    EDITABLE_CHOICES.find((c) => c.value === draftEditableBy) || EDITABLE_CHOICES[1];

  const shareUrl =
    isEditMode && shareToken
      ? `${window.location.origin}/sets/${setId}?token=${shareToken}`
      : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSave = () => {
    onSaveVisibility(draftVisibility);
    onClose();
  };

  return (
    <div
      className={QUIZLET_POPUP_BACKDROP_CLASS}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-[764px] bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_20px_60px_rgba(15,23,42,0.22)] overflow-visible quizlet-popup-drop-in"
        onClick={() => {
          if (openMenu) setOpenMenu(null);
        }}
      >
        <div className="px-8 pt-8 pb-[25px]">
          <h2 className="text-[26px] sm:text-[28px] font-extrabold tracking-tight text-[#282E3E] dark:text-white">
            Quản lý quyền truy cập
          </h2>

          {/* Two columns: Hiển thị với & Có thể sửa bởi */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-8">
            {/* Left Column: Hiển thị với */}
            <div className="space-y-3.5">
              <p className="text-[13.5px] font-bold text-[#282E3E] dark:text-[#E2E8F0]">
                Hiển thị với
              </p>

              <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setOpenMenu((p) => (p === 'visibility' ? null : 'visibility'))}
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-[14px] font-bold text-[#4255FF] dark:text-[#9AA7FF] transition ${
                    openMenu === 'visibility'
                      ? 'bg-[#DFE3FF] dark:bg-[#3A466B]'
                      : 'bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A466B]'
                  }`}
                >
                  <span>{activeChoice.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      openMenu === 'visibility' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'visibility' && (
                  <div className="absolute left-0 top-[calc(100%+8px)] w-[256px] rounded-[16px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                    {VISIBILITY_CHOICES.map((choice) => (
                      <button
                        key={choice.value}
                        type="button"
                        disabled={Boolean(choice.disabled)}
                        onClick={() => {
                          if (choice.disabled) return;
                          setDraftVisibility(choice.value);
                          setOpenMenu(null);
                        }}
                        className={`w-full text-left px-5 py-2.5 text-[14px] font-semibold transition-colors ${
                          choice.disabled
                            ? 'text-[#B0B6C8] dark:text-[#586380] cursor-not-allowed'
                            : 'text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white'
                        }`}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[14px] leading-relaxed text-[#282E3E] dark:text-[#CBD5E1]">
                {activeChoice.description}
              </p>
            </div>

            {/* Right Column: Có thể sửa bởi */}
            <div className="space-y-3.5">
              <p className="text-[13.5px] font-bold text-[#282E3E] dark:text-[#E2E8F0]">
                Có thể sửa bởi
              </p>

              <div className="relative inline-block" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setOpenMenu((p) => (p === 'editable' ? null : 'editable'))}
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-full text-[14px] font-bold text-[#4255FF] dark:text-[#9AA7FF] transition ${
                    openMenu === 'editable'
                      ? 'bg-[#DFE3FF] dark:bg-[#3A466B]'
                      : 'bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A466B]'
                  }`}
                >
                  <span>{activeEditableChoice.label}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${
                      openMenu === 'editable' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'editable' && (
                  <div className="absolute left-0 top-[calc(100%+8px)] w-[256px] rounded-[16px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                    {EDITABLE_CHOICES.map((choice) => (
                      <button
                        key={choice.value}
                        type="button"
                        onClick={() => {
                          setDraftEditableBy(choice.value);
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-5 py-2.5 text-[14px] font-semibold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <p className="text-[14px] leading-relaxed text-[#282E3E] dark:text-[#CBD5E1]">
                {activeEditableChoice.description}
              </p>
            </div>
          </div>

          {isEditMode && shareUrl && draftVisibility === 'LINK_ONLY' && (
            <div className="mt-6 p-3.5 rounded-xl bg-[#F6F7FB] dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#586380] dark:text-[#A8B1D1]">
                  Liên kết chia sẻ
                </p>
                <p className="text-xs font-mono text-[#282E3E] dark:text-[#E2E8F0] truncate">
                  {shareUrl}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#2E3856] text-xs font-bold text-[#282E3E] dark:text-white hover:border-[#4255FF]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Đã chép' : 'Sao chép'}
                </button>
                <button
                  type="button"
                  onClick={() => setRegenerateShareToken((p) => !p)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                    regenerateShareToken
                      ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                      : 'bg-white dark:bg-[#202140] border-[#D9DDE8] dark:border-[#2E3856] text-[#586380] dark:text-[#A8B1D1]'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {regenerateShareToken ? 'Sẽ đổi mã mới' : 'Đổi mã link'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-8 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            className="h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}
