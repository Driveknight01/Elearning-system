import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import {
  SidebarAssignActivityIcon,
  SidebarFlashcardsIcon,
  SidebarGamesIcon,
  TeacherCreateContentIcon,
} from '../layout/SidebarIcons';

function LiveColoredIcon({ className = 'w-[28px] h-[28px]' }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g transform="rotate(-24 14 14)">
        <rect x="6" y="7" width="16" height="3.2" rx="1.6" fill="#45C4F9" />
        <rect x="6" y="7" width="7.2" height="3.2" rx="1.6" fill="#4255FF" />

        <rect x="5" y="12.4" width="18" height="3.2" rx="1.6" fill="#45C4F9" />
        <rect x="5" y="12.4" width="8.5" height="3.2" rx="1.6" fill="#4255FF" />

        <rect x="6" y="17.8" width="16" height="3.2" rx="1.6" fill="#45C4F9" />
        <rect x="6" y="17.8" width="6.5" height="3.2" rx="1.6" fill="#4255FF" />
      </g>
    </svg>
  );
}

function BlastColoredIcon({ className = 'w-[28px] h-[28px]' }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g transform="rotate(42 14 14)">
        {/* Left & right cyan fins */}
        <path d="M9.5 16.5L5.5 21.5L10.5 19.5V16.5H9.5Z" fill="#45C4F9" />
        <path d="M18.5 16.5L22.5 21.5L17.5 19.5V16.5H18.5Z" fill="#45C4F9" />
        {/* Rocket body */}
        <path
          d="M14 4C11.1 7.2 9.5 11.2 9.5 16.5V19.2C9.5 19.9 10.1 20.5 10.8 20.5H17.2C17.9 20.5 18.5 19.9 18.5 19.2V16.5C18.5 11.2 16.9 7.2 14 4Z"
          fill="#4255FF"
        />
        {/* White porthole window */}
        <circle cx="14" cy="12.8" r="2.6" fill="#FFFFFF" />
        {/* Bottom flame */}
        <path d="M11.6 20.5L14 25L16.4 20.5H11.6Z" fill="#45C4F9" />
      </g>
    </svg>
  );
}

function FlashcardSetColoredIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Back cyan card */}
      <rect
        x="11.5"
        y="3.8"
        width="8.8"
        height="13.2"
        rx="1.8"
        transform="rotate(14 11.5 3.8)"
        fill="#45C4F9"
      />
      {/* Middle blue card */}
      <rect
        x="8.2"
        y="3.2"
        width="9.4"
        height="14.2"
        rx="2"
        transform="rotate(3 8.2 3.2)"
        fill="#4255FF"
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
      {/* Front royal-blue card */}
      <rect
        x="2.8"
        y="6.2"
        width="10.4"
        height="15.2"
        rx="2.1"
        transform="rotate(-16 2.8 6.2)"
        fill="#4255FF"
        stroke="#FFFFFF"
        strokeWidth="1.35"
      />
    </svg>
  );
}

export default function TeacherHomeView({
  continueLearningSection = null,
  recentSets = [],
  freshFindsSection = null,
  createFlashcardsPromoSection = null,
  staffPicksSection = null,
}) {
  const navigate = useNavigate();
  const [openDropdown, setOpenDropdown] = useState(null); // 'create' | 'games' | null

  const createDropdownRef = useRef(null);
  const gamesDropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedCreate = createDropdownRef.current?.contains(event.target);
      const clickedGames = gamesDropdownRef.current?.contains(event.target);
      if (!clickedCreate && !clickedGames) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const actionButtonClass =
    'font-hurme w-full h-[72px] py-[24px] px-[14px] rounded-[16px] bg-[#EAF9FF] hover:bg-[#DCF3FD] active:bg-[#CFEBFB] dark:bg-[#163648] dark:hover:bg-[#1E475E] text-[#282E3E] dark:text-white text-[16px] font-semibold leading-[24px] text-center flex items-center justify-center gap-[8px] transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4255FF]';

  return (
    <div className="max-w-[864px] mx-auto px-5 sm:px-8 pt-[23px] pb-0 font-hurme">
      {/* Top 3 Teacher Action Buttons — 800px row (3 × 261px + 2 × 8px gap) */}
      <section aria-label="Tác vụ nhanh của giáo viên" className="w-full max-w-[800px]">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-[8px]">
          {/* 1. Tạo nội dung (Dropdown) */}
          <div className="relative" ref={createDropdownRef}>
            <button
              type="button"
              onClick={() =>
                setOpenDropdown((prev) => (prev === 'create' ? null : 'create'))
              }
              aria-expanded={openDropdown === 'create'}
              aria-haspopup="menu"
              className={actionButtonClass}
            >
              <TeacherCreateContentIcon className="w-6 h-6 shrink-0 text-[#4255FF] dark:text-[#7C8CFF]" />
              <span className="truncate">Tạo nội dung</span>
              <ChevronDown
                className={`w-5 h-5 shrink-0 text-[#586380] dark:text-[#A8B1D1] transition-transform duration-150 ${
                  openDropdown === 'create' ? 'rotate-180' : ''
                }`}
                strokeWidth={2.2}
              />
            </button>

            {openDropdown === 'create' && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-[241px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden py-2 z-40"
              >
                <Link
                  to="/sets/create?new=1"
                  role="menuitem"
                  onClick={() => setOpenDropdown(null)}
                  className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                >
                  <FlashcardSetColoredIcon className="w-[32px] h-[32px] shrink-0" />
                  <span>Học phần</span>
                </Link>
              </div>
            )}
          </div>

          {/* 2. Chỉ định hoạt động */}
          <button
            type="button"
            onClick={() => navigate('/teacher?action=assign')}
            className={actionButtonClass}
          >
            <SidebarAssignActivityIcon className="w-6 h-6 shrink-0 text-[#4255FF] dark:text-[#7C8CFF]" />
            <span className="truncate">Chỉ định hoạt động</span>
          </button>

          {/* 3. Chơi trò chơi lớp học (Dropdown) */}
          <div className="relative" ref={gamesDropdownRef}>
            <button
              type="button"
              onClick={() =>
                setOpenDropdown((prev) => (prev === 'games' ? null : 'games'))
              }
              aria-expanded={openDropdown === 'games'}
              aria-haspopup="menu"
              className={actionButtonClass}
            >
              <SidebarGamesIcon className="w-6 h-6 shrink-0 text-[#4255FF] dark:text-[#7C8CFF]" />
              <span className="truncate">Chơi trò chơi lớp học</span>
              <ChevronDown
                className={`w-5 h-5 shrink-0 text-[#586380] dark:text-[#A8B1D1] transition-transform duration-150 ${
                  openDropdown === 'games' ? 'rotate-180' : ''
                }`}
                strokeWidth={2.2}
              />
            </button>

            {openDropdown === 'games' && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-[241px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden py-2 z-40"
              >
                <Link
                  to="/library?tab=sets"
                  role="menuitem"
                  onClick={() => setOpenDropdown(null)}
                  className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                >
                  <LiveColoredIcon className="w-[28px] h-[28px] shrink-0" />
                  <span>Live</span>
                </Link>
                <Link
                  to="/games"
                  role="menuitem"
                  onClick={() => setOpenDropdown(null)}
                  className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                >
                  <BlastColoredIcon className="w-[28px] h-[28px] shrink-0" />
                  <span>Blast</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Tiếp tục học (Jump back in) — 48px below 3 action buttons */}
      {continueLearningSection && (
        <div className="mt-[48px] w-full max-w-[800px]">
          {continueLearningSection}
        </div>
      )}

      {/* Gần đây (Recents) — right below Continue Learning */}
      {recentSets.length > 0 && (
        <section className="mt-[48px] w-full max-w-[800px]">
          <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[16px]">
            Gần đây
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-0 -mx-[16px] max-w-[832px]">
            {recentSets.slice(0, 6).map((item) => (
              <Link
                key={item.id}
                to={item.to}
                className="w-full h-[72px] p-[16px] rounded-[8px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center gap-[16px] transition-colors"
              >
                <div className="w-[40px] h-[40px] rounded-[8px] bg-[#EAF9FF] dark:bg-[#193A4A] p-[6px] flex items-center justify-center shrink-0 text-[#008EC4] dark:text-[#45C4F9]">
                  <SidebarFlashcardsIcon className="w-[28px] h-[28px]" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold leading-[20px] text-[#282E3E] dark:text-white truncate">
                    {item.title}
                  </div>
                  <div className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] truncate">
                    {item.cardCount} thẻ • Tác giả: {item.authorName}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Khám phá mới (Fresh finds) — reusing student home carousel */}
      {freshFindsSection && (
        <div className="mt-[48px] w-full max-w-[800px]">
          {freshFindsSection}
        </div>
      )}

      {/* Tạo thẻ ghi nhớ của riêng bạn — reusing student home promo */}
      {createFlashcardsPromoSection && (
        <div className="mt-[48px] w-full max-w-[800px]">
          {createFlashcardsPromoSection}
        </div>
      )}

      {/* Lựa chọn của đội ngũ — reusing student home staff picks */}
      {staffPicksSection && (
        <div className="mt-[48px] w-full max-w-[800px]">
          {staffPicksSection}
        </div>
      )}

      {/* Footer bar: Quyền riêng tư · Điều khoản · Tiếng Việt */}
      <footer className="mt-[40px] w-full max-w-[800px] py-[24px] px-0 flex items-center justify-between font-hurme leading-[26px]">
        <div className="flex items-center gap-[19px]">
          <Link
            to="/settings"
            className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:underline"
          >
            Quyền riêng tư
          </Link>
          <Link
            to="/settings"
            className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:underline"
          >
            Điều khoản
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex items-center gap-1 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:underline focus:outline-none"
        >
          <span>Tiếng Việt</span>
          <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={2.2} />
        </button>
      </footer>
    </div>
  );
}
