import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Loader2,
  Search,
} from 'lucide-react';
import mediaApi from '../../api/mediaApi';
import { extractApiErrorMessage } from '../../utils/userHelpers';

const PAGE_SIZE = 4;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

export default function InlineCardImagePicker({
  side = 'definition',
  card,
  onSelectImage,
  onClose,
}) {
  const fileInputRef = useRef(null);

  const initialQuery =
    side === 'term'
      ? card?.term || card?.definition || ''
      : card?.definition || card?.term || '';

  const [query, setQuery] = useState(initialQuery);
  const [searchFocused, setSearchFocused] = useState(false);
  const [remoteItems, setRemoteItems] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [pageIdx, setPageIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [reportNotified, setReportNotified] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Sync query when switching between Term and Definition image picker
  useEffect(() => {
    const nextQuery =
      side === 'term'
        ? card?.term || card?.definition || ''
        : card?.definition || card?.term || '';
    setQuery(nextQuery);
    setPageIdx(0);
    setErrorMsg('');
    setReportNotified(false);
  }, [side]);

  const runStockSearch = useCallback(async (searchText) => {
    const q = (searchText || '').trim();
    setPageIdx(0);
    setErrorMsg('');
    if (!q) {
      setRemoteItems([]);
      setHasSearched(false);
      return;
    }
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await mediaApi.searchStockImages(q, 16);
      setRemoteItems(res?.data?.items || []);
    } catch {
      setRemoteItems([]);
    } finally {
      setSearching(false);
    }
  }, []);

  // Auto-search stock images on open or when switching side if card already has text
  useEffect(() => {
    if (initialQuery.trim()) {
      runStockSearch(initialQuery);
    } else {
      setRemoteItems([]);
      setHasSearched(false);
    }
  }, [side]);

  const pages = useMemo(() => {
    const chunks = [];
    for (let i = 0; i < remoteItems.length; i += PAGE_SIZE) {
      chunks.push(remoteItems.slice(i, i + PAGE_SIZE));
    }
    return chunks;
  }, [remoteItems]);

  const maxPage = Math.max(0, pages.length - 1);

  const handleSearchSubmit = (e) => {
    e?.preventDefault();
    runStockSearch(query);
  };

  const handleUploadFile = async (file) => {
    if (!file) return;
    setErrorMsg('');
    if (!ALLOWED_UPLOAD_TYPES.includes(file.type)) {
      setErrorMsg('Chỉ hỗ trợ ảnh JPG, PNG, WEBP hoặc GIF.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('Ảnh tải lên tối đa 5MB.');
      return;
    }

    setUploading(true);
    try {
      const res = await mediaApi.uploadCardImage(file);
      if (res?.data?.url) {
        onSelectImage(res.data.url, side);
        onClose();
      }
    } catch (err) {
      setErrorMsg(extractApiErrorMessage(err, 'Tải ảnh lên thất bại.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const showCarousel = searching || hasSearched;

  return (
    <div
      data-no-drag="true"
      onClick={(e) => e.stopPropagation()}
      className={`px-5 pt-[13px] ${
        showCarousel ? 'pb-[33px]' : 'pb-[18px]'
      } border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] rounded-b-2xl`}
    >
      {/* Hidden File Input for direct "Tải ảnh lên" pill */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleUploadFile(e.target.files?.[0])}
      />

      {/* Title */}
      <p className="mb-[14px] text-[15px] font-bold text-[#282E3E] dark:text-white">
        {side === 'term' ? 'Thêm hình ảnh thuật ngữ' : 'Thêm hình ảnh định nghĩa'}
      </p>

      {/* Search Bar + "hoặc" + Blue "Tải ảnh lên" Pill (expands full-width to the right when focused) */}
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0 transition-all duration-200">
          <input
            type="text"
            value={query}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            onChange={(e) => {
              setQuery(e.target.value);
              setPageIdx(0);
            }}
            placeholder="Tìm kiếm hình ảnh"
            className="w-full h-[55px] pl-4 pr-11 rounded-[8px] bg-[#F6F7FB] focus:bg-white dark:bg-[#171836] border-2 border-transparent focus:border-[#94A1FF] text-[15px] font-bold text-[#1A1D28] dark:text-white placeholder:font-bold placeholder:text-[#939BB4] outline-none transition-all"
          />
          <button
            type="submit"
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Tìm kiếm hình ảnh"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#282E3E] hover:text-[#4255FF] dark:text-[#C4CCE8] transition-colors"
          >
            {searching ? (
              <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
            ) : (
              <Search className="w-5 h-5" strokeWidth={2} />
            )}
          </button>
        </form>

        {!searchFocused && (
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-[13.5px] font-medium text-[#586380] dark:text-[#A8B1D1]">
              hoặc
            </span>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="h-[42px] px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] disabled:opacity-60 text-white text-[13.5px] font-bold whitespace-nowrap transition-colors inline-flex items-center gap-2"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang tải...</span>
                </>
              ) : (
                <span>Tải ảnh lên</span>
              )}
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <p className="mb-3 text-xs font-semibold text-rose-600 dark:text-rose-400">
          {errorMsg}
        </p>
      )}

      {/* Smooth Sliding 4-Item Image Carousel — only shown when searching or after a search */}
      {showCarousel && (
        <>
          <div className="relative flex items-center pt-1">
            <div className="w-[44px] sm:w-[91px] shrink-0 flex items-center justify-center">
              <button
                type="button"
                disabled={searching || pageIdx <= 0}
                onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
                aria-label="Ảnh trước"
                className="w-8 h-8 -translate-x-[7px] rounded-full flex items-center justify-center transition-all duration-200 bg-[#F6F7FB] dark:bg-[#2E3856] text-[#B8BFD4] enabled:bg-[#4255FF] enabled:text-white enabled:hover:bg-[#3545E0] enabled:hover:scale-105 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>

            <div className="flex-1 min-w-0 overflow-hidden">
              {searching ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-[18px]">
                  {[0, 1, 2, 3].map((slot) => (
                    <div
                      key={slot}
                      className="h-[142px] sm:h-[157px] rounded-none bg-[#F1F3F9] dark:bg-[#171836] animate-pulse"
                    />
                  ))}
                </div>
              ) : pages.length > 0 ? (
                <div
                  className="flex transition-transform duration-300 ease-out will-change-transform"
                  style={{ transform: `translateX(-${pageIdx * 100}%)` }}
                >
                  {pages.map((pageItems, pIdx) => (
                    <div
                      key={pIdx}
                      className="w-full shrink-0 grid grid-cols-2 sm:grid-cols-4 gap-[18px]"
                    >
                      {pageItems.map((item) => (
                        <button
                          key={item.id || item.imageUrl}
                          type="button"
                          onClick={() => {
                            onSelectImage(item.imageUrl, side);
                            onClose();
                          }}
                          className="relative h-[142px] sm:h-[157px] rounded-none overflow-hidden bg-[#F8F9FC] dark:bg-[#171836] cursor-pointer"
                        >
                          <img
                            src={item.previewUrl || item.imageUrl}
                            alt={item.title || item.attribution || 'Hình ảnh minh họa'}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-[142px] sm:h-[157px] rounded-none bg-[#F8F9FC] dark:bg-[#171836] flex items-center justify-center px-4 text-center">
                  <p className="text-[13px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Không tìm thấy hình ảnh phù hợp cho &ldquo;{query.trim()}&rdquo;. Thử từ khóa khác hoặc tải ảnh lên.
                  </p>
                </div>
              )}
            </div>

            <div className="w-[44px] sm:w-[91px] shrink-0 flex items-center justify-center">
              <button
                type="button"
                disabled={searching || pageIdx >= maxPage}
                onClick={() => setPageIdx((p) => Math.min(maxPage, p + 1))}
                aria-label="Ảnh tiếp theo"
                className="w-8 h-8 translate-x-[7px] rounded-full flex items-center justify-center transition-all duration-200 bg-[#F6F7FB] dark:bg-[#2E3856] text-[#B8BFD4] enabled:bg-[#4255FF] enabled:text-white enabled:hover:bg-[#3545E0] enabled:hover:scale-105 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Report Image link: only when images are displayed */}
          {pages.length > 0 && (
            <div className="mt-[14px] pl-[21px]">
              <button
                type="button"
                onClick={() => setReportNotified(true)}
                className="text-[13px] font-bold text-[#4255FF] hover:underline dark:text-[#8E9BFF]"
              >
                {reportNotified ? 'Đã ghi nhận báo cáo hình ảnh' : 'Báo cáo hình ảnh'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Close button */}
      <div className={`${showCarousel ? 'mt-[28px]' : 'mt-[21px]'} flex justify-end pr-[19px]`}>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:text-[#282E3E] dark:hover:text-white transition-colors"
        >
          <ChevronUp className="w-4 h-4 stroke-[2.4]" />
          <span>Đóng</span>
        </button>
      </div>
    </div>
  );
}
