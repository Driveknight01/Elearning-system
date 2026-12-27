import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Lightbulb,
  Maximize2,
  Pause,
  Pencil,
  Play,
  RotateCw,
  Settings,
  Shuffle,
  Star,
  Undo2,
  Volume2,
  X,
} from 'lucide-react';
import SortFlashcardsModal from './SortFlashcardsModal';
import DeckOptionsModal from './DeckOptionsModal';
import FullscreenFlashcardsModal from './FullscreenFlashcardsModal';
import { isFormulaFace, parseCardMedia, sanitizeCardRichHtml } from '../../utils/cardMediaHelper';

function DeckPartyPopperSvg({ className = 'w-[134px] h-[96px] sm:w-[148px] sm:h-[106px]' }) {
  return (
    <svg
      viewBox="0 0 152 108"
      fill="none"
      className={`${className} animate-party-popper`}
      aria-hidden="true"
    >
      {/* Sleek Quizlet yellow party cone tilted slightly downward-right */}
      <path
        d="M84 26L144 82c4.4 4.1 1.5 11.4-4.5 11.1L63 89.2 84 26Z"
        fill="#FFE259"
      />
      {/* Soft warm shading on bottom facet of cone */}
      <path
        d="M84 26L63 89.2l11.5.7L93 34.4 84 26Z"
        fill="#F8CB46"
      />
      {/* Slim coral-pink cone opening rim on left edge (matching Quizlet screenshot) */}
      <ellipse
        cx="73.5"
        cy="57.6"
        rx="7.5"
        ry="32.5"
        transform="rotate(18.5 73.5 57.6)"
        fill="#F49DB8"
      />
      <ellipse
        cx="74.6"
        cy="58"
        rx="4"
        ry="25"
        transform="rotate(18.5 74.6 58)"
        fill="#E582A1"
        opacity="0.55"
      />
      {/* Sky-blue looped curly ribbon shooting up-left from top of mouth */}
      <path
        d="M82 40c-9-1-17-6-19.5-12.5-1.8-4.8 3.2-8.2 6.8-4.8 3.2 3 0 8.5-5.8 9.2-5.5.6-11.2-2.2-15.5-7"
        stroke="#4CC9F0"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Royal-blue curly ribbon further left */}
      <path
        d="M40 49c-7.5-1.5-13.5 2-12.2 7.5 1.1 4.8 7.5 4.8 8.4.2 1-5-5.2-8.5-12-7.8-4.2.4-7.5 2.4-9.5 5"
        stroke="#3B5BFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Mint green wavy ribbon in middle */}
      <path
        d="M62 56c-5.5 0-9.5 3.2-13.5 5.8-3.8 2.4-7.5 2.6-11 .8"
        stroke="#3CCFAF"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* Purple curved streamer at bottom-left */}
      <path
        d="M62 72c-8 1.5-15 6.8-18.5 14"
        stroke="#C084FC"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* Warm orange small curved streamer upper-left */}
      <path
        d="M46 31c-3.5-5-9-8-15-7.5"
        stroke="#FF9838"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Crisp scattered confetti pieces matching Quizlet */}
      <rect x="48" y="8" width="9.5" height="5.5" rx="1.6" transform="rotate(26 48 8)" fill="#C084FC" />
      <rect x="74" y="9" width="9" height="5.2" rx="1.5" transform="rotate(-32 74 9)" fill="#4255FF" />
      <rect x="26" y="75" width="9" height="5.2" rx="1.5" transform="rotate(-18 26 75)" fill="#FACC15" />
      <rect x="33" y="91" width="9" height="5.2" rx="1.5" transform="rotate(-48 33 91)" fill="#FF9838" />
      <rect x="52" y="42" width="7.5" height="4.5" rx="1.4" transform="rotate(14 52 42)" fill="#F472B6" />
      <circle cx="62" cy="18" r="3" fill="#3CCFAF" />
      <circle cx="24" cy="36" r="2.8" fill="#F472B6" />
    </svg>
  );
}

function QuizletGearIcon({ className = 'w-[21px] h-[21px]' }) {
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

function FullscreenBracketsIcon({ className = 'w-[21px] h-[21px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 9V6.5A2 2 0 0 1 6.5 4.5H9M15 4.5h2.5a2 2 0 0 1 2 2V9M19.5 15v2.5a2 2 0 0 1-2 2H15M9 19.5H6.5a2 2 0 0 1-2-2V15"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DeckPracticeQuestionsSvg({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4a8 8 0 0 0-8 8c0 2.7 1.33 5.08 3.37 6.53"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12 4a8 8 0 0 1 8 8c0 2.7-1.33 5.08-3.37 6.53"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="2.5 3.8"
      />
      <circle cx="12" cy="4" r="1.9" fill="currentColor" />
      <circle cx="17.2" cy="18.2" r="1.9" fill="currentColor" />
    </svg>
  );
}

function YellowKeyboardIcon({ className = 'w-[22px] h-[22px]' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {/* Larger soft pastel yellow highlight circle over keyboard */}
      <circle cx="13.5" cy="12" r="10.2" fill="#FFE675" fillOpacity="0.9" />
      {/* Gray outlined keyboard */}
      <rect x="2" y="5.5" width="20" height="13" rx="2.6" stroke="#586380" strokeWidth="1.65" />
      <rect x="4.8" y="8.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="8" y="8.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="11" y="8.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="14" y="8.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="17.2" y="8.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="4.8" y="11.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="8" y="11.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="11" y="11.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="14" y="11.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="17.2" y="11.3" width="2" height="1.9" rx="0.45" fill="#586380" />
      <rect x="7.4" y="14.6" width="9.2" height="1.8" rx="0.6" fill="#586380" />
    </svg>
  );
}

const BASIC_SWIPE_STYLES = {
  know: {
    border: 'border-2 border-[#18AE79] ring-4 ring-[#18AE79]/15',
    cardBg: 'bg-[#ECFDF5] dark:bg-[#133A33]',
    text: 'text-[#18AE79] dark:text-[#3CCFAF]',
    iconType: 'check',
  },
  learning: {
    border: 'border-2 border-[#EA580C] ring-4 ring-[#EA580C]/15',
    cardBg: 'bg-[#FFF7ED] dark:bg-[#3B2618]',
    text: 'text-[#EA580C] dark:text-[#FB923C]',
    iconType: 'repeat',
  },
};

export default function CardPreviewDeck({
  setId,
  setTitle = '',
  isOwner = false,
  cards = [],
  termLang = 'en',
  defLang = 'vi',
  starredCardIds = [],
  togglingStarId = null,
  onToggleStar,
  onEditCard,
  onExpand,
  onStartSortingMode,
  onBasicClassifyOutcome,
  onBasicUndoOutcome,
  onBrowseProgress,
  onSortModeChange,
  onRestartDeckProgress,
  initialResumeState = null,
  onSelectLearnMode,
  tts,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  // Continuous circular flip: increments 0 -> 1 -> 2 -> 3...
  const [flipCount, setFlipCount] = useState(0);
  const [skipTransition, setSkipTransition] = useState(false);

  // Horizontal slide animation state
  const [slideDirection, setSlideDirection] = useState('');
  const [slideKey, setSlideKey] = useState(0);

  const [showHint, setShowHint] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [cardStatusBanner, setCardStatusBanner] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [deckCompleted, setDeckCompleted] = useState(false);
  const [summaryRingAnimated, setSummaryRingAnimated] = useState(false);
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

  // Deck options
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [startWithDef, setStartWithDef] = useState(false);
  const [studyStarredOnly, setStudyStarredOnly] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState([]);

  // Modals
  const [sortModalOpen, setSortModalOpen] = useState(false);
  const [sortMode, setSortMode] = useState('browse');
  const isBasicMode = sortMode === 'basic';
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const sortBtnRef = useRef(null);
  const hydratedResumeSigRef = useRef('');

  // Basic sort inline state (know/learning swipe feedback + outcomes + focus subset)
  const [swipeAnim, setSwipeAnim] = useState(null);
  const [basicStudiedCount, setBasicStudiedCount] = useState(0);
  const [basicUndoStack, setBasicUndoStack] = useState([]);
  const [basicOutcomes, setBasicOutcomes] = useState({});
  const [basicFocusCardIds, setBasicFocusCardIds] = useState(null);
  const swipeTimerRef = useRef(null);

  // Smooth horizontal drag-swipe state (prevents going left past the first card)
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const pointerStartRef = useRef(null);
  const didDragRef = useRef(false);

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
    };
  }, []);

  const isFlipped = flipCount % 2 === 1;

  const baseCards = useMemo(() => {
    let list = cards;
    if (basicFocusCardIds && basicFocusCardIds.length > 0) {
      const idSet = new Set(basicFocusCardIds);
      const focused = cards.filter((c) => idSet.has(c.id));
      if (focused.length > 0) list = focused;
    } else if (studyStarredOnly) {
      const starred = cards.filter((c) => starredCardIds.includes(c.id));
      if (starred.length > 0) list = starred;
    }
    return list;
  }, [cards, basicFocusCardIds, studyStarredOnly, starredCardIds]);

  const displayCards = useMemo(() => {
    if (!isShuffled || shuffledOrder.length !== baseCards.length) {
      return baseCards;
    }
    return shuffledOrder.map((idx) => baseCards[idx]).filter(Boolean);
  }, [baseCards, isShuffled, shuffledOrder]);

  const resetToFrontWithSlide = (direction) => {
    setSkipTransition(true);
    setFlipCount(0);
    setShowHint(false);
    if (direction) {
      setSlideDirection(direction === 'prev' ? 'animate-slide-prev' : 'animate-slide-next');
      setSlideKey((k) => k + 1);
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setSkipTransition(false);
      });
    });
  };

  // Hydrate preview deck state from persisted resumeState (Detail <-> FlashcardStudyPage)
  useEffect(() => {
    if (!setId || cards.length === 0 || !initialResumeState) return;
    const sig = `${setId}:${initialResumeState.updatedAt || ''}:${initialResumeState.sortingMode || ''}:${initialResumeState.currentIndex ?? ''}:${Boolean(initialResumeState.completed)}`;
    if (hydratedResumeSigRef.current === sig) return;
    hydratedResumeSigRef.current = sig;

    const validCardIds = new Set(cards.map((c) => c.id));
    const savedMode = initialResumeState.sortingMode;
    const mappedMode = savedMode === 'basic' ? 'basic' : 'browse';

    if (mappedMode === 'basic') {
      const knowIds = (initialResumeState.knowCardIds || []).filter((cid) => validCardIds.has(cid));
      const stillIds = (initialResumeState.stillLearningCardIds || []).filter((cid) => validCardIds.has(cid));
      const outcomes = {};
      knowIds.forEach((cid) => {
        outcomes[cid] = 'know';
      });
      stillIds.forEach((cid) => {
        outcomes[cid] = 'learning';
      });

      setSortMode('basic');
      if (initialResumeState.completed && stillIds.length > 0) {
        setBasicFocusCardIds(stillIds);
        setBasicOutcomes({});
        setBasicStudiedCount(0);
        setBasicUndoStack([]);
        setCurrentIndex(0);
        setDeckCompleted(false);
      } else {
        setBasicFocusCardIds(null);
        setBasicOutcomes(outcomes);
        setBasicStudiedCount(knowIds.length + stillIds.length);
        setBasicUndoStack([]);
        const safeSavedIdx = Math.max(0, Math.min(Number(initialResumeState.currentIndex || 0), cards.length - 1));
        setCurrentIndex(safeSavedIdx);
        setDeckCompleted(Boolean(initialResumeState.completed && stillIds.length === 0));
      }
    } else {
      setSortMode('browse');
      setBasicFocusCardIds(null);
      setBasicOutcomes({});
      setBasicStudiedCount(0);
      setBasicUndoStack([]);
      const safeSavedIdx = Math.max(0, Math.min(Number(initialResumeState.currentIndex || 0), cards.length - 1));
      setCurrentIndex(safeSavedIdx);
      setDeckCompleted(Boolean(initialResumeState.completed));
    }

    if (initialResumeState.frontSide === 'definition') {
      setStartWithDef(true);
    } else if (initialResumeState.frontSide === 'term') {
      setStartWithDef(false);
    }
    resetToFrontWithSlide('');
  }, [setId, cards, initialResumeState]);

  useEffect(() => {
    setCurrentIndex((prev) => (cards.length > 0 ? Math.min(prev, cards.length - 1) : 0));
  }, [cards.length]);

  useEffect(() => {
    if (!deckCompleted) {
      setSummaryRingAnimated(false);
      return undefined;
    }
    const raf = requestAnimationFrame(() => {
      requestAnimationFrame(() => setSummaryRingAnimated(true));
    });
    return () => cancelAnimationFrame(raf);
  }, [deckCompleted]);

  // Clear card bottom status banner after 2.4s
  useEffect(() => {
    if (!cardStatusBanner) return undefined;
    const t = setTimeout(() => setCardStatusBanner(null), 2400);
    return () => clearTimeout(t);
  }, [cardStatusBanner]);

  const safeIndex = displayCards.length > 0 ? Math.min(currentIndex, displayCards.length - 1) : 0;
  const activeCard = displayCards[safeIndex] || null;
  const isStarred = activeCard ? starredCardIds.includes(activeCard.id) : false;

  const getFrontText = (card) => (startWithDef ? card.definition : card.term);
  const getBackText = (card) => (startWithDef ? card.term : card.definition);
  const getFrontLang = () => (startWithDef ? defLang : termLang);
  const getBackLang = () => (startWithDef ? termLang : defLang);

  const getHintText = (card) => {
    if (!card) return '';
    if (card.hint && card.hint.trim()) return card.hint.trim();
    const back = (getBackText(card) || '').trim();
    const words = back.split(/\s+/).filter(Boolean);
    if (words.length <= 1) {
      const w = words[0] || '';
      return w ? `${w.slice(0, Math.max(2, Math.ceil(w.length / 2)))}_______` : '';
    }
    const previewCount = Math.min(4, Math.max(1, Math.floor(words.length / 2)));
    return `${words.slice(0, previewCount).join(' ')} _______`;
  };

  // Auto-TTS when switching cards or flipping
  useEffect(() => {
    if (!autoSpeak || !activeCard || !tts?.isSupported || fullscreenOpen) return;
    const text = isFlipped ? getBackText(activeCard) : getFrontText(activeCard);
    const lang = isFlipped ? getBackLang() : getFrontLang();
    const key = `deck-${activeCard.id}-${isFlipped ? 'b' : 'f'}`;
    tts.speak(text, lang, key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSpeak, safeIndex, flipCount, activeCard?.id, fullscreenOpen]);

  // Auto-Play interval when `isPlaying` is true
  useEffect(() => {
    if (!isPlaying || displayCards.length === 0 || fullscreenOpen || deckCompleted) return undefined;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev < displayCards.length - 1) {
          resetToFrontWithSlide('next');
          return prev + 1;
        }
        setIsPlaying(false);
        setDeckCompleted(true);
        return prev;
      });
    }, 3500);
    return () => clearInterval(interval);
  }, [isPlaying, displayCards.length, fullscreenOpen, deckCompleted]);

  const handleToggleShuffle = () => {
    if (!isShuffled) {
      const indices = baseCards.map((_, i) => i);
      for (let i = indices.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      setShuffledOrder(indices);
      setIsShuffled(true);
      setCardStatusBanner('Trộn thẻ đang BẬT');
    } else {
      setIsShuffled(false);
      setCardStatusBanner('Trộn thẻ đang TẮT');
    }
    setDeckCompleted(false);
    setCurrentIndex(0);
    resetToFrontWithSlide('next');
  };

  const handleTogglePlay = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      setCardStatusBanner(next ? 'Tự động phát đang BẬT' : 'Tự động phát đang TẮT');
      return next;
    });
  };

  const goPrev = () => {
    if (deckCompleted) {
      setDeckCompleted(false);
      resetToFrontWithSlide('prev');
      return;
    }
    if (displayCards.length <= 1 || safeIndex <= 0) return;
    const prevIdx = Math.max(0, safeIndex - 1);
    setCurrentIndex(prevIdx);
    resetToFrontWithSlide('prev');
    if (!isBasicMode) {
      onBrowseProgress?.(prevIdx, displayCards.length);
    }
  };

  const goNext = () => {
    if (displayCards.length === 0) return;
    if (safeIndex < displayCards.length - 1) {
      const nextIdx = safeIndex + 1;
      setCurrentIndex(nextIdx);
      resetToFrontWithSlide('next');
      if (!isBasicMode) {
        onBrowseProgress?.(nextIdx, displayCards.length);
      }
    } else {
      setIsPlaying(false);
      setDeckCompleted(true);
      if (!isBasicMode) {
        onBrowseProgress?.(safeIndex, displayCards.length, true);
      }
    }
  };

  const handleRestartDeck = () => {
    setIsPlaying(false);
    setDeckCompleted(false);
    setCurrentIndex(0);
    setBasicStudiedCount(0);
    setBasicUndoStack([]);
    setBasicOutcomes({});
    setBasicFocusCardIds(null);
    resetToFrontWithSlide('prev');
    onRestartDeckProgress?.(sortMode);
  };

  const handleFocusLearningCards = (learningIds) => {
    if (!Array.isArray(learningIds) || learningIds.length === 0) {
      handleRestartDeck();
      return;
    }
    setIsPlaying(false);
    setIsShuffled(false);
    setDeckCompleted(false);
    setCurrentIndex(0);
    setBasicStudiedCount(0);
    setBasicUndoStack([]);
    setBasicOutcomes({});
    setBasicFocusCardIds(learningIds);
    resetToFrontWithSlide('next');
  };

  const handleFlip = () => {
    if (swipeAnim) return;
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    setSkipTransition(false);
    setFlipCount((prev) => prev + 1);
    if (!isBasicMode) {
      onBrowseProgress?.(safeIndex, displayCards.length);
    }
  };

  const handleBasicClassify = (outcome) => {
    if (!activeCard || swipeAnim || displayCards.length === 0) return;
    const isKnow = outcome === 'know';
    onBasicClassifyOutcome?.(activeCard, isKnow);

    setSwipeAnim({
      dir: isKnow ? 'right' : 'left',
      tone: isKnow ? 'know' : 'learning',
      label: isKnow ? 'Đã biết' : 'Đang học',
      subtitle: isKnow ? 'Đã nắm vững thẻ này' : 'Sẽ ôn lại thẻ này sau',
    });

    if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
    swipeTimerRef.current = setTimeout(() => {
      setBasicUndoStack((prev) => [
        ...prev,
        { index: safeIndex, cardId: activeCard.id, outcome },
      ]);
      setBasicOutcomes((prev) => ({ ...prev, [activeCard.id]: outcome }));
      setBasicStudiedCount((c) => c + 1);
      setSwipeAnim(null);
      if (safeIndex < displayCards.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        resetToFrontWithSlide('next');
      } else {
        setDeckCompleted(true);
      }
    }, 760);
  };

  const handleBasicUndo = () => {
    if (swipeAnim) return;
    if (basicUndoStack.length > 0) {
      const last = basicUndoStack[basicUndoStack.length - 1];
      setBasicUndoStack((prev) => prev.slice(0, -1));
      setBasicOutcomes((prev) => {
        const next = { ...prev };
        delete next[last.cardId];
        return next;
      });
      setBasicStudiedCount((c) => Math.max(0, c - 1));
      setCurrentIndex(last.index);
      resetToFrontWithSlide('prev');
      onBasicUndoOutcome?.(last.cardId, last.index);
      return;
    }
    if (safeIndex > 0) {
      const prevIdx = safeIndex - 1;
      const prevCard = displayCards[prevIdx];
      if (prevCard) {
        setBasicOutcomes((prev) => {
          const next = { ...prev };
          delete next[prevCard.id];
          return next;
        });
      }
      setBasicStudiedCount((c) => Math.max(0, c - 1));
      setCurrentIndex(prevIdx);
      resetToFrontWithSlide('prev');
      onBasicUndoOutcome?.(prevCard?.id, prevIdx);
    }
  };

  const handlePointerDown = (e) => {
    if (e.button !== 0 || e.target.closest('button, a')) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, lockedAxis: null };
    didDragRef.current = false;
  };

  const handlePointerMove = (e) => {
    const start = pointerStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!start.lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        pointerStartRef.current = null;
        return;
      }
      start.lockedAxis = 'x';
      didDragRef.current = true;
      setIsDragging(true);
    }

    if (start.lockedAxis === 'x') {
      // In browse mode only, prevent sliding left-to-right past the first card.
      // In basic sort mode, allow swiping right ("Đã biết") on every card including card 0.
      if (!isBasicMode && safeIndex <= 0 && dx > 0) {
        setDragX(0);
      } else {
        setDragX(dx * 0.68);
      }
    }
  };

  const handlePointerFinish = () => {
    const start = pointerStartRef.current;
    pointerStartRef.current = null;
    if (!start || start.lockedAxis !== 'x') {
      setIsDragging(false);
      setDragX(0);
      return;
    }
    const finalDrag = dragX;
    setIsDragging(false);
    setDragX(0);

    if (finalDrag < -52 && displayCards.length >= 1) {
      if (sortMode === 'basic') handleBasicClassify('learning');
      else goNext();
    } else if (finalDrag > 52) {
      if (sortMode === 'basic') handleBasicClassify('know');
      else if (safeIndex > 0) goPrev();
    }
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 60);
  };

  // Clicking "Hiển thị gợi ý" toggles hint at top-left WITHOUT flipping the card
  const handleToggleHint = (e) => {
    e.stopPropagation();
    setShowHint((prev) => !prev);
  };

  // Keyboard shortcuts when fullscreen is closed
  useEffect(() => {
    if (fullscreenOpen || sortModalOpen || optionsModalOpen) return undefined;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if (!activeCard) return;

      if (deckCompleted) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setDeckCompleted(false);
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (sortMode === 'basic' && (e.key === 'ArrowLeft' || e.key === '1')) {
        e.preventDefault();
        handleBasicClassify('learning');
      } else if (sortMode === 'basic' && (e.key === 'ArrowRight' || e.key === '2')) {
        e.preventDefault();
        handleBasicClassify('know');
      } else if (sortMode === 'basic' && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault();
        handleBasicUndo();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        const media = parseCardMedia(activeCard);
        const side = isFlipped ? (startWithDef ? 'term' : 'definition') : (startWithDef ? 'definition' : 'term');
        const canSpeak = side === 'term' ? media.hasTermText : media.hasDefText;
        const text = side === 'term' ? media.termText : media.defText;
        if (canSpeak && text) {
          const lang = isFlipped ? getBackLang() : getFrontLang();
          tts?.speak(text, lang, `deck-${activeCard.id}-${isFlipped ? 'b' : 'f'}`);
        }
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        onToggleStar?.(activeCard);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCard, safeIndex, isFlipped, displayCards.length, fullscreenOpen, sortModalOpen, optionsModalOpen, sortMode, swipeAnim, basicUndoStack, deckCompleted]);

  if (!activeCard) {
    return (
      <div className="bg-white dark:bg-[#202140] rounded-3xl border border-[#EDEFF4] dark:border-[#2E3856] p-10 text-center">
        <p className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
          Học phần này chưa có thẻ nào.
        </p>
      </div>
    );
  }

  // Inline Completion Screen when user finishes all flashcards (Detail page ONLY, supports both Browsing & Basic Sort)
  if (deckCompleted) {
    const ringSize = 104;
    const ringStroke = 9;
    const ringRadius = (ringSize - ringStroke) / 2;
    const ringCircumference = 2 * Math.PI * ringRadius;

    if (sortMode === 'basic') {
      const knowCards = displayCards.filter((c) => basicOutcomes[c.id] === 'know');
      const learningCards = displayCards.filter((c) => basicOutcomes[c.id] !== 'know');
      const knowCount = knowCards.length;
      const learningCount = learningCards.length;
      const totalCount = Math.max(1, displayCards.length);
      const knowPct = Math.round((knowCount / totalCount) * 100);
      const knowArc = (knowCount / totalCount) * ringCircumference;
      const learningArc = (learningCount / totalCount) * ringCircumference;

      return (
        <div className="min-h-[452px] sm:h-[502px] flex flex-col justify-start -mt-[6px] pt-0 px-1 animate-slide-next">
          <div className="flex items-center justify-between gap-6 mb-[10px]">
            <h2 className="text-2xl sm:text-[32px] leading-tight font-extrabold text-[#282E3E] dark:text-white tracking-tight max-w-xl">
              {learningCount > 0
                ? 'Bạn làm rất tốt! Đừng dừng lại nhé.'
                : 'Làm tốt lắm! Bạn đã nắm vững tất cả các thẻ.'}
            </h2>
            <DeckPartyPopperSvg className="w-[134px] h-[96px] sm:w-[148px] sm:h-[106px] shrink-0" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Left: Basic Sort Progress summary */}
            <div className="md:col-span-6 space-y-4">
              <h3 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#586380] dark:text-[#A8B1D1]">
                Tiến độ của bạn
              </h3>

              <div className="flex items-center gap-5">
                <div className="relative w-[104px] h-[104px] shrink-0">
                  <svg width={ringSize} height={ringSize} className="-rotate-90">
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={ringStroke}
                      className="text-[#EDEFF4] dark:text-[#2E3856]"
                    />
                    {learningCount > 0 && (
                      <circle
                        cx={ringSize / 2}
                        cy={ringSize / 2}
                        r={ringRadius}
                        fill="none"
                        stroke="#FF8A00"
                        strokeWidth={ringStroke}
                        strokeDasharray={
                          summaryRingAnimated
                            ? `${learningArc} ${ringCircumference}`
                            : `0 ${ringCircumference}`
                        }
                        strokeDashoffset={-knowArc}
                        strokeLinecap="butt"
                        style={{
                          transition: 'stroke-dasharray 1100ms cubic-bezier(0.25, 0.85, 0.35, 1)',
                        }}
                      />
                    )}
                    {knowCount > 0 && (
                      <circle
                        cx={ringSize / 2}
                        cy={ringSize / 2}
                        r={ringRadius}
                        fill="none"
                        stroke="#3CCFAF"
                        strokeWidth={ringStroke}
                        strokeDasharray={
                          summaryRingAnimated
                            ? `${knowArc} ${ringCircumference}`
                            : `0 ${ringCircumference}`
                        }
                        strokeLinecap={learningCount === 0 ? 'round' : 'butt'}
                        style={{
                          transition: 'stroke-dasharray 1100ms cubic-bezier(0.25, 0.85, 0.35, 1)',
                        }}
                      />
                    )}
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    {learningCount === 0 ? (
                      <Check className="w-9 h-9 text-[#3CCFAF] stroke-[3] animate-check-pop" />
                    ) : (
                      <span className="text-[18px] font-extrabold text-[#586380] dark:text-[#CBD5E1] tabular-nums">
                        {knowPct}%
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between px-4 py-1.5 rounded-full bg-[#E3FAF2] dark:bg-[#133A33] text-[#18B87E] dark:text-[#4AE3B5] text-[13px] font-extrabold">
                    <span>Đã biết</span>
                    <span className="tabular-nums">{knowCount}</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-1.5 rounded-full bg-[#FFEBD6] dark:bg-[#3B2618] text-[#D9531E] dark:text-[#FB923C] text-[13px] font-extrabold">
                    <span>Đang học</span>
                    <span className="tabular-nums">{learningCount}</span>
                  </div>
                  <div className="flex items-center justify-between px-4 py-1.5 rounded-full bg-[#F1F3F8] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[13px] font-extrabold">
                    <span>Còn lại</span>
                    <span className="tabular-nums">0</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeckCompleted(false);
                  resetToFrontWithSlide('prev');
                }}
                className="mt-2 inline-flex items-center gap-2 text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Quay lại câu hỏi cuối cùng</span>
              </button>
            </div>

            {/* Right: Next steps matching Image 1 */}
            <div className="md:col-span-6 space-y-4">
              <h3 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#586380] dark:text-[#A8B1D1]">
                Bước tiếp theo
              </h3>

              <div className="pt-[4px] space-y-3">
                <button
                  type="button"
                  onClick={() => onSelectLearnMode?.()}
                  className="w-full h-[49px] sm:h-[53px] px-6 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer"
                >
                  <DeckPracticeQuestionsSvg className="w-5 h-5 text-white shrink-0" />
                  <span>Ôn luyện với các câu hỏi</span>
                </button>

                {learningCount > 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleFocusLearningCards(learningCards.map((c) => c.id))}
                      className="w-full h-[49px] sm:h-[53px] px-6 rounded-full bg-[#F1F3F8] hover:bg-[#E4E7F2] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#586380] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:text-white font-bold text-[15px] inline-flex items-center justify-center transition cursor-pointer"
                    >
                      <span>Tập trung vào học {learningCount} thẻ</span>
                    </button>

                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={handleRestartDeck}
                        className="text-[14px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition cursor-pointer"
                      >
                        Đặt lại Thẻ ghi nhớ
                      </button>
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handleRestartDeck}
                    className="w-full h-[49px] sm:h-[53px] px-6 rounded-full bg-[#F1F3F8] hover:bg-[#E4E7F2] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#586380] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:text-white font-bold text-[15px] inline-flex items-center justify-center transition cursor-pointer"
                  >
                    <span>Đặt lại Thẻ ghi nhớ</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-[452px] sm:h-[502px] flex flex-col justify-start -mt-[6px] pt-0 px-1 animate-slide-next">
        <div className="flex items-center justify-between gap-6 mb-[10px]">
          <h2 className="text-2xl sm:text-[32px] leading-tight font-extrabold text-[#282E3E] dark:text-white tracking-tight max-w-xl">
            Làm tốt lắm! Bạn đã xem qua tất cả các thẻ.
          </h2>
          <DeckPartyPopperSvg className="w-[134px] h-[96px] sm:w-[148px] sm:h-[106px] shrink-0" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Progress summary */}
          <div className="md:col-span-6 space-y-4">
            <h3 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#586380] dark:text-[#A8B1D1]">
              Tiến độ của bạn
            </h3>

            <div className="flex items-center gap-5">
              <div className="relative w-[104px] h-[104px] shrink-0">
                <svg width={ringSize} height={ringSize} className="-rotate-90">
                  <circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={ringStroke}
                    className="text-[#EDEFF4] dark:text-[#2E3856]"
                  />
                  <circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    fill="none"
                    stroke="#3CCFAF"
                    strokeWidth={ringStroke}
                    strokeDasharray={
                      summaryRingAnimated
                        ? `${ringCircumference} ${ringCircumference}`
                        : `0 ${ringCircumference}`
                    }
                    strokeLinecap="round"
                    style={{
                      transition: 'stroke-dasharray 1200ms cubic-bezier(0.25, 0.85, 0.35, 1)',
                    }}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Check className="w-9 h-9 text-[#3CCFAF] stroke-[3] animate-check-pop" />
                </div>
              </div>

              <div className="flex-1 space-y-2.5">
                <div className="flex items-center justify-between px-4 py-2 rounded-full bg-[#E3FAF2] dark:bg-[#133A33] text-[#18B87E] dark:text-[#4AE3B5] text-[13px] font-extrabold">
                  <span>Đã hoàn thành</span>
                  <span className="tabular-nums">{displayCards.length}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2 rounded-full bg-[#F1F3F8] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-[13px] font-extrabold">
                  <span>Thẻ còn lại</span>
                  <span className="tabular-nums">0</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDeckCompleted(false);
                resetToFrontWithSlide('prev');
              }}
              className="mt-2 inline-flex items-center gap-2 text-[13.5px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại câu hỏi cuối cùng</span>
            </button>
          </div>

          {/* Right: Next steps (buttons aligned flush with top of "Đã hoàn thành" pill) */}
          <div className="md:col-span-6 space-y-4">
            <h3 className="text-[17px] sm:text-[18px] font-extrabold tracking-tight text-[#586380] dark:text-[#A8B1D1]">
              Bước tiếp theo
            </h3>

            <div className="pt-[11px] space-y-3">
              <button
                type="button"
                onClick={() => onSelectLearnMode?.()}
                className="w-full h-[49px] sm:h-[53px] px-6 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white font-bold text-[15px] inline-flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer"
              >
                <DeckPracticeQuestionsSvg className="w-5 h-5 text-white shrink-0" />
                <span>Thực hành với câu hỏi</span>
              </button>

              <button
                type="button"
                onClick={handleRestartDeck}
                className="w-full h-[49px] sm:h-[53px] px-6 rounded-full bg-[#F1F3F8] hover:bg-[#E4E7F2] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#586380] hover:text-[#282E3E] dark:text-[#CBD5E1] dark:hover:text-white font-bold text-[15px] inline-flex items-center justify-center transition cursor-pointer"
              >
                <span>Học lại thẻ ghi nhớ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const cardMedia = parseCardMedia(activeCard);
  const frontSide = startWithDef ? 'definition' : 'term';
  const backSide = startWithDef ? 'term' : 'definition';

  const frontImageUrl = frontSide === 'term' ? cardMedia.termImageUrl : cardMedia.defImageUrl;
  const backImageUrl = backSide === 'term' ? cardMedia.termImageUrl : cardMedia.defImageUrl;

  const frontHasText = frontSide === 'term' ? cardMedia.hasTermText : cardMedia.hasDefText;
  const backHasText = backSide === 'term' ? cardMedia.hasTermText : cardMedia.hasDefText;

  const frontDisplayText = frontSide === 'term'
    ? (cardMedia.hasTermText ? cardMedia.termText : (frontImageUrl ? '' : getFrontText(activeCard)))
    : (cardMedia.hasDefText ? cardMedia.defText : (frontImageUrl ? '' : getFrontText(activeCard)));

  const backDisplayText = backSide === 'term'
    ? (cardMedia.hasTermText ? cardMedia.termText : (backImageUrl ? '' : getBackText(activeCard)))
    : (cardMedia.hasDefText ? cardMedia.defText : (backImageUrl ? '' : getBackText(activeCard)));

  const frontDisplayHtml = frontSide === 'term'
    ? sanitizeCardRichHtml(activeCard.termHtml)
    : sanitizeCardRichHtml(activeCard.defHtml);
  const backDisplayHtml = backSide === 'term'
    ? sanitizeCardRichHtml(activeCard.termHtml)
    : sanitizeCardRichHtml(activeCard.defHtml);

  const renderFaceBody = (text, html, imageUrl, hasText, altLabel, side) => {
    const handleImageClick = (e) => {
      e.stopPropagation();
      if (didDragRef.current) {
        didDragRef.current = false;
        return;
      }
      openImageZoom(imageUrl, altLabel, e.currentTarget);
    };

    const textWeightClass = side === 'term' ? 'font-medium' : 'font-normal';
    const richTextClasses = `text-2xl sm:text-[32px] ${textWeightClass} text-[#282E3E] dark:text-white leading-snug break-words whitespace-pre-wrap max-w-full [&_b]:font-extrabold [&_strong]:font-extrabold`;

    // Case 1: Image only (no text or placeholder '...') -> vertically dead-centered large landscape frame + zoomable
    if (imageUrl && !hasText) {
      return (
        <div className="w-full h-full flex items-center justify-center px-6 py-12">
          <div className="w-[min(450px,84%)] h-[265px] sm:h-[302px] rounded-[10px] overflow-hidden flex items-center justify-center">
            <img
              src={imageUrl}
              alt={altLabel}
              draggable={false}
              onClick={handleImageClick}
              title="Nhấn để phóng to ảnh"
              className="w-full h-full object-cover cursor-zoom-in select-none"
            />
          </div>
        </div>
      );
    }

    // Case 2: Both text AND image -> vertically dead-centered 2-column split, large landscape image + zoomable
    if (imageUrl && hasText) {
      return (
        <div className="w-full h-full grid grid-cols-1 sm:grid-cols-2 items-center gap-6 px-8 sm:px-12 py-12 overflow-y-auto">
          <div className="flex items-center justify-center">
            {html ? (
              <p
                className={`${richTextClasses} text-center`}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <p className={`${richTextClasses} text-center`}>{text}</p>
            )}
          </div>
          <div className="flex items-center justify-center">
            <div className="w-[290px] sm:w-[355px] max-w-full h-[205px] sm:h-[246px] rounded-[10px] overflow-hidden flex items-center justify-center">
              <img
                src={imageUrl}
                alt={altLabel}
                draggable={false}
                onClick={handleImageClick}
                title="Nhấn để phóng to ảnh"
                className="w-full h-full object-cover cursor-zoom-in select-none"
              />
            </div>
          </div>
        </div>
      );
    }

    // Case 3: Text only -> vertically dead-centered inside card
    return (
      <div className="w-full h-full flex flex-col items-center justify-center px-8 py-12 text-center overflow-y-auto">
        {html ? (
          <p className={richTextClasses} dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <p className={richTextClasses}>{text}</p>
        )}
      </div>
    );
  };

  const renderTopRightActions = (faceText, faceLang, speakKey, canSpeakText) => (
    <div className="flex items-center gap-1.5">
      {isOwner && setId && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditCard?.(activeCard);
          }}
          title="Chỉnh sửa thẻ"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition cursor-pointer"
        >
          <Pencil className="w-[14px] h-[14px]" strokeWidth={2} />
        </button>
      )}

      {tts?.isSupported && canSpeakText && !isFormulaFace(faceText, faceLang) && (
        <button
          type="button"
          title="Phát âm (Phím A)"
          onClick={(e) => {
            e.stopPropagation();
            tts.speak(faceText, faceLang, speakKey);
          }}
          className={`w-8 h-8 rounded-full flex items-center justify-center border-2 focus:border-[#94A1FF] focus:outline-none transition cursor-pointer ${
            tts.speakingKey === speakKey
              ? 'border-[#94A1FF] bg-[#EDEFF4] text-[#282E3E] dark:bg-[#2E3856] dark:text-white'
              : 'border-transparent text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
          }`}
        >
          <Volume2 className="w-[15px] h-[15px]" strokeWidth={2} />
        </button>
      )}

      <button
        type="button"
        disabled={togglingStarId === activeCard.id}
        title={isStarred ? 'Bỏ gắn sao (Phím S)' : 'Gắn sao thẻ khó (Phím S)'}
        onClick={(e) => {
          e.stopPropagation();
          onToggleStar?.(activeCard);
        }}
        className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#EDEFF4] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition cursor-pointer"
      >
        <Star
          className={`w-[15px] h-[15px] ${
            isStarred
              ? 'fill-[#FFCD1F] text-[#FFCD1F]'
              : 'fill-[#586380] text-[#586380] dark:fill-[#A8B1D1] dark:text-[#A8B1D1]'
          }`}
          strokeWidth={1.8}
        />
      </button>
    </div>
  );

  const frontSpeakKey = `deck-${activeCard.id}-front`;
  const backSpeakKey = `deck-${activeCard.id}-back`;

  const dragPreviewTone =
    isBasicMode && isDragging && Math.abs(dragX) > 22 ? (dragX > 0 ? 'know' : 'learning') : null;
  const activeSwipeStyle = swipeAnim
    ? BASIC_SWIPE_STYLES[swipeAnim.tone]
    : dragPreviewTone
      ? BASIC_SWIPE_STYLES[dragPreviewTone]
      : null;
  const cardSurfaceClass = activeSwipeStyle
    ? `${activeSwipeStyle.cardBg} ${activeSwipeStyle.border}`
    : 'bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856]';
  const swipeMotionClass = swipeAnim
    ? swipeAnim.dir === 'right'
      ? 'animate-fsrs-swipe-right'
      : 'animate-fsrs-swipe-left'
    : '';

  const basicFeedbackOverlay = swipeAnim && activeSwipeStyle ? (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-4 select-none">
      {activeSwipeStyle.iconType === 'check' ? (
        <CheckCircle2
          className={`w-14 h-14 ${activeSwipeStyle.text} [&_circle]:fill-current [&_path]:stroke-white dark:[&_path]:stroke-[#133A33]`}
        />
      ) : (
        <RotateCw className={`w-12 h-12 stroke-[2.5] ${activeSwipeStyle.text}`} />
      )}
      <div className={`mt-4 text-2xl sm:text-[28px] font-extrabold ${activeSwipeStyle.text}`}>
        {swipeAnim.label}
      </div>
      {swipeAnim.subtitle && (
        <div className={`mt-1.5 text-sm sm:text-base font-bold ${activeSwipeStyle.text}`}>
          {swipeAnim.subtitle}
        </div>
      )}
    </div>
  ) : null;

  const showBasicShortcutBar =
    sortMode === 'basic' && basicStudiedCount === 0 && !cardStatusBanner && !swipeAnim;

  const frontStatusBannerSlot = cardStatusBanner ? (
    <div className="absolute bottom-0 inset-x-0 z-10 bg-[#DCE2FF] dark:bg-[#2E3856] py-2.5 px-4 text-center text-xs font-bold text-[#282E3E] dark:text-white">
      {cardStatusBanner}
    </div>
  ) : showBasicShortcutBar ? (
    <div className="absolute bottom-0 inset-x-0 z-10 bg-[#D8DDFD] dark:bg-[#2E3856] py-2.5 px-4 flex items-center justify-center gap-2 text-[13px] font-normal text-[#282E3E] dark:text-[#E5E7EB]">
      <YellowKeyboardIcon className="w-[22px] h-[22px] shrink-0" />
      <span>
        <strong className="font-bold">Phím tắt</strong> &nbsp; Nhấn{' '}
        <kbd className="inline-flex items-center justify-center px-2.5 py-[3px] mx-1 rounded-[5px] bg-white dark:bg-[#202140] border-[1.5px] border-[#586380] dark:border-[#CBD5E1] font-semibold text-[12px] text-[#282E3E] dark:text-white leading-none shadow-[0_1.5px_0_#586380]">
          phím cách
        </kbd>{' '}
        hoặc nhấp vào thẻ để lật
      </span>
    </div>
  ) : null;

  const backStatusBannerSlot = cardStatusBanner ? (
    <div className="absolute bottom-0 inset-x-0 z-10 bg-[#DCE2FF] dark:bg-[#2E3856] py-2.5 px-4 text-center text-xs font-bold text-[#282E3E] dark:text-white">
      {cardStatusBanner}
    </div>
  ) : showBasicShortcutBar ? (
    <div className="absolute bottom-0 inset-x-0 z-10 bg-[#D8DDFD] dark:bg-[#2E3856] py-2.5 px-4 flex items-center justify-center gap-2 text-[13px] font-normal text-[#282E3E] dark:text-[#E5E7EB]">
      <YellowKeyboardIcon className="w-[22px] h-[22px] shrink-0" />
      <span className="inline-flex items-center flex-wrap justify-center gap-y-1">
        <strong className="font-bold mr-2">Phím tắt</strong>
        <span>Nhấn</span>
        <kbd className="inline-flex items-center justify-center w-[26px] h-[24px] mx-1.5 rounded-[5px] bg-white dark:bg-[#202140] border-[1.5px] border-[#586380] dark:border-[#CBD5E1] text-[#282E3E] dark:text-white shadow-[0_1.5px_0_#586380]">
          <ArrowLeft className="w-3.5 h-3.5 stroke-[2.2]" />
        </kbd>
        <span>để học lại hoặc</span>
        <kbd className="inline-flex items-center justify-center w-[26px] h-[24px] mx-1.5 rounded-[5px] bg-white dark:bg-[#202140] border-[1.5px] border-[#586380] dark:border-[#CBD5E1] text-[#282E3E] dark:text-white shadow-[0_1.5px_0_#586380]">
          <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" />
        </kbd>
        <span>nếu bạn biết câu trả lời</span>
      </span>
    </div>
  ) : null;

  return (
    <div className="space-y-4">
      {/* Horizontal Slide + Drag-Swipe Wrapper + 3D Continuous Circular Flip Card */}
      <div
        key={slideKey}
        className={`${slideDirection} ${swipeMotionClass}`}
        style={{
          transform: dragX !== 0 ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.02}deg)` : undefined,
          transition: isDragging ? 'none' : 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          role="button"
          tabIndex={0}
          onClick={handleFlip}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerFinish}
          onPointerCancel={handlePointerFinish}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleFlip();
          }}
          aria-label="Lật thẻ flashcard"
          className="perspective-1000 w-full h-[365px] sm:h-[415px] cursor-pointer select-none focus:outline-none touch-pan-y"
        >
          <div
            className={`relative w-full h-full transform-style-3d ${
              skipTransition ? 'transition-none' : 'transition-transform duration-500 ease-out'
            }`}
            style={{ transform: `rotateX(${flipCount * 180}deg)` }}
          >
            {/* FRONT FACE */}
            <div
              className={`absolute inset-0 backface-hidden rounded-[20px] shadow-[0_0_22px_rgba(40,46,62,0.075),0_6px_22px_rgba(40,46,62,0.065)] flex flex-col overflow-hidden transition-colors ${cardSurfaceClass}`}
            >
              {basicFeedbackOverlay || (
                <>
                  <div className="absolute top-0 inset-x-0 z-10 px-6 pt-5 flex items-center justify-between gap-3 pointer-events-none">
                    <div className="pointer-events-auto max-w-[72%]">
                      {(activeCard.hint?.trim() || backHasText) && (
                        <button
                          type="button"
                          onClick={handleToggleHint}
                          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[14px] font-semibold max-w-full transition cursor-pointer ${
                            showHint
                              ? 'bg-[#EDEFF4] hover:bg-[#E2E6F0] text-[#1A1D28] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] dark:text-white'
                              : 'text-[#282E3E] hover:bg-[#F6F7FB] dark:text-[#E2E8F0] dark:hover:bg-[#2E3856]'
                          }`}
                        >
                          <Lightbulb className="w-[17px] h-[17px] shrink-0 text-[#282E3E] dark:text-[#E2E8F0]" />
                          <span className="truncate">
                            {showHint ? getHintText(activeCard) : 'Hiển thị gợi ý'}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="pointer-events-auto">
                      {renderTopRightActions(frontDisplayText, getFrontLang(), frontSpeakKey, frontHasText)}
                    </div>
                  </div>

                  {renderFaceBody(frontDisplayText, frontDisplayHtml, frontImageUrl, frontHasText, frontDisplayText || 'Ảnh mặt trước', frontSide)}

                  {/* Card Bottom Status Banner (Play / Shuffle / Basic Sort Shortcut) */}
                  {frontStatusBannerSlot}
                </>
              )}
            </div>

            {/* BACK FACE (no blue "Định nghĩa" label) */}
            <div
              className={`absolute inset-0 backface-hidden rotate-x-180 rounded-[20px] shadow-[0_0_22px_rgba(40,46,62,0.075),0_6px_22px_rgba(40,46,62,0.065)] flex flex-col overflow-hidden transition-colors ${cardSurfaceClass}`}
            >
              {basicFeedbackOverlay || (
                <>
                  <div className="absolute top-0 inset-x-0 z-10 px-6 pt-5 flex items-center justify-end gap-3 pointer-events-none">
                    <div className="pointer-events-auto">
                      {renderTopRightActions(backDisplayText, getBackLang(), backSpeakKey, backHasText)}
                    </div>
                  </div>

                  {renderFaceBody(backDisplayText, backDisplayHtml, backImageUrl, backHasText, backDisplayText || 'Ảnh mặt sau', backSide)}

                  {backStatusBannerSlot}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Controls Bar (Matches Images 1 & 3) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Left: Sắp xếp thẻ ghi nhớ (+2px height -> h-[46px], CRUD-style focus border after closing modal) */}
        <button
          ref={sortBtnRef}
          type="button"
          onClick={() => setSortModalOpen(true)}
          className="h-[46px] px-6 rounded-full bg-[#ECEFFF] hover:bg-[#E0E4FF] border-2 border-transparent focus:border-[#94A1FF] active:border-[#94A1FF] focus:outline-none dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] text-sm font-bold transition"
        >
          Sắp xếp thẻ ghi nhớ
        </button>

        {/* Center: Prev / Next pills (ArrowLeft/ArrowRight in browse mode, Learning X / Know Check +1 size in basic mode) */}
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => (sortMode === 'basic' ? handleBasicClassify('learning') : goPrev())}
            disabled={
              sortMode === 'basic'
                ? displayCards.length === 0 || Boolean(swipeAnim)
                : displayCards.length <= 1 || safeIndex <= 0
            }
            aria-label={sortMode === 'basic' ? 'Đang học / Học lại' : 'Thẻ trước'}
            title={sortMode === 'basic' ? 'Chưa thuộc / Học lại (Phím ← hoặc 1)' : 'Thẻ trước'}
            className={`w-[75px] h-[48px] rounded-full bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:border-[#94A1FF] focus:border-[#94A1FF] active:border-[#94A1FF] focus:outline-none dark:hover:border-[#94A1FF] hover:bg-[#EDEFF6] dark:hover:bg-[#2E3856] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-transparent flex items-center justify-center transition ${
              sortMode === 'browse' ? 'text-[#586380] dark:text-[#CBD5E1]' : 'text-[#D9531E]'
            }`}
          >
            {sortMode === 'browse' ? (
              <ArrowLeft className="w-[24px] h-[24px] stroke-[2.1]" />
            ) : (
              <X className="w-[24px] h-[24px] stroke-[2.5]" />
            )}
          </button>

          <span className="min-w-[54px] text-center text-sm font-bold text-[#586380] dark:text-[#CBD5E1] tabular-nums">
            {safeIndex + 1} / {displayCards.length}
          </span>

          <button
            type="button"
            onClick={() => (sortMode === 'basic' ? handleBasicClassify('know') : goNext())}
            disabled={
              sortMode === 'basic'
                ? displayCards.length === 0 || Boolean(swipeAnim)
                : displayCards.length === 0
            }
            aria-label={sortMode === 'basic' ? 'Đã thuộc' : 'Thẻ tiếp theo'}
            title={sortMode === 'basic' ? 'Đã thuộc (Phím → hoặc 2)' : 'Thẻ tiếp theo'}
            className={`w-[75px] h-[48px] rounded-full bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:border-[#94A1FF] focus:border-[#94A1FF] active:border-[#94A1FF] focus:outline-none dark:hover:border-[#94A1FF] hover:bg-[#EDEFF6] dark:hover:bg-[#2E3856] disabled:opacity-40 disabled:hover:border-transparent flex items-center justify-center transition ${
              sortMode === 'browse' ? 'text-[#586380] dark:text-[#CBD5E1]' : 'text-[#18AE79]'
            }`}
          >
            {sortMode === 'browse' ? (
              <ArrowRight className="w-[24px] h-[24px] stroke-[2.1]" />
            ) : (
              <Check className="w-[24px] h-[24px] stroke-[2.6]" />
            )}
          </button>
        </div>

        {/* Right 4 Buttons: Undo in Basic mode / Play in Browse mode + Shuffle + Settings + Fullscreen */}
        <div className="flex items-center gap-[7px]">
          {sortMode === 'basic' ? (
            <button
              type="button"
              disabled={(basicUndoStack.length === 0 && safeIndex <= 0) || Boolean(swipeAnim)}
              onClick={handleBasicUndo}
              title="Hoàn tác thẻ vừa phân loại (Phím Z)"
              aria-label="Hoàn tác"
              className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] disabled:opacity-40 disabled:cursor-not-allowed text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1] flex items-center justify-center transition"
            >
              <Undo2 className="w-[18px] h-[18px]" />
            </button>
          ) : (
            <button
              type="button"
              disabled={displayCards.length <= 1}
              onClick={handleTogglePlay}
              title={isPlaying ? 'Tạm dừng tự động chạy' : 'Bắt đầu tự động chạy'}
              aria-label={isPlaying ? 'Tạm dừng' : 'Bắt đầu'}
              className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition ${
                isPlaying
                  ? 'bg-[#EDEFFF] text-[#4255FF] border-[#94A1FF] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'bg-[#F6F7FB] border-transparent hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1]'
              }`}
            >
              {isPlaying ? <Pause className="w-[17px] h-[17px] fill-current" /> : <Play className="w-[17px] h-[17px] fill-current" />}
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleShuffle}
            disabled={cards.length <= 1}
            title="Trộn thẻ"
            aria-label="Trộn thẻ"
            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center transition ${
              isShuffled
                ? 'bg-[#EDEFFF] text-[#4255FF] border-[#94A1FF] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                : 'bg-[#F6F7FB] border-transparent hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1]'
            }`}
          >
            <Shuffle className="w-[19px] h-[19px]" strokeWidth={2.1} />
          </button>

          <button
            type="button"
            onClick={() => setOptionsModalOpen(true)}
            title="Tùy chọn"
            aria-label="Tùy chọn"
            className="w-10 h-10 rounded-full bg-transparent hover:bg-[#EDEFF4] text-[#586380] dark:bg-transparent dark:hover:bg-[#343E63] dark:text-[#A8B1D1] flex items-center justify-center transition"
          >
            <QuizletGearIcon className="w-[23px] h-[23px]" />
          </button>

          <button
            type="button"
            onClick={() => (onExpand ? onExpand() : setFullscreenOpen(true))}
            title="Mở trang học thẻ"
            aria-label="Mở trang học thẻ"
            className="w-10 h-10 rounded-full bg-transparent hover:bg-[#EDEFF4] text-[#586380] dark:bg-transparent dark:hover:bg-[#343E63] dark:text-[#A8B1D1] flex items-center justify-center transition"
          >
            <FullscreenBracketsIcon className="w-[23px] h-[23px]" />
          </button>
        </div>
      </div>

      {/* Card Progress Bar (Quizlet dark-gray fill on light-gray track) */}
      <div className="h-[2.5px] w-full bg-[#EDEFF4] dark:bg-[#2E3856] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#586380] dark:bg-[#939BB4] transition-all duration-300"
          style={{
            width: `${displayCards.length > 0 ? ((safeIndex + 1) / displayCards.length) * 100 : 0}%`,
          }}
        />
      </div>

      {/* Modals */}
      <SortFlashcardsModal
        open={sortModalOpen}
        currentMode={sortMode}
        onClose={() => {
          setSortModalOpen(false);
          requestAnimationFrame(() => sortBtnRef.current?.focus());
        }}
        onStart={(mode) => {
          if (mode === 'spaced') {
            onStartSortingMode?.(mode);
            return;
          }
          if (mode === 'basic' && sortMode !== 'basic') {
            setBasicStudiedCount(0);
            setBasicUndoStack([]);
            setBasicOutcomes({});
            setBasicFocusCardIds(null);
            setDeckCompleted(false);
            setCurrentIndex(0);
          }
          setSortMode(mode);
          onSortModeChange?.(mode);
        }}
      />

      <DeckOptionsModal
        open={optionsModalOpen}
        autoSpeak={autoSpeak}
        onToggleAutoSpeak={() => setAutoSpeak((p) => !p)}
        startWithDef={startWithDef}
        onToggleStartWithDef={() => {
          setStartWithDef((p) => !p);
          resetToFrontWithSlide('');
        }}
        trackProgress={sortMode === 'basic'}
        onToggleTrackProgress={() => {
          const nextMode = sortMode === 'basic' ? 'browse' : 'basic';
          setSortMode(nextMode);
          setDeckCompleted(false);
          setCurrentIndex(0);
          setBasicStudiedCount(0);
          setBasicUndoStack([]);
          setBasicOutcomes({});
          setBasicFocusCardIds(null);
          resetToFrontWithSlide('');
          onSortModeChange?.(nextMode);
        }}
        studyStarredOnly={studyStarredOnly}
        onToggleStudyStarredOnly={() => {
          setStudyStarredOnly((prev) => !prev);
          setBasicFocusCardIds(null);
          setDeckCompleted(false);
          setCurrentIndex(0);
          resetToFrontWithSlide('');
        }}
        starredCount={starredCardIds.length}
        onResetDeck={() => {
          setIsShuffled(false);
          setStudyStarredOnly(false);
          handleRestartDeck();
        }}
        onClose={() => setOptionsModalOpen(false)}
      />

      <FullscreenFlashcardsModal
        open={fullscreenOpen}
        title={setTitle}
        cards={displayCards}
        termLang={termLang}
        defLang={defLang}
        startWithDef={startWithDef}
        autoSpeak={autoSpeak}
        tts={tts}
        onOpenOptions={() => setOptionsModalOpen(true)}
        onSwitchToLearn={onSelectLearnMode}
        onClose={() => setFullscreenOpen(false)}
      />

      {/* Smooth Zoom-from-Thumbnail Landscape Image Lightbox (always cropped to horizontal 16:10 ratio) */}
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
