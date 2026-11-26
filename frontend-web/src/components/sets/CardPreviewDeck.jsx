import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Edit3,
  Lightbulb,
  Maximize2,
  Pause,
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

function YellowKeyboardIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.6" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.2" />
      <rect x="5" y="8.5" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="8.4" y="8.5" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="11.8" y="8.5" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="15.2" y="8.5" width="3.8" height="2" rx="0.5" fill="#713F12" />
      <rect x="5" y="11.8" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="8.4" y="11.8" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="11.8" y="11.8" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="15.2" y="11.8" width="2.2" height="2" rx="0.5" fill="#713F12" />
      <rect x="7.2" y="15" width="9.6" height="1.8" rx="0.6" fill="#713F12" />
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
  onExpand,
  onStartSortingMode,
  onBasicClassifyOutcome,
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

  // Deck options
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [startWithDef, setStartWithDef] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState([]);

  // Modals
  const [sortModalOpen, setSortModalOpen] = useState(false);
  const [sortMode, setSortMode] = useState('browse');
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  // Basic sort inline state (know/learning swipe feedback + 1st-card shortcut hint)
  const [swipeAnim, setSwipeAnim] = useState(null);
  const [basicStudiedCount, setBasicStudiedCount] = useState(0);
  const [basicUndoStack, setBasicUndoStack] = useState([]);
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

  const displayCards = useMemo(() => {
    if (!isShuffled || shuffledOrder.length !== cards.length) {
      return cards;
    }
    return shuffledOrder.map((idx) => cards[idx]).filter(Boolean);
  }, [cards, isShuffled, shuffledOrder]);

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

  useEffect(() => {
    setCurrentIndex(0);
    resetToFrontWithSlide('');
  }, [cards.length]);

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
    if (!isPlaying || displayCards.length <= 1 || fullscreenOpen) return undefined;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev < displayCards.length - 1 ? prev + 1 : 0));
      resetToFrontWithSlide('next');
    }, 3500);
    return () => clearInterval(interval);
  }, [isPlaying, displayCards.length, fullscreenOpen]);

  const handleToggleShuffle = () => {
    if (!isShuffled) {
      const indices = cards.map((_, i) => i);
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
    if (displayCards.length <= 1 || safeIndex <= 0) return;
    setCurrentIndex((prev) => Math.max(0, prev - 1));
    resetToFrontWithSlide('prev');
  };

  const goNext = () => {
    if (displayCards.length <= 1) return;
    setCurrentIndex((prev) => (prev < displayCards.length - 1 ? prev + 1 : 0));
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
      setBasicStudiedCount((c) => c + 1);
      setSwipeAnim(null);
      setCurrentIndex((prev) => (prev < displayCards.length - 1 ? prev + 1 : 0));
      resetToFrontWithSlide('next');
    }, 760);
  };

  const handleBasicUndo = () => {
    if (swipeAnim || basicUndoStack.length === 0) return;
    const last = basicUndoStack[basicUndoStack.length - 1];
    setBasicUndoStack((prev) => prev.slice(0, -1));
    setCurrentIndex(last.index);
    resetToFrontWithSlide('prev');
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
      // Strictly prevent sliding left-to-right past the first card
      if (safeIndex <= 0 && dx > 0) {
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

    if (finalDrag < -52 && displayCards.length > 1) {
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
        const text = isFlipped ? getBackText(activeCard) : getFrontText(activeCard);
        const lang = isFlipped ? getBackLang() : getFrontLang();
        tts?.speak(text, lang, `deck-${activeCard.id}-${isFlipped ? 'b' : 'f'}`);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        onToggleStar?.(activeCard);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCard, safeIndex, isFlipped, displayCards.length, fullscreenOpen, sortModalOpen, optionsModalOpen, sortMode, swipeAnim, basicUndoStack]);

  if (!activeCard) {
    return (
      <div className="bg-white dark:bg-[#202140] rounded-3xl border border-[#EDEFF4] dark:border-[#2E3856] p-10 text-center">
        <p className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
          Học phần này chưa có thẻ nào.
        </p>
      </div>
    );
  }

  const frontSpeakKey = `deck-${activeCard.id}-front`;
  const backSpeakKey = `deck-${activeCard.id}-back`;

  const activeSwipeStyle = swipeAnim ? BASIC_SWIPE_STYLES[swipeAnim.tone] : null;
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

  const statusBannerSlot = cardStatusBanner ? (
    <div className="bg-[#DCE2FF] dark:bg-[#2E3856] py-2.5 px-4 text-center text-xs font-bold text-[#282E3E] dark:text-white">
      {cardStatusBanner}
    </div>
  ) : showBasicShortcutBar ? (
    <div className="bg-[#D8DDFD] dark:bg-[#2E3856] py-2.5 px-4 flex items-center justify-center gap-2 text-[13px] font-normal text-[#282E3E] dark:text-[#E5E7EB]">
      <YellowKeyboardIcon className="w-5 h-5 shrink-0" />
      <span>
        <strong className="font-bold">Phím tắt</strong> &nbsp; Nhấn{' '}
        <kbd className="inline-flex items-center justify-center px-2 py-0.5 mx-1 rounded-[5px] bg-white dark:bg-[#202140] border-[1.5px] border-[#586380] font-semibold text-[12px] text-[#282E3E] dark:text-white leading-none shadow-[0_1px_0_#939BB4]">
          Space
        </kbd>{' '}
        hoặc nhấp vào thẻ để lật
      </span>
    </div>
  ) : (
    <div className="h-5" />
  );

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
          className="perspective-1000 w-full h-[350px] sm:h-[400px] cursor-pointer select-none focus:outline-none touch-pan-y"
        >
          <div
            className={`relative w-full h-full transform-style-3d ${
              skipTransition ? 'transition-none' : 'transition-transform duration-500 ease-out'
            }`}
            style={{ transform: `rotateX(${flipCount * 180}deg)` }}
          >
            {/* FRONT FACE */}
            <div
              className={`absolute inset-0 backface-hidden rounded-3xl shadow-[0_6px_28px_rgba(40,46,62,0.08)] flex flex-col justify-between overflow-hidden transition-colors ${cardSurfaceClass}`}
            >
              {basicFeedbackOverlay || (
                <>
                  <div className="px-6 pt-5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleToggleHint}
                      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[13px] font-semibold max-w-[75%] transition ${
                        showHint
                          ? 'bg-[#EDEFF4] hover:bg-[#E2E6F0] text-[#282E3E] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] dark:text-white'
                          : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                      }`}
                    >
                      <Lightbulb className="w-4 h-4 shrink-0 text-[#586380] dark:text-[#A8B1D1]" />
                      <span className="truncate">
                        {showHint ? getHintText(activeCard) : 'Hiển thị gợi ý'}
                      </span>
                    </button>

                    <div className="flex items-center gap-1">
                      {isOwner && setId && (
                        <Link
                          to={`/sets/${setId}/edit`}
                          onClick={(e) => e.stopPropagation()}
                          title="Chỉnh sửa thẻ"
                          className="w-9 h-9 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Link>
                      )}

                      {tts?.isSupported && (
                        <button
                          type="button"
                          title="Phát âm (Phím A)"
                          onClick={(e) => {
                            e.stopPropagation();
                            tts.speak(getFrontText(activeCard), getFrontLang(), frontSpeakKey);
                          }}
                          className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                            tts.speakingKey === frontSpeakKey
                              ? 'bg-[#EDEFFF] text-[#4255FF] ring-2 ring-[#4255FF]/30 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                              : 'text-[#586380] hover:bg-[#EDEFFF] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                          }`}
                        >
                          <Volume2 className="w-4.5 h-4.5" />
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
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                          isStarred
                            ? 'text-[#FFCD1F] bg-amber-50 dark:bg-amber-900/30'
                            : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                        }`}
                      >
                        <Star className={`w-4.5 h-4.5 ${isStarred ? 'fill-[#FFCD1F] text-[#FFCD1F]' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center px-6 text-center overflow-y-auto">
                    <p className="text-2xl sm:text-[32px] font-medium text-[#282E3E] dark:text-white leading-snug break-words max-w-full">
                      {getFrontText(activeCard)}
                    </p>
                  </div>

                  {/* Card Bottom Status Banner (Play / Shuffle / Basic Sort Shortcut) */}
                  {statusBannerSlot}
                </>
              )}
            </div>

            {/* BACK FACE */}
            <div
              className={`absolute inset-0 backface-hidden rotate-x-180 rounded-3xl shadow-[0_6px_28px_rgba(40,46,62,0.08)] flex flex-col justify-between overflow-hidden transition-colors ${cardSurfaceClass}`}
            >
              {basicFeedbackOverlay || (
                <>
                  <div className="px-6 pt-5 flex items-center justify-between gap-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#4255FF] dark:text-[#8E9BFF]">
                      {startWithDef ? 'Thuật ngữ' : 'Định nghĩa'}
                    </span>

                    <div className="flex items-center gap-1">
                      {isOwner && setId && (
                        <Link
                          to={`/sets/${setId}/edit`}
                          onClick={(e) => e.stopPropagation()}
                          title="Chỉnh sửa thẻ"
                          className="w-9 h-9 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856] transition"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Link>
                      )}

                      {tts?.isSupported && (
                        <button
                          type="button"
                          title="Phát âm mặt sau (Phím A)"
                          onClick={(e) => {
                            e.stopPropagation();
                            tts.speak(getBackText(activeCard), getBackLang(), backSpeakKey);
                          }}
                          className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                            tts.speakingKey === backSpeakKey
                              ? 'bg-[#EDEFFF] text-[#4255FF] ring-2 ring-[#4255FF]/30 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                              : 'text-[#586380] hover:bg-[#EDEFFF] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                          }`}
                        >
                          <Volume2 className="w-4.5 h-4.5" />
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
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                          isStarred
                            ? 'text-[#FFCD1F] bg-amber-50 dark:bg-amber-900/30'
                            : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#2E3856]'
                        }`}
                      >
                        <Star className={`w-4.5 h-4.5 ${isStarred ? 'fill-[#FFCD1F] text-[#FFCD1F]' : ''}`} />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center px-6 gap-4 overflow-y-auto">
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-5">
                      <p className="text-xl sm:text-[28px] font-normal text-[#282E3E] dark:text-white text-center leading-relaxed break-words max-w-xl">
                        {getBackText(activeCard)}
                      </p>
                      {activeCard.imageUrl && (
                        <img
                          src={activeCard.imageUrl}
                          alt={activeCard.term}
                          className="w-32 h-32 sm:w-40 sm:h-40 object-cover rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shrink-0"
                        />
                      )}
                    </div>
                  </div>

                  {statusBannerSlot}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Controls Bar (Matches Images 1 & 3) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Left: Sắp xếp thẻ ghi nhớ (same height & font size as Học với bạn bè) */}
        <button
          type="button"
          onClick={() => setSortModalOpen(true)}
          className="h-11 px-6 rounded-full bg-[#ECEFFF] hover:bg-[#E0E4FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] text-sm font-bold transition"
        >
          Sắp xếp thẻ ghi nhớ
        </button>

        {/* Center: Prev / Next pills (ArrowLeft/ArrowRight in browse mode, Learning X / Know Check in basic mode) */}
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
            className={`w-[78px] h-[48px] rounded-full bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:border-[#4255FF] active:border-[#4255FF] dark:hover:border-[#8E9BFF] hover:bg-[#EDEFF6] dark:hover:bg-[#2E3856] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-transparent flex items-center justify-center transition ${
              sortMode === 'browse' ? 'text-[#282E3E] dark:text-[#E2E8F0]' : 'text-[#D9531E]'
            }`}
          >
            {sortMode === 'browse' ? (
              <ArrowLeft className="w-5 h-5 stroke-[2]" />
            ) : (
              <X className="w-5 h-5 stroke-[2.5]" />
            )}
          </button>

          <span className="min-w-[54px] text-center text-sm font-bold text-[#282E3E] dark:text-white tabular-nums">
            {safeIndex + 1} / {displayCards.length}
          </span>

          <button
            type="button"
            onClick={() => (sortMode === 'basic' ? handleBasicClassify('know') : goNext())}
            disabled={
              sortMode === 'basic'
                ? displayCards.length === 0 || Boolean(swipeAnim)
                : displayCards.length <= 1
            }
            aria-label={sortMode === 'basic' ? 'Đã thuộc' : 'Thẻ tiếp theo'}
            title={sortMode === 'basic' ? 'Đã thuộc (Phím → hoặc 2)' : 'Thẻ tiếp theo'}
            className={`w-[78px] h-[48px] rounded-full bg-[#F6F7FB] dark:bg-[#202140] border-2 border-transparent hover:border-[#4255FF] active:border-[#4255FF] dark:hover:border-[#8E9BFF] hover:bg-[#EDEFF6] dark:hover:bg-[#2E3856] disabled:opacity-40 disabled:hover:border-transparent flex items-center justify-center transition ${
              sortMode === 'browse' ? 'text-[#282E3E] dark:text-[#E2E8F0]' : 'text-[#18AE79]'
            }`}
          >
            {sortMode === 'browse' ? (
              <ArrowRight className="w-5 h-5 stroke-[2]" />
            ) : (
              <Check className="w-5 h-5 stroke-[2.6]" />
            )}
          </button>
        </div>

        {/* Right 4 Buttons: Undo in Basic mode / Play in Browse mode + Shuffle + Settings + Fullscreen */}
        <div className="flex items-center gap-[7px]">
          {sortMode === 'basic' ? (
            <button
              type="button"
              disabled={basicUndoStack.length === 0 || Boolean(swipeAnim)}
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
              className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                isPlaying
                  ? 'bg-[#EDEFFF] text-[#4255FF] ring-2 ring-[#4255FF] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1]'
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
            className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
              isShuffled
                ? 'bg-[#EDEFFF] text-[#4255FF] ring-2 ring-[#4255FF] hover:bg-[#E2E6F0] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                : 'bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1]'
            }`}
          >
            <Shuffle className="w-[17px] h-[17px]" />
          </button>

          <button
            type="button"
            onClick={() => setOptionsModalOpen(true)}
            title="Tùy chọn"
            aria-label="Tùy chọn"
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1] flex items-center justify-center transition"
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => (onExpand ? onExpand() : setFullscreenOpen(true))}
            title="Mở trang học thẻ"
            aria-label="Mở trang học thẻ"
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#E2E6F0] text-[#586380] dark:bg-[#202140] dark:hover:bg-[#343E63] dark:text-[#A8B1D1] flex items-center justify-center transition"
          >
            <Maximize2 className="w-[17px] h-[17px]" />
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
        onClose={() => setSortModalOpen(false)}
        onStart={(mode) => {
          if (mode === 'basic' && sortMode !== 'basic') {
            setBasicStudiedCount(0);
            setBasicUndoStack([]);
          }
          setSortMode(mode);
          if (mode === 'spaced') {
            onStartSortingMode?.(mode);
          }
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
        onResetDeck={() => {
          setIsPlaying(false);
          setIsShuffled(false);
          setCurrentIndex(0);
          setBasicStudiedCount(0);
          setBasicUndoStack([]);
          resetToFrontWithSlide('prev');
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
    </div>
  );
}
