import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bold, Italic, Loader2, Underline, X } from 'lucide-react';
import { sanitizeCardRichHtml } from '../../utils/cardMediaHelper';

const HIGHLIGHT_OPTIONS = [
  {
    id: 'yellow',
    label: 'Vàng',
    dot: 'bg-[#FFCD1F] shadow-[0_2px_4px_rgba(255,205,31,0.35)]',
    execColor: '#FFF1D0',
    rgbMatch: 'rgb(255, 241, 208)',
  },
  {
    id: 'blue',
    label: 'Xanh dương',
    dot: 'bg-[#34A8F5] shadow-[0_2px_4px_rgba(52,168,245,0.35)]',
    execColor: '#B8E6FF',
    rgbMatch: 'rgb(184, 230, 255)',
  },
  {
    id: 'pink',
    label: 'Hồng',
    dot: 'bg-[#FA98F5] shadow-[0_2px_4px_rgba(250,152,245,0.38)]',
    execColor: '#FAD6FF',
    rgbMatch: 'rgb(250, 214, 255)',
  },
];

export default function EditFlashcardModal({
  open,
  card,
  initialTermHtml = '',
  initialDefHtml = '',
  saving = false,
  onClose,
  onSave,
}) {
  const termRef = useRef(null);
  const defRef = useRef(null);
  const lastCardRef = useRef(card);
  if (card) lastCardRef.current = card;
  const activeCard = card || lastCardRef.current;

  const [mounted, setMounted] = useState(Boolean(open && card));
  const [closing, setClosing] = useState(false);
  const [focusedField, setFocusedField] = useState('term');
  const [formatState, setFormatState] = useState({
    term: { bold: false, italic: false, underline: false, highlightId: null },
    definition: { bold: false, italic: false, underline: false, highlightId: null },
  });

  // Smooth mount/unmount so open drops in like Quizlet popups & close fades/slides out smoothly
  useEffect(() => {
    if (open && card) {
      setMounted(true);
      setClosing(false);
      return undefined;
    }
    if (mounted) {
      setClosing(true);
      const t = setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, 220);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [open, card, mounted]);

  // Populate contentEditable fields when modal opens
  useEffect(() => {
    if (!open || !card) return;
    setFocusedField('term');
    requestAnimationFrame(() => {
      if (termRef.current) {
        const cleanTermHtml = sanitizeCardRichHtml(initialTermHtml);
        if (cleanTermHtml) termRef.current.innerHTML = cleanTermHtml;
        else termRef.current.textContent = card.term || '';
      }
      if (defRef.current) {
        const cleanDefHtml = sanitizeCardRichHtml(initialDefHtml);
        if (cleanDefHtml) defRef.current.innerHTML = cleanDefHtml;
        else defRef.current.textContent = card.definition || '';
      }
      termRef.current?.focus();
    });
  }, [open, card, initialTermHtml, initialDefHtml]);

  // Close on Escape
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, saving, onClose]);

  const refreshSelectionState = useCallback((field) => {
    const targetField = field || focusedField;
    const activeEl = targetField === 'definition' ? defRef.current : termRef.current;
    if (!activeEl) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !activeEl.contains(sel.anchorNode)) return;

    const hasInlineBold = () => {
      let cur =
        sel.anchorNode?.nodeType === Node.TEXT_NODE
          ? sel.anchorNode.parentElement
          : sel.anchorNode;
      while (cur && cur !== activeEl) {
        const tag = cur.tagName;
        const fw = cur.style?.fontWeight;
        if (tag === 'B' || tag === 'STRONG' || fw === 'bold' || Number(fw) >= 700) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    };

    try {
      const bold = hasInlineBold();
      const italic = document.queryCommandState('italic');
      const underline = document.queryCommandState('underline');
      const rawBg = (
        document.queryCommandValue('hiliteColor') ||
        document.queryCommandValue('backColor') ||
        ''
      ).toLowerCase();
      const matchedHl = HIGHLIGHT_OPTIONS.find(
        (h) => rawBg === h.rgbMatch || rawBg === h.execColor.toLowerCase()
      );
      setFormatState((prev) => ({
        ...prev,
        [targetField]: {
          bold,
          italic,
          underline,
          highlightId: matchedHl?.id || null,
        },
      }));
    } catch {
      // Ignore queryCommandState errors
    }
  }, [focusedField]);

  useEffect(() => {
    if (!open) return undefined;
    const onSelectionChange = () => refreshSelectionState();
    document.addEventListener('selectionchange', onSelectionChange);
    return () => document.removeEventListener('selectionchange', onSelectionChange);
  }, [open, refreshSelectionState]);

  const applyCommand = (field, cmd) => {
    const el = field === 'definition' ? defRef.current : termRef.current;
    if (!el) return;
    setFocusedField(field);
    if (document.activeElement !== el) el.focus();
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(cmd, false, null);
    refreshSelectionState(field);
  };

  const applyHighlight = (field, hlOption) => {
    const el = field === 'definition' ? defRef.current : termRef.current;
    if (!el) return;
    setFocusedField(field);
    if (document.activeElement !== el) el.focus();
    const shouldClear = formatState[field]?.highlightId === hlOption.id;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('hiliteColor', false, shouldClear ? 'transparent' : hlOption.execColor);
    refreshSelectionState(field);
  };

  const handleSaveClick = () => {
    if (!card || saving) return;
    const termText = termRef.current
      ? termRef.current.innerText.replace(/\r\n/g, '\n').trim()
      : card.term || '';
    const defText = defRef.current
      ? defRef.current.innerText.replace(/\r\n/g, '\n').trim()
      : card.definition || '';
    const termHtml = termRef.current ? sanitizeCardRichHtml(termRef.current.innerHTML) : '';
    const defHtml = defRef.current ? sanitizeCardRichHtml(defRef.current.innerHTML) : '';

    onSave?.({
      card,
      term: termText,
      definition: defText,
      termHtml,
      defHtml,
    });
  };

  if (!mounted || !activeCard || typeof document === 'undefined') return null;

  const renderFieldBlock = (field, refObj, placeholder) => {
    const st = formatState[field] || {};
    const isFocused = focusedField === field;
    return (
      <div className="space-y-3">
        {/* Formatting Toolbar — exact CRUD button & dot sizes from CardEditorRow */}
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => applyCommand(field, 'bold')}
            title="In đậm (Ctrl + B)"
            aria-label="In đậm"
            className={`w-[26px] h-[26px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
              st.bold
                ? 'bg-[#D9DDE8] dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#EDEFF4] dark:hover:bg-[#3A466B]'
            }`}
          >
            <Bold className="w-[16px] h-[16px]" strokeWidth={3.2} />
          </button>
          <button
            type="button"
            onClick={() => applyCommand(field, 'italic')}
            title="In nghiêng (Ctrl + I)"
            aria-label="In nghiêng"
            className={`w-[26px] h-[26px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
              st.italic
                ? 'bg-[#D9DDE8] dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#EDEFF4] dark:hover:bg-[#3A466B]'
            }`}
          >
            <Italic className="w-[16px] h-[16px]" strokeWidth={2.9} />
          </button>
          <button
            type="button"
            onClick={() => applyCommand(field, 'underline')}
            title="Gạch chân (Ctrl + U)"
            aria-label="Gạch chân"
            className={`w-[26px] h-[26px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer ${
              st.underline
                ? 'bg-[#D9DDE8] dark:bg-[#3A466B] text-[#282E3E] dark:text-white'
                : 'text-[#586380] dark:text-[#C4CCE8] hover:bg-[#EDEFF4] dark:hover:bg-[#3A466B]'
            }`}
          >
            <Underline className="w-[16px] h-[16px]" strokeWidth={2.9} />
          </button>

          {/* 3 Highlight Color Dots (exact 20px outer size, concentric inner ring on hover/active) */}
          <div className="flex items-center gap-2.5 pl-1.5">
            {HIGHLIGHT_OPTIONS.map((hl) => {
              const selected = st.highlightId === hl.id;
              return (
                <button
                  key={hl.id}
                  type="button"
                  onClick={() => applyHighlight(field, hl)}
                  title={`Tô sáng màu ${hl.label}`}
                  aria-label={`Tô sáng màu ${hl.label}`}
                  className={`group/dot relative w-[20px] h-[20px] rounded-full ${hl.dot} flex items-center justify-center transition-transform cursor-pointer`}
                >
                  <span
                    className={`w-[15px] h-[15px] rounded-full border-[2px] transition-colors duration-150 ${
                      selected
                        ? 'border-white dark:border-[#202140]'
                        : 'border-transparent group-hover/dot:border-white dark:group-hover/dot:border-[#202140]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Underline Field */}
        <div
          ref={refObj}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={placeholder}
          data-placeholder={placeholder}
          onFocus={() => {
            setFocusedField(field);
            refreshSelectionState(field);
          }}
          onBlur={() => setFocusedField((f) => (f === field ? null : f))}
          onKeyUp={() => refreshSelectionState(field)}
          onMouseUp={() => refreshSelectionState(field)}
          className={`w-full min-h-[37px] pt-1 text-[16px] text-[#282E3E] dark:text-white leading-snug outline-none break-words whitespace-pre-wrap transition-colors [&_b]:font-extrabold [&_strong]:font-extrabold ${
            isFocused
              ? 'pb-[6px] border-b-[3px] border-[#FFCD1F]'
              : 'pb-[7px] border-b-[2px] border-[#282E3E] dark:border-[#939BB4]'
          }`}
        />
      </div>
    );
  };

  return createPortal(
    <div
      style={{ backgroundColor: 'rgba(40, 46, 62, 0.58)' }}
      className={`fixed inset-0 z-[220] flex items-center justify-center p-4 transition-opacity duration-200 ${
        closing ? 'opacity-0 pointer-events-none' : 'quizlet-popup-backdrop'
      }`}
      onClick={() => {
        if (!saving) onClose?.();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sửa thẻ"
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[772px] rounded-[20px] bg-white dark:bg-[#202140] shadow-[0_20px_60px_rgba(15,23,42,0.34)] px-[27px] sm:px-[35px] pt-[56px] pb-[32px] transition-all duration-200 ${
          closing
            ? 'opacity-0 -translate-y-4 scale-[0.98]'
            : 'quizlet-popup-drop-in'
        }`}
      >
        {/* Top-right Close (X) */}
        <button
          type="button"
          disabled={saving}
          onClick={() => onClose?.()}
          aria-label="Đóng"
          className="absolute top-5 right-5 w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-[#C4CBE0] flex items-center justify-center transition cursor-pointer disabled:opacity-50"
        >
          <X className="w-5 h-5" strokeWidth={2.2} />
        </button>

        {/* Title */}
        <h2 className="font-hurme text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white mb-6">
          Sửa
        </h2>

        {/* Term & Definition Rich Fields */}
        <div className="space-y-9">
          {renderFieldBlock('term', termRef, 'Nhập thuật ngữ')}
          {renderFieldBlock('definition', defRef, 'Nhập định nghĩa')}
        </div>

        {/* Bottom-right Action Buttons */}
        <div className="mt-12 flex items-center justify-end gap-7">
          <button
            type="button"
            disabled={saving}
            onClick={() => onClose?.()}
            className="px-4 py-2 rounded-lg text-[14.5px] font-bold text-[#4255FF] hover:bg-[#EDEFFF] dark:text-[#8E9BFF] dark:hover:bg-[#2E3856] transition cursor-pointer disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveClick}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[14.5px] font-bold text-[#4255FF] hover:bg-[#EDEFFF] dark:text-[#8E9BFF] dark:hover:bg-[#2E3856] transition cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Lưu</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
