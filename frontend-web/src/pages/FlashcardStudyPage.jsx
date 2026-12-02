import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Home,
  Keyboard,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  Shuffle,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import flashcardApi from '../api/flashcardApi';
import studyApi from '../api/studyApi';
import FlashcardOptionsModal from '../components/study/FlashcardOptionsModal';
import FlashcardStudySummary from '../components/study/FlashcardStudySummary';
import StudyModeDropdown from '../components/study/StudyModeDropdown';
import {
  StudyFriendsHeaderButton,
  StudyFriendsOverlay,
  StudyFriendsSummary,
  useStudyFriends,
} from '../components/study/StudyFriendsOverlay';
import {
  fetchCurrentUserFriendsCheckpoint,
  syncProgressToServer,
} from '../utils/studyFriendsSession';
import { LearnModeIcon as DetailLearnModeIcon } from '../components/sets/StudyModeSelector';
import { useAuthStore } from '../store/useAuthStore';
import { recordCardStudyExposure } from '../utils/cardStatsStorage';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { extractApiErrorMessage } from '../utils/userHelpers';

const STORAGE_KEY_PREFIX = 'smartflash_study_v1_';

function readLocalStudyState(key) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalStudyState(key, data) {
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + key, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function filterFsrsCardIdsByNewLimit(smartCards, dailyNewLimit) {
  let newUsed = 0;
  return smartCards
    .filter((sc) => {
      if (!sc.state || sc.state === 'NEW') {
        if (newUsed >= dailyNewLimit) return false;
        newUsed += 1;
      }
      return true;
    })
    .map((sc) => sc.cardId);
}

function willFsrsGraduate(cardInfo, ratingCode) {
  const preview = cardInfo?.intervalPreviews?.[ratingCode];
  if (preview && typeof preview.scheduledDays === 'number') {
    return preview.scheduledDays > 0;
  }
  if (ratingCode === 4) return true;
  if (ratingCode === 1) return false;
  if (cardInfo?.state === 'REVIEW') return ratingCode >= 2;
  if (cardInfo?.state && cardInfo.state !== 'NEW') return ratingCode >= 3;
  return false;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* Crisp two-tone Quizlet-style mode icons matching dropdown screenshot */
function FlashcardsModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="7" width="13" height="12" rx="2.5" fill="#38BDF8" />
      <rect x="4" y="4" width="13" height="12" rx="2.5" fill="#4255FF" />
    </svg>
  );
}

function LearnModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke="#4255FF" strokeWidth="2.2" strokeDasharray="3 3" />
      <path d="M12 4.5A7.5 7.5 0 0 1 19.5 12" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="12" cy="4.5" r="1.8" fill="#4255FF" />
      <circle cx="17.5" cy="17" r="1.8" fill="#4255FF" />
    </svg>
  );
}

function TestModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="5" width="11" height="15" rx="2.2" fill="#38BDF8" />
      <rect x="5" y="3" width="11" height="15" rx="2.2" fill="#4255FF" />
      <path d="M8 8.5h5M8 12h3.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function BlocksModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="9.75" y="4" width="4.5" height="4.5" rx="1" fill="#38BDF8" />
      <rect x="4" y="9.75" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" fill="#38BDF8" />
      <rect x="15.5" y="9.75" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="4" y="15.5" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="9.75" y="15.5" width="4.5" height="4.5" rx="1" fill="#4255FF" />
      <rect x="15.5" y="15.5" width="4.5" height="4.5" rx="1" fill="#38BDF8" />
    </svg>
  );
}

function BlastModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M15.5 4.5c2.2 0 4 1.8 4 4 0 3.2-2.8 6.4-6 8.3l-3.8-3.8c1.9-3.2 5.1-6 8.3-6l-2.5-2.5Z"
        fill="#4255FF"
      />
      <path d="M18.5 5.5c.8 2-.4 4.8-2.6 7L11.5 8.1c2.2-2.2 5-3.4 7-2.6Z" fill="#4255FF" />
      <circle cx="14.5" cy="9.5" r="1.6" fill="#FFFFFF" />
      <path d="M7.5 14.5 5 19l4.5-2.5-2-2Z" fill="#38BDF8" />
      <path d="M10.2 13.8 7 17l2.5.5.7-3.7Z" fill="#4255FF" />
    </svg>
  );
}

function MatchModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="5" width="11" height="7" rx="1.8" fill="#4255FF" />
      <rect x="9.5" y="12" width="11" height="7" rx="1.8" fill="#38BDF8" />
      <path d="M6.5 8.5h5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M12.5 15.5h5" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function GemsModeIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="4.5" width="15" height="15" rx="3.5" fill="#4255FF" />
      <path d="M12 6.5 17.5 12 12 17.5 6.5 12 12 6.5Z" fill="#BAE6FD" />
      <path d="M12 8.8 15.2 12 12 15.2 8.8 12 12 8.8Z" fill="#E0F2FE" />
    </svg>
  );
}

const DROPDOWN_MODES = [
  { key: 'learn', label: 'Học', icon: LearnModeIcon, phaseNote: 'Phase 6 (T6.4)' },
  { key: 'test', label: 'Kiểm tra', icon: TestModeIcon, phaseNote: 'Phase 6 (T6.4)' },
  { key: 'blocks', label: 'Khối hộp', icon: BlocksModeIcon, phaseNote: 'Phase 6 (T6.6)' },
  { key: 'blast', label: 'Bắn thiên thạch', icon: BlastModeIcon, phaseNote: 'Phase 6 (T6.5)' },
  { key: 'match', label: 'Ghép thẻ', icon: MatchModeIcon, phaseNote: 'Phase 6 (T6.5)' },
  { key: 'gems', label: 'Đá quý', icon: GemsModeIcon, phaseNote: 'Phase 6 (T6.6)' },
];

const FSRS_HOVER_NEUTRAL =
  'hover:bg-[#E2E6F0] hover:text-[#282E3E] dark:hover:bg-[#2E3856] dark:hover:text-white';

const FSRS_BUTTONS = [
  {
    code: 1,
    label: 'Lặp lại',
    tone: 'repeat',
    dir: 'left',
    defaultInterval: '≤1 phút',
    hoverClass: FSRS_HOVER_NEUTRAL,
    activeTextClass: 'text-[#EA580C] dark:text-[#FB923C]',
  },
  {
    code: 2,
    label: 'Khó',
    tone: 'hard',
    dir: 'left',
    defaultInterval: '≤5 phút',
    hoverClass: FSRS_HOVER_NEUTRAL,
    activeTextClass: 'text-[#9333EA] dark:text-[#C084FC]',
  },
  {
    code: 3,
    label: 'Tạm ổn',
    tone: 'okay',
    dir: 'right',
    defaultInterval: '≤10 phút',
    hoverClass: FSRS_HOVER_NEUTRAL,
    activeTextClass: 'text-[#0284C7] dark:text-[#38BDF8]',
  },
  {
    code: 4,
    label: 'Dễ',
    tone: 'easy',
    dir: 'right',
    defaultInterval: '4 ngày',
    hoverClass: FSRS_HOVER_NEUTRAL,
    activeTextClass: 'text-[#18AE79] dark:text-[#3CCFAF]',
  },
];

const FSRS_STATE_BADGE = {
  NEW: { label: 'Mới', cls: 'bg-[#ECEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]' },
  LEARNING: { label: 'Đang học', cls: 'bg-[#FFF2E5] text-[#C85A17] dark:bg-[#3B2618] dark:text-[#FF9838]' },
  REVIEW: { label: 'Ôn tập', cls: 'bg-[#E6FAF4] text-[#118B65] dark:bg-[#133A33] dark:text-[#3CCFAF]' },
  RELEARNING: { label: 'Học lại', cls: 'bg-[#F3E8FF] text-[#7C3AED] dark:bg-[#2E1F47] dark:text-[#C4B5FD]' },
};

const SWIPE_STYLE_MAP = {
  know: {
    border: 'border-2 border-[#18AE79] ring-4 ring-[#18AE79]/15',
    cardBg: 'bg-[#ECFDF5] dark:bg-[#133A33]',
    text: 'text-[#18AE79] dark:text-[#3CCFAF]',
    badge: 'bg-[#E6FAF4] text-[#118B65]',
    iconType: 'check',
  },
  learning: {
    border: 'border-2 border-[#EA580C] ring-4 ring-[#EA580C]/15',
    cardBg: 'bg-[#FFF7ED] dark:bg-[#3B2618]',
    text: 'text-[#EA580C] dark:text-[#FB923C]',
    badge: 'bg-[#FFEDD5] text-[#C2410C]',
    iconType: 'repeat',
  },
  easy: {
    border: 'border-2 border-[#18AE79] ring-4 ring-[#18AE79]/15',
    cardBg: 'bg-[#ECFDF5] dark:bg-[#133A33]',
    text: 'text-[#18AE79] dark:text-[#3CCFAF]',
    badge: 'bg-[#E6FAF4] text-[#118B65]',
    iconType: 'check',
  },
  okay: {
    border: 'border-2 border-[#0284C7] ring-4 ring-[#0284C7]/15',
    cardBg: 'bg-[#F0F9FF] dark:bg-[#1E2E4A]',
    text: 'text-[#0284C7] dark:text-[#38BDF8]',
    badge: 'bg-[#E0F2FE] text-[#0369A1]',
    iconType: 'check',
  },
  hard: {
    border: 'border-2 border-[#9333EA] ring-4 ring-[#9333EA]/15',
    cardBg: 'bg-[#FAF5FF] dark:bg-[#2E1F47]',
    text: 'text-[#9333EA] dark:text-[#C084FC]',
    badge: 'bg-[#F3E8FF] text-[#7E22CE]',
    iconType: 'repeat',
  },
  repeat: {
    border: 'border-2 border-[#EA580C] ring-4 ring-[#EA580C]/15',
    cardBg: 'bg-[#FFF7ED] dark:bg-[#3B2618]',
    text: 'text-[#EA580C] dark:text-[#FB923C]',
    badge: 'bg-[#FFEDD5] text-[#C2410C]',
    iconType: 'repeat',
  },
};

export default function FlashcardStudyPage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, accessToken } = useAuthStore();
  const isAuthenticated = Boolean(user && accessToken);
  const queryToken = searchParams.get('token') || undefined;
  const requestedMode = searchParams.get('mode');

  const tts = useTextToSpeech();
  const modeDropdownRef = useRef(null);
  const cardStartTimeRef = useRef(Date.now());
  const swipeTimerRef = useRef(null);
  const saveTimerRef = useRef(null);
  const lastReviewPromiseRef = useRef(null);

  const [setDetail, setSetDetail] = useState(null);
  const friends = useStudyFriends({
    setId: setDetail?.id || (id ? Number(id) : null),
    shareToken,
    queryToken,
    setTitle: setDetail?.title || '',
    cardCount: setDetail?.cards?.length || 0,
    modeKey: 'flashcards',
    modeLabel: 'Thẻ ghi nhớ',
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null);

  // Study configuration
  const [sortingMode, setSortingMode] = useState('browsing'); // 'browsing' | 'basic' | 'fsrs'
  const [studyStarredOnly, setStudyStarredOnly] = useState(false);
  const [frontSide, setFrontSide] = useState('term');
  const [showBothSides, setShowBothSides] = useState(false);
  const [autoPlayTts, setAutoPlayTts] = useState(false);
  const [newCardsPerDay, setNewCardsPerDay] = useState(100);
  const [fsrsSessionCards, setFsrsSessionCards] = useState([]);

  // Deck & continuous circular 3D flip matching CardPreviewDeck.jsx
  const [queueIds, setQueueIds] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipCount, setFlipCount] = useState(0);
  const [skipTransition, setSkipTransition] = useState(false);
  const [slideDirection, setSlideDirection] = useState('');
  const [slideKey, setSlideKey] = useState(0);

  const [hintRevealed, setHintRevealed] = useState(false);
  const [hasFlippedOnce, setHasFlippedOnce] = useState(false);
  const [autoPlayActive, setAutoPlayActive] = useState(false);

  // Basic sorting & FSRS session counters
  const [knowCardIds, setKnowCardIds] = useState([]);
  const [stillLearningCardIds, setStillLearningCardIds] = useState([]);
  const [undoStack, setUndoStack] = useState([]);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  // Sync live progress percentage to Study with Friends sidebar ring
  useEffect(() => {
    if (loading || !friends.isFriendsMode || queueIds.length === 0) return;
    const processed = knowCardIds.length + stillLearningCardIds.length;
    const pct = sessionCompleted
      ? 100
      : Math.min(100, Math.round((processed / queueIds.length) * 100));
    const accuracyPct =
      processed > 0
        ? Math.round((knowCardIds.length / processed) * 100)
        : sessionCompleted
        ? 100
        : undefined;
    friends.reportProgress({
      progressPct: pct,
      status: sessionCompleted || pct >= 100 ? 'completed' : 'studying',
      ...(accuracyPct !== undefined ? { accuracyPct } : {}),
      knownCardIds: knowCardIds,
      missedCardIds: stillLearningCardIds,
    });
  }, [
    loading,
    friends.isFriendsMode,
    queueIds.length,
    knowCardIds,
    stillLearningCardIds,
    sessionCompleted,
    friends.reportProgress,
  ]);

  // FSRS & DKT state
  const [fsrsCardMap, setFsrsCardMap] = useState({});
  const [fsrsGraduatedIds, setFsrsGraduatedIds] = useState([]);
  const [fsrsRelearningIds, setFsrsRelearningIds] = useState([]);
  const [fsrsInitialCount, setFsrsInitialCount] = useState(0);
  const [masterySummary, setMasterySummary] = useState(null);
  const [fsrsLoading, setFsrsLoading] = useState(false);

  // Starred cards
  const [starredCardIds, setStarredCardIds] = useState([]);
  const [togglingStar, setTogglingStar] = useState(false);

  // UI overlays & swipe tilt animation
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [fsrsPlanModalOpen, setFsrsPlanModalOpen] = useState(false);
  const [swipeAnim, setSwipeAnim] = useState(null);
  const [showCheckpoint, setShowCheckpoint] = useState(false);
  const [checkpointShown, setCheckpointShown] = useState(false);

  const isFlipped = flipCount % 2 === 1;

  const checkpointThresholdIndex = useMemo(() => {
    if (queueIds.length < 3) return -1;
    return Math.max(1, Math.floor(queueIds.length * 0.3));
  }, [queueIds.length]);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Close mode dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modeDropdownRef.current && !modeDropdownRef.current.contains(e.target)) {
        setModeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const allCards = useMemo(() => setDetail?.cards || [], [setDetail]);
  const cardById = useMemo(() => {
    const map = new Map();
    allCards.forEach((c) => map.set(c.id, c));
    return map;
  }, [allCards]);

  const storageKey = useMemo(() => {
    const userPart = user?.id ? `u${user.id}_` : 'guest_';
    if (friends.isFriendsMode && friends.sessionId) {
      return `${userPart}friends_${friends.sessionId}`;
    }
    return `${userPart}set_${setDetail?.id || id || shareToken || 'smart'}`;
  }, [user?.id, friends.isFriendsMode, friends.sessionId, setDetail?.id, id, shareToken]);

  const resetFlipToFrontInstant = useCallback(() => {
    setSkipTransition(true);
    setFlipCount(0);
    setHintRevealed(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setSkipTransition(false));
    });
  }, []);

  // Initial data load (set detail + starred + saved interaction resume state)
  useEffect(() => {
    let cancelled = false;

    const loadData = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = shareToken
          ? await flashcardApi.getSetByShareToken(shareToken)
          : await flashcardApi.getSetById(id, queryToken);

        if (cancelled) return;
        const data = res?.data;
        setSetDetail(data);

        const cards = data?.cards || [];
        const defaultQueue = cards.map((c) => c.id);

        let initialStarred = [];
        let serverResume = null;

        if (isAuthenticated && data?.id) {
          const [starRes, interRes] = await Promise.allSettled([
            flashcardApi.getStarredCards(data.id, queryToken || data.shareToken),
            flashcardApi.getInteraction(data.id, queryToken || data.shareToken),
          ]);
          if (!cancelled && starRes.status === 'fulfilled') {
            initialStarred = starRes.value?.data?.starredCardIds || [];
          }
          if (!cancelled && interRes.status === 'fulfilled') {
            serverResume = interRes.value?.data?.resumeStateJson?.flashcardSorting || null;
          }
        }

        if (cancelled) return;
        setStarredCardIds(initialStarred);

        const userPart = user?.id ? `u${user.id}_` : 'guest_';
        const uKey =
          friends.isFriendsMode && friends.sessionId
            ? `${userPart}friends_${friends.sessionId}`
            : `${userPart}set_${data?.id || id || shareToken}`;
        const localSaved = readLocalStudyState(uKey);
        let friendsServerSaved = null;
        if (friends.isFriendsMode && friends.sessionId) {
          friendsServerSaved = await fetchCurrentUserFriendsCheckpoint(friends.sessionId, user);
          if (cancelled) return;
        }
        const pickNewer = (a, b) => {
          if (!a) return b || null;
          if (!b) return a;
          const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
          const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
          return tb >= ta ? b : a;
        };
        const saved = friends.isFriendsMode
          ? pickNewer(localSaved, friendsServerSaved)
          : pickNewer(localSaved, serverResume);

        if (friends.isFriendsMode) {
          setSortingMode('basic');
          const validIds = new Set(defaultQueue);
          const restoredQueue = Array.isArray(saved?.queueIds)
            ? saved.queueIds.filter((cid) => validIds.has(cid))
            : [];
          const restoredKnow = (saved?.knowCardIds || []).filter((cid) => validIds.has(cid));
          const restoredStill = (saved?.stillLearningCardIds || []).filter((cid) => validIds.has(cid));

          if (restoredQueue.length > 0) {
            setQueueIds(restoredQueue);
            setKnowCardIds(restoredKnow);
            setStillLearningCardIds(restoredStill);
            if (saved.completed) {
              setCurrentIndex(Math.max(0, restoredQueue.length - 1));
              setSessionCompleted(true);
            } else {
              const safeIdx = Math.min(saved.currentIndex || 0, restoredQueue.length - 1);
              setCurrentIndex(Math.max(0, safeIdx));
              setSessionCompleted(false);
            }
          } else {
            setQueueIds(defaultQueue);
            setCurrentIndex(0);
            setKnowCardIds([]);
            setStillLearningCardIds([]);
            setSessionCompleted(false);
          }
          if (saved?.frontSide) setFrontSide(saved.frontSide);
          if (typeof saved?.autoPlayTts === 'boolean') setAutoPlayTts(saved.autoPlayTts);
          if (typeof saved?.showBothSides === 'boolean') setShowBothSides(saved.showBothSides);
        } else if (requestedMode === 'fsrs' && isAuthenticated) {
          setSortingMode('fsrs');
        } else if (requestedMode === 'browsing' || requestedMode === 'basic') {
          setSortingMode(requestedMode);
          const validIds = new Set(defaultQueue);
          const restoredStill =
            saved?.sortingMode === 'basic'
              ? (saved.stillLearningCardIds || []).filter((cid) => validIds.has(cid))
              : [];
          if (requestedMode === 'basic' && saved?.completed && restoredStill.length > 0) {
            setQueueIds(restoredStill);
            setCurrentIndex(0);
            setKnowCardIds([]);
            setStillLearningCardIds([]);
            setSessionCompleted(false);
            showToast(`Tiếp tục ôn ${restoredStill.length} thẻ bạn chưa thuộc từ lần trước`, 'info');
          } else {
            setQueueIds(defaultQueue);
            setCurrentIndex(0);
            setKnowCardIds([]);
            setStillLearningCardIds([]);
            setSessionCompleted(false);
          }
          if (saved?.frontSide) setFrontSide(saved.frontSide);
          if (typeof saved?.autoPlayTts === 'boolean') setAutoPlayTts(saved.autoPlayTts);
          if (typeof saved?.showBothSides === 'boolean') setShowBothSides(saved.showBothSides);
        } else if (saved && Array.isArray(saved.queueIds) && saved.queueIds.length > 0) {
          const validIds = new Set(defaultQueue);
          const restoredQueue = saved.queueIds.filter((cid) => validIds.has(cid));
          const restoredKnow = (saved.knowCardIds || []).filter((cid) => validIds.has(cid));
          const restoredStill = (saved.stillLearningCardIds || []).filter((cid) => validIds.has(cid));
          const mode = saved.sortingMode || 'browsing';

          setSortingMode(mode === 'fsrs' && !isAuthenticated ? 'browsing' : mode);
          setKnowCardIds(restoredKnow);
          setStillLearningCardIds(restoredStill);
          if (saved.frontSide) setFrontSide(saved.frontSide);
          if (typeof saved.autoPlayTts === 'boolean') setAutoPlayTts(saved.autoPlayTts);
          if (typeof saved.showBothSides === 'boolean') setShowBothSides(saved.showBothSides);

          if (mode === 'basic' && saved.completed && restoredStill.length > 0) {
            setQueueIds(restoredStill);
            setCurrentIndex(0);
            setStillLearningCardIds([]);
            setSessionCompleted(false);
            showToast(`Tiếp tục ôn ${restoredStill.length} thẻ bạn chưa thuộc từ lần trước`, 'info');
          } else if (restoredQueue.length > 0) {
            setQueueIds(restoredQueue);
            const safeIdx = Math.min(saved.currentIndex || 0, restoredQueue.length - 1);
            setCurrentIndex(Math.max(0, safeIdx));
            setSessionCompleted(Boolean(saved.completed && restoredStill.length === 0 && mode === 'basic'));
          } else {
            setQueueIds(defaultQueue);
            setCurrentIndex(0);
          }
        } else {
          // Default first-time study mode is Browsing
          setSortingMode('browsing');
          setQueueIds(defaultQueue);
          setCurrentIndex(0);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(extractApiErrorMessage(err, 'Không thể tải bộ thẻ để học.'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [id, shareToken, queryToken, isAuthenticated, user?.id, requestedMode, showToast]);

  // Load FSRS smart session when switching into 'fsrs' mode
  const loadFsrsSession = useCallback(
    async (starredFilter = studyStarredOnly) => {
      if (!setDetail?.id || !isAuthenticated) return;
      setFsrsLoading(true);
      try {
        const res = await studyApi.getSmartSession({
          setId: setDetail.id,
          limit: 100,
          starredOnly: starredFilter,
          shareToken: queryToken || setDetail.shareToken,
        });
        const session = res?.data;
        const smartCards = session?.cards || [];
        const map = {};
        smartCards.forEach((sc) => {
          map[sc.cardId] = sc;
        });
        const limitedIds = filterFsrsCardIdsByNewLimit(smartCards, newCardsPerDay);
        setFsrsSessionCards(smartCards);
        setFsrsCardMap(map);
        setQueueIds(limitedIds);
        setFsrsInitialCount(limitedIds.length);
        setFsrsGraduatedIds([]);
        setFsrsRelearningIds([]);
        setCurrentIndex(0);
        resetFlipToFrontInstant();
        setKnowCardIds([]);
        setStillLearningCardIds([]);
        setUndoStack([]);
        setSessionCompleted(false);
        setMasterySummary(null);
        cardStartTimeRef.current = Date.now();
      } catch (err) {
        showToast(extractApiErrorMessage(err, 'Không thể tải phiên học FSRS.'), 'error');
      } finally {
        setFsrsLoading(false);
      }
    },
    [
      setDetail?.id,
      setDetail?.shareToken,
      isAuthenticated,
      queryToken,
      studyStarredOnly,
      newCardsPerDay,
      showToast,
      resetFlipToFrontInstant,
    ]
  );

  useEffect(() => {
    if (sortingMode === 'fsrs' && setDetail?.id && isAuthenticated) {
      loadFsrsSession(studyStarredOnly);
    }
  }, [sortingMode, setDetail?.id, isAuthenticated, studyStarredOnly]);

  const handleChangeNewCardsPerDay = useCallback(
    (nextLimit) => {
      setNewCardsPerDay(nextLimit);
      if (sortingMode === 'fsrs' && fsrsSessionCards.length > 0) {
        const limitedIds = filterFsrsCardIdsByNewLimit(fsrsSessionCards, nextLimit);
        setQueueIds(limitedIds);
        setFsrsInitialCount(limitedIds.length);
        setFsrsGraduatedIds([]);
        setFsrsRelearningIds([]);
        setKnowCardIds([]);
        setStillLearningCardIds([]);
        setUndoStack([]);
        setCurrentIndex(0);
        resetFlipToFrontInstant();
      }
    },
    [sortingMode, fsrsSessionCards, resetFlipToFrontInstant]
  );

  // Persist browsing / basic sorting state locally & to backend resumeStateJson
  const persistStudyState = useCallback(
    (overrides = {}) => {
      if (!setDetail?.id) return;
      const snapshot = {
        sortingMode,
        queueIds,
        currentIndex,
        knowCardIds,
        stillLearningCardIds,
        frontSide,
        showBothSides,
        autoPlayTts,
        completed: sessionCompleted,
        updatedAt: new Date().toISOString(),
        ...overrides,
      };
      writeLocalStudyState(storageKey, snapshot);

      if (friends.isFriendsMode && friends.sessionId) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          syncProgressToServer(friends.sessionId, user, {
            checkpointState: snapshot,
          }).catch(() => {});
        }, 350);
      } else if (
        !friends.isFriendsMode &&
        isAuthenticated &&
        (snapshot.sortingMode === 'basic' || snapshot.sortingMode === 'browsing')
      ) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          flashcardApi
            .saveResumeState(
              setDetail.id,
              {
                studyMode: 'FLASHCARDS',
                resumeStateJson: {
                  currentCardIndex: snapshot.currentIndex,
                  flashcardSorting: snapshot,
                },
              },
              queryToken || setDetail.shareToken
            )
            .catch(() => {});
        }, 350);
      }
    },
    [
      setDetail?.id,
      setDetail?.shareToken,
      sortingMode,
      queueIds,
      currentIndex,
      knowCardIds,
      stillLearningCardIds,
      frontSide,
      showBothSides,
      autoPlayTts,
      sessionCompleted,
      storageKey,
      isAuthenticated,
      queryToken,
    ]
  );

  useEffect(() => {
    if (!loading && setDetail?.id && sortingMode !== 'fsrs') {
      persistStudyState();
    }
  }, [
    loading,
    setDetail?.id,
    sortingMode,
    queueIds,
    currentIndex,
    knowCardIds,
    stillLearningCardIds,
    frontSide,
    showBothSides,
    autoPlayTts,
    sessionCompleted,
    persistStudyState,
  ]);

  const currentCardId = queueIds[currentIndex];
  const currentCard = currentCardId ? cardById.get(currentCardId) : null;
  const currentFsrsInfo = currentCardId ? fsrsCardMap[currentCardId] : null;
  const isCurrentStarred = currentCardId ? starredCardIds.includes(currentCardId) : false;

  const frontText = currentCard
    ? frontSide === 'term'
      ? currentCard.term
      : currentCard.definition
    : '';
  const backText = currentCard
    ? frontSide === 'term'
      ? currentCard.definition
      : currentCard.term
    : '';
  const frontLang = frontSide === 'term' ? setDetail?.termLang || 'en' : setDetail?.defLang || 'vi';
  const backLang = frontSide === 'term' ? setDetail?.defLang || 'vi' : setDetail?.termLang || 'en';

  const getHintText = useCallback(
    (card) => {
      if (!card) return '';
      if (card.hint && card.hint.trim()) return card.hint.trim();
      const back = frontSide === 'term' ? card.definition || '' : card.term || '';
      const firstWord = back.split(/\s+/)[0] || '';
      return firstWord ? `${firstWord.slice(0, 3)}... (${back.length} ký tự)` : '';
    },
    [frontSide]
  );

  const speakCurrentFace = useCallback(
    (flippedState = isFlipped) => {
      if (!currentCard || !tts.isSupported) return;
      if (showBothSides) {
        tts.speak(currentCard.term, setDetail?.termLang || 'en', `study-${currentCard.id}-both`);
        return;
      }
      if (flippedState) {
        tts.speak(backText, backLang, `study-${currentCard.id}-back`);
      } else {
        tts.speak(frontText, frontLang, `study-${currentCard.id}-front`);
      }
    },
    [currentCard, tts, showBothSides, isFlipped, backText, backLang, frontText, frontLang, setDetail?.termLang]
  );

  useEffect(() => {
    if (autoPlayTts && currentCard && !sessionCompleted && !swipeAnim) {
      speakCurrentFace(isFlipped);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, flipCount, autoPlayTts, sessionCompleted]);

  // Auto-play browsing slideshow
  useEffect(() => {
    if (!autoPlayActive || sortingMode !== 'browsing' || sessionCompleted || !currentCard) {
      return undefined;
    }
    const timer = setInterval(() => {
      if (!isFlipped) {
        setFlipCount((c) => c + 1);
      } else {
        setSlideDirection('animate-slide-next');
        setSlideKey((k) => k + 1);
        setCurrentIndex((idx) => (idx + 1 < queueIds.length ? idx + 1 : 0));
        resetFlipToFrontInstant();
      }
    }, 2600);
    return () => clearInterval(timer);
  }, [autoPlayActive, sortingMode, sessionCompleted, currentCard, isFlipped, queueIds.length, resetFlipToFrontInstant]);

  const handleFlip = useCallback(() => {
    if (!currentCard || showBothSides || swipeAnim) return;
    setHasFlippedOnce(true);
    setFlipCount((c) => c + 1);
  }, [currentCard, showBothSides, swipeAnim]);

  const handleBrowsingStep = useCallback(
    (delta) => {
      if (queueIds.length === 0) return;
      const nextIdx = currentIndex + delta;
      if (nextIdx < 0) return;
      if (nextIdx >= queueIds.length) {
        // Reaching the end of Browsing shows the Quizlet-style Browsing completion screen (Image 1)
        setSessionCompleted(true);
        return;
      }
      setSlideDirection(delta > 0 ? 'animate-slide-next' : 'animate-slide-prev');
      setSlideKey((k) => k + 1);
      setCurrentIndex(nextIdx);
      resetFlipToFrontInstant();
      cardStartTimeRef.current = Date.now();
      if (delta > 0 && checkpointThresholdIndex > 0 && nextIdx === checkpointThresholdIndex && !checkpointShown) {
        setCheckpointShown(true);
        setShowCheckpoint(true);
      }
    },
    [queueIds.length, currentIndex, resetFlipToFrontInstant, checkpointThresholdIndex, checkpointShown]
  );

  // Basic sorting classification ('know' | 'learning') matching Spaced repetition tilt & pastel feedback in 2 colors
  const handleBasicClassify = useCallback(
    (outcome) => {
      if (!currentCard || swipeAnim || sessionCompleted) return;
      const isKnow = outcome === 'know';
      if (setDetail?.id) {
        recordCardStudyExposure(user?.id, setDetail.id, currentCard.id, isKnow);
      }

      setSwipeAnim({
        dir: isKnow ? 'right' : 'left',
        tone: isKnow ? 'know' : 'learning',
        label: isKnow ? 'Đã biết' : 'Đang học',
        subtitle: isKnow ? 'Đã nắm vững thẻ này' : 'Sẽ ôn lại thẻ này sau',
        isCardFeedback: true,
      });

      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = setTimeout(() => {
        setUndoStack((prev) => [
          ...prev,
          { mode: 'basic', index: currentIndex, cardId: currentCard.id, outcome },
        ]);

        if (isKnow) {
          setKnowCardIds((prev) => (prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]));
        } else {
          setStillLearningCardIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
          );
        }

        setSwipeAnim(null);
        resetFlipToFrontInstant();
        setHasFlippedOnce(true);
        cardStartTimeRef.current = Date.now();

        const nextIdx = currentIndex + 1;
        if (nextIdx >= queueIds.length) {
          setSessionCompleted(true);
        } else {
          setSlideDirection('animate-slide-next');
          setSlideKey((k) => k + 1);
          setCurrentIndex(nextIdx);
          if (checkpointThresholdIndex > 0 && nextIdx === checkpointThresholdIndex && !checkpointShown) {
            setCheckpointShown(true);
            setShowCheckpoint(true);
          }
        }
      }, 840);
    },
    [
      currentCard,
      swipeAnim,
      sessionCompleted,
      currentIndex,
      queueIds.length,
      resetFlipToFrontInstant,
      checkpointThresholdIndex,
      checkpointShown,
    ]
  );

  // FSRS-4.5 rating (1=Repeat/Orange, 2=Hard/Purple, 3=Okay/Blue, 4=Easy/Green)
  // Intra-session intervals (scheduledDays === 0, e.g. ≤1m / ≤5m / ≤10m) are re-queued until graduated (>= 1 day).
  const handleFsrsRate = useCallback(
    (ratingCode) => {
      if (!currentCard || swipeAnim || sessionCompleted) return;
      const responseTimeMs = Math.max(0, Date.now() - cardStartTimeRef.current);
      if (setDetail?.id) {
        recordCardStudyExposure(user?.id, setDetail.id, currentCard.id, ratingCode >= 3);
      }
      const graduated = willFsrsGraduate(currentFsrsInfo, ratingCode);
      const btnMeta = FSRS_BUTTONS.find((b) => b.code === ratingCode) || FSRS_BUTTONS[2];
      const intervalLabel =
        currentFsrsInfo?.intervalPreviews?.[ratingCode]?.label || btnMeta.defaultInterval;

      setSwipeAnim({
        dir: btnMeta.dir,
        tone: btnMeta.tone,
        label: btnMeta.label,
        subtitle: `Quay lại sau ${intervalLabel}`,
        isCardFeedback: true,
      });

      const prevCardInfoSnapshot = currentFsrsInfo ? { ...currentFsrsInfo } : null;
      const reviewReq = studyApi
        .recordReview({
          cardId: currentCard.id,
          rating: ratingCode,
          responseTimeMs,
          studyMode: 'FLASHCARD_FSRS',
          shareToken: queryToken || setDetail?.shareToken,
        })
        .then((res) => {
          const resp = res?.data;
          if (resp) {
            setFsrsCardMap((prev) => ({
              ...prev,
              [currentCard.id]: {
                ...(prev[currentCard.id] || {}),
                cardId: currentCard.id,
                state: resp.state || prev[currentCard.id]?.state,
                stability: resp.stability ?? prev[currentCard.id]?.stability,
                difficulty: resp.difficulty ?? prev[currentCard.id]?.difficulty,
                reps: resp.reps ?? prev[currentCard.id]?.reps,
                lapses: resp.lapses ?? prev[currentCard.id]?.lapses,
                intervalPreviews:
                  resp.nextIntervalPreviews || prev[currentCard.id]?.intervalPreviews,
              },
            }));
          }
          return resp;
        })
        .catch(() => {
          showToast('Không thể lưu lượt ôn tập lên máy chủ.', 'error');
          return null;
        });
      lastReviewPromiseRef.current = reviewReq;

      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = setTimeout(async () => {
        setUndoStack((prev) => [
          ...prev,
          {
            mode: 'fsrs',
            index: currentIndex,
            cardId: currentCard.id,
            ratingCode,
            prevQueueIds: [...queueIds],
            prevGraduatedIds: [...fsrsGraduatedIds],
            prevRelearningIds: [...fsrsRelearningIds],
            prevKnowIds: [...knowCardIds],
            prevStillIds: [...stillLearningCardIds],
            prevCardInfo: prevCardInfoSnapshot,
          },
        ]);

        let updatedQueue = queueIds;
        if (!graduated) {
          const offset = ratingCode === 1 ? 3 : ratingCode === 2 ? 4 : 6;
          const insertAt = Math.min(queueIds.length, currentIndex + offset);
          const nextQueue = [...queueIds];
          nextQueue.splice(insertAt, 0, currentCard.id);
          updatedQueue = nextQueue;
          setQueueIds(nextQueue);
          setFsrsRelearningIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
          );
          setFsrsGraduatedIds((prev) => prev.filter((cid) => cid !== currentCard.id));
          setStillLearningCardIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
          );
          setKnowCardIds((prev) => prev.filter((cid) => cid !== currentCard.id));
        } else {
          const hadRelearnBefore = stillLearningCardIds.includes(currentCard.id);
          setFsrsRelearningIds((prev) => prev.filter((cid) => cid !== currentCard.id));
          setFsrsGraduatedIds((prev) =>
            prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
          );
          if (ratingCode >= 3 && !hadRelearnBefore) {
            setKnowCardIds((prev) =>
              prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
            );
          } else if (ratingCode <= 2 && !hadRelearnBefore) {
            setStillLearningCardIds((prev) =>
              prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]
            );
          }
        }

        setSwipeAnim(null);
        resetFlipToFrontInstant();
        setHasFlippedOnce(true);
        cardStartTimeRef.current = Date.now();

        const nextIdx = currentIndex + 1;
        if (nextIdx >= updatedQueue.length) {
          setSessionCompleted(true);
          if (setDetail?.id) {
            try {
              if (lastReviewPromiseRef.current) {
                await lastReviewPromiseRef.current;
              }
              // Give Spring Boot @Async + FastAPI DKT a short beat to commit latest knowledge state
              await new Promise((r) => window.setTimeout(r, 450));
              const masteryRes = await studyApi.getSetMastery(
                setDetail.id,
                queryToken || setDetail.shareToken
              );
              setMasterySummary(masteryRes?.data || null);
            } catch {
              // Ignore optional summary fetch failure
            }
          }
        } else {
          setSlideDirection('animate-slide-next');
          setSlideKey((k) => k + 1);
          setCurrentIndex(nextIdx);
          if (
            checkpointThresholdIndex > 0 &&
            nextIdx === checkpointThresholdIndex &&
            !checkpointShown &&
            graduated
          ) {
            setCheckpointShown(true);
            setShowCheckpoint(true);
          }
        }
      }, 840);
    },
    [
      currentCard,
      swipeAnim,
      sessionCompleted,
      currentIndex,
      queueIds,
      fsrsGraduatedIds,
      fsrsRelearningIds,
      knowCardIds,
      stillLearningCardIds,
      queryToken,
      setDetail?.id,
      setDetail?.shareToken,
      showToast,
      resetFlipToFrontInstant,
      checkpointThresholdIndex,
      checkpointShown,
      currentFsrsInfo,
    ]
  );

  const handleUndo = useCallback(() => {
    if (swipeAnim) return;
    if (sortingMode === 'browsing' && sessionCompleted) {
      setSessionCompleted(false);
      setCurrentIndex(Math.max(0, queueIds.length - 1));
      resetFlipToFrontInstant();
      return;
    }
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));

    if (last.mode === 'basic') {
      if (last.outcome === 'know') {
        setKnowCardIds((prev) => prev.filter((cid) => cid !== last.cardId));
      } else {
        setStillLearningCardIds((prev) => prev.filter((cid) => cid !== last.cardId));
      }
    } else if (last.mode === 'fsrs') {
      if (last.prevQueueIds) setQueueIds(last.prevQueueIds);
      if (last.prevGraduatedIds) setFsrsGraduatedIds(last.prevGraduatedIds);
      if (last.prevRelearningIds) setFsrsRelearningIds(last.prevRelearningIds);
      if (last.prevKnowIds) setKnowCardIds(last.prevKnowIds);
      if (last.prevStillIds) setStillLearningCardIds(last.prevStillIds);
      if (last.prevCardInfo) {
        setFsrsCardMap((prev) => ({ ...prev, [last.cardId]: last.prevCardInfo }));
      }
    }

    setSessionCompleted(false);
    setSlideDirection('animate-slide-prev');
    setSlideKey((k) => k + 1);
    setCurrentIndex(last.index);
    resetFlipToFrontInstant();
    cardStartTimeRef.current = Date.now();
  }, [undoStack, swipeAnim, sortingMode, sessionCompleted, queueIds.length, resetFlipToFrontInstant]);

  const handleToggleStar = useCallback(async () => {
    if (!currentCard || !setDetail?.id || togglingStar) return;
    if (!isAuthenticated) {
      showToast('Đăng nhập để gắn sao lưu thẻ khó nhớ.', 'info');
      return;
    }
    const currentlyStarred = starredCardIds.includes(currentCard.id);
    setTogglingStar(true);
    try {
      if (currentlyStarred) {
        await flashcardApi.unstarCard(setDetail.id, currentCard.id);
        setStarredCardIds((prev) => prev.filter((cid) => cid !== currentCard.id));
      } else {
        await flashcardApi.starCard(setDetail.id, currentCard.id, queryToken || setDetail.shareToken);
        setStarredCardIds((prev) => [...prev, currentCard.id]);
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Không thể cập nhật gắn sao.'), 'error');
    } finally {
      setTogglingStar(false);
    }
  }, [
    currentCard,
    setDetail?.id,
    setDetail?.shareToken,
    togglingStar,
    isAuthenticated,
    starredCardIds,
    queryToken,
    showToast,
  ]);

  const buildFilteredQueue = useCallback(
    (starredOnlyFlag) => {
      const base = starredOnlyFlag
        ? allCards.filter((c) => starredCardIds.includes(c.id)).map((c) => c.id)
        : allCards.map((c) => c.id);
      return base.length > 0 ? base : allCards.map((c) => c.id);
    },
    [allCards, starredCardIds]
  );

  const handleSwitchSortingMode = useCallback(
    (nextMode) => {
      if (nextMode === 'fsrs' && !isAuthenticated) {
        showToast('Vui lòng đăng nhập để sử dụng chế độ Lặp lại ngắt quãng FSRS-4.5 + DKT.', 'info');
        return;
      }
      const prevMode = sortingMode;
      setAutoPlayActive(false);
      setSortingMode(nextMode);
      setSessionCompleted(false);
      setShowCheckpoint(false);
      resetFlipToFrontInstant();

      // Toggling Track progress (browsing <-> basic) smoothly keeps position without resetting layout
      if ((prevMode === 'browsing' && nextMode === 'basic') || (prevMode === 'basic' && nextMode === 'browsing')) {
        if (nextMode === 'basic') {
          setHasFlippedOnce(false);
        }
        return;
      }

      setUndoStack([]);
      setKnowCardIds([]);
      setStillLearningCardIds([]);
      setCheckpointShown(false);

      if (nextMode === 'fsrs') {
        setOptionsModalOpen(false);
        setFsrsPlanModalOpen(true);
      } else {
        const nextQueue = buildFilteredQueue(studyStarredOnly);
        setQueueIds(nextQueue);
        setCurrentIndex(0);
      }
    },
    [sortingMode, isAuthenticated, showToast, buildFilteredQueue, studyStarredOnly, resetFlipToFrontInstant]
  );

  const handleToggleStarredOnly = useCallback(
    (flag) => {
      setStudyStarredOnly(flag);
      if (sortingMode !== 'fsrs') {
        const nextQueue = buildFilteredQueue(flag);
        setQueueIds(nextQueue);
        setCurrentIndex(0);
        setKnowCardIds([]);
        setStillLearningCardIds([]);
        setUndoStack([]);
        setSessionCompleted(false);
        resetFlipToFrontInstant();
      }
    },
    [sortingMode, buildFilteredQueue, resetFlipToFrontInstant]
  );

  const handleShuffle = useCallback(() => {
    if (queueIds.length <= 1) return;
    setQueueIds((prev) => shuffleArray(prev));
    setCurrentIndex(0);
    resetFlipToFrontInstant();
    setSlideDirection('animate-slide-next');
    setSlideKey((k) => k + 1);
    showToast('Đã xáo trộn thứ tự thẻ.', 'info');
  }, [queueIds.length, showToast, resetFlipToFrontInstant]);

  const handleRestart = useCallback(() => {
    setAutoPlayActive(false);
    setSessionCompleted(false);
    setShowCheckpoint(false);
    setCheckpointShown(false);
    setHasFlippedOnce(false);
    setKnowCardIds([]);
    setStillLearningCardIds([]);
    setFsrsGraduatedIds([]);
    setFsrsRelearningIds([]);
    setUndoStack([]);
    resetFlipToFrontInstant();
    setMasterySummary(null);
    cardStartTimeRef.current = Date.now();
    if (sortingMode === 'fsrs') {
      loadFsrsSession(studyStarredOnly);
    } else {
      setQueueIds(buildFilteredQueue(studyStarredOnly));
      setCurrentIndex(0);
    }
  }, [sortingMode, loadFsrsSession, studyStarredOnly, buildFilteredQueue, resetFlipToFrontInstant]);

  const handleFocusStillLearning = useCallback(() => {
    if (stillLearningCardIds.length === 0) return;
    setQueueIds([...stillLearningCardIds]);
    setCurrentIndex(0);
    setStillLearningCardIds([]);
    setUndoStack([]);
    setSessionCompleted(false);
    resetFlipToFrontInstant();
    cardStartTimeRef.current = Date.now();
  }, [stillLearningCardIds, resetFlipToFrontInstant]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (optionsModalOpen || modeDropdownOpen || fsrsPlanModalOpen) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (sessionCompleted) {
        if (e.key === 'Backspace') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        speakCurrentFace();
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleToggleStar();
      } else if ((e.key === 'z' || e.key === 'Z') && sortingMode !== 'browsing') {
        e.preventDefault();
        handleUndo();
      } else if (sortingMode === 'browsing') {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleBrowsingStep(-1);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleBrowsingStep(1);
        }
      } else if (sortingMode === 'basic') {
        if (e.key === 'ArrowLeft' || e.key === '1') {
          e.preventDefault();
          handleBasicClassify('learning');
        } else if (e.key === 'ArrowRight' || e.key === '2') {
          e.preventDefault();
          handleBasicClassify('know');
        }
      } else if (sortingMode === 'fsrs') {
        if (['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          handleFsrsRate(Number(e.key));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    optionsModalOpen,
    modeDropdownOpen,
    fsrsPlanModalOpen,
    sessionCompleted,
    sortingMode,
    handleFlip,
    speakCurrentFace,
    handleToggleStar,
    handleUndo,
    handleBrowsingStep,
    handleBasicClassify,
    handleFsrsRate,
  ]);

  const backToDetailUrl = shareToken
    ? `/sets/share/${shareToken}`
    : `/sets/${setDetail?.id || id}${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`;

  const handleModeMenuNavigate = (item) => {
    setModeDropdownOpen(false);
    const targetKey = item?.key;
    if (targetKey === 'learn' || targetKey === 'test' || targetKey === 'match' || targetKey === 'blast') {
      const targetUrl = shareToken
        ? `/sets/share/${encodeURIComponent(shareToken)}/${targetKey}`
        : `/sets/${setDetail?.id || id}/${targetKey}${
            queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''
          }`;
      navigate(targetUrl);
      return;
    }
    showToast(`Chế độ "${item.label}" đang được phát triển ở ${item.phaseNote}.`, 'info');
  };

  if (loading || fsrsLoading) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#4255FF]" />
          <p className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
            Đang tải thẻ học...
          </p>
        </div>
      </div>
    );
  }

  if (errorMsg || !setDetail) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 text-center">
          <AlertCircle className="w-10 h-10 text-[#FF4D4F] mx-auto" />
          <h2 className="mt-3 text-lg font-extrabold text-[#282E3E] dark:text-white">
            Không thể mở phiên học
          </h2>
          <p className="mt-1.5 text-sm text-[#586380] dark:text-[#A8B1D1]">
            {errorMsg || 'Bộ thẻ không tồn tại hoặc bạn không có quyền xem.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="mt-5 h-10 px-5 rounded-full bg-[#4255FF] text-white text-sm font-bold"
          >
            Quay lại Khám phá
          </button>
        </div>
      </div>
    );
  }

  const progressPercent = sessionCompleted
    ? 100
    : queueIds.length > 0
      ? Math.round(((currentIndex + 1) / queueIds.length) * 100)
      : 0;

  const isTrackingMode = sortingMode === 'basic' || sortingMode === 'fsrs';

  const activeSwipeStyle = swipeAnim ? SWIPE_STYLE_MAP[swipeAnim.tone] : null;
  const swipeBorderClass = activeSwipeStyle
    ? activeSwipeStyle.border
    : 'border border-[#EDEFF4] dark:border-[#2E3856]';

  const swipeCardBgClass = activeSwipeStyle?.cardBg
    ? activeSwipeStyle.cardBg
    : 'bg-white dark:bg-[#202140]';

  const swipeTextClass = activeSwipeStyle
    ? activeSwipeStyle.text
    : 'text-[#282E3E] dark:text-white';

  const swipeMotionClass = swipeAnim
    ? swipeAnim.isCardFeedback
      ? swipeAnim.dir === 'right'
        ? 'animate-fsrs-swipe-right'
        : 'animate-fsrs-swipe-left'
      : swipeAnim.dir === 'right'
        ? 'animate-swipe-right'
        : 'animate-swipe-left'
    : '';

  const fsrsStateBadge = currentFsrsInfo?.state
    ? FSRS_STATE_BADGE[currentFsrsInfo.state] || FSRS_STATE_BADGE.NEW
    : FSRS_STATE_BADGE.NEW;

  const fsrsTotalCount = Math.max(fsrsInitialCount || queueIds.length, 1);
  const fsrsCompletedPct = Math.round((fsrsGraduatedIds.length / fsrsTotalCount) * 100);
  const fsrsRelearnPct = Math.round((fsrsRelearningIds.length / fsrsTotalCount) * 100);

  let fsrsReviewPlanCount = 0;
  let fsrsNewPlanCount = 0;
  const uniqueFsrsIds = filterFsrsCardIdsByNewLimit(fsrsSessionCards, newCardsPerDay);
  (uniqueFsrsIds.length > 0 ? uniqueFsrsIds : queueIds).forEach((cid) => {
    const st = fsrsCardMap[cid]?.state;
    if (!st || st === 'NEW') fsrsNewPlanCount += 1;
    else fsrsReviewPlanCount += 1;
  });

  const isFsrsExpanded = isFlipped || showBothSides;
  const cardRadiusClass = sortingMode === 'fsrs' ? 'rounded-2xl' : 'rounded-3xl';

  const cardFeedbackOverlay = swipeAnim?.isCardFeedback ? (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-4 select-none">
      {activeSwipeStyle?.iconType === 'check' ? (
        <CheckCircle2
          className={`w-14 h-14 ${swipeTextClass} [&_circle]:fill-current [&_path]:stroke-white dark:[&_path]:stroke-[#133A33]`}
        />
      ) : (
        <RotateCw className={`w-12 h-12 stroke-[2.5] ${swipeTextClass}`} />
      )}
      <div className={`mt-4 text-2xl sm:text-[28px] font-extrabold ${swipeTextClass}`}>
        {swipeAnim.label}
      </div>
      {swipeAnim.subtitle && (
        <div className={`mt-1.5 text-sm sm:text-base font-bold ${swipeTextClass}`}>
          {swipeAnim.subtitle}
        </div>
      )}
    </div>
  ) : null;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-white flex flex-col">
      {/* Non-sticky Header: scrolls off naturally on both study and result screens */}
      <header className="relative z-30 bg-white dark:bg-[#0A082D]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center gap-3">
          {/* Left: Shared Quizlet-style Mode Pill Dropdown */}
          <StudyModeDropdown
            currentMode="flashcards"
            onSelectMode={handleModeMenuNavigate}
          />

          {/* Center: Truly centered Progress counter + Set Title across all modes */}
          <div className="justify-self-center text-center min-w-0 w-full px-2">
            <div className="text-sm font-extrabold text-[#282E3E] dark:text-white tabular-nums">
              {sortingMode === 'fsrs'
                ? `${sessionCompleted ? fsrsInitialCount || queueIds.length : fsrsGraduatedIds.length} / ${fsrsInitialCount || queueIds.length}`
                : sessionCompleted
                  ? `${queueIds.length} / ${queueIds.length}`
                  : `${queueIds.length > 0 ? currentIndex + 1 : 0} / ${queueIds.length}`}
            </div>
            <div className="text-xs sm:text-sm font-bold text-[#586380] dark:text-[#A8B1D1] truncate max-w-[200px] sm:max-w-[380px] mx-auto">
              {setDetail.title}
            </div>
          </div>

          {/* Right: Turn into questions + Settings + Close */}
          <div className="flex items-center justify-end justify-self-end gap-2">
            {sortingMode !== 'fsrs' && !friends.isFriendsMode && (
              <div className="relative hidden sm:block group">
                <button
                  type="button"
                  onClick={() =>
                    handleModeMenuNavigate({ label: 'Học với câu hỏi', phaseNote: 'Phase 6 (T6.4)' })
                  }
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] dark:bg-[#202140] dark:hover:bg-[#343E63] text-[13.5px] font-semibold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                >
                  <DetailLearnModeIcon className="w-[18px] h-[18px] shrink-0" />
                  <span>Chuyển thành câu hỏi</span>
                </button>

                {/* Hover Preview Popover (Matches Image 2) */}
                <div className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 absolute right-0 top-full mt-2.5 w-[274px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_14px_38px_rgba(40,46,62,0.16)] overflow-hidden z-50">
                  <div className="h-[132px] bg-[#A5AEFF] flex items-center justify-center p-4">
                    <div className="w-[162px] rounded-xl bg-white p-2.5 shadow-sm space-y-2">
                      <div className="flex justify-center">
                        <DetailLearnModeIcon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="space-y-1 flex-1">
                          <div className="h-1.5 w-14 rounded-full bg-[#D9DDE8]" />
                          <div className="h-1.5 w-9 rounded-full bg-[#EDEFF4]" />
                        </div>
                        <div className="w-6 h-5 rounded bg-[#FECACA] shrink-0" />
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <div className="h-3.5 rounded border border-[#EDEFF4] bg-[#F8F9FC]" />
                        <div className="h-3.5 rounded border border-[#EDEFF4] bg-[#F8F9FC]" />
                        <div className="h-3.5 rounded border border-[#18AE79] bg-[#ECFDF5] flex items-center px-1 gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#18AE79]" />
                          <span className="h-1 w-6 rounded-full bg-[#18AE79]/60" />
                        </div>
                        <div className="h-3.5 rounded border border-[#F87171] bg-[#FEF2F2] flex items-center px-1 gap-1">
                          <span className="h-1 w-6 rounded-full bg-[#F87171]/60" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-4 bg-white dark:bg-[#202140]">
                    <p className="text-[15px] font-bold text-[#282E3E] dark:text-white leading-snug">
                      Luyện tập với nhiều dạng câu hỏi khác nhau
                    </p>
                  </div>
                </div>
              </div>
            )}

            {friends.isFriendsMode ? (
              <StudyFriendsHeaderButton
                participants={friends.participants}
                identity={friends.identity}
                active={friends.sidebarOpen}
                onClick={() => friends.setSidebarOpen(true)}
              />
            ) : (
              <button
                type="button"
                onClick={() => setOptionsModalOpen(true)}
                title="Tùy chọn"
                aria-label="Tùy chọn"
                className="w-9 h-9 rounded-full hover:bg-[#EDEFF4] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate(backToDetailUrl)}
              title="Quay lại bộ thẻ"
              aria-label="Đóng"
              className="w-9 h-9 rounded-full hover:bg-[#EDEFF4] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3px progress bar — no gray background track; only fills as learner progresses */}
        <div className="h-[3px] w-full bg-transparent">
          {sortingMode !== 'fsrs' && (
            <div
              className="h-full bg-[#4255FF] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          )}
        </div>
      </header>

      {/* Main Centered Study Workspace */}
      <main
        className={`flex-1 flex flex-col items-center px-4 ${
          sessionCompleted ? 'pt-2 pb-0' : 'pt-4 pb-12'
        }`}
      >
        {queueIds.length === 0 ? (
          <div className="max-w-md w-full mt-12 bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 text-center">
            <p className="text-base font-bold text-[#282E3E] dark:text-white">
              Bộ thẻ này hiện chưa có thẻ nào để học.
            </p>
            <button
              type="button"
              onClick={() => navigate(backToDetailUrl)}
              className="mt-4 h-10 px-5 rounded-full bg-[#4255FF] text-white text-sm font-bold"
            >
              Quay lại chi tiết bộ thẻ
            </button>
          </div>
        ) : sessionCompleted && friends.isFriendsMode ? (
          <StudyFriendsSummary
            friends={friends}
            modeKey="flashcards"
            setTitle={setDetail?.title || ''}
            cards={allCards}
            yourAccuracy={
              knowCardIds.length + stillLearningCardIds.length > 0
                ? Math.round(
                    (knowCardIds.length / (knowCardIds.length + stillLearningCardIds.length)) * 100
                  )
                : 100
            }
            yourMissedCardIds={stillLearningCardIds}
            onStudyAgain={handleRestart}
            onClose={() => navigate(backToDetailUrl)}
          />
        ) : sessionCompleted ? (
          <div className="w-full">
            <FlashcardStudySummary
              sortingMode={sortingMode}
              setTitle={setDetail.title}
              knowCount={knowCardIds.length}
              stillLearningCount={stillLearningCardIds.length}
              totalCards={sortingMode === 'fsrs' ? fsrsInitialCount || queueIds.length : queueIds.length}
              starredCount={starredCardIds.length}
              onFocusStillLearning={
                sortingMode === 'basic' && stillLearningCardIds.length > 0
                  ? handleFocusStillLearning
                  : null
              }
              onStudyStarredOnly={() => {
                handleToggleStarredOnly(true);
                setSessionCompleted(false);
              }}
              onRestart={handleRestart}
              onSwitchToFsrs={() => handleSwitchSortingMode('fsrs')}
              onSwitchToLearnQuestions={() =>
                handleModeMenuNavigate({ label: 'Học với câu hỏi', phaseNote: 'Phase 6 (T6.4)' })
              }
              onOpenOptions={() => setOptionsModalOpen(true)}
              onUndoLast={handleUndo}
              canUndo={undoStack.length > 0 || sortingMode === 'browsing'}
              masterySummary={masterySummary}
              cards={allCards}
            />
          </div>
        ) : showCheckpoint ? (
          /* 30% Checkpoint Break Screen matching Image 1 */
          <div className="w-full max-w-[740px] mx-auto">
            <div className="w-full h-[calc(100vh-104px)] min-h-[504px] max-h-[744px] rounded-3xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_6px_28px_rgba(40,46,62,0.08)] dark:shadow-none flex flex-col items-center justify-center p-8 text-center animate-slide-next">
              <LearnModeIcon className="w-12 h-12" />
              <h2 className="mt-5 text-2xl sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                Vượt xa trí nhớ ngắn hạn
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#586380] dark:text-[#A8B1D1] max-w-md">
                98% học sinh cải thiện khả năng hiểu bài học với chế độ Học
              </p>
              <div className="mt-7 flex items-center justify-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowCheckpoint(false)}
                  className="h-11 px-6 rounded-full bg-[#ECEFFF] hover:bg-[#E0E4FF] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#4255FF] dark:text-[#8E9BFF] text-sm font-bold transition cursor-pointer"
                >
                  Để sau
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCheckpoint(false);
                    handleModeMenuNavigate({ label: 'Học', phaseNote: 'Phase 6 (T6.4)' });
                  }}
                  className="h-11 px-6 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white text-sm font-bold shadow-sm transition cursor-pointer"
                >
                  Thử chế độ Học
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`w-full mx-auto ${
              sortingMode === 'fsrs' ? 'max-w-[760px] space-y-5' : 'max-w-[740px] space-y-4'
            }`}
          >
            {/* FSRS: 5% shorter vertical card; Browsing/Basic: keeps card height while lifting bottom controls higher */}
            <div
              className={`relative w-full ${
                sortingMode === 'fsrs'
                  ? 'h-[calc(74vh-64px)] min-h-[380px] max-h-[470px]'
                  : 'h-[calc(90vh-96px)] min-h-[454px] max-h-[670px]'
              }`}
            >
              {/* Top Band: Rounded FSRS pill bar OR Basic sorting counters */}
              {sortingMode === 'fsrs' ? (
                <div className="absolute top-0 inset-x-0 h-5 flex items-center">
                  <div className="w-full h-3 rounded-full bg-[#D9DCE6] dark:bg-[#2E3856] overflow-hidden flex">
                    {fsrsCompletedPct > 0 && (
                      <div
                        className="h-full bg-[#18AE79] transition-all duration-300"
                        style={{ width: `${fsrsCompletedPct}%` }}
                      />
                    )}
                    {fsrsRelearnPct > 0 && (
                      <div
                        className="h-full bg-[#FF9838] transition-all duration-300"
                        style={{ width: `${fsrsRelearnPct}%` }}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className={`absolute top-0 inset-x-0 h-9 flex items-center justify-between px-1 transition-opacity duration-200 ${
                    isTrackingMode ? 'opacity-100' : 'opacity-0 pointer-events-none'
                  }`}
                >
                  <div className="inline-flex items-center gap-2">
                    <span className="inline-flex items-center justify-center min-w-[34px] h-7 px-2.5 rounded-full bg-[#FFF2E5] dark:bg-[#3B2618] border border-[#FF9838]/60 text-xs font-extrabold text-[#C85A17] dark:text-[#FF9838] tabular-nums">
                      {stillLearningCardIds.length}
                    </span>
                    <span className="text-xs sm:text-sm font-extrabold text-[#C85A17] dark:text-[#FF9838]">
                      Đang học
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-extrabold text-[#118B65] dark:text-[#3CCFAF]">
                      Đã biết
                    </span>
                    <span className="inline-flex items-center justify-center min-w-[34px] h-7 px-2.5 rounded-full bg-[#E6FAF4] dark:bg-[#133A33] border border-[#3CCFAF]/60 text-xs font-extrabold text-[#118B65] dark:text-[#3CCFAF] tabular-nums">
                      {knowCardIds.length}
                    </span>
                  </div>
                </div>
              )}

              {/* Card Container */}
              <div
                className={`absolute inset-x-0 bottom-0 transition-[top] duration-300 ease-out ${
                  sortingMode === 'fsrs'
                    ? 'top-[52px]'
                    : isTrackingMode
                      ? 'top-11'
                      : 'top-0'
                }`}
              >
                <div key={slideKey} className={`w-full h-full ${slideDirection} ${swipeMotionClass}`}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={handleFlip}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFlip();
                    }}
                    aria-label="Lật thẻ flashcard"
                    style={{ perspective: sortingMode === 'fsrs' ? '1600px' : '1200px' }}
                    className="w-full h-full cursor-pointer select-none focus:outline-none"
                  >
                    <div
                      className={`relative w-full h-full transform-style-3d will-change-transform ${
                        skipTransition
                          ? 'transition-none'
                          : sortingMode === 'fsrs'
                            ? 'transition-transform duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
                            : 'transition-transform duration-500 ease-out'
                      }`}
                      style={{
                        transform: `rotateX(${
                          sortingMode === 'fsrs' ? (isFlipped ? 180 : 0) : flipCount * 180
                        }deg)`,
                      }}
                    >
                      {/* FRONT FACE */}
                      <div
                        className={`absolute inset-0 backface-hidden ${cardRadiusClass} ${swipeCardBgClass} ${swipeBorderClass} shadow-[0_6px_28px_rgba(40,46,62,0.08)] dark:shadow-none flex flex-col justify-between overflow-hidden transition-colors`}
                      >
                        {cardFeedbackOverlay ? (
                          cardFeedbackOverlay
                        ) : (
                          <>
                            {/* Card Top Bar */}
                            <div className="px-6 pt-5 grid grid-cols-3 items-center gap-3">
                              <div className="flex items-center justify-start">
                                {sortingMode !== 'fsrs' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setHintRevealed((prev) => !prev);
                                    }}
                                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                                      hintRevealed
                                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200'
                                        : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                                    }`}
                                  >
                                    <Lightbulb className="w-4 h-4" />
                                    <span className="hidden sm:inline">{hintRevealed ? 'Ẩn gợi ý' : 'Hiển thị gợi ý'}</span>
                                  </button>
                                )}
                              </div>

                              {/* Centered FSRS State Pill ('Mới' / 'Đang học' / 'Ôn tập') matching Image 3 */}
                              <div className="flex items-center justify-center">
                                {sortingMode === 'fsrs' && (
                                  <span className={`px-3.5 py-1 rounded-full text-xs font-bold ${fsrsStateBadge.cls}`}>
                                    {fsrsStateBadge.label}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-end gap-1">
                                {swipeAnim && activeSwipeStyle && (
                                  <span className={`mr-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${activeSwipeStyle.badge}`}>
                                    {swipeAnim.label}
                                  </span>
                                )}

                                {sortingMode !== 'fsrs' && Boolean(setDetail.ownerView) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate(`/sets/${setDetail.id}/edit`);
                                    }}
                                    title="Chỉnh sửa thẻ"
                                    className="w-9 h-9 rounded-full text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] flex items-center justify-center transition"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                )}

                                {tts.isSupported && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      tts.speak(frontText, frontLang, `study-${currentCard.id}-front`);
                                    }}
                                    title="Phát âm (A)"
                                    className={`rounded-full flex items-center justify-center transition ${
                                      sortingMode === 'fsrs'
                                        ? 'w-10 h-10 bg-[#F1F3F8] hover:bg-[#E4E7F2] text-[#282E3E] dark:bg-[#2E3856] dark:text-white'
                                        : 'w-9 h-9 text-[#586380] hover:bg-[#EDEFFF] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                                    }`}
                                  >
                                    <Volume2 className="w-4.5 h-4.5" />
                                  </button>
                                )}

                                {sortingMode !== 'fsrs' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleStar();
                                    }}
                                    title="Gắn sao (S)"
                                    className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                                      isCurrentStarred
                                        ? 'text-[#FFCD1F] bg-amber-50 dark:bg-amber-900/30'
                                        : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                                    }`}
                                  >
                                    <Star
                                      className={`w-4.5 h-4.5 ${
                                        isCurrentStarred ? 'fill-[#FFCD1F] text-[#FFCD1F]' : ''
                                      }`}
                                    />
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Card Center Content */}
                            <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-4 overflow-y-auto">
                              {showBothSides ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full items-center">
                                  <div className="sm:border-r border-[#EDEFF4] dark:border-[#2E3856] sm:pr-6">
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#939BB4] mb-1">
                                      {frontSide === 'term' ? 'Thuật ngữ' : 'Định nghĩa'}
                                    </div>
                                    <p
                                      className={`${
                                        sortingMode === 'fsrs'
                                          ? 'text-lg sm:text-xl'
                                          : 'text-2xl sm:text-3xl'
                                      } font-semibold break-words transition-colors ${swipeTextClass}`}
                                    >
                                      {frontText}
                                    </p>
                                  </div>
                                  <div>
                                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#939BB4] mb-1">
                                      {frontSide === 'term' ? 'Định nghĩa' : 'Thuật ngữ'}
                                    </div>
                                    <p
                                      className={`${
                                        sortingMode === 'fsrs'
                                          ? 'text-base sm:text-lg'
                                          : 'text-xl sm:text-2xl'
                                      } font-medium break-words transition-colors ${swipeTextClass}`}
                                    >
                                      {backText}
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                <p
                                  className={`${
                                    sortingMode === 'fsrs'
                                      ? 'text-xl sm:text-2xl'
                                      : 'text-2xl sm:text-[34px]'
                                  } leading-snug font-medium break-words max-w-[660px] transition-colors ${swipeTextClass}`}
                                >
                                  {frontText}
                                </p>
                              )}

                              {hintRevealed && sortingMode !== 'fsrs' && (
                                <p className="mt-4 px-4 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs sm:text-sm text-amber-800 dark:text-amber-200 font-semibold">
                                  Gợi ý: {getHintText(currentCard)}
                                </p>
                              )}

                              {currentCard.imageUrl && (
                                <img
                                  src={currentCard.imageUrl}
                                  alt={currentCard.term}
                                  className="mt-5 max-h-40 rounded-xl object-contain border border-[#EDEFF4] dark:border-[#2E3856]"
                                />
                              )}
                            </div>

                            {/* Blue Shortcut Banner inside bottom of card ONLY in Basic sorting (Image 2); FSRS stays clean */}
                            {sortingMode === 'basic' && !showBothSides ? (
                              <div className="bg-[#DCE2FF] dark:bg-[#2E3856] py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-semibold text-[#282E3E] dark:text-[#E5E7EB]">
                                <Keyboard className="w-4 h-4 text-[#4255FF] dark:text-[#8E9BFF] shrink-0" />
                                {!hasFlippedOnce ? (
                                  <span>
                                    <strong>Phím tắt</strong> &nbsp; Nhấn{' '}
                                    <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-white dark:bg-[#202140] border border-[#939BB4] font-mono text-[11px]">
                                      Space
                                    </kbd>{' '}
                                    hoặc nhấp vào thẻ để lật
                                  </span>
                                ) : (
                                  <span>
                                    <strong>Phím tắt</strong> &nbsp; Nhấn{' '}
                                    <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-white dark:bg-[#202140] border border-[#939BB4] font-mono text-[11px]">
                                      ←
                                    </kbd>{' '}
                                    để học lại hoặc{' '}
                                    <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-white dark:bg-[#202140] border border-[#939BB4] font-mono text-[11px]">
                                      →
                                    </kbd>{' '}
                                    nếu bạn đã biết đáp án
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="h-5" />
                            )}
                          </>
                        )}
                      </div>

                      {/* BACK FACE */}
                      <div
                        className={`absolute inset-0 backface-hidden rotate-x-180 ${cardRadiusClass} ${swipeCardBgClass} ${swipeBorderClass} shadow-[0_6px_28px_rgba(40,46,62,0.08)] dark:shadow-none flex flex-col justify-between overflow-hidden transition-colors`}
                      >
                        {cardFeedbackOverlay ? (
                          cardFeedbackOverlay
                        ) : (
                          <>
                            <div className="px-6 pt-5 grid grid-cols-3 items-center gap-3">
                              <div className="flex items-center justify-start">
                                {sortingMode !== 'fsrs' && (
                                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#4255FF] dark:text-[#8E9BFF]">
                                    {frontSide === 'term' ? 'Định nghĩa' : 'Thuật ngữ'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-center">
                                {sortingMode === 'fsrs' && (
                                  <span className={`px-3.5 py-1 rounded-full text-xs font-bold ${fsrsStateBadge.cls}`}>
                                    {fsrsStateBadge.label}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-end gap-1">
                                {swipeAnim && activeSwipeStyle && (
                                  <span className={`mr-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${activeSwipeStyle.badge}`}>
                                    {swipeAnim.label}
                                  </span>
                                )}

                                {sortingMode !== 'fsrs' && Boolean(setDetail.ownerView) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigate(`/sets/${setDetail.id}/edit`);
                                    }}
                                    title="Chỉnh sửa thẻ"
                                    className="w-9 h-9 rounded-full text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] flex items-center justify-center transition"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                )}

                                {tts.isSupported && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      tts.speak(backText, backLang, `study-${currentCard.id}-back`);
                                    }}
                                    title="Phát âm mặt sau (A)"
                                    className={`rounded-full flex items-center justify-center transition ${
                                      sortingMode === 'fsrs'
                                        ? 'w-10 h-10 bg-[#F1F3F8] hover:bg-[#E4E7F2] text-[#282E3E] dark:bg-[#2E3856] dark:text-white'
                                        : 'w-9 h-9 text-[#586380] hover:bg-[#EDEFFF] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                                    }`}
                                  >
                                    <Volume2 className="w-4.5 h-4.5" />
                                  </button>
                                )}

                                {sortingMode !== 'fsrs' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleStar();
                                    }}
                                    title="Gắn sao (S)"
                                    className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                                      isCurrentStarred
                                        ? 'text-[#FFCD1F] bg-amber-50 dark:bg-amber-900/30'
                                        : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                                    }`}
                                  >
                                    <Star
                                      className={`w-4.5 h-4.5 ${
                                        isCurrentStarred ? 'fill-[#FFCD1F] text-[#FFCD1F]' : ''
                                      }`}
                                    />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-4 overflow-y-auto">
                              <p
                                className={`${
                                  sortingMode === 'fsrs'
                                    ? 'text-lg sm:text-2xl'
                                    : 'text-2xl sm:text-[32px]'
                                } leading-snug font-medium break-words max-w-[660px] transition-colors ${swipeTextClass}`}
                              >
                                {backText}
                              </p>
                            </div>

                            {sortingMode === 'basic' ? (
                              <div className="bg-[#DCE2FF] dark:bg-[#2E3856] py-2.5 px-4 flex items-center justify-center gap-2 text-xs font-semibold text-[#282E3E] dark:text-[#E5E7EB]">
                                <Keyboard className="w-4 h-4 text-[#4255FF] dark:text-[#8E9BFF] shrink-0" />
                                <span>
                                  <strong>Phím tắt</strong> &nbsp; Nhấn{' '}
                                  <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-white dark:bg-[#202140] border border-[#939BB4] font-mono text-[11px]">
                                    ←
                                  </kbd>{' '}
                                  để học lại hoặc{' '}
                                  <kbd className="px-1.5 py-0.5 mx-0.5 rounded bg-white dark:bg-[#202140] border border-[#939BB4] font-mono text-[11px]">
                                    →
                                  </kbd>{' '}
                                  nếu bạn đã biết đáp án
                                </span>
                              </div>
                            ) : (
                              <div className="h-5" />
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Controls Bar (positioned right below the tall card, revealed on scroll) */}
            {sortingMode === 'fsrs' ? (
              /* Spaced Repetition Bottom Controls: fixed-height reserved footer + centered non-squishing morph pill */
              <div className="pt-2 flex flex-col items-center">
                <div
                  className={`relative w-full mx-auto h-[52px] rounded-full bg-[#F1F3F8] dark:bg-[#202140] border border-[#E2E6F0] dark:border-[#2E3856] shadow-xs overflow-hidden transition-[max-width] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isFsrsExpanded ? 'max-w-[460px]' : 'max-w-[176px]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={handleFlip}
                    tabIndex={isFsrsExpanded ? -1 : 0}
                    aria-hidden={isFsrsExpanded}
                    className={`absolute inset-0 w-full h-full flex items-center justify-center font-extrabold text-sm text-[#586380] dark:text-white hover:bg-[#E7EAF3] dark:hover:bg-[#2E3856] transition-opacity cursor-pointer ${
                      isFsrsExpanded
                        ? 'opacity-0 duration-150 pointer-events-none'
                        : 'opacity-100 duration-200 delay-150'
                    }`}
                  >
                    Lật thẻ
                  </button>

                  <div
                    className={`absolute top-0 left-1/2 -translate-x-1/2 w-[min(460px,calc(100vw-2rem))] h-full grid grid-cols-4 divide-x divide-[#D9DDE8] dark:divide-[#2E3856] transition-opacity ${
                      isFsrsExpanded
                        ? 'opacity-100 duration-[250ms] delay-100'
                        : 'opacity-0 duration-150 pointer-events-none'
                    }`}
                  >
                    {FSRS_BUTTONS.map((btn) => (
                      <button
                        key={btn.code}
                        type="button"
                        disabled={!isFsrsExpanded || Boolean(swipeAnim)}
                        onClick={() => handleFsrsRate(btn.code)}
                        className={`h-full px-2 text-center font-extrabold text-sm text-[#586380] dark:text-[#E5E7EB] ${btn.hoverClass} transition-colors cursor-pointer disabled:opacity-50`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Always reserves vertical space so flipping never shifts layout/scroll */}
                <div
                  className={`w-full max-w-[460px] mx-auto mt-2 min-h-[20px] grid grid-cols-4 text-center transition-all duration-300 ease-out ${
                    isFsrsExpanded
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 -translate-y-1 pointer-events-none'
                  }`}
                >
                  {FSRS_BUTTONS.map((btn) => {
                    const previewLabel =
                      currentFsrsInfo?.intervalPreviews?.[btn.code]?.label || btn.defaultInterval;
                    return (
                      <span
                        key={btn.code}
                        className="text-xs font-bold tabular-nums text-[#282E3E] dark:text-[#CBD5E1]"
                      >
                        {previewLabel}
                      </span>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Browsing & Basic Sorting Bottom Control Bar — identical fixed button dimensions */
              <div className="pt-2 flex items-center justify-between gap-3">
                {/* Left: Track progress toggle (fixed w-[190px] so center never shifts) */}
                <div className="flex items-center gap-2.5 w-[190px]">
                  <span className="text-xs sm:text-sm font-bold text-[#4255FF] dark:text-[#8E9BFF] whitespace-nowrap">
                    Theo dõi tiến độ
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sortingMode === 'basic'}
                    aria-label="Theo dõi tiến độ"
                    onClick={() =>
                      handleSwitchSortingMode(sortingMode === 'basic' ? 'browsing' : 'basic')
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer ${
                      sortingMode === 'basic'
                        ? 'bg-[#4255FF]'
                        : 'bg-[#A8B1C7] dark:bg-[#3A4366]'
                    }`}
                  >
                    <span
                      className="inline-block rounded-full bg-white shadow-sm transition-transform duration-200"
                      style={{
                        width: 18,
                        height: 18,
                        transform: sortingMode === 'basic' ? 'translateX(23px)' : 'translateX(3px)',
                      }}
                    />
                  </button>
                </div>

                {/* Center: identical w-16 h-11 pill size in both Browsing and Basic sorting */}
                {sortingMode === 'browsing' ? (
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      disabled={currentIndex === 0}
                      onClick={() => handleBrowsingStep(-1)}
                      aria-label="Thẻ trước"
                      className="w-16 h-11 rounded-full bg-[#F1F3F8] dark:bg-[#202140] border border-transparent dark:border-[#2E3856] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#E7EAF3] dark:hover:bg-[#2E3856] disabled:opacity-45 flex items-center justify-center transition cursor-pointer"
                    >
                      <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBrowsingStep(1)}
                      aria-label="Thẻ tiếp theo"
                      className="w-16 h-11 rounded-full bg-[#EEF1F8] dark:bg-[#242854] border-2 border-[#93A8FF] dark:border-[#6B82FF] text-[#586380] dark:text-[#E2E8F0] hover:bg-[#E5EAFA] dark:hover:bg-[#2E346B] flex items-center justify-center transition cursor-pointer"
                    >
                      <ArrowRight className="w-5 h-5 stroke-[2.2]" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-3.5">
                    <button
                      type="button"
                      disabled={Boolean(swipeAnim)}
                      onClick={() => handleBasicClassify('learning')}
                      title="Đang học (← hoặc 1)"
                      aria-label="Đang học"
                      className="w-16 h-11 rounded-full bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-sm text-[#FF7828] hover:bg-[#FFF2E5] hover:border-[#FF7828] dark:hover:bg-[#3B2618] flex items-center justify-center transition cursor-pointer"
                    >
                      <X className="w-5 h-5 stroke-[2.5]" />
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(swipeAnim)}
                      onClick={() => handleBasicClassify('know')}
                      title="Đã biết (→ hoặc 2)"
                      aria-label="Đã biết"
                      className="w-16 h-11 rounded-full bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-sm text-[#18AE79] hover:bg-[#E6FAF4] hover:border-[#18AE79] dark:hover:bg-[#133A33] flex items-center justify-center transition cursor-pointer"
                    >
                      <Check className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>
                )}

                {/* Right: identical w-10 h-10 gray circle controls from Detail CardPreviewDeck */}
                <div className="flex items-center justify-end gap-[7px] w-[190px]">
                  {sortingMode === 'browsing' ? (
                    <button
                      type="button"
                      onClick={() => setAutoPlayActive((prev) => !prev)}
                      title={autoPlayActive ? 'Tạm dừng tự động' : 'Tự động phát'}
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition cursor-pointer ${
                        autoPlayActive
                          ? 'bg-[#EDEFFF] text-[#4255FF] ring-2 ring-[#4255FF] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                          : 'bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1]'
                      }`}
                    >
                      {autoPlayActive ? (
                        <Pause className="w-[17px] h-[17px] fill-current" />
                      ) : (
                        <Play className="w-[17px] h-[17px] fill-current" />
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={undoStack.length === 0}
                      onClick={handleUndo}
                      title="Hoàn tác (Z)"
                      className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1] disabled:opacity-40 flex items-center justify-center transition cursor-pointer"
                    >
                      <RotateCcw className="w-[17px] h-[17px]" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleShuffle}
                    title="Trộn thẻ"
                    className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
                  >
                    <Shuffle className="w-[17px] h-[17px]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Options Modal (Screenshots 3 & 4) */}
      <FlashcardOptionsModal
        open={optionsModalOpen}
        onClose={() => setOptionsModalOpen(false)}
        sortingMode={sortingMode}
        onChangeSortingMode={handleSwitchSortingMode}
        studyStarredOnly={studyStarredOnly}
        onChangeStudyStarredOnly={handleToggleStarredOnly}
        starredCount={starredCardIds.length}
        frontSide={frontSide}
        onChangeFrontSide={(val) => {
          setFrontSide(val);
          resetFlipToFrontInstant();
        }}
        showBothSides={showBothSides}
        onChangeShowBothSides={(val) => {
          setShowBothSides(val);
          resetFlipToFrontInstant();
        }}
        autoPlayTts={autoPlayTts}
        onChangeAutoPlayTts={setAutoPlayTts}
        newCardsPerDay={newCardsPerDay}
        onChangeNewCardsPerDay={handleChangeNewCardsPerDay}
        onRestart={handleRestart}
        isAuthenticated={isAuthenticated}
      />

      {/* Today's Spaced Repetition Plan Popup (Larger Quizlet-style modal) */}
      {fsrsPlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="fsrs-plan-title"
            className="w-full max-w-[680px] rounded-3xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-2xl p-7 sm:p-10 animate-slide-next"
          >
            <div className="flex items-start justify-between gap-4">
              <h2
                id="fsrs-plan-title"
                className="text-xl sm:text-2xl font-extrabold text-[#282E3E] dark:text-white tracking-tight"
              >
                Kế hoạch lặp lại ngắt quãng hôm nay
              </h2>
              <button
                type="button"
                onClick={() => {
                  setFsrsPlanModalOpen(false);
                  cardStartTimeRef.current = Date.now();
                }}
                aria-label="Đóng"
                className="w-9 h-9 -mt-1 -mr-1 rounded-full hover:bg-[#F1F3F8] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[#E8FBF3] dark:bg-[#12332A] px-6 py-8 sm:py-10 text-center">
                <div className="text-sm sm:text-[15px] font-extrabold text-[#15803D] dark:text-[#3CCFAF]">
                  Thẻ cần ôn tập
                </div>
                <div className="mt-2.5 text-4xl sm:text-[48px] font-extrabold text-[#15803D] dark:text-[#3CCFAF] tabular-nums">
                  {fsrsReviewPlanCount}
                </div>
              </div>

              <div className="rounded-2xl bg-[#F0F3FF] dark:bg-[#1E234A] px-6 py-8 sm:py-10 text-center">
                <div className="text-sm sm:text-[15px] font-extrabold text-[#4255FF] dark:text-[#8E9BFF]">
                  Thẻ mới
                </div>
                <div className="mt-2.5 text-4xl sm:text-[48px] font-extrabold text-[#4255FF] dark:text-[#8E9BFF] tabular-nums">
                  {fsrsNewPlanCount}
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-[#EDEFF4] dark:border-[#2E3856] flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFsrsPlanModalOpen(false);
                  cardStartTimeRef.current = Date.now();
                }}
                className="h-12 px-8 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white text-sm font-bold shadow-sm transition cursor-pointer"
              >
                Bắt đầu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl bg-[#282E3E] dark:bg-white text-white dark:text-[#282E3E] text-xs font-bold shadow-xl">
          {toast.message}
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Thẻ ghi nhớ"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />
    </div>
  );
}
