import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Bookmark,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  GitMerge,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Share,
  Star,
  Trash2,
  TrendingUp,
  Volume2,
  X,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import AiChatDrawer from '../components/chatbot/AiChatDrawer';
import EmindFloatingButton from '../components/chatbot/EmindFloatingButton';
import UserAvatar from '../components/common/UserAvatar';
import CardPreviewDeck from '../components/sets/CardPreviewDeck';
import EditFlashcardModal from '../components/sets/EditFlashcardModal';
import {
  FlashcardsModeIcon,
  FunGamesSection,
  LearnModeIcon,
  SocialAndStudyModeBar,
  TeacherSetActionBar,
  TestModeIcon,
} from '../components/sets/StudyModeSelector';
import SampleQuestionWidget from '../components/sets/SampleQuestionWidget';
import SaveToFolderModal from '../components/sets/SaveToFolderModal';
import ShareSetModal from '../components/sets/ShareSetModal';
import DeleteSetConfirmModal from '../components/editor/DeleteSetConfirmModal';
import flashcardApi from '../api/flashcardApi';
import studyApi from '../api/studyApi';
import { useAuthStore } from '../store/useAuthStore';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { extractApiErrorMessage, formatShortDate } from '../utils/userHelpers';
import {
  loadSetRichHtmlMap,
  parseCardMedia,
  sanitizeCardRichHtml,
  saveCardRichHtml,
} from '../utils/cardMediaHelper';
import { unlockAudio } from '../utils/soundEffects';
import {
  readCardStudyStats,
  recordCardStudyExposure,
  resetCardStudyStats,
} from '../utils/cardStatsStorage';
import { getActiveFriendsSession } from '../utils/studyFriendsSession';

function QuizletPencilIcon({ className = 'w-[20px] h-[20px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M15.85 4.45a1.9 1.9 0 0 1 2.69 0l1.01 1.01a1.9 1.9 0 0 1 0 2.69L9.15 18.55l-4.4 1.05 1.05-4.4L15.85 4.45Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.9 6.4l3.7 3.7"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BlocksMiniIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="4.5" width="5.5" height="5.5" rx="1.2" fill="#73E5FF" />
      <rect x="11.2" y="4.5" width="5.5" height="5.5" rx="1.2" fill="#4255FF" />
      <rect x="4.5" y="11.2" width="5.5" height="5.5" rx="1.2" fill="#4255FF" />
      <rect x="11.2" y="11.2" width="5.5" height="5.5" rx="1.2" fill="#73E5FF" />
      <rect x="18" y="11.2" width="5.5" height="5.5" rx="1.2" fill="#4255FF" />
      <rect x="4.5" y="18" width="5.5" height="5.5" rx="1.2" fill="#4255FF" />
      <rect x="11.2" y="18" width="5.5" height="5.5" rx="1.2" fill="#4255FF" />
      <rect x="18" y="18" width="5.5" height="5.5" rx="1.2" fill="#4255FF" />
    </svg>
  );
}

function BlastMiniIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M19.8 5.2c-3.9.2-7.4 2.1-9.8 5.2l-3.6.7c-.7.1-1.1.8-.8 1.5l1.3 2.8 4.4 4.4 2.8 1.3c.7.3 1.4-.1 1.5-.8l.7-3.6c3.1-2.4 5-5.9 5.2-9.8.1-1-.7-1.8-1.7-1.7Z"
        fill="#4255FF"
      />
      <circle cx="16.2" cy="11.8" r="2.1" fill="#FFFFFF" />
      <path
        d="M7.8 20.2c-1.5.4-2.8.1-3.3-.4.4-1.2.9-2.2 1.8-2.9l1.5 3.3Z"
        fill="#73E5FF"
      />
    </svg>
  );
}

function MatchMiniIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="6" width="14" height="10" rx="2.4" fill="#4255FF" />
      <path d="M7.5 11h7" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
      <rect x="10" y="13" width="14" height="10" rx="2.4" fill="#73E5FF" />
      <path d="M13.5 18h7" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

const VISIBILITY_BADGE = {
  PUBLIC: {
    label: 'Công khai',
    icon: Globe,
  },
  LINK_ONLY: {
    label: 'Người có liên kết',
    icon: Link2,
  },
  PRIVATE: {
    label: 'Riêng tư',
    icon: Lock,
  },
};

function formatGoogleCalendarUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export default function SetDetailPage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, accessToken } = useAuthStore();
  const isAuthenticated = Boolean(user && accessToken);
  const queryToken = searchParams.get('token') || undefined;

  const tts = useTextToSpeech();
  const studyModesRef = useRef(null);
  const termsSectionRef = useRef(null);
  const moreMenuRef = useRef(null);
  const sortMenuRef = useRef(null);
  const sortBtnRef = useRef(null);
  const reviewMenuRef = useRef(null);
  const relatedScrollRef = useRef(null);
  const relatedTrackRef = useRef(null);

  const [setDetail, setSetDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Students also studied (related flashcard sets) + Preview modal
  const [relatedSets, setRelatedSets] = useState([]);
  const [relatedTab, setRelatedTab] = useState('sets'); // 'sets' | 'same-upload'
  const [relatedScrollThumb, setRelatedScrollThumb] = useState({
    leftPct: 0,
    widthPct: 24,
    hasOverflow: false,
  });
  const [draggingRelatedThumb, setDraggingRelatedThumb] = useState(false);
  const [previewSet, setPreviewSet] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Mastery stats + per-card progress for Quizlet-style "Still learning / Not studied / Mastered"
  const [setMastery, setSetMastery] = useState(null);
  const [cardProgressMap, setCardProgressMap] = useState({});
  const [localCardStats, setLocalCardStats] = useState({ resetAt: null, cards: {} });
  const [previewResumeState, setPreviewResumeState] = useState(null);

  const [isSaved, setIsSaved] = useState(false);
  const [cloning, setCloning] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  // Modals
  const [saveFolderModalOpen, setSaveFolderModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [resetProgressModalOpen, setResetProgressModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [starredCardIds, setStarredCardIds] = useState([]);
  const [togglingStarId, setTogglingStarId] = useState(null);

  // Inline card edit state (Quizlet-style pencil edit inside Terms list)
  const [editingCardId, setEditingCardId] = useState(null);
  const [editingTerm, setEditingTerm] = useState('');
  const [editingDef, setEditingDef] = useState('');
  const [editingFocusedField, setEditingFocusedField] = useState(null);
  const [inlineFormatState, setInlineFormatState] = useState({
    term: { bold: false, italic: false, underline: false, highlight: false },
    definition: { bold: false, italic: false, underline: false, highlight: false },
  });
  const [richHtmlMap, setRichHtmlMap] = useState({});
  const [savingInlineCard, setSavingInlineCard] = useState(false);
  const inlineTermRef = useRef(null);
  const inlineDefRef = useRef(null);

  useEffect(() => {
    if (setDetail?.id) {
      setRichHtmlMap(loadSetRichHtmlMap(setDetail.id));
    }
  }, [setDetail?.id]);

  const [cardFilterTab, setCardFilterTab] = useState('all'); // 'all' | 'starred'
  const [sortMode, setSortMode] = useState('stats'); // 'stats' | 'original' | 'alphabetical'
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [hideMode, setHideMode] = useState(null); // null | 'definition' | 'term'
  const [hideTarget, setHideTarget] = useState('definition'); // 'definition' | 'term'
  const [showTermsFloatingBar, setShowTermsFloatingBar] = useState(false);
  const [reviewMenuOpen, setReviewMenuOpen] = useState(false);
  const [aiHelperOpen, setAiHelperOpen] = useState(false);
  const [listImageZoom, setListImageZoom] = useState({
    open: false,
    expanded: false,
    src: '',
    alt: '',
    fromTransform: 'translate3d(0, 0, 0) scale(0.25)',
  });
  const listZoomTimerRef = useRef(null);

  const closeListImageZoom = useCallback(() => {
    setListImageZoom((prev) => (prev.open ? { ...prev, expanded: false } : prev));
    if (listZoomTimerRef.current) clearTimeout(listZoomTimerRef.current);
    listZoomTimerRef.current = setTimeout(() => {
      setListImageZoom({
        open: false,
        expanded: false,
        src: '',
        alt: '',
        fromTransform: 'translate3d(0, 0, 0) scale(0.25)',
      });
    }, 220);
  }, []);

  const openListImageZoom = (src, alt, imgEl) => {
    if (!src) return;
    if (listZoomTimerRef.current) clearTimeout(listZoomTimerRef.current);
    let fromTransform = 'translate3d(0, 0, 0) scale(0.25)';
    if (imgEl && typeof window !== 'undefined') {
      const rect = imgEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const targetWidth = Math.min(920, vw * 0.82);
      const dx = rect.left + rect.width / 2 - vw / 2;
      const dy = rect.top + rect.height / 2 - vh / 2;
      const scale = Math.max(0.14, Math.min(0.55, rect.width / targetWidth));
      fromTransform = `translate3d(${Math.round(dx)}px, ${Math.round(dy)}px, 0) scale(${scale.toFixed(3)})`;
    }
    setListImageZoom({ open: true, expanded: false, src, alt: alt || '', fromTransform });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setListImageZoom((prev) => (prev.open ? { ...prev, expanded: true } : prev));
      });
    });
  };

  useEffect(() => {
    if (!listImageZoom.open) return undefined;
    const onEsc = (e) => {
      if (e.key === 'Escape') closeListImageZoom();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [listImageZoom.open, closeListImageZoom]);

  useEffect(() => () => {
    if (listZoomTimerRef.current) clearTimeout(listZoomTimerRef.current);
  }, []);

  // Ratings state
  const [myRating, setMyRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingsList, setRatingsList] = useState([]);

  // Toast feedback
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Show floating bottom bar only when scrolled down to the Terms section
  useEffect(() => {
    const checkScroll = () => {
      if (!termsSectionRef.current) {
        setShowTermsFloatingBar(false);
        return;
      }
      const rect = termsSectionRef.current.getBoundingClientRect();
      setShowTermsFloatingBar(rect.top < window.innerHeight - 100);
    };
    checkScroll();
    window.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      window.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [setDetail?.id]);

  // Close "...", sort, and review activity dropdowns on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
      }
      if (reviewMenuRef.current && !reviewMenuRef.current.contains(e.target)) {
        setReviewMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const effectiveToken = useMemo(
    () => queryToken || setDetail?.shareToken || undefined,
    [queryToken, setDetail?.shareToken]
  );

  const shareUrl = useMemo(() => {
    if (!setDetail) return '';
    const base = `${window.location.origin}/sets/${setDetail.id}`;
    return setDetail.visibility === 'LINK_ONLY' && setDetail.shareToken
      ? `${base}?token=${encodeURIComponent(setDetail.shareToken)}`
      : base;
  }, [setDetail]);

  const loadSetDetail = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = shareToken
        ? await flashcardApi.getSetByShareToken(shareToken)
        : await flashcardApi.getSetById(id, queryToken);
      const data = res.data;
      setSetDetail(data);

      const resolvedId = data?.id;
      const tokenForSubCalls = queryToken || data?.shareToken || undefined;
      if (resolvedId) {
        setLocalCardStats(readCardStudyStats(user?.id, resolvedId));
        try {
          const userPart = user?.id ? `u${user.id}_` : 'guest_';
          const rawLocal = localStorage.getItem(`smartflash_study_state_v1_${userPart}set_${resolvedId}`);
          const localParsed = rawLocal ? JSON.parse(rawLocal) : null;
          if (localParsed) {
            setPreviewResumeState(localParsed);
            previewBasicStateRef.current = {
              knowCardIds: Array.isArray(localParsed.knowCardIds) ? localParsed.knowCardIds : [],
              stillLearningCardIds: Array.isArray(localParsed.stillLearningCardIds)
                ? localParsed.stillLearningCardIds
                : [],
            };
          } else {
            setPreviewResumeState(null);
            previewBasicStateRef.current = { knowCardIds: [], stillLearningCardIds: [] };
          }
        } catch {
          setPreviewResumeState(null);
        }
      }

      if (resolvedId) {
        flashcardApi
          .getSetRatings(resolvedId, { page: 0, size: 10, token: tokenForSubCalls })
          .then((r) => setRatingsList(r.data?.items || []))
          .catch(() => {});

        // Load related flashcard sets for "Students also studied"
        Promise.allSettled([
          flashcardApi.search({
            categoryId: data?.category?.id || undefined,
            sort: 'popular',
            page: 0,
            size: 10,
          }),
          flashcardApi.explore(),
        ]).then(([catRes, expRes]) => {
          const candidates = [];
          if (catRes.status === 'fulfilled' && Array.isArray(catRes.value?.data?.items)) {
            candidates.push(...catRes.value.data.items);
          }
          if (expRes.status === 'fulfilled' && expRes.value?.data) {
            const expData = expRes.value.data;
            if (Array.isArray(expData.popularSets)) candidates.push(...expData.popularSets);
            if (Array.isArray(expData.trendingSets)) candidates.push(...expData.trendingSets);
            if (Array.isArray(expData.recentSets)) candidates.push(...expData.recentSets);
            if (Array.isArray(expData.featuredSets)) candidates.push(...expData.featuredSets);
          }
          const seen = new Set([String(resolvedId)]);
          const unique = [];
          for (const item of candidates) {
            if (!item?.id || seen.has(String(item.id))) continue;
            seen.add(String(item.id));
            unique.push(item);
            if (unique.length >= 10) break;
          }
          setRelatedSets(unique);
        });
      }

      if (resolvedId && isAuthenticated) {
        Promise.allSettled([
          flashcardApi.getInteraction(resolvedId, tokenForSubCalls),
          flashcardApi.getStarredCards(resolvedId, tokenForSubCalls),
          studyApi.getSetMastery(resolvedId, tokenForSubCalls),
          studyApi.getSmartSession({ setId: resolvedId, limit: 200, shareToken: tokenForSubCalls }),
        ]).then(([interRes, starRes, masteryRes, sessionRes]) => {
          if (interRes.status === 'fulfilled' && interRes.value?.data) {
            const inter = interRes.value.data;
            setIsSaved(Boolean(inter.saved));
            if (inter.rating) setMyRating(Number(inter.rating));
            if (inter.reviewComment) setReviewComment(inter.reviewComment);

            const rJson = inter.resumeStateJson || {};
            let serverResume = rJson.flashcardSorting || null;
            if (!serverResume && typeof rJson.currentCardIndex === 'number') {
              serverResume = {
                sortingMode: rJson.activeFlashcardSubmode || 'browsing',
                currentIndex: rJson.currentCardIndex,
              };
            }
            if (serverResume) {
              setPreviewResumeState((prevLocal) => {
                const ta = prevLocal?.updatedAt ? new Date(prevLocal.updatedAt).getTime() : 0;
                const tb = serverResume?.updatedAt ? new Date(serverResume.updatedAt).getTime() : 0;
                const winner = tb >= ta ? serverResume : prevLocal;
                if (winner) {
                  previewBasicStateRef.current = {
                    knowCardIds: Array.isArray(winner.knowCardIds) ? winner.knowCardIds : [],
                    stillLearningCardIds: Array.isArray(winner.stillLearningCardIds)
                      ? winner.stillLearningCardIds
                      : [],
                  };
                }
                return winner;
              });
            }
          }
          if (starRes.status === 'fulfilled' && starRes.value?.data) {
            setStarredCardIds(starRes.value.data.starredCardIds || []);
          }
          if (masteryRes.status === 'fulfilled' && masteryRes.value?.data) {
            setSetMastery(masteryRes.value.data);
          } else {
            setSetMastery(null);
          }
          if (sessionRes.status === 'fulfilled' && Array.isArray(sessionRes.value?.data?.cards)) {
            const pMap = {};
            sessionRes.value.data.cards.forEach((item) => {
              if (item?.cardId != null) pMap[String(item.cardId)] = item;
            });
            setCardProgressMap(pMap);
          } else {
            setCardProgressMap({});
          }
        });
      } else {
        setIsSaved(false);
        setStarredCardIds([]);
        setSetMastery(null);
        setCardProgressMap({});
      }
    } catch (err) {
      setErrorMsg(
        extractApiErrorMessage(err, 'Không thể tải học phần này hoặc bạn không có quyền xem.')
      );
      setSetDetail(null);
    } finally {
      setLoading(false);
    }
  }, [id, shareToken, queryToken, isAuthenticated, user?.id]);

  useEffect(() => {
    loadSetDetail();
  }, [loadSetDetail]);

  const requireAuthOrRedirect = useCallback(
    (actionLabel) => {
      if (isAuthenticated) return true;
      showToast(`Vui lòng đăng nhập để ${actionLabel}.`, 'warning');
      navigate('/login', { state: { from: location } });
      return false;
    },
    [isAuthenticated, location, navigate, showToast]
  );

  const handleOpenSaveModal = () => {
    if (!setDetail || !requireAuthOrRedirect('lưu vào thư mục')) return;
    setSaveFolderModalOpen(true);
  };

  const handleToggleBookmarkOnly = async (shouldSave) => {
    if (!setDetail || !requireAuthOrRedirect('lưu học phần')) return;
    try {
      if (shouldSave) {
        await flashcardApi.saveSet(setDetail.id, effectiveToken);
        setIsSaved(true);
        showToast('Đã lưu học phần vào thư viện!', 'success');
      } else {
        await flashcardApi.unsaveSet(setDetail.id, effectiveToken);
        setIsSaved(false);
        showToast('Đã bỏ lưu học phần.', 'info');
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật trạng thái lưu.'), 'error');
    }
  };

  const handleAddToGoogleCalendar = () => {
    if (!setDetail) return;
    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(9, 0, 0, 0);
    const end = new Date(start.getTime() + 30 * 60 * 1000);

    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `Ôn tập: ${setDetail.title}`,
      dates: `${formatGoogleCalendarUtc(start)}/${formatGoogleCalendarUtc(end)}`,
      details: `Lịch ôn tập bộ thẻ "${setDetail.title}" (${cards.length} thuật ngữ) trên ELearner:\n${shareUrl}`,
    });

    window.open(
      `https://calendar.google.com/calendar/render?${params.toString()}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleCloneSet = async () => {
    if (!setDetail || !requireAuthOrRedirect('tạo bản sao học phần')) return;
    setCloning(true);
    setMoreMenuOpen(false);
    try {
      const res = await flashcardApi.cloneSet(setDetail.id, null, effectiveToken);
      const cloned = res.data;
      showToast('Đã tạo một bản sao học phần!', 'success');
      if (cloned?.id) {
        navigate(`/sets/${cloned.id}/edit`);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể tạo bản sao học phần.'), 'error');
    } finally {
      setCloning(false);
    }
  };

  const handleExportCards = () => {
    if (!setDetail) return;
    setMoreMenuOpen(false);
    const lines = cards.map((c) => `${c.term || ''}\t${c.definition || ''}`).join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(setDetail.title || 'flashcards').replace(/[^a-zA-Z0-9-_]+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Đã xuất danh sách thẻ (.txt)!', 'success');
  };

  const handleCopyEmbed = async () => {
    if (!setDetail) return;
    setMoreMenuOpen(false);
    const embedCode = `<iframe src="${shareUrl}" width="100%" height="500" style="border:0;"></iframe>`;
    try {
      await navigator.clipboard?.writeText(embedCode);
      showToast('Đã sao chép mã nhúng HTML!', 'success');
    } catch {
      showToast('Không thể sao chép mã nhúng.', 'error');
    }
  };

  const handleToggleStarGroup = async (groupCards) => {
    const targetCards = groupCards || filteredListCards;
    if (!setDetail || targetCards.length === 0 || !requireAuthOrRedirect('gắn sao thẻ')) {
      return;
    }
    const allStarred = targetCards.every((c) => starredCardIds.includes(c.id));
    try {
      if (allStarred) {
        await Promise.all(
          targetCards.map((c) => flashcardApi.unstarCard(setDetail.id, c.id))
        );
        const visibleIds = new Set(targetCards.map((c) => c.id));
        setStarredCardIds((prev) => prev.filter((cid) => !visibleIds.has(cid)));
        showToast('Đã bỏ gắn sao các thẻ trong nhóm này.', 'info');
      } else {
        const toStar = targetCards.filter((c) => !starredCardIds.includes(c.id));
        await Promise.all(
          toStar.map((c) => flashcardApi.starCard(setDetail.id, c.id, effectiveToken))
        );
        setStarredCardIds((prev) => [
          ...prev,
          ...toStar.map((c) => c.id).filter((cid) => !prev.includes(cid)),
        ]);
        showToast(`Đã gắn sao ${toStar.length} thẻ!`, 'success');
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật gắn sao hàng loạt.'), 'error');
    }
  };

  const handleRelatedScroll = useCallback(() => {
    const el = relatedScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 2) {
      setRelatedScrollThumb({ leftPct: 0, widthPct: 100, hasOverflow: false });
      return;
    }
    const widthPct = Math.max(12, Math.min(28, (el.clientWidth / el.scrollWidth) * 45));
    const leftPct = (el.scrollLeft / maxScroll) * (100 - widthPct);
    setRelatedScrollThumb({ leftPct, widthPct, hasOverflow: true });
  }, []);

  const handleRelatedThumbMouseDown = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const scroller = relatedScrollRef.current;
    const track = relatedTrackRef.current;
    if (!scroller || !track) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 2) return;

    const startX = e.clientX;
    const startScrollLeft = scroller.scrollLeft;
    const trackWidth = track.getBoundingClientRect().width;
    const usableTrack = trackWidth * (1 - relatedScrollThumb.widthPct / 100);
    if (usableTrack <= 0) return;

    setDraggingRelatedThumb(true);
    let rafId = null;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const nextScroll = Math.max(0, Math.min(maxScroll, startScrollLeft + (dx / usableTrack) * maxScroll));
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        scroller.scrollLeft = nextScroll;
        rafId = null;
      });
    };

    const onUp = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      setDraggingRelatedThumb(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [relatedScrollThumb.widthPct]);

  const handleRelatedTrackClick = useCallback((e) => {
    const scroller = relatedScrollRef.current;
    const track = relatedTrackRef.current;
    if (!scroller || !track) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 2) return;
    const rect = track.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    scroller.scrollTo({ left: clickRatio * maxScroll, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (relatedScrollRef.current) {
      relatedScrollRef.current.scrollLeft = 0;
    }
    const raf = requestAnimationFrame(() => handleRelatedScroll());
    window.addEventListener('resize', handleRelatedScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleRelatedScroll);
    };
  }, [relatedSets, relatedTab, handleRelatedScroll]);

  const handleOpenPreviewSet = async (summaryItem) => {
    if (!summaryItem?.id) return;
    setPreviewSet({ ...summaryItem, cards: [] });
    setPreviewLoading(true);
    try {
      const res = await flashcardApi.getSetById(summaryItem.id);
      if (res?.data) {
        setPreviewSet(res.data);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể xem trước học phần này.'), 'error');
      setPreviewSet(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleToggleStarCard = async (card) => {
    if (!setDetail || !card || !requireAuthOrRedirect('gắn sao thẻ khó')) return;
    const currentlyStarred = starredCardIds.includes(card.id);
    setTogglingStarId(card.id);
    try {
      if (currentlyStarred) {
        await flashcardApi.unstarCard(setDetail.id, card.id);
        setStarredCardIds((prev) => prev.filter((cid) => cid !== card.id));
      } else {
        await flashcardApi.starCard(setDetail.id, card.id, effectiveToken);
        setStarredCardIds((prev) => (prev.includes(card.id) ? prev : [...prev, card.id]));
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật gắn sao thẻ.'), 'error');
    } finally {
      setTogglingStarId(null);
    }
  };

  const handleSubmitRating = async (e) => {
    e.preventDefault();
    if (!setDetail || !requireAuthOrRedirect('đánh giá học phần')) return;
    if (myRating < 1 || myRating > 5) {
      showToast('Vui lòng chọn từ 1 đến 5 sao.', 'warning');
      return;
    }
    setSubmittingRating(true);
    try {
      await flashcardApi.rateSet(
        setDetail.id,
        { rating: myRating, reviewComment: reviewComment.trim() || null },
        effectiveToken
      );
      showToast('Cảm ơn bạn đã đánh giá học phần!', 'success');
      const [detailRes, ratingsRes] = await Promise.all([
        shareToken
          ? flashcardApi.getSetByShareToken(shareToken)
          : flashcardApi.getSetById(setDetail.id, effectiveToken),
        flashcardApi.getSetRatings(setDetail.id, { page: 0, size: 10, token: effectiveToken }),
      ]);
      if (detailRes.data) setSetDetail(detailRes.data);
      if (ratingsRes.data) setRatingsList(ratingsRes.data.items || []);
      setRatingModalOpen(false);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể gửi đánh giá.'), 'error');
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleConfirmResetProgress = () => {
    if (!setDetail) return;
    try {
      const userPart = user?.id ? `u${user.id}_` : 'guest_';
      const prefixKeys = [
        `smartflash_learn_state_${setDetail.id}`,
        `smartflash_learn_resume_${setDetail.id}`,
        `smartflash_learn_goal_${setDetail.id}`,
        `smartflash_flashcard_progress_${setDetail.id}`,
        `smartflash_study_v2_${userPart}set_${setDetail.id}`,
        `smartflash_test_state_${setDetail.id}`,
      ];
      prefixKeys.forEach((k) => window.localStorage?.removeItem(k));
    } catch {
      // Ignore storage access errors
    }
    const freshStats = resetCardStudyStats(user?.id, setDetail.id);
    if (freshStats) {
      setLocalCardStats(freshStats);
    }
    setSetMastery({
      masteredCount: 0,
      learningCount: 0,
      newCount: cards.length,
      dueCount: 0,
      weakCount: 0,
      overallMastery: 0,
      cardMasteries: {},
    });
    setCardProgressMap({});
    setResetProgressModalOpen(false);
    showToast('Đã đặt lại tiến độ học tập về Chưa học!', 'success');
  };

  const handleConfirmDelete = async () => {
    if (!setDetail) return;
    setDeleting(true);
    try {
      await flashcardApi.deleteSet(setDetail.id);
      setDeleteModalOpen(false);
      navigate('/library');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể xóa học phần.'), 'error');
      setDeleting(false);
    }
  };

  const getFlashcardStudyUrl = useCallback(
    (modeParam) => {
      const base = shareToken
        ? `/sets/share/${encodeURIComponent(shareToken)}/flashcards`
        : `/sets/${setDetail?.id || id}/flashcards`;
      const params = new URLSearchParams();
      if (queryToken) params.set('token', queryToken);
      if (modeParam) params.set('mode', modeParam);
      const qs = params.toString();
      return qs ? `${base}?${qs}` : base;
    },
    [shareToken, setDetail?.id, id, queryToken]
  );

  const handleStartSortingMode = useCallback(
    (modeKey) => {
      if (modeKey === 'spaced') {
        if (!isAuthenticated) {
          requireAuthOrRedirect('học với chế độ Lặp lại ngắt quãng FSRS-4.5 + DKT');
          return;
        }
        navigate(getFlashcardStudyUrl('fsrs'));
      }
      // 'browse' and 'basic' stay right inside CardPreviewDeck on the Detail page
    },
    [isAuthenticated, requireAuthOrRedirect, navigate, getFlashcardStudyUrl]
  );

  const previewBasicStateRef = useRef({ knowCardIds: [], stillLearningCardIds: [] });
  const previewBrowseTimerRef = useRef(null);

  const persistPreviewSnapshot = useCallback(
    (snapshot, immediate = false) => {
      if (!setDetail?.id) return;
      try {
        const userPart = user?.id ? `u${user.id}_` : 'guest_';
        localStorage.setItem(
          `smartflash_study_state_v1_${userPart}set_${setDetail.id}`,
          JSON.stringify(snapshot)
        );
      } catch {
        // Ignore storage quota errors
      }

      if (!user?.id) return;
      const sendToServer = () => {
        flashcardApi
          .saveResumeState(
            setDetail.id,
            {
              studyMode: 'FLASHCARDS',
              resumeStateJson: {
                activeFlashcardSubmode: snapshot.sortingMode,
                currentCardIndex: snapshot.currentIndex,
                flashcardSorting: snapshot,
              },
            },
            queryToken || setDetail?.shareToken
          )
          .catch(() => {});
      };

      if (immediate) {
        if (previewBrowseTimerRef.current) clearTimeout(previewBrowseTimerRef.current);
        sendToServer();
      } else {
        if (previewBrowseTimerRef.current) clearTimeout(previewBrowseTimerRef.current);
        previewBrowseTimerRef.current = setTimeout(sendToServer, 300);
      }
    },
    [setDetail?.id, setDetail?.shareToken, queryToken, user?.id]
  );

  const handlePreviewBrowseProgress = useCallback(
    (cardIndex, _total, completed = false) => {
      if (!setDetail?.id) return;
      const snapshot = {
        sortingMode: 'browsing',
        queueIds: (setDetail?.cards || []).map((c) => c.id),
        currentIndex: cardIndex,
        completed: Boolean(completed),
        updatedAt: new Date().toISOString(),
      };
      persistPreviewSnapshot(snapshot, false);
    },
    [setDetail?.id, setDetail?.cards, persistPreviewSnapshot]
  );

  const handlePreviewBasicClassify = useCallback(
    (card, isKnow) => {
      if (!setDetail?.id || !card?.id) return;
      recordCardStudyExposure(user?.id, setDetail.id, card.id, isKnow);
      setLocalCardStats(readCardStudyStats(user?.id, setDetail.id));

      const prev = previewBasicStateRef.current;
      const nextKnow = isKnow
        ? Array.from(new Set([...prev.knowCardIds, card.id]))
        : prev.knowCardIds.filter((cid) => cid !== card.id);
      const nextStill = !isKnow
        ? Array.from(new Set([...prev.stillLearningCardIds, card.id]))
        : prev.stillLearningCardIds.filter((cid) => cid !== card.id);
      previewBasicStateRef.current = {
        knowCardIds: nextKnow,
        stillLearningCardIds: nextStill,
      };

      const totalDeckCards = setDetail?.cards?.length || 0;
      const sortedSoFar = nextKnow.length + nextStill.length;
      const nextCardIdx =
        totalDeckCards > 0 ? Math.min(totalDeckCards - 1, sortedSoFar) : sortedSoFar;
      const snapshot = {
        sortingMode: 'basic',
        queueIds: (setDetail?.cards || []).map((c) => c.id),
        currentIndex: nextCardIdx,
        knowCardIds: nextKnow,
        stillLearningCardIds: nextStill,
        completed: totalDeckCards > 0 && sortedSoFar >= totalDeckCards,
        updatedAt: new Date().toISOString(),
      };
      persistPreviewSnapshot(snapshot, true);
    },
    [setDetail?.id, setDetail?.cards, user?.id, persistPreviewSnapshot]
  );

  const handlePreviewBasicUndo = useCallback(
    (cardId, prevIdx) => {
      if (!setDetail?.id) return;
      const prev = previewBasicStateRef.current;
      const nextKnow = cardId ? prev.knowCardIds.filter((cid) => cid !== cardId) : prev.knowCardIds;
      const nextStill = cardId
        ? prev.stillLearningCardIds.filter((cid) => cid !== cardId)
        : prev.stillLearningCardIds;
      previewBasicStateRef.current = {
        knowCardIds: nextKnow,
        stillLearningCardIds: nextStill,
      };
      const snapshot = {
        sortingMode: 'basic',
        queueIds: (setDetail?.cards || []).map((c) => c.id),
        currentIndex: Math.max(0, prevIdx || 0),
        knowCardIds: nextKnow,
        stillLearningCardIds: nextStill,
        completed: false,
        updatedAt: new Date().toISOString(),
      };
      persistPreviewSnapshot(snapshot, true);
    },
    [setDetail?.id, setDetail?.cards, persistPreviewSnapshot]
  );

  const handlePreviewSortModeChange = useCallback(
    (mode) => {
      if (!setDetail?.id || mode === 'spaced') return;
      const mapped = mode === 'basic' ? 'basic' : 'browsing';
      if (mapped === 'basic') {
        previewBasicStateRef.current = { knowCardIds: [], stillLearningCardIds: [] };
      }
      const snapshot = {
        sortingMode: mapped,
        queueIds: (setDetail?.cards || []).map((c) => c.id),
        currentIndex: 0,
        knowCardIds: [],
        stillLearningCardIds: [],
        completed: false,
        updatedAt: new Date().toISOString(),
      };
      persistPreviewSnapshot(snapshot, true);
    },
    [setDetail?.id, setDetail?.cards, persistPreviewSnapshot]
  );

  const handlePreviewRestartProgress = useCallback(
    (mode) => {
      if (!setDetail?.id) return;
      const mapped = mode === 'basic' ? 'basic' : 'browsing';
      previewBasicStateRef.current = { knowCardIds: [], stillLearningCardIds: [] };
      const snapshot = {
        sortingMode: mapped,
        queueIds: (setDetail?.cards || []).map((c) => c.id),
        currentIndex: 0,
        knowCardIds: [],
        stillLearningCardIds: [],
        completed: false,
        updatedAt: new Date().toISOString(),
      };
      persistPreviewSnapshot(snapshot, true);
    },
    [setDetail?.id, setDetail?.cards, persistPreviewSnapshot]
  );

  const handleSelectStudyMode = (mode) => {
    if (mode?.key === 'match') {
      unlockAudio();
    }
    const setKey = setDetail?.id || id || shareToken;
    if (mode?.key === 'flashcards') {
      const activeSid = getActiveFriendsSession(user, setKey, 'flashcards');
      if (activeSid) {
        const base = shareToken
          ? `/sets/share/${encodeURIComponent(shareToken)}/flashcards`
          : `/sets/${setDetail?.id || id}/flashcards`;
        const params = new URLSearchParams();
        if (queryToken) params.set('token', queryToken);
        params.set('mode', 'basic');
        params.set('friendsSession', activeSid);
        navigate(`${base}?${params.toString()}`);
        return;
      }
      navigate(getFlashcardStudyUrl());
      return;
    }
    if (
      mode?.key === 'learn' ||
      mode?.key === 'test' ||
      mode?.key === 'match' ||
      mode?.key === 'blast' ||
      mode?.key === 'blocks' ||
      mode?.key === 'gems' ||
      mode?.key === 'live' ||
      mode?.key === 'study-friends'
    ) {
      const subPath = mode.key;
      const base = shareToken
        ? `/sets/share/${encodeURIComponent(shareToken)}/${subPath}`
        : `/sets/${setDetail?.id || id}/${subPath}`;
      const params = new URLSearchParams();
      if (queryToken) params.set('token', queryToken);
      if (subPath !== 'live' && subPath !== 'study-friends') {
        const activeSid = getActiveFriendsSession(user, setKey, subPath);
        if (activeSid) {
          params.set('friendsSession', activeSid);
        }
      }
      const qs = params.toString();
      navigate(qs ? `${base}?${qs}` : base);
      return;
    }
    showToast(
      `Chế độ "${mode.label}" đang được phát triển ở ${mode.phaseNote}. Hãy trải nghiệm Thẻ ghi nhớ (FSRS + DKT), Học thích ứng hoặc Kiểm tra nhé!`,
      'info'
    );
  };

  const cards = useMemo(() => {
    const raw = setDetail?.cards || [];
    return raw.map((c) => {
      const saved = richHtmlMap[String(c.id)];
      if (!saved) return c;
      return {
        ...c,
        termHtml: saved.termHtml || c.termHtml || '',
        defHtml: saved.defHtml || c.defHtml || '',
      };
    });
  }, [setDetail?.cards, richHtmlMap]);

  const deckCards = useMemo(() => {
    if (cardFilterTab === 'starred') {
      const starred = cards.filter((c) => starredCardIds.includes(c.id));
      return starred.length > 0 ? starred : cards;
    }
    return cards;
  }, [cards, cardFilterTab, starredCardIds]);

  const filteredListCards = useMemo(() => {
    const base =
      cardFilterTab === 'starred'
        ? cards.filter((c) => starredCardIds.includes(c.id))
        : [...cards];

    if (cardFilterTab === 'all' && sortMode === 'alphabetical') {
      return [...base].sort((a, b) =>
        (a.term || '').localeCompare(b.term || '', 'vi', { sensitivity: 'base' })
      );
    }
    return base;
  }, [cards, cardFilterTab, starredCardIds, sortMode]);

  // Quizlet "Your stats" strict per-card classification (Order: Still learning -> Not studied -> Mastered):
  // - Not studied (Chưa học): card has NEVER been exposed/answered since last reset
  // - Still learning (Đang học): card has been exposed >= 1 time, but consecutive correct < 2
  // - Mastered (Thành thạo): card has been answered correctly >= 2 times in a row (or FSRS REVIEW >= 2 reps & mastery >= 0.75)
  const { stillLearningCards, notStudiedCards, masteredCards } = useMemo(() => {
    const masteryMap = setMastery?.cardMasteries || {};
    const resetAt = localCardStats?.resetAt || null;
    const localCards = localCardStats?.cards || {};

    const getMastery = (cardId) => {
      const val = masteryMap[String(cardId)] ?? masteryMap[cardId];
      return typeof val === 'number' ? val : 0.5;
    };

    const getValidBackendProg = (cardId) => {
      const prog = cardProgressMap[String(cardId)];
      if (!prog) return null;
      if ((prog.reps || 0) <= 0 || prog.state === 'NEW' || prog.priorityReason === 'NEW_CARD') {
        return null;
      }
      if (resetAt && prog.lastReviewAt) {
        const reviewedTs = new Date(prog.lastReviewAt).getTime();
        if (Number.isFinite(reviewedTs) && reviewedTs <= resetAt) {
          return null;
        }
      } else if (resetAt && !prog.lastReviewAt) {
        return null;
      }
      return prog;
    };

    const learning = [];
    const notStudied = [];
    const mastered = [];

    cards.forEach((card, index) => {
      const cid = String(card.id);
      const localEntry = localCards[cid];
      const backendProg = getValidBackendProg(card.id);
      const m = getMastery(card.id);

      if (localEntry && (localEntry.exposures || 0) > 0) {
        if ((localEntry.correctStreak || 0) >= 2) {
          mastered.push({ card, score: localEntry.correctStreak + m, index });
        } else {
          const accuracy = localEntry.correctCount / Math.max(1, localEntry.exposures);
          learning.push({ card, score: accuracy, index });
        }
      } else if (backendProg) {
        const isReview = backendProg.state === 'REVIEW' || backendProg.stateCode === 2;
        if (isReview && (backendProg.reps || 0) >= 2 && m >= 0.75) {
          mastered.push({ card, score: m, index });
        } else {
          learning.push({ card, score: m, index });
        }
      } else {
        notStudied.push({ card, index });
      }
    });

    learning.sort((a, b) => (a.score !== b.score ? a.score - b.score : a.index - b.index));
    mastered.sort((a, b) => (a.score !== b.score ? b.score - a.score : a.index - b.index));

    return {
      stillLearningCards: learning.map((x) => x.card),
      notStudiedCards: notStudied.map((x) => x.card),
      masteredCards: mastered.map((x) => x.card),
    };
  }, [cards, setMastery, cardProgressMap, localCardStats]);

  const starredCount = useMemo(
    () => cards.filter((c) => starredCardIds.includes(c.id)).length,
    [cards, starredCardIds]
  );

  const syncInlineFormatState = useCallback((field) => {
    if (!field) return;
    try {
      const rawBg = (
        document.queryCommandValue('hiliteColor') ||
        document.queryCommandValue('backColor') ||
        ''
      ).toLowerCase();
      const highlight =
        rawBg.includes('255, 236, 209') ||
        rawBg.includes('ffecd1') ||
        rawBg.includes('255, 248, 220') ||
        rawBg.includes('fff8dc') ||
        rawBg.includes('255, 241, 208') ||
        rawBg.includes('fff1d0');
      setInlineFormatState((prev) => ({
        ...prev,
        [field]: {
          bold: Boolean(document.queryCommandState('bold')),
          italic: Boolean(document.queryCommandState('italic')),
          underline: Boolean(document.queryCommandState('underline')),
          highlight,
        },
      }));
    } catch {
      // Ignore browser command query errors
    }
  }, []);

  const [deckEditCard, setDeckEditCard] = useState(null);
  const [savingDeckModal, setSavingDeckModal] = useState(false);

  const handleSaveDeckModalEdit = async ({ card, term, definition, termHtml, defHtml }) => {
    if (!setDetail || !card || savingDeckModal) return;
    const prevTerm = (card.term || '').trim();
    const prevDef = (card.definition || '').trim();
    const prevTermHtml = (richHtmlMap[String(card.id)]?.termHtml || '').trim();
    const prevDefHtml = (richHtmlMap[String(card.id)]?.defHtml || '').trim();

    const textChanged = term !== prevTerm || definition !== prevDef;
    const htmlChanged = termHtml !== prevTermHtml || defHtml !== prevDefHtml;

    if (!textChanged && !htmlChanged) {
      setDeckEditCard(null);
      return;
    }

    saveCardRichHtml(setDetail.id, card.id, termHtml, defHtml);
    setRichHtmlMap((prev) => ({
      ...prev,
      [String(card.id)]: { termHtml, defHtml },
    }));

    if (!textChanged) {
      setDeckEditCard(null);
      showToast('Đã lưu định dạng thẻ!', 'success');
      return;
    }

    setSavingDeckModal(true);
    try {
      const updatedCardsPayload = (setDetail.cards || []).map((c, idx) => ({
        id: c.id,
        term: c.id === card.id ? (term || prevTerm) : c.term,
        definition: c.id === card.id ? (definition || prevDef) : c.definition,
        hint: c.hint || null,
        imageUrl: c.imageUrl || null,
        position: typeof c.position === 'number' ? c.position : idx,
      }));

      await flashcardApi.updateSet(setDetail.id, {
        title: setDetail.title,
        description: setDetail.description || '',
        visibility: setDetail.visibility || 'PUBLIC',
        categoryId: setDetail.category?.id ?? setDetail.categoryId ?? null,
        termLang: setDetail.termLang || 'en',
        defLang: setDetail.defLang || 'vi',
        cards: updatedCardsPayload,
      });

      setSetDetail((prev) =>
        prev
          ? {
              ...prev,
              cards: (prev.cards || []).map((c) =>
                c.id === card.id
                  ? { ...c, term: term || prevTerm, definition: definition || prevDef }
                  : c
              ),
            }
          : prev
      );
      setDeckEditCard(null);
      showToast('Đã lưu thay đổi thẻ!', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể lưu thay đổi thẻ.'), 'error');
    } finally {
      setSavingDeckModal(false);
    }
  };

  const handleSaveInlineEdit = async (card) => {
    if (!setDetail || !card || savingInlineCard) return;
    const rawTerm = inlineTermRef.current
      ? inlineTermRef.current.innerText.replace(/\r\n/g, '\n').trim()
      : editingTerm.trim();
    const rawDef = inlineDefRef.current
      ? inlineDefRef.current.innerText.replace(/\r\n/g, '\n').trim()
      : editingDef.trim();
    const rawTermHtml = inlineTermRef.current
      ? sanitizeCardRichHtml(inlineTermRef.current.innerHTML)
      : '';
    const rawDefHtml = inlineDefRef.current
      ? sanitizeCardRichHtml(inlineDefRef.current.innerHTML)
      : '';

    const prevTerm = (card.term || '').trim();
    const prevDef = (card.definition || '').trim();
    const prevTermHtml = (richHtmlMap[String(card.id)]?.termHtml || '').trim();
    const prevDefHtml = (richHtmlMap[String(card.id)]?.defHtml || '').trim();

    const textChanged = rawTerm !== prevTerm || rawDef !== prevDef;
    const htmlChanged = rawTermHtml !== prevTermHtml || rawDefHtml !== prevDefHtml;

    if (!textChanged && !htmlChanged) {
      setEditingCardId(null);
      setEditingFocusedField(null);
      return;
    }

    // Always persist rich HTML locally so top Flashcard deck & Terms list stay in sync immediately
    saveCardRichHtml(setDetail.id, card.id, rawTermHtml, rawDefHtml);
    setRichHtmlMap((prev) => ({
      ...prev,
      [String(card.id)]: { termHtml: rawTermHtml, defHtml: rawDefHtml },
    }));

    if (!textChanged) {
      setEditingCardId(null);
      setEditingFocusedField(null);
      showToast('Đã lưu định dạng thẻ!', 'success');
      return;
    }

    setSavingInlineCard(true);
    try {
      const updatedCardsPayload = (setDetail.cards || []).map((c, idx) => ({
        id: c.id,
        term: c.id === card.id ? (rawTerm || prevTerm) : c.term,
        definition: c.id === card.id ? (rawDef || prevDef) : c.definition,
        hint: c.hint || null,
        imageUrl: c.imageUrl || null,
        position: typeof c.position === 'number' ? c.position : idx,
      }));

      await flashcardApi.updateSet(setDetail.id, {
        title: setDetail.title,
        description: setDetail.description || '',
        visibility: setDetail.visibility || 'PUBLIC',
        categoryId: setDetail.category?.id ?? setDetail.categoryId ?? null,
        termLang: setDetail.termLang || 'en',
        defLang: setDetail.defLang || 'vi',
        cards: updatedCardsPayload,
      });

      setSetDetail((prev) =>
        prev
          ? {
              ...prev,
              cards: (prev.cards || []).map((c) =>
                c.id === card.id
                  ? { ...c, term: rawTerm || prevTerm, definition: rawDef || prevDef }
                  : c
              ),
            }
          : prev
      );
      setEditingCardId(null);
      setEditingFocusedField(null);
      showToast('Đã lưu thay đổi thẻ!', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể lưu thay đổi thẻ.'), 'error');
    } finally {
      setSavingInlineCard(false);
    }
  };

  const handleToggleInlineEdit = (card) => {
    if (!card) return;
    if (editingCardId === card.id) {
      handleSaveInlineEdit(card);
      return;
    }
    setEditingCardId(card.id);
    setEditingTerm(card.term || '');
    setEditingDef(card.definition || '');
    setEditingFocusedField('term');
    const savedHtml = richHtmlMap[String(card.id)];
    requestAnimationFrame(() => {
      if (inlineTermRef.current) {
        if (savedHtml?.termHtml) inlineTermRef.current.innerHTML = savedHtml.termHtml;
        else inlineTermRef.current.textContent = card.term || '';
      }
      if (inlineDefRef.current) {
        if (savedHtml?.defHtml) inlineDefRef.current.innerHTML = savedHtml.defHtml;
        else inlineDefRef.current.textContent = card.definition || '';
      }
      inlineTermRef.current?.focus();
      syncInlineFormatState('term');
    });
  };

  const applyInlineFormat = (field, type) => {
    const el = field === 'term' ? inlineTermRef.current : inlineDefRef.current;
    if (!el) return;
    if (document.activeElement !== el) {
      el.focus();
    }
    if (type === 'highlight') {
      const rawBg = (
        document.queryCommandValue('hiliteColor') ||
        document.queryCommandValue('backColor') ||
        ''
      ).toLowerCase();
      const isHighlighted =
        rawBg.includes('255, 236, 209') ||
        rawBg.includes('ffecd1') ||
        rawBg.includes('255, 248, 220') ||
        rawBg.includes('fff8dc') ||
        rawBg.includes('255, 241, 208') ||
        rawBg.includes('fff1d0');
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('hiliteColor', false, isHighlighted ? 'transparent' : '#FFECD1');
    } else {
      document.execCommand('styleWithCSS', false, false);
      document.execCommand(type, false, null);
    }
    const nextPlain = el.innerText.replace(/\r\n/g, '\n');
    if (field === 'term') setEditingTerm(nextPlain);
    else setEditingDef(nextPlain);

    // Live-sync formatting immediately to the top Flashcard deck while editing
    if (setDetail?.id && editingCardId) {
      const nextTermHtml = inlineTermRef.current
        ? sanitizeCardRichHtml(inlineTermRef.current.innerHTML)
        : '';
      const nextDefHtml = inlineDefRef.current
        ? sanitizeCardRichHtml(inlineDefRef.current.innerHTML)
        : '';
      setRichHtmlMap((prev) => ({
        ...prev,
        [String(editingCardId)]: { termHtml: nextTermHtml, defHtml: nextDefHtml },
      }));
    }
    syncInlineFormatState(field);
  };

  const renderTermCardRow = (card) => {
    const isStarred = starredCardIds.includes(card.id);
    const termKey = `list-${card.id}-term`;
    const defKey = `list-${card.id}-def`;
    const isSpeaking = tts.speakingKey === termKey || tts.speakingKey === defKey;
    const isEditing = editingCardId === card.id;
    return (
      <div
        key={card.id}
        className={`bg-white dark:bg-[#202140] rounded-2xl border border-[#E8ECF4]/90 dark:border-[#2E3856] px-[14px] pt-4 sm:px-[18px] sm:pt-4 space-y-2.5 shadow-[0_2px_10px_rgba(40,46,62,0.065),0_1px_3px_rgba(40,46,62,0.04)] ${
          isEditing ? 'pb-[14px]' : 'pb-4'
        }`}
      >
        {/* Top-right action icons: Star + thicker Speaker + Quizlet Pencil (shifted up +2px -> -mt-[5px]) */}
        <div className="flex items-center justify-end gap-[3px] -mt-[5px]">
          <button
            type="button"
            disabled={togglingStarId === card.id}
            title={isStarred ? 'Bỏ gắn sao' : 'Gắn sao thẻ khó'}
            onClick={() => handleToggleStarCard(card)}
            className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
          >
            <Star
              className={`w-[20px] h-[20px] transition-colors ${
                isStarred
                  ? 'fill-[#FFCD1F] text-[#FFCD1F]'
                  : 'fill-[#586380] text-[#586380] dark:fill-[#A8B1D1] dark:text-[#A8B1D1]'
              }`}
            />
          </button>

          {tts.isSupported && (
            <button
              type="button"
              title="Phát âm thuật ngữ"
              onClick={() =>
                tts.speak(
                  hideMode === 'definition'
                    ? card.term
                    : hideMode === 'term'
                      ? card.definition
                      : `${card.term}. ${card.definition}`,
                  hideMode === 'term' ? setDetail.defLang : setDetail.termLang,
                  termKey
                )
              }
              onContextMenu={(e) => {
                e.preventDefault();
                tts.speak(card.definition, setDetail.defLang, defKey);
              }}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors"
            >
              <Volume2
                strokeWidth={2.35}
                className={`w-[22px] h-[22px] transition-colors ${
                  isSpeaking
                    ? 'text-[#FFCD1F]'
                    : 'text-[#586380] dark:text-[#A8B1D1]'
                }`}
              />
            </button>
          )}

          {setDetail?.ownerView && (
            <button
              type="button"
              disabled={savingInlineCard}
              onClick={() => handleToggleInlineEdit(card)}
              title={isEditing ? 'Lưu và đóng chỉnh sửa' : 'Chỉnh sửa thẻ'}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors cursor-pointer"
            >
              <QuizletPencilIcon
                className={`w-[21px] h-[21px] transition-colors ${
                  isEditing
                    ? 'text-[#FFCD1F]'
                    : 'text-[#586380] dark:text-[#A8B1D1]'
                }`}
              />
            </button>
          )}
        </div>

        {/* Term & Definition Columns (Inline editor when pencil clicked, matching Quizlet screenshot) */}
        {(() => {
          const media = parseCardMedia(card);

          if (isEditing) {
            const renderMiniToolbar = (field) => {
              const fmt = inlineFormatState[field] || {};
              return (
                <div className="flex items-center gap-[7px] -mt-[4px] mb-2.5 select-none">
                  <button
                    type="button"
                    title="In đậm"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyInlineFormat(field, 'bold');
                    }}
                    className={`w-8 h-8 rounded-md hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] flex items-center justify-center transition-colors cursor-pointer ${
                      fmt.bold
                        ? 'bg-[#EDEFF4] text-[#282E3E] dark:bg-[#2E3856] dark:text-white'
                        : 'text-[#586380] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <svg viewBox="0 0 16 16" fill="none" className="w-[20px] h-[20px]" aria-hidden="true">
                      <path
                        d="M4.2 2.2h4.1c1.7 0 2.85.9 2.85 2.35 0 1-.58 1.76-1.45 2.08 1.14.28 1.88 1.18 1.88 2.42 0 1.62-1.26 2.75-3.18 2.75H4.2V2.2Zm2.3 3.65h1.55c.72 0 1.18-.35 1.18-.98 0-.6-.46-.95-1.18-.95H6.5v1.93Zm0 4.2h1.75c.82 0 1.32-.4 1.32-1.05 0-.68-.5-1.08-1.32-1.08H6.5v2.13Z"
                        fill="currentColor"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="In nghiêng"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyInlineFormat(field, 'italic');
                    }}
                    className={`w-8 h-8 rounded-md hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] flex items-center justify-center transition-colors cursor-pointer ${
                      fmt.italic
                        ? 'bg-[#EDEFF4] text-[#282E3E] dark:bg-[#2E3856] dark:text-white'
                        : 'text-[#586380] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <svg viewBox="0 0 16 16" fill="none" className="w-[16px] h-[16px]" aria-hidden="true">
                      <path
                        d="M6.4 2.8h5.4M4.2 13.2h5.4M9.1 2.8L6.9 13.2"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Gạch chân"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyInlineFormat(field, 'underline');
                    }}
                    className={`w-8 h-8 rounded-md hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] flex items-center justify-center transition-colors cursor-pointer ${
                      fmt.underline
                        ? 'bg-[#EDEFF4] text-[#282E3E] dark:bg-[#2E3856] dark:text-white'
                        : 'text-[#586380] dark:text-[#CBD5E1]'
                    }`}
                  >
                    <svg viewBox="0 0 16 16" fill="none" className="w-[16px] h-[16px]" aria-hidden="true">
                      <path
                        d="M5 2.7v4.3a3 3 0 0 0 6 0V2.7M4.2 13.3h7.6"
                        stroke="currentColor"
                        strokeWidth="1.65"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Tô sáng màu vàng"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyInlineFormat(field, 'highlight');
                    }}
                    className="group/dot relative w-[20px] h-[20px] ml-1 rounded-full bg-[#FFCD1F] shadow-[0_2px_4px_rgba(255,205,31,0.35)] flex items-center justify-center transition-transform cursor-pointer"
                  >
                    <span
                      className={`w-[15px] h-[15px] rounded-full border-[2px] transition-colors duration-150 ${
                        fmt.highlight
                          ? 'border-[#FFF8DC] dark:border-[#2B2A4A]'
                          : 'border-transparent group-hover/dot:border-[#FFF8DC] dark:group-hover/dot:border-[#2B2A4A]'
                      }`}
                    />
                  </button>
                </div>
              );
            };

            return (
              <div className="flex flex-col sm:flex-row sm:items-stretch gap-5 sm:gap-[23px] pb-0">
                {/* Term inline edit */}
                <div className="sm:w-[calc(34%+48px)] sm:pr-[22px] sm:pb-[2px] sm:border-r-2 border-[#EDEFF4] dark:border-[#2E3856] flex flex-col justify-start min-w-0">
                  {renderMiniToolbar('term')}
                  <div
                    ref={inlineTermRef}
                    role="textbox"
                    aria-multiline="true"
                    contentEditable
                    suppressContentEditableWarning
                    onFocus={() => {
                      setEditingFocusedField('term');
                      syncInlineFormatState('term');
                    }}
                    onKeyUp={() => syncInlineFormatState('term')}
                    onMouseUp={() => syncInlineFormatState('term')}
                    onBlur={() => setEditingFocusedField((f) => (f === 'term' ? null : f))}
                    onInput={(e) => setEditingTerm(e.currentTarget.innerText.replace(/\r\n/g, '\n'))}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setEditingCardId(null);
                        setEditingFocusedField(null);
                      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveInlineEdit(card);
                      }
                    }}
                    className={`w-full pb-[8px] text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-[#282E3E] dark:text-white outline-none whitespace-pre-wrap break-words transition-colors [&_b]:font-extrabold [&_strong]:font-extrabold ${
                      editingFocusedField === 'term'
                        ? 'border-b-[3px] border-[#FFCD1F]'
                        : 'border-b-[2px] border-[#282E3E] dark:border-[#939BB4]'
                    }`}
                  />
                </div>

                {/* Definition inline edit */}
                <div className="flex-1 flex flex-col justify-start min-w-0">
                  {renderMiniToolbar('definition')}
                  <div
                    ref={inlineDefRef}
                    role="textbox"
                    aria-multiline="true"
                    contentEditable
                    suppressContentEditableWarning
                    onFocus={() => {
                      setEditingFocusedField('definition');
                      syncInlineFormatState('definition');
                    }}
                    onKeyUp={() => syncInlineFormatState('definition')}
                    onMouseUp={() => syncInlineFormatState('definition')}
                    onBlur={() => setEditingFocusedField((f) => (f === 'definition' ? null : f))}
                    onInput={(e) => setEditingDef(e.currentTarget.innerText.replace(/\r\n/g, '\n'))}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setEditingCardId(null);
                        setEditingFocusedField(null);
                      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveInlineEdit(card);
                      }
                    }}
                    className={`w-full pb-[8px] text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-[#282E3E] dark:text-[#E2E8F0] outline-none whitespace-pre-wrap break-words transition-colors [&_b]:font-extrabold [&_strong]:font-extrabold ${
                      editingFocusedField === 'definition'
                        ? 'border-b-[3px] border-[#FFCD1F]'
                        : 'border-b-[2px] border-[#282E3E] dark:border-[#939BB4]'
                    }`}
                  />
                </div>
              </div>
            );
          }

          const savedTermHtml = sanitizeCardRichHtml(card.termHtml);
          const savedDefHtml = sanitizeCardRichHtml(card.defHtml);

          return (
            <div className="flex flex-col sm:flex-row sm:items-stretch gap-5 sm:gap-[23px] pb-1">
              {/* Term column: text on top, large landscape image stacked below (no border-radius, -12px width -> 152px, +2px divider down) */}
              <div className="sm:w-[calc(34%+48px)] sm:pr-[22px] sm:pb-[2px] sm:border-r-2 border-[#EDEFF4] dark:border-[#2E3856] flex flex-col items-start justify-start gap-3 min-w-0">
                {(media.hasTermText || !media.termImageUrl) &&
                  (hideMode === 'term' ? (
                    <span
                      aria-hidden="true"
                      className="inline-block max-w-full rounded-[4px] bg-[#F0F2F7] dark:bg-[#242B47] text-transparent blur-[3.5px] select-none pointer-events-none text-[15.5px] leading-relaxed whitespace-pre-wrap break-words"
                    >
                      {media.termText || card.term}
                    </span>
                  ) : savedTermHtml ? (
                    <p
                      className="text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-[#282E3E] dark:text-white break-words whitespace-pre-wrap transition [&_b]:font-extrabold [&_strong]:font-extrabold"
                      dangerouslySetInnerHTML={{ __html: savedTermHtml }}
                    />
                  ) : (
                    <p className="text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-[#282E3E] dark:text-white break-words whitespace-pre-wrap transition">
                      {media.termText || card.term}
                    </p>
                  ))}

                {card.hint && hideMode !== 'term' && (
                  <p className="-mt-1.5 text-sm text-[#586380] dark:text-[#A8B1D1]">
                    Gợi ý: {card.hint}
                  </p>
                )}

                {media.termImageUrl &&
                  (hideMode === 'term' ? (
                    <div
                      aria-hidden="true"
                      className="w-[138px] h-[106px] bg-[#F0F2F7] dark:bg-[#242B47] blur-[4px] shrink-0 select-none pointer-events-none"
                    />
                  ) : (
                    <img
                      src={media.termImageUrl}
                      alt={media.termText || 'Ảnh thuật ngữ'}
                      onClick={(e) => openListImageZoom(media.termImageUrl, media.termText || 'Ảnh thuật ngữ', e.currentTarget)}
                      title="Nhấn để phóng to ảnh"
                      className="w-[138px] h-[106px] object-cover shrink-0 cursor-zoom-in transition hover:opacity-95"
                    />
                  ))}
              </div>

              {/* Definition column: text on top, large clean image stacked below when both exist (Images 3 & 4) */}
              <div className="flex-1 flex flex-col items-start justify-start gap-3 min-w-0">
                {(media.hasDefText || !media.defImageUrl) &&
                  (hideMode === 'definition' ? (
                    <span
                      aria-hidden="true"
                      className="inline-block max-w-full rounded-[4px] bg-[#F0F2F7] dark:bg-[#242B47] text-transparent blur-[3.5px] select-none pointer-events-none text-[15.5px] leading-relaxed whitespace-pre-wrap break-words"
                    >
                      {media.defText || card.definition}
                    </span>
                  ) : savedDefHtml ? (
                    <p
                      className="text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-left text-[#282E3E] dark:text-[#E2E8F0] break-words whitespace-pre-wrap transition [&_b]:font-extrabold [&_strong]:font-extrabold"
                      dangerouslySetInnerHTML={{ __html: savedDefHtml }}
                    />
                  ) : (
                    <p className="text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-left text-[#282E3E] dark:text-[#E2E8F0] break-words whitespace-pre-wrap transition">
                      {media.defText || card.definition}
                    </p>
                  ))}

                {media.defImageUrl &&
                  (hideMode === 'definition' ? (
                    <div
                      aria-hidden="true"
                      className="w-[138px] h-[106px] bg-[#F0F2F7] dark:bg-[#242B47] blur-[4px] shrink-0 select-none pointer-events-none"
                    />
                  ) : (
                    <img
                      src={media.defImageUrl}
                      alt={media.defText || media.termText || 'Ảnh định nghĩa'}
                      onClick={(e) => openListImageZoom(media.defImageUrl, media.defText || media.termText || 'Ảnh định nghĩa', e.currentTarget)}
                      title="Nhấn để phóng to ảnh"
                      className="w-[138px] h-[106px] object-cover shrink-0 cursor-zoom-in transition hover:opacity-95"
                    />
                  ))}
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  const visMeta = VISIBILITY_BADGE[setDetail?.visibility] || VISIBILITY_BADGE.PUBLIC;
  const VisIcon = visMeta.icon;

  const formatCreatedAgo = (iso) => {
    if (!iso) return '';
    const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Đã tạo vừa xong';
    if (mins < 60) return `Đã tạo ${mins} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Đã tạo ${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `Đã tạo ${days} ngày trước`;
    const months = Math.floor(days / 30);
    if (months < 12) return `Đã tạo ${months} tháng trước`;
    const years = Math.floor(months / 12);
    return `Đã tạo ${years} năm trước`;
  };

  // Show Practice Questions & Students Also Studied only when set has >= 4 valid text cards and is NOT full image-only on term or definition
  const textValidCardsCount = cards.filter((c) => {
    const m = parseCardMedia(c);
    return m.hasTermText && m.hasDefText;
  }).length;
  const hasFullImageOnlySide =
    cards.length > 0 &&
    (cards.every((c) => {
      const m = parseCardMedia(c);
      return Boolean(m.termImageUrl) && !m.hasTermText;
    }) ||
      cards.every((c) => {
        const m = parseCardMedia(c);
        return Boolean(m.defImageUrl) && !m.hasDefText;
      }));
  const showPracticeQuestions = textValidCardsCount >= 4 && !hasFullImageOnlySide;
  const showStudentsAlsoStudied =
    relatedSets.length > 0 &&
    setDetail?.visibility === 'PUBLIC' &&
    textValidCardsCount >= 4 &&
    !hasFullImageOnlySide;

  const sameUploadSets = relatedSets.filter(
    (item) => item.owner?.id && setDetail?.owner?.id && item.owner.id === setDetail.owner.id
  );
  const displayedRelatedSets = relatedTab === 'same-upload' ? sameUploadSets : relatedSets;

  return (
    <MainLayout hideSidebar stickyHeader>
      {/* Page container: use pt-* instead of py-* so sm:py-7 does not override pb-[132px] */}
      <div className="w-full px-4 sm:px-8 lg:pl-[21%] lg:pr-[3%] pt-6 sm:pt-7 pb-[132px]">
        <div className="w-full max-w-[790px]">
          {loading ? (
            <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#586380] dark:text-[#A8B1D1]">
              <Loader2 className="w-8 h-8 animate-spin text-[#4255FF]" />
              <p className="text-sm font-semibold">Đang tải chi tiết học phần...</p>
            </div>
          ) : errorMsg || !setDetail ? (
            <div className="bg-white dark:bg-[#202140] rounded-3xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 sm:p-12 text-center max-w-lg mx-auto my-10">
              <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-500 flex items-center justify-center mx-auto mb-4">
                <AlertCircle className="w-6 h-6" />
              </div>
              <h2 className="text-xl font-extrabold text-[#282E3E] dark:text-white">
                Không thể mở học phần
              </h2>
              <p className="mt-2 text-sm text-[#586380] dark:text-[#A8B1D1]">
                {errorMsg || 'Học phần không tồn tại hoặc đã bị xóa.'}
              </p>
              <div className="mt-6 flex items-center justify-center gap-3">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Khám phá bộ thẻ
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {/* 1. Quizlet-style Header (Matches Images 1 & 2) */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight break-words">
                    {setDetail.title}
                  </h1>

                  {/* Right Action Cluster: Bookmark -> Thêm vào lịch -> Chia sẻ -> Xem thêm (...) */}
                  <div className="flex items-center gap-2 shrink-0">
                    {/* Save / Folder Modal */}
                    <button
                      type="button"
                      onClick={handleOpenSaveModal}
                      title="Lưu vào thư mục"
                      aria-label="Lưu vào thư mục"
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                        isSaved
                          ? 'bg-[#EDEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#9AA7FF]'
                          : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#2E3856] dark:text-[#A8B1D1]'
                      }`}
                    >
                      <Bookmark className={`w-4.5 h-4.5 ${isSaved ? 'fill-current' : ''}`} />
                    </button>

                    {/* Add to Google Calendar (ẩn với Giáo viên) */}
                    {user?.role !== 'TEACHER' && (
                    <button
                      type="button"
                      onClick={handleAddToGoogleCalendar}
                      title="Thêm lịch ôn tập vào Google Calendar"
                      className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] inline-flex items-center gap-2 transition"
                    >
                      <CalendarPlus className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                      <span>Thêm vào lịch</span>
                    </button>
                    )}

                    {/* Share Modal */}
                    <button
                      type="button"
                      onClick={() => setShareModalOpen(true)}
                      title="Chia sẻ học phần"
                      aria-label="Chia sẻ học phần"
                      className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition"
                    >
                      <Share className="w-4.5 h-4.5" />
                    </button>

                    {/* More (...) Dropdown */}
                    <div className="relative" ref={moreMenuRef}>
                      <button
                        type="button"
                        onClick={() => setMoreMenuOpen((prev) => !prev)}
                        title="Xem thêm"
                        aria-label="Xem thêm tùy chọn"
                        className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition"
                      >
                        <MoreHorizontal className="w-4.5 h-4.5" />
                      </button>

                      {moreMenuOpen && (
                        <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(40,46,62,0.14)] py-2 z-40">
                          {setDetail.ownerView && (
                            <Link
                              to={`/sets/${setDetail.id}/edit`}
                              onClick={() => setMoreMenuOpen(false)}
                              className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3"
                            >
                              <Edit3 className="w-4 h-4" />
                              <span>Sửa</span>
                            </Link>
                          )}

                          <button
                            type="button"
                            disabled={cloning}
                            onClick={handleCloneSet}
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3 disabled:opacity-60"
                          >
                            {cloning ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                            <span>Tạo một bản sao</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              window.print();
                            }}
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3"
                          >
                            <Printer className="w-4 h-4" />
                            <span>In</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              handleSelectStudyMode({
                                key: 'match',
                                label: 'Ghép thẻ',
                                phaseNote: 'Phase 6 (T6.5)',
                              });
                            }}
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3"
                          >
                            <GitMerge className="w-4 h-4" />
                            <span>Ghép</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleExportCards}
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3"
                          >
                            <Download className="w-4 h-4" />
                            <span>Xuất</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleCopyEmbed}
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3"
                          >
                            <Code2 className="w-4 h-4" />
                            <span>Nhúng</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setMoreMenuOpen(false);
                              setResetProgressModalOpen(true);
                            }}
                            className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#586380] dark:text-[#E2E8F0] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Đặt lại tiến độ</span>
                          </button>

                          {setDetail.ownerView && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                setDeleteModalOpen(true);
                              }}
                              className="w-full px-4 py-2.5 text-left text-sm font-semibold text-[#D9383A] hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-3"
                            >
                              <Trash2 className="w-4 h-4" />
                              <span>Xóa</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Studiers Today Counter (only shown when > 0 in last 24h) + Star Rating Summary */}
                <div className="flex flex-wrap items-center gap-4">
                  {Number(setDetail.studiersToday || 0) > 0 && (
                    <div className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                      <TrendingUp className="w-4 h-4 text-[#F43F5E]" strokeWidth={2.5} />
                      <span>{Number(setDetail.studiersToday)} người học hôm nay</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (!requireAuthOrRedirect('đánh giá học phần')) return;
                      setRatingModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition"
                  >
                    <Star className="w-4.5 h-4.5 fill-[#FFCD1F] text-[#FFCD1F]" />
                    <span>
                      {Number(setDetail.ratingCount || 0) > 0
                        ? `${Number(setDetail.avgRating || 0).toFixed(1)} (${setDetail.ratingCount} đánh giá)`
                        : 'Để lại đánh giá đầu tiên'}
                    </span>
                  </button>
                </div>

                {/* 2. Role-based Action Bar: Teacher vs Student */}
                <div ref={studyModesRef} className={user?.role === 'TEACHER' ? 'pt-[8px]' : 'pt-[7px]'}>
                  {user?.role === 'TEACHER' ? (
                    <TeacherSetActionBar
                      onOpenLive={() =>
                        navigate(
                          shareToken
                            ? `/sets/share/${shareToken}/live`
                            : `/sets/${setDetail.id}/live`
                        )
                      }
                      onAssignActivity={() =>
                        navigate(`/teacher?action=assign&setId=${setDetail.id}`)
                      }
                      onSelectMode={(mode) => {
                        if (mode.key === 'live' && mode.liveMode) {
                          navigate(
                            shareToken
                              ? `/sets/share/${shareToken}/live/${mode.liveMode}`
                              : `/sets/${setDetail.id}/live/${mode.liveMode}`
                          );
                          return;
                        }
                        handleSelectStudyMode(mode);
                      }}
                    />
                  ) : (
                    <SocialAndStudyModeBar
                      cardCount={cards.length}
                      textCardCount={
                        cards.filter((c) => {
                          const m = parseCardMedia(c);
                          return Boolean((m.termText || '').trim() && (m.defText || '').trim());
                        }).length
                      }
                      onSelectMode={handleSelectStudyMode}
                    />
                  )}
                </div>
              </div>

              {/* 3. 3D Continuous Circular Flip Card Preview Deck (-5px gap from 3 buttons) */}
              <section className="!mt-[27px]">
                <CardPreviewDeck
                  setId={setDetail.id}
                  setTitle={setDetail.title}
                  isOwner={Boolean(setDetail.ownerView)}
                  cards={deckCards}
                  termLang={setDetail.termLang}
                  defLang={setDetail.defLang}
                  starredCardIds={starredCardIds}
                  togglingStarId={togglingStarId}
                  onToggleStar={handleToggleStarCard}
                  onEditCard={(card) => setDeckEditCard(card)}
                  onExpand={() => navigate(getFlashcardStudyUrl())}
                  onStartSortingMode={handleStartSortingMode}
                  onBasicClassifyOutcome={handlePreviewBasicClassify}
                  onBasicUndoOutcome={handlePreviewBasicUndo}
                  onBrowseProgress={handlePreviewBrowseProgress}
                  onSortModeChange={handlePreviewSortModeChange}
                  onRestartDeckProgress={handlePreviewRestartProgress}
                  initialResumeState={previewResumeState}
                  onSelectLearnMode={() =>
                    handleSelectStudyMode({
                      key: 'learn',
                      label: 'Học',
                      phaseNote: 'Phase 6 (T6.4)',
                    })
                  }
                  tts={tts}
                />
              </section>

              {/* 4. Fun Games Section with Quizlet Artworks (+4px from progress bar) */}
              <div className="!mt-[32px]">
                <FunGamesSection cardCount={cards.length} onSelectMode={handleSelectStudyMode} />
              </div>

              {/* 5. Author Strip (+2px gap from FunGamesSection -> 52px) */}
              {setDetail.owner && (
                <div className="!mt-[52px] flex flex-wrap items-center justify-between gap-4">
                  <Link
                    to={setDetail.owner.username ? `/users/${setDetail.owner.username}` : '#'}
                    className="flex items-center gap-3.5 hover:opacity-85 transition"
                  >
                    <UserAvatar
                      src={setDetail.owner.avatarUrl}
                      fullName={setDetail.owner.fullName}
                      username={setDetail.owner.username}
                      size="md"
                      className="!w-12 !h-12 !text-[19px]"
                    />
                    <div className="space-y-0.5">
                      <p className="font-hurme text-[10px] font-medium text-[#939BB4] dark:text-[#7E89B0] leading-tight">
                        Tạo bởi
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-[15.5px] font-bold text-[#282E3E] dark:text-white leading-snug">
                          {setDetail.owner.username || setDetail.owner.fullName}
                        </span>
                        {setDetail.owner.verifiedTeacher && (
                          <BadgeCheck className="w-4 h-4 text-emerald-500" />
                        )}
                        {setDetail.owner.role === 'TEACHER' && (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDEFFF] text-[#586380] dark:bg-[#2E3856] dark:text-[#A8B1D1]">
                            Giáo viên
                          </span>
                        )}
                      </div>
                      {setDetail.createdAt && (
                        <p className="font-hurme text-[11.5px] font-medium text-[#939BB4] dark:text-[#7E89B0] leading-tight">
                          {formatCreatedAgo(setDetail.createdAt)}
                        </p>
                      )}
                    </div>
                  </Link>
                </div>
              )}

              {/* 5.5. Students Also Studied (+5px gap from Author Strip -> 55px, +3px heading gap -> 17px) */}
              {showStudentsAlsoStudied && (
                <section className="!mt-[55px] space-y-[17px]">
                  <h2 className="font-hurme text-[20px] font-bold tracking-normal text-[#282E3E] dark:text-white">
                    Học sinh cũng đã học
                  </h2>

                  <div className="bg-[#F6F7FB] dark:bg-[#171936] rounded-2xl px-4 sm:px-5 pt-[19px] pb-3.5 space-y-4">
                    {/* Tabs: Từ cùng tệp tải lên | Học phần */}
                    <div className="border-b border-[#E5E7F0] dark:border-[#2E3856] flex items-center gap-6">
                      <button
                        type="button"
                        onClick={() => setRelatedTab('same-upload')}
                        className={`pb-2.5 text-[13.5px] font-bold tracking-[-0.01em] border-b-[2.5px] -mb-[1px] transition-colors ${
                          relatedTab === 'same-upload'
                            ? 'text-[#282E3E] dark:text-white border-[#4255FF]'
                            : 'text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white border-transparent'
                        }`}
                      >
                        Từ cùng tệp tải lên
                      </button>
                      <button
                        type="button"
                        onClick={() => setRelatedTab('sets')}
                        className={`pb-2.5 text-[13.5px] font-bold tracking-[-0.01em] border-b-[2.5px] -mb-[1px] transition-colors ${
                          relatedTab === 'sets'
                            ? 'text-[#282E3E] dark:text-white border-[#4255FF]'
                            : 'text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white border-transparent'
                        }`}
                      >
                        Học phần
                      </button>
                    </div>

                    {/* Horizontal scrollable cards (no scroll-smooth class so drag scroll is 60fps; +5px width -> 301px, -2px height -> 166px) */}
                    {displayedRelatedSets.length > 0 ? (
                      <div
                        ref={relatedScrollRef}
                        onScroll={handleRelatedScroll}
                        className={`flex gap-3.5 overflow-x-auto overscroll-x-contain no-scrollbar ${
                          draggingRelatedThumb ? 'select-none' : ''
                        }`}
                      >
                        {displayedRelatedSets.map((item) => (
                          <div
                            key={item.id}
                            className="relative overflow-hidden w-[301px] min-h-[166px] shrink-0 bg-white dark:bg-[#202140] rounded-lg border border-[#EDEFF4] dark:border-[#2E3856] px-5 pt-5 pb-[16px] flex flex-col justify-between gap-4 shadow-[0_1px_4px_rgba(40,46,62,0.03)] hover:border-[#D5DAE8] dark:hover:border-[#4B5884] transition after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-[4px] after:bg-[#A8B1FF] after:opacity-0 hover:after:opacity-100 after:transition-opacity"
                          >
                            <div>
                              <Link
                                to={`/sets/${item.id}`}
                                className="flex items-center gap-1.5 group"
                              >
                                <h3 className="text-[15.5px] font-bold tracking-[-0.015em] leading-snug text-[#282E3E] dark:text-white group-hover:text-[#4255FF] dark:group-hover:text-[#8E9BFF] truncate transition">
                                  {item.title}
                                </h3>
                                {item.hasImages && (
                                  <ImageIcon className="w-4 h-4 text-[#586380] shrink-0" />
                                )}
                              </Link>

                              <div className="flex flex-wrap items-center gap-1.5 mt-[12px]">
                                {(item.owner?.role === 'TEACHER' || item.owner?.verifiedTeacher) && (
                                  <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-bold bg-[#EDEFFF] text-[#586380] dark:bg-[#2E3856] dark:text-[#A8B1D1]">
                                    Giáo viên
                                  </span>
                                )}
                                <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-bold bg-[#EDEFFF] text-[#586380] dark:bg-[#2E3856] dark:text-[#A8B1D1]">
                                  {item.cardCount || 0} thuật ngữ
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-[2px]">
                              <Link
                                to={item.owner?.username ? `/users/${item.owner.username}` : `/sets/${item.id}`}
                                className="flex items-center gap-2 min-w-0 hover:opacity-80 transition"
                              >
                                <UserAvatar
                                  src={item.owner?.avatarUrl}
                                  fullName={item.owner?.fullName}
                                  username={item.owner?.username}
                                  size="xs"
                                />
                                <span className="text-[13.5px] font-bold text-[#282E3E] dark:text-[#E2E8F0] truncate">
                                  {item.owner?.username || item.owner?.fullName || 'Người dùng'}
                                </span>
                              </Link>

                              <button
                                type="button"
                                onClick={() => handleOpenPreviewSet(item)}
                                className="h-[32px] px-[13px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[13px] font-bold text-[#586380] dark:text-white shrink-0 transition"
                              >
                                Xem trước
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-7 text-center text-[13.5px] font-medium text-[#586380] dark:text-[#A8B1D1]">
                        Chưa có học phần khác từ cùng tệp tải lên này.
                      </div>
                    )}

                    {/* Draggable, smooth horizontal scrollbar closer to cards bottom */}
                    {relatedScrollThumb.hasOverflow && (
                      <div className="!mt-[7px] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            relatedScrollRef.current?.scrollBy({ left: -310, behavior: 'smooth' })
                          }
                          aria-label="Cuộn sang trái"
                          className="text-[#C5CBE3] hover:text-[#586380] dark:text-[#586380] dark:hover:text-[#A8B1D1] transition leading-none select-none"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>

                        <div
                          ref={relatedTrackRef}
                          onClick={handleRelatedTrackClick}
                          className="relative flex-1 h-[9px] rounded-full bg-[#ECEEF5] dark:bg-[#262B4D] cursor-pointer overflow-hidden"
                        >
                          <div
                            onMouseDown={handleRelatedThumbMouseDown}
                            className={`absolute top-0 bottom-0 rounded-full cursor-grab active:cursor-grabbing ${
                              draggingRelatedThumb
                                ? 'bg-[#9BA5C0] dark:bg-[#6673A3]'
                                : 'bg-[#D2D7E4] hover:bg-[#B8C0D6] dark:bg-[#4B557E] transition-colors'
                            }`}
                            style={{
                              left: `${relatedScrollThumb.leftPct}%`,
                              width: `${relatedScrollThumb.widthPct}%`,
                            }}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            relatedScrollRef.current?.scrollBy({ left: 310, behavior: 'smooth' })
                          }
                          aria-label="Cuộn sang phải"
                          className="text-[#C5CBE3] hover:text-[#586380] dark:text-[#586380] dark:hover:text-[#A8B1D1] transition leading-none select-none"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* 6. Sample Question Widget (only shown when >= 4 text cards & not full image-only) */}
              {showPracticeQuestions && (
                <SampleQuestionWidget
                  cards={cards}
                  onOpenLearnMode={() =>
                    handleSelectStudyMode({
                      key: 'learn',
                      label: 'Học',
                      phaseNote: 'Phase 6 (T6.4)',
                    })
                  }
                />
              )}

              {/* 7. Terms List (Quizlet Your stats: Still learning / Mastered + Original / Alphabetical; +3px gap -> 19px) */}
              <section ref={termsSectionRef} className="space-y-[19px] pt-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-hurme text-[20px] font-bold tracking-normal text-[#282E3E] dark:text-white">
                    Thuật ngữ trong học phần này ({cards.length})
                  </h2>

                  <div className="relative" ref={sortMenuRef}>
                    <button
                      ref={sortBtnRef}
                      type="button"
                      onClick={() => setSortMenuOpen((p) => !p)}
                      className="h-[45px] px-[22.5px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] border-2 border-transparent focus:border-[#94A1FF] active:border-[#94A1FF] focus:outline-none dark:bg-[#202140] dark:hover:bg-[#2E3856] inline-flex items-center gap-1.5 text-[15px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition"
                    >
                      <span>
                        {sortMode === 'original'
                          ? 'Thứ tự gốc'
                          : sortMode === 'alphabetical'
                            ? 'Bảng chữ cái'
                            : 'Thông số của bạn'}
                      </span>
                      <ChevronDown className="w-4 h-4" />
                    </button>

                    {sortMenuOpen && (
                      <div className="absolute right-0 mt-2 w-[212px] rounded-xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.12)] py-2 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setCardFilterTab('all');
                            setSortMode('original');
                            setSortMenuOpen(false);
                            requestAnimationFrame(() => sortBtnRef.current?.focus());
                          }}
                          className={`w-full px-5 py-2.5 text-left text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                            sortMode === 'original' ? 'bg-[#F3F4F9] dark:bg-[#2E3856]' : ''
                          }`}
                        >
                          Thứ tự gốc
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCardFilterTab('all');
                            setSortMode('alphabetical');
                            setSortMenuOpen(false);
                            requestAnimationFrame(() => sortBtnRef.current?.focus());
                          }}
                          className={`w-full px-5 py-2.5 text-left text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                            sortMode === 'alphabetical' ? 'bg-[#F3F4F9] dark:bg-[#2E3856]' : ''
                          }`}
                        >
                          Bảng chữ cái
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCardFilterTab('all');
                            setSortMode('stats');
                            setSortMenuOpen(false);
                            requestAnimationFrame(() => sortBtnRef.current?.focus());
                          }}
                          className={`w-full px-5 py-2.5 text-left text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-colors ${
                            sortMode === 'stats' ? 'bg-[#F3F4F9] dark:bg-[#2E3856]' : ''
                          }`}
                        >
                          Thông số của bạn
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {sortMode === 'stats' ? (
                  <div className="bg-[#F8F9FC] dark:bg-[#171936] rounded-2xl px-[13px] sm:px-[17px] py-5 sm:py-6 space-y-7">
                    {/* 1. Still learning */}
                    {stillLearningCards.length > 0 && (() => {
                      const allStarred = stillLearningCards.every((c) => starredCardIds.includes(c.id));
                      return (
                        <div className="space-y-[13px]">
                          <div className="flex flex-wrap items-start justify-between gap-3 px-1 -mt-[5px] pb-[9px]">
                            <div>
                              <h3 className="text-[18px] font-bold tracking-[-0.01em] text-[#FF8A00]">
                                Đang học ({stillLearningCards.length})
                              </h3>
                              <p className="mt-[8px] text-[14.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                                Bạn đã bắt đầu học những thuật ngữ này. Tiếp tục phát huy nhé!
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleStarGroup(stillLearningCards)}
                              className={`inline-flex items-center gap-1.5 h-[37px] px-4 -mr-2 -mt-1 rounded-full border text-[13.5px] font-bold transition-colors ${
                                allStarred
                                  ? 'bg-[#ECEFFF] hover:bg-[#E0E4FF] border-[#D5DCFF] text-[#4255FF] dark:bg-[#2A2F66] dark:border-[#4255FF]/50 dark:text-[#98A4FF]'
                                  : 'bg-transparent hover:bg-[#EDEFF4] border-transparent text-[#586380] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                              }`}
                            >
                              <Star
                                className={`w-[15.5px] h-[15.5px] ${
                                  allStarred
                                    ? 'fill-[#4255FF] text-[#4255FF] dark:fill-[#98A4FF] dark:text-[#98A4FF]'
                                    : ''
                                }`}
                              />
                              <span>{allStarred ? `Bỏ chọn ${stillLearningCards.length}` : `Chọn ${stillLearningCards.length}`}</span>
                            </button>
                          </div>

                          {stillLearningCards.map(renderTermCardRow)}
                        </div>
                      );
                    })()}

                    {/* 2. Not studied */}
                    {notStudiedCards.length > 0 && (() => {
                      const allStarred = notStudiedCards.every((c) => starredCardIds.includes(c.id));
                      return (
                        <div className="space-y-[13px]">
                          <div className="flex flex-wrap items-start justify-between gap-3 px-1 -mt-[5px] pb-[9px]">
                            <div>
                              <h3 className="text-[18px] font-bold tracking-[-0.01em] text-[#4255FF] dark:text-[#8E9BFF]">
                                Chưa học ({notStudiedCards.length})
                              </h3>
                              <p className="mt-[8px] text-[14.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                                Bạn chưa học những thuật ngữ này!
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleStarGroup(notStudiedCards)}
                              className={`inline-flex items-center gap-1.5 h-[37px] px-4 -mr-2 -mt-1 rounded-full border text-[13.5px] font-bold transition-colors ${
                                allStarred
                                  ? 'bg-[#ECEFFF] hover:bg-[#E0E4FF] border-[#D5DCFF] text-[#4255FF] dark:bg-[#2A2F66] dark:border-[#4255FF]/50 dark:text-[#98A4FF]'
                                  : 'bg-transparent hover:bg-[#EDEFF4] border-transparent text-[#586380] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                              }`}
                            >
                              <Star
                                className={`w-[15.5px] h-[15.5px] ${
                                  allStarred
                                    ? 'fill-[#4255FF] text-[#4255FF] dark:fill-[#98A4FF] dark:text-[#98A4FF]'
                                    : ''
                                }`}
                              />
                              <span>{allStarred ? `Bỏ chọn ${notStudiedCards.length}` : `Chọn ${notStudiedCards.length}`}</span>
                            </button>
                          </div>

                          {notStudiedCards.map(renderTermCardRow)}
                        </div>
                      );
                    })()}

                    {/* 3. Mastered */}
                    {masteredCards.length > 0 && (() => {
                      const allStarred = masteredCards.every((c) => starredCardIds.includes(c.id));
                      return (
                        <div className="space-y-[13px]">
                          <div className="flex flex-wrap items-start justify-between gap-3 px-1 -mt-[5px] pb-[9px]">
                            <div>
                              <h3 className="text-[18px] font-bold tracking-[-0.01em] text-[#18AE79]">
                                Thành thạo ({masteredCards.length})
                              </h3>
                              <p className="mt-[8px] text-[14.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                                Bạn đã trả lời đúng những thuật ngữ này!
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleToggleStarGroup(masteredCards)}
                              className={`inline-flex items-center gap-1.5 h-[37px] px-4 -mr-2 -mt-1 rounded-full border text-[13.5px] font-bold transition-colors ${
                                allStarred
                                  ? 'bg-[#ECEFFF] hover:bg-[#E0E4FF] border-[#D5DCFF] text-[#4255FF] dark:bg-[#2A2F66] dark:border-[#4255FF]/50 dark:text-[#98A4FF]'
                                  : 'bg-transparent hover:bg-[#EDEFF4] border-transparent text-[#586380] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                              }`}
                            >
                              <Star
                                className={`w-[15.5px] h-[15.5px] ${
                                  allStarred
                                    ? 'fill-[#4255FF] text-[#4255FF] dark:fill-[#98A4FF] dark:text-[#98A4FF]'
                                    : ''
                                }`}
                              />
                              <span>{allStarred ? `Bỏ chọn ${masteredCards.length}` : `Chọn ${masteredCards.length}`}</span>
                            </button>
                          </div>

                          {masteredCards.map(renderTermCardRow)}
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="bg-[#F8F9FC] dark:bg-[#171936] rounded-2xl px-[13px] sm:px-[17px] py-5 sm:py-6 space-y-[13px]">
                    {filteredListCards.map(renderTermCardRow)}
                  </div>
                )}

                {setDetail.ownerView && (
                  <div className="!mt-[18px] flex justify-center">
                    <Link
                      to={`/sets/${setDetail.id}/edit`}
                      className="h-[46px] px-6 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:text-white text-[14.5px] font-bold inline-flex items-center justify-center gap-2 transition"
                    >
                      <span>Thêm hoặc xóa thuật ngữ</span>
                      <QuizletPencilIcon className="w-[18px] h-[18px]" />
                    </Link>
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Floating Bottom-Center Bar: Always shows "Hỏi E Mind ✨"; expands with Hide/Show + Review Activity dropdown when scrolled to Terms */}
      {setDetail && (
        <div className="fixed bottom-5 inset-x-0 z-30 pointer-events-none">
          <div className="w-full px-4 sm:px-8 lg:pl-[21%] lg:pr-[3%]">
            <div className="w-full max-w-[790px] flex flex-col items-center">
              <AiChatDrawer
                open={aiHelperOpen}
                onClose={() => setAiHelperOpen(false)}
                setContext={{
                  id: setDetail.id,
                  title: setDetail.title,
                  termLang: setDetail.termLang,
                  defLang: setDetail.defLang,
                  cards,
                }}
              />

              {cards.length > 0 && showTermsFloatingBar ? (
                <div className="pointer-events-auto bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_36px_rgba(40,46,62,0.16)] rounded-full p-[10px] flex items-center gap-2.5">
                  {/* 1. Split Pill: Hide/Show Definition or Term + Swap target button */}
                  <div className="h-[44px] rounded-full border border-[#D9DDE8] dark:border-[#2E3856] bg-white dark:bg-[#171936] flex items-center overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setHideMode((prev) => (prev === hideTarget ? null : hideTarget))
                      }
                      className="h-full px-5 hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#586380] dark:text-white inline-flex items-center justify-center gap-2 transition whitespace-nowrap"
                    >
                      {hideMode === hideTarget
                        ? hideTarget === 'definition'
                          ? 'Hiển thị định nghĩa'
                          : 'Hiển thị thuật ngữ'
                        : hideTarget === 'definition'
                          ? 'Ẩn định nghĩa'
                          : 'Ẩn thuật ngữ'}
                    </button>

                    <span className="w-[1px] h-5 bg-[#D9DDE8] dark:bg-[#2E3856]" />

                    <button
                      type="button"
                      title="Chuyển đổi ẩn Định nghĩa / Thuật ngữ"
                      onClick={() => {
                        const nextTarget = hideTarget === 'definition' ? 'term' : 'definition';
                        setHideTarget(nextTarget);
                        if (hideMode !== null) {
                          setHideMode(nextTarget);
                        }
                      }}
                      className="h-full px-3.5 hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 2. Review with an activity dropdown (opens upward matching Image 4) */}
                  <div className="relative" ref={reviewMenuRef}>
                    <button
                      type="button"
                      onClick={() => setReviewMenuOpen((p) => !p)}
                      className="h-[44px] px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-bold inline-flex items-center justify-center gap-2 transition whitespace-nowrap cursor-pointer"
                    >
                      <span>Ôn tập qua hoạt động</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-150 ${
                          reviewMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {reviewMenuOpen && (
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-[216px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_36px_rgba(40,46,62,0.16)] py-2 z-40">
                        {[
                          { key: 'flashcards', label: 'Thẻ ghi nhớ', icon: FlashcardsModeIcon, phaseNote: 'Phase 5 (T5.4)' },
                          { key: 'learn', label: 'Học', icon: LearnModeIcon, phaseNote: 'Phase 6 (T6.4)' },
                          { key: 'test', label: 'Kiểm tra', icon: TestModeIcon, phaseNote: 'Phase 6 (T6.4)' },
                          { key: 'blocks', label: 'Khối hộp', icon: BlocksMiniIcon, phaseNote: 'Phase 6 (T6.6)' },
                          { key: 'blast', label: 'Blast', icon: BlastMiniIcon, phaseNote: 'Phase 6 (T6.5)' },
                          { key: 'match', label: 'Ghép thẻ', icon: MatchMiniIcon, phaseNote: 'Phase 6 (T6.5)' },
                        ].map((act) => {
                          const ActIcon = act.icon;
                          return (
                            <button
                              key={act.key}
                              type="button"
                              onClick={() => {
                                setReviewMenuOpen(false);
                                handleSelectStudyMode(act);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[14px] font-bold text-[#586380] hover:text-[#282E3E] hover:bg-[#F1F3F8] dark:text-[#CBD5E1] dark:hover:text-white dark:hover:bg-[#2E3856] flex items-center gap-3 transition-colors cursor-pointer"
                            >
                              <ActIcon className="w-[22px] h-[22px] shrink-0" />
                              <span>{act.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* 3. Hỏi EMind ✨ inside expanded floating pill */}
                  <EmindFloatingButton
                    onClick={() => setAiHelperOpen((prev) => !prev)}
                    className="shrink-0"
                  />
                </div>
              ) : (
                <EmindFloatingButton
                  onClick={() => setAiHelperOpen((prev) => !prev)}
                  className="pointer-events-auto"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Smooth Zoom-from-Thumbnail Landscape Lightbox for Terms List Images */}
      {listImageZoom.open &&
        listImageZoom.src &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={closeListImageZoom}
            className={`fixed inset-0 z-[95] bg-[#1A1D28]/65 flex items-center justify-center p-6 cursor-zoom-out transition-opacity duration-200 ${
              listImageZoom.expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              onClick={closeListImageZoom}
              style={{
                transform: listImageZoom.expanded
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : listImageZoom.fromTransform,
                transition: 'transform 260ms cubic-bezier(0.2, 0.85, 0.25, 1)',
              }}
              className="w-[min(1020px,86vw)] aspect-[16/10] max-h-[80vh] rounded-[12px] overflow-hidden bg-white shadow-[0_24px_64px_rgba(15,23,42,0.45)] will-change-transform"
            >
              <img
                src={listImageZoom.src}
                alt={listImageZoom.alt}
                className="w-full h-full object-cover select-none"
              />
            </div>
          </div>,
          document.body
        )}

      {/* Modals */}
      {setDetail && (
        <>
          <SaveToFolderModal
            open={saveFolderModalOpen}
            setId={setDetail.id}
            shareToken={effectiveToken}
            isSaved={isSaved}
            onToggleBookmark={handleToggleBookmarkOnly}
            onClose={() => setSaveFolderModalOpen(false)}
            onSuccess={(msg) => showToast(msg, 'success')}
          />

          <ShareSetModal
            open={shareModalOpen}
            title={setDetail.title}
            shareUrl={shareUrl}
            onClose={() => setShareModalOpen(false)}
            onCopied={(msg) => showToast(msg, 'success')}
          />

          <DeleteSetConfirmModal
            open={deleteModalOpen}
            isEditMode
            loading={deleting}
            onClose={() => !deleting && setDeleteModalOpen(false)}
            onConfirm={handleConfirmDelete}
          />
        </>
      )}

      {/* Reset Progress Confirmation Modal (+30px width, +18px height, shifted up 25px) */}
      {resetProgressModalOpen && setDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setResetProgressModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[630px] -translate-y-[25px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden"
          >
            <div className="relative px-7 pt-10 pb-9">
              <button
                type="button"
                onClick={() => setResetProgressModalOpen(false)}
                aria-label="Đóng"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition"
              >
                <X className="w-4.5 h-4.5" />
              </button>

              <h3 className="text-[23px] sm:text-[26px] font-extrabold text-[#282E3E] dark:text-white leading-snug pr-10">
                Bạn có chắc chắn muốn đặt lại tiến độ học tập cho {setDetail.title} không?
              </h3>

              <p className="mt-3.5 text-[15px] font-normal text-[#282E3E] dark:text-[#E2E8F0] leading-relaxed">
                Việc đặt lại tiến độ sẽ chuyển tất cả thuật ngữ về trạng thái{' '}
                <em className="italic">Chưa học.</em> Bạn không thể hoàn tác hành động này
              </p>
            </div>

            <div className="px-7 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setResetProgressModalOpen(false)}
                className="h-10 px-5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-sm font-bold text-[#586380] dark:text-white transition"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmResetProgress}
                className="h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-sm font-bold text-white transition"
              >
                Đặt lại tiến độ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Rating Popup Modal (Matches Image 2: "How would you rate this set?") */}
      {ratingModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => !submittingRating && setRatingModalOpen(false)}
        >
          <form
            onSubmit={handleSubmitRating}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[630px] -translate-y-[55px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl overflow-hidden"
          >
            <div className="relative px-7 pt-[38px] pb-[42px]">
              <button
                type="button"
                onClick={() => !submittingRating && setRatingModalOpen(false)}
                aria-label="Đóng"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition"
              >
                <X className="w-4.5 h-4.5" />
              </button>

              <h3 className="text-[24px] font-extrabold text-[#282E3E] dark:text-white pr-10">
                Bạn đánh giá học phần này thế nào?
              </h3>

              <div className="mt-6 flex items-center gap-4">
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const active = (hoverRating || myRating) >= starVal;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      onMouseEnter={() => setHoverRating(starVal)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setMyRating(starVal)}
                      aria-label={`Đánh giá ${starVal} sao`}
                      className="p-0.5 transition-transform hover:scale-110 focus:outline-none"
                    >
                      <Star
                        className={`w-7 h-7 transition-colors ${
                          active
                            ? 'fill-[#FFCD1F] text-[#FFCD1F]'
                            : 'text-[#586380] dark:text-[#A8B1D1]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-7 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-end">
              <button
                type="submit"
                disabled={myRating < 1 || submittingRating}
                className={`h-10 px-6 rounded-full text-sm font-bold transition inline-flex items-center gap-2 ${
                  myRating >= 1 && !submittingRating
                    ? 'bg-[#4255FF] hover:bg-[#3545E0] text-white'
                    : 'bg-[#F6F7FB] dark:bg-[#2E3856] text-[#B8C0D6] dark:text-[#586380] cursor-not-allowed'
                }`}
              >
                {submittingRating && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Gửi</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Preview Modal for "Students also studied" */}
      {previewSet && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setPreviewSet(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[82vh] bg-white dark:bg-[#202140] rounded-3xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#EDEFF4] dark:border-[#2E3856]">
              <div className="min-w-0">
                <h3 className="text-xl font-extrabold text-[#282E3E] dark:text-white truncate">
                  {previewSet.title}
                </h3>
                <p className="mt-1 text-xs font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  {previewSet.cards?.length || previewSet.cardCount || 0} thuật ngữ • Tạo bởi{' '}
                  {previewSet.owner?.username || previewSet.owner?.fullName || 'Người dùng'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSet(null)}
                aria-label="Đóng xem trước"
                className="w-9 h-9 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5 bg-[#F6F7FB] dark:bg-[#171936]">
              {previewLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#586380] dark:text-[#A8B1D1]">
                  <Loader2 className="w-6 h-6 animate-spin text-[#4255FF]" />
                  <p className="text-xs font-semibold">Đang tải danh sách thuật ngữ...</p>
                </div>
              ) : (previewSet.cards || []).length === 0 ? (
                <p className="py-10 text-center text-sm font-medium text-[#586380] dark:text-[#A8B1D1]">
                  Học phần này chưa có thuật ngữ nào.
                </p>
              ) : (
                (previewSet.cards || []).map((c) => (
                  <div
                    key={c.id}
                    className="bg-white dark:bg-[#202140] rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5"
                  >
                    <div className="sm:w-[38%] sm:pr-4 sm:border-r border-[#EDEFF4] dark:border-[#2E3856] text-sm font-semibold text-[#282E3E] dark:text-white break-words">
                      {c.term}
                    </div>
                    <div className="flex-1 text-sm text-[#586380] dark:text-[#E2E8F0] break-words">
                      {c.definition}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-6 py-4 border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewSet(null)}
                className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] text-sm font-bold text-[#586380] dark:text-white transition"
              >
                Đóng
              </button>
              <Link
                to={`/sets/${previewSet.id}`}
                onClick={() => setPreviewSet(null)}
                className="h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold inline-flex items-center transition"
              >
                Học học phần này
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Flashcard Modal from Top Preview Deck */}
      <EditFlashcardModal
        open={Boolean(deckEditCard)}
        card={deckEditCard}
        initialTermHtml={deckEditCard ? richHtmlMap[String(deckEditCard.id)]?.termHtml || '' : ''}
        initialDefHtml={deckEditCard ? richHtmlMap[String(deckEditCard.id)]?.defHtml || '' : ''}
        saving={savingDeckModal}
        onClose={() => setDeckEditCard(null)}
        onSave={handleSaveDeckModalEdit}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl bg-[#282E3E] dark:bg-[#2E3856] text-white text-sm font-semibold shadow-xl border border-white/10">
          {toast.message}
        </div>
      )}
    </MainLayout>
  );
}
