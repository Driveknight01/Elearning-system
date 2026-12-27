import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Read-only AI-generated or AI-modified card awaiting user review (Accept or Discard),
 * supporting both "Mới" (New) and "Đã sửa đổi" (Modified) with "Xem bản gốc / Xem đề xuất" toggle (Images 1 & 2).
 */
export default function GeneratedCardReviewRow({
  card,
  displayNumber,
  mode = 'new', // 'new' | 'modified'
  originalCard = null,
  onAccept,
  onDiscard,
}) {
  const [viewingOriginal, setViewingOriginal] = useState(false);
  const [imagePreview, setImagePreview] = useState({
    open: false,
    expanded: false,
    fromTransform: 'translate3d(0, 0, 0) scale(0.18)',
  });
  const thumbImgRef = useRef(null);
  const previewCloseTimerRef = useRef(null);

  const closeImagePreview = useCallback(() => {
    setImagePreview((prev) => (prev.open ? { ...prev, expanded: false } : prev));
    if (previewCloseTimerRef.current) clearTimeout(previewCloseTimerRef.current);
    previewCloseTimerRef.current = setTimeout(() => {
      setImagePreview({
        open: false,
        expanded: false,
        fromTransform: 'translate3d(0, 0, 0) scale(0.18)',
      });
    }, 220);
  }, []);

  const openImagePreview = () => {
    if (previewCloseTimerRef.current) clearTimeout(previewCloseTimerRef.current);
    let fromTransform = 'translate3d(0, 0, 0) scale(0.18)';
    const imgEl = thumbImgRef.current;
    if (imgEl && typeof window !== 'undefined') {
      const rect = imgEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const targetWidth = Math.min(920, vw * 0.82);
      const dx = rect.left + rect.width / 2 - vw / 2;
      const dy = rect.top + rect.height / 2 - vh / 2;
      const scale = Math.max(0.1, Math.min(0.35, rect.width / targetWidth));
      fromTransform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0) scale(${scale.toFixed(3)})`;
    }
    setImagePreview({ open: true, expanded: false, fromTransform });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setImagePreview((prev) => (prev.open ? { ...prev, expanded: true } : prev));
      });
    });
  };

  useEffect(() => {
    if (!imagePreview.open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeImagePreview();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [imagePreview.open, closeImagePreview]);

  useEffect(() => () => {
    if (previewCloseTimerRef.current) clearTimeout(previewCloseTimerRef.current);
  }, []);

  const isModified = mode === 'modified' && Boolean(originalCard);
  const shownTerm = isModified && viewingOriginal ? originalCard.term : card.term;
  const shownDefinition = isModified && viewingOriginal ? originalCard.definition : card.definition;
  const shownImage =
    isModified && viewingOriginal
      ? originalCard.imageUrl
      : card.imageUrl || originalCard?.imageUrl || '';

  return (
    <div
      data-no-drag="true"
      className={`rounded-2xl bg-white dark:bg-[#202140] shadow-[0_0_24px_rgba(30,38,60,0.06),0_4px_14px_rgba(30,38,60,0.05)] transition-all ${
        isModified && viewingOriginal
          ? 'ring-[2px] ring-inset ring-[#4255FF]'
          : 'ring-[3px] ring-inset ring-[#FDE68A] dark:ring-[#FDE68A]/45'
      }`}
    >
      {/* Top Row: Number + "Mới" / "Đã sửa đổi" badge + "Xem bản gốc" toggle (left) + Discard X & Accept pill (right) */}
      <div className="px-5 h-[58px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-[14px] font-bold text-[#586380] dark:text-[#9AA3B8] min-w-[20px]">
            {displayNumber}
          </span>

          {isModified ? (
            <>
              <span className="px-2.5 py-0.5 rounded-full bg-[#D8F5E5] dark:bg-[#193D2D] text-[12px] font-bold text-[#115E3A] dark:text-[#7CE0B0]">
                Đã sửa đổi
              </span>
              <button
                type="button"
                onClick={() => setViewingOriginal((prev) => !prev)}
                className="ml-1 text-[13px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
              >
                {viewingOriginal ? 'Xem đề xuất' : 'Xem bản gốc'}
              </button>
            </>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-[#F3E2FF] dark:bg-[#3B2A5A] text-[12px] font-bold text-[#4A2574] dark:text-[#E5C6FF]">
              Mới
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDiscard}
            title="Bỏ thay đổi này"
            aria-label={`Bỏ thẻ gợi ý ${displayNumber}`}
            className="w-8 h-8 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#CBD5E1] flex items-center justify-center transition-colors"
          >
            <X className="w-[16px] h-[16px]" strokeWidth={2.3} />
          </button>

          <button
            type="button"
            onClick={onAccept}
            className="h-8 px-4 rounded-full bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#2E3468] dark:hover:bg-[#3A4280] text-[#4255FF] dark:text-[#9AA7FF] text-[13.5px] font-bold transition-colors"
          >
            Chấp nhận
          </button>
        </div>
      </div>

      {/* Read-Only Body: Term Box + Definition Box + Optional Image Thumbnail */}
      <div className="px-5 pt-1 pb-5 flex flex-col md:flex-row items-stretch md:items-start gap-[21px]">
        {/* Term (read-only) */}
        <div className="flex-1 min-w-0">
          <div
            className={`w-full px-3.5 py-[8px] rounded-[8px] bg-[#F6F7FB] dark:bg-[#171836] min-h-[48px] flex flex-col justify-center text-[15px] font-semibold leading-[20.75px] whitespace-pre-wrap break-words select-text ${
              isModified && viewingOriginal
                ? 'text-[#1A1D28] dark:text-white'
                : 'text-[#7E87A3] dark:text-[#9AA3B8]'
            }`}
          >
            {shownTerm}
          </div>
          <div className="mt-2 min-h-[18px]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
              Thuật ngữ
            </span>
          </div>
        </div>

        {/* Definition + Optional Image (read-only) */}
        <div className="flex-1 min-w-0 flex items-start gap-[28px]">
          <div className="flex-1 min-w-0">
            <div
              className={`w-full px-3.5 py-[8px] rounded-[8px] bg-[#F6F7FB] dark:bg-[#171836] min-h-[48px] flex flex-col justify-center text-[15px] font-semibold leading-[20.75px] whitespace-pre-wrap break-words select-text ${
                isModified && viewingOriginal
                  ? 'text-[#1A1D28] dark:text-white'
                  : 'text-[#7E87A3] dark:text-[#9AA3B8]'
              }`}
            >
              {shownDefinition}
            </div>
            <div className="mt-2 min-h-[18px]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
                Định nghĩa
              </span>
            </div>
          </div>

          {shownImage && (
            <div className="w-24 md:w-[82px] h-[62px] rounded-lg overflow-hidden bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shrink-0">
              <img
                ref={thumbImgRef}
                src={shownImage}
                alt={shownTerm || `Ảnh thẻ AI ${displayNumber}`}
                onClick={(e) => {
                  e.stopPropagation();
                  openImagePreview();
                }}
                className="w-full h-full object-cover cursor-zoom-in"
              />
            </div>
          )}
        </div>
      </div>

      {/* Smooth Zoom-from-Thumbnail Lightbox Preview */}
      {imagePreview.open &&
        shownImage &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            data-no-drag="true"
            onClick={closeImagePreview}
            className={`fixed inset-0 z-[95] bg-[#1A1D28]/65 flex items-center justify-center p-6 cursor-zoom-out transition-opacity duration-200 ${
              imagePreview.expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <img
              src={shownImage}
              alt={shownTerm || `Ảnh thẻ AI ${displayNumber}`}
              onClick={closeImagePreview}
              style={{
                transform: imagePreview.expanded
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : imagePreview.fromTransform,
                transition: 'transform 260ms cubic-bezier(0.2, 0.85, 0.25, 1)',
              }}
              className="max-w-[min(920px,82vw)] max-h-[76vh] bg-white object-contain shadow-[0_24px_64px_rgba(15,23,42,0.42)] select-none will-change-transform"
            />
          </div>,
          document.body
        )}
    </div>
  );
}
