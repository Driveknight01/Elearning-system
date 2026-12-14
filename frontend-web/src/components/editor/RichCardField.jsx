import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Lightweight contentEditable input supporting partial-selection Bold, Italic, Underline,
 * and Highlight while syncing clean plain text to `value` and rich markup to `htmlValue`.
 */
export default function RichCardField({
  value = '',
  htmlValue = '',
  placeholder = '',
  onChangeText,
  onChangeHtml,
  onFocus,
  onBlur,
  onKeyDown,
  fieldRef,
  className = '',
}) {
  const internalRef = useRef(null);
  const elRef = fieldRef || internalRef;
  const lastPlainRef = useRef(value);
  const lastHtmlRef = useRef(htmlValue);
  const [isMultiline, setIsMultiline] = useState(false);

  const updateMultilineState = () => {
    const el = elRef.current;
    if (!el) return;
    const next = el.scrollHeight > 52;
    setIsMultiline((prev) => (prev === next ? prev : next));
  };

  useLayoutEffect(() => {
    updateMultilineState();
  }, [value, htmlValue]);

  useEffect(() => {
    const el = elRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => updateMultilineState());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Sync DOM on mount and whenever external state (Swap, Suggestion, Import, Reset) changes value
  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const currentPlain = el.innerText.replace(/\r\n/g, '\n');
    const normalizedCurrent = currentPlain === '\n' ? '' : currentPlain;
    if (value !== normalizedCurrent) {
      if (htmlValue) {
        el.innerHTML = htmlValue;
      } else {
        el.textContent = value || '';
      }
      lastPlainRef.current = value || '';
      lastHtmlRef.current = el.innerHTML;
    } else if (htmlValue && htmlValue !== lastHtmlRef.current && document.activeElement !== el) {
      el.innerHTML = htmlValue;
      lastHtmlRef.current = htmlValue;
    }
  }, [value, htmlValue, elRef]);

  const handleInput = () => {
    const el = elRef.current;
    if (!el) return;
    let plain = el.innerText.replace(/\r\n/g, '\n');
    if (plain === '\n') {
      el.innerHTML = '';
      plain = '';
    }
    const html = plain ? el.innerHTML : '';
    lastPlainRef.current = plain;
    lastHtmlRef.current = html;
    onChangeText?.(plain);
    onChangeHtml?.(html);
    updateMultilineState();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const text = e.clipboardData?.getData('text/plain') || '';
    document.execCommand('insertText', false, text);
  };

  const isEmpty = !value || value.length === 0;

  return (
    <div className="relative w-full">
      {isEmpty && placeholder && (
        <span
          aria-hidden="true"
          className="pointer-events-none select-none absolute left-3.5 top-1/2 -translate-y-1/2 right-3.5 text-[15px] font-semibold leading-[20.75px] text-[#939BB4] dark:text-[#7E87A3] truncate"
        >
          {placeholder}
        </span>
      )}
      <div
        ref={elRef}
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        onPaste={handlePaste}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        className={`w-full px-3.5 ${
          isMultiline ? 'py-[9px]' : 'py-[11.5px]'
        } rounded-[8px] border-2 text-[15px] font-semibold leading-[20.75px] text-[#1A1D28] dark:text-white outline-none transition-all min-h-[48px] whitespace-pre-wrap break-words [&_b]:font-extrabold [&_strong]:font-extrabold ${className}`}
      />
    </div>
  );
}
