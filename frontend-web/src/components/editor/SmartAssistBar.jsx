import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUp,
  Check,
  Gauge,
  Info,
  Paperclip,
  Plus,
  X,
} from 'lucide-react';
import flashcardApi from '../../api/flashcardApi';
import { extractApiErrorMessage } from '../../utils/userHelpers';
import { requestDriveAccessToken } from '../../utils/googleDriveClient';
import { QUIZLET_POPUP_BACKDROP_CLASS } from '../common/modalStyles';
import GoogleDrivePickerModal, { GoogleDriveIcon } from './GoogleDrivePickerModal';

/**
 * Quizlet-style animated 2-sparkle AI icon (big 4-point star + small bottom-right star twinkling & gently pulsing).
 */
function WorkingSparklesIcon({ className = 'w-[27px] h-[27px]' }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M10 2C10.35 6.7 12.5 8.85 17.2 9.2C12.5 9.55 10.35 11.7 10 16.4C9.65 11.7 7.5 9.55 2.8 9.2C7.5 8.85 9.65 6.7 10 2Z"
        fill="#3344F0"
        className="origin-[10px_9.2px] animate-[smartSparkleBig_1.25s_ease-in-out_infinite]"
      />
      <path
        d="M18.2 13C18.42 15.65 19.6 16.82 22.2 17.05C19.6 17.28 18.42 18.45 18.2 21.1C17.98 18.45 16.8 17.28 14.2 17.05C16.8 16.82 17.98 15.65 18.2 13Z"
        fill="#5B6BFF"
        className="origin-[18.2px_17.05px] animate-[smartSparkleSmall_1.25s_ease-in-out_infinite]"
      />
      <style>{`
        @keyframes smartSparkleBig {
          0%, 100% { transform: scale(1) rotate(0deg); opacity: 1; }
          50% { transform: scale(0.78) rotate(18deg); opacity: 0.65; }
        }
        @keyframes smartSparkleSmall {
          0%, 100% { transform: scale(0.75) rotate(0deg); opacity: 0.6; }
          50% { transform: scale(1.16) rotate(-18deg); opacity: 1; }
        }
      `}</style>
    </svg>
  );
}

const MODEL_OPTIONS = [
  {
    id: 'standard',
    label: 'Tiêu chuẩn',
    description: '',
  },
  {
    id: 'premium',
    label: 'Cao cấp',
    description: 'Dành cho tác vụ phức tạp và độ chính xác cao hơn',
  },
];

function getFileExtBadge(filename = '') {
  const parts = filename.split('.');
  if (parts.length < 2) return 'FILE';
  return parts[parts.length - 1].slice(0, 4).toUpperCase();
}

export default function SmartAssistBar({
  title = '',
  termLang = '',
  defLang = '',
  existingTerms = [],
  selectedCards = [],
  onGeneratedCards,
  onClose,
}) {
  const [prompt, setPrompt] = useState('');
  const [uploadMenuOpen, setUploadMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [aiNoticeOpen, setAiNoticeOpen] = useState(false);
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState('');
  const [driveConnecting, setDriveConnecting] = useState(false);
  const [selectedModel, setSelectedModel] = useState('standard');
  const [attachedFiles, setAttachedFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dotCount, setDotCount] = useState(1);
  const [errorMessage, setErrorMessage] = useState('');
  const fileInputRef = useRef(null);
  const uploadMenuRef = useRef(null);
  const modelMenuRef = useRef(null);
  const textareaRef = useRef(null);

  const canSend = !loading && (prompt.trim().length > 0 || attachedFiles.length > 0);

  // Animate the trailing "..." dots while loading ("Đang xử lý.", "..", "...")
  useEffect(() => {
    if (!loading) {
      setDotCount(1);
      return undefined;
    }
    const timer = setInterval(() => {
      setDotCount((prev) => (prev % 3) + 1);
    }, 360);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (uploadMenuRef.current && !uploadMenuRef.current.contains(e.target)) {
        setUploadMenuOpen(false);
      }
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target)) {
        setModelMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setUploadMenuOpen(false);
        setModelMenuOpen(false);
        setAiNoticeOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const appendAttachedFiles = (incomingFiles) => {
    if (!incomingFiles || incomingFiles.length === 0) return;
    setAttachedFiles((prev) => {
      const existingNames = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const uniqueNew = incomingFiles.filter((f) => !existingNames.has(`${f.name}-${f.size}`));
      return [...prev, ...uniqueNew].slice(0, 5);
    });
    setErrorMessage('');
  };

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    appendAttachedFiles(files);
    setUploadMenuOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveFile = (idx) => {
    if (loading) return;
    setAttachedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGoogleDriveClick = async () => {
    setUploadMenuOpen(false);
    if (driveConnecting) return;
    setErrorMessage('');
    setDriveConnecting(true);
    try {
      const token = await requestDriveAccessToken();
      setDriveAccessToken(token);
      setDriveModalOpen(true);
    } catch (err) {
      setErrorMessage(err?.message || 'Không thể kết nối Google Drive.');
    } finally {
      setDriveConnecting(false);
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!canSend) return;
    setErrorMessage('');
    setLoading(true);
    const startedAt = Date.now();
    const waitMinDuration = async () => {
      const remaining = 2000 - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }
    };
    try {
      const res = await flashcardApi.smartAssistGenerate({
        prompt: prompt.trim(),
        modelTier: selectedModel,
        title,
        termLang,
        defLang,
        existingTerms,
        selectedCards,
        files: attachedFiles,
      });
      await waitMinDuration();
      const generated = res?.data?.cards || [];
      if (generated.length === 0) {
        setErrorMessage('Đã xảy ra lỗi khi tạo thẻ. Hãy thử nhập nội dung khác hoặc tự tạo thẻ thủ công.');
        return;
      }
      onGeneratedCards?.(generated, {
        detectedTermLang: res?.data?.detectedTermLang || '',
        detectedDefLang: res?.data?.detectedDefLang || '',
      });
      setPrompt('');
      setAttachedFiles([]);
    } catch (err) {
      await waitMinDuration();
      setErrorMessage(
        extractApiErrorMessage(
          err,
          'Đã xảy ra lỗi khi tạo thẻ. Hãy thử nhập nội dung khác hoặc tự tạo thẻ thủ công.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const showTopBanner = loading || Boolean(errorMessage);

  return (
    <div
      data-no-drag="true"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(770px,calc(100vw-2rem))]"
    >
      {/* Top Status / Error Banner nested seamlessly behind the rounded top corners of the white chat card (equal 49px vertical height) */}
      {loading && (
        <div className="min-h-[49px] px-5 pt-[7px] pb-[15px] rounded-t-[14px] bg-[#DFE3FF] dark:bg-[#2E3468] flex items-center gap-2">
          <WorkingSparklesIcon className="w-[27px] h-[27px] shrink-0" />
          <span className="text-[14px] font-bold text-[#282E3E] dark:text-white select-none leading-snug">
            Đang xử lý
            <span className="inline-block w-[18px] text-left">{'.'.repeat(dotCount)}</span>
          </span>
        </div>
      )}

      {!loading && errorMessage && (
        <div className="min-h-[49px] px-5 pt-[11px] pb-[19px] rounded-t-[14px] bg-[#FFE7DC] dark:bg-[#4A2525]">
          <p className="text-[14px] font-bold text-[#B00020] dark:text-rose-300 leading-snug">
            {errorMessage}
          </p>
        </div>
      )}

      {/* Main White Chat Card (sits slightly overlapping the banner bottom so top corners stay cleanly rounded) */}
      <form
        onSubmit={handleSubmit}
        className={`relative z-10 rounded-[14px] bg-white dark:bg-[#1A1C3D] border-2 border-[#E2E6F0] dark:border-[#2E3856] shadow-[0_12px_40px_rgba(30,38,60,0.14)] px-5 pb-3.5 ${
          showTopBanner ? '-mt-[10px]' : ''
        } ${attachedFiles.length > 0 ? 'pt-4' : 'pt-[21px]'}`}
      >
        {/* Attached Files Square Cards ABOVE the prompt textbox (h-93px, hover effect) */}
        {attachedFiles.length > 0 && (
          <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
            {attachedFiles.map((file, idx) => (
              <div
                key={`${file.name}-${idx}`}
                className="relative w-[112px] h-[93px] p-2.5 rounded-[12px] bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#24264A] dark:hover:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3A466B] flex flex-col justify-between transition-colors cursor-default"
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="text-[12.5px] font-bold uppercase tracking-wide text-[#586380] dark:text-[#CBD5E1]">
                    {getFileExtBadge(file.name)}
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleRemoveFile(idx)}
                    aria-label={`Xóa tệp ${file.name}`}
                    className="w-[22px] h-[22px] rounded-full bg-[#586380] hover:bg-[#282E3E] disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0"
                  >
                    <X className="w-[13px] h-[13px]" strokeWidth={2.6} />
                  </button>
                </div>
                <p
                  title={file.name}
                  className="text-[12px] font-medium text-[#586380] dark:text-[#A8B1D1] leading-snug line-clamp-2 break-words"
                >
                  {file.name}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Top Row: Prompt input + Close button */}
        <div className="flex items-start gap-3">
          <textarea
            ref={textareaRef}
            rows={1}
            disabled={loading}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (errorMessage) setErrorMessage('');
            }}
            onKeyDown={handleKeyDown}
            placeholder="Nhập yêu cầu, dán ghi chú hoặc tải tài liệu lên."
            className="flex-1 min-h-[26px] max-h-[110px] resize-none bg-transparent text-[15.5px] font-normal text-[#282E3E] dark:text-white placeholder:font-normal placeholder:text-[#7E87A3] dark:placeholder:text-[#7E87A3] outline-none leading-relaxed disabled:opacity-75"
          />

          <button
            type="button"
            onClick={onClose}
            title="Đóng Trợ lý thông minh"
            aria-label="Đóng Trợ lý thông minh"
            className="w-7 h-7 -mt-0.5 -mr-1 rounded-full flex items-center justify-center text-[#586380] hover:text-[#282E3E] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:text-white dark:hover:bg-[#2E3856] transition-colors shrink-0"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
          </button>
        </div>

        {/* Bottom Controls Row */}
        <div
          className={`${
            attachedFiles.length > 0 ? 'mt-5' : 'mt-[37px]'
          } flex items-center justify-between gap-3`}
        >
          {/* Left: "+" Upload Menu Trigger + "Hỗ trợ bởi AI" pill */}
          <div className="flex items-center gap-2.5">
            <div className="relative" ref={uploadMenuRef}>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.txt,.md,image/*"
                onChange={handleFilesSelected}
                className="hidden"
              />

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setModelMenuOpen(false);
                  setUploadMenuOpen((p) => !p);
                }}
                title="Đính kèm tài liệu"
                aria-label="Đính kèm tài liệu"
                aria-expanded={uploadMenuOpen}
                className={`w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors disabled:opacity-50 ${
                  uploadMenuOpen
                    ? 'bg-[#DFE3FF] text-[#4255FF] dark:bg-[#3A466B] dark:text-white'
                    : 'bg-[#EDEFFF] hover:bg-[#DFE3FF] text-[#4255FF] dark:bg-[#2B2E5E] dark:hover:bg-[#3A466B] dark:text-[#9AA7FF]'
                }`}
              >
                <Plus className="w-[20px] h-[20px]" strokeWidth={2.4} />
              </button>

              {/* Upload Options Popover (full-width edge-to-edge hover) */}
              {uploadMenuOpen && (
                <div className="absolute left-0 bottom-full mb-2.5 w-[212px] rounded-[14px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(30,38,60,0.16)] py-2 overflow-hidden z-50">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-[14px] font-bold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                  >
                    <Paperclip className="w-[18px] h-[18px] text-[#586380] dark:text-[#A8B1D1] shrink-0" strokeWidth={2.2} />
                    <span>Tải tệp lên</span>
                  </button>

                  <button
                    type="button"
                    disabled={driveConnecting}
                    onClick={handleGoogleDriveClick}
                    className="w-full px-4 py-2.5 flex items-center gap-3 text-[14px] font-bold text-[#586380] hover:bg-[#EDEFF4] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:bg-[#2E3856] dark:hover:text-white disabled:opacity-60 transition-colors"
                  >
                    <GoogleDriveIcon className="w-[18px] h-[18px] shrink-0" />
                    <span>{driveConnecting ? 'Đang kết nối...' : 'Google Drive'}</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAiNoticeOpen(true)}
              className="inline-flex items-center gap-1.5 h-[40px] px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#24264A] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors cursor-pointer"
            >
              <Info className="w-[16px] h-[16px] text-[#586380] dark:text-[#A8B1D1]" strokeWidth={2.2} />
              <span>Hỗ trợ bởi AI</span>
            </button>
          </div>

          {/* Right: Model Picker Dropdown + Send Arrow Button */}
          <div className="flex items-center gap-2">
            <div className="relative" ref={modelMenuRef}>
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setUploadMenuOpen(false);
                  setModelMenuOpen((p) => !p);
                }}
                title="Chọn chế độ mô hình AI"
                aria-label="Chọn chế độ mô hình AI"
                aria-expanded={modelMenuOpen}
                className={`w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors disabled:opacity-50 ${
                  modelMenuOpen
                    ? 'bg-[#EDEFF4] text-[#282E3E] dark:bg-[#3A466B] dark:text-white'
                    : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#24264A] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#CBD5E1]'
                }`}
              >
                <Gauge className="w-[19px] h-[19px]" strokeWidth={2.1} />
              </button>

              {/* Model Picker Popover (full-width edge-to-edge hover) */}
              {modelMenuOpen && (
                <div className="absolute right-0 bottom-full mb-2.5 w-[310px] rounded-[14px] bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(30,38,60,0.16)] py-2 overflow-hidden z-50">
                  {MODEL_OPTIONS.map((opt) => {
                    const isSelected = selectedModel === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedModel(opt.id);
                          setModelMenuOpen(false);
                        }}
                        className="w-full px-5 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-[14.5px] font-bold leading-snug ${
                              isSelected
                                ? 'text-[#282E3E] dark:text-white'
                                : 'text-[#586380] dark:text-[#CBD5E1]'
                            }`}
                          >
                            {opt.label}
                          </p>
                          {opt.description && (
                            <p className="mt-1 text-[13px] font-normal text-[#586380] dark:text-[#9AA3B8] leading-snug">
                              {opt.description}
                            </p>
                          )}
                        </div>

                        {isSelected && (
                          <Check
                            className="w-[18px] h-[18px] text-[#586380] dark:text-[#CBD5E1] shrink-0"
                            strokeWidth={2.3}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!canSend}
              title="Tạo thẻ bằng AI"
              aria-label="Tạo thẻ bằng AI"
              className={`w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors ${
                canSend
                  ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white shadow-sm'
                  : 'bg-[#F6F7FB] dark:bg-[#24264A] text-[#C5CBD8] dark:text-[#4E5A80] cursor-not-allowed'
              }`}
            >
              <ArrowUp className="w-[19px] h-[19px]" strokeWidth={2.4} />
            </button>
          </div>
        </div>
      </form>
      {/* "Notice" Modal when clicking "Hỗ trợ bởi AI" (+12px each side = 754px, -5px height, rounded-2xl matching DeleteSetConfirmModal, +1 text size) */}
      {aiNoticeOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-no-drag="true"
            onClick={() => setAiNoticeOpen(false)}
            className={`${QUIZLET_POPUP_BACKDROP_CLASS} !z-[90] !bg-[#1A1D28]/70`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[754px] rounded-2xl bg-white dark:bg-[#1A1C3D] shadow-[0_24px_60px_rgba(15,23,42,0.34)] px-9 pt-[36px] pb-[42px] quizlet-popup-drop-in"
            >
              <button
                type="button"
                onClick={() => setAiNoticeOpen(false)}
                aria-label="Đóng thông báo"
                className="absolute top-5 right-5 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition-colors"
              >
                <X className="w-[18px] h-[18px]" strokeWidth={2.3} />
              </button>

              <h2 className="text-[28px] font-extrabold text-[#1A1D28] dark:text-white tracking-tight">
                Thông báo
              </h2>

              <p className="mt-4 text-[18px] leading-[1.6] font-normal text-[#282E3E] dark:text-[#E2E8F0]">
                Sản phẩm này được hỗ trợ bởi AI và có thể cung cấp nội dung không chính xác hoặc có vấn đề. Bạn có thể tìm thấy tài nguyên báo cáo nội dung cần xem xét tại{' '}
                <a
                  href="#help-center"
                  onClick={(e) => {
                    e.preventDefault();
                    setAiNoticeOpen(false);
                  }}
                  className="font-bold text-[#4255FF] hover:underline dark:text-[#8E9BFF]"
                >
                  Trung tâm trợ giúp
                </a>
                .
              </p>
            </div>
          </div>,
          document.body
        )}

      {/* Google Drive File Picker Modal */}
      <GoogleDrivePickerModal
        open={driveModalOpen}
        accessToken={driveAccessToken}
        maxSelect={Math.max(1, 5 - attachedFiles.length)}
        onClose={() => setDriveModalOpen(false)}
        onAttachFiles={appendAttachedFiles}
        onTokenRefresh={(newToken) => setDriveAccessToken(newToken)}
      />
    </div>
  );
}
