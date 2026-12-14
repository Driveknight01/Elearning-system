import React, { useState } from 'react';

// Exact Quizlet Math / Symbols palette (rows 1..11 from reference screenshots)
const MATH_SYMBOLS_LOWER = [
  // Row 1
  '∥', '%', '°', '←', '→', '↑', '↓', '↔', '∀',
  // Row 2
  '∃', '∅', '∆', '∈', '∉', '∋', '∑', '+', '⁺',
  // Row 3
  '₊', '±', '÷', '×', '<', '=', '≠', '>', '∣',
  // Row 4
  '⁻', '₋', '√', '∞', '∠', '∧', '∨', '∩', '∪',
  // Row 5
  '∫', '∴', '∵', '∼', '≅', '≈', '≡', '≤', '≥',
  // Row 6
  '⊂', '⊄', '⊃', '⊆', '⊇', '⊕', '⊗', '⊥', '⌒',
  // Row 7
  '⁰', '₀', '¹', '₁', '½', '¼', '²', '₂', '³',
  // Row 8
  '₃', '¾', '⁴', '₄', '⁵', '₅', '⁶', '₆', '⁷',
  // Row 9
  '₇', '⁸', '₈', '⁹', '₉', 'ƒ', 'ⁿ', 'ₙ',
  // Row 10-11 (Greek & Aleph)
  'α', 'β', 'γ', 'δ', 'ε', 'η', 'θ', 'ι', 'κ',
  'λ', 'μ', 'π', 'σ', 'ω', 'Ω', 'ℵ',
];

const CHEM_SYMBOLS_LOWER = [
  // Row 1
  '°', '←', '→', '↑', '↓', '↔', '⇌', 'Λ', '⁺',
  // Row 2
  '₊', '⁻', '₋', '·', '⁰', '₀', '¹', '₁', '²', '₂',
  // Row 3
  '³', '₃', '⁴', '₄', '⁵', '₅', '⁶', '₆', '⁷', '₇',
  // Row 4
  '⁸', '₈', '⁹', '₉', 'ⁿ', 'ₙ', 'ε',
];

const GREEK_UPPER_MAP = {
  α: 'Α',
  β: 'Β',
  γ: 'Γ',
  δ: 'Δ',
  ε: 'Ε',
  η: 'Η',
  θ: 'Θ',
  ι: 'Ι',
  κ: 'Κ',
  λ: 'Λ',
  μ: 'Μ',
  π: 'Π',
  σ: 'Σ',
  ω: 'Ω',
};

const SYMBOL_TITLES = {
  '∥': 'Song song',
  '°': 'Độ',
  '⇌': 'Phản ứng thuận nghịch',
  'Λ': 'Độ dẫn điện mol (Lambda)',
  '·': 'Dấu chấm tinh thể ngậm nước',
  '∀': 'Với mọi',
  '∃': 'Tồn tại',
  '∅': 'Tập rỗng',
  '∆': 'Delta',
  '∈': 'Thuộc',
  '∉': 'Không thuộc',
  '∋': 'Chứa phần tử',
  '∑': 'Tổng sigma',
  '±': 'Cộng trừ',
  '÷': 'Chia',
  '×': 'Nhân',
  '≠': 'Khác',
  '∣': 'Chia hết / Gạch đứng',
  '√': 'Căn bậc hai',
  '∞': 'Vô cực',
  '∠': 'Góc',
  '∧': 'Và (logic)',
  '∨': 'Hoặc (logic)',
  '∩': 'Giao',
  '∪': 'Hợp',
  '∫': 'Tích phân',
  '∴': 'Do đó / Suy ra',
  '∵': 'Bởi vì',
  '∼': 'Tương đương / Tỉ lệ',
  '≅': 'Đồng dạng / Bằng nhau',
  '≈': 'Xấp xỉ',
  '≡': 'Đồng nhất',
  '≤': 'Nhỏ hơn hoặc bằng',
  '≥': 'Lớn hơn hoặc bằng',
  '⊂': 'Tập con thực sự',
  '⊄': 'Không là tập con',
  '⊃': 'Tập cha thực sự',
  '⊆': 'Tập con',
  '⊇': 'Tập cha',
  '⊕': 'Tổng trực tiếp / XOR',
  '⊗': 'Tích tensor',
  '⊥': 'Vuông góc',
  '⌒': 'Cung tròn',
  'ℵ': 'Aleph',
};

export default function MathSymbolPicker({ mode = 'math', onSelectSymbol }) {
  const [expanded, setExpanded] = useState(false);
  const [uppercaseGreek, setUppercaseGreek] = useState(false);

  const baseSymbols = mode === 'chem' ? CHEM_SYMBOLS_LOWER : MATH_SYMBOLS_LOWER;
  const symbols = uppercaseGreek
    ? baseSymbols.map((s) => GREEK_UPPER_MAP[s] || s)
    : baseSymbols;

  return (
    <div
      data-no-drag="true"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      onMouseDown={(e) => e.preventDefault()}
      className="absolute left-0 right-0 top-[54px] z-40 rounded-none bg-white dark:bg-[#171836] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(30,38,60,0.13)] overflow-hidden"
    >
      <div
        className={`px-3 py-[9px] overflow-y-auto transition-[max-height] duration-200 ease-out ${
          expanded ? 'max-h-[206px]' : 'max-h-[54px]'
        }`}
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: '#C5CBD8 transparent',
        }}
      >
        <div className="flex flex-wrap items-center gap-y-2.5 gap-x-2">
          {symbols.map((sym, idx) => (
            <button
              key={`${idx}-${sym}`}
              type="button"
              title={SYMBOL_TITLES[sym] || sym}
              aria-label={`Chèn ký tự ${sym}`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectSymbol(sym);
              }}
              className="min-w-[36px] h-[36px] px-3 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] active:bg-[#DFE3FF] dark:bg-[#24264A] dark:hover:bg-[#2E3856] text-[15px] font-semibold text-[#586380] dark:text-[#CBD5E1] inline-flex items-center justify-center transition-colors select-none cursor-pointer"
            >
              {sym}
            </button>
          ))}

          {/* Caps / Uppercase Greek Toggle (matching the ⇪ icon at bottom-right of Image 4) */}
          <button
            type="button"
            title={uppercaseGreek ? 'Chuyển chữ Hy Lạp thường' : 'Chuyển chữ Hy Lạp hoa'}
            aria-label="Chuyển chữ hoa/thường"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setUppercaseGreek((prev) => !prev);
            }}
            className={`min-w-[36px] h-[36px] px-2.5 rounded-full inline-flex items-center justify-center transition-colors select-none cursor-pointer ${
              uppercaseGreek
                ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                : 'bg-transparent hover:bg-[#EDEFF4] text-[#586380] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
            }`}
          >
            <svg
              viewBox="0 0 20 20"
              className="w-[18px] h-[18px]"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 4L4.5 11.5H15.5L10 4Z"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinejoin="round"
              />
              <path
                d="M5 15.5H15"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
