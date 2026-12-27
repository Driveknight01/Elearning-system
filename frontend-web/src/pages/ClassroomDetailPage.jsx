import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Plus,
  MoreHorizontal,
  Mail,
  Link2,
  X,
  Check,
  Trash2,
  Users,
  BookOpen,
  BarChart3,
  Wrench,
  ChevronDown,
  ChevronUp,
  Forward,
  AlertTriangle,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { SidebarAssignActivityIcon } from '../components/layout/SidebarIcons';
import { TeacherLiveBarsIcon } from '../components/sets/StudyModeSelector';
import {
  FlashcardsModeImgIcon,
  LearnModeImgIcon,
  TestModeImgIcon,
  BlastModeIcon,
  MatchModeIcon,
} from '../components/study/StudyModeDropdown';
import { useClassStore } from '../store/useClassStore';
import { useAuthStore } from '../store/useAuthStore';
import UserAvatar from '../components/common/UserAvatar';
import classPlusIcon from '../assets/icons/class-plus.png';
import classSchoolIcon from '../assets/icons/class-school.png';
import classGoogleIcon from '../assets/icons/class-google.png';
import classMailIcon from '../assets/icons/class-mail.png';
import classAddSetIcon from '../assets/icons/class-add-set.png';
import classAddFolderIcon from '../assets/icons/class-add-folder.png';
import classMenuEditIcon from '../assets/icons/class-menu-edit.png';
import classMenuInviteIcon from '../assets/icons/class-menu-invite.png';
import classMenuBellIcon from '../assets/icons/class-menu-bell.png';
import classMenuUnpinIcon from '../assets/icons/class-menu-unpin.png';
import classMenuTrashIcon from '../assets/icons/class-menu-trash.png';
import classMenuClearMembersIcon from '../assets/icons/class-menu-clear-members.png';

function SchoolBuildingIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v3" />
      <path d="M12 3l2.5 1.2L12 5.4" fill="currentColor" stroke="none" />
      <path d="M4 20h16" />
      <path d="M6 20v-7.5l6-4.5 6 4.5V20" />
      <path d="M3.5 20v-6l2.5-1.5" />
      <path d="M20.5 20v-6L18 12.5" />
      <path d="M10 20v-4a2 2 0 0 1 4 0v4" />
      <circle cx="12" cy="11.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function GoogleClassroomIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="3" width="20" height="18" rx="2.5" fill="#F4B400" />
      <rect x="3.8" y="4.8" width="16.4" height="14.4" rx="1.4" fill="#0F9D58" />
      <circle cx="12" cy="10.2" r="2.1" fill="#FFFFFF" />
      <path d="M8.5 15.6c0-1.65 1.55-2.7 3.5-2.7s3.5 1.05 3.5 2.7v.6h-7v-.6Z" fill="#FFFFFF" />
      <circle cx="7.4" cy="11.3" r="1.25" fill="#A7F3D0" />
      <circle cx="16.6" cy="11.3" r="1.25" fill="#A7F3D0" />
      <rect x="13.5" y="17.2" width="4.5" height="1.4" rx="0.7" fill="#FFFFFF" />
    </svg>
  );
}

const CLASS_TABS = [
  { id: 'materials', label: 'Tài liệu học' },
  { id: 'members', label: 'Thành viên' },
  { id: 'tools', label: 'Công cụ học' },
  { id: 'progress', label: 'Tiến độ' },
];

const STUDY_TOOLS_SECTIONS = [
  {
    id: 'games',
    title: 'Trò chơi',
    items: [
      {
        id: 'live',
        title: 'ELearnX Live',
        description:
          'là một trò chơi cộng tác nhiều người chơi, giúp người chơi nắm vững tài liệu bạn đang giảng dạy.',
        Icon: TeacherLiveBarsIcon,
        previewTo: '/games',
        startTo: '/games',
      },
      {
        id: 'blast',
        title: 'Blast',
        description:
          'là một trò chơi cạnh tranh trong đó học sinh phá hủy nhiều câu trả lời đúng nhất trước khi hết giờ.',
        Icon: BlastModeIcon,
        previewTo: '/games',
        startTo: '/games',
      },
      {
        id: 'match',
        title: 'Ghép thẻ',
        description:
          'thu hút học sinh vào một trò chơi có nhịp độ nhanh, tại đó các em ganh đua với nhau để ghép các thuật ngữ và định nghĩa.',
        Icon: MatchModeIcon,
        previewTo: '/games',
        startTo: '/games',
      },
    ],
  },
  {
    id: 'review',
    title: 'Ôn tập và ghi nhớ',
    items: [
      {
        id: 'flashcards',
        title: 'Thẻ ghi nhớ',
        description:
          'giúp học sinh củng cố tài liệu bằng cách chủ động gợi nhớ ôn tập.',
        Icon: FlashcardsModeImgIcon,
        previewTo: '/library?tab=sets',
        startTo: '/library?tab=sets',
      },
      {
        id: 'learn',
        title: 'Học',
        description:
          'giúp học sinh ôn luyện tài liệu của bạn dưới dạng câu hỏi trắc nghiệm và hỏi đáp ngắn.',
        Icon: LearnModeImgIcon,
        previewTo: '/library?tab=sets',
        startTo: '/library?tab=sets',
      },
      {
        id: 'test',
        title: 'Kiểm tra',
        description:
          'cho phép học sinh làm các bài đánh giá mô phỏng với chất lượng cao. Phân tích điểm mạnh và điểm yếu.',
        Icon: TestModeImgIcon,
        previewTo: '/library?tab=sets',
        startTo: '/library?tab=sets',
      },
    ],
  },
];

export default function ClassroomDetailPage() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { classes, loadClasses, deleteClass, addPendingInvites, removePendingInvite } = useClassStore();

  const [activeTab, setActiveTab] = useState('materials');
  const [showInfoBanner, setShowInfoBanner] = useState(true);
  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [inviteEmailsText, setInviteEmailsText] = useState('');
  const [inviteStatus, setInviteStatus] = useState(null); // { sent, total } | null
  const [pendingExpanded, setPendingExpanded] = useState(true);
  const [openInviteMenuEmail, setOpenInviteMenuEmail] = useState(null);
  const plusMenuRef = useRef(null);
  const moreMenuRef = useRef(null);
  const emailTextareaRef = useRef(null);

  useEffect(() => {
    if (user?.id) {
      loadClasses(user.id);
    }
  }, [user?.id, loadClasses]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target)) {
        setPlusMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      if (!e.target.closest?.('[data-invite-menu]')) {
        setOpenInviteMenuEmail(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const classroom = classes.find((c) => String(c.id) === String(classId));
  const pendingInvites = Array.isArray(classroom?.pendingInvites)
    ? classroom.pendingInvites
    : [];

  const parsedInviteEmails = Array.from(
    new Set(
      inviteEmailsText
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 200);

  const handleSendInvites = () => {
    if (!classroom || !user?.id || parsedInviteEmails.length === 0) return;
    addPendingInvites(user.id, classroom.id, parsedInviteEmails);
    setInviteStatus({
      sent: parsedInviteEmails.length,
      total: parsedInviteEmails.length,
    });
    setPendingExpanded(true);
  };

  const handleCopyInviteLink = async () => {
    if (!classroom) return;
    const url = `${window.location.origin}/classes/${classroom.id}?code=${classroom.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard fallback ignored
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleDeleteClass = () => {
    if (!classroom || !user?.id) return;
    deleteClass(user.id, classroom.id);
    setMoreMenuOpen(false);
    navigate('/');
  };

  return (
    <MainLayout>
      <div className="font-hurme w-full max-w-[963px] min-h-[calc(100vh-4rem)] flex flex-col justify-between px-5 sm:px-[48px] pt-[52px] sm:pt-[63px] pb-0">
        {!classroom ? (
          <div className="py-16 text-center">
            <h1 className="text-[24px] font-bold text-[#282E3E] dark:text-white">
              Không tìm thấy lớp học
            </h1>
            <p className="mt-2 text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
              Lớp học có thể đã bị xóa hoặc chưa được tạo trên tài khoản này.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center justify-center h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition-colors"
            >
              Về trang chủ
            </Link>
          </div>
        ) : (
          <div className="w-full max-w-[867px]">
            {/* Row 1: Class Title + Action Buttons (+ and ...) */}
            <div className="flex items-center justify-between gap-4">
              <h1 className="text-[28px] sm:text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white m-0 truncate">
                {classroom.name}
              </h1>

              <div className="flex items-center gap-[16px] shrink-0">
                {/* + Dropdown */}
                <div className="relative" ref={plusMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setPlusMenuOpen((prev) => !prev);
                      setMoreMenuOpen(false);
                    }}
                    title="Thêm tài liệu học"
                    aria-label="Thêm tài liệu học"
                    aria-expanded={plusMenuOpen}
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#202140] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition-colors cursor-pointer ${
                      plusMenuOpen ? 'bg-[#EDEFF4] dark:bg-[#202140]' : ''
                    }`}
                  >
                    <img
                      src={classPlusIcon}
                      alt=""
                      aria-hidden="true"
                      className="w-5 h-5 object-contain dark:brightness-150"
                    />
                  </button>

                  {plusMenuOpen && (
                    <div
                      role="menu"
                      className="font-hurme absolute right-0 mt-2 w-[236px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden py-2 z-40"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          navigate('/sets/create?new=1');
                        }}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classAddSetIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-6 h-6 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Thêm học phần</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPlusMenuOpen(false);
                          navigate('/library?tab=folders');
                        }}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classAddFolderIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-6 h-6 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Thêm thư mục</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* ... Dropdown */}
                <div className="relative" ref={moreMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen((prev) => !prev);
                      setPlusMenuOpen(false);
                    }}
                    title="Tùy chọn lớp học"
                    aria-label="Tùy chọn lớp học"
                    aria-expanded={moreMenuOpen}
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#202140] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition-colors cursor-pointer ${
                      moreMenuOpen ? 'bg-[#EDEFF4] dark:bg-[#202140]' : ''
                    }`}
                  >
                    <MoreHorizontal className="w-6 h-6" strokeWidth={2} />
                  </button>

                  {moreMenuOpen && (
                    <div
                      role="menu"
                      className="font-hurme absolute right-0 mt-2 w-[251px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden py-2 z-40"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setMoreMenuOpen(false)}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classMenuEditIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-5 h-5 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setActiveTab('members');
                          setTimeout(() => emailTextareaRef.current?.focus(), 50);
                        }}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classMenuInviteIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-5 h-5 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Mời</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setMoreMenuOpen(false)}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classMenuBellIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-5 h-5 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Thông báo</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setMoreMenuOpen(false)}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classMenuUnpinIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-5 h-5 shrink-0 object-contain dark:brightness-150"
                        />
                        <span>Bỏ ghim khỏi thanh lề</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setMoreMenuOpen(false)}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <AlertTriangle
                          className="w-5 h-5 shrink-0 text-[#586380] dark:text-[#A8B1D1]"
                          strokeWidth={1.9}
                        />
                        <span>Báo cáo</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleDeleteClass}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#B00020] dark:text-red-400 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classMenuTrashIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-5 h-5 shrink-0 object-contain"
                        />
                        <span>Xóa</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => setMoreMenuOpen(false)}
                        className="font-hurme w-full h-[40px] py-[8px] px-[24px] flex items-center gap-[16px] text-[15px] font-semibold leading-[22px] text-[#B00020] dark:text-red-400 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                      >
                        <img
                          src={classMenuClearMembersIcon}
                          alt=""
                          aria-hidden="true"
                          className="w-5 h-5 shrink-0 object-contain"
                        />
                        <span>Xoá mọi thành viên</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Row 2: School Name (16px below title) */}
            {classroom.schoolName && (
              <div className="mt-[16px] flex items-center gap-[8px] text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                <img
                  src={classSchoolIcon}
                  alt=""
                  aria-hidden="true"
                  className="w-6 h-6 shrink-0 object-contain dark:brightness-150"
                />
                <span>{classroom.schoolName}</span>
              </div>
            )}

            {/* Row 3: 4 Underline Tabs (2px divider bar, 3px blue active bar on top of divider) */}
            <div className="mt-[32px] border-b-[2px] border-[#EDEFF4] dark:border-[#2E3856] flex items-center gap-[32px]">
              {CLASS_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`font-hurme relative h-[40px] shrink-0 flex items-center text-[14px] font-semibold leading-[20px] transition-colors cursor-pointer ${
                      isActive
                        ? "text-[#282E3E] dark:text-white after:content-[''] after:absolute after:inset-x-0 after:-bottom-[2px] after:h-[2px] after:bg-[#4255FF]"
                        : 'text-[#586380] dark:text-[#A8B1D1] hover:text-[#4255FF] dark:hover:text-[#93A3FF]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Row 4: Invite Buttons — hidden on Tools tab; 2 columns on Members tab, 3 pills on Materials/Progress tabs */}
            {activeTab !== 'tools' && (activeTab === 'members' ? (
              <div className="mt-[32px] grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
                <div>
                  <h2 className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white m-0 mb-[16px]">
                    Mời bằng nền tảng giáo dục của bạn
                  </h2>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="font-hurme w-full h-[56px] p-[16px] rounded-[200px] bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
                  >
                    <img
                      src={classGoogleIcon}
                      alt=""
                      aria-hidden="true"
                      className="w-6 h-6 shrink-0 object-contain"
                    />
                    <span>Mời bằng Google</span>
                  </button>
                </div>

                <div>
                  <h2 className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white m-0 mb-[16px]">
                    Mời bằng cách chia sẻ liên kết
                  </h2>
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className="font-hurme w-full h-[56px] p-[16px] rounded-[200px] bg-[#4255FF] hover:bg-[#3545E0] text-white text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-5 h-5 shrink-0" strokeWidth={2.4} />
                        <span>Đã chép liên kết</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="w-5 h-5 shrink-0" strokeWidth={2.2} />
                        <span>Chép liên kết</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-[32px] grid grid-cols-1 sm:grid-cols-3 gap-[16px]">
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="font-hurme h-[56px] p-[16px] rounded-[200px] bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
                >
                  <img
                    src={classGoogleIcon}
                    alt=""
                    aria-hidden="true"
                    className="w-6 h-6 shrink-0 object-contain"
                  />
                  <span>Mời bằng Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('members');
                    setTimeout(() => emailTextareaRef.current?.focus(), 50);
                  }}
                  className="font-hurme h-[56px] p-[16px] rounded-[200px] bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
                >
                  <img
                    src={classMailIcon}
                    alt=""
                    aria-hidden="true"
                    className="w-6 h-6 shrink-0 object-contain dark:brightness-150"
                  />
                  <span>Mời bằng email</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="font-hurme h-[56px] p-[16px] rounded-[200px] bg-[#4255FF] hover:bg-[#3545E0] text-white text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-5 h-5 shrink-0" strokeWidth={2.4} />
                      <span>Đã chép liên kết</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-5 h-5 shrink-0" strokeWidth={2.2} />
                      <span>Chép liên kết</span>
                    </>
                  )}
                </button>
              </div>
            ))}

            {/* Row 5: Pastel Gradient Info Banner (hidden on Tools tab) */}
            {activeTab !== 'tools' && showInfoBanner && (
              <div
                style={{
                  backgroundImage:
                    'linear-gradient(90deg, rgb(250, 255, 187), rgb(196, 246, 224))',
                }}
                className="mt-[32px] relative min-h-[64px] p-[16px] pr-12 rounded-[16px] flex items-center justify-center dark:opacity-90"
              >
                <div className="flex items-center justify-center gap-2.5 text-[16px] font-semibold leading-[24px] text-[#282E3E] text-center">
                  <SidebarAssignActivityIcon className="w-5 h-5 shrink-0 text-[#282E3E]" />
                  <span>
                    Khi bạn bắt đầu sử dụng các hoạt động, bạn sẽ tìm thấy chúng{' '}
                    <Link
                      to="/library"
                      className="text-[#4255FF] hover:underline"
                    >
                      trong thư viện của bạn
                    </Link>
                    .
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowInfoBanner(false)}
                  aria-label="Đóng thông báo"
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-[#586380] hover:bg-black/5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2.2} />
                </button>
              </div>
            )}

            {/* Subtle divider below banner (only for Materials & Progress tabs) */}
            {activeTab !== 'members' && activeTab !== 'tools' && (
              <div className="mt-[57px] border-t border-[#EDEFF4] dark:border-[#2E3856]" />
            )}

            {/* Tab Content Area */}
            <div>
              {activeTab === 'materials' && (
                <div className="pt-[24px] pb-12 flex flex-col items-center text-center">
                  <p className="w-full max-w-[867px] pt-[24px] text-[24px] font-bold leading-[32px] text-[#586380] dark:text-[#E2E8F0] text-center">
                    Học phần giúp các thành viên trong lớp dễ dàng nghiên cứu nội dung của bạn trong các hoạt động như Học và Kiểm tra.
                  </p>
                  <Link
                    to="/sets/create?new=1"
                    className="mt-[24px] min-w-[166px] h-[48px] px-6 rounded-[200px] bg-[#4255FF] hover:bg-[#3545E0] text-white text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors"
                  >
                    Thêm học phần
                  </Link>
                  <Link
                    to="/explore"
                    className="mt-[26px] text-[16px] font-semibold leading-[24px] text-[#4255FF] dark:text-[#93A3FF] hover:underline"
                  >
                    Tìm học phần
                  </Link>
                </div>
              )}

              {activeTab === 'members' && (
                <div className="mt-[32px]">
                  <h2 className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white m-0">
                    Mời qua email
                  </h2>

                  <div
                    className={`mt-[18px] w-full min-h-[97px] py-[8px] px-[16px] rounded-[8px] transition-all border-2 ${
                      inviteStatus
                        ? 'bg-[#F6F7FB]/60 dark:bg-[#202140] border-[#18AE79] dark:border-[#22C58B]'
                        : 'bg-white dark:bg-[#202140] border-[#EDEFF4] dark:border-[#2E3856] focus-within:border-[#98A4FF] dark:focus-within:border-[#6C7BFF] focus-within:shadow-[0_0_0_1px_rgba(152,164,255,0.35)]'
                    }`}
                  >
                    {inviteEmailsText.trim() && (
                      <div className="font-hurme text-[12px] font-semibold leading-[16px] text-[#282E3E] dark:text-[#E2E8F0] pt-[2px] pb-[4px]">
                        Mời đại trà (tối đa 200 email)
                      </div>
                    )}
                    <textarea
                      ref={emailTextareaRef}
                      rows={2}
                      value={inviteEmailsText}
                      onChange={(e) => {
                        setInviteEmailsText(e.target.value);
                        if (inviteStatus) setInviteStatus(null);
                      }}
                      placeholder="Nhập tên người dùng hoặc địa chỉ email (ngăn cách bởi dấu phẩy hay xuống dòng)"
                      className="font-hurme w-full min-h-[60px] pt-[4px] pr-[24px] pb-[12px] pl-0 bg-transparent text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white placeholder:font-hurme placeholder:font-semibold placeholder:text-[#939BB4] outline-none resize-none"
                    />
                  </div>

                  <div className="mt-[18px] mb-[24px] flex items-center justify-end gap-4 leading-[24px]">
                    {inviteStatus ? (
                      <span className="font-hurme text-[14px] font-semibold leading-[24px] text-[#0F7B4E] dark:text-[#5CE0A8]">
                        {inviteStatus.sent}/{inviteStatus.total} lời mời đã được gửi thành công!
                      </span>
                    ) : (
                      <span className="font-hurme text-[14px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1]">
                        Giới hạn 200 email
                      </span>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={parsedInviteEmails.length === 0}
                      onClick={handleSendInvites}
                      className={`font-hurme h-[48px] px-7 rounded-[200px] inline-flex items-center justify-center gap-2 text-[15px] font-semibold transition-colors ${
                        parsedInviteEmails.length > 0
                          ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white cursor-pointer'
                          : 'bg-[#F6F7FB] dark:bg-[#202140] text-[#C8CEDE] dark:text-[#586380] cursor-not-allowed'
                      }`}
                    >
                      <Forward className="w-5 h-5 shrink-0" strokeWidth={2.1} />
                      <span>
                        {parsedInviteEmails.length > 0
                          ? `Gửi lời mời (${parsedInviteEmails.length})`
                          : 'Gửi lời mời'}
                      </span>
                    </button>
                  </div>

                  {/* Pending Invitations List */}
                  {pendingInvites.length > 0 && (
                    <div className="mt-[40px] border-t border-[#EDEFF4] dark:border-[#2E3856] pt-[24px]">
                      <button
                        type="button"
                        onClick={() => setPendingExpanded((prev) => !prev)}
                        className="font-hurme w-full pb-[16px] flex items-center justify-between text-[16px] font-semibold leading-[24px] text-[#2E3856] dark:text-white cursor-pointer focus:outline-none"
                      >
                        <span>{pendingInvites.length} lời mời đang chờ</span>
                        {pendingExpanded ? (
                          <ChevronUp className="w-5 h-5 text-[#282E3E] dark:text-white shrink-0" strokeWidth={2.2} />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-[#282E3E] dark:text-white shrink-0" strokeWidth={2.2} />
                        )}
                      </button>

                      {pendingExpanded && (
                        <div className="divide-y divide-[#EDEFF4]/60 dark:divide-[#2E3856]/60">
                          {pendingInvites.map((invite) => (
                            <div
                              key={invite.email}
                              className="min-h-[48px] pl-[57px] pr-[8px] py-3 flex items-center justify-between gap-4"
                            >
                              <span className="font-hurme text-[15px] font-semibold leading-[24px] text-[#282E3E] dark:text-white truncate">
                                {invite.email}
                              </span>

                              <div className="flex items-center gap-[8px] shrink-0">
                                <span className="font-hurme text-[14px] font-normal leading-[20px] text-[#586380] dark:text-[#A8B1D1] mr-[8px]">
                                  Đã mời
                                </span>
                                <div className="relative" data-invite-menu>
                                  <button
                                    type="button"
                                    aria-label={`Tùy chọn cho ${invite.email}`}
                                    onClick={() =>
                                      setOpenInviteMenuEmail((prev) =>
                                        prev === invite.email ? null : invite.email
                                      )
                                    }
                                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                                  >
                                    <MoreHorizontal className="w-5 h-5" strokeWidth={2} />
                                  </button>

                                  {openInviteMenuEmail === invite.email && (
                                    <div
                                      role="menu"
                                      className="font-hurme absolute right-0 mt-1 w-[190px] bg-white dark:bg-[#0A082D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] overflow-hidden py-1.5 z-40"
                                    >
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenInviteMenuEmail(null);
                                          handleCopyInviteLink();
                                        }}
                                        className="font-hurme w-full h-[40px] px-4 flex items-center gap-3 text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                                      >
                                        <Link2 className="w-4 h-4 shrink-0" />
                                        <span>Chép liên kết</span>
                                      </button>
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenInviteMenuEmail(null);
                                          if (user?.id && classroom?.id) {
                                            removePendingInvite(
                                              user.id,
                                              classroom.id,
                                              invite.email
                                            );
                                          }
                                        }}
                                        className="font-hurme w-full h-[40px] px-4 flex items-center gap-3 text-[14px] font-semibold text-[#B00020] dark:text-red-400 hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4 shrink-0" />
                                        <span>Hủy lời mời</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-6 border-t border-[#EDEFF4] dark:border-[#2E3856]" />
                </div>
              )}

              {activeTab === 'tools' && (
                <div className="mt-[48px]">
                  {STUDY_TOOLS_SECTIONS.map((section, idx) => (
                    <section
                      key={section.id}
                      className={idx === 0 ? '' : 'mt-[34px]'}
                    >
                      <h2 className="font-hurme text-[24px] font-bold leading-[32px] text-[#282E3E] dark:text-white m-0 mb-[16px]">
                        {section.title}
                      </h2>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-[19px]">
                        {section.items.map((tool) => {
                          const IconComp = tool.Icon;
                          return (
                            <div
                              key={tool.id}
                              className="min-h-[155px] p-[16px] rounded-[12px] bg-white dark:bg-[#202140] border-2 border-[#EDEFF4] dark:border-[#2E3856] flex flex-col justify-between leading-[26px]"
                            >
                              <div className="flex items-start gap-[16px]">
                                <IconComp className="w-[48px] h-[48px] shrink-0" />
                                <p className="font-hurme text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#E2E8F0] m-0">
                                  <strong className="font-bold text-[#282E3E] dark:text-white">
                                    {tool.title}
                                  </strong>{' '}
                                  {tool.description}
                                </p>
                              </div>

                              <div className="flex items-center justify-end gap-[16px] mt-4">
                                <button
                                  type="button"
                                  onClick={() => navigate(tool.previewTo)}
                                  className="font-hurme h-[40px] px-4 rounded-full inline-flex items-center justify-center text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                                >
                                  Xem trước
                                </button>
                                <button
                                  type="button"
                                  onClick={() => navigate(tool.startTo)}
                                  className="font-hurme h-[40px] px-4 rounded-full inline-flex items-center justify-center gap-2 text-[14px] font-semibold leading-[20px] text-[#4255FF] dark:text-[#93A3FF] hover:bg-[#EDEFFF] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
                                >
                                  <span>Bắt đầu</span>
                                  <svg
                                    viewBox="0 0 12 12"
                                    className="w-[10px] h-[10px] fill-current shrink-0"
                                    aria-hidden="true"
                                  >
                                    <path d="M2.5 1.5l8 4.5-8 4.5V1.5z" />
                                  </svg>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
              )}

              {activeTab === 'progress' && (
                <div className="pt-[24px] pb-12 flex flex-col items-center text-center">
                  <p className="w-full max-w-[867px] pt-[24px] text-[24px] font-bold leading-[32px] text-[#586380] dark:text-[#E2E8F0] text-center m-0">
                    Thêm học phần vào lớp này
                  </p>
                  <Link
                    to="/sets/create?new=1"
                    className="mt-[24px] min-w-[166px] h-[48px] px-6 rounded-[200px] bg-[#4255FF] hover:bg-[#3545E0] text-white text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors"
                  >
                    Thêm học phần
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Bar: Quyền riêng tư · Điều khoản · Tiếng Việt (sát đáy) */}
        <footer className="mt-12 w-full max-w-[867px] py-[24px] px-0 flex items-center justify-between font-hurme leading-[26px]">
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
            className="font-hurme inline-flex items-center gap-1 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:underline focus:outline-none"
          >
            <span>Tiếng Việt</span>
            <ChevronDown className="w-4 h-4 shrink-0" strokeWidth={2.2} />
          </button>
        </footer>
      </div>
    </MainLayout>
  );
}
