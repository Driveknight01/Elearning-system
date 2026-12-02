import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Plus,
  Printer,
  RotateCcw,
  Share,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Volume2,
  X,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import UserAvatar from '../components/common/UserAvatar';
import CardPreviewDeck from '../components/sets/CardPreviewDeck';
import {
  FunGamesSection,
  SocialAndStudyModeBar,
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
import { unlockAudio } from '../utils/soundEffects';
import {
  readCardStudyStats,
  recordCardStudyExposure,
  resetCardStudyStats,
} from '../utils/cardStatsStorage';
import { getActiveFriendsSession } from '../utils/studyFriendsSession';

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
  const relatedScrollRef = useRef(null);
  const relatedTrackRef = useRef(null);

  const [setDetail, setSetDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Students also studied (related flashcard sets) + Preview modal
  const [relatedSets, setRelatedSets] = useState([]);
  const [relatedScrollThumb, setRelatedScrollThumb] = useState({ leftPct: 0, widthPct: 24 });
  const [previewSet, setPreviewSet] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Mastery stats + per-card progress for Quizlet-style "Still learning / Not studied / Mastered"
  const [setMastery, setSetMastery] = useState(null);
  const [cardProgressMap, setCardProgressMap] = useState({});
  const [localCardStats, setLocalCardStats] = useState({ resetAt: null, cards: {} });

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

  const [cardFilterTab, setCardFilterTab] = useState('all'); // 'all' | 'starred'
  const [sortMode, setSortMode] = useState('stats'); // 'stats' | 'original' | 'alphabetical'
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [hideMode, setHideMode] = useState(null); // null | 'definition' | 'term'
  const [hideTarget, setHideTarget] = useState('definition'); // 'definition' | 'term'
  const [showTermsFloatingBar, setShowTermsFloatingBar] = useState(false);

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

  // Close "..." and sort dropdowns on outside click
  useEffect(() => {
    const onDocClick = (e) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreMenuOpen(false);
      }
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target)) {
        setSortMenuOpen(false);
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
    if (maxScroll <= 0) {
      setRelatedScrollThumb({ leftPct: 0, widthPct: 16 });
      return;
    }
    const widthPct = Math.max(9, Math.min(18, (el.clientWidth / el.scrollWidth) * 38));
    const leftPct = (el.scrollLeft / maxScroll) * (100 - widthPct);
    setRelatedScrollThumb({ leftPct, widthPct });
  }, []);

  const handleRelatedThumbMouseDown = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const scroller = relatedScrollRef.current;
    const track = relatedTrackRef.current;
    if (!scroller || !track) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    if (maxScroll <= 0) return;

    const startX = e.clientX;
    const startScrollLeft = scroller.scrollLeft;
    const trackWidth = track.getBoundingClientRect().width;
    const usableTrack = trackWidth * (1 - relatedScrollThumb.widthPct / 100);
    if (usableTrack <= 0) return;

    const onMove = (moveEvent) => {
      const dx = moveEvent.clientX - startX;
      const nextScroll = startScrollLeft + (dx / usableTrack) * maxScroll;
      scroller.scrollLeft = Math.max(0, Math.min(maxScroll, nextScroll));
    };

    const onUp = () => {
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
    if (maxScroll <= 0) return;
    const rect = track.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    scroller.scrollTo({ left: clickRatio * maxScroll, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    handleRelatedScroll();
  }, [relatedSets, handleRelatedScroll]);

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

  const handlePreviewBasicClassify = useCallback(
    (card, isKnow) => {
      if (!setDetail?.id || !card?.id) return;
      recordCardStudyExposure(user?.id, setDetail.id, card.id, isKnow);
      setLocalCardStats(readCardStudyStats(user?.id, setDetail.id));
    },
    [setDetail?.id, user?.id]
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

  const cards = useMemo(() => setDetail?.cards || [], [setDetail?.cards]);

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

  const renderTermCardRow = (card) => {
    const isStarred = starredCardIds.includes(card.id);
    const termKey = `list-${card.id}-term`;
    const defKey = `list-${card.id}-def`;
    return (
      <div
        key={card.id}
        className="bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-4 sm:px-5 sm:py-4 space-y-2.5 shadow-[0_1px_4px_rgba(40,46,62,0.03)]"
      >
        {/* Top-right action icons: solid Star + Speaker only (matches Quizlet screenshot) */}
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            disabled={togglingStarId === card.id}
            title={isStarred ? 'Bỏ gắn sao' : 'Gắn sao thẻ khó'}
            onClick={() => handleToggleStarCard(card)}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
              isStarred
                ? 'bg-amber-50 dark:bg-amber-900/30'
                : 'hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856]'
            }`}
          >
            <Star
              className={`w-[19px] h-[19px] transition-colors ${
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
              className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                tts.speakingKey === termKey || tts.speakingKey === defKey
                  ? 'bg-[#4255FF] text-white'
                  : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
              }`}
            >
              <Volume2 className="w-[19px] h-[19px]" />
            </button>
          )}
        </div>

        {/* Term & Definition Columns (thicker option-border-matched divider shifted +6px right) */}
        <div className="flex flex-col sm:flex-row sm:items-stretch gap-5 sm:gap-7 pb-1">
          <div className="sm:w-[calc(34%+48px)] sm:pr-6 sm:border-r-2 border-[#E2E6F0] dark:border-[#2E3856] flex flex-col justify-center min-w-0">
            <p
              aria-hidden={hideMode === 'term'}
              className={`text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-[#282E3E] dark:text-white break-words transition ${
                hideMode === 'term' ? 'blur-[6px] opacity-25 select-none pointer-events-none' : ''
              }`}
            >
              {card.term}
            </p>
            {card.hint && hideMode !== 'term' && (
              <p className="mt-1 text-sm text-[#586380] dark:text-[#A8B1D1]">
                Gợi ý: {card.hint}
              </p>
            )}
          </div>

          <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
            <p
              aria-hidden={hideMode === 'definition'}
              className={`text-[15.5px] font-normal tracking-[-0.01em] leading-relaxed text-left text-[#282E3E] dark:text-[#E2E8F0] break-words transition ${
                hideMode === 'definition'
                  ? 'blur-[6px] opacity-25 select-none pointer-events-none'
                  : ''
              }`}
            >
              {card.definition}
            </p>

            {card.imageUrl && (
              <img
                src={card.imageUrl}
                alt={card.term}
                className={`w-14 h-14 object-cover rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] shrink-0 transition ${
                  hideMode === 'definition'
                    ? 'blur-[6px] opacity-25 select-none pointer-events-none'
                    : ''
                }`}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  const visMeta = VISIBILITY_BADGE[setDetail?.visibility] || VISIBILITY_BADGE.PUBLIC;
  const VisIcon = visMeta.icon;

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

                    {/* Add to Google Calendar */}
                    <button
                      type="button"
                      onClick={handleAddToGoogleCalendar}
                      title="Thêm lịch ôn tập vào Google Calendar"
                      className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] inline-flex items-center gap-2 transition"
                    >
                      <CalendarPlus className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                      <span>Thêm vào lịch</span>
                    </button>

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

                {/* 2. Social & Primary Study Mode Bar (Matches Images 1 & 2, +3px spacing) */}
                <div ref={studyModesRef} className="pt-[7px]">
                  <SocialAndStudyModeBar
                    cardCount={cards.length}
                    onSelectMode={handleSelectStudyMode}
                  />
                </div>
              </div>

              {/* 3. 3D Continuous Circular Flip Card Preview Deck */}
              <section>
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
                  onExpand={() => navigate(getFlashcardStudyUrl())}
                  onStartSortingMode={handleStartSortingMode}
                  onBasicClassifyOutcome={handlePreviewBasicClassify}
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

              {/* 5. Author Strip (Matches Image 1, equal top & bottom gap = 50px) */}
              {setDetail.owner && (
                <div className="!mt-[50px] flex flex-wrap items-center justify-between gap-4">
                  <Link
                    to={setDetail.owner.username ? `/users/${setDetail.owner.username}` : '#'}
                    className="flex items-center gap-3 hover:opacity-85 transition"
                  >
                    <UserAvatar
                      src={setDetail.owner.avatarUrl}
                      fullName={setDetail.owner.fullName}
                      username={setDetail.owner.username}
                      size="md"
                    />
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-medium text-[#939BB4] dark:text-[#7E89B0]">
                        Tạo bởi
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-[15px] font-extrabold text-[#282E3E] dark:text-white leading-tight">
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
                    </div>
                  </Link>
                </div>
              )}

              {/* 5.5. Students Also Studied (Flashcard sets tab only, equal 50px gap from Author Strip) */}
              {relatedSets.length > 0 && (
                <section className="!mt-[50px] space-y-3.5">
                  <h2 className="text-[20px] font-extrabold text-[#282E3E] dark:text-white">
                    Học sinh cũng đã học
                  </h2>

                  <div className="bg-[#F6F7FB] dark:bg-[#171936] rounded-2xl px-4 sm:px-5 pt-4 sm:pt-5 pb-3 space-y-3.5">
                    {/* Single active tab: Học phần (Flashcard sets) */}
                    <div className="border-b border-[#E5E7F0] dark:border-[#2E3856] flex items-center">
                      <span className="inline-block pb-2.5 text-sm font-bold text-[#282E3E] dark:text-white border-b-2 border-[#4255FF]">
                        Học phần
                      </span>
                    </div>

                    {/* Horizontal scrollable cards (+5px width -> 296px) */}
                    <div
                      ref={relatedScrollRef}
                      onScroll={handleRelatedScroll}
                      className="flex gap-3.5 overflow-x-auto scroll-smooth no-scrollbar"
                    >
                      {relatedSets.map((item) => (
                        <div
                          key={item.id}
                          className="relative overflow-hidden w-[296px] min-h-[168px] shrink-0 bg-white dark:bg-[#202140] rounded-lg border border-[#EDEFF4] dark:border-[#2E3856] px-5 pt-5 pb-[18px] flex flex-col justify-between gap-5 shadow-[0_1px_4px_rgba(40,46,62,0.03)] hover:border-[#D5DAE8] dark:hover:border-[#4B5884] transition after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-[4px] after:bg-[#A8B1FF] after:opacity-0 hover:after:opacity-100 after:transition-opacity"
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
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDEFFF] text-[#586380] dark:bg-[#2E3856] dark:text-[#A8B1D1]">
                                  Giáo viên
                                </span>
                              )}
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EDEFFF] text-[#586380] dark:bg-[#2E3856] dark:text-[#A8B1D1]">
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
                              <span className="text-[13.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] truncate">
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

                    {/* Draggable, thicker, shorter horizontal scrollbar moved up 3px */}
                    <div className="!mt-[11px] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          relatedScrollRef.current?.scrollBy({ left: -295, behavior: 'smooth' })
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
                          className="absolute top-0 bottom-0 rounded-full bg-[#D2D7E4] hover:bg-[#B8C0D6] active:bg-[#9BA5C0] dark:bg-[#4B557E] cursor-grab active:cursor-grabbing transition-colors"
                          style={{
                            left: `${relatedScrollThumb.leftPct}%`,
                            width: `${relatedScrollThumb.widthPct}%`,
                          }}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          relatedScrollRef.current?.scrollBy({ left: 295, behavior: 'smooth' })
                        }
                        aria-label="Cuộn sang phải"
                        className="text-[#C5CBE3] hover:text-[#586380] dark:text-[#586380] dark:hover:text-[#A8B1D1] transition leading-none select-none"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* 6. Sample Question Widget */}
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

              {/* 7. Terms List (Quizlet Your stats: Still learning / Mastered + Original / Alphabetical) */}
              <section ref={termsSectionRef} className="space-y-4 pt-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[20px] font-extrabold text-[#282E3E] dark:text-white">
                    Thuật ngữ trong học phần này ({cards.length})
                  </h2>

                  <div className="relative" ref={sortMenuRef}>
                    <button
                      type="button"
                      onClick={() => setSortMenuOpen((p) => !p)}
                      className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] inline-flex items-center gap-1.5 text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition"
                    >
                      <span>
                        {sortMode === 'original'
                          ? 'Gốc'
                          : sortMode === 'alphabetical'
                            ? 'Bảng chữ cái'
                            : 'Thông số của bạn'}
                      </span>
                      <ChevronDown className="w-4 h-4" />
                    </button>

                    {sortMenuOpen && (
                      <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-xl py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setCardFilterTab('all');
                            setSortMode('original');
                            setSortMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left text-[13px] font-bold hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] ${
                            sortMode === 'original'
                              ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                              : 'text-[#586380] dark:text-[#A8B1D1]'
                          }`}
                        >
                          Gốc
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCardFilterTab('all');
                            setSortMode('alphabetical');
                            setSortMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left text-[13px] font-bold hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] ${
                            sortMode === 'alphabetical'
                              ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#282E3E] dark:text-white'
                              : 'text-[#586380] dark:text-[#A8B1D1]'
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
                          }}
                          className={`w-full px-4 py-2.5 text-left text-[13px] font-bold hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] ${
                            sortMode === 'stats'
                              ? 'bg-[#F3F4F9] dark:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF]'
                              : 'text-[#586380] dark:text-[#A8B1D1]'
                          }`}
                        >
                          Thông số của bạn
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {sortMode === 'stats' ? (
                  <div className="bg-[#F3F4F9] dark:bg-[#171936] rounded-2xl px-[15px] sm:px-[19px] py-5 sm:py-6 space-y-7">
                    {/* 1. Still learning */}
                    {stillLearningCards.length > 0 && (
                      <div className="space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-3 px-1 pt-1 pb-1.5">
                          <div>
                            <h3 className="text-[18px] font-bold tracking-[-0.01em] text-[#FF8A00]">
                              Đang học ({stillLearningCards.length})
                            </h3>
                            <p className="mt-[5px] text-[13.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                              Bạn đã bắt đầu học những thuật ngữ này. Tiếp tục phát huy nhé!
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleStarGroup(stillLearningCards)}
                            className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition pt-0.5"
                          >
                            <Star
                              className={`w-[17px] h-[17px] ${
                                stillLearningCards.every((c) => starredCardIds.includes(c.id))
                                  ? 'fill-[#FFCD1F] text-[#FFCD1F]'
                                  : ''
                              }`}
                            />
                            <span>Chọn {stillLearningCards.length} thẻ này</span>
                          </button>
                        </div>

                        {stillLearningCards.map(renderTermCardRow)}
                      </div>
                    )}

                    {/* 2. Not studied */}
                    {notStudiedCards.length > 0 && (
                      <div className="space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-3 px-1 pt-1 pb-1.5">
                          <div>
                            <h3 className="text-[18px] font-bold tracking-[-0.01em] text-[#4255FF] dark:text-[#8E9BFF]">
                              Chưa học ({notStudiedCards.length})
                            </h3>
                            <p className="mt-[5px] text-[13.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                              Bạn chưa học những thuật ngữ này!
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleStarGroup(notStudiedCards)}
                            className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition pt-0.5"
                          >
                            <Star
                              className={`w-[17px] h-[17px] ${
                                notStudiedCards.every((c) => starredCardIds.includes(c.id))
                                  ? 'fill-[#FFCD1F] text-[#FFCD1F]'
                                  : ''
                              }`}
                            />
                            <span>Chọn {notStudiedCards.length} thẻ này</span>
                          </button>
                        </div>

                        {notStudiedCards.map(renderTermCardRow)}
                      </div>
                    )}

                    {/* 3. Mastered */}
                    {masteredCards.length > 0 && (
                      <div className="space-y-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-3 px-1 pt-1 pb-1.5">
                          <div>
                            <h3 className="text-[18px] font-bold tracking-[-0.01em] text-[#18AE79]">
                              Thành thạo ({masteredCards.length})
                            </h3>
                            <p className="mt-[5px] text-[13.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                              Bạn đã trả lời đúng những thuật ngữ này!
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleStarGroup(masteredCards)}
                            className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition pt-0.5"
                          >
                            <Star
                              className={`w-[17px] h-[17px] ${
                                masteredCards.every((c) => starredCardIds.includes(c.id))
                                  ? 'fill-[#FFCD1F] text-[#FFCD1F]'
                                  : ''
                              }`}
                            />
                            <span>Chọn {masteredCards.length} thẻ này</span>
                          </button>
                        </div>

                        {masteredCards.map(renderTermCardRow)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#F3F4F9] dark:bg-[#171936] rounded-2xl px-[15px] sm:px-[19px] py-5 sm:py-6 space-y-3.5">
                    {filteredListCards.map(renderTermCardRow)}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Enlarged Floating Quizlet-style Bottom Pill Bar (only visible when scrolled to Terms section) */}
      {setDetail && cards.length > 0 && showTermsFloatingBar && (
        <div className="fixed bottom-5 inset-x-0 z-30 pointer-events-none">
          <div className="w-full px-4 sm:px-8 lg:pl-[21%] lg:pr-[3%]">
            <div className="w-full max-w-[790px] flex justify-center">
              <div className="pointer-events-auto bg-white/95 dark:bg-[#202140]/95 backdrop-blur-md border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_10px_36px_rgba(40,46,62,0.18)] rounded-full px-4 py-2.5 flex items-center gap-3">
          {/* Split Pill: Hide/Show Definition or Term + Swap target button */}
          <div className="h-11 rounded-full border-2 border-[#D9DDE8] dark:border-[#2E3856] bg-white dark:bg-[#171936] flex items-center overflow-hidden">
            <button
              type="button"
              onClick={() =>
                setHideMode((prev) => (prev === hideTarget ? null : hideTarget))
              }
              className="h-full px-5 hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-sm font-bold text-[#586380] dark:text-white inline-flex items-center gap-2 transition"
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

          <button
            type="button"
            onClick={() =>
              studyModesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }
            className="h-11 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold inline-flex items-center gap-2 transition"
          >
            Ôn tập qua hoạt động
            <ChevronDown className="w-4 h-4" />
          </button>
              </div>
            </div>
          </div>
        </div>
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 right-5 z-50 max-w-sm px-4 py-3 rounded-2xl bg-[#282E3E] dark:bg-[#2E3856] text-white text-sm font-semibold shadow-xl border border-white/10">
          {toast.message}
        </div>
      )}
    </MainLayout>
  );
}
