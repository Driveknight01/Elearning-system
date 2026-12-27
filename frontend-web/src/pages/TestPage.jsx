import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Home,
  List,
  Loader2,
  Search,
  Settings,
  Volume2,
  X,
} from 'lucide-react';
import assessmentApi from '../api/assessmentApi';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';
import StudyModeDropdown from '../components/study/StudyModeDropdown';
import {
  StudyFriendsHeaderButton,
  StudyFriendsOverlay,
  StudyFriendsSummary,
  useStudyFriends,
} from '../components/study/StudyFriendsOverlay';
import { recordCardStudyExposure } from '../utils/cardStatsStorage';
import { isFormulaFace, parseCardMedia } from '../utils/cardMediaHelper';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { extractApiErrorMessage } from '../utils/userHelpers';
import {
  playTestResultSound,
  playTestSubmitSound,
  unlockAudio,
} from '../utils/soundEffects';

function TestGearIcon({ className = 'w-[22px] h-[22px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 0 0-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 0 0-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 0 0-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 0 0-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 0 0 1.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.1" fill="currentColor" />
    </svg>
  );
}

function formatTimer(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatResultDuration(seconds) {
  const total = Math.max(0, Number(seconds) || 0);
  if (total < 60) return '< 1 phút';
  const mins = Math.round(total / 60);
  return `${mins} phút`;
}

function indexToAlphaLabel(idx) {
  let n = idx + 1;
  let label = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

function shuffleCopy(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeBasic(val) {
  return (val || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function levenshteinDistance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i += 1) dp[i][0] = i;
  for (let j = 0; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function checkAnswerMatch(rawUserAns, expectedAns, uiType, cfg) {
  const userNorm = normalizeBasic(rawUserAns);
  if (!userNorm) return false;

  const candidates = [expectedAns];
  if (uiType === 'WRITTEN' && cfg?.requireOneAnswer) {
    expectedAns
      .split(/[/,;]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((part) => candidates.push(part));
  }

  for (const cand of candidates) {
    const candNorm = normalizeBasic(cand);
    if (!candNorm) continue;
    if (userNorm === candNorm) return true;
    if (uiType === 'WRITTEN' && cfg?.typoHelp && userNorm.length >= 4 && candNorm.length >= 4) {
      const maxAllowed = candNorm.length >= 10 ? 2 : 1;
      if (levenshteinDistance(userNorm, candNorm) <= maxAllowed) {
        return true;
      }
    }
  }
  return false;
}

/* Two-tone Quizlet-style icons matching FlashcardStudyPage & Screenshot 1 */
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
      <rect x="7.5" y="3.5" width="11.5" height="15.5" rx="2.3" fill="#60A5FA" />
      <rect x="4.5" y="5.5" width="11.5" height="15.5" rx="2.3" fill="#4255FF" />
      <path d="M7.5 11.5h5.5M7.5 15h3.8" stroke="#FFFFFF" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

function SubmitTestIllustration() {
  return (
    <svg
      width="176"
      height="72"
      viewBox="0 0 176 72"
      fill="none"
      aria-hidden="true"
      className="mx-auto select-none"
    >
      {/* Soft lavender hand-drawn wave behind checklist */}
      <path
        d="M16 49C25 41 31 31 36 31C41 31 39 44 45 44C51 44 57 32 63 32C69 32 71 42 78 40M104 37C111 31 116 25 120 26C124 27 121 43 126 43C131 43 139 27 144 27C149 27 147 41 152 41C156 41 161 34 165 30"
        stroke="#DCE2FF"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pastel pink-lilac checklist notepad */}
      <rect x="70" y="12" width="36" height="46" rx="5" fill="#F9C6EC" />
      {/* 3 checkmarks + lines */}
      <path
        d="M76.5 23.5L78.8 25.8L82.5 21.5"
        stroke="#8B5CF6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="86.5" y1="24" x2="98.5" y2="24" stroke="#E598D8" strokeWidth="2.2" strokeLinecap="round" />

      <path
        d="M76.5 34.5L78.8 36.8L82.5 32.5"
        stroke="#8B5CF6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="86.5" y1="35" x2="96.5" y2="35" stroke="#E598D8" strokeWidth="2.2" strokeLinecap="round" />

      <path
        d="M76.5 45.5L78.8 47.8L82.5 43.5"
        stroke="#8B5CF6"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="86.5" y1="46" x2="94.5" y2="46" stroke="#E598D8" strokeWidth="2.2" strokeLinecap="round" />

      {/* Angled purple pencil */}
      <g transform="translate(91 46) rotate(-42)">
        <rect x="4" y="0" width="24" height="8" rx="1.8" fill="#7C3AED" />
        <rect x="25" y="0" width="4.5" height="8" rx="1.5" fill="#A78BFA" />
        <polygon points="4,0 4,8 -2.5,4" fill="#FDE68A" />
        <polygon points="0,2.4 0,5.6 -2.5,4" fill="#1E1B4B" />
      </g>
    </svg>
  );
}

function ToggleSwitch({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      disabled={disabled}
      aria-checked={checked}
      onClick={disabled ? undefined : onChange}
      className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 focus:outline-none ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      } ${
        checked ? 'bg-[#C8CEFF] dark:bg-[#3A466B]' : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
      }`}
    >
      <span
        className={`pointer-events-none w-[22px] h-[22px] rounded-full transition-all duration-200 ${
          checked
            ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
            : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
        }`}
      />
    </button>
  );
}

const QUESTION_TYPE_ORDER = ['TRUE_FALSE', 'MULTIPLE_CHOICE', 'MATCHING', 'WRITTEN'];
const QUESTION_TYPE_LABELS = {
  TRUE_FALSE: 'Đúng / Sai',
  MULTIPLE_CHOICE: 'Trắc nghiệm',
  MATCHING: 'Ghép thẻ',
  WRITTEN: 'Tự luận',
};

export default function TestPage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const queryToken = searchParams.get('token') || undefined;
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { speak } = useTextToSpeech();

  const [resolvedSetId, setResolvedSetId] = useState(id ? Number(id) : null);
  const [setDetail, setSetDetail] = useState(null);
  const friends = useStudyFriends({
    setId: resolvedSetId || setDetail?.id,
    shareToken,
    queryToken,
    setTitle: setDetail?.title || '',
    cardCount: setDetail?.cards?.length || 0,
    modeKey: 'test',
    modeLabel: 'Kiểm tra',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Header & Sidebar Menus
  const [modeDropdownOpen, setModeDropdownOpen] = useState(false);
  const [questionListOpen, setQuestionListOpen] = useState(false);
  const [resultScrolledPastHero, setResultScrolledPastHero] = useState(false);
  const modeDropdownRef = useRef(null);

  // Setup / Options Modal ('INITIAL' when first entering from SetDetail; 'OPTIONS' once inside Test page)
  const [setupModalOpen, setSetupModalOpen] = useState(() => !searchParams.get('friendsSession'));
  const [setupModalMode, setSetupModalMode] = useState('INITIAL');
  const [questionFormatOpen, setQuestionFormatOpen] = useState(false);
  const [gradingOptionsOpen, setGradingOptionsOpen] = useState(false);
  const [skipWarningOpen, setSkipWarningOpen] = useState(false);
  const [answerMenuOpen, setAnswerMenuOpen] = useState(false);
  const [zoomPreview, setZoomPreview] = useState({
    open: false,
    expanded: false,
    src: '',
    alt: '',
    fromTransform: 'translate3d(0, 0, 0) scale(0.25)',
  });
  const zoomCloseTimerRef = useRef(null);

  const closeImageZoom = useCallback(() => {
    setZoomPreview((prev) => (prev.open ? { ...prev, expanded: false } : prev));
    if (zoomCloseTimerRef.current) clearTimeout(zoomCloseTimerRef.current);
    zoomCloseTimerRef.current = setTimeout(() => {
      setZoomPreview({
        open: false,
        expanded: false,
        src: '',
        alt: '',
        fromTransform: 'translate3d(0, 0, 0) scale(0.25)',
      });
    }, 220);
  }, []);

  const openImageZoom = (src, alt, imgEl) => {
    if (!src) return;
    if (zoomCloseTimerRef.current) clearTimeout(zoomCloseTimerRef.current);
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
    setZoomPreview({ open: true, expanded: false, src, alt: alt || '', fromTransform });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setZoomPreview((prev) => (prev.open ? { ...prev, expanded: true } : prev));
      });
    });
  };

  useEffect(() => {
    if (!zoomPreview.open) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') closeImageZoom();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [zoomPreview.open, closeImageZoom]);

  useEffect(() => () => {
    if (zoomCloseTimerRef.current) clearTimeout(zoomCloseTimerRef.current);
  }, []);
  const answerMenuRef = useRef(null);

  // Active Test Configuration & Draft in Modal
  const [config, setConfig] = useState({
    questionCount: 20,
    answerWith: 'TERM', // 'TERM' (Definition prompt -> Term answer) | 'DEFINITION' | 'BOTH'
    enabledTypes: ['MULTIPLE_CHOICE'], // Matches Screenshot 1 default!
    starredOnly: false,
    requireOneAnswer: false,
    typoHelp: true,
  });
  const [draftConfig, setDraftConfig] = useState(config);

  // Test Sheet State
  const [questions, setQuestions] = useState([]);
  const [matchingPoolAnswers, setMatchingPoolAnswers] = useState([]);
  const [activeMatchSlotIndex, setActiveMatchSlotIndex] = useState(null);
  const [responses, setResponses] = useState({}); // { [questionIndex]: string }
  const [skippedIndices, setSkippedIndices] = useState({}); // { [questionIndex]: boolean }
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showSubmitOverlay, setShowSubmitOverlay] = useState(false);
  const [submitOverlayKey, setSubmitOverlayKey] = useState(0);
  const [result, setResult] = useState(null);
  const [animatedResultRatio, setAnimatedResultRatio] = useState(0); // 0 -> 1 smooth sweep on entering Results
  const [history, setHistory] = useState([]);

  const timerRef = useRef(null);

  const backUrl = shareToken
    ? `/sets/share/${encodeURIComponent(shareToken)}`
    : `/sets/${resolvedSetId || id}${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`;

  const buildModeUrl = (subpath) =>
    shareToken
      ? `/sets/share/${encodeURIComponent(shareToken)}/${subpath}`
      : `/sets/${resolvedSetId || id}/${subpath}${
          queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''
        }`;

  // Close dropdowns on outside click
  useEffect(() => {
    const onOutside = (e) => {
      if (modeDropdownRef.current && !modeDropdownRef.current.contains(e.target)) {
        setModeDropdownOpen(false);
      }
      if (answerMenuRef.current && !answerMenuRef.current.contains(e.target)) {
        setAnswerMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  // Lock main webpage scroll whenever any modal popup or submit overlay is open
  useEffect(() => {
    if (!setupModalOpen && !skipWarningOpen && !showSubmitOverlay) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [setupModalOpen, skipWarningOpen, showSubmitOverlay]);

  // Swap sticky header actions on Results page when scrolling past summary hero (Images 4 & 5)
  useEffect(() => {
    if (!result) {
      setResultScrolledPastHero(false);
      setAnimatedResultRatio(0);
      return undefined;
    }
    const onScroll = () => {
      setResultScrolledPastHero(window.scrollY > 260);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // Animate Donut progress ring & percentage count-up from 0 -> target on entering Results
    let rafId = null;
    const durationMs = 950;
    const startTs = performance.now();
    const step = (now) => {
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedResultRatio(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [result]);

  const starredCardsCount = useMemo(
    () => (setDetail?.cards || []).filter((c) => c.starred || c.isStarred).length,
    [setDetail]
  );

  const maxCards = Math.max(
    1,
    draftConfig.starredOnly && starredCardsCount > 0
      ? starredCardsCount
      : setDetail?.cards?.length || 20
  );

  const generateClientQuestions = useCallback((rawBackendQuestions, allSetCards, activeCfg) => {
    const types = QUESTION_TYPE_ORDER.filter((t) => activeCfg.enabledTypes.includes(t));
    const safeTypes = types.length > 0 ? types : ['MULTIPLE_CHOICE'];

    // Partition rawBackendQuestions evenly across enabled types in order: TF -> MC -> MATCHING -> WRITTEN
    const total = rawBackendQuestions.length;
    const basePerType = Math.floor(total / safeTypes.length);
    let remainder = total % safeTypes.length;

    const assignedTypes = [];
    for (const t of safeTypes) {
      const count = basePerType + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
      for (let k = 0; k < count; k += 1) {
        assignedTypes.push(t);
      }
    }

    const cardMap = new Map();
    (allSetCards || []).forEach((c) => cardMap.set(c.id, c));

    const built = rawBackendQuestions.map((q, idx) => {
      const targetType = assignedTypes[idx] || 'MULTIPLE_CHOICE';
      const rawCard = cardMap.get(q.cardId);

      // Determine prompt side for this question (auto-flip reversed image card in WRITTEN so text is always expectedAnswer)
      let shouldFlip =
        targetType !== 'MATCHING' && activeCfg.answerWith === 'BOTH' && rawCard && idx % 2 === 1;

      let displayPromptSide =
        targetType === 'MATCHING'
          ? activeCfg.answerWith === 'TERM'
            ? 'DEFINITION'
            : 'TERM'
          : shouldFlip
          ? 'TERM'
          : activeCfg.answerWith === 'DEFINITION'
          ? 'TERM'
          : 'DEFINITION';

      if (targetType === 'WRITTEN' && rawCard) {
        const pm = parseCardMedia(rawCard);
        const pIsDef = displayPromptSide === 'DEFINITION';
        const primaryImg = pIsDef ? pm.defImageUrl : pm.termImageUrl;
        const otherImg = pIsDef ? pm.termImageUrl : pm.defImageUrl;
        const primaryHasTxt = pIsDef ? pm.hasDefText : pm.hasTermText;
        if (!primaryImg && otherImg && primaryHasTxt) {
          displayPromptSide = pIsDef ? 'TERM' : 'DEFINITION';
          shouldFlip = !shouldFlip;
        }
      }

      const promptText =
        targetType === 'MATCHING' && rawCard
          ? displayPromptSide === 'TERM'
            ? rawCard.term
            : rawCard.definition
          : shouldFlip
          ? rawCard.term
          : q.prompt ||
            (rawCard ? (displayPromptSide === 'DEFINITION' ? rawCard.definition : rawCard.term) : '');

      // Backend intentionally returns expectedAnswer=null in TEST mode, so always resolve from rawCard!
      const backendExpected = rawCard
        ? activeCfg.answerWith === 'DEFINITION'
          ? rawCard.definition
          : rawCard.term
        : q.expectedAnswer || '';

      const rawExpected = rawCard
        ? displayPromptSide === 'DEFINITION'
          ? rawCard.term
          : rawCard.definition
        : q.expectedAnswer || '';

      const expectedAns = (() => {
        if (targetType !== 'WRITTEN' || !rawCard) return rawExpected;
        const m = parseCardMedia(rawCard);
        const txt = displayPromptSide === 'DEFINITION' ? m.termText : m.defText;
        return txt || rawExpected;
      })();

      // Build options if MULTIPLE_CHOICE
      let options = q.options || [];
      if (targetType === 'MULTIPLE_CHOICE' && (shouldFlip || options.length < 2)) {
        const distractors = [];
        const seen = new Set([normalizeBasic(expectedAns)]);
        for (const c of shuffleCopy(allSetCards || [])) {
          const cand = displayPromptSide === 'DEFINITION' ? c.term : c.definition;
          if (!cand || seen.has(normalizeBasic(cand))) continue;
          seen.add(normalizeBasic(cand));
          distractors.push(cand);
          if (distractors.length >= 3) break;
        }
        options = shuffleCopy([expectedAns, ...distractors]);
      }

      // Build presentedAnswer if TRUE_FALSE (never pair two image-only sides together)
      let presentedAnswer = q.presentedAnswer;
      let presentedCardId = q.cardId;
      if (targetType === 'TRUE_FALSE') {
        const promptMedia = rawCard ? parseCardMedia(rawCard) : null;
        const leftOnlyImg = Boolean(
          promptMedia &&
            (displayPromptSide === 'DEFINITION'
              ? promptMedia.defImageUrl && !promptMedia.hasDefText
              : promptMedia.termImageUrl && !promptMedia.hasTermText)
        );

        const isCardRightImageOnly = (c) => {
          const m = parseCardMedia(c);
          return displayPromptSide === 'DEFINITION'
            ? Boolean(m.termImageUrl && !m.hasTermText)
            : Boolean(m.defImageUrl && !m.hasDefText);
        };

        const isCardRightValid = (c) => {
          const val = displayPromptSide === 'DEFINITION' ? c.term : c.definition;
          if (!val || normalizeBasic(val) === normalizeBasic(expectedAns)) return false;
          if (leftOnlyImg && isCardRightImageOnly(c)) return false;
          return true;
        };

        const backendCardMatch = (allSetCards || []).find((c) => {
          const val = displayPromptSide === 'DEFINITION' ? c.term : c.definition;
          return presentedAnswer && normalizeBasic(val) === normalizeBasic(presentedAnswer);
        });

        const backendViolatesImagePair =
          leftOnlyImg && backendCardMatch && isCardRightImageOnly(backendCardMatch);

        if (shouldFlip || !presentedAnswer || backendViolatesImagePair) {
          const showTrue = idx % 2 === 0 || (allSetCards || []).length < 2;
          if (showTrue) {
            presentedAnswer = expectedAns;
            presentedCardId = q.cardId;
          } else {
            const other = shuffleCopy(allSetCards || []).find(
              (c) => c.id !== q.cardId && isCardRightValid(c)
            );
            if (other) {
              presentedAnswer = displayPromptSide === 'DEFINITION' ? other.term : other.definition;
              presentedCardId = other.id;
            } else {
              presentedAnswer = expectedAns;
              presentedCardId = q.cardId;
            }
          }
        } else if (backendCardMatch) {
          presentedCardId = backendCardMatch.id;
        }
      }

      return {
        ...q,
        questionIndex: idx + 1,
        uiQuestionType: targetType,
        displayPromptSide,
        prompt: promptText,
        expectedAnswer: expectedAns,
        _backendExpectedAnswer: backendExpected,
        _flippedSide: Boolean(shouldFlip),
        options,
        presentedAnswer,
        _presentedCardId: presentedCardId,
      };
    });

    const matchingItems = built.filter((item) => item.uiQuestionType === 'MATCHING');
    const pool = shuffleCopy(matchingItems.map((m) => m.expectedAnswer));

    return { built, pool };
  }, []);

  const loadTest = useCallback(
    async (overrideConfig) => {
      const activeCfg = overrideConfig || config;
      setLoading(true);
      setError('');
      setResult(null);
      setResponses({});
      setSkippedIndices({});
      setActiveMatchSlotIndex(null);
      setElapsedSeconds(0);

      try {
        let targetSetId = id ? Number(id) : null;
        let detail = setDetail;

        if (!detail || (targetSetId && detail.id !== targetSetId)) {
          const setRes = shareToken
            ? await flashcardApi.getSetByShareToken(shareToken)
            : await flashcardApi.getSetById(targetSetId, queryToken);
          detail = setRes.data;
          setSetDetail(detail);
          targetSetId = detail.id;
          setResolvedSetId(targetSetId);

          const totalSetCards = detail?.cards?.length || 20;
          const initialCount = Math.min(20, Math.max(1, totalSetCards));
          if (!overrideConfig) {
            const clampedCfg = { ...activeCfg, questionCount: initialCount };
            setConfig(clampedCfg);
            setDraftConfig(clampedCfg);
            activeCfg.questionCount = initialCount;
          }
        }

        const effectiveToken = queryToken || (shareToken ? detail?.shareToken : undefined);
        const backendPromptSide = activeCfg.answerWith === 'DEFINITION' ? 'TERM' : 'DEFINITION';
        const backendTypes = activeCfg.enabledTypes
          .map((t) => (t === 'MATCHING' ? 'MULTIPLE_CHOICE' : t))
          .filter((v, i, arr) => arr.indexOf(v) === i);

        const safeCount = Math.min(
          Math.max(1, Number(activeCfg.questionCount) || 1),
          Math.max(1, detail?.cards?.length || 50)
        );

        const res = await assessmentApi.generateTest({
          setId: targetSetId,
          mode: 'TEST',
          questionCount: safeCount,
          questionTypes: backendTypes.length > 0 ? backendTypes : ['MULTIPLE_CHOICE'],
          promptSide: backendPromptSide,
          starredOnly: Boolean(activeCfg.starredOnly && starredCardsCount > 0),
          shareToken: effectiveToken,
        });

        const rawQs = res.data?.questions || [];
        const { built, pool } = generateClientQuestions(rawQs, detail?.cards || [], activeCfg);
        setQuestions(built);
        setMatchingPoolAnswers(pool);

        if (isAuthenticated && targetSetId) {
          assessmentApi
            .getAttemptHistory(targetSetId, { limit: 5, shareToken: effectiveToken })
            .then((h) => setHistory(h.data || []))
            .catch(() => {});
        }
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Không thể tạo bài kiểm tra.'));
      } finally {
        setLoading(false);
      }
    },
    [id, shareToken, queryToken, isAuthenticated, config, setDetail, generateClientQuestions]
  );

  useEffect(() => {
    loadTest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, shareToken, queryToken]);

  useEffect(() => {
    if (loading || result || error || setupModalOpen || questions.length === 0) {
      clearInterval(timerRef.current);
      return;
    }
    timerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [loading, result, error, setupModalOpen, questions.length]);

  const answeredCount = useMemo(
    () =>
      questions.filter((q) => {
        const val = responses[q.questionIndex];
        return val !== undefined && val !== null && String(val).trim() !== '';
      }).length,
    [questions, responses]
  );

  // Sync live progress & final graded result to Study with Friends session
  useEffect(() => {
    if (loading || !friends.isFriendsMode) return;
    if (result) {
      const missedIds = (result.results || [])
        .filter((r) => !r.correct && r.cardId != null)
        .map((r) => r.cardId);
      const knownIds = (result.results || [])
        .filter((r) => r.correct && r.cardId != null)
        .map((r) => r.cardId);
      friends.reportProgress({
        progressPct: 100,
        status: 'completed',
        accuracyPct: Math.round(Number(result.scorePercent || 0)),
        missedCardIds: missedIds,
        knownCardIds: knownIds,
      });
      return;
    }
    if (questions.length === 0) return;
    const pct = Math.min(99, Math.round((answeredCount / questions.length) * 100));
    friends.reportProgress({
      progressPct: pct,
      status: 'studying',
    });
  }, [loading, friends.isFriendsMode, result, questions.length, answeredCount, friends.reportProgress]);

  const scrollToQuestion = (qIndex) => {
    const el = document.getElementById(`test-q-${qIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleAnswerChange = (questionIndex, value, autoScrollNext = false) => {
    setSkippedIndices((prev) => ({ ...prev, [questionIndex]: false }));
    setResponses((prev) => ({ ...prev, [questionIndex]: value }));
    if (autoScrollNext && questionIndex < questions.length) {
      setTimeout(() => scrollToQuestion(questionIndex + 1), 220);
    }
  };

  const handleDontKnowQuestion = (questionIndex) => {
    setResponses((prev) => {
      const next = { ...prev };
      delete next[questionIndex];
      return next;
    });
    setSkippedIndices((prev) => ({ ...prev, [questionIndex]: true }));
    if (questionIndex < questions.length) {
      setTimeout(() => scrollToQuestion(questionIndex + 1), 160);
    }
  };

  const handleStartFromModal = () => {
    const clampedCount = Math.min(maxCards, Math.max(1, Number(draftConfig.questionCount) || 1));
    const nextCfg = {
      ...draftConfig,
      questionCount: clampedCount,
    };
    setConfig(nextCfg);
    setDraftConfig(nextCfg);
    setSetupModalOpen(false);
    setSetupModalMode('OPTIONS');
    loadTest(nextCfg);
  };

  const toggleDraftType = (type) => {
    setDraftConfig((prev) => {
      if (prev.enabledTypes.includes(type)) {
        if (prev.enabledTypes.length <= 1) return prev;
        return { ...prev, enabledTypes: prev.enabledTypes.filter((t) => t !== type) };
      }
      return { ...prev, enabledTypes: [...prev.enabledTypes, type] };
    });
  };

  const toggleDraftAnswerSide = (side) => {
    setDraftConfig((prev) => {
      const hasTerm = prev.answerWith === 'TERM' || prev.answerWith === 'BOTH';
      const hasDef = prev.answerWith === 'DEFINITION' || prev.answerWith === 'BOTH';
      let nextTerm = side === 'TERM' ? !hasTerm : hasTerm;
      let nextDef = side === 'DEFINITION' ? !hasDef : hasDef;
      if (!nextTerm && !nextDef) return prev; // Keep at least one enabled
      const nextAnswerWith =
        nextTerm && nextDef ? 'BOTH' : nextTerm ? 'TERM' : 'DEFINITION';
      return { ...prev, answerWith: nextAnswerWith };
    });
  };

  const executeSubmitTest = async () => {
    if (!resolvedSetId || questions.length === 0) return;
    setSkipWarningOpen(false);

    const backendPromptSide = config.answerWith === 'DEFINITION' ? 'TERM' : 'DEFINITION';

    // Build local graded summary (also used for Guest or to preserve exact flipped/matching prompts)
    const gradedItems = questions.map((q) => {
      const rawAns = responses[q.questionIndex] ?? '';
      let isCorrect = false;
      if (q.uiQuestionType === 'TRUE_FALSE') {
        const pairMatches = normalizeBasic(q.presentedAnswer) === normalizeBasic(q.expectedAnswer);
        isCorrect =
          (rawAns === 'true' && pairMatches) || (rawAns === 'false' && !pairMatches);
      } else {
        isCorrect = checkAnswerMatch(rawAns, q.expectedAnswer, q.uiQuestionType, config);
      }
      return {
        cardId: q.cardId,
        questionIndex: q.questionIndex,
        questionType: q.uiQuestionType,
        displayPromptSide: q.displayPromptSide,
        options: q.options || [],
        prompt: q.prompt,
        presentedAnswer: q.presentedAnswer,
        realExpectedAnswer: q.expectedAnswer,
        tfPairMatches:
          q.uiQuestionType === 'TRUE_FALSE'
            ? normalizeBasic(q.presentedAnswer) === normalizeBasic(q.expectedAnswer)
            : undefined,
        skipped: String(rawAns).trim() === '',
        explicitDontKnow: Boolean(skippedIndices[q.questionIndex]),
        userAnswer:
          q.uiQuestionType === 'TRUE_FALSE'
            ? rawAns === 'true'
              ? 'Đúng'
              : rawAns === 'false'
              ? 'Sai'
              : ''
            : rawAns,
        correctAnswer:
          q.uiQuestionType === 'TRUE_FALSE'
            ? normalizeBasic(q.presentedAnswer) === normalizeBasic(q.expectedAnswer)
              ? 'Đúng'
              : 'Sai'
            : q.expectedAnswer,
        correct: isCorrect,
        _backendPayload: {
          cardId: q.cardId,
          questionType: q.uiQuestionType === 'MATCHING' ? 'WRITTEN' : q.questionType,
          userAnswer: isCorrect ? q._backendExpectedAnswer : '__WRONG__',
          presentedAnswer:
            q.questionType === 'TRUE_FALSE' ? q._backendExpectedAnswer : undefined,
        },
      };
    });

    const correctCount = gradedItems.filter((i) => i.correct).length;
    const localResult = {
      totalQuestions: gradedItems.length,
      correctAnswers: correctCount,
      scorePercent:
        gradedItems.length > 0 ? Math.round((correctCount / gradedItems.length) * 100) : 0,
      durationSeconds: elapsedSeconds,
      results: gradedItems,
    };

    // Unlock Web Audio synchronously inside user gesture so submit & result chimes play loud & clear
    unlockAudio();

    setSubmitting(true);
    setError('');
    // Record exposure ONLY for cards the learner actually answered (not skipped)
    gradedItems.forEach((it) => {
      if (!it.skipped && it.cardId != null) {
        recordCardStudyExposure(user?.id, resolvedSetId, it.cardId, Boolean(it.correct));
      }
    });

    setSubmitOverlayKey((k) => k + 1);
    setShowSubmitOverlay(true);
    const chimeTimer = setTimeout(() => {
      try {
        playTestSubmitSound();
      } catch {
        // ignore audio errors
      }
    }, 820);

    const minOverlayDelay = new Promise((resolve) => setTimeout(resolve, 1750));

    try {
      const apiPromise = isAuthenticated
        ? (() => {
            const answersPayload = gradedItems.map((it) => {
              if (it._backendPayload.questionType === 'TRUE_FALSE') {
                return {
                  cardId: it.cardId,
                  questionType: 'TRUE_FALSE',
                  userAnswer: it.correct ? 'true' : 'false',
                  presentedAnswer: it._backendPayload.presentedAnswer,
                };
              }
              return {
                cardId: it.cardId,
                questionType: it.questionType === 'MATCHING' ? 'WRITTEN' : it.questionType,
                userAnswer: it.correct ? it._backendPayload.userAnswer : '',
              };
            });

            return assessmentApi
              .submitTest({
                setId: resolvedSetId,
                mode: 'TEST',
                promptSide: backendPromptSide,
                durationSeconds: elapsedSeconds,
                shareToken: queryToken || (shareToken ? setDetail?.shareToken : undefined),
                answers: answersPayload,
              })
              .then((res) => {
                if (!friends.isFriendsMode && isAuthenticated && resolvedSetId) {
                  flashcardApi
                    .saveResumeState(
                      resolvedSetId,
                      {
                        studyMode: 'TEST',
                        resumeStateJson: {
                          lastTestScorePercent: Math.round(Number(localResult.scorePercent || 0)),
                          lastTestCompletedAt: new Date().toISOString(),
                        },
                      },
                      queryToken || (shareToken ? setDetail?.shareToken : undefined)
                    )
                    .catch(() => {});
                }
                return res;
              })
              .catch(() => {});
          })()
        : Promise.resolve();

      await Promise.all([apiPromise, minOverlayDelay]);
    } finally {
      clearTimeout(chimeTimer);
      setShowSubmitOverlay(false);
      setSubmitting(false);
      setResult(localResult);
      setQuestionListOpen(true);
      try {
        playTestResultSound(localResult.scorePercent);
      } catch {
        // ignore audio errors
      }
      window.scrollTo(0, 0);
      requestAnimationFrame(() => window.scrollTo(0, 0));
    }
  };

  const handleRetestMissedTerms = () => {
    if (!result) return;
    const missedIndices = new Set(
      (result.results || []).filter((r) => !r.correct).map((r) => r.questionIndex)
    );
    const missedQuestions = questions
      .filter((q) => missedIndices.has(q.questionIndex))
      .map((q, idx) => ({ ...q, questionIndex: idx + 1 }));
    if (missedQuestions.length === 0) {
      loadTest(config);
      return;
    }
    const matchingItems = missedQuestions.filter((item) => item.uiQuestionType === 'MATCHING');
    setQuestions(missedQuestions);
    setMatchingPoolAnswers(shuffleCopy(matchingItems.map((m) => m.expectedAnswer)));
    setResponses({});
    setSkippedIndices({});
    setActiveMatchSlotIndex(null);
    setElapsedSeconds(0);
    setResult(null);
    setQuestionListOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestSubmitTest = () => {
    if (!resolvedSetId || questions.length === 0) return;
    if (answeredCount < questions.length) {
      setSkipWarningOpen(true);
      return;
    }
    executeSubmitTest();
  };

  const handleReviewSkippedQuestions = () => {
    setSkipWarningOpen(false);
    const firstUnanswered = questions.find((q) => {
      const val = responses[q.questionIndex];
      return val === undefined || val === null || String(val).trim() === '';
    });
    if (firstUnanswered) {
      setTimeout(() => scrollToQuestion(firstUnanswered.questionIndex), 100);
    }
  };

  // Group questions by type for the Left Question List & Print View
  const groupedByType = useMemo(() => {
    const groups = [];
    for (const type of QUESTION_TYPE_ORDER) {
      const items = questions.filter((q) => q.uiQuestionType === type);
      if (items.length > 0) {
        groups.push({
          type,
          label: QUESTION_TYPE_LABELS[type],
          items,
        });
      }
    }
    return groups;
  }, [questions]);

  const matchingQuestions = useMemo(
    () => questions.filter((q) => q.uiQuestionType === 'MATCHING'),
    [questions]
  );
  const nonMatchingQuestions = useMemo(
    () => questions.filter((q) => q.uiQuestionType !== 'MATCHING'),
    [questions]
  );

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A092D] text-[#282E3E] dark:text-white flex flex-col print:bg-white print:text-black">
      {/* =====================================================================
          STICKY HEADER (Blends seamlessly with white page, no bottom border)
         ===================================================================== */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#0A092D] print:hidden">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center gap-3">
          {/* Left: Shared Quizlet-style Mode Pill Dropdown */}
          <StudyModeDropdown
            currentMode="test"
            onSelectMode={(item) => {
              if (
                item.key === 'flashcards' ||
                item.key === 'learn' ||
                item.key === 'blocks' ||
                item.key === 'blast' ||
                item.key === 'match' ||
                item.key === 'gems'
              ) {
                navigate(buildModeUrl(item.key));
              }
            }}
          />

          {/* Center: Counter + Set Title (Includes "11 / 20 · 55%" on Results screen) */}
          <div className="justify-self-center text-center min-w-0 w-full px-2">
            <div className="text-sm font-extrabold text-[#282E3E] dark:text-white tabular-nums">
              {result
                ? `${result.correctAnswers} / ${result.totalQuestions} · ${Math.round(
                    Number(result.scorePercent || 0)
                  )}%`
                : `${answeredCount} / ${questions.length}`}
            </div>
            <div className="mt-[1px] text-sm font-bold text-[#586380] dark:text-[#A8B1D1] truncate max-w-[200px] sm:max-w-[380px] mx-auto">
              {setDetail?.title || 'Đang tải...'}
            </div>
          </div>

          {/* Right: Dynamic actions (Print/Options during test; swaps on scroll during Results — Images 2–5) */}
          <div className="flex items-center justify-end justify-self-end gap-2">
            {result ? (
              resultScrolledPastHero ? (
                <>
                  {result.totalQuestions - result.correctAnswers > 0 && (
                    <button
                      type="button"
                      onClick={handleRetestMissedTerms}
                      className="hidden sm:inline-flex items-center h-9 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer whitespace-nowrap"
                    >
                      Kiểm tra lại câu sai
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDraftConfig(config);
                      setSetupModalMode('OPTIONS');
                      setSetupModalOpen(true);
                    }}
                    className="hidden sm:inline-flex items-center h-9 px-4 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-[13px] font-bold text-white transition shadow-xs cursor-pointer whitespace-nowrap"
                  >
                    Làm bài kiểm tra mới
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hidden sm:inline-flex items-center h-[38px] px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                >
                  In bài kiểm tra
                </button>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="hidden sm:inline-flex items-center h-[38px] px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                >
                  In bài kiểm tra
                </button>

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
                    onClick={() => {
                      setDraftConfig(config);
                      setSetupModalMode('OPTIONS');
                      setSetupModalOpen(true);
                    }}
                    className="p-2 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                    title="Tùy chọn"
                  >
                    <TestGearIcon className="w-[22px] h-[22px]" />
                  </button>
                )}
              </>
            )}

            <Link
              to={backUrl}
              className="p-2 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </Link>
          </div>
        </div>

        {/* Thin royal-blue progress line along bottom of header (animates smoothly on Results too!) */}
        {questions.length > 0 && (result || answeredCount > 0) && (
          <div className="h-[2px] w-full bg-[#EDEFF4]/60 dark:bg-[#2E3856]/40">
            <div
              className="h-full bg-[#4255FF] transition-all duration-300 ease-out"
              style={{
                width: result
                  ? `${Math.min(100, Math.round(Number(result.scorePercent || 0) * animatedResultRatio))}%`
                  : `${Math.min(100, (answeredCount / questions.length) * 100)}%`,
              }}
            />
          </div>
        )}
      </header>

      {/* =====================================================================
          INTERACTIVE WEB TEST BODY (Hidden during Print)
         ===================================================================== */}
      <div className="relative flex-1 flex print:hidden">
        {/* Floating Left Question List Button when collapsed (Active Test & Results, matched reference) */}
        {!loading && !error && (questions.length > 0 || result) && !questionListOpen && (
          <button
            type="button"
            onClick={() => setQuestionListOpen(true)}
            className="hidden lg:flex fixed left-6 top-24 z-20 w-11 h-11 rounded-full bg-white dark:bg-[#202140] border border-[#D9DDE8] dark:border-[#2E3856] shadow-xs items-center justify-center text-[#939BB4] dark:text-[#A8B1D1] hover:bg-[#EDEFF4]/60 transition cursor-pointer"
            title="Hiện danh sách câu hỏi"
          >
            <svg viewBox="0 0 24 24" fill="none" className="w-[22px] h-[22px]" aria-hidden="true">
              <circle cx="5" cy="7" r="1.5" fill="currentColor" />
              <circle cx="5" cy="12" r="1.5" fill="currentColor" />
              <circle cx="5" cy="17" r="1.5" fill="currentColor" />
              <path
                d="M9.5 7H19.5M9.5 12H19.5M9.5 17H19.5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}

        {/* Sliding Left Question List Drawer (Active Test & Graded Results with ✓ / ✕) */}
        {!loading && !error && (questions.length > 0 || result) && (
          <aside
            className={`hidden lg:block fixed left-0 top-16 bottom-0 z-20 bg-white dark:bg-[#0A092D] overflow-y-auto no-scrollbar transition-all duration-300 ease-out ${
              questionListOpen
                ? 'w-[220px] opacity-100 translate-x-0 px-6 py-7'
                : 'w-0 opacity-0 -translate-x-6 pointer-events-none px-0 py-7'
            }`}
          >
            <button
              type="button"
              onClick={() => setQuestionListOpen(false)}
              className="inline-flex items-center gap-2 text-[13px] font-bold text-[#939BB4] hover:text-[#282E3E] dark:hover:text-white transition mb-6 whitespace-nowrap cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Ẩn danh sách câu hỏi</span>
            </button>

            {result ? (
              <div className="flex flex-col w-full space-y-0.5">
                {(result.results || []).map((item, idx) => (
                  <button
                    key={`${item.cardId}-${idx}`}
                    type="button"
                    onClick={() => {
                      const el = document.getElementById(`test-result-q-${item.questionIndex}`);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="w-[calc(100%+10px)] -ml-2.5 px-2.5 py-1.5 rounded-[4px] text-left text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors hover:bg-[#EDEFF4] dark:hover:bg-[#202140] flex items-center gap-2.5 cursor-pointer"
                  >
                    {item.correct ? (
                      <Check className="w-3.5 h-3.5 text-[#18AE79] shrink-0" strokeWidth={2.8} />
                    ) : (
                      <X className="w-3.5 h-3.5 text-[#D95B26] shrink-0" strokeWidth={2.8} />
                    )}
                    <span className="tabular-nums">{item.questionIndex}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="space-y-5">
                {groupedByType.map((group) => (
                  <div key={group.type} className="space-y-1.5">
                    <p className="text-[13.5px] font-bold text-[#4255FF] dark:text-[#8E9BFF] whitespace-nowrap">
                      {group.label}
                    </p>
                    <div className="flex flex-col w-full space-y-0.5">
                      {group.type === 'MATCHING' ? (
                        (() => {
                          const firstIdx = group.items[0].questionIndex;
                          const lastIdx = group.items[group.items.length - 1].questionIndex;
                          const allMatched = group.items.every(
                            (q) =>
                              responses[q.questionIndex] !== undefined &&
                              String(responses[q.questionIndex]).trim() !== ''
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => scrollToQuestion(firstIdx)}
                              className={`w-[calc(100%+10px)] -ml-2.5 px-2.5 py-1.5 rounded-[4px] text-left text-[13.5px] font-bold transition-colors hover:bg-[#EDEFF4] dark:hover:bg-[#202140] flex items-center justify-between cursor-pointer ${
                                allMatched
                                  ? 'text-[#282E3E] dark:text-white'
                                  : 'text-[#4255FF] dark:text-[#8E9BFF]'
                              }`}
                            >
                              <span className="tabular-nums">
                                {firstIdx === lastIdx ? `${firstIdx}` : `${firstIdx}-${lastIdx}`}
                              </span>
                              {allMatched && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#18AE79]" />
                              )}
                            </button>
                          );
                        })()
                      ) : (
                        group.items.map((q) => {
                          const isAnswered =
                            responses[q.questionIndex] !== undefined &&
                            String(responses[q.questionIndex]).trim() !== '';
                          return (
                            <button
                              key={q.questionIndex}
                              type="button"
                              onClick={() => scrollToQuestion(q.questionIndex)}
                              className={`w-[calc(100%+10px)] -ml-2.5 px-2.5 py-1.5 rounded-[4px] text-left text-[13.5px] font-bold transition-colors hover:bg-[#EDEFF4] dark:hover:bg-[#202140] flex items-center justify-between cursor-pointer ${
                                isAnswered
                                  ? 'text-[#282E3E] dark:text-white'
                                  : 'text-[#4255FF] dark:text-[#8E9BFF]'
                              }`}
                            >
                              <span>{q.questionIndex}</span>
                              {isAnswered && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#18AE79]" />
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}

        {/* Main Content Container: smoothly shifts slightly right when Question List opens! */}
        <main
          className={`flex-1 w-full transition-all duration-300 ease-out ${
            questionListOpen ? 'lg:pl-[175px]' : 'lg:pl-0'
          }`}
        >
          {/* Card width shrunk by another 6px per side (848 - 12 = 836px -> 804px card) */}
          <div className="max-w-[836px] w-full mx-auto px-4 py-8 space-y-7">
            {loading ? (
              <div className="bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-14 text-center shadow-[0_4px_24px_rgba(40,46,62,0.05)]">
                <Loader2 className="w-8 h-8 animate-spin text-[#4255FF] mx-auto" />
                <p className="mt-3 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  Đang chuẩn bị đề kiểm tra...
                </p>
              </div>
            ) : error ? (
              <div className="bg-white dark:bg-[#202140] rounded-2xl border border-rose-200 dark:border-rose-800 p-8 text-center">
                <p className="text-rose-600 dark:text-rose-400 font-bold">{error}</p>
                <button
                  type="button"
                  onClick={() => loadTest()}
                  className="mt-4 px-5 py-2.5 rounded-full bg-[#4255FF] text-white font-bold text-sm"
                >
                  Thử lại
                </button>
              </div>
            ) : result && friends.isFriendsMode ? (
              <StudyFriendsSummary
                friends={friends}
                modeKey="test"
                setTitle={setDetail?.title || ''}
                cards={setDetail?.cards || []}
                yourAccuracy={Math.round(Number(result.scorePercent || 0))}
                yourMissedCardIds={(result.results || [])
                  .filter((r) => !r.correct && r.cardId != null)
                  .map((r) => r.cardId)}
                onStudyAgain={() => loadTest()}
                onClose={() => navigate(backUrl)}
              />
            ) : result ? (
              /* ===============================================================
                 GRADED RESULT SCREEN (Matches Images 1, 2, 3, 4)
                 =============================================================== */
              (() => {
                const scorePct = Math.round(Number(result.scorePercent || 0));
                const displayedPct = Math.round(scorePct * animatedResultRatio);
                const incorrectCount = Math.max(0, result.totalQuestions - result.correctAnswers);
                const heroTitle =
                  scorePct >= 90
                    ? 'Xuất sắc! Bạn đã nắm vững kiến thức!'
                    : scorePct >= 70
                    ? 'Làm tốt lắm! Bạn đang tiến bộ rất nhanh!'
                    : scorePct >= 45
                    ? 'Đừng lo, bạn sẽ sớm làm tốt hơn thôi!'
                    : 'Hãy kiên nhẫn với bản thân và tiếp tục luyện tập nhé!';

                const donutRadius = 42;
                const donutCircumference = 2 * Math.PI * donutRadius;
                const totalRingSweep = donutCircumference * animatedResultRatio;
                const correctArc = (scorePct / 100) * donutCircumference * animatedResultRatio;

                return (
                  <div className="pb-16">
                    {/* Top Summary Hero */}
                    <div className="pt-2">
                      <h1 className="text-[28px] sm:text-[32px] font-extrabold text-[#282E3E] dark:text-white tracking-[-0.02em] mb-7">
                        {heroTitle}
                      </h1>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                        {/* Left: Time + Animated Donut Chart + Correct/Incorrect Pills */}
                        <div className="md:col-span-6">
                          <p className="text-[15.5px] font-bold text-[#586380] dark:text-[#A8B1D1] mb-5">
                            Thời gian của bạn: {formatResultDuration(result.durationSeconds)}
                          </p>

                          <div className="flex items-center gap-7">
                            {/* Dual-color Animated Donut Chart */}
                            <div className="relative w-[104px] h-[104px] shrink-0">
                              <svg viewBox="0 0 104 104" className="w-full h-full -rotate-90">
                                <circle
                                  cx="52"
                                  cy="52"
                                  r={donutRadius}
                                  fill="none"
                                  stroke="#EDEFF4"
                                  strokeWidth="12"
                                />
                                {/* Orange Incorrect Ring Sweep */}
                                <circle
                                  cx="52"
                                  cy="52"
                                  r={donutRadius}
                                  fill="none"
                                  stroke="#FF9838"
                                  strokeWidth="12"
                                  strokeDasharray={`${totalRingSweep} ${donutCircumference}`}
                                />
                                {/* Mint-Green Correct Arc Sweep */}
                                {scorePct > 0 && (
                                  <circle
                                    cx="52"
                                    cy="52"
                                    r={donutRadius}
                                    fill="none"
                                    stroke="#4CE0A8"
                                    strokeWidth="12"
                                    strokeDasharray={`${correctArc} ${donutCircumference}`}
                                    strokeLinecap={scorePct === 100 ? 'butt' : 'round'}
                                  />
                                )}
                              </svg>
                              <div className="absolute inset-0 flex items-center justify-center">
                                <span className="text-[17px] font-bold text-[#586380] dark:text-white tabular-nums">
                                  {displayedPct}%
                                </span>
                              </div>
                            </div>

                            {/* Correct / Incorrect Counters */}
                            <div className="flex-1 max-w-[210px] space-y-3.5">
                              <div className="flex items-center justify-between gap-4">
                                <span className="text-[16px] font-bold text-[#18AE79]">Đúng</span>
                                <span className="min-w-[46px] px-3 py-0.5 rounded-full bg-[#E8FAF3] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-700/60 text-[15px] font-bold text-[#18AE79] text-center tabular-nums">
                                  {result.correctAnswers}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-4">
                                <span className="text-[16px] font-bold text-[#C85A17] dark:text-[#FF9838]">
                                  Sai
                                </span>
                                <span className="min-w-[46px] px-3 py-0.5 rounded-full bg-[#FFF2E8] dark:bg-orange-950/40 border border-[#FED7AA] dark:border-orange-700/60 text-[15px] font-bold text-[#C85A17] dark:text-[#FF9838] text-center tabular-nums">
                                  {incorrectCount}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right: Next steps 2 Action Cards (Refined font weights + slate-gray border hover) */}
                        <div className="md:col-span-6">
                          <p className="text-[15.5px] font-bold text-[#586380] dark:text-[#A8B1D1] mb-4">
                            Bước tiếp theo
                          </p>

                          <div className="space-y-3.5">
                            <Link
                              to={buildModeUrl('learn')}
                              className="w-full bg-white dark:bg-[#202140] rounded-xl border-2 border-[#EDEFF4] dark:border-[#2E3856] hover:border-[#939BB4] dark:hover:border-[#586380] shadow-[0_2px_12px_rgba(40,46,62,0.05)] px-5 py-4 flex items-center gap-4 transition-colors text-left"
                            >
                              <LearnModeIcon className="w-11 h-11 shrink-0" />
                              <div className="flex-1 min-w-0">
                                {incorrectCount > 0 && (
                                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FFEAD8] dark:bg-orange-950/50 text-[#282E3E] dark:text-[#FF9838] text-[12px] font-semibold mb-1.5">
                                    {incorrectCount} thuật ngữ bỏ lỡ
                                  </span>
                                )}
                                <p className="text-[15px] font-semibold text-[#4255FF] dark:text-[#8E9BFF] leading-[1.35]">
                                  Ôn tập thuật ngữ trong chế độ Học
                                </p>
                                <p className="text-[13.5px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-[1.45] mt-1">
                                  Luyện tập thêm các thuật ngữ bạn bỏ lỡ cho đến khi trả lời đúng.
                                </p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1] shrink-0" />
                            </Link>

                            <button
                              type="button"
                              onClick={() => {
                                setDraftConfig(config);
                                setSetupModalMode('OPTIONS');
                                setSetupModalOpen(true);
                              }}
                              className="w-full bg-white dark:bg-[#202140] rounded-xl border-2 border-[#EDEFF4] dark:border-[#2E3856] hover:border-[#939BB4] dark:hover:border-[#586380] shadow-[0_2px_12px_rgba(40,46,62,0.05)] px-5 py-4 flex items-center gap-4 transition-colors text-left cursor-pointer"
                            >
                              <TestModeIcon className="w-11 h-11 shrink-0" />
                              <div className="flex-1 min-w-0">
                                <p className="text-[15px] font-semibold text-[#4255FF] dark:text-[#8E9BFF] leading-[1.35]">
                                  Làm bài kiểm tra mới
                                </p>
                                <p className="text-[13.5px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-[1.45] mt-1">
                                  Thử thêm một bài kiểm tra khác để tăng sự tự tin của bạn.
                                </p>
                              </div>
                              <ChevronRight className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1] shrink-0" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Your answers Section — Shifted up 14px (mt-[26px] vs 40px) & exact Test card size */}
                    <div className="mt-[26px]">
                      <h2 className="text-[18px] font-bold text-[#586380] dark:text-[#A8B1D1] mb-5">
                        Câu trả lời của bạn
                      </h2>

                      <div className="space-y-7">
                        {(result.results || [])
                          .filter((it) => it.questionType !== 'MATCHING')
                          .map((item, idx) => {
                          const promptLabel =
                            item.displayPromptSide === 'TERM' ? 'Thuật ngữ' : 'Định nghĩa';
                          const lang =
                            item.displayPromptSide === 'TERM'
                              ? setDetail?.termLang
                              : setDetail?.defLang;
                          const isSkipped = Boolean(item.skipped || !item.userAnswer);

                          const feedbackLabel = item.correct
                            ? 'Làm tốt lắm!'
                            : isSkipped
                            ? 'Hãy thử lại câu này sau nhé!'
                            : 'Chưa chính xác, bạn vẫn đang học mà!';

                          const feedbackClass = item.correct
                            ? 'text-[#0B6E4F] dark:text-[#18AE79]'
                            : isSkipped
                            ? 'text-[#586380] dark:text-[#A8B1D1]'
                            : 'text-[#C85A17] dark:text-[#FF9838]';

                          const displayOptions =
                            item.questionType === 'TRUE_FALSE'
                              ? ['Đúng', 'Sai']
                              : item.options || [];

                          const oppositeLabel =
                            item.displayPromptSide === 'TERM' ? 'Định nghĩa' : 'Thuật ngữ';
                          const oppositeLang =
                            item.displayPromptSide === 'TERM'
                              ? setDetail?.defLang
                              : setDetail?.termLang;
                          const isTrueFalseItem =
                            item.questionType === 'TRUE_FALSE' && Boolean(item.presentedAnswer);
                          const showTfCorrectDefBox =
                            isTrueFalseItem &&
                            !isSkipped &&
                            item.tfPairMatches === false &&
                            Boolean(item.realExpectedAnswer);

                          return (
                            <div
                              key={`${item.cardId}-${idx}`}
                              id={`test-result-q-${item.questionIndex}`}
                              className="w-full bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_24px_0_rgba(40,46,62,0.08)] px-[22px] sm:px-[34px] pt-8 pb-[41px] flex flex-col justify-between min-h-[463px]"
                            >
                              {/* Top Header & Prompt: 2-Column Vertical Split (compacts to min-h-[135px] when showing Correct definition box so card height matches True cards!) */}
                              {isTrueFalseItem ? (
                                <div
                                  className={`grid grid-cols-1 sm:grid-cols-2 ${
                                    showTfCorrectDefBox ? 'min-h-[135px]' : 'min-h-[235px]'
                                  }`}
                                >
                                  <div className="sm:pr-7 sm:border-r-2 sm:border-[#EDEFF4] dark:sm:border-[#2E3856] flex flex-col">
                                    <div className="inline-flex items-center gap-2 text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                                      <span>{promptLabel}</span>
                                      <button
                                        type="button"
                                        onClick={() => speak(item.prompt, lang)}
                                        className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                                        title="Phát âm"
                                      >
                                        <Volume2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                    <p className="mt-6 text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                                      {item.prompt}
                                    </p>
                                  </div>

                                  <div className="pt-6 sm:pt-0 sm:pl-7 flex flex-col">
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="inline-flex items-center gap-2 text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                                        <span>{oppositeLabel}</span>
                                        <button
                                          type="button"
                                          onClick={() => speak(item.presentedAnswer, oppositeLang)}
                                          className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                                          title="Phát âm"
                                        >
                                          <Volume2 className="w-4 h-4" />
                                        </button>
                                      </div>

                                      <span className="text-[13px] font-bold text-[#939BB4] tabular-nums">
                                        {item.questionIndex} / {result.totalQuestions}
                                      </span>
                                    </div>
                                    <p className="mt-6 text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                                      {item.presentedAnswer}
                                    </p>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-6">
                                  <div className="flex items-center justify-between gap-4">
                                    <div className="inline-flex items-center gap-2 text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                                      <span>{promptLabel}</span>
                                      <button
                                        type="button"
                                        onClick={() => speak(item.prompt, lang)}
                                        className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                                        title="Phát âm"
                                      >
                                        <Volume2 className="w-4 h-4" />
                                      </button>
                                    </div>

                                    <span className="text-[13px] font-bold text-[#939BB4] tabular-nums">
                                      {item.questionIndex} / {result.totalQuestions}
                                    </span>
                                  </div>

                                  <h3 className="text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                                    {item.prompt}
                                  </h3>
                                </div>
                              )}

                              {/* Bottom Graded Answer Area */}
                              <div
                                className={
                                  showTfCorrectDefBox
                                    ? 'mt-5'
                                    : isTrueFalseItem
                                    ? 'mt-7'
                                    : 'mt-[82px]'
                                }
                              >
                                <p
                                  className={`text-[13.5px] font-bold ${
                                    showTfCorrectDefBox ? 'mb-4' : 'mb-[23px]'
                                  } ${feedbackClass}`}
                                >
                                  {feedbackLabel}
                                </p>

                                {displayOptions.length > 0 ? (
                                  <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-[23px]">
                                      {displayOptions.map((opt, optIdx) => {
                                        const isCorrectOpt =
                                          normalizeBasic(opt) ===
                                          normalizeBasic(item.correctAnswer);
                                        const isUserChoice =
                                          !isSkipped &&
                                          normalizeBasic(opt) === normalizeBasic(item.userAnswer);

                                        // Default unchosen distractor: thick 2px pale border (#EDEFF4) + muted text
                                        let boxStyle =
                                          'border-2 border-[#EDEFF4] dark:border-[#2E3856]/70 bg-white dark:bg-[#202140] text-[#939BB4] dark:text-[#646F90]';
                                        let iconEl = null;

                                        if (item.correct && isCorrectOpt) {
                                          // Correct: 2px solid green border + green check
                                          boxStyle =
                                            'border-2 border-[#18AE79] bg-white dark:bg-[#202140] text-[#586380] dark:text-white font-medium';
                                          iconEl = (
                                            <Check
                                              className="w-5 h-5 text-[#18AE79] shrink-0"
                                              strokeWidth={2.4}
                                            />
                                          );
                                        } else if (
                                          !item.correct &&
                                          !isSkipped &&
                                          isCorrectOpt &&
                                          !showTfCorrectDefBox
                                        ) {
                                          // Wrong -> Correct answer (MC, or True-paired TF): 2px dashed green border + green check
                                          boxStyle =
                                            'border-2 border-dashed border-[#18AE79] bg-white dark:bg-[#202140] text-[#586380] dark:text-white font-medium';
                                          iconEl = (
                                            <Check
                                              className="w-5 h-5 text-[#18AE79] shrink-0"
                                              strokeWidth={2.4}
                                            />
                                          );
                                        } else if (!item.correct && !isSkipped && isUserChoice) {
                                          // Wrong -> User's wrong choice: thick 2px pale peach-orange border (#FFC38B) + orange X
                                          boxStyle =
                                            'border-2 border-[#FFC38B] bg-white dark:bg-[#202140] text-[#586380] dark:text-white font-medium';
                                          iconEl = (
                                            <X
                                              className="w-5 h-5 text-[#C85A17] shrink-0"
                                              strokeWidth={2.4}
                                            />
                                          );
                                        } else if (!item.correct && isSkipped && isCorrectOpt) {
                                          // Skipped: 2px solid slate-gray border (#939BB4) + slate check
                                          boxStyle =
                                            'border-2 border-[#939BB4] bg-white dark:bg-[#202140] text-[#586380] dark:text-white font-medium';
                                          iconEl = (
                                            <Check
                                              className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] shrink-0"
                                              strokeWidth={2.4}
                                            />
                                          );
                                        }

                                        return (
                                          <div
                                            key={`${optIdx}-${opt}`}
                                            className={`px-5 py-4 rounded-lg text-left text-[14.5px] flex items-center gap-3 ${boxStyle}`}
                                          >
                                            {iconEl}
                                            <span className="break-words">{opt}</span>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    {/* Image 3: When a False-paired TRUE_FALSE was answered wrong, show full-width "Correct definition / Correct term" box */}
                                    {showTfCorrectDefBox && (
                                      <div className="mt-5">
                                        <p className="text-[13.5px] font-bold text-[#939BB4] dark:text-[#A8B1D1] mb-3">
                                          {item.displayPromptSide === 'TERM'
                                            ? 'Định nghĩa đúng'
                                            : 'Thuật ngữ đúng'}
                                        </p>
                                        <div className="px-5 py-4 rounded-lg border-2 border-[#18AE79] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-white text-[15.5px] flex items-center gap-3">
                                          <Check
                                            className="w-5 h-5 text-[#18AE79] shrink-0"
                                            strokeWidth={2.4}
                                          />
                                          <span className="break-words">
                                            {item.realExpectedAnswer}
                                          </span>
                                        </div>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  /* Written Graded Boxes (Matches Images 2, 3, 4: Wrong / Correct / Skipped) */
                                  <div>
                                    {item.correct ? (
                                      /* Image 3: Nice work! + Single solid green box */
                                      <div className="px-5 py-4 rounded-lg border-2 border-[#18AE79] bg-white dark:bg-[#202140] text-[#586380] dark:text-white text-[15px] font-medium flex items-center gap-3.5">
                                        <Check
                                          className="w-5 h-5 text-[#18AE79] shrink-0"
                                          strokeWidth={2.4}
                                        />
                                        <span className="break-words">{item.userAnswer}</span>
                                      </div>
                                    ) : isSkipped ? (
                                      /* Image 4: Give this one a try later! -> Slate box "Đã bỏ qua" + "Đáp án đúng" + Dashed green box */
                                      <>
                                        <div className="px-5 py-4 rounded-lg border-2 border-[#939BB4] bg-white dark:bg-[#202140] text-[#939BB4] dark:text-[#A8B1D1] text-[15px] font-normal flex items-center gap-3.5">
                                          <X
                                            className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] shrink-0"
                                            strokeWidth={2.4}
                                          />
                                          <span>Đã bỏ qua</span>
                                        </div>

                                        <p className="mt-5 mb-3 text-[13.5px] font-bold text-[#0B6E4F] dark:text-[#18AE79]">
                                          Đáp án đúng
                                        </p>

                                        <div className="px-5 py-4 rounded-lg border-2 border-dashed border-[#18AE79] bg-white dark:bg-[#202140] text-[#586380] dark:text-white text-[15px] font-medium flex items-center gap-3.5">
                                          <Check
                                            className="w-5 h-5 text-[#18AE79] shrink-0"
                                            strokeWidth={2.4}
                                          />
                                          <span className="break-words">{item.correctAnswer}</span>
                                        </div>
                                      </>
                                    ) : (
                                      /* Image 2: Wrong answer -> Orange wrong box + "Đáp án đúng" + Dashed green box */
                                      <>
                                        <div className="px-5 py-4 rounded-lg border-2 border-[#FFC38B] bg-white dark:bg-[#202140] text-[#586380] dark:text-white text-[15px] font-medium flex items-center gap-3.5">
                                          <X
                                            className="w-5 h-5 text-[#C85A17] shrink-0"
                                            strokeWidth={2.4}
                                          />
                                          <span className="break-words">{item.userAnswer}</span>
                                        </div>

                                        <p className="mt-5 mb-3 text-[13.5px] font-bold text-[#0B6E4F] dark:text-[#18AE79]">
                                          Đáp án đúng
                                        </p>

                                        <div className="px-5 py-4 rounded-lg border-2 border-dashed border-[#18AE79] bg-white dark:bg-[#202140] text-[#586380] dark:text-white text-[15px] font-medium flex items-center gap-3.5">
                                          <Check
                                            className="w-5 h-5 text-[#18AE79] shrink-0"
                                            strokeWidth={2.4}
                                          />
                                          <span className="break-words">{item.correctAnswer}</span>
                                        </div>
                                      </>
                                    )}
                                  </div>
                                )}

                                {item.questionType === 'MULTIPLE_CHOICE' && (
                                  <p className="pt-[19px] text-center text-[13.5px] font-bold text-[#C8CDD9] dark:text-[#4B5578] select-none">
                                    Chưa biết?
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {/* Grouped Matching Results Card (Matches Images 3, 4, 5) */}
                        {(() => {
                          const gradedMatching = (result.results || []).filter(
                            (it) => it.questionType === 'MATCHING'
                          );
                          if (gradedMatching.length === 0) return null;
                          const firstM = gradedMatching[0];
                          const lastM = gradedMatching[gradedMatching.length - 1];
                          const isFixedTerm = firstM.displayPromptSide !== 'DEFINITION';

                          return (
                            <div className="w-full bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_24px_0_rgba(40,46,62,0.08)] px-[22px] sm:px-[34px] pt-8 pb-8">
                              <div className="flex items-center justify-between gap-4">
                                <span className="text-[13.5px] font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                                  Câu hỏi ghép thẻ
                                </span>
                                <span className="text-[13px] font-bold text-[#939BB4] tabular-nums">
                                  {firstM.questionIndex}-{lastM.questionIndex} /{' '}
                                  {result.totalQuestions}
                                </span>
                              </div>

                              <h3 className="mt-[18px] pb-6 border-b border-[#EDEFF4] dark:border-[#2E3856] text-[15px] sm:text-[15.5px] font-bold text-[#282E3E] dark:text-white tracking-[-0.005em] leading-[1.45]">
                                {isFixedTerm
                                  ? 'Nhấp vào một định nghĩa để ghép với thuật ngữ'
                                  : 'Nhấp vào một thuật ngữ để ghép với định nghĩa'}
                              </h3>

                              <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
                                {gradedMatching.map((mItem) => {
                                  const isSkipped = Boolean(mItem.skipped || !mItem.userAnswer);
                                  return (
                                    <div
                                      key={`match-res-${mItem.questionIndex}`}
                                      id={`test-result-q-${mItem.questionIndex}`}
                                      className="py-[38px] first:pt-[40px] last:pb-2"
                                    >
                                      <p className="text-[16px] font-normal text-[#282E3E] dark:text-white mb-4 break-words">
                                        {mItem.prompt}
                                      </p>

                                      {mItem.correct ? (
                                        /* Image 5: Nice work! + Single full-width green box */
                                        <>
                                          <p className="text-[14px] font-bold text-[#23B26D] mb-4">
                                            Làm tốt lắm!
                                          </p>
                                          <div className="px-5 py-4 rounded-lg border-2 border-[#18AE79] bg-white dark:bg-[#202140] flex items-center gap-3.5 text-[14.5px] text-[#586380] dark:text-white leading-[1.5]">
                                            <Check
                                              className="w-5 h-5 text-[#18AE79] shrink-0"
                                              strokeWidth={2.4}
                                            />
                                            <span className="break-words">
                                              {mItem.correctAnswer}
                                            </span>
                                          </div>
                                        </>
                                      ) : isSkipped ? (
                                        /* Image 4: Give this one a try later! + Single full-width slate-gray box */
                                        <>
                                          <p className="text-[14px] font-bold text-[#939BB4] dark:text-[#A8B1D1] mb-4">
                                            Hãy thử lại câu này sau nhé!
                                          </p>
                                          <div className="px-5 py-4 rounded-lg border-2 border-[#939BB4] bg-white dark:bg-[#202140] flex items-center gap-3.5 text-[14.5px] text-[#586380] dark:text-white leading-[1.5]">
                                            <Check
                                              className="w-5 h-5 text-[#586380] dark:text-[#A8B1D1] shrink-0"
                                              strokeWidth={2.4}
                                            />
                                            <span className="break-words">
                                              {mItem.correctAnswer}
                                            </span>
                                          </div>
                                        </>
                                      ) : (
                                        /* Image 3: No sweat, you're still learning! + 2 side-by-side boxes (orange wrong left, green correct right) */
                                        <>
                                          <p className="text-[14px] font-bold text-[#C85A17] dark:text-[#FF9838] mb-4">
                                            Không sao, bạn vẫn đang học mà!
                                          </p>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-start">
                                            <div className="px-5 py-4 rounded-lg border-2 border-[#FFC38B] bg-white dark:bg-[#202140] flex items-center gap-3.5 text-[14.5px] text-[#586380] dark:text-white leading-[1.5]">
                                              <X
                                                className="w-5 h-5 text-[#C85A17] shrink-0"
                                                strokeWidth={2.4}
                                              />
                                              <span className="break-words">
                                                {mItem.userAnswer}
                                              </span>
                                            </div>

                                            <div className="px-5 py-4 rounded-lg border-2 border-[#18AE79] bg-white dark:bg-[#202140] flex items-center gap-3.5 text-[14.5px] text-[#586380] dark:text-white leading-[1.5]">
                                              <Check
                                                className="w-5 h-5 text-[#18AE79] shrink-0"
                                                strokeWidth={2.4}
                                              />
                                              <span className="break-words">
                                                {mItem.correctAnswer}
                                              </span>
                                            </div>
                                          </div>
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              /* ===============================================================
                 ACTIVE TEST SHEET (Screenshots 2, 3, 4 & Submit Footer)
                 =============================================================== */
              <div className="space-y-7 pb-[25px]">
                {nonMatchingQuestions.map((q) => {
                  const promptLabel =
                    q.displayPromptSide === 'DEFINITION' ? 'Định nghĩa' : 'Thuật ngữ';
                  const lang =
                    q.displayPromptSide === 'DEFINITION'
                      ? setDetail?.defLang
                      : setDetail?.termLang;
                  const oppositeLabel =
                    q.displayPromptSide === 'DEFINITION' ? 'Thuật ngữ' : 'Định nghĩa';
                  const oppositeLang =
                    q.displayPromptSide === 'DEFINITION'
                      ? setDetail?.termLang
                      : setDetail?.defLang;
                  const currentVal = responses[q.questionIndex] || '';
                  const isSkipped = Boolean(skippedIndices[q.questionIndex]);

                  const allSetCards = setDetail?.cards || [];
                  const promptIsDef = q.displayPromptSide === 'DEFINITION';
                  const matchedCard = allSetCards.find(
                    (c) => String(c.id) === String(q.cardId)
                  );
                  const cardMedia = parseCardMedia(
                    matchedCard || {
                      term: promptIsDef ? q.expectedAnswer : q.prompt,
                      definition: promptIsDef ? q.prompt : q.expectedAnswer,
                      imageUrl: q.imageUrl,
                    }
                  );
                  const rawPromptImageUrl = promptIsDef
                    ? cardMedia.defImageUrl
                    : cardMedia.termImageUrl;
                  const promptHasText = promptIsDef
                    ? cardMedia.hasDefText
                    : cardMedia.hasTermText;
                  const promptImageUrl =
                    q.uiQuestionType === 'WRITTEN' && promptHasText ? '' : rawPromptImageUrl;
                  const promptText = promptIsDef
                    ? cardMedia.hasDefText
                      ? cardMedia.defText
                      : promptImageUrl
                      ? ''
                      : q.prompt
                    : cardMedia.hasTermText
                    ? cardMedia.termText
                    : promptImageUrl
                    ? ''
                    : q.prompt;
                  const canSpeakPrompt =
                    promptHasText && !isFormulaFace(promptText, lang);

                  const resolveOptionMedia = (optRaw) => {
                    const normOpt = (optRaw || '').trim().toLowerCase();
                    const optCard = allSetCards.find((c) => {
                      const m = parseCardMedia(c);
                      const ansRaw = promptIsDef ? c.term : c.definition;
                      const ansClean = promptIsDef ? m.termText : m.defText;
                      return (
                        (ansRaw || '').trim().toLowerCase() === normOpt ||
                        (ansClean || '').trim().toLowerCase() === normOpt
                      );
                    });
                    if (!optCard) {
                      return {
                        text: optRaw,
                        imageUrl: '',
                        hasText: Boolean((optRaw || '').trim()),
                      };
                    }
                    const m = parseCardMedia(optCard);
                    const img = promptIsDef ? m.termImageUrl : m.defImageUrl;
                    const hasTxt = promptIsDef ? m.hasTermText : m.hasDefText;
                    const txt = promptIsDef
                      ? hasTxt
                        ? m.termText
                        : img
                        ? ''
                        : optRaw
                      : hasTxt
                      ? m.defText
                      : img
                      ? ''
                      : optRaw;
                    return { text: txt, imageUrl: img, hasText: hasTxt };
                  };

                  return (
                    <div
                      key={q.questionIndex}
                      id={`test-q-${q.questionIndex}`}
                      className={`w-full bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_24px_0_rgba(40,46,62,0.08)] px-[22px] sm:px-[34px] pt-8 ${
                        q.uiQuestionType === 'MULTIPLE_CHOICE'
                          ? 'pb-0'
                          : q.uiQuestionType === 'TRUE_FALSE'
                          ? 'pb-[31px]'
                          : q.uiQuestionType === 'WRITTEN'
                          ? 'pb-[34px]'
                          : 'pb-[41px]'
                      } flex flex-col justify-between min-h-[463px]`}
                    >
                      {/* Top Header & Prompt: 2-Column Split with Tall Center Divider (+20px: min-h-[235px]) for TRUE_FALSE */}
                      {q.uiQuestionType === 'TRUE_FALSE' ? (() => {
                        const oppCard = allSetCards.find(
                          (c) => String(c.id) === String(q._presentedCardId)
                        );
                        const oppMedia = oppCard
                          ? (() => {
                              const m = parseCardMedia(oppCard);
                              const img = promptIsDef ? m.termImageUrl : m.defImageUrl;
                              const hasTxt = promptIsDef ? m.hasTermText : m.hasDefText;
                              const txt = promptIsDef
                                ? hasTxt
                                  ? m.termText
                                  : img
                                  ? ''
                                  : q.presentedAnswer
                                : hasTxt
                                ? m.defText
                                : img
                                ? ''
                                : q.presentedAnswer;
                              return { text: txt, imageUrl: img, hasText: hasTxt };
                            })()
                          : resolveOptionMedia(q.presentedAnswer);
                        const canSpeakOpp = oppMedia.hasText && !isFormulaFace(oppMedia.text, oppositeLang);
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 min-h-[235px]">
                            <div className="sm:pr-7 sm:border-r-2 sm:border-[#EDEFF4] dark:sm:border-[#2E3856] flex flex-col">
                              <div className="inline-flex items-center gap-2 text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                                <span>{promptLabel}</span>
                                {canSpeakPrompt && (
                                  <button
                                    type="button"
                                    onClick={() => speak(promptText, lang)}
                                    className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                                    title="Phát âm"
                                  >
                                    <Volume2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>

                              {promptImageUrl && !promptHasText ? (
                                <div className="flex-1 flex items-center justify-center py-4">
                                  <img
                                    src={promptImageUrl}
                                    alt="Hình minh họa"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openImageZoom(promptImageUrl, 'Hình minh họa', e.currentTarget);
                                    }}
                                    title="Nhấn để phóng to ảnh"
                                    className="w-[116px] h-[116px] rounded-[10px] object-cover cursor-zoom-in select-none"
                                  />
                                </div>
                              ) : promptImageUrl && promptHasText ? (
                                <div className="mt-6 flex items-start justify-between gap-4">
                                  <p className="text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words flex-1 min-w-0">
                                    {promptText}
                                  </p>
                                  <img
                                    src={promptImageUrl}
                                    alt={promptText}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openImageZoom(promptImageUrl, promptText, e.currentTarget);
                                    }}
                                    title="Nhấn để phóng to ảnh"
                                    className="w-[112px] h-[112px] rounded-[10px] object-cover shrink-0 mt-3 cursor-zoom-in select-none"
                                  />
                                </div>
                              ) : (
                                <p className="mt-6 text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                                  {promptText}
                                </p>
                              )}
                            </div>

                            <div className="pt-6 sm:pt-0 sm:pl-7 flex flex-col">
                              <div className="flex items-center justify-between gap-3">
                                <div className="inline-flex items-center gap-2 text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                                  <span>{oppositeLabel}</span>
                                  {canSpeakOpp && (
                                    <button
                                      type="button"
                                      onClick={() => speak(oppMedia.text, oppositeLang)}
                                      className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                                      title="Phát âm"
                                    >
                                      <Volume2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>

                                <span className="text-[15px] font-medium text-[#939BB4] tabular-nums">
                                  {q.questionIndex}/{questions.length}
                                </span>
                              </div>

                              {oppMedia.imageUrl && !oppMedia.hasText ? (
                                <div className="flex-1 flex items-center justify-center py-4">
                                  <img
                                    src={oppMedia.imageUrl}
                                    alt="Hình minh họa"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openImageZoom(oppMedia.imageUrl, 'Hình minh họa', e.currentTarget);
                                    }}
                                    title="Nhấn để phóng to ảnh"
                                    className="w-[116px] h-[116px] rounded-[10px] object-cover cursor-zoom-in select-none"
                                  />
                                </div>
                              ) : oppMedia.imageUrl && oppMedia.hasText ? (
                                <div className="mt-6 flex items-start justify-between gap-4">
                                  <p className="text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words flex-1 min-w-0">
                                    {oppMedia.text}
                                  </p>
                                  <img
                                    src={oppMedia.imageUrl}
                                    alt={oppMedia.text}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openImageZoom(oppMedia.imageUrl, oppMedia.text, e.currentTarget);
                                    }}
                                    title="Nhấn để phóng to ảnh"
                                    className="w-[112px] h-[112px] rounded-[10px] object-cover shrink-0 mt-3 cursor-zoom-in select-none"
                                  />
                                </div>
                              ) : (
                                <p className="mt-6 text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                                  {oppMedia.text || q.presentedAnswer}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })() : (
                        <div className={promptImageUrl ? 'space-y-[20px]' : 'space-y-6'}>
                          <div className="flex items-center justify-between gap-4">
                            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                              <span>{promptLabel}</span>
                              {canSpeakPrompt && (
                                <button
                                  type="button"
                                  onClick={() => speak(promptText, lang)}
                                  className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                                  title="Phát âm"
                                >
                                  <Volume2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>

                            <span className="text-[15px] font-medium text-[#939BB4] tabular-nums">
                              {q.questionIndex}/{questions.length}
                            </span>
                          </div>

                          {promptImageUrl && !promptHasText ? (
                            <div className="w-full flex items-center justify-center pt-[11px] pb-[5px]">
                              <img
                                src={promptImageUrl}
                                alt="Hình minh họa câu hỏi"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openImageZoom(promptImageUrl, 'Hình minh họa câu hỏi', e.currentTarget);
                                }}
                                title="Nhấn để phóng to ảnh"
                                className="w-[120px] h-[120px] rounded-[10px] object-cover cursor-zoom-in select-none"
                              />
                            </div>
                          ) : promptImageUrl && promptHasText ? (
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                              <h3 className="flex-1 min-w-0 text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                                {promptText}
                              </h3>
                              <img
                                src={promptImageUrl}
                                alt={promptText || 'Hình minh họa câu hỏi'}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openImageZoom(promptImageUrl, promptText || 'Hình minh họa câu hỏi', e.currentTarget);
                                }}
                                title="Nhấn để phóng to ảnh"
                                className="w-[136px] h-[136px] rounded-[10px] object-cover shrink-0 translate-y-[3px] cursor-zoom-in select-none"
                              />
                            </div>
                          ) : (
                            <h3 className="text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                              {promptText}
                            </h3>
                          )}
                        </div>
                      )}

                      {/* Bottom Answer Area */}
                      <div
                        className={
                          q.uiQuestionType === 'TRUE_FALSE'
                            ? 'mt-[53px]'
                            : q.uiQuestionType === 'WRITTEN'
                            ? promptImageUrl
                              ? 'mt-[36px]'
                              : 'mt-[89px]'
                            : promptImageUrl
                            ? 'mt-[69px]'
                            : 'mt-[82px]'
                        }
                      >
                        {q.uiQuestionType === 'MULTIPLE_CHOICE' && (
                          <div>
                            <p className="text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] mb-[23px]">
                              Chọn đáp án đúng
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-[23px]">
                              {(q.options || []).map((opt, i) => {
                                const active = currentVal === opt;
                                const optMedia = resolveOptionMedia(opt);
                                return (
                                  <button
                                    key={`${i}-${opt}`}
                                    type="button"
                                    onClick={() => handleAnswerChange(q.questionIndex, opt, true)}
                                    className={`px-5 py-4 rounded-lg border-2 text-left text-[14.5px] transition-all duration-150 flex items-center ${
                                      active
                                        ? 'border-[#4255FF] bg-[#EEF1FF] dark:bg-[#272A54] text-[#282E3E] dark:text-white font-semibold'
                                        : 'border-[#E2E6F0] dark:border-[#2E3856] hover:border-[#939BB4] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856]/60 text-[#282E3E] dark:text-white font-normal'
                                    }`}
                                  >
                                    {optMedia.imageUrl && !optMedia.hasText ? (
                                      <div className="w-full h-full flex items-center justify-center py-1">
                                        <img
                                          src={optMedia.imageUrl}
                                          alt={`Đáp án ${i + 1}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openImageZoom(optMedia.imageUrl, `Đáp án ${i + 1}`, e.currentTarget);
                                          }}
                                          title="Nhấn để phóng to ảnh"
                                          className="w-[120px] h-[120px] rounded-[10px] object-cover cursor-zoom-in select-none"
                                        />
                                      </div>
                                    ) : optMedia.imageUrl && optMedia.hasText ? (
                                      <div className="w-full min-h-[85px] flex items-center justify-between gap-3 min-w-0">
                                        <span className="leading-snug break-words self-center">
                                          {optMedia.text}
                                        </span>
                                        <img
                                          src={optMedia.imageUrl}
                                          alt={optMedia.text}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openImageZoom(optMedia.imageUrl, optMedia.text || `Đáp án ${i + 1}`, e.currentTarget);
                                          }}
                                          title="Nhấn để phóng to ảnh"
                                          className="w-[66px] h-[66px] rounded-[8px] object-cover shrink-0 self-end translate-y-[1px] cursor-zoom-in select-none"
                                        />
                                      </div>
                                    ) : (
                                      <span className="leading-snug break-words">
                                        {optMedia.text || opt}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {q.uiQuestionType === 'TRUE_FALSE' && (
                          <div>
                            <p className="text-[14.5px] font-bold text-[#939BB4] dark:text-[#A8B1D1] mb-[23px]">
                              Chọn câu trả lời
                            </p>
                            <div className="grid grid-cols-2 gap-[23px]">
                              {[
                                { val: 'true', label: 'Đúng' },
                                { val: 'false', label: 'Sai' },
                              ].map((choice) => {
                                const active = currentVal === choice.val;
                                return (
                                  <button
                                    key={choice.val}
                                    type="button"
                                    onClick={() =>
                                      handleAnswerChange(q.questionIndex, choice.val, true)
                                    }
                                    className={`px-5 py-4 rounded-lg border-2 text-left text-[14.5px] transition-all duration-150 cursor-pointer ${
                                      active
                                        ? 'border-[#4255FF] bg-[#EEF1FF] dark:bg-[#272A54] text-[#282E3E] dark:text-white font-semibold'
                                        : 'border-[#EDEFF4] dark:border-[#2E3856] hover:border-[#939BB4] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856]/60 text-[#282E3E] dark:text-white font-normal'
                                    }`}
                                  >
                                    {choice.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {q.uiQuestionType === 'WRITTEN' && (
                          <div>
                            <p className="text-[13.5px] font-bold text-[#586380] dark:text-[#A8B1D1] mb-4">
                              Câu trả lời của bạn
                            </p>
                            <input
                              id={`test-written-input-${q.questionIndex}`}
                              type="text"
                              value={currentVal}
                              onChange={(e) => handleAnswerChange(q.questionIndex, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (q.questionIndex < questions.length) {
                                    scrollToQuestion(q.questionIndex + 1);
                                    setTimeout(() => {
                                      document
                                        .getElementById(`test-written-input-${q.questionIndex + 1}`)
                                        ?.focus();
                                    }, 260);
                                  } else {
                                    document
                                      .getElementById('test-submit-footer')
                                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }
                                }
                              }}
                              placeholder="Nhập đáp án"
                              className="w-full px-5 py-4 rounded-[8px] border-2 border-transparent bg-[#F6F7FB] hover:bg-[#F1F3F9] focus:bg-[#F6F7FB] dark:bg-[#131432] dark:focus:bg-[#131432] focus:border-[#94A1FF] outline-none text-[15px] font-semibold text-[#282E3E] dark:text-white placeholder-[#939BB4] transition-all"
                            />
                            <div className="pt-7 flex justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  if (q.questionIndex < questions.length) {
                                    scrollToQuestion(q.questionIndex + 1);
                                    setTimeout(() => {
                                      document
                                        .getElementById(`test-written-input-${q.questionIndex + 1}`)
                                        ?.focus();
                                    }, 260);
                                  } else {
                                    document
                                      .getElementById('test-submit-footer')
                                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                  }
                                }}
                                className="px-5 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-[14px] font-bold transition shadow-xs cursor-pointer"
                              >
                                Tiếp theo
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Centered "Don't know?" link (vertically centered between bottom of options and bottom of card) */}
                        {q.uiQuestionType === 'MULTIPLE_CHOICE' && (
                          <div className="py-[30px] flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => handleDontKnowQuestion(q.questionIndex)}
                              className={`text-[13.5px] font-bold transition ${
                                isSkipped
                                  ? 'text-[#939BB4]'
                                  : 'text-[#4255FF] dark:text-[#8E9BFF] hover:underline'
                              }`}
                            >
                              {isSkipped ? 'Đã bỏ qua' : 'Chưa biết?'}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Matching Block (with image support for prompts, slots & answer bank) */}
                {matchingQuestions.length > 0 &&
                  (() => {
                    const allCards = setDetail?.cards || [];
                    const isFillingTerms =
                      matchingQuestions[0].displayPromptSide === 'DEFINITION';

                    const resolveMatchPromptMedia = (mq) => {
                      const pIsDef = mq.displayPromptSide === 'DEFINITION';
                      const card = allCards.find((c) => String(c.id) === String(mq.cardId));
                      const m = parseCardMedia(
                        card || {
                          term: pIsDef ? mq.expectedAnswer : mq.prompt,
                          definition: pIsDef ? mq.prompt : mq.expectedAnswer,
                          imageUrl: mq.imageUrl,
                        }
                      );
                      const img = pIsDef ? m.defImageUrl : m.termImageUrl;
                      const hasTxt = pIsDef ? m.hasDefText : m.hasTermText;
                      const txt = pIsDef
                        ? hasTxt
                          ? m.defText
                          : img
                          ? ''
                          : mq.prompt
                        : hasTxt
                        ? m.termText
                        : img
                        ? ''
                        : mq.prompt;
                      return { text: txt, imageUrl: img, hasText: hasTxt };
                    };

                    const resolveMatchAnswerMedia = (ansRaw) => {
                      const norm = (ansRaw || '').trim().toLowerCase();
                      const card = allCards.find((c) => {
                        const m = parseCardMedia(c);
                        const aRaw = isFillingTerms ? c.term : c.definition;
                        const aClean = isFillingTerms ? m.termText : m.defText;
                        return (
                          (aRaw || '').trim().toLowerCase() === norm ||
                          (aClean || '').trim().toLowerCase() === norm
                        );
                      });
                      if (!card) {
                        const parsed = parseCardMedia({ term: ansRaw, definition: ansRaw });
                        if (parsed.termImageUrl) {
                          return {
                            text: parsed.hasTermText ? parsed.termText : '',
                            imageUrl: parsed.termImageUrl,
                            hasText: parsed.hasTermText,
                          };
                        }
                        return { text: ansRaw, imageUrl: '', hasText: Boolean((ansRaw || '').trim()) };
                      }
                      const m = parseCardMedia(card);
                      const img = isFillingTerms ? m.termImageUrl : m.defImageUrl;
                      const hasTxt = isFillingTerms ? m.hasTermText : m.hasDefText;
                      const txt = isFillingTerms
                        ? hasTxt
                          ? m.termText
                          : img
                          ? ''
                          : ansRaw
                        : hasTxt
                        ? m.defText
                        : img
                        ? ''
                        : ansRaw;
                      return { text: txt, imageUrl: img, hasText: hasTxt };
                    };

                    const hasPromptImages = matchingQuestions.some((mq) =>
                      Boolean(resolveMatchPromptMedia(mq).imageUrl)
                    );
                    const hasBankImages = matchingPoolAnswers.some((ans) =>
                      Boolean(resolveMatchAnswerMedia(ans).imageUrl)
                    );

                    const slotWidthClass = isFillingTerms
                      ? hasPromptImages
                        ? 'w-full sm:w-[390px] shrink-0'
                        : 'w-full sm:w-[200px] shrink-0'
                      : 'w-full sm:w-[503px] shrink-0';

                    return (
                      <div className="w-full bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_24px_0_rgba(40,46,62,0.08)] px-[22px] sm:px-[34px] pt-8 pb-11">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[13.5px] font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                            Câu hỏi ghép thẻ
                          </span>
                          <span className="text-[15px] font-medium text-[#939BB4] tabular-nums">
                            {matchingQuestions[0].questionIndex}-
                            {matchingQuestions[matchingQuestions.length - 1].questionIndex}/
                            {questions.length}
                          </span>
                        </div>

                        <h3 className="mt-[18px] pb-6 border-b border-[#EDEFF4] dark:border-[#2E3856] text-[15px] sm:text-[15.5px] font-bold text-[#282E3E] dark:text-white tracking-[-0.005em] leading-[1.45]">
                          {hasPromptImages
                            ? isFillingTerms
                              ? 'Nhấp vào hình ảnh hoặc định nghĩa để ghép với thuật ngữ'
                              : 'Nhấp vào hình ảnh hoặc thuật ngữ để ghép với định nghĩa'
                            : isFillingTerms
                            ? 'Nhấp vào một thuật ngữ để ghép với định nghĩa'
                            : 'Nhấp vào một định nghĩa để ghép với thuật ngữ'}
                        </h3>

                        {/* Matching Drop Slots (Left) + Fixed Prompts (Right) */}
                        <div className="pt-7 space-y-5">
                          {matchingQuestions.map((mq) => {
                            const matchedVal = responses[mq.questionIndex] || '';
                            const matchedMedia = matchedVal
                              ? resolveMatchAnswerMedia(matchedVal)
                              : null;
                            const promptMedia = resolveMatchPromptMedia(mq);
                            const firstEmptyMq = matchingQuestions.find(
                              (item) => !responses[item.questionIndex]
                            );
                            const isTargetSlot =
                              !matchedVal &&
                              (activeMatchSlotIndex === mq.questionIndex ||
                                (!activeMatchSlotIndex &&
                                  firstEmptyMq?.questionIndex === mq.questionIndex));

                            return (
                              <div
                                key={mq.questionIndex}
                                id={`test-q-${mq.questionIndex}`}
                                className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6"
                              >
                                <div className={slotWidthClass}>
                                  {matchedVal ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleAnswerChange(mq.questionIndex, '');
                                        setActiveMatchSlotIndex(mq.questionIndex);
                                      }}
                                      className={`w-full ${
                                        matchedMedia?.imageUrl ? 'min-h-[144px] py-5' : 'min-h-[56px] py-2.5'
                                      } px-4 rounded-[4px] border-2 border-[#EDEFF4] dark:border-[#2E3856] hover:border-[#7B84A0] bg-white dark:bg-[#202140] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer`}
                                    >
                                      {matchedMedia?.imageUrl && !matchedMedia?.hasText ? (
                                        <div className="flex-1 flex items-center justify-center pl-4">
                                          <img
                                            src={matchedMedia.imageUrl}
                                            alt="Đáp án"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openImageZoom(matchedMedia.imageUrl, 'Đáp án', e.currentTarget);
                                            }}
                                            title="Nhấn để phóng to ảnh"
                                            className="w-[96px] h-[96px] rounded-[10px] object-cover shrink-0 cursor-zoom-in select-none"
                                          />
                                        </div>
                                      ) : matchedMedia?.imageUrl && matchedMedia?.hasText ? (
                                        <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
                                          <span className="text-[14.5px] font-semibold text-[#586380] dark:text-white leading-[1.45] break-words">
                                            {matchedMedia.text}
                                          </span>
                                          <img
                                            src={matchedMedia.imageUrl}
                                            alt={matchedMedia.text}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openImageZoom(matchedMedia.imageUrl, matchedMedia.text, e.currentTarget);
                                            }}
                                            title="Nhấn để phóng to ảnh"
                                            className="w-[96px] h-[96px] rounded-[10px] object-cover shrink-0 cursor-zoom-in select-none"
                                          />
                                        </div>
                                      ) : (
                                        <span className="text-[14.5px] font-semibold text-[#586380] dark:text-white leading-[1.45] break-words">
                                          {matchedMedia?.text || matchedVal}
                                        </span>
                                      )}
                                      <X className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1] shrink-0" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveMatchSlotIndex((prev) =>
                                          prev === mq.questionIndex ? null : mq.questionIndex
                                        )
                                      }
                                      aria-label={`Ô ghép câu ${mq.questionIndex}`}
                                      className={`w-full min-h-[56px] px-3 rounded-[4px] flex items-center justify-center text-center transition-colors duration-150 cursor-pointer ${
                                        isTargetSlot
                                          ? 'border-2 border-solid border-[#4255FF] bg-[#EEF1FF] dark:bg-[#272A54]/80'
                                          : 'border-2 border-dashed border-[#D9DDE8] dark:border-[#3E496C] hover:border-[#7B84A0] dark:hover:border-[#8E9BFF] bg-white dark:bg-[#202140]'
                                      }`}
                                    >
                                      {isTargetSlot && (
                                        <span className="text-[13.5px] italic font-semibold text-[#4255FF] dark:text-[#8E9BFF] select-none">
                                          Chọn từ danh sách bên dưới
                                        </span>
                                      )}
                                    </button>
                                  )}
                                </div>

                                <div className="flex-1 min-w-0">
                                  {promptMedia.imageUrl && !promptMedia.hasText ? (
                                    <div className="flex items-center justify-center py-1">
                                      <img
                                        src={promptMedia.imageUrl}
                                        alt="Hình minh họa"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openImageZoom(promptMedia.imageUrl, 'Hình minh họa', e.currentTarget);
                                        }}
                                        title="Nhấn để phóng to ảnh"
                                        className="w-[104px] h-[104px] rounded-[10px] object-cover cursor-zoom-in select-none"
                                      />
                                    </div>
                                  ) : promptMedia.imageUrl && promptMedia.hasText ? (
                                    <div className="flex items-center justify-between gap-4">
                                      <span className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-[1.5] break-words">
                                        {promptMedia.text}
                                      </span>
                                      <img
                                        src={promptMedia.imageUrl}
                                        alt={promptMedia.text}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openImageZoom(promptMedia.imageUrl, promptMedia.text, e.currentTarget);
                                        }}
                                        title="Nhấn để phóng to ảnh"
                                        className="w-[104px] h-[104px] rounded-[10px] object-cover shrink-0 cursor-zoom-in select-none"
                                      />
                                    </div>
                                  ) : (
                                    <span className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-[1.5] break-words">
                                      {promptMedia.text}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Subtle Divider + Bottom Answer Bank (supports square image tiles matched reference) */}
                        <div
                          className={`mt-10 pt-10 border-t border-[#EDEFF4] dark:border-[#2E3856] ${
                            isFillingTerms || hasBankImages
                              ? 'flex flex-wrap items-stretch gap-3'
                              : 'flex flex-col items-start space-y-3.5'
                          }`}
                        >
                          {matchingPoolAnswers.map((ans, idx) => {
                            const ansMedia = resolveMatchAnswerMedia(ans);
                            const usedBy = matchingQuestions.find(
                              (mq) => responses[mq.questionIndex] === ans
                            );

                            if (usedBy) {
                              return (
                                <div
                                  key={`${idx}-${ans}`}
                                  className={`${
                                    isFillingTerms || hasBankImages
                                      ? `px-4 py-2.5 rounded-lg border-2 border-transparent flex items-center justify-center ${
                                          hasBankImages ? 'min-h-[116px]' : ''
                                        }`
                                      : 'px-1 py-1'
                                  } text-left text-[14.5px] font-semibold text-[#939BB4] dark:text-[#646F90] leading-[1.45] select-none opacity-40`}
                                >
                                  {ansMedia.imageUrl && !ansMedia.hasText ? (
                                    <img
                                      src={ansMedia.imageUrl}
                                      alt="Đã chọn"
                                      className="w-[96px] h-[96px] rounded-[8px] object-cover"
                                    />
                                  ) : ansMedia.imageUrl && ansMedia.hasText ? (
                                    <div className="flex items-center gap-3">
                                      <span>{ansMedia.text}</span>
                                      <img
                                        src={ansMedia.imageUrl}
                                        alt={ansMedia.text}
                                        className="w-[96px] h-[96px] rounded-[8px] object-cover shrink-0"
                                      />
                                    </div>
                                  ) : (
                                    ansMedia.text || ans
                                  )}
                                </div>
                              );
                            }

                            return (
                              <button
                                key={`${idx}-${ans}`}
                                type="button"
                                onClick={() => {
                                  const explicitTarget = matchingQuestions.find(
                                    (mq) =>
                                      mq.questionIndex === activeMatchSlotIndex &&
                                      !responses[mq.questionIndex]
                                  );
                                  const fallbackEmpty = matchingQuestions.find(
                                    (mq) => !responses[mq.questionIndex]
                                  );
                                  const targetMq = explicitTarget || fallbackEmpty;
                                  if (targetMq) {
                                    handleAnswerChange(targetMq.questionIndex, ans);
                                    const targetPos = matchingQuestions.findIndex(
                                      (mq) => mq.questionIndex === targetMq.questionIndex
                                    );
                                    const nextEmptyBelow = matchingQuestions
                                      .slice(targetPos + 1)
                                      .find((mq) => !responses[mq.questionIndex]);
                                    const fallbackRemaining = matchingQuestions.find(
                                      (mq) =>
                                        mq.questionIndex !== targetMq.questionIndex &&
                                        !responses[mq.questionIndex]
                                    );
                                    setActiveMatchSlotIndex(
                                      nextEmptyBelow?.questionIndex ??
                                        fallbackRemaining?.questionIndex ??
                                        null
                                    );
                                  }
                                }}
                                className={`${
                                  ansMedia.imageUrl && !ansMedia.hasText
                                    ? 'p-2.5'
                                    : hasBankImages
                                    ? 'px-5 py-2.5 min-h-[116px]'
                                    : 'px-4 py-2.5'
                                } rounded-lg border-2 border-[#EDEFF4] dark:border-[#2E3856] hover:border-[#939BB4] dark:hover:border-[#646F90] bg-white dark:bg-[#202140] flex items-center justify-center text-left text-[14.5px] font-semibold text-[#586380] dark:text-white leading-[1.45] transition-colors cursor-pointer`}
                              >
                                {ansMedia.imageUrl && !ansMedia.hasText ? (
                                  <img
                                    src={ansMedia.imageUrl}
                                    alt={`Đáp án ${idx + 1}`}
                                    className="w-[96px] h-[96px] rounded-[8px] object-cover select-none"
                                  />
                                ) : ansMedia.imageUrl && ansMedia.hasText ? (
                                  <div className="flex items-center gap-3">
                                    <span>{ansMedia.text}</span>
                                    <img
                                      src={ansMedia.imageUrl}
                                      alt={ansMedia.text}
                                      className="w-[96px] h-[96px] rounded-[8px] object-cover shrink-0 select-none"
                                    />
                                  </div>
                                ) : (
                                  <span>{ansMedia.text || ans}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                {/* Submit Test Footer (Matches Screenshot: Checklist Illustration + Large Bold Prompt + Pill Button) */}
                {questions.length > 0 && (
                  <div
                    id="test-submit-footer"
                    className="pt-8 pb-3 flex flex-col items-center text-center"
                  >
                    <SubmitTestIllustration />
                    <h3 className="mt-7 text-[21px] sm:text-[23px] font-extrabold text-[#282E3E] dark:text-white tracking-[-0.01em]">
                      Tất cả đã xong! Bạn đã sẵn sàng nộp bài kiểm tra chưa?
                    </h3>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleRequestSubmitTest}
                      className="mt-8 px-8 py-4 rounded-full bg-[#4255FF] hover:bg-[#3445E0] disabled:opacity-50 text-white font-bold text-[15px] shadow-sm transition cursor-pointer"
                    >
                      {submitting ? 'Đang chấm điểm...' : 'Nộp bài kiểm tra'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* =====================================================================
          DEDICATED PRINT VIEW (`window.print()`) — Supports BOTH Blank Test & Graded Results!
         ===================================================================== */}
      <div className="hidden print:block bg-white text-[#0F172A] w-full max-w-[780px] mx-auto py-2">
        {result ? (
          /* ----------------- GRADED RESULTS PRINT SHEET ----------------- */
          <div className="space-y-6">
            <div className="border-b-2 border-[#CBD5E1] pb-5 flex items-start justify-between gap-6">
              <div>
                <p className="text-[12px] font-bold uppercase tracking-wider text-[#64748B]">
                  Kết quả bài kiểm tra · ELearner
                </p>
                <h1 className="text-[22px] font-extrabold text-[#0F172A] mt-1">
                  {setDetail?.title || 'Bài kiểm tra'}
                </h1>
                <p className="text-[13px] text-[#475569] mt-1">
                  Thời gian hoàn thành: {formatResultDuration(result.durationSeconds)} · Đúng:{' '}
                  {result.correctAnswers} · Sai / Bỏ qua:{' '}
                  {Math.max(0, result.totalQuestions - result.correctAnswers)}
                </p>
              </div>

              <div className="text-right shrink-0 border-2 border-[#0F172A] rounded-xl px-5 py-2.5">
                <p className="text-[11px] font-bold uppercase text-[#64748B]">Điểm số</p>
                <p className="text-[22px] font-extrabold text-[#0F172A] tabular-nums">
                  {result.correctAnswers} / {result.totalQuestions} (
                  {Math.round(Number(result.scorePercent || 0))}%)
                </p>
              </div>
            </div>

            <div className="space-y-7 pt-1">
              {(result.results || []).map((item, idx) => {
                const isSkipped = Boolean(item.skipped || !item.userAnswer);
                const statusLabel = item.correct
                  ? '✓ Đúng'
                  : isSkipped
                  ? '— Bỏ qua'
                  : '✕ Sai';
                const statusClass = item.correct
                  ? 'text-[#0F766E]'
                  : isSkipped
                  ? 'text-[#64748B]'
                  : 'text-[#C2410C]';
                const printOptions =
                  item.questionType === 'TRUE_FALSE' ? ['Đúng', 'Sai'] : item.options || [];

                const allCards = setDetail?.cards || [];
                const pIsDef = item.displayPromptSide === 'DEFINITION';
                const matched = allCards.find((c) => String(c.id) === String(item.cardId));
                const cm = parseCardMedia(
                  matched || {
                    term: pIsDef ? item.correctAnswer : item.prompt,
                    definition: pIsDef ? item.prompt : item.correctAnswer,
                    imageUrl: item.imageUrl,
                  }
                );
                const rawPImg = pIsDef ? cm.defImageUrl : cm.termImageUrl;
                const pHasTxt = pIsDef ? cm.hasDefText : cm.hasTermText;
                const pImg = item.questionType === 'WRITTEN' && pHasTxt ? '' : rawPImg;
                const pTxt = pIsDef
                  ? cm.hasDefText
                    ? cm.defText
                    : pImg
                    ? ''
                    : item.prompt
                  : cm.hasTermText
                  ? cm.termText
                  : pImg
                  ? ''
                  : item.prompt;

                const resolvePrintOpt = (optRaw) => {
                  if (item.questionType === 'TRUE_FALSE') {
                    return { text: optRaw, imageUrl: '', hasText: true };
                  }
                  const norm = (optRaw || '').trim().toLowerCase();
                  const optCard = allCards.find((c) => {
                    const m = parseCardMedia(c);
                    const aRaw = pIsDef ? c.term : c.definition;
                    const aClean = pIsDef ? m.termText : m.defText;
                    return (
                      (aRaw || '').trim().toLowerCase() === norm ||
                      (aClean || '').trim().toLowerCase() === norm
                    );
                  });
                  if (!optCard) {
                    return { text: optRaw, imageUrl: '', hasText: Boolean((optRaw || '').trim()) };
                  }
                  const m = parseCardMedia(optCard);
                  const img = pIsDef ? m.termImageUrl : m.defImageUrl;
                  const hasTxt = pIsDef ? m.hasTermText : m.hasDefText;
                  const txt = pIsDef
                    ? hasTxt
                      ? m.termText
                      : img
                      ? ''
                      : optRaw
                    : hasTxt
                    ? m.defText
                    : img
                    ? ''
                    : optRaw;
                  return { text: txt, imageUrl: img, hasText: hasTxt };
                };

                return (
                  <div
                    key={`${item.cardId}-${idx}`}
                    className="break-inside-avoid space-y-2.5 pb-4 border-b border-[#E2E8F0]"
                  >
                    <div className="flex items-center justify-between text-[12px] font-bold">
                      <span className="text-[#64748B]">
                        {item.displayPromptSide === 'TERM' ? 'Thuật ngữ' : 'Định nghĩa'} · Câu{' '}
                        {item.questionIndex}/{result.totalQuestions}
                      </span>
                      <span className={statusClass}>{statusLabel}</span>
                    </div>

                    {item.questionType === 'TRUE_FALSE' ? (() => {
                      const oppCard = allCards.find(
                        (c) => String(c.id) === String(item.presentedCardId || item.cardId)
                      );
                      const oppMedia = oppCard
                        ? (() => {
                            const m = parseCardMedia(oppCard);
                            const img = pIsDef ? m.termImageUrl : m.defImageUrl;
                            const hasTxt = pIsDef ? m.hasTermText : m.hasDefText;
                            const txt = pIsDef
                              ? hasTxt
                                ? m.termText
                                : img
                                ? ''
                                : item.presentedAnswer
                              : hasTxt
                              ? m.defText
                              : img
                              ? ''
                              : item.presentedAnswer;
                            return { text: txt, imageUrl: img, hasText: hasTxt };
                          })()
                        : resolvePrintOpt(item.presentedAnswer || '');
                      return (
                        <div className="grid grid-cols-2 gap-5 rounded-lg border border-[#E2E8F0] p-3.5 bg-[#F8FAFC]/50">
                          <div className="space-y-1.5 pr-4 border-r border-[#E2E8F0]">
                            <p className="text-[11px] font-bold uppercase text-[#64748B]">
                              {pIsDef ? 'Định nghĩa' : 'Thuật ngữ'}
                            </p>
                            {pHasTxt && (
                              <p className="text-[14.5px] font-medium text-[#0F172A] leading-relaxed">
                                {pTxt}
                              </p>
                            )}
                            {pImg && (
                              <img
                                src={pImg}
                                alt={pTxt || 'Hình minh họa'}
                                className="w-[72px] h-[72px] rounded-[6px] object-cover border border-[#E2E8F0]"
                              />
                            )}
                          </div>
                          <div className="space-y-1.5 pl-1">
                            <p className="text-[11px] font-bold uppercase text-[#64748B]">
                              {pIsDef ? 'Thuật ngữ' : 'Định nghĩa'}
                            </p>
                            {oppMedia.hasText && (
                              <p className="text-[14.5px] font-medium text-[#0F172A] leading-relaxed">
                                {oppMedia.text}
                              </p>
                            )}
                            {oppMedia.imageUrl && (
                              <img
                                src={oppMedia.imageUrl}
                                alt={oppMedia.text || 'Hình minh họa'}
                                className="w-[72px] h-[72px] rounded-[6px] object-cover border border-[#E2E8F0]"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })() : pImg && !pHasTxt ? (
                      <div className="py-1">
                        <img
                          src={pImg}
                          alt="Hình minh họa"
                          className="w-[88px] h-[88px] rounded-[8px] object-cover border border-[#E2E8F0]"
                        />
                      </div>
                    ) : pImg && pHasTxt ? (
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-[15px] font-medium text-[#0F172A] leading-relaxed flex-1">
                          {pTxt}
                        </p>
                        <img
                          src={pImg}
                          alt={pTxt}
                          className="w-[80px] h-[80px] rounded-[8px] object-cover border border-[#E2E8F0] shrink-0"
                        />
                      </div>
                    ) : (
                      <p className="text-[15px] font-medium text-[#0F172A] leading-relaxed">
                        {pTxt}
                      </p>
                    )}

                    {printOptions.length > 0 ? (
                      <div className="space-y-2.5 pt-1.5">
                        {printOptions.map((opt, optIdx) => {
                          const optMedia = resolvePrintOpt(opt);
                          const isCorrectOpt =
                            normalizeBasic(opt) === normalizeBasic(item.correctAnswer);
                          const isUserChoice =
                            !isSkipped && normalizeBasic(opt) === normalizeBasic(item.userAnswer);

                          const renderOptContent = (extraLabel = null, textClass = 'text-[14px] text-[#64748B]') => (
                            <div className="flex items-center gap-3">
                              {optMedia.imageUrl && (
                                <img
                                  src={optMedia.imageUrl}
                                  alt={optMedia.text || `Đáp án ${optIdx + 1}`}
                                  className="w-[52px] h-[52px] rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
                                />
                              )}
                              {optMedia.hasText && (
                                <span className={textClass}>
                                  {optMedia.text} {extraLabel}
                                </span>
                              )}
                              {!optMedia.hasText && extraLabel}
                            </div>
                          );

                          if (isCorrectOpt) {
                            return (
                              <div key={optIdx} className="flex items-center gap-2.5">
                                <span className="w-4 h-4 rounded-full border-2 border-[#0F766E] flex items-center justify-center text-[10px] font-extrabold text-[#0F766E] shrink-0">
                                  ✓
                                </span>
                                {renderOptContent(
                                  !item.correct ? (
                                    <span className="text-[12px] font-semibold text-[#0F766E]">
                                      (Đáp án đúng)
                                    </span>
                                  ) : null,
                                  'text-[14px] font-bold text-[#0F172A]'
                                )}
                              </div>
                            );
                          }

                          if (isUserChoice && !item.correct) {
                            return (
                              <div key={optIdx} className="flex items-center gap-2.5">
                                <span className="w-4 h-4 rounded-full border-2 border-[#C2410C] flex items-center justify-center text-[10px] font-extrabold text-[#C2410C] shrink-0">
                                  ✕
                                </span>
                                {renderOptContent(
                                  <span className="text-[12px] font-semibold text-[#C2410C]">
                                    (Bạn chọn)
                                  </span>,
                                  'text-[14px] font-semibold text-[#7C2D12] line-through'
                                )}
                              </div>
                            );
                          }

                          return (
                            <div key={optIdx} className="flex items-center gap-2.5">
                              <span className="w-4 h-4 rounded-full border border-[#94A3B8] shrink-0 inline-block" />
                              {renderOptContent()}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-1 text-[13.5px]">
                        <p className="text-[#334155]">
                          <span className="font-semibold">Câu trả lời của bạn:</span>{' '}
                          <span className={item.correct ? 'font-bold text-[#0F766E]' : 'text-[#C2410C]'}>
                            {item.userAnswer || '(Bỏ trống)'}
                          </span>
                        </p>
                        {!item.correct && (
                          <p className="text-[#0F766E]">
                            <span className="font-semibold">Đáp án đúng:</span>{' '}
                            <span className="font-bold">{item.correctAnswer}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* ----------------- BLANK TEST WORKSHEET (Screenshots 5 & 6) ----------------- */
          <>
            {/* Top Name & Score Line */}
            <div className="flex items-end justify-between gap-10 pb-8 text-[15px] font-medium text-[#0F172A]">
              <div className="flex-1 flex items-end gap-2">
                <span>Name:</span>
                <span className="flex-1 border-b border-[#CBD5E1] h-5" />
              </div>
              <div className="w-48 flex items-end gap-2">
                <span>Score:</span>
                <span className="flex-1 border-b border-[#CBD5E1] h-5" />
              </div>
            </div>

            {/* Grouped Printable Sections */}
            <div className="space-y-8">
              {groupedByType.map((group) => (
                <section key={group.type} className="space-y-5">
                  <h2 className="text-[20px] font-extrabold text-[#475569]">
                    {group.items.length} câu hỏi {group.label}
                  </h2>

                  {group.type === 'MATCHING' ? (
                    /* 2-Column Printable Matching Layout (Blank rounded boxes + Definitions left, A..Z Terms right) */
                    (() => {
                      const cardLookup = new Map(
                        (setDetail?.cards || []).map((c) => [c.id, c])
                      );
                      const firstIdx = group.items[0].questionIndex;
                      const lastIdx = group.items[group.items.length - 1].questionIndex;

                      // Left column shows definitions (parsed text + image); right column shows deterministic lettered terms A, B, C...
                      const leftDefinitions = group.items.map((mq) => {
                        const raw = cardLookup.get(mq.cardId);
                        const m = parseCardMedia(
                          raw || { term: mq.expectedAnswer, definition: mq.prompt, imageUrl: mq.imageUrl }
                        );
                        return {
                          questionIndex: mq.questionIndex,
                          text: m.hasDefText ? m.defText : m.defImageUrl ? '' : mq.prompt,
                          imageUrl: m.defImageUrl,
                        };
                      });

                      // Order right-column terms following matchingPoolAnswers order (parsed text + image)
                      const rawTerms = group.items.map((mq) => {
                        const raw = cardLookup.get(mq.cardId);
                        const m = parseCardMedia(
                          raw || { term: mq.expectedAnswer, definition: mq.prompt }
                        );
                        return {
                          cardId: mq.cardId,
                          rawTerm: raw ? raw.term : mq.expectedAnswer,
                          text: m.hasTermText ? m.termText : m.termImageUrl ? '' : mq.expectedAnswer,
                          imageUrl: m.termImageUrl,
                          expectedAnswer: mq.expectedAnswer,
                        };
                      });
                      const orderedTerms =
                        matchingPoolAnswers.length === rawTerms.length
                          ? matchingPoolAnswers.map((poolAns, idx) => {
                              const found = rawTerms.find(
                                (rt) =>
                                  rt.expectedAnswer === poolAns || rt.rawTerm === poolAns
                              );
                              return found || rawTerms[idx] || { text: poolAns, imageUrl: '' };
                            })
                          : rawTerms;

                      return (
                        <div className="grid grid-cols-12 gap-7 items-start pt-1">
                          {/* Left Column: Blank write-in rounded boxes + Definitions (text + image) */}
                          <div className="col-span-7 space-y-5">
                            {leftDefinitions.map((ld) => (
                              <div
                                key={ld.questionIndex}
                                className="flex items-center gap-4 break-inside-avoid"
                              >
                                <span className="w-[56px] h-[38px] rounded-[6px] border-[1.5px] border-[#CBD5E1] bg-white shrink-0 inline-block" />
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                  {ld.text && (
                                    <p className="text-[13.5px] text-[#0F172A] leading-[1.55] break-words">
                                      {ld.text}
                                    </p>
                                  )}
                                  {ld.imageUrl && (
                                    <img
                                      src={ld.imageUrl}
                                      alt={ld.text || 'Hình minh họa'}
                                      className="w-12 h-12 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
                                    />
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Right Column: Range indicator + Lettered Term Bank (A. B. C. ... with image) */}
                          <div className="col-span-5 space-y-3.5">
                            {orderedTerms.map((termObj, tIdx) => (
                              <div
                                key={`${tIdx}-${termObj.text || tIdx}`}
                                className="flex items-center justify-between gap-2 text-[13.5px] leading-[1.45] text-[#0F172A] break-inside-avoid"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-extrabold shrink-0">
                                    {indexToAlphaLabel(tIdx)}.
                                  </span>
                                  {termObj.imageUrl && (
                                    <img
                                      src={termObj.imageUrl}
                                      alt={termObj.text || `Đáp án ${indexToAlphaLabel(tIdx)}`}
                                      className="w-11 h-11 rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
                                    />
                                  )}
                                  {termObj.text && (
                                    <span className="break-words">{termObj.text}</span>
                                  )}
                                </div>
                                {tIdx === 0 && (
                                  <span className="text-[11.5px] font-semibold text-[#64748B] whitespace-nowrap shrink-0">
                                    {firstIdx}-{lastIdx}/{questions.length}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="space-y-6">
                      {group.items.map((q) => {
                        const allCards = setDetail?.cards || [];
                        const pIsDef = q.displayPromptSide === 'DEFINITION';
                        const matched = allCards.find((c) => String(c.id) === String(q.cardId));
                        const cm = parseCardMedia(
                          matched || {
                            term: pIsDef ? q.expectedAnswer : q.prompt,
                            definition: pIsDef ? q.prompt : q.expectedAnswer,
                            imageUrl: q.imageUrl,
                          }
                        );
                        const rawPImg = pIsDef ? cm.defImageUrl : cm.termImageUrl;
                        const pHasTxt = pIsDef ? cm.hasDefText : cm.hasTermText;
                        const pImg = q.uiQuestionType === 'WRITTEN' && pHasTxt ? '' : rawPImg;
                        const pTxt = pIsDef
                          ? cm.hasDefText
                            ? cm.defText
                            : pImg
                            ? ''
                            : q.prompt
                          : cm.hasTermText
                          ? cm.termText
                          : pImg
                          ? ''
                          : q.prompt;

                        const resolveBlankOpt = (optRaw) => {
                          const norm = (optRaw || '').trim().toLowerCase();
                          const optCard = allCards.find((c) => {
                            const m = parseCardMedia(c);
                            const aRaw = pIsDef ? c.term : c.definition;
                            const aClean = pIsDef ? m.termText : m.defText;
                            return (
                              (aRaw || '').trim().toLowerCase() === norm ||
                              (aClean || '').trim().toLowerCase() === norm
                            );
                          });
                          if (!optCard) {
                            return { text: optRaw, imageUrl: '', hasText: Boolean((optRaw || '').trim()) };
                          }
                          const m = parseCardMedia(optCard);
                          const img = pIsDef ? m.termImageUrl : m.defImageUrl;
                          const hasTxt = pIsDef ? m.hasTermText : m.hasDefText;
                          const txt = pIsDef
                            ? hasTxt
                              ? m.termText
                              : img
                              ? ''
                              : optRaw
                            : hasTxt
                            ? m.defText
                            : img
                            ? ''
                            : optRaw;
                          return { text: txt, imageUrl: img, hasText: hasTxt };
                        };

                        return (
                          <div key={q.questionIndex} className="break-inside-avoid space-y-3 pb-3 border-b border-[#E2E8F0]">
                            <div className="flex items-center justify-between text-[12px] font-bold text-[#64748B]">
                              <span>
                                {q.displayPromptSide === 'DEFINITION' ? 'Định nghĩa' : 'Thuật ngữ'}
                              </span>
                              <span>
                                {q.questionIndex}/{questions.length}
                              </span>
                            </div>

                            {q.uiQuestionType === 'TRUE_FALSE' ? (() => {
                              const oppCard = allCards.find(
                                (c) => String(c.id) === String(q._presentedCardId || q.cardId)
                              );
                              const oppMedia = oppCard
                                ? (() => {
                                    const m = parseCardMedia(oppCard);
                                    const img = pIsDef ? m.termImageUrl : m.defImageUrl;
                                    const hasTxt = pIsDef ? m.hasTermText : m.hasDefText;
                                    const txt = pIsDef
                                      ? hasTxt
                                        ? m.termText
                                        : img
                                        ? ''
                                        : q.presentedAnswer
                                      : hasTxt
                                      ? m.defText
                                      : img
                                      ? ''
                                      : q.presentedAnswer;
                                    return { text: txt, imageUrl: img, hasText: hasTxt };
                                  })()
                                : resolveBlankOpt(q.presentedAnswer || '');
                              return (
                                <div className="space-y-3 pt-1">
                                  <div className="grid grid-cols-2 gap-5 rounded-lg border border-[#E2E8F0] p-3.5">
                                    <div className="space-y-1.5 pr-4 border-r border-[#E2E8F0]">
                                      <p className="text-[11px] font-bold uppercase text-[#64748B]">
                                        {pIsDef ? 'Định nghĩa' : 'Thuật ngữ'}
                                      </p>
                                      {pHasTxt && (
                                        <p className="text-[14.5px] text-[#0F172A] leading-relaxed">
                                          {pTxt}
                                        </p>
                                      )}
                                      {pImg && (
                                        <img
                                          src={pImg}
                                          alt={pTxt || 'Hình minh họa'}
                                          className="w-[72px] h-[72px] rounded-[6px] object-cover border border-[#E2E8F0]"
                                        />
                                      )}
                                    </div>
                                    <div className="space-y-1.5 pl-1">
                                      <p className="text-[11px] font-bold uppercase text-[#64748B]">
                                        {pIsDef ? 'Thuật ngữ' : 'Định nghĩa'}
                                      </p>
                                      {oppMedia.hasText && (
                                        <p className="text-[14.5px] text-[#0F172A] leading-relaxed">
                                          {oppMedia.text}
                                        </p>
                                      )}
                                      {oppMedia.imageUrl && (
                                        <img
                                          src={oppMedia.imageUrl}
                                          alt={oppMedia.text || 'Hình minh họa'}
                                          className="w-[72px] h-[72px] rounded-[6px] object-cover border border-[#E2E8F0]"
                                        />
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-6 pt-1">
                                    <div className="flex items-center gap-2">
                                      <span className="w-4 h-4 rounded-full border-2 border-[#1E293B] inline-block" />
                                      <span className="text-[14px] font-bold text-[#0F172A]">Đúng</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="w-4 h-4 rounded-full border-2 border-[#1E293B] inline-block" />
                                      <span className="text-[14px] font-bold text-[#0F172A]">Sai</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            })() : pImg && !pHasTxt ? (
                              <div className="py-1">
                                <img
                                  src={pImg}
                                  alt="Hình minh họa"
                                  className="w-[96px] h-[96px] rounded-[8px] object-cover border border-[#E2E8F0]"
                                />
                              </div>
                            ) : pImg && pHasTxt ? (
                              <div className="flex items-center justify-between gap-5">
                                <p className="text-[14.5px] text-[#0F172A] leading-relaxed flex-1">
                                  {pTxt}
                                </p>
                                <img
                                  src={pImg}
                                  alt={pTxt}
                                  className="w-[84px] h-[84px] rounded-[8px] object-cover border border-[#E2E8F0] shrink-0"
                                />
                              </div>
                            ) : (
                              <p className="text-[14.5px] text-[#0F172A] leading-relaxed">{pTxt}</p>
                            )}

                            {q.uiQuestionType === 'MULTIPLE_CHOICE' && (
                              <div className="grid grid-cols-2 gap-x-6 gap-y-3.5 pt-2">
                                {(q.options || []).map((opt, optIdx) => {
                                  const om = resolveBlankOpt(opt);
                                  return (
                                    <div key={optIdx} className="flex items-center gap-3">
                                      <span className="w-4 h-4 rounded-full border-2 border-[#1E293B] shrink-0 inline-block" />
                                      {om.imageUrl && !om.hasText ? (
                                        <img
                                          src={om.imageUrl}
                                          alt={`Đáp án ${optIdx + 1}`}
                                          className="w-[64px] h-[64px] rounded-[6px] object-cover border border-[#E2E8F0]"
                                        />
                                      ) : om.imageUrl && om.hasText ? (
                                        <div className="flex items-center gap-2.5">
                                          <span className="text-[14px] font-bold text-[#0F172A]">{om.text}</span>
                                          <img
                                            src={om.imageUrl}
                                            alt={om.text}
                                            className="w-[46px] h-[46px] rounded-[6px] object-cover border border-[#E2E8F0] shrink-0"
                                          />
                                        </div>
                                      ) : (
                                        <span className="text-[14px] font-bold text-[#0F172A]">{om.text || opt}</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {q.uiQuestionType === 'WRITTEN' && (
                              <div className="pt-3">
                                <div className="border-b border-[#94A3B8] h-8 w-full" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              ))}
            </div>
          </>
        )}
      </div>

      {/* =====================================================================
          SUBMITTING PROGRESS RING + CHECKMARK OVERLAY (Same as Spell Mode)
         ===================================================================== */}
      {showSubmitOverlay && (
        <div
          key={submitOverlayKey}
          className="fixed inset-0 z-50 bg-[#0A092D]/20 backdrop-blur-[1px] flex items-center justify-center print:hidden"
        >
          <div className="bg-white dark:bg-[#202140] rounded-2xl shadow-[0_18px_50px_rgba(15,23,42,0.22)] border border-[#EDEFF4] dark:border-[#2E3856] px-12 py-9 flex flex-col items-center gap-3.5 animate-modal-drop-in">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg viewBox="0 0 72 72" className="w-20 h-20 -rotate-90">
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="#E2E6F0"
                  strokeWidth="6"
                />
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="#18AE79"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="animate-circle-ring-sweep"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <Check className="w-9 h-9 text-[#18AE79] animate-write-check-pop" strokeWidth={3} />
              </div>
            </div>
            <span className="text-[16px] font-extrabold text-[#0B6E4F] dark:text-[#18C57B]">
              Đã nộp bài!
            </span>
          </div>
        </div>
      )}

      {/* =====================================================================
          SKIPPED QUESTIONS WARNING POPUP (Shifted another 30px upward via pb-[116px])
         ===================================================================== */}
      {skipWarningOpen && (
        <div className="fixed inset-0 z-50 bg-[#282E3E]/55 flex items-center justify-center px-4 pt-4 pb-[116px] print:hidden">
          <div className="bg-white dark:bg-[#202140] rounded-2xl w-full max-w-[756px] px-8 sm:px-14 pt-12 pb-10 shadow-[0_20px_60px_rgba(15,23,42,0.28)] text-center animate-modal-drop-in">
            <h2 className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white leading-[1.28] tracking-[-0.015em]">
              Có vẻ như bạn đã bỏ qua một số câu hỏi
            </h2>
            <p className="mt-4 text-[16px] sm:text-[17px] font-normal text-[#282E3E] dark:text-[#D9DDE8] leading-[1.55]">
              Bạn có muốn xem lại các câu hỏi đã bỏ qua, hay nộp bài kiểm tra ngay bây giờ?
            </p>

            <div className="mt-11 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={handleReviewSkippedQuestions}
                className="px-6 py-3 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
              >
                Xem lại câu hỏi đã bỏ qua
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={executeSubmitTest}
                className="px-6 py-3 rounded-full bg-[#4255FF] hover:bg-[#3445E0] disabled:opacity-50 text-white text-[14px] font-bold transition shadow-sm cursor-pointer"
              >
                {submitting ? 'Đang chấm điểm...' : 'Nộp bài kiểm tra'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SET UP YOUR TEST (INITIAL) & IN-TEST OPTIONS MODAL (Images 1 & 2)
         ===================================================================== */}
      {setupModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#282E3E]/55 flex justify-center px-4 print:hidden overflow-y-auto backdrop-white-scrollbar items-start py-[64px] sm:py-[80px]"
        >
          {setupModalMode === 'INITIAL' ? (
            /* Initial "Thiết lập bài kiểm tra" popup — Native browser-style scrollbar with +25px top/bottom scroll room */
            <div className="my-auto bg-white dark:bg-[#202140] rounded-2xl w-full max-w-[618px] shadow-[0_20px_60px_rgba(15,23,42,0.3)] relative animate-modal-drop-in px-[30px] sm:px-[38px] py-[45px]">
              {/* Close X */}
              <button
                type="button"
                onClick={() => {
                  setSetupModalOpen(false);
                  setSetupModalMode('OPTIONS');
                }}
                className="absolute top-5 right-5 z-10 w-11 h-11 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-[22px] h-[22px]" />
              </button>

              {/* Title + Larger Two-tone Test Sheet Icon (+10px gap below heading, +1 size on first text) */}
              <div className="flex items-start justify-between gap-4 pt-1 pb-[34px]">
                <div className="pt-[18px]">
                  <p className="text-[16px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    {setDetail?.title || 'Bài kiểm tra'}
                  </p>
                  <h2 className="font-hurme text-[30px] sm:text-[32px] font-bold text-[#282E3E] dark:text-white mt-1 tracking-[-0.015em]">
                    Thiết lập bài kiểm tra
                  </h2>
                </div>

                <TestModeIcon className="w-[78px] h-[78px] shrink-0 mr-8 mt-1" />
              </div>

              {/* Questions Count & Answer With */}
              <div className="space-y-6 pb-[21px] border-b border-[#EDEFF4] dark:border-[#2E3856]">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-[15.5px] leading-[1.5]">
                    <span className="font-semibold text-[#282E3E] dark:text-white">
                      Số câu hỏi{' '}
                    </span>
                    <span className="font-normal text-[#586380] dark:text-[#A8B1D1]">
                      (tối đa {maxCards})
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={maxCards}
                    value={draftConfig.questionCount}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        questionCount: e.target.value,
                      }))
                    }
                    className="w-[84px] h-[51px] px-4 rounded-[8px] bg-[#F6F7FB] dark:bg-[#131432] border-2 border-transparent hover:border-[#94A1FF] focus:border-[#94A1FF] outline-none text-[15.5px] font-semibold text-[#282E3E] dark:text-white text-left transition-colors"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <span className="text-[15.5px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                    Trả lời bằng
                  </span>

                  <div className="relative" ref={answerMenuRef}>
                    <button
                      type="button"
                      onClick={() => setAnswerMenuOpen((p) => !p)}
                      className="px-4 py-2 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                    >
                      <span>
                        {draftConfig.answerWith === 'BOTH'
                          ? 'Cả hai'
                          : draftConfig.answerWith === 'DEFINITION'
                          ? 'Định nghĩa'
                          : 'Thuật ngữ'}
                      </span>
                      <ChevronDown className="w-4 h-4 text-[#586380] dark:text-[#A8B1D1]" />
                    </button>

                    {answerMenuOpen && (
                      <div className="absolute right-0 mt-2 w-40 rounded-xl bg-white dark:bg-[#1B1D3B] border border-[#EDEFF4] dark:border-[#2E3856] shadow-lg py-1.5 z-20">
                        {[
                          { key: 'TERM', label: 'Thuật ngữ' },
                          { key: 'DEFINITION', label: 'Định nghĩa' },
                          { key: 'BOTH', label: 'Cả hai' },
                        ].map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setDraftConfig((p) => ({ ...p, answerWith: opt.key }));
                              setAnswerMenuOpen(false);
                            }}
                            className={`w-full px-4 py-2 text-left text-[14.5px] font-semibold transition ${
                              draftConfig.answerWith === opt.key
                                ? 'text-[#4255FF] bg-[#F6F7FB] dark:bg-[#272A54]'
                                : 'text-[#282E3E] dark:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#272A54]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 4 Question Format Toggles (+3px spacing -> space-y-[30px]) */}
              <div className="pt-[21px] pb-6 space-y-[30px]">
                {[
                  { key: 'TRUE_FALSE', label: 'Đúng / Sai' },
                  { key: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm' },
                  { key: 'MATCHING', label: 'Ghép thẻ' },
                  { key: 'WRITTEN', label: 'Tự luận' },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-4">
                    <span className="text-[15.5px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                      {item.label}
                    </span>
                    <ToggleSwitch
                      checked={draftConfig.enabledTypes.includes(item.key)}
                      onChange={() => toggleDraftType(item.key)}
                    />
                  </div>
                ))}
              </div>

              {/* Bottom-right Start test Pill Button (-3px vertical height) */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleStartFromModal}
                  className="px-7 py-[10.5px] rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-[15px] font-bold transition shadow-sm cursor-pointer"
                >
                  Bắt đầu làm bài
                </button>
              </div>
            </div>
          ) : (
            /* In-Test "Tùy chọn" (Options) Modal — Outer browser-style scrollbar + inner soft scrollbar */
            <div className="my-auto bg-white dark:bg-[#202140] rounded-2xl w-full max-w-[624px] h-[90vh] max-h-[90vh] overflow-hidden shadow-[0_20px_60px_rgba(15,23,42,0.3)] relative animate-modal-drop-in flex flex-col">
              {/* Top-right Close X */}
              <button
                type="button"
                onClick={() => setSetupModalOpen(false)}
                className="absolute top-5 right-5 z-10 w-11 h-11 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-[22px] h-[22px]" />
              </button>

              <div className="overflow-y-auto modal-soft-scrollbar flex-1 px-[28px] sm:px-[36px] py-8">
                {/* Heading: Options */}
                <h2 className="text-[28px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-[-0.015em] pt-1 pb-7">
                  Tùy chọn
                </h2>

                {/* Block 1: Questions (max N) & Study only starred terms */}
                <div className="space-y-[27px] pb-[27px] border-b border-[#EDEFF4] dark:border-[#2E3856]">
                  <div className="flex items-center justify-between gap-4">
                    <div className="text-[15px] leading-[1.5]">
                      <span className="font-semibold text-[#282E3E] dark:text-white">
                        Số câu hỏi{' '}
                      </span>
                      <span className="font-normal text-[#586380] dark:text-[#A8B1D1]">
                        (tối đa {maxCards})
                      </span>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={maxCards}
                      value={draftConfig.questionCount}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          questionCount: e.target.value,
                        }))
                      }
                      className="w-[84px] h-[51px] px-4 rounded-[8px] bg-[#F6F7FB] dark:bg-[#131432] border-2 border-transparent hover:border-[#94A1FF] focus:border-[#94A1FF] outline-none text-[15.5px] font-semibold text-[#282E3E] dark:text-white text-left transition-colors"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                      Chỉ học thuật ngữ có gắn sao
                    </span>
                    <ToggleSwitch
                      disabled={starredCardsCount === 0}
                      checked={Boolean(draftConfig.starredOnly && starredCardsCount > 0)}
                      onChange={() =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          starredOnly: !prev.starredOnly,
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Block 2: 4 Question Types — Balanced divider gap */}
                <div className="pt-[27px] pb-6 space-y-[29px] border-b border-[#EDEFF4] dark:border-[#2E3856]">
                  {[
                    { key: 'TRUE_FALSE', label: 'Đúng/Sai' },
                    { key: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm' },
                    { key: 'MATCHING', label: 'Ghép thẻ' },
                    { key: 'WRITTEN', label: 'Tự luận' },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between gap-4">
                      <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                        {item.label}
                      </span>
                      <ToggleSwitch
                        checked={draftConfig.enabledTypes.includes(item.key)}
                        onChange={() => toggleDraftType(item.key)}
                      />
                    </div>
                  ))}
                </div>

                {/* Block 3: Question format Accordion (View v / Hide ^) */}
                <div className="py-[26px] border-b border-[#EDEFF4] dark:border-[#2E3856]">
                  <button
                    type="button"
                    onClick={() => setQuestionFormatOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                      Định dạng câu hỏi
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold text-[#4255FF] dark:text-[#8E9BFF]">
                      <span>{questionFormatOpen ? 'Ẩn' : 'Xem'}</span>
                      <ChevronDown
                        className={`w-[20px] h-[20px] transition-transform duration-200 ${
                          questionFormatOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={2.5}
                      />
                    </span>
                  </button>

                  {questionFormatOpen && (
                    <div className="pt-7 pl-[28px] space-y-7">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                          Trả lời bằng Thuật ngữ
                        </span>
                        <ToggleSwitch
                          checked={
                            draftConfig.answerWith === 'TERM' || draftConfig.answerWith === 'BOTH'
                          }
                          onChange={() => toggleDraftAnswerSide('TERM')}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                          Trả lời bằng Định nghĩa
                        </span>
                        <ToggleSwitch
                          checked={
                            draftConfig.answerWith === 'DEFINITION' ||
                            draftConfig.answerWith === 'BOTH'
                          }
                          onChange={() => toggleDraftAnswerSide('DEFINITION')}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Block 4: Grading options Accordion (View v / Hide ^) */}
                <div className="pt-[31px] pb-[26px]">
                  <button
                    type="button"
                    onClick={() => setGradingOptionsOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                      Tùy chọn sửa sai
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold text-[#4255FF] dark:text-[#8E9BFF]">
                      <span>{gradingOptionsOpen ? 'Ẩn' : 'Xem'}</span>
                      <ChevronDown
                        className={`w-[20px] h-[20px] transition-transform duration-200 ${
                          gradingOptionsOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={2.5}
                      />
                    </span>
                  </button>

                  {gradingOptionsOpen && (
                    <div className="pt-7 pl-[28px]">
                      <div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white leading-[1.5]">
                            Chỉ cần 1 đáp án
                          </span>
                          <ToggleSwitch
                            checked={Boolean(draftConfig.requireOneAnswer)}
                            onChange={() =>
                              setDraftConfig((prev) => ({
                                ...prev,
                                requireOneAnswer: !prev.requireOneAnswer,
                              }))
                            }
                          />
                        </div>
                        <p className="mt-1.5 pr-12 text-[13.5px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-[1.55]">
                          Đánh dấu câu trả lời là chính xác khi cung cấp ít nhất một đáp án đúng. Câu
                          trả lời phải được phân tách bằng dấu gạch chéo ( / ), dấu phẩy ( , ) hoặc dấu
                          chấm phẩy ( ; ).
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Create new test Pill Button */}
                <div className="pt-2 flex justify-end mr-[-10px]">
                  <button
                    type="button"
                    onClick={handleStartFromModal}
                    className="px-6 py-[10.5px] rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-[14px] font-semibold transition shadow-sm cursor-pointer"
                  >
                    Tạo bài kiểm tra mới
                  </button>
                </div>

                {/* Bottom Privacy Policy & Cancel Row */}
                <div className="pt-7 flex items-center justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => setSetupModalOpen(false)}
                    className="text-[14px] font-semibold text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
                  >
                    Chính sách quyền riêng tư
                  </button>

                  <button
                    type="button"
                    onClick={() => setSetupModalOpen(false)}
                    className="mr-[-10px] px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Kiểm tra"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />

      {/* Smooth Zoom-from-Thumbnail Image Lightbox */}
      {zoomPreview.open &&
        zoomPreview.src &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={closeImageZoom}
            className={`fixed inset-0 z-[95] bg-[#1A1D28]/65 flex items-center justify-center p-6 cursor-zoom-out transition-opacity duration-200 ${
              zoomPreview.expanded ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div
              onClick={closeImageZoom}
              style={{
                transform: zoomPreview.expanded
                  ? 'translate3d(0, 0, 0) scale(1)'
                  : zoomPreview.fromTransform,
                transition: 'transform 260ms cubic-bezier(0.2, 0.85, 0.25, 1)',
              }}
              className="w-[min(1020px,86vw)] aspect-[16/10] max-h-[80vh] rounded-[12px] overflow-hidden bg-white shadow-[0_24px_64px_rgba(15,23,42,0.45)] will-change-transform"
            >
              <img
                src={zoomPreview.src}
                alt={zoomPreview.alt}
                className="w-full h-full object-cover select-none"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
