import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import smartflashLogo from '../../assets/smartflash-logo.png';
import {
  BookOpen,
  ChevronDown,
  FileCheck2,
  Folder,
  Gamepad2,
  Layers,
  Plus,
  Radio,
  Rocket,
  Search,
  Users,
} from 'lucide-react';

const SUBJECT_ITEMS = [
  { label: 'Ngoại ngữ', query: 'Ngoại ngữ' },
  { label: 'Toán học', query: 'Toán học' },
  { label: 'Vật lý', query: 'Vật lý' },
  { label: 'Hóa học', query: 'Hóa học' },
  { label: 'Công nghệ Thông tin', query: 'Công nghệ Thông tin' },
  { label: 'Khoa học & Y sinh', query: 'Khoa học' },
  { label: 'Khoa học Xã hội', query: 'Khoa học Xã hội' },
  { label: 'Kinh tế & Kinh doanh', query: 'Kinh tế' },
];

export default function GuestHeader({ showSearch = false }) {
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(null); // 'tools' | 'subjects' | 'create' | null
  const [searchQuery, setSearchQuery] = useState('');
  const headerRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  const toggleMenu = (key) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 w-full h-[64px] bg-white dark:bg-[#0A082D] border-b border-transparent dark:border-[#2E3856] px-4 sm:px-[32px] py-[12px] text-[#282E3E] dark:text-white leading-[26px] flex items-center justify-between gap-4 font-hurme"
    >
      {/* Left: Brand + Study tools + Subjects */}
      <div className="flex items-center shrink-0">
        <Link to="/" className="flex items-center gap-2 group" aria-label="ELearnX Trang chủ">
          <img
            src={smartflashLogo}
            alt="ELearnX"
            className="w-8 h-8 rounded-lg object-contain group-hover:scale-105 transition-transform"
          />
          <span className="text-[23px] leading-none font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white hidden sm:inline">
            ELearnX
          </span>
        </Link>

        {/* Study tools dropdown */}
        <div className="relative ml-5 sm:ml-[32px]">
          <button
            type="button"
            onClick={() => toggleMenu('tools')}
            aria-expanded={openMenu === 'tools'}
            className="inline-flex items-center gap-[6px] text-[14px] font-semibold leading-[20px] text-[#282E3E] dark:text-white py-[10px] cursor-pointer"
          >
            <span>Công cụ học tập</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${openMenu === 'tools' ? 'rotate-180' : ''}`}
            />
          </button>

          {openMenu === 'tools' && (
            <div className="absolute left-0 top-[46px] w-[240px] rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.14)] py-[10px] z-50">
              <p className="px-[16px] py-[6px] text-[12px] font-bold text-[#586380] dark:text-[#A8B1D1] m-0">
                Học sinh
              </p>
              <Link
                to="/explore"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Layers className="w-4 h-4 text-[#4255FF]" />
                <span>Thẻ ghi nhớ</span>
              </Link>
              <Link
                to="/explore"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#45C4F9]" />
                <span>Học</span>
              </Link>
              <Link
                to="/explore"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <FileCheck2 className="w-4 h-4 text-[#FF9838]" />
                <span>Kiểm tra</span>
              </Link>
              <Link
                to="/explore"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Users className="w-4 h-4 text-[#4255FF]" />
                <span>Nhóm học</span>
              </Link>
              <Link
                to="/games"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Gamepad2 className="w-4 h-4 text-[#23B26D]" />
                <span>Trò chơi học tập</span>
              </Link>

              <div className="my-[8px] border-t border-[#EDEFF4] dark:border-[#2E3856]" />

              <p className="px-[16px] py-[6px] text-[12px] font-bold text-[#586380] dark:text-[#A8B1D1] m-0">
                Giáo viên
              </p>
              <Link
                to="/live/join"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Radio className="w-4 h-4 text-[#4255FF]" />
                <span>Live</span>
              </Link>
              <Link
                to="/explore?mode=blast"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Rocket className="w-4 h-4 text-[#45C4F9]" />
                <span>Blast</span>
              </Link>
            </div>
          )}
        </div>

        {/* Subjects dropdown */}
        <div className="relative ml-4 sm:ml-[32px]">
          <button
            type="button"
            onClick={() => toggleMenu('subjects')}
            aria-expanded={openMenu === 'subjects'}
            className="inline-flex items-center gap-[6px] text-[14px] font-semibold leading-[20px] text-[#282E3E] dark:text-white py-[10px] cursor-pointer"
          >
            <span>Chủ đề</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${openMenu === 'subjects' ? 'rotate-180' : ''}`}
            />
          </button>

          {openMenu === 'subjects' && (
            <div className="absolute left-0 top-[46px] w-[220px] rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.14)] py-[8px] z-50">
              {SUBJECT_ITEMS.map((sub) => (
                <Link
                  key={sub.label}
                  to={`/explore?q=${encodeURIComponent(sub.query)}`}
                  onClick={() => setOpenMenu(null)}
                  className="block px-[16px] py-[9px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
                >
                  {sub.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Center: Always reserve space so search bar appears smoothly on scroll without shifting layout */}
      <div className="hidden lg:flex flex-1 max-w-[640px] mx-[24px] h-[40px] items-center justify-center">
        {showSearch && (
          <form
            onSubmit={handleSearchSubmit}
            className="w-full h-[40px] flex items-center gap-[10px] px-[16px] rounded-full bg-[#F6F7FB] dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] focus-within:border-[#4255FF] transition-all"
          >
            <Search className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm học phần, khóa học và trường học"
              className="w-full bg-transparent text-[14px] font-semibold text-[#282E3E] dark:text-white placeholder:text-[#586380] dark:placeholder:text-[#A8B1D1] focus:outline-none"
            />
          </form>
        )}
      </div>

      {/* Right: + Create dropdown + Log in pill */}
      <div className="flex items-center gap-4 sm:gap-[32px] shrink-0">
        <div className="relative">
          <button
            type="button"
            onClick={() => toggleMenu('create')}
            aria-expanded={openMenu === 'create'}
            className="inline-flex items-center gap-[6px] text-[14px] font-semibold leading-[20px] text-[#4255FF] dark:text-[#93A3FF] hover:text-[#3446E1] py-[10px] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.6} />
            <span>Tạo</span>
          </button>

          {openMenu === 'create' && (
            <div className="absolute right-0 top-[46px] w-[200px] rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.14)] p-[8px] z-50">
              <Link
                to="/sets/create?new=1"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[12px] py-[10px] rounded-[10px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Layers className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                <span>Học phần</span>
              </Link>
              <Link
                to="/login"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[12px] py-[10px] rounded-[10px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Folder className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                <span>Thư mục</span>
              </Link>
              <Link
                to="/login"
                onClick={() => setOpenMenu(null)}
                className="flex items-center gap-[12px] px-[12px] py-[10px] rounded-[10px] text-[14px] font-semibold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors"
              >
                <Users className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                <span>Nhóm học</span>
              </Link>
            </div>
          )}
        </div>

        <Link
          to="/login"
          className="h-[40px] px-[20px] rounded-[200px] bg-[#4255FF] hover:bg-[#3446E1] text-white text-[14px] font-semibold leading-[20px] inline-flex items-center justify-center transition-colors shrink-0"
        >
          Đăng nhập
        </Link>
      </div>
    </header>
  );
}
