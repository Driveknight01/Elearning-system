import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Layers,
  Folder,
  Users,
  Search,
  MoreHorizontal,
  Plus,
  Edit3,
  Trash2,
  Copy,
  Check,
  Loader2,
  UserPlus,
  Activity,
  Link2,
  ChevronsUpDown,
  BarChart2,
  Share,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import AiChatDrawer from '../components/chatbot/AiChatDrawer';
import EmindFloatingButton from '../components/chatbot/EmindFloatingButton';
import PageFooterBar from '../components/common/PageFooterBar';
import { SidebarFlashcardsIcon } from '../components/layout/SidebarIcons';
import FolderModal from '../components/library/FolderModal';
import DeleteFolderModal from '../components/library/DeleteFolderModal';
import FolderDetailModal from '../components/library/FolderDetailModal';
import EmptyStateBanner from '../components/library/EmptyStateBanner';
import {
  CreateGroupModal,
  JoinGroupModal,
  GroupDetailModal,
} from '../components/library/StudyGroupModals';
import flashcardApi from '../api/flashcardApi';
import folderApi from '../api/folderApi';
import studyGroupApi from '../api/studyGroupApi';
import { useAuthStore } from '../store/useAuthStore';
import { useFolderStore } from '../store/useFolderStore';
import { extractApiErrorMessage, formatShortDate } from '../utils/userHelpers';
import { loadSetDrafts, removeSetDraft } from '../utils/setDraftStorage';
import {
  buildFriendsActivityPath,
  buildFriendsInviteUrl,
  getFriendsModeLabel,
  getFriendsModeSubPath,
  getMyFriendsActivities,
  getParticipantIdentity,
  isCurrentUserCompletedInActivity,
} from '../utils/studyFriendsSession';
import emptyActivityImg from '../assets/library/empty-activity.png';
import teacherEmptyActivityImg from '../assets/library/teacher-empty-activity.png';
import emptyGroupImg from '../assets/study-groups/empty-study-group.png';
import emptyFolderImg from '../assets/library/empty-folder.png';
import { SidebarAssignActivityIcon } from '../components/layout/SidebarIcons';

function ActivityFriendsIcon({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Speaking person profile */}
      <path
        d="M9 12.5C9 10.2909 10.7909 8.5 13 8.5C15.2091 8.5 17 10.2909 17 12.5C17 14.7091 15.2091 16.5 13 16.5C10.7909 16.5 9 14.7091 9 12.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 23.5C6.5 20.1863 9.41015 17.5 13 17.5C16.5899 17.5 19.5 20.1863 19.5 23.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Sound / speech waves */}
      <path
        d="M21 10.5C22.4 11.7 22.4 13.8 21 15"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M24 8.5C26.3 10.8 26.3 14.7 24 17"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function EmptySetsArt({ className = 'w-[265px] sm:w-[295px] h-auto' }) {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Bạn chưa có học phần nào"
    >
      <defs>
        <filter
          id="emptySetsCardShadow"
          x="-20%"
          y="-20%"
          width="140%"
          height="150%"
          filterUnits="objectBoundingBox"
        >
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#282E3E" floodOpacity="0.10" />
        </filter>
      </defs>

      {/* Back tilted cyan card */}
      <g transform="rotate(-7.5 140 90)">
        <rect x="64" y="28" width="144" height="124" rx="14" fill="#3BC2FA" />
      </g>

      {/* Front white card with soft shadow */}
      <g filter="url(#emptySetsCardShadow)">
        <rect x="68" y="27" width="146" height="124" rx="14" fill="#FFFFFF" />

        {/* Row 1: gray pill + short gray pill + pink/purple highlight pill */}
        <rect x="85" y="48" width="44" height="7" rx="3.5" fill="#E3E6F0" />
        <rect x="134" y="48" width="24" height="7" rx="3.5" fill="#E3E6F0" />
        <rect x="163" y="42" width="38" height="19" rx="5" fill="#EE99FF" />
        <rect x="168" y="48" width="28" height="7" rx="3.5" fill="#D57CE8" />

        {/* Row 2: gray pill + two dark slate pills + short gray pill */}
        <rect x="85" y="75" width="34" height="7" rx="3.5" fill="#E3E6F0" />
        <rect x="124" y="75" width="17" height="7" rx="3.5" fill="#464E5E" />
        <rect x="145" y="75" width="22" height="7" rx="3.5" fill="#464E5E" />
        <rect x="172" y="75" width="16" height="7" rx="3.5" fill="#E3E6F0" />

        {/* Row 3: neon yellow highlight pill + two gray pills */}
        <rect x="82" y="96" width="54" height="19" rx="5" fill="#EBFF45" />
        <rect x="87" y="102" width="44" height="7" rx="3.5" fill="#D4E830" />
        <rect x="141" y="102" width="28" height="7" rx="3.5" fill="#E3E6F0" />
        <rect x="174" y="102" width="25" height="7" rx="3.5" fill="#E3E6F0" />

        {/* Row 4: single gray pill */}
        <rect x="85" y="129" width="38" height="7" rx="3.5" fill="#E3E6F0" />
      </g>
    </svg>
  );
}

function EmptyClassesArt({ className = 'w-[265px] sm:w-[295px] h-auto' }) {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Bạn chưa tạo hoặc tham gia lớp học nào"
    >
      <defs>
        <filter
          id="emptyClassesCardShadow"
          x="-18%"
          y="-18%"
          width="136%"
          height="148%"
          filterUnits="objectBoundingBox"
        >
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#282E3E" floodOpacity="0.11" />
        </filter>
      </defs>

      {/* Back tilted magenta-purple sheet */}
      <g transform="rotate(4.2 145 86)">
        <rect x="64" y="21" width="160" height="122" rx="10" fill="#DA5FF7" />
      </g>

      {/* Front white checklist card */}
      <g filter="url(#emptyClassesCardShadow)">
        <rect x="58" y="26" width="160" height="128" rx="9" fill="#FFFFFF" />

        {/* Alternating light-lavender row stripes (rows 2 & 4) */}
        <rect x="58" y="58" width="160" height="32" fill="#F4F5FA" />
        <path
          d="M58 122H218V145C218 149.971 213.971 154 209 154H67C62.0294 154 58 149.971 58 145V122Z"
          fill="#F4F5FA"
        />

        {/* Row 1 */}
        <circle cx="77" cy="42" r="7.5" fill="#4255FF" />
        <circle cx="77" cy="39.8" r="2.3" fill="#FFFFFF" />
        <path d="M72.4 47.4C73.3 44.8 75 43.8 77 43.8C79 43.8 80.7 44.8 81.6 47.4" fill="#FFFFFF" />
        <rect x="91" y="40" width="28" height="4" rx="2" fill="#C7CEDF" />
        <circle cx="143" cy="42" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <circle cx="169" cy="42" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <path d="M166.5 41.2L168.7 44.3L177.2 35.2" stroke="#27C281" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="195" cy="42" r="5" stroke="#CBD2E2" strokeWidth="1.35" />

        {/* Row 2 */}
        <circle cx="77" cy="74" r="7.5" fill="#4255FF" />
        <circle cx="77" cy="71.8" r="2.3" fill="#FFFFFF" />
        <path d="M72.4 79.4C73.3 76.8 75 75.8 77 75.8C79 75.8 80.7 76.8 81.6 79.4" fill="#FFFFFF" />
        <rect x="91" y="72" width="32" height="4" rx="2" fill="#C7CEDF" />
        <circle cx="143" cy="74" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <path d="M140.5 73.2L142.7 76.3L151.2 67.2" stroke="#27C281" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="169" cy="74" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <circle cx="195" cy="74" r="5" stroke="#CBD2E2" strokeWidth="1.35" />

        {/* Row 3 */}
        <circle cx="77" cy="106" r="7.5" fill="#4255FF" />
        <circle cx="77" cy="103.8" r="2.3" fill="#FFFFFF" />
        <path d="M72.4 111.4C73.3 108.8 75 107.8 77 107.8C79 107.8 80.7 108.8 81.6 111.4" fill="#FFFFFF" />
        <rect x="91" y="104" width="22" height="4" rx="2" fill="#C7CEDF" />
        <circle cx="143" cy="106" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <circle cx="169" cy="106" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <path d="M166.5 105.2L168.7 108.3L177.2 99.2" stroke="#27C281" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="195" cy="106" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <path d="M192.5 105.2L194.7 108.3L203.2 99.2" stroke="#27C281" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />

        {/* Row 4 */}
        <circle cx="77" cy="138" r="7.5" fill="#4255FF" />
        <circle cx="77" cy="135.8" r="2.3" fill="#FFFFFF" />
        <path d="M72.4 143.4C73.3 140.8 75 139.8 77 139.8C79 139.8 80.7 140.8 81.6 143.4" fill="#FFFFFF" />
        <rect x="91" y="136" width="31" height="4" rx="2" fill="#C7CEDF" />
        <circle cx="143" cy="138" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <path d="M140.5 137.2L142.7 140.3L151.2 131.2" stroke="#27C281" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="169" cy="138" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
        <circle cx="195" cy="138" r="5" stroke="#CBD2E2" strokeWidth="1.35" />
      </g>
    </svg>
  );
}

function EmptyFoldersArt({ className = 'w-[265px] sm:w-[295px] h-auto' }) {
  return (
    <svg
      viewBox="0 0 280 180"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Bạn chưa tạo thư mục nào"
    >
      {/* Back blue folder body with top-left tab */}
      <path
        d="M84 44C84 40.6863 86.6863 38 90 38H126C128.5 38 130.8 39.4 132 41.6L136.5 49.5H192C195.314 49.5 198 52.1863 198 55.5V142C198 145.314 195.314 148 192 148H90C86.6863 148 84 145.314 84 142V44Z"
        fill="#5B6BFF"
      />
      {/* Darker blue accent line on tab */}
      <rect x="92" y="44" width="32" height="4.5" rx="2.25" fill="#4255FF" />

      {/* Back tilted emerald-mint sheet peeking out */}
      <g transform="rotate(-17 144 82)">
        <rect x="102" y="42" width="76" height="58" rx="4" fill="#6BE3B3" />
      </g>

      {/* Lighter mint-aqua sheet peeking out */}
      <g transform="rotate(-9 144 88)">
        <rect x="86" y="54" width="96" height="56" rx="4" fill="#C4F5E5" />
      </g>

      {/* Front soft periwinkle folder pocket */}
      <path
        d="M84 68.5C84 65.4 86.4 62.9 89.5 62.7L197.5 56.5C201 56.3 203.9 59.1 203.8 62.6L200.8 142.3C200.7 145.5 198.1 148 194.9 148H90C86.6863 148 84 145.314 84 142V68.5Z"
        fill="#C6C9FF"
      />

      {/* Hand-drawn black curved arrow looping into the folder */}
      <path
        d="M110 108C92 108 72 119 64 138C60 147 64 152 72 149C88 143 116 123 136 105"
        stroke="#1A1D28"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M119 102L138 103L130 120"
        stroke="#1A1D28"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function EmptyPracticeTestsArt({ className = 'w-[88px] sm:w-[94px] h-auto' }) {
  return (
    <svg
      viewBox="0 0 96 104"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Tìm và làm các bài kiểm tra thử"
    >
      {/* Main upright orange rounded card */}
      <rect x="12" y="8" width="66" height="84" rx="10" fill="#FF9E2C" />

      {/* Row 1: white checkmark + white pill bar */}
      <path
        d="M23 29L27 33L35 23.5"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="42" y="25.5" width="24" height="6.5" rx="3.25" fill="#FFFFFF" />

      {/* Row 2: white checkmark + white pill bar */}
      <path
        d="M23 47.5L27 51.5L35 42"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="42" y="44" width="24" height="6.5" rx="3.25" fill="#FFFFFF" />

      {/* Row 3: white rounded rectangle on bottom-left */}
      <rect x="22" y="62.5" width="26" height="17" rx="4" fill="#FFFFFF" />

      {/* Bottom-right royal-blue 4-point sparkle */}
      <path
        d="M72 52L76.6 66.4L91 71L76.6 75.6L72 90L67.4 75.6L53 71L67.4 66.4L72 52Z"
        fill="#4255FF"
      />
    </svg>
  );
}

const PILL_TABS = [
  { id: 'sets', label: 'Học phần' },
  { id: 'activity', label: 'Hoạt động' },
  { id: 'groups', label: 'Lớp học' },
  { id: 'folders', label: 'Thư mục' },
  { id: 'tests', label: 'Bài kiểm tra thử' },
];

const TEACHER_PILL_TABS = [
  { id: 'activity', label: 'Hoạt động' },
  { id: 'groups', label: 'Lớp học' },
  { id: 'sets', label: 'Thẻ ghi nhớ' },
  { id: 'tests', label: 'Bài kiểm tra thử' },
  { id: 'folders', label: 'Thư mục' },
];

const SET_SCOPE_OPTIONS = [
  { id: 'mine', label: 'Do bạn tạo' },
  { id: 'all', label: 'Tất cả' },
  { id: 'studied', label: 'Đã học' },
];

const FOLDER_FILTER_OPTIONS = [
  { id: 'mine', label: 'Do bạn tạo' },
  { id: 'bookmarked', label: 'Đã đánh dấu' },
  { id: 'all', label: 'Tất cả' },
  { id: 'studied', label: 'Đã học' },
];

function QuizletFolderIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 28 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.2 5.4C3.2 4.18497 4.18497 3.2 5.4 3.2H10.5C11.12 3.2 11.71 3.46 12.13 3.92L13.75 5.7H22.6C23.815 5.7 24.8 6.68497 24.8 7.9V18.6C24.8 19.815 23.815 20.8 22.6 20.8H5.4C4.18497 20.8 3.2 19.815 3.2 18.6V5.4Z"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const userIdKey = user?.id || 'guest';
  const isTeacher = user?.role === 'TEACHER';
  const visiblePillTabs = isTeacher ? TEACHER_PILL_TABS : PILL_TABS;
  const defaultTabId = isTeacher ? 'activity' : 'sets';

  const rawTab = searchParams.get('tab') || defaultTabId;
  const normalizedTab = rawTab === 'my' ? 'sets' : rawTab === 'saved' ? 'activity' : rawTab;
  const activeTab = visiblePillTabs.some((t) => t.id === normalizedTab) ? normalizedTab : defaultTabId;

  const [setScope, setSetScope] = useState('all'); // 'mine' | 'all' | 'studied'
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [folderFilter, setFolderFilter] = useState('mine');
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);

  const [mySets, setMySets] = useState([]);
  const [savedSets, setSavedSets] = useState([]);
  const [recentSets, setRecentSets] = useState([]);
  const [folders, setFolders] = useState([]);
  const [groups, setGroups] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [friendsActivities, setFriendsActivities] = useState([]);

  const [loading, setLoading] = useState(true);
  const [openMenuKey, setOpenMenuKey] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Modals state
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [detailFolderId, setDetailFolderId] = useState(null);
  const [folderToDelete, setFolderToDelete] = useState(null);
  const [deletingFolder, setDeletingFolder] = useState(false);

  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [joinGroupOpen, setJoinGroupOpen] = useState(false);
  const [detailGroupId, setDetailGroupId] = useState(null);

  const [copiedCode, setCopiedCode] = useState('');
  const [previewEmptySets, setPreviewEmptySets] = useState(false);
  const [aiHelperOpen, setAiHelperOpen] = useState(false);
  const scopeMenuRef = useRef(null);
  const folderMenuRef = useRef(null);

  const showToast = (text) => {
    setToastMsg(text);
  };

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(''), 3000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const setActiveTab = (tabId) => {
    const next = new URLSearchParams(searchParams);
    if (tabId === defaultTabId) {
      next.delete('tab');
    } else {
      next.set('tab', tabId);
    }
    setSearchParams(next);
  };

  const refreshDrafts = useCallback(() => {
    setDrafts(loadSetDrafts(userIdKey));
  }, [userIdKey]);

  const loadAllLibraryData = useCallback(async () => {
    setLoading(true);
    refreshDrafts();
    try {
      const [myRes, savedRes, recentRes, folderRes, groupRes, activitiesList] = await Promise.all([
        flashcardApi.getMySets({ page: 0, size: 50 }).catch(() => null),
        flashcardApi.getSavedSets({ page: 0, size: 50 }).catch(() => null),
        flashcardApi.getRecentSets({ page: 0, size: 30 }).catch(() => null),
        folderApi.getMyFolders({ page: 0, size: 50 }).catch(() => null),
        studyGroupApi.getMyGroups().catch(() => null),
        getMyFriendsActivities(user).catch(() => []),
      ]);
      setMySets(myRes?.data?.content || []);
      setSavedSets(savedRes?.data?.content || []);
      setRecentSets(recentRes?.data?.content || []);
      const loadedFolders = folderRes?.data?.content || [];
      setFolders(loadedFolders);
      useFolderStore.getState().setFolders(loadedFolders);
      setGroups(groupRes?.data || []);
      setFriendsActivities(Array.isArray(activitiesList) ? activitiesList : []);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể tải dữ liệu thư viện.'));
    } finally {
      setLoading(false);
    }
  }, [refreshDrafts, user]);

  useEffect(() => {
    loadAllLibraryData();
  }, [loadAllLibraryData]);

  useEffect(() => {
    const onFocus = () => refreshDrafts();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshDrafts]);

  useEffect(() => {
    const folderIdParam = searchParams.get('folderId');
    if (folderIdParam) {
      setDetailFolderId(folderIdParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (location.state?.toast) {
      showToast(location.state.toast);
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
    }
  }, [location.state, location.pathname, location.search, navigate]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (scopeMenuRef.current && !scopeMenuRef.current.contains(e.target)) {
        setScopeMenuOpen(false);
      }
      if (folderMenuRef.current && !folderMenuRef.current.contains(e.target)) {
        setFolderMenuOpen(false);
      }
      setOpenMenuKey(null);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setScopeMenuOpen(false);
        setFolderMenuOpen(false);
        setOpenMenuKey(null);
      }
      if (
        e.key === '1' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        setPreviewEmptySets((prev) => !prev);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Filtered draft rows (displayed above published sets for 'all' and 'mine')
  const visibleDraftRows = useMemo(() => {
    if (setScope === 'studied') return [];
    const q = searchFilter.trim().toLowerCase();
    return drafts.filter((d) => {
      if (!q) return true;
      const displayTitle = (d.title?.trim() || 'Chưa đặt tiêu đề').toLowerCase();
      return displayTitle.includes(q);
    });
  }, [drafts, setScope, searchFilter]);

  // Combine published sets for Quizlet "Học phần" list view
  const combinedSetRows = useMemo(() => {
    const savedSetIds = new Set(savedSets.map((item) => item.setId));
    const rows = [];
    const seen = new Set();

    const pushRow = (set, meta = {}) => {
      if (!set || seen.has(set.id)) return;
      seen.add(set.id);
      const isMine = set.owner?.id === user?.id;
      rows.push({
        set,
        isMine,
        isSaved: savedSetIds.has(set.id),
        lastAccessedAt: meta.lastAccessedAt || set.updatedAt || set.createdAt,
        lastStudyMode: meta.lastStudyMode || null,
      });
    };

    if (setScope === 'all' || setScope === 'studied') {
      recentSets.forEach((item) =>
        pushRow(item.set, {
          lastAccessedAt: item.lastAccessedAt,
          lastStudyMode: item.lastStudyMode,
        })
      );
    }
    if (setScope === 'all' || setScope === 'mine') {
      mySets.forEach((s) => pushRow(s));
    }
    if (setScope === 'all' || setScope === 'studied') {
      savedSets.forEach((item) => pushRow(item.set));
    }

    const q = searchFilter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      ({ set }) =>
        set.title?.toLowerCase().includes(q) ||
        set.owner?.username?.toLowerCase().includes(q)
    );
  }, [mySets, savedSets, recentSets, setScope, searchFilter, user?.id]);

  const handleCopySetLink = async (set) => {
    setOpenMenuKey(null);
    const url = set.shareToken
      ? `${window.location.origin}/sets/share/${set.shareToken}`
      : `${window.location.origin}/sets/${set.id}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('Đã sao chép liên kết học phần.');
    } catch {
      showToast('Không thể sao chép liên kết.');
    }
  };

  const handleDeleteDraft = (draft) => {
    setOpenMenuKey(null);
    removeSetDraft(userIdKey, draft.draftId);
    refreshDrafts();
    showToast(`Đã xóa bản nháp "${draft.title?.trim() || 'Chưa đặt tiêu đề'}".`);
  };

  const handleDeleteFolder = (folder) => {
    setFolderToDelete(folder);
  };

  const confirmDeleteFolder = async () => {
    if (!folderToDelete?.id || deletingFolder) return;
    setDeletingFolder(true);
    try {
      await folderApi.deleteFolder(folderToDelete.id);
      useFolderStore.getState().removeFolder(folderToDelete.id);
      showToast(`Đã xóa thư mục "${folderToDelete.name}".`);
      setFolderToDelete(null);
      await loadAllLibraryData();
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể xóa thư mục.'));
    } finally {
      setDeletingFolder(false);
    }
  };

  const handleCopyActivityInviteLink = async (activity) => {
    setOpenMenuKey(null);
    const identity = getParticipantIdentity(user);
    const url = buildFriendsInviteUrl({
      setId: activity.setId,
      shareToken: activity.shareToken,
      subPath: getFriendsModeSubPath(activity.modeKey),
      sessionId: activity.sessionId,
      hostParticipant: identity,
      setTitle: activity.setTitle,
      cardCount: activity.cardCount,
    });
    try {
      await navigator.clipboard.writeText(url);
      showToast('Đã sao chép liên kết mời bạn bè.');
    } catch {
      showToast('Không thể sao chép liên kết mời.');
    }
  };

  const handleCopyInviteCode = async (code, e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const activeScopeLabel =
    SET_SCOPE_OPTIONS.find((opt) => opt.id === setScope)?.label || 'Tất cả';

  return (
    <MainLayout>
      <div className="max-w-[1160px] mx-auto px-[28px] sm:px-[44px] pt-[30px] pb-4 flex flex-col min-h-[max(calc(100vh-4rem),860px)]">
        <div className="flex-1">
          {/* Quizlet-style Page Title */}
          <h1 className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight pt-1">
            Thư viện của bạn
          </h1>

          {/* Pill Tabs */}
          <div className="mt-[59px] flex flex-wrap items-center gap-2.5">
            {visiblePillTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 rounded-full text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] transition ${
                    active
                      ? 'bg-white dark:bg-[#202140] border-2 border-[#757D96] dark:border-[#939BB4]'
                      : 'bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
              <Loader2 className="w-5 h-5 animate-spin text-[#4255FF]" />
              Đang tải thư viện...
            </div>
          ) : (
            <div className="mt-[56px]">
              {/* TAB 1: HỌC PHẦN (Quizlet Flashcard Sets list view — Images 1–5) */}
              {activeTab === 'sets' && (() => {
                const isSetsEmptyState =
                  previewEmptySets ||
                  (visibleDraftRows.length === 0 &&
                    combinedSetRows.length === 0 &&
                    !searchFilter.trim());

                return (
                  <div>
                    {/* Create Flashcard Set Banner (bare icon, no square wrapper — Image 1) */}
                    <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <SidebarFlashcardsIcon className="w-8 h-8 text-[#0284C7] dark:text-[#38BDF8] shrink-0" />
                        <span className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                          Tạo bộ thẻ ghi nhớ
                        </span>
                      </div>
                      <Link
                        to="/sets/create?new=1"
                        className="px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shrink-0"
                      >
                        Tạo
                      </Link>
                    </div>

                    {/* Filter Dropdown + Search Input (hidden when empty state — Image 2) */}
                    <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="relative w-fit" ref={scopeMenuRef}>
                        <button
                          type="button"
                          onClick={() => setScopeMenuOpen((prev) => !prev)}
                          aria-expanded={scopeMenuOpen}
                          aria-haspopup="listbox"
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors ${
                            scopeMenuOpen
                              ? 'bg-[#EDEFF4] dark:bg-[#2E3856]'
                              : 'bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140]'
                          }`}
                        >
                          <span>{activeScopeLabel}</span>
                          <ChevronsUpDown className="w-3.5 h-3.5 text-[#586380] dark:text-[#A8B1D1]" />
                        </button>

                        {scopeMenuOpen && (
                          <div
                            role="listbox"
                            className="absolute left-0 mt-2 w-[210px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2.5 z-30"
                          >
                            {SET_SCOPE_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                role="option"
                                aria-selected={setScope === opt.id}
                                onClick={() => {
                                  setSetScope(opt.id);
                                  setScopeMenuOpen(false);
                                }}
                                className="w-full text-left px-5 py-2.5 text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {!isSetsEmptyState && (
                        <div className="relative w-full sm:w-[393px]">
                          <input
                            type="text"
                            value={searchFilter}
                            onChange={(e) => setSearchFilter(e.target.value)}
                            placeholder="Tìm kiếm thẻ ghi nhớ"
                            className="w-full h-[49px] pl-4 pr-11 rounded-xl bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent focus:bg-white dark:focus:bg-[#0A082D] focus:border-[#8C9EFF] text-[14px] font-medium text-[#282E3E] dark:text-white placeholder:text-[#939BB4] placeholder:font-semibold dark:placeholder:text-[#7E89AC] outline-none transition-all"
                          />
                          <Search className="w-[18px] h-[18px] text-[#586380] dark:text-[#A8B1D1] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      )}
                    </div>

                    {/* Empty State (Images 2 & 3 with Asset 4) OR Drafts + Published Sets Vertical List */}
                    {isSetsEmptyState ? (
                      <div className="pt-[62px] pb-20 px-4 flex flex-col items-center text-center">
                        <EmptySetsArt className="w-[265px] sm:w-[295px] h-auto mb-5 select-none" />
                        <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#586380] dark:text-white tracking-tight">
                          Bạn chưa có học phần nào
                        </h2>
                        <p className="mt-2 text-[14px] font-medium text-[#586380] dark:text-[#A8B1D1] max-w-[300px] leading-relaxed">
                          Các học phần bạn tạo hoặc đã học sẽ hiển thị tại đây
                        </p>
                        <Link
                          to="/sets/create?new=1"
                          className="mt-6 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs"
                        >
                          Tạo học phần
                        </Link>
                      </div>
                    ) : visibleDraftRows.length === 0 && combinedSetRows.length === 0 ? (
                      <p className="pt-[54px] pb-8 text-center text-sm font-medium text-[#586380] dark:text-[#A8B1D1]">
                        Không tìm thấy học phần nào khớp với &quot;{searchFilter}&quot;.
                      </p>
                    ) : (
                      <div className="pt-[36px] space-y-[8px]">
                      {/* Draft Rows (Image 5) */}
                      {visibleDraftRows.map((draft) => {
                        const menuKey = `draft_${draft.draftId}`;
                        const resumeUrl =
                          draft.mode === 'edit' && draft.setId
                            ? `/sets/${draft.setId}/edit`
                            : `/sets/create?draftId=${encodeURIComponent(draft.draftId)}`;
                        return (
                          <div
                            key={menuKey}
                            className="px-4 py-3.5 rounded-[12px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center justify-between gap-4 transition-colors"
                          >
                            <Link
                              to={resumeUrl}
                              className="flex items-center gap-4 min-w-0 flex-1"
                            >
                              <div className="w-10 h-10 rounded-lg bg-[#F3F4F8] dark:bg-[#202140] text-[#B8C0D4] dark:text-[#64708D] flex items-center justify-center shrink-0">
                                <SidebarFlashcardsIcon className="w-7 h-7" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                  {draft.title?.trim() || 'Chưa đặt tiêu đề'}
                                </p>
                                <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                                  <span className="shrink-0">Bản nháp</span>
                                  <span
                                    className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="shrink-0">
                                    {draft.termCount ?? 0} thuật ngữ
                                  </span>
                                  {draft.updatedAt && (
                                    <>
                                      <span
                                        className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="truncate">
                                        Hoạt động gần đây vào {formatShortDate(draft.updatedAt)}
                                      </span>
                                    </>
                                  )}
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
                                  setOpenMenuKey((prev) => (prev === menuKey ? null : menuKey))
                                }
                                aria-label="Tùy chọn bản nháp"
                                className={`p-2 rounded-full text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors ${
                                  openMenuKey === menuKey ? 'bg-[#EDEFF4] dark:bg-[#2E3856]' : ''
                                }`}
                              >
                                <MoreHorizontal className="w-5 h-5" />
                              </button>

                              {openMenuKey === menuKey && (
                                <div className="absolute right-0 mt-1.5 w-[200px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                                  <Link
                                    to={resumeUrl}
                                    className="flex items-center gap-3 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                                  >
                                    <Edit3 className="w-[18px] h-[18px]" />
                                    <span>Tiếp tục sửa</span>
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteDraft(draft)}
                                    className="w-full flex items-center gap-3 px-5 py-2.5 text-[14.5px] font-bold text-[#C91D2E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#431F25] transition-colors"
                                  >
                                    <Trash2 className="w-[18px] h-[18px]" />
                                    <span>Xóa bản nháp</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Published Set Rows (Images 1, 2, 4) */}
                      {combinedSetRows.map(({ set, isMine, lastAccessedAt }) => {
                        const menuKey = `set_${set.id}`;
                        const authorLabel = isMine ? 'bạn' : set.owner?.username || 'ẩn danh';
                        return (
                          <div
                            key={menuKey}
                            className="px-4 py-3.5 rounded-[12px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center justify-between gap-4 transition-colors"
                          >
                            <Link
                              to={`/sets/${set.id}`}
                              className="flex items-center gap-4 min-w-0 flex-1"
                            >
                              <div className="w-10 h-10 rounded-lg bg-[#E6F4FE] dark:bg-[#1E3A5F] text-[#0284C7] dark:text-[#38BDF8] flex items-center justify-center shrink-0">
                                <SidebarFlashcardsIcon className="w-7 h-7" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                  {set.title}
                                </p>
                                <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                                  <span className="shrink-0">
                                    {set.cardCount ?? 0} thuật ngữ
                                  </span>
                                  <span
                                    className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="shrink-0">bởi {authorLabel}</span>
                                  {lastAccessedAt && (
                                    <>
                                      <span
                                        className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="truncate">
                                        Hoạt động gần đây vào {formatShortDate(lastAccessedAt)}
                                      </span>
                                    </>
                                  )}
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
                                  setOpenMenuKey((prev) => (prev === menuKey ? null : menuKey))
                                }
                                aria-label="Tùy chọn học phần"
                                className={`p-2 rounded-full text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors ${
                                  openMenuKey === menuKey ? 'bg-[#EDEFF4] dark:bg-[#2E3856]' : ''
                                }`}
                              >
                                <MoreHorizontal className="w-5 h-5" />
                              </button>

                              {openMenuKey === menuKey && (
                                <div className="absolute right-0 mt-1.5 w-[205px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                                  <button
                                    type="button"
                                    onClick={() => handleCopySetLink(set)}
                                    className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                                  >
                                    <Link2 className="w-[18px] h-[18px] shrink-0" />
                                    <span>Sao chép liên kết</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 2: HOẠT ĐỘNG */}
              {activeTab === 'activity' && (() => {
                const isActivityEmpty = previewEmptySets || friendsActivities.length === 0;
                return (
                  <div>
                    {/* Activity Banner */}
                    <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        {isTeacher ? (
                          <SidebarAssignActivityIcon className="w-7 h-7 text-[#586380] dark:text-[#A8B1D1] shrink-0" />
                        ) : (
                          <ActivityFriendsIcon className="w-9 h-9 text-[#586380] dark:text-[#A8B1D1] shrink-0" />
                        )}
                        <span className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                          Học với bạn bè để xem tiến độ học tập được chia sẻ
                        </span>
                      </div>
                      <Link
                        to={isTeacher ? '/teacher?action=assign' : '/study-friends'}
                        className="px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shrink-0"
                      >
                        Bắt đầu hoạt động
                      </Link>
                    </div>

                    {isActivityEmpty ? (
                      isTeacher ? (
                        <div className="pt-[64px] pb-20 px-4 flex flex-col items-center text-center font-hurme">
                          <img
                            src={teacherEmptyActivityImg}
                            alt="Giao hoạt động để duy trì tương tác với học sinh"
                            decoding="sync"
                            className="w-[216px] h-auto object-contain select-none"
                          />
                          <h2 className="mt-[15px] text-[24px] font-bold leading-[32px] text-[#586380] dark:text-white max-w-[326px] text-center">
                            Giao hoạt động để duy trì tương tác với học sinh
                          </h2>
                          <p className="mt-[4px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] max-w-[326px] text-center">
                            Theo dõi việc hoàn thành và cấp quyền truy cập miễn phí cho các hoạt động bạn giao mà không cần mở tài khoản ELearnX.
                          </p>
                          <Link
                            to="/teacher?action=assign"
                            className="mt-[24px] px-7 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs"
                          >
                            Bắt đầu
                          </Link>
                        </div>
                      ) : (
                        <div className="pt-[72px] pb-20 px-4 flex flex-col items-center text-center">
                          <img
                            src={emptyActivityImg}
                            alt="Học với bạn bè để xem tiến độ học được chia sẻ"
                            decoding="sync"
                            className="w-[265px] sm:w-[295px] h-auto object-contain mb-5 select-none"
                          />
                          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#586380] dark:text-white tracking-tight max-w-[360px] leading-snug">
                            Học với bạn bè để xem tiến độ học được chia sẻ
                          </h2>
                          <Link
                            to="/study-friends"
                            className="mt-6 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs"
                          >
                            Bắt đầu một hoạt động
                          </Link>
                        </div>
                      )
                    ) : (
                      <div className="mt-6 space-y-[10px]">
                        {friendsActivities.map((item) => {
                          const menuKey = `activity_${item.sessionId}`;
                          const isExpired = Boolean(item.expired);
                          const currentUserCompleted = isCurrentUserCompletedInActivity(item, user);
                          // Only view results if THIS user completed the activity; otherwise forward to study/resume
                          const activityUrl = buildFriendsActivityPath(item, {
                            viewResults: currentUserCompleted,
                          });
                          const modeLabel = getFriendsModeLabel(item.modeKey, item.modeTitle);
                          return (
                            <div
                              key={menuKey}
                              className="group px-4 py-[16.5px] rounded-[12px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center justify-between gap-4 transition-colors"
                            >
                              <Link
                                to={activityUrl}
                                className="flex items-center gap-4 min-w-0 flex-1"
                              >
                                <div
                                  className={`w-10 h-10 rounded-lg bg-[#EDEFF4] group-hover:bg-white group-hover:shadow-xs dark:bg-[#202140] dark:group-hover:bg-[#2E3856] flex items-center justify-center shrink-0 transition-all ${
                                    isExpired
                                      ? 'text-[#939BB4] dark:text-[#64708D]'
                                      : 'text-[#586380] dark:text-[#A8B1D1]'
                                  }`}
                                >
                                  <ActivityFriendsIcon className="w-7 h-7" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[12px] font-semibold text-[#757D96] dark:text-[#939BB4] leading-tight">
                                    Học với bạn bè
                                  </p>
                                  <p className="mt-0.5 text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                    {item.setTitle || 'Học phần'}
                                    {isExpired ? ' (đã hết hạn)' : ''}
                                  </p>
                                  <p
                                    className={`mt-0.5 text-[13px] font-bold leading-tight ${
                                      isExpired
                                        ? 'text-[#939BB4] dark:text-[#64708D]'
                                        : 'text-[#586380] dark:text-[#A8B1D1]'
                                    }`}
                                  >
                                    {modeLabel}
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
                                    setOpenMenuKey((prev) => (prev === menuKey ? null : menuKey))
                                  }
                                  aria-label="Tùy chọn hoạt động"
                                  className={`p-2 rounded-full text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors ${
                                    openMenuKey === menuKey ? 'bg-[#EDEFF4] dark:bg-[#2E3856]' : ''
                                  }`}
                                >
                                  <MoreHorizontal className="w-5 h-5" />
                                </button>

                                {openMenuKey === menuKey && (
                                  <div className="absolute right-0 mt-1.5 w-[205px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                                    <Link
                                      to={activityUrl}
                                      onClick={() => setOpenMenuKey(null)}
                                      className="flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                                    >
                                      <BarChart2 className="w-[18px] h-[18px] shrink-0" />
                                      <span>Xem kết quả</span>
                                    </Link>
                                    {!isExpired && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopyActivityInviteLink(item)}
                                        className="w-full flex items-center gap-3.5 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors"
                                      >
                                        <Share className="w-[18px] h-[18px] shrink-0" />
                                        <span>Mời bạn bè</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 3: LỚP HỌC */}
              {activeTab === 'groups' && (() => {
                const isGroupsEmpty = previewEmptySets || groups.length === 0;
                return (
                  <div className="space-y-5">
                    {!isGroupsEmpty && (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                          {groups.length} lớp học bạn đang tham gia
                        </p>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setJoinGroupOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F6F7FB] dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#2E3856] text-sm font-bold text-[#282E3E] dark:text-white hover:border-[#4255FF]"
                          >
                            <UserPlus className="w-4 h-4 text-[#4255FF]" />
                            Nhập mã mời
                          </button>
                          <button
                            type="button"
                            onClick={() => setCreateGroupOpen(true)}
                            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
                          >
                            <Plus className="w-4 h-4" />
                            Tạo lớp học
                          </button>
                        </div>
                      </div>
                    )}

                    {isGroupsEmpty ? (
                      <div className="pt-[64px] pb-20 px-4 flex flex-col items-center text-center">
                        <EmptyClassesArt className="w-[265px] sm:w-[295px] h-auto mb-5 select-none" />
                        <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#586380] dark:text-white tracking-tight max-w-[360px] leading-snug">
                          Bạn chưa tạo hoặc tham gia lớp học nào
                        </h2>
                        <p className="mt-2.5 text-[14.5px] font-medium text-[#757D96] dark:text-[#A8B1D1] max-w-[360px] leading-relaxed">
                          Tạo lớp học để dễ dàng sắp xếp các học phần và chia sẻ với bạn cùng lớp
                        </p>
                        <button
                          type="button"
                          onClick={() => setCreateGroupOpen(true)}
                          className="mt-6 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs cursor-pointer"
                        >
                          Tham gia hoặc tạo lớp học
                        </button>
                      </div>
                    ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {groups.map((g) => (
                        <div
                          key={g.id}
                          onClick={() => setDetailGroupId(g.id)}
                          className="cursor-pointer bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] hover:border-[#4255FF] p-5 flex flex-col justify-between transition shadow-xs hover:shadow-md"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4255FF] dark:text-[#9AA7FF]">
                                <Users className="w-4 h-4" />
                                {g.memberCount} thành viên • {g.setCount} học phần
                              </span>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#EDEFFF] dark:bg-[#2E3856] text-[#4255FF] dark:text-[#9AA7FF]">
                                {g.myRole}
                              </span>
                            </div>
                            <h3 className="text-base font-extrabold text-[#282E3E] dark:text-white line-clamp-1">
                              {g.name}
                            </h3>
                            {g.description && (
                              <p className="mt-1 text-xs text-[#586380] dark:text-[#A8B1D1] line-clamp-2">
                                {g.description}
                              </p>
                            )}
                          </div>

                          <div className="mt-4 pt-3 border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-bold text-[#586380] dark:text-[#A8B1D1]">
                              Mã: {g.inviteCode}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleCopyInviteCode(g.inviteCode, e)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F6F7FB] dark:bg-[#171836] text-xs font-bold text-[#282E3E] dark:text-white hover:text-[#4255FF]"
                            >
                              {copiedCode === g.inviteCode ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                  Đã copy
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  Copy mã
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                );
              })()}

              {/* TAB 4: THƯ MỤC */}
              {activeTab === 'folders' && (() => {
                const isFoldersEmpty = previewEmptySets || folders.length === 0;
                const activeFolderFilterLabel =
                  FOLDER_FILTER_OPTIONS.find((opt) => opt.id === folderFilter)?.label || 'Do bạn tạo';
                return (
                  <div>
                    {/* Bare folder icon (larger, no square wrapper — Image 3) */}
                    <div className="rounded-2xl bg-[#F6F7FB] dark:bg-[#202140] px-6 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3.5">
                        <QuizletFolderIcon className="w-[34px] h-[30px] text-[#586380] dark:text-[#A8B1D1] shrink-0" />
                        <span className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                          Tạo một thư mục để sắp xếp các học phần
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFolder(null);
                          setFolderModalOpen(true);
                        }}
                        className="px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shrink-0 cursor-pointer"
                      >
                        Tạo
                      </button>
                    </div>

                    {/* Custom Pill Filter Dropdown (Images 2 & 3) */}
                    <div className="mt-6">
                      <div className="relative w-fit" ref={folderMenuRef}>
                        <button
                          type="button"
                          onClick={() => setFolderMenuOpen((prev) => !prev)}
                          aria-expanded={folderMenuOpen}
                          aria-haspopup="listbox"
                          className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9AA7FF] ${
                            folderMenuOpen
                              ? 'bg-[#EDEFF4] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                              : 'bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140]'
                          }`}
                        >
                          <span>{activeFolderFilterLabel}</span>
                          <ChevronsUpDown className="w-3.5 h-3.5 text-[#586380] dark:text-[#A8B1D1]" />
                        </button>

                        {folderMenuOpen && (
                          <div
                            role="listbox"
                            className="absolute left-0 mt-2 w-[210px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2.5 z-30"
                          >
                            {FOLDER_FILTER_OPTIONS.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                role="option"
                                aria-selected={folderFilter === opt.id}
                                onClick={() => {
                                  setFolderFilter(opt.id);
                                  setFolderMenuOpen(false);
                                }}
                                className="w-full text-left px-5 py-2.5 text-[14.5px] font-bold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {isFoldersEmpty ? (
                      <div className="pt-[34px] pb-20 px-4 flex flex-col items-center text-center">
                        <EmptyFoldersArt className="w-[285px] sm:w-[320px] h-auto mb-0 select-none" />
                        <h2 className="-mt-[12px] text-[20px] sm:text-[22px] font-extrabold text-[#586380] dark:text-white tracking-tight max-w-[340px] leading-snug">
                          Bạn chưa tạo thư mục nào
                        </h2>
                        <p className="mt-2.5 text-[14.5px] font-medium text-[#757D96] dark:text-[#A8B1D1] max-w-[340px] leading-relaxed">
                          Tạo một thư mục để sắp xếp các học phần của bạn
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFolder(null);
                            setFolderModalOpen(true);
                          }}
                          className="mt-6 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs cursor-pointer"
                        >
                          Tạo thư mục
                        </button>
                      </div>
                    ) : (
                      <div className="pt-[30px] space-y-[8px]">
                        {folders.map((folder) => {
                          const menuKey = `folder_${folder.id}`;
                          return (
                            <div
                              key={menuKey}
                              onClick={() => navigate(`/folders/${folder.id}`)}
                              className="group cursor-pointer px-4 py-3.5 rounded-[12px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center justify-between gap-4 transition-colors"
                            >
                              <div className="flex items-center gap-4 min-w-0 flex-1">
                                <div className="w-10 h-10 rounded-lg bg-[#EDEFF4] group-hover:bg-white group-hover:shadow-xs dark:bg-[#202140] dark:group-hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0 transition-all">
                                  <QuizletFolderIcon className="w-[22px] h-[19px]" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#282E3E] dark:text-white truncate leading-[1.35]">
                                    {folder.name}
                                  </p>
                                  <p className="mt-0.5 text-[13.5px] font-bold text-[#757D96] dark:text-[#939BB4] flex items-center truncate">
                                    <span className="shrink-0">Thư mục</span>
                                    <span
                                      className="mx-2 w-[3.5px] h-[3.5px] rounded-full bg-[#757D96] dark:bg-[#939BB4] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span className="shrink-0">{folder.setCount ?? 0} mục</span>
                                  </p>
                                </div>
                              </div>

                              <div
                                className="relative shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenMenuKey((prev) => (prev === menuKey ? null : menuKey))
                                  }
                                  aria-label="Tùy chọn thư mục"
                                  className={`p-2 rounded-full text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition-colors cursor-pointer ${
                                    openMenuKey === menuKey
                                      ? 'bg-[#EDEFF4] dark:bg-[#2E3856] opacity-100'
                                      : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                                  }`}
                                >
                                  <MoreHorizontal className="w-5 h-5" />
                                </button>

                                {openMenuKey === menuKey && (
                                  <div className="absolute right-0 mt-1.5 w-[190px] bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuKey(null);
                                        setEditingFolder(folder);
                                        setFolderModalOpen(true);
                                      }}
                                      className="w-full flex items-center gap-3 px-5 py-2.5 text-[14.5px] font-bold text-[#586380] hover:bg-[#F6F7FB] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] dark:hover:text-white transition-colors cursor-pointer"
                                    >
                                      <Edit3 className="w-[18px] h-[18px]" />
                                      <span>Sửa thư mục</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuKey(null);
                                        handleDeleteFolder(folder);
                                      }}
                                      className="w-full flex items-center gap-3 px-5 py-2.5 text-[14.5px] font-bold text-[#C91D2E] dark:text-red-400 hover:bg-red-50 dark:hover:bg-[#431F25] transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-[18px] h-[18px]" />
                                      <span>Xóa thư mục</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* TAB 5: BÀI KIỂM TRA THỬ */}
              {activeTab === 'tests' && (
                <div className="pt-[78px] pb-20 px-4 flex flex-col items-center text-center">
                  <EmptyPracticeTestsArt className="w-[88px] sm:w-[94px] h-auto mb-5 select-none" />
                  <h2 className="text-[20px] sm:text-[22px] font-extrabold text-[#586380] dark:text-white tracking-tight max-w-[390px] leading-snug">
                    Tìm và làm các bài kiểm tra thử dựa trên những gì bạn đang học
                  </h2>
                  <Link
                    to="/explore?mode=test"
                    className="mt-6 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold transition shadow-xs"
                  >
                    Tìm kiếm bài kiểm tra thử
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>

        <PageFooterBar
          onPrivacyClick={() =>
            showToast('Chính sách quyền riêng tư của ELearner đang được áp dụng.')
          }
          onTermsClick={() =>
            showToast('Điều khoản sử dụng của ELearner đang được áp dụng.')
          }
        />
      </div>

      {/* Folder Modals */}
      <FolderModal
        open={folderModalOpen}
        initialFolder={editingFolder}
        onClose={() => setFolderModalOpen(false)}
        onSaved={() => {
          showToast(editingFolder ? 'Đã cập nhật thư mục.' : 'Đã tạo thư mục mới.');
          loadAllLibraryData();
        }}
      />

      <FolderDetailModal
        folderId={detailFolderId}
        mySets={mySets}
        onClose={() => {
          setDetailFolderId(null);
          if (searchParams.has('folderId')) {
            const next = new URLSearchParams(searchParams);
            next.delete('folderId');
            setSearchParams(next, { replace: true });
          }
        }}
        onChanged={loadAllLibraryData}
      />

      {/* Study Group Modals */}
      <CreateGroupModal
        open={createGroupOpen}
        onClose={() => setCreateGroupOpen(false)}
        onCreated={(created) => {
          showToast(`Đã tạo lớp "${created?.name || ''}".`);
          loadAllLibraryData();
        }}
      />

      <JoinGroupModal
        open={joinGroupOpen}
        onClose={() => setJoinGroupOpen(false)}
        onJoined={(joined) => {
          showToast(`Đã tham gia lớp "${joined?.name || ''}".`);
          loadAllLibraryData();
        }}
      />

      <GroupDetailModal
        groupId={detailGroupId}
        mySets={mySets}
        onClose={() => setDetailGroupId(null)}
        onChanged={loadAllLibraryData}
      />

      <DeleteFolderModal
        open={Boolean(folderToDelete)}
        deleting={deletingFolder}
        onCancel={() => setFolderToDelete(null)}
        onConfirm={confirmDeleteFolder}
      />

      {/* Floating "Hỏi EMind" AI Helper Button on Sets tab */}
      {activeTab === 'sets' && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40">
          <EmindFloatingButton onClick={() => setAiHelperOpen(true)} />
        </div>
      )}

      <AiChatDrawer
        open={aiHelperOpen}
        onClose={() => {
          setAiHelperOpen(false);
          loadAllLibraryData();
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
