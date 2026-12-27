import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Search,
  Folder,
  Users,
  GraduationCap,
  Layers,
  Plus,
  Trophy,
  Settings,
  Moon,
  Sun,
  LogOut,
  Shield,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import {
  SidebarHomeIcon,
  SidebarLibraryIcon,
  SidebarFolderIcon,
  SidebarStudyGroupsIcon,
  SidebarBellIcon,
  SidebarExamsIcon,
  SidebarFlashcardsIcon,
  SidebarGamesIcon,
  SidebarLiveIcon,
  SidebarAssignActivityIcon,
  SidebarClassUsersIcon,
} from './SidebarIcons';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import { useFolderStore } from '../../store/useFolderStore';
import { useClassStore } from '../../store/useClassStore';
import UserAvatar from '../common/UserAvatar';
import FolderModal from '../library/FolderModal';
import CreateClassModal from '../teacher/CreateClassModal';
import JoinLiveModal from '../live/JoinLiveModal';
import NotificationPopover from './NotificationPopover';
import smartflashLogo from '../../assets/smartflash-logo.png';
import menuMoonIcon from '../../assets/icons/menu-moon.png';
import menuTrophyIcon from '../../assets/icons/menu-trophy.png';
import menuSettingsIcon from '../../assets/icons/menu-settings.png';

export default function MainLayout({
  children,
  hideSidebar = false,
  stickyHeader = true,
  defaultCollapsed = false,
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { folders, fetchFolders, resetFolders } = useFolderStore();
  const { classes, loadClasses, resetClasses, addClass } = useClassStore();
  const isDark = theme === 'dark';

  const [sidebarCollapsed, setSidebarCollapsed] = useState(defaultCollapsed);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(4);
  const [notifAnchorRect, setNotifAnchorRect] = useState(null);
  const [sidebarFolderModalOpen, setSidebarFolderModalOpen] = useState(false);
  const [createClassModalOpen, setCreateClassModalOpen] = useState(false);
  const [joinLiveModalOpen, setJoinLiveModalOpen] = useState(false);

  const createMenuRef = useRef(null);
  const accountMenuRef = useRef(null);
  const notifBtnRef = useRef(null);
  const searchInputRef = useRef(null);

  const role = isAuthenticated ? user?.role || 'USER' : 'GUEST';
  const isTeacher = role === 'TEACHER';
  const profilePath = user?.username ? `/users/${user.username}` : '/login';

  useEffect(() => {
    setMobileDrawerOpen(false);
    setCreateMenuOpen(false);
    setAccountMenuOpen(false);
    setNotifOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchFolders();
      if (user?.id) {
        loadClasses(user.id);
      }
    } else {
      resetFolders();
      resetClasses();
    }
  }, [isAuthenticated, user?.id, fetchFolders, resetFolders, loadClasses, resetClasses]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (createMenuRef.current && !createMenuRef.current.contains(event.target)) {
        setCreateMenuOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setCreateMenuOpen(false);
        setAccountMenuOpen(false);
        setNotifOpen(false);
        setMobileDrawerOpen(false);
      }
      if (
        event.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      navigate('/explore');
      return;
    }
    if (trimmed.startsWith('@') && trimmed.length > 1) {
      navigate(`/users/${encodeURIComponent(trimmed.slice(1))}`);
      return;
    }
    navigate(`/explore?q=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    setAccountMenuOpen(false);
    await logout();
    navigate('/');
  };

  const primaryNavItems = [
    { to: '/', label: 'Trang chủ', icon: SidebarHomeIcon, end: true },
    {
      to: isAuthenticated ? '/library' : '/explore',
      label: 'Thư viện của bạn',
      icon: SidebarLibraryIcon,
    },
    ...(isAuthenticated && !isTeacher
      ? [{ to: '/study-groups', label: 'Nhóm học', icon: SidebarStudyGroupsIcon }]
      : []),
  ];

  const startHereItems = [
    { to: '/explore?mode=test', label: 'Bài thi', icon: SidebarExamsIcon },
    {
      to: '/library?tab=sets',
      label: 'Thẻ ghi nhớ',
      icon: SidebarFlashcardsIcon,
      activeClassName:
        'bg-[#E5F5FB] text-[#0077A8] dark:bg-[#133A4A] dark:text-[#7CD4F2]',
    },
    {
      to: '/games',
      label: 'Trò chơi',
      icon: SidebarGamesIcon,
    },
  ];

  const handleOpenNewFolder = () => {
    setMobileDrawerOpen(false);
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSidebarFolderModalOpen(true);
  };

  const activeFolderIdParam = new URLSearchParams(location.search).get('folderId');

  const workspaceItems = [
    ...(role === 'ADMIN'
      ? [{ to: '/admin', label: 'Cổng Quản trị', icon: ShieldCheck }]
      : []),
  ];

  // Button height 40px (8+24+8 icon / 11+18+11 text), icon 24x24 at left 8px, text at left 48px
  const renderFixedRailItem = (
    { to, label, icon: Icon, iconClassName, activeClassName, end },
    collapsed
  ) => (
    <NavLink
      key={label}
      to={to}
      end={end}
      title={collapsed ? label : undefined}
      className={({ isActive }) => {
        const active =
          isActive &&
          !(to.includes('?') && `${location.pathname}${location.search}` !== to);
        return `group flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] transition-colors duration-200 ease-out ${
          active
            ? activeClassName ||
              'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
            : 'text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white'
        }`;
      }}
    >
      <span className="w-10 h-10 shrink-0 flex items-center justify-center">
        <Icon className={iconClassName || 'w-6 h-6'} />
      </span>
      <span
        className={`whitespace-nowrap overflow-hidden transition-all duration-200 ${
          collapsed ? 'w-0 opacity-0' : 'pl-2 pr-3 opacity-100'
        }`}
      >
        {label}
      </span>
    </NavLink>
  );

  const renderSidebarFolderItem = (folder, collapsed) => {
    const isActive =
      location.pathname === `/folders/${folder.id}` ||
      (location.pathname === '/library' && String(activeFolderIdParam) === String(folder.id));
    return (
      <Link
        key={folder.id}
        to={`/folders/${folder.id}`}
        title={folder.name}
        className={`group flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] transition-colors duration-200 ease-out ${
          isActive
            ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
            : 'text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white'
        }`}
      >
        <span className="w-10 h-10 shrink-0 flex items-center justify-center">
          <SidebarFolderIcon className="w-6 h-6" />
        </span>
        <span
          className={`min-w-0 truncate transition-all duration-200 ${
            collapsed ? 'w-0 opacity-0' : 'flex-1 pl-2 pr-3 opacity-100'
          }`}
        >
          {folder.name}
        </span>
      </Link>
    );
  };

  const renderSidebarClassItem = (cls, collapsed) => {
    const isActive = location.pathname === `/classes/${cls.id}`;
    return (
      <Link
        key={cls.id}
        to={`/classes/${cls.id}`}
        title={cls.name}
        className={`font-hurme group flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] transition-colors duration-200 ease-out ${
          isActive
            ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
            : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#202140]'
        }`}
      >
        <span className="w-10 h-10 shrink-0 flex items-center justify-center">
          <SidebarClassUsersIcon className="w-6 h-6" />
        </span>
        <span
          className={`min-w-0 truncate transition-all duration-200 ${
            collapsed ? 'w-0 opacity-0' : 'flex-1 pl-2 pr-3 opacity-100'
          }`}
        >
          {cls.name}
        </span>
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-[#F6F7FB] flex flex-col transition-colors duration-200 ease-out">
      {/* Top Header (No Upgrade button; includes quick Light/Dark toggle) */}
      <header
        className={`${
          stickyHeader ? 'sticky top-0 z-40' : 'relative z-40'
        } h-16 bg-white dark:bg-[#0A082D] pl-3 pr-3 sm:pr-4 flex items-center justify-between gap-3 transition-colors duration-200 ease-out`}
      >
        {/* Left: Fixed Hamburger (aligned with sidebar icons at left 12px + w-10) + Brand Mark */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (hideSidebar || window.innerWidth < 1024) {
                setMobileDrawerOpen((prev) => !prev);
              } else {
                setSidebarCollapsed((prev) => !prev);
              }
            }}
            aria-label="Mở hoặc thu gọn thanh điều hướng"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition-colors"
          >
            <Menu className="w-6 h-6" strokeWidth={1.9} />
          </button>

          <Link to="/" className="flex items-center gap-2 group" aria-label="ELearnX Trang chủ">
            <img
              src={smartflashLogo}
              alt="ELearnX"
              className="w-8 h-8 rounded-lg object-contain group-hover:scale-105 transition-transform"
            />
            <span className="text-[21px] leading-none font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white hidden sm:inline">
              ELearnX
            </span>
          </Link>
        </div>

        {/* Center: Search Bar (shifted left 15px, Quizlet-style periwinkle focus border) */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex-1 max-w-[570px] mx-2 sm:mx-6 sm:-translate-x-[15px] relative"
        >
          <Search
            className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={2}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm học phần, sách giáo khoa, câu hỏi"
            className="w-full h-10 pl-11 pr-10 rounded-lg bg-[#F6F7FB] dark:bg-[#2E3856] border-2 border-transparent focus:bg-white dark:focus:bg-[#1A1C3A] focus:border-[#98A4FF] dark:focus:border-[#6C7BFF] focus:shadow-[0_0_0_1px_rgba(152,164,255,0.35)] text-[15px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white placeholder:font-semibold placeholder:text-[#939BB4] dark:placeholder:text-[#939BB4] outline-none transition-all duration-150"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa từ khóa"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Right: Create (+), Avatar Dropdown */}
        <div className="flex items-center gap-4 shrink-0">
          {isAuthenticated && user ? (
            <>
              <div className="relative" ref={createMenuRef}>
                <button
                  type="button"
                  onClick={() => setCreateMenuOpen((prev) => !prev)}
                  title="Tạo mới"
                  aria-label="Tạo bộ thẻ hoặc thư mục mới"
                  aria-expanded={createMenuOpen}
                  className="w-10 h-10 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white flex items-center justify-center transition-colors focus:outline-none"
                >
                  <Plus className="w-6 h-6 stroke-[2.2]" />
                </button>

                {createMenuOpen && (
                  <div
                    role="menu"
                    className="font-hurme absolute right-0 mt-2 w-[210px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden py-2 z-50"
                  >
                    {isTeacher ? (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCreateMenuOpen(false);
                            setCreateClassModalOpen(true);
                          }}
                          className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <SidebarClassUsersIcon className="w-6 h-6 shrink-0" />
                          <span>Lớp</span>
                        </button>
                        <Link
                          to="/teacher?action=assign"
                          role="menuitem"
                          onClick={() => setCreateMenuOpen(false)}
                          className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <SidebarAssignActivityIcon className="w-6 h-6 shrink-0" />
                          <span>Hoạt động</span>
                        </Link>
                        <Link
                          to="/sets/create?new=1"
                          role="menuitem"
                          onClick={() => setCreateMenuOpen(false)}
                          className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <SidebarFlashcardsIcon className="w-6 h-6 shrink-0" />
                          <span>Học phần</span>
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCreateMenuOpen(false);
                            handleOpenNewFolder();
                          }}
                          className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <SidebarFolderIcon className="w-6 h-6 shrink-0" />
                          <span>Thư mục</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          to="/sets/create"
                          role="menuitem"
                          className="flex items-center gap-3.5 pl-[18px] pr-4 h-[42px] text-[14px] font-semibold tracking-[-0.01em] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <span className="w-7 h-7 shrink-0 flex items-center justify-center">
                            <SidebarFlashcardsIcon className="w-[25px] h-[25px]" />
                          </span>
                          <span>Học phần</span>
                        </Link>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setCreateMenuOpen(false);
                            handleOpenNewFolder();
                          }}
                          className="w-full flex items-center gap-3.5 pl-[18px] pr-4 h-[42px] text-[14px] font-semibold tracking-[-0.01em] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <span className="w-7 h-7 shrink-0 flex items-center justify-center">
                            <SidebarFolderIcon className="w-[23px] h-[23px]" />
                          </span>
                          <span>Thư mục</span>
                        </button>
                        <Link
                          to="/study-groups?create=1"
                          role="menuitem"
                          className="flex items-center gap-3.5 pl-[18px] pr-4 h-[42px] text-[14px] font-semibold tracking-[-0.01em] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <span className="w-7 h-7 shrink-0 flex items-center justify-center">
                            <SidebarStudyGroupsIcon className="w-[23px] h-[23px]" />
                          </span>
                          <span>Nhóm học</span>
                        </Link>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Avatar & Dropdown */}
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Menu tài khoản"
                  className="w-10 h-10 rounded-full flex items-center justify-center focus:outline-none hover:opacity-90 transition-opacity"
                >
                  <UserAvatar
                    src={user.avatarUrl}
                    fullName={user.fullName}
                    username={user.username}
                    size="sm"
                    className="!w-10 !h-10 !border-0"
                  />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="font-hurme absolute right-0 mt-2.5 w-[296px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_30px_rgba(40,46,62,0.12)] overflow-hidden z-50"
                  >
                    <Link
                      to={profilePath}
                      className="pl-[24px] pr-[24px] pt-[16px] pb-[12px] flex items-center gap-[12px] border-b border-[#EDEFF4] dark:border-[#2E3856] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                    >
                      <UserAvatar
                        src={user.avatarUrl}
                        fullName={user.fullName}
                        username={user.username}
                        size="md"
                        className="!w-[64px] !h-[64px] !border-0 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold leading-[20px] text-[#282E3E] dark:text-white truncate">
                          {user.username || user.fullName}
                        </p>
                        <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] truncate mt-0.5">
                          {user.email || `@${user.username}`}
                        </p>
                      </div>
                    </Link>

                    <div className="py-2 border-b border-[#EDEFF4] dark:border-[#2E3856]">
                      <Link
                        to="/achievements"
                        role="menuitem"
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        <img
                          src={menuTrophyIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-6 h-6 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Thành tựu</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        <img
                          src={menuSettingsIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-6 h-6 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Cài đặt</span>
                      </Link>
                      <button
                        type="button"
                        onClick={toggleTheme}
                        role="menuitemcheckbox"
                        aria-checked={isDark}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        {isDark ? (
                          <Sun className="w-6 h-6 shrink-0 text-[#FFCD1F]" strokeWidth={1.9} />
                        ) : (
                          <img
                            src={menuMoonIcon}
                            alt=""
                            aria-hidden="true"
                            className="w-6 h-6 shrink-0 object-contain"
                          />
                        )}
                        <span>{isDark ? 'Sáng' : 'Tối'}</span>
                      </button>
                    </div>

                    {role === 'ADMIN' && (
                      <div className="py-2 border-b border-[#EDEFF4] dark:border-[#2E3856]">
                        <Link
                          to="/admin"
                          role="menuitem"
                          className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-4 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                        >
                          <ShieldCheck className="w-6 h-6 shrink-0" strokeWidth={1.9} />
                          <span>Cổng Quản trị Admin</span>
                        </Link>
                      </div>
                    )}

                    <div className="py-2 border-b border-[#EDEFF4] dark:border-[#2E3856]">
                      <button
                        type="button"
                        onClick={handleLogout}
                        role="menuitem"
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        <span>Đăng xuất</span>
                      </button>
                    </div>

                    <div className="py-2">
                      <Link
                        to={`${profilePath}?tab=settings`}
                        role="menuitem"
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        <span>Quyền riêng tư</span>
                      </Link>
                      <Link
                        to="/settings"
                        role="menuitem"
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
                      >
                        <span>Giúp đỡ và phản hồi</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="text-sm font-bold text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#202140] px-4 py-2 rounded-full transition-colors"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="text-sm font-bold bg-[#4255FF] hover:bg-[#3545E0] text-white px-4 py-2 rounded-full transition-colors"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Body: Expandable Fixed-Icon Left Rail (No visible scrollbar) + Main Content */}
      <div className="flex flex-1 min-h-0">
        {/* Desktop Sidebar */}
        {!hideSidebar && (
          <aside
            className={`font-hurme hidden lg:flex flex-col bg-white dark:bg-[#0A082D] sticky top-16 h-[calc(100vh-4rem)] shrink-0 overflow-x-hidden overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pl-3 pt-4 pb-3 transition-[width,padding,background-color,border-color,color] duration-200 ease-out ${
              sidebarCollapsed ? 'w-[64px] pr-3' : 'w-[236px] pr-6'
            }`}
          >
          {/* Primary Nav */}
          <nav className="space-y-1">
            {primaryNavItems.map((item) => renderFixedRailItem(item, sidebarCollapsed))}

            {isAuthenticated && (
              <div className="relative">
                <button
                  ref={notifBtnRef}
                  data-notif-toggle="true"
                  type="button"
                  onClick={() => {
                    if (notifBtnRef.current) {
                      setNotifAnchorRect(notifBtnRef.current.getBoundingClientRect());
                    }
                    setNotifOpen((prev) => !prev);
                  }}
                  title={sidebarCollapsed ? 'Thông báo' : undefined}
                  className={`font-hurme w-full flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] transition-colors cursor-pointer ${
                    notifOpen
                      ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
                      : 'text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white'
                  }`}
                >
                  <span className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                    <SidebarBellIcon className="w-6 h-6" />
                    {unreadNotifCount > 0 && (
                      <span className="absolute top-[7px] right-[7px] w-[8px] h-[8px] rounded-full bg-[#EF4444] ring-2 ring-white dark:ring-[#0A082D]" />
                    )}
                  </span>
                  <span
                    className={`whitespace-nowrap overflow-hidden transition-all duration-200 ${
                      sidebarCollapsed ? 'w-0 opacity-0' : 'pl-2 pr-3 opacity-100'
                    }`}
                  >
                    Thông báo
                  </span>
                </button>

                <NotificationPopover
                  open={notifOpen}
                  anchorRect={notifAnchorRect}
                  onClose={() => setNotifOpen(false)}
                  onUnreadCountChange={setUnreadNotifCount}
                />
              </div>
            )}
          </nav>

          {/* Divider */}
          <div
            className={`${
              isTeacher ? 'my-6' : 'my-4'
            } border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out`}
          />

          {isTeacher ? (
            <>
              {/* "Lớp học của bạn" (Teacher) */}
              <div>
                <div
                  className={`overflow-hidden transition-all duration-200 ease-out ${
                    sidebarCollapsed ? 'max-h-0 opacity-0 mb-0' : 'max-h-8 opacity-100 mb-3'
                  }`}
                >
                  <p className="px-2 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] whitespace-nowrap">
                    Lớp học của bạn
                  </p>
                </div>

                <nav className="space-y-1">
                  {classes.map((cls) => renderSidebarClassItem(cls, sidebarCollapsed))}

                  <button
                    type="button"
                    onClick={() => setCreateClassModalOpen(true)}
                    title={sidebarCollapsed ? 'Lớp học mới' : undefined}
                    className="font-hurme w-full flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#202140] transition-colors"
                  >
                    <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                      <Plus className="w-6 h-6" strokeWidth={1.85} />
                    </span>
                    <span
                      className={`whitespace-nowrap overflow-hidden transition-all duration-200 ${
                        sidebarCollapsed ? 'w-0 opacity-0' : 'pl-2 pr-3 opacity-100'
                      }`}
                    >
                      Lớp học mới
                    </span>
                  </button>
                </nav>
              </div>

              {/* Divider */}
              <div className="my-6 border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out" />

              {/* "Công cụ giáo viên" (Teacher) */}
              <div>
                <div
                  className={`overflow-hidden transition-all duration-200 ease-out ${
                    sidebarCollapsed ? 'max-h-0 opacity-0 mb-0' : 'max-h-8 opacity-100 mb-3'
                  }`}
                >
                  <p className="px-2 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] whitespace-nowrap">
                    Công cụ giáo viên
                  </p>
                </div>

                <nav className="space-y-1">
                  <NavLink
                    to="/teacher?action=assign"
                    title={sidebarCollapsed ? 'Chỉ định hoạt động' : undefined}
                    className={({ isActive }) => {
                      const active =
                        isActive && location.search.includes('action=assign');
                      return `font-hurme group flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] transition-colors duration-200 ease-out ${
                        active
                          ? 'bg-[#E6F9F0] text-[#0F7B4E] dark:bg-[#12382B] dark:text-[#5CE0A8]'
                          : 'text-[#586380] hover:bg-[#E6F9F0] hover:text-[#0F7B4E] dark:text-[#A8B1D1] dark:hover:bg-[#12382B] dark:hover:text-[#5CE0A8]'
                      }`;
                    }}
                  >
                    <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                      <SidebarAssignActivityIcon className="w-6 h-6" />
                    </span>
                    <span
                      className={`whitespace-nowrap overflow-hidden transition-all duration-200 ${
                        sidebarCollapsed ? 'w-0 opacity-0' : 'pl-2 pr-3 opacity-100'
                      }`}
                    >
                      Chỉ định hoạt động
                    </span>
                  </NavLink>
                </nav>
              </div>
            </>
          ) : (
            <>
              {/* "Bắt đầu tại đây" — expands downward & pushes items below */}
              <div>
                <div
                  className={`overflow-hidden transition-all duration-200 ease-out ${
                    sidebarCollapsed ? 'max-h-0 opacity-0 mb-0' : 'max-h-8 opacity-100 mb-3'
                  }`}
                >
                  <p className="px-2 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] whitespace-nowrap">
                    Bắt đầu tại đây
                  </p>
                </div>

                <nav className="space-y-1">
                  {startHereItems.map((item) => renderFixedRailItem(item, sidebarCollapsed))}

                  {/* Nút Tham gia phòng Live ngay dưới Trò chơi */}
                  <button
                    type="button"
                    onClick={() => navigate('/live/join')}
                    title={sidebarCollapsed ? 'Tham gia Live' : undefined}
                    className="font-hurme w-full group flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white transition-colors"
                  >
                    <span className="w-10 h-10 shrink-0 flex items-center justify-center text-[#586380] group-hover:text-[#4255FF] dark:text-[#A8B1D1] dark:group-hover:text-white transition-colors">
                      <SidebarLiveIcon className="w-6 h-6" />
                    </span>
                    <span
                      className={`whitespace-nowrap overflow-hidden transition-all duration-200 text-left ${
                        sidebarCollapsed ? 'w-0 opacity-0' : 'pl-2 pr-3 opacity-100'
                      }`}
                    >
                      Tham gia Live
                    </span>
                  </button>
                </nav>
              </div>

              {/* Divider */}
              <div className="my-4 border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out" />

              {/* "Thư mục của bạn" */}
              <div>
                <div
                  className={`overflow-hidden transition-all duration-200 ease-out ${
                    sidebarCollapsed ? 'max-h-0 opacity-0 mb-0' : 'max-h-8 opacity-100 mb-3'
                  }`}
                >
                  <p className="px-2 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] whitespace-nowrap">
                    Thư mục của bạn
                  </p>
                </div>

                <nav className="space-y-1">
                  {isAuthenticated &&
                    folders.map((folder) => renderSidebarFolderItem(folder, sidebarCollapsed))}

                  <button
                    type="button"
                    onClick={handleOpenNewFolder}
                    title={sidebarCollapsed ? 'Thư mục mới' : undefined}
                    className="font-hurme w-full flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white transition-colors"
                  >
                    <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                      <Plus className="w-6 h-6" strokeWidth={1.85} />
                    </span>
                    <span
                      className={`whitespace-nowrap overflow-hidden transition-all duration-200 ${
                        sidebarCollapsed ? 'w-0 opacity-0' : 'pl-2 pr-3 opacity-100'
                      }`}
                    >
                      Thư mục mới
                    </span>
                  </button>
                </nav>
              </div>
            </>
          )}

          {/* Admin shortcut if applicable */}
          {workspaceItems.length > 0 && (
            <>
              <div className="my-4 border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out" />
              <div>
                <div
                  className={`overflow-hidden transition-all duration-200 ease-out ${
                    sidebarCollapsed ? 'max-h-0 opacity-0 mb-0' : 'max-h-8 opacity-100 mb-3'
                  }`}
                >
                  <p className="px-2 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] whitespace-nowrap">
                    Quản trị
                  </p>
                </div>
                <nav className="space-y-1">
                  {workspaceItems.map((item) => renderFixedRailItem(item, sidebarCollapsed))}
                </nav>
              </div>
            </>
          )}
          </aside>
        )}

        {/* Slide-over Drawer Overlay (Mobile, or Desktop when hideSidebar=true) */}
        <div
          aria-hidden={!mobileDrawerOpen}
          className={`fixed inset-0 z-50 flex transition-opacity duration-300 ${
            hideSidebar ? '' : 'lg:hidden'
          } ${mobileDrawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          <div
            className="fixed inset-0 bg-black/45 transition-opacity duration-300"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside
            className={`font-hurme relative w-[236px] max-w-[82vw] bg-white dark:bg-[#0A082D] h-full shadow-2xl flex flex-col justify-between pl-3 pr-6 pt-4 pb-3 z-10 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transform transition-[transform,background-color,border-color,color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              mobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
              <div>
                <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-[#EDEFF4] dark:border-[#2E3856]">
                  <Link to="/" className="flex items-center gap-2">
                    <img
                      src={smartflashLogo}
                      alt="ELearnX"
                      className="w-7 h-7 rounded-lg object-contain"
                    />
                    <span className="text-[19px] leading-none font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white">
                      ELearnX
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setMobileDrawerOpen(false)}
                    className="p-2 rounded-full text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#202140]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="space-y-1">
                  {primaryNavItems.map((item) => renderFixedRailItem(item, false))}
                </nav>

                <div
                  className={`${
                    isTeacher ? 'my-6' : 'my-4'
                  } border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out`}
                />

                {isTeacher ? (
                  <>
                    <p className="px-2 mb-3 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Lớp học của bạn
                    </p>
                    <nav className="space-y-1">
                      {classes.map((cls) => renderSidebarClassItem(cls, false))}

                      <button
                        type="button"
                        onClick={() => {
                          setMobileDrawerOpen(false);
                          setCreateClassModalOpen(true);
                        }}
                        className="font-hurme w-full flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#202140]"
                      >
                        <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                          <Plus className="w-6 h-6" strokeWidth={1.85} />
                        </span>
                        <span className="pl-2 pr-3">Lớp học mới</span>
                      </button>
                    </nav>

                    <div className="my-6 border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out" />
                    <p className="px-2 mb-3 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Công cụ giáo viên
                    </p>
                    <nav className="space-y-1">
                      <NavLink
                        to="/teacher?action=assign"
                        onClick={() => setMobileDrawerOpen(false)}
                        className={({ isActive }) => {
                          const active =
                            isActive && location.search.includes('action=assign');
                          return `font-hurme flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] transition-colors ${
                            active
                              ? 'bg-[#E6F9F0] text-[#0F7B4E] dark:bg-[#12382B] dark:text-[#5CE0A8]'
                              : 'text-[#586380] hover:bg-[#E6F9F0] hover:text-[#0F7B4E] dark:text-[#A8B1D1] dark:hover:bg-[#12382B] dark:hover:text-[#5CE0A8]'
                          }`;
                        }}
                      >
                        <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                          <SidebarAssignActivityIcon className="w-6 h-6" />
                        </span>
                        <span className="pl-2 pr-3">Chỉ định hoạt động</span>
                      </NavLink>
                    </nav>
                  </>
                ) : (
                  <>
                    <p className="px-2 mb-3 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Bắt đầu tại đây
                    </p>
                    <nav className="space-y-1">
                      {startHereItems.map((item) => renderFixedRailItem(item, false))}
                      <button
                        type="button"
                        onClick={() => {
                          setMobileDrawerOpen(false);
                          navigate('/live/join');
                        }}
                        className="font-hurme w-full flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#202140] dark:hover:text-white transition-colors"
                      >
                        <span className="w-10 h-10 shrink-0 flex items-center justify-center text-[#586380] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:text-white">
                          <SidebarLiveIcon className="w-6 h-6" />
                        </span>
                        <span className="pl-2 pr-3">
                          Tham gia Live
                        </span>
                      </button>
                    </nav>

                    <div className="my-4 border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out" />
                    <p className="px-2 mb-3 text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Thư mục của bạn
                    </p>
                    <nav className="space-y-1">
                      {isAuthenticated &&
                        folders.map((folder) => renderSidebarFolderItem(folder, false))}
                      <button
                        type="button"
                        onClick={handleOpenNewFolder}
                        className="font-hurme w-full flex items-center h-[40px] rounded-lg text-[14px] font-semibold tracking-[-0.01em] leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#202140]"
                      >
                        <span className="w-10 h-10 shrink-0 flex items-center justify-center">
                          <Plus className="w-6 h-6" strokeWidth={1.85} />
                        </span>
                        <span className="pl-2 pr-3">Thư mục mới</span>
                      </button>
                    </nav>
                  </>
                )}

                {workspaceItems.length > 0 && (
                  <>
                    <div className="my-4 border-t-[3px] border-[#EDEFF4] dark:border-[#2E3856] transition-colors duration-200 ease-out" />
                    <nav className="space-y-1">
                      {workspaceItems.map((item) => renderFixedRailItem(item, false))}
                    </nav>
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-[#EDEFF4] dark:border-[#2E3856]">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-quizlet-red hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Đăng xuất</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/login"
                      className="text-center py-2.5 rounded-full border border-[#D9DDE8] dark:border-[#2E3856] text-sm font-bold text-[#282E3E] dark:text-white"
                    >
                      Đăng nhập
                    </Link>
                    <Link
                      to="/register"
                      className="text-center py-2.5 rounded-full bg-[#4255FF] text-sm font-bold text-white"
                    >
                      Đăng ký
                    </Link>
                  </div>
                )}
              </div>
          </aside>
        </div>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Bottom soft fade bar: always visible, capped at bottom edge of AI button (18px) */}
      <div
        aria-hidden="true"
        className="fixed bottom-0 left-0 right-0 h-[18px] pointer-events-none z-30 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#0A082D] dark:via-[#0A082D]/85 to-transparent"
      />

      {/* Quick Create Folder Modal from Sidebar */}
      <FolderModal
        open={sidebarFolderModalOpen}
        initialFolder={null}
        onClose={() => setSidebarFolderModalOpen(false)}
        onSaved={(created) => {
          if (created?.id) {
            navigate(`/folders/${created.id}`);
          }
        }}
      />

      {/* Quick Create Class Modal (Teacher) */}
      <CreateClassModal
        open={createClassModalOpen}
        onClose={() => setCreateClassModalOpen(false)}
        onCreated={(payload) => {
          if (!user?.id) return;
          const created = addClass(user.id, payload);
          if (created?.id) {
            navigate(`/classes/${created.id}`);
          }
        }}
      />

      {/* Quick Join Live Game Modal */}
      <JoinLiveModal
        open={joinLiveModalOpen}
        onClose={() => setJoinLiveModalOpen(false)}
      />
    </div>
  );
}
