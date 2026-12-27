import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { parseBulkCardsText } from '../../utils/bulkCardParser';

function QuizletRadio({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={onChange}
      className="w-[16px] h-[16px] rounded-full border-[1.75px] border-[#282E3E] dark:border-[#CBD5E1] bg-white dark:bg-[#171836] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
    >
      {checked && (
        <span className="w-[8px] h-[8px] rounded-full bg-[#1A1D28] dark:bg-white block" />
      )}
    </button>
  );
}

export default function BulkImportModal({ open, onClose, onImportCards }) {
  const [rendered, setRendered] = useState(open);
  const [visible, setVisible] = useState(false);
  const closeTimerRef = useRef(null);

  const [rawText, setRawText] = useState('');
  const [termMode, setTermMode] = useState('tab'); // 'tab' | 'comma' | 'custom'
  const [customTermDelim, setCustomTermDelim] = useState('');
  const [prevTermSep, setPrevTermSep] = useState('\t');
  const [termCustomFocused, setTermCustomFocused] = useState(false);
  const [cardMode, setCardMode] = useState('newline'); // 'newline' | 'semicolon' | 'custom'
  const [customCardDelim, setCustomCardDelim] = useState('');
  const [prevCardSep, setPrevCardSep] = useState('\n');
  const [cardCustomFocused, setCardCustomFocused] = useState(false);

  // Smooth slide-down on open & slide-up on close
  useEffect(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (open) {
      setRendered(true);
      let raf2 = null;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    closeTimerRef.current = setTimeout(() => {
      setRendered(false);
    }, 300);

    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [open]);

  useEffect(() => {
    if (!rendered) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [rendered, onClose]);

  const termDelimiter = useMemo(() => {
    if (termMode === 'tab') return '\t';
    if (termMode === 'comma') return ',';
    return customTermDelim || '\t';
  }, [termMode, customTermDelim]);

  const cardDelimiter = useMemo(() => {
    if (cardMode === 'newline') return '\n';
    if (cardMode === 'semicolon') return ';';
    if (customCardDelim === '\\n\\n') return '\n\n';
    return customCardDelim || '\n';
  }, [cardMode, customCardDelim]);

  // Dynamic placeholder adapting to selected delimiter options; keeps previous delimiter when Custom is empty
  const dynamicPlaceholder = useMemo(() => {
    const tSep =
      termMode === 'tab'
        ? '\t'
        : termMode === 'comma'
          ? ','
          : customTermDelim || prevTermSep;
    const cSep =
      cardMode === 'newline'
        ? '\n'
        : cardMode === 'semicolon'
          ? ';'
          : customCardDelim === '\\n\\n'
            ? '\n\n'
            : customCardDelim || prevCardSep;
    return `Từ 1${tSep}Định nghĩa 1${cSep}Từ 2${tSep}Định nghĩa 2${cSep}Từ 3${tSep}Định nghĩa 3`;
  }, [termMode, customTermDelim, prevTermSep, cardMode, customCardDelim, prevCardSep]);

  const parsedCards = useMemo(
    () =>
      parseBulkCardsText(rawText, {
        termDelimiter,
        cardDelimiter,
        stripNumbering: false,
      }),
    [rawText, termDelimiter, cardDelimiter]
  );

  if (!rendered) return null;

  const isCustomActive = termMode === 'custom' || cardMode === 'custom';

  const handleConfirm = () => {
    if (parsedCards.length === 0) return;
    onImportCards(parsedCards, { replaceExisting: false });
    setRawText('');
    onClose();
  };

  return (
    <div
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translate3d(0, 0, 0)' : 'translate3d(0, -100%, 0)',
        transition: visible
          ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out'
          : 'transform 280ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease-in',
      }}
      className="fixed inset-0 z-50 bg-white dark:bg-[#0A082D] overflow-y-auto will-change-transform"
    >
      <style>{`
        @keyframes importSkeletonShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>

      {/* Top-right corner close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng"
        className="fixed top-4 right-5 z-20 w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#282E3E] dark:text-[#A8B1D1] flex items-center justify-center shrink-0 transition"
      >
        <X className="w-[19px] h-[19px]" strokeWidth={2.1} />
      </button>

      <div className="min-h-full flex flex-col">
        {/* Main Content (single page scrollbar) */}
        <div className="flex-1 px-6 sm:px-10 pt-5 pb-14">
          <div className="max-w-[1260px] mx-auto">
            {/* Top Header */}
            <div className="mb-3 pr-12">
              <p className="leading-snug pt-[15px]">
                <span className="text-[14.5px] font-semibold text-[#1A1D28] dark:text-white">
                  Nhập dữ liệu của bạn.
                </span>{' '}
                <span className="text-[13.5px] font-normal text-[#1A1D28] dark:text-[#E2E8F0]">
                  Sao chép và dán dữ liệu của bạn vào đây (từ Word, Excel, Google Docs, v.v.)
                </span>
              </p>
            </div>

            {/* Large Paste Textarea (no rounded corners, outward thicker blue focus border, -1px bottom gap = 29px) */}
            <div className="mb-[29px]">
              <textarea
                autoFocus
                rows={7}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                style={{ tabSize: 8 }}
                placeholder={dynamicPlaceholder}
                className="w-full min-h-[197px] rounded-none bg-white dark:bg-[#171836] border-2 border-[#303545] focus:border-[#4255FF] focus:ring-[2px] focus:ring-[#4255FF] dark:border-[#3A466B] dark:focus:border-[#4255FF] px-4 py-4 text-[15px] font-normal leading-[1.7] text-[#1A1D28] dark:text-white placeholder:text-[#667085] dark:placeholder:text-[#8E97B3] outline-none resize-y transition-all"
              />
            </div>

            {/* Delimiters (Quizlet 2-column radio layout, -4px col gap = 36px, +2px row gap = 16px, -8px below = 20px) */}
            <div className="flex flex-wrap items-start gap-x-[36px] gap-y-6 mb-[20px]">
              {/* Left column: Between term & definition */}
              <div className="min-w-[240px] space-y-[16px]">
                <p className="text-[14.5px] font-extrabold text-[#1A1D28] dark:text-white">
                  Giữa thuật ngữ và định nghĩa
                </p>

                <div
                  onClick={() => {
                    setTermMode('tab');
                    setPrevTermSep('\t');
                  }}
                  className="flex items-center gap-3 text-[14.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] cursor-pointer select-none"
                >
                  <QuizletRadio
                    checked={termMode === 'tab'}
                    onChange={() => {
                      setTermMode('tab');
                      setPrevTermSep('\t');
                    }}
                    ariaLabel="Tab"
                  />
                  <span>Tab</span>
                </div>

                <div
                  onClick={() => {
                    setTermMode('comma');
                    setPrevTermSep(',');
                  }}
                  className="flex items-center gap-3 text-[14.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] cursor-pointer select-none"
                >
                  <QuizletRadio
                    checked={termMode === 'comma'}
                    onChange={() => {
                      setTermMode('comma');
                      setPrevTermSep(',');
                    }}
                    ariaLabel="Phẩy"
                  />
                  <span>Phẩy</span>
                </div>

                <div className="flex items-center gap-3 pt-0.5">
                  <QuizletRadio
                    checked={termMode === 'custom'}
                    onChange={() => setTermMode('custom')}
                    ariaLabel="Tùy chỉnh giữa thuật ngữ và định nghĩa"
                  />
                  <div
                    className={`relative w-[210px] h-[54px] rounded-[8px] border-2 transition-all flex items-center ${
                      termMode === 'custom' && termCustomFocused
                        ? 'bg-white dark:bg-[#171836] border-[#94A1FF]'
                        : 'bg-[#F6F7FB] dark:bg-[#202140] border-transparent hover:border-[#D9DDE8] dark:hover:border-[#3A466B]'
                    }`}
                  >
                    {(termMode === 'custom' || customTermDelim) && (
                      <span className="pointer-events-none select-none absolute left-3.5 top-[4px] text-[11px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        Tùy chỉnh
                      </span>
                    )}
                    <input
                      type="text"
                      value={customTermDelim}
                      onFocus={() => {
                        setTermMode('custom');
                        setTermCustomFocused(true);
                      }}
                      onBlur={() => setTermCustomFocused(false)}
                      onChange={(e) => {
                        setTermMode('custom');
                        setCustomTermDelim(e.target.value);
                      }}
                      placeholder={termMode === 'custom' ? '-' : 'Tùy chỉnh'}
                      className={`w-full h-full px-3.5 bg-transparent text-[14.5px] font-semibold text-[#1A1D28] dark:text-white placeholder:text-[#7E87A3] dark:placeholder:text-[#A8B1D1] outline-none ${
                        termMode === 'custom' || customTermDelim ? 'pt-[22px] pb-[4px]' : ''
                      }`}
                    />
                  </div>
                </div>
              </div>

              {/* Right column: Between cards */}
              <div className="min-w-[240px] space-y-[16px]">
                <p className="text-[14.5px] font-extrabold text-[#1A1D28] dark:text-white">
                  Giữa các thẻ
                </p>

                <div
                  onClick={() => {
                    setCardMode('newline');
                    setPrevCardSep('\n');
                  }}
                  className="flex items-center gap-3 text-[14.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] cursor-pointer select-none"
                >
                  <QuizletRadio
                    checked={cardMode === 'newline'}
                    onChange={() => {
                      setCardMode('newline');
                      setPrevCardSep('\n');
                    }}
                    ariaLabel="Dòng mới"
                  />
                  <span>Dòng mới</span>
                </div>

                <div
                  onClick={() => {
                    setCardMode('semicolon');
                    setPrevCardSep(';');
                  }}
                  className="flex items-center gap-3 text-[14.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] cursor-pointer select-none"
                >
                  <QuizletRadio
                    checked={cardMode === 'semicolon'}
                    onChange={() => {
                      setCardMode('semicolon');
                      setPrevCardSep(';');
                    }}
                    ariaLabel="Chấm phẩy"
                  />
                  <span>Chấm phẩy</span>
                </div>

                <div className="flex items-center gap-3 pt-0.5">
                  <QuizletRadio
                    checked={cardMode === 'custom'}
                    onChange={() => setCardMode('custom')}
                    ariaLabel="Tùy chỉnh giữa các thẻ"
                  />
                  <div
                    className={`relative w-[210px] h-[54px] rounded-[8px] border-2 transition-all flex items-center ${
                      cardMode === 'custom' && cardCustomFocused
                        ? 'bg-white dark:bg-[#171836] border-[#94A1FF]'
                        : 'bg-[#F6F7FB] dark:bg-[#202140] border-transparent hover:border-[#D9DDE8] dark:hover:border-[#3A466B]'
                    }`}
                  >
                    {(cardMode === 'custom' || customCardDelim) && (
                      <span className="pointer-events-none select-none absolute left-3.5 top-[4px] text-[11px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        Tùy chỉnh
                      </span>
                    )}
                    <input
                      type="text"
                      value={customCardDelim}
                      onFocus={() => {
                        setCardMode('custom');
                        setCardCustomFocused(true);
                      }}
                      onBlur={() => setCardCustomFocused(false)}
                      onChange={(e) => {
                        setCardMode('custom');
                        setCustomCardDelim(e.target.value);
                      }}
                      placeholder={cardMode === 'custom' ? '\\n\\n' : 'Tùy chỉnh'}
                      className={`w-full h-full px-3.5 bg-transparent text-[14.5px] font-semibold text-[#1A1D28] dark:text-white placeholder:text-[#7E87A3] dark:placeholder:text-[#A8B1D1] outline-none ${
                        cardMode === 'custom' || customCardDelim ? 'pt-[22px] pb-[4px]' : ''
                      }`}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Preview Section */}
            <div>
              <div className="flex items-baseline gap-2.5">
                <h3 className="text-[18px] font-bold text-[#1A1D28] dark:text-white">
                  Xem trước
                </h3>
                <span className="text-[14px] font-normal text-[#586380] dark:text-[#A8B1D1]">
                  {parsedCards.length} thẻ
                </span>
              </div>

              {parsedCards.length === 0 ? (
                isCustomActive ? (
                  <div
                    style={{
                      backgroundImage:
                        'linear-gradient(90deg, #E2E5EE 0%, #F3F4F8 45%, #E2E5EE 100%)',
                      backgroundSize: '200% 100%',
                      animation: 'importSkeletonShimmer 1.5s ease-in-out infinite',
                    }}
                    className="mt-3 h-[96px] w-full rounded-[10px] dark:opacity-25"
                  />
                ) : (
                  <p className="mt-[10px] text-[15px] font-normal text-[#586380] dark:text-[#9AA3B8]">
                    Chưa có gì để xem trước.
                  </p>
                )
              ) : (
                <div className="mt-3 rounded-xl bg-[#F6F7FB] dark:bg-[#171836] p-3 space-y-3">
                  {parsedCards.slice(0, 100).map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-white dark:bg-[#202140] px-5 py-4 flex items-start gap-4 shadow-[0_1px_3px_rgba(40,46,62,0.04)]"
                    >
                      <span className="w-6 pt-3 text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] shrink-0">
                        {idx + 1}
                      </span>

                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-[21px]">
                        <div>
                          <div className="min-h-[48px] px-3.5 py-[11px] rounded-[8px] bg-[#F6F7FB] dark:bg-[#171836] flex flex-col justify-center text-[15px] font-semibold leading-[20.75px] text-[#939BB4] dark:text-[#7E87A3] whitespace-pre-wrap break-words">
                            {item.term || <span className="italic font-normal text-[#939BB4]">Trống</span>}
                          </div>
                          <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
                            Thuật ngữ
                          </p>
                        </div>

                        <div>
                          <div className="min-h-[48px] px-3.5 py-[11px] rounded-[8px] bg-[#F6F7FB] dark:bg-[#171836] flex flex-col justify-center text-[15px] font-semibold leading-[20.75px] text-[#939BB4] dark:text-[#7E87A3] whitespace-pre-wrap break-words">
                            {item.definition || <span className="italic font-normal text-[#939BB4]">Trống</span>}
                          </div>
                          <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#939BB4] dark:text-[#7E87A3]">
                            Định nghĩa
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                  {parsedCards.length > 100 && (
                    <p className="text-center py-2 text-xs font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      ...và {parsedCards.length - 100} thẻ khác sẽ được nhập.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Sticky Footer Bar */}
        <div className="sticky bottom-0 z-10 mt-auto bg-white dark:bg-[#0A082D] border-t border-[#EDEFF4] dark:border-[#2E3856] px-6 sm:px-10 py-4">
          <div className="max-w-[1260px] mx-auto flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="h-[40px] px-5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] transition"
            >
              Hủy nhập
            </button>
            <button
              type="button"
              disabled={parsedCards.length === 0}
              onClick={handleConfirm}
              className="h-[40px] px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] disabled:bg-[#F6F7FB] disabled:text-[#C5CBD8] dark:disabled:bg-[#202140] dark:disabled:text-[#586380] text-white text-[14px] font-bold transition"
            >
              Nhập
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
