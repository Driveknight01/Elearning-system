import React, { useEffect, useState } from 'react';

const AUDIENCE_PILLS = [
  'Tiểu học',
  'Cao đẳng',
  'Ngôn ngữ',
  'Ôn thi',
  'Giáo viên',
  'Chứng nhận',
];

export default function GuestAppDownloadSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Auto-cycle active white pill across all 6 buttons
  useEffect(() => {
    const timer = setInterval(() => {
      setSelectedIndex((prev) => (prev + 1) % AUDIENCE_PILLS.length);
    }, 1800);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="w-full bg-[#4255FF] text-white py-[92px] px-4 sm:px-[32px]">
      <div className="max-w-[1073px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-12 lg:gap-8">
        {/* Left: Roboto Mono Headline (97px) + Hurme Subtitle + Auto-cycling 6 Pills */}
        <div className="w-full max-w-[580px] text-left">
          <h2
            style={{
              fontFamily: '"Roboto Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
            className="text-[52px] sm:text-[74px] lg:text-[97px] font-bold leading-[1.02] lg:leading-[97px] tracking-[-0.04em] text-white m-0"
          >
            10+ chế độ
          </h2>

          <p className="mt-[12px] max-w-[440px] font-hurme text-[22px] sm:text-[24px] font-bold leading-[32px] text-white">
            tương tác đa dạng cho học sinh, giáo viên và người tự học mỗi ngày
          </p>

          <ul className="mt-[28px] grid grid-cols-2 sm:grid-cols-3 gap-[10px] max-w-[503px] p-0 m-0 list-none">
            {AUDIENCE_PILLS.map((label, idx) => {
              const isSelected = selectedIndex === idx;
              return (
                <li key={label}>
                  <button
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    className={`w-full sm:w-[161px] h-[38px] px-[12px] rounded-[200px] font-hurme text-[14px] font-semibold leading-[20px] flex items-center justify-center transition-all duration-300 cursor-pointer border ${
                      isSelected
                        ? 'bg-white text-[#282E3E] border-white shadow-sm'
                        : 'bg-white/[0.14] text-white border-white/[0.22] hover:bg-white/[0.24]'
                    }`}
                  >
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Right: QR Code Card Only (420px x 405px, QR 200x200 at 147px top / 59px bottom) */}
        <div className="w-full max-w-[420px] h-[405px] rounded-[24px] bg-white text-[#282E3E] shadow-[0_12px_36px_rgba(10,9,45,0.2)] pt-[32px] px-[24px] pb-[59px] flex flex-col items-center justify-between text-center shrink-0">
          <h3 className="max-w-[260px] font-hurme text-[20px] font-bold leading-[28px] text-[#282E3E] m-0">
            Quét mã QR để tải ứng dụng
          </h3>

          {/* Crisp 200x200 Vector QR Code */}
          <svg
            viewBox="0 0 21 21"
            className="w-[200px] h-[200px] text-[#282E3E] shrink-0"
            shapeRendering="crispEdges"
            aria-label="Mã QR tải ứng dụng ELearnX"
          >
            {/* Top-left finder */}
            <path
              fill="currentColor"
              d="M0 0h7v7H0V0zm1 1v5h5V1H1zm1 1h3v3H2V2z"
            />
            {/* Top-right finder */}
            <path
              fill="currentColor"
              d="M14 0h7v7h-7V0zm1 1v5h5V1h-5zm1 1h3v3h-3V2z"
            />
            {/* Bottom-left finder */}
            <path
              fill="currentColor"
              d="M0 14h7v7H0v-7zm1 1v5h5v-5H1zm1 1h3v3H2v-3z"
            />
            {/* Data modules */}
            <path
              fill="currentColor"
              d="M8 0h1v2H8V0zm2 0h2v1h-2V0zm-1 2h2v1H9V2zm3-1h1v3h-1V1zM8 4h2v2H8V4zm3 1h2v1h-2V5zM0 8h2v1H0V8zm3 0h2v2H3V8zm3 1h2v1H6V9zm3-1h3v1H9V8zm4 0h2v2h-2V8zm3 0h2v1h-2V8zm3 0h2v2h-2V8zM1 10h2v2H1v-2zm3 1h2v1H4v-1zm3-1h2v2H7v-2zm3 0h2v3h-2v-3zm3 1h2v1h-2v-1zm3 0h2v2h-2v-2zm3 1h2v1h-2v-1zM0 12h2v1H0v-1zm3 0h1v1H3v-1zm2 0h3v1H5v-1zm7 0h2v1h-2v-1zm3 0h2v1h-2v-1zm-7 2h2v2H8v-2zm3 0h2v1h-2v-1zm3 0h3v1h-3v-1zm4 0h1v2h-1v-2zm2 0h1v3h-1v-3zM8 17h1v2H8v-2zm2-1h2v2h-2v-2zm3 0h4v4h-4v-4zm1 1v2h2v-2h-2zm4 1h2v1h-2v-1zM8 20h2v1H8v-1zm3 0h1v1h-1v-1zm7 0h3v1h-3v-1z"
            />
          </svg>
        </div>
      </div>
    </section>
  );
}
