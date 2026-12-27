import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  MoreHorizontal,
  Pencil,
  AlertTriangle,
  LogOut,
  Link2,
  Check,
  Trash2,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import PageFooterBar from '../components/common/PageFooterBar';
import UserAvatar from '../components/common/UserAvatar';
import { SidebarFlashcardsIcon } from '../components/layout/SidebarIcons';
import {
  AddSetToGroupModal,
  RenameGroupModal,
} from '../components/library/StudyGroupModals';
import studyGroupApi from '../api/studyGroupApi';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';
import { extractApiErrorMessage } from '../utils/userHelpers';

function EmptyGroupMaterialsArt({ className = 'w-[305px] sm:w-[335px] h-auto' }) {
  return (
    <svg
      viewBox="0 0 280 184"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Thêm học phần vào nhóm"
    >
      <defs>
        <filter
          id="cardSoftShadow"
          x="-25%"
          y="-25%"
          width="150%"
          height="160%"
          filterUnits="objectBoundingBox"
        >
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#282E3E" floodOpacity="0.10" />
        </filter>
        <radialGradient id="goldPlanetGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFF7DC" />
          <stop offset="38%" stopColor="#F1D596" />
          <stop offset="78%" stopColor="#D7A459" />
          <stop offset="100%" stopColor="#B87E38" />
        </radialGradient>
        <clipPath id="planetClip">
          <circle cx="187" cy="108" r="22" />
        </clipPath>
      </defs>

      {/* Folder back tab & main body (extended down to y=74 so no gap behind rounded corner) */}
      <g transform="rotate(-3.5 106 88)">
        <path
          d="M54 48C54 41.3726 59.3726 36 66 36H106.5C111.2 36 115.6 38.3 118.3 42.2L126 53V74H54V48Z"
          fill="#4255FF"
        />
        <rect x="54" y="50" width="122" height="84" rx="14" fill="#6F80FF" />
      </g>

      {/* Tilted white flashcard */}
      <g filter="url(#cardSoftShadow)" transform="rotate(4.5 164 106)">
        <rect x="102" y="66" width="124" height="80" rx="12" fill="#FFFFFF" />
        {/* Two light gray term lines */}
        <rect x="118" y="96" width="32" height="7" rx="3.5" fill="#DCE0EC" />
        <rect x="118" y="108" width="44" height="7" rx="3.5" fill="#DCE0EC" />
        {/* Golden textured planet circle */}
        <circle cx="187" cy="108" r="22" fill="url(#goldPlanetGrad)" />
        <g clipPath="url(#planetClip)" opacity="0.45">
          <circle cx="197" cy="117" r="7.5" fill="#A66B28" />
          <circle cx="176" cy="121" r="5" fill="#C4893E" />
          <circle cx="194" cy="95" r="3.2" fill="#C4893E" />
          <circle cx="182" cy="102" r="2.2" fill="#B87E38" />
          <circle cx="202" cy="107" r="2" fill="#9E6220" />
          <circle cx="174" cy="97" r="4" fill="#FFFDF5" opacity="0.7" />
        </g>
      </g>
    </svg>
  );
}

export default function StudyGroupDetailPage() {
  const { groupId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [activeTab, setActiveTab] = useState('materials'); // 'materials' | 'members'
  const [detail, setDetail] = useState(null);
  const [mySets, setMySets] = useState([]);
  const [recentSets, setRecentSets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  const [addSetOpen, setAddSetOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [openMemberMenuId, setOpenMemberMenuId] = useState(null);
  const [openSetMenuId, setOpenSetMenuId] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const moreMenuRef = useRef(null);

  const showToast = (text) => {
    setToastMsg(text);
  };

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    if (location.state?.toast) {
      showToast(location.state.toast);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  const loadData = useCallback(async () => {
    if (!groupId) return;
    setLoading(true);
    try {
      const [detailRes, recentRes, mySetsRes] = await Promise.all([
        studyGroupApi.getGroupDetail(groupId),
        flashcardApi.getRecentSets({ page: 0, size: 30 }).catch(() => null),
        flashcardApi.getMySets({ page: 0, size: 50 }).catch(() => null),
      ]);
      setDetail(detailRes?.data || null);
      setRecentSets((recentRes?.data?.content || []).map((item) => item.set).filter(Boolean));
      setMySets(mySetsRes?.data?.content || []);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể tải thông tin nhóm học.'));
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      setOpenMemberMenuId(null);
      setOpenSetMenuId(null);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setOpenMemberMenuId(null);
        setOpenSetMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Deduplicated list of candidate sets (Recents first, then My Sets)
  const candidateSets = useMemo(() => {
    const seen = new Set();
    const list = [];
    [...recentSets, ...mySets].forEach((s) => {
      if (s && !seen.has(s.id)) {
        seen.add(s.id);
        list.push(s);
      }
    });
    return list;
  }, [recentSets, mySets]);

  const sharedSetIds = useMemo(
    () => (detail?.sharedSets || []).map((item) => item.set?.id).filter(Boolean),
    [detail]
  );

  const isOwner = detail?.myRole === 'OWNER' || user?.role === 'ADMIN';

  const handleCopyInviteLink = async () => {
    if (!detail?.inviteCode) return;
    const inviteUrl = `${window.location.origin}/study-groups/join/${detail.inviteCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedLink(true);
      showToast('Đã sao chép liên kết mời nhóm học.');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Không thể sao chép liên kết mời.');
    }
  };

  const handleRemoveSharedSet = async (setId) => {
    setOpenSetMenuId(null);
    setBusy(true);
    try {
      const res = await studyGroupApi.removeSetFromGroup(groupId, setId);
      setDetail(res?.data || detail);
      showToast('Đã gỡ học phần khỏi nhóm.');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể gỡ học phần khỏi nhóm.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveOrDeleteGroup = async () => {
    setMoreMenuOpen(false);
    const confirmText = isOwner
      ? `Bạn là trưởng nhóm. Rời nhóm sẽ giải tán "${detail?.name}". Bạn có chắc chắn muốn tiếp tục?`
      : `Bạn có chắc chắn muốn rời khỏi nhóm "${detail?.name}"?`;
    if (!window.confirm(confirmText)) return;

    setBusy(true);
    try {
      if (isOwner) {
        await studyGroupApi.deleteGroup(groupId);
      } else {
        await studyGroupApi.removeOrLeaveMember(groupId, user?.id);
      }
      navigate('/study-groups', { replace: true });
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể rời khỏi nhóm học.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (member) => {
    setOpenMemberMenuId(null);
    const isSelf = member.userId === user?.id;
    if (isSelf) {
      await handleLeaveOrDeleteGroup();
      return;
    }
    if (!window.confirm(`Xóa "${member.username}" khỏi nhóm học này?`)) return;
    setBusy(true);
    try {
      await studyGroupApi.removeOrLeaveMember(groupId, member.userId);
      await loadData();
      showToast(`Đã xóa ${member.username} khỏi nhóm.`);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật thành viên.'));
    } finally {
      setBusy(false);
    }
  };

  const renderInviteCard = () => (
    <div className="rounded-[18px] bg-[#F6F7FB] dark:bg-[#202140] px-6 py-[21px]">
      <h2 className="text-[13px] font-bold text-[#282E3E] dark:text-white">
        Mời thành viên bằng cách chia sẻ liên kết (tối đa 15)
      </h2>
      <p className="mt-1 text-[11px] font-medium text-[#586380] dark:text-[#A8B1D1]">
        Khi mời người dùng khác, thông tin của bạn sẽ hiển thị với những người đã chấp nhận lời mời.
      </p>
      <button
        type="button"
        onClick={handleCopyInviteLink}
        className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs"
      >
        {copiedLink ? (
          <>
            <Check className="w-4 h-4" />
            Đã sao chép liên kết
          </>
        ) : (
          <>
            <Link2 className="w-4 h-4" />
            Sao chép liên kết
          </>
        )}
      </button>
    </div>
  );

  return (
    <MainLayout>
      <div className="max-w-[1160px] mx-auto px-[28px] sm:px-[44px] pt-[30px] pb-4 flex flex-col min-h-[calc(100vh-4rem)]">
        {loading ? (
          <div className="flex-1 min-h-[485px] rounded-[20px] bg-[#F6F7FB] dark:bg-[#202140] flex items-center justify-center gap-2 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
            <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
            Đang tải chi tiết nhóm học...
          </div>
        ) : !detail ? (
          <div className="flex-1 min-h-[485px] rounded-[20px] bg-[#F6F7FB] dark:bg-[#202140] flex flex-col items-center justify-center text-center px-6">
            <p className="text-lg font-extrabold text-[#282E3E] dark:text-white">
              Không tìm thấy nhóm học
            </p>
            <Link
              to="/study-groups"
              className="mt-4 px-5 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
            >
              Quay lại Nhóm học
            </Link>
          </div>
        ) : (
          <div className="flex-1 flex flex-col">
            {/* Top Group Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-[26px] sm:text-[32px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight">
                {detail.name}
              </h1>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setAddSetOpen(true)}
                  className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition-colors"
                >
                  Thêm học phần
                </button>

                {/* 3-dots menu button + popover */}
                <div className="relative" ref={moreMenuRef}>
                  <button
                    type="button"
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                    aria-label="Tùy chọn nhóm học"
                    aria-expanded={moreMenuOpen}
                    className={`w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition-all ${
                      moreMenuOpen ? 'ring-2 ring-[#8C9EFF]' : ''
                    }`}
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>

                  {moreMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-[215px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2 z-40"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setRenameOpen(true);
                        }}
                        className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                      >
                        <Pencil className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                        <span>Đổi tên nhóm</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          showToast('Đã gửi báo cáo nhóm học tới bộ phận kiểm duyệt.');
                        }}
                        className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                      >
                        <AlertTriangle className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                        <span>Báo cáo</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        disabled={busy}
                        onClick={handleLeaveOrDeleteGroup}
                        className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#C91D2E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#431F25] transition-colors"
                      >
                        <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
                        <span>Rời nhóm</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Underline Tabs: Tài liệu | Thành viên (matching LiveLobbyPage tab divider style) */}
            <div className="mt-[25px] flex items-center gap-7 border-b-2 border-[#EDEFF4] dark:border-[#2E3856]">
              {[
                { id: 'materials', label: 'Tài liệu' },
                { id: 'members', label: 'Thành viên' },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-3 text-[14.5px] font-bold transition relative cursor-pointer ${
                      active
                        ? 'text-[#282E3E] dark:text-white after:content-[""] after:absolute after:inset-x-0 after:-bottom-[2px] after:h-[3px] after:bg-[#4255FF] after:rounded-full'
                        : 'text-[#586380] dark:text-[#9AA3BE] hover:text-[#282E3E] dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: TÀI LIỆU (Materials) */}
            {activeTab === 'materials' && (
              <div className="mt-[32px] flex-1 flex flex-col">
                {!detail.sharedSets || detail.sharedSets.length === 0 ? (
                  <div className="flex-1 min-h-[430px] rounded-[20px] bg-[#F6F7FB] dark:bg-[#202140] px-6 py-12 flex flex-col items-center justify-center text-center">
                    <EmptyGroupMaterialsArt className="w-[305px] sm:w-[335px] h-auto mb-5 select-none" />

                    <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                      Thêm học phần vào nhóm của bạn
                    </h2>

                    <button
                      type="button"
                      onClick={() => setAddSetOpen(true)}
                      className="mt-4 px-5 py-2.5 rounded-full bg-[#EDEFFF] hover:bg-[#E0E4FF] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#4255FF] dark:text-[#9AA7FF] text-[14px] font-bold transition-colors"
                    >
                      Thêm học phần
                    </button>
                  </div>
                ) : (
                  /* Populated Materials View (Image 3: Invite Banner + Gray Set Cards with 3-dots) */
                  <div className="space-y-4">
                    {renderInviteCard()}

                    <div className="space-y-[10px]">
                      {detail.sharedSets.map((item) => {
                        const canRemove = isOwner || item.sharedByUserId === user?.id;
                        return (
                          <div
                            key={item.set?.id}
                            className="px-4 py-3.5 rounded-[12px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center justify-between gap-4 transition-colors"
                          >
                            <Link
                              to={`/sets/${item.set?.id}`}
                              className="flex items-center gap-4 min-w-0 flex-1"
                            >
                              <div className="w-10 h-10 rounded-lg bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0">
                                <SidebarFlashcardsIcon className="w-6 h-6" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                  {item.set?.title}
                                </p>
                                <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                                  <span className="shrink-0">Học phần</span>
                                  <span
                                    className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="shrink-0">
                                    {item.set?.cardCount ?? 0} thuật ngữ
                                  </span>
                                  <span
                                    className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">bởi {item.sharedByUsername}</span>
                                </p>
                              </div>
                            </Link>

                            <div
                              className="relative shrink-0"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setOpenSetMenuId((prev) =>
                                    prev === item.set?.id ? null : item.set?.id
                                  )
                                }
                                aria-label="Tùy chọn học phần"
                                className="p-2 rounded-full text-[#586380] hover:bg-[#E2E6F0] dark:text-[#A8B1D1] dark:hover:bg-[#3A466B] transition-colors"
                              >
                                <MoreHorizontal className="w-5 h-5" />
                              </button>

                              {openSetMenuId === item.set?.id && (
                                <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-[#202140] rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-xl py-1.5 z-30">
                                  <Link
                                    to={`/sets/${item.set?.id}`}
                                    className="flex items-center gap-2.5 px-4 py-2 text-[13.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                    Mở học phần
                                  </Link>
                                  {canRemove && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleRemoveSharedSet(item.set?.id)}
                                      className="w-full flex items-center gap-2.5 px-4 py-2 text-[13.5px] font-bold text-[#C91D2E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#431F25] transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                      Gỡ khỏi nhóm
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: THÀNH VIÊN (Members) */}
            {activeTab === 'members' && (
              <div className="mt-[32px] flex-1">
                {renderInviteCard()}

                {/* Member Count */}
                <h3 className="mt-7 ml-[7px] text-[15px] font-bold text-[#282E3E] dark:text-white">
                  {detail.members?.length || 0} thành viên
                </h3>

                {/* Member Rows */}
                <div className="mt-3 ml-[3px] space-y-1">
                  {(detail.members || []).map((m) => {
                    const isSelf = m.userId === user?.id;
                    const showActionMenu = isSelf || isOwner;
                    return (
                      <div
                        key={m.userId}
                        className="px-2 py-3 rounded-xl flex items-center justify-between gap-3 hover:bg-[#F6F7FB] dark:hover:bg-[#202140] transition-colors"
                      >
                        <Link
                          to={`/users/${m.username}`}
                          className="flex items-center gap-[17px] min-w-0 flex-1"
                        >
                          <UserAvatar
                            src={m.avatarUrl}
                            fullName={m.fullName}
                            username={m.username}
                            size="xs"
                            className="!w-8 !h-8 !border-0"
                          />
                          <span className="text-[13.5px] font-bold text-[#282E3E] dark:text-white truncate">
                            {m.username}
                            {isSelf ? ' (Bạn)' : ''}
                          </span>
                        </Link>

                        {showActionMenu && (
                          <div
                            className="relative shrink-0"
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setOpenMemberMenuId((prev) =>
                                  prev === m.userId ? null : m.userId
                                )
                              }
                              aria-label="Tùy chọn thành viên"
                              className="p-2 rounded-full text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors"
                            >
                              <MoreHorizontal className="w-5 h-5" />
                            </button>

                            {openMemberMenuId === m.userId && (
                              <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-[#202140] rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-xl py-1.5 z-30">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleRemoveMember(m)}
                                  className="w-full flex items-center gap-2.5 px-4 py-2 text-[13.5px] font-bold text-[#C91D2E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#431F25] transition-colors"
                                >
                                  <LogOut className="w-4 h-4" />
                                  {isSelf ? 'Rời nhóm' : 'Xóa khỏi nhóm'}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Reusable Horizontal White Footer Bar */}
        <PageFooterBar
          onPrivacyClick={() =>
            showToast('Chính sách quyền riêng tư của ELearner đang được áp dụng.')
          }
          onTermsClick={() =>
            showToast('Điều khoản sử dụng của ELearner đang được áp dụng.')
          }
        />
      </div>

      {/* Add a set Modal (Image 4 — anchored at saved top coordinate) */}
      <AddSetToGroupModal
        open={addSetOpen}
        groupId={groupId}
        candidateSets={candidateSets}
        existingSetIds={sharedSetIds}
        onClose={() => setAddSetOpen(false)}
        onSaved={(updatedDetail, addedCount) => {
          if (updatedDetail) setDetail(updatedDetail);
          else loadData();
          showToast(`Đã thêm ${addedCount} học phần vào nhóm.`);
        }}
      />

      {/* Rename Group Modal */}
      <RenameGroupModal
        open={renameOpen}
        currentName={detail?.name || ''}
        onClose={() => setRenameOpen(false)}
        onRenamed={(newName) => {
          setDetail((prev) => (prev ? { ...prev, name: newName } : prev));
          showToast(`Đã đổi tên nhóm thành "${newName}".`);
        }}
      />

      {/* Dark Bottom-Right Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] dark:bg-[#2E3856] text-white text-sm font-semibold shadow-lg">
          {toastMsg}
        </div>
      )}
    </MainLayout>
  );
}
