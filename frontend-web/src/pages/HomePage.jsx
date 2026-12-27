import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Brain,
  Trophy,
  ArrowRight,
  RotateCw,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Layers,
  Folder,
  TrendingUp,
  Search,
  Gamepad2,
  Rocket,
  Grid2X2,
  CheckCircle2,
  XCircle,
  Check,
  X,
  FlaskConical,
  Snowflake,
  PieChart,
  EyeOff,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import GuestHeader from '../components/layout/GuestHeader';
import GuestFeatureDemoCarousel from '../components/home/GuestFeatureDemoCarousel';
import GuestAppDownloadSection from '../components/home/GuestAppDownloadSection';
import GuestStudentFeaturesSection from '../components/home/GuestStudentFeaturesSection';
import TeacherHomeView from '../components/home/TeacherHomeView';
import { SidebarFlashcardsIcon } from '../components/layout/SidebarIcons';
import AiChatDrawer from '../components/chatbot/AiChatDrawer';
import EmindFloatingButton from '../components/chatbot/EmindFloatingButton';
import { useAuthStore } from '../store/useAuthStore';
import { flashcardApi } from '../api/flashcardApi';
import { studyApi } from '../api/studyApi';
import smartflashLogo from '../assets/smartflash-logo.png';

function FreshFindsFlashcardsIcon({ className = 'w-[30px] h-[30px]' }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Front tilted hollow card */}
      <rect
        x="4.5"
        y="7.8"
        width="13.8"
        height="19.6"
        rx="2.3"
        transform="rotate(-17 4.5 7.8)"
        stroke="currentColor"
        strokeWidth="2.8"
      />
      {/* Middle fanned sliver */}
      <path
        d="M20.2 5.2L22.6 5.9C23.5 6.15 24.05 7.05 23.85 7.95L22.4 14.5C22.25 15.15 21.35 15.2 21.1 14.58L19.1 6.45C18.92 5.72 19.5 5 20.2 5.2Z"
        fill="currentColor"
      />
      {/* Back fanned sliver */}
      <path
        d="M25.6 8.3L27.5 9.25C28.25 9.65 28.55 10.55 28.2 11.3L25.75 16.5C25.45 17.1 24.6 16.95 24.55 16.28L24.15 9.4C24.1 8.6 24.9 7.95 25.6 8.3Z"
        fill="currentColor"
      />
    </svg>
  );
}
import {
  DKT_QUICK_QUESTIONS,
  FEATURED_SETS,
  GAME_MODES_PROMO,
  HOME_BANNERS,
  JUMP_BACK_IN_ITEMS,
  RECENT_SETS,
  RECOMMENDED_BY_STUDY,
} from '../data/homeMockData';

const GENERAL_KNOWLEDGE_QUESTIONS = [
  {
    id: 'gk-1',
    prompt: 'Một con bạch tuộc có bao nhiêu trái tim?',
    options: ['7', '206', '3', '0°C'],
    correctIndex: 2,
  },
  {
    id: 'gk-2',
    prompt: 'Hành tinh nào lớn nhất trong Hệ Mặt Trời?',
    options: ['Sao Thổ', 'Sao Mộc', 'Sao Hải Vương', 'Trái Đất'],
    correctIndex: 1,
  },
  {
    id: 'gk-3',
    prompt: 'Nguyên tố hóa học nào có ký hiệu là Au?',
    options: ['Bạc', 'Nhôm', 'Vàng', 'Đồng'],
    correctIndex: 2,
  },
  {
    id: 'gk-4',
    prompt: 'Đại dương nào có diện tích lớn nhất trên Trái Đất?',
    options: ['Ấn Độ Dương', 'Đại Tây Dương', 'Bắc Băng Dương', 'Thái Bình Dương'],
    correctIndex: 3,
  },
  {
    id: 'gk-5',
    prompt: 'Thủ đô của Nhật Bản là thành phố nào?',
    options: ['Osaka', 'Kyoto', 'Tokyo', 'Yokohama'],
    correctIndex: 2,
  },
];

function tokenizeSetText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);
}

function rankSetsBySimilarity(candidateSets, anchorSets) {
  if (!Array.isArray(candidateSets) || candidateSets.length === 0) return [];
  if (!Array.isArray(anchorSets) || anchorSets.length === 0) return candidateSets;

  const anchorIds = new Set(anchorSets.map((s) => String(s.id)));
  const anchorCatIds = new Set(
    anchorSets.map((s) => s.categoryId).filter((cid) => cid !== null && cid !== undefined)
  );
  const anchorTags = new Set(
    anchorSets.flatMap((s) => (Array.isArray(s.tags) ? s.tags : [])).map((t) => String(t).toLowerCase())
  );
  const anchorTokens = new Set(anchorSets.flatMap((s) => tokenizeSetText(s.title)));

  const scored = candidateSets.map((cand, idx) => {
    const isAlreadyStudied = anchorIds.has(String(cand.id));
    let score = isAlreadyStudied ? -1000 : 0;

    const candCatId = cand?.category?.id ?? cand?.categoryId ?? null;
    if (candCatId !== null && anchorCatIds.has(candCatId)) {
      score += 50;
    }

    const candTags = Array.isArray(cand?.tags) ? cand.tags : [];
    candTags.forEach((tag) => {
      if (anchorTags.has(String(tag).toLowerCase())) score += 20;
    });

    const candTokens = tokenizeSetText(cand?.title);
    candTokens.forEach((tok) => {
      if (anchorTokens.has(tok)) score += 12;
    });

    score += Math.min(10, Number(cand?.viewCount || 0) / 10);
    return { cand, score, idx };
  });

  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx));
  const nonStudied = scored.filter((x) => !anchorIds.has(String(x.cand.id))).map((x) => x.cand);
  return nonStudied.length >= 3 ? nonStudied : scored.map((x) => x.cand);
}

export default function HomePage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuthStore();

  // Guest flip card state
  const [previewFlipped, setPreviewFlipped] = useState(false);

  // Jump back in carousel state
  const [jumpIndex, setJumpIndex] = useState(0);
  const jumpTrackRef = useRef(null);

  // Interactive DKT quick quiz state
  const [questionIdx, setQuestionIdx] = useState(0);
  const [questionIdx2, setQuestionIdx2] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);

  // General Knowledge quick quiz state (Block 9)
  const [gkQuestionIdx, setGkQuestionIdx] = useState(0);
  const [gkSelectedOption, setGkSelectedOption] = useState(null);

  // Active game promo tab ('match' | 'blast' | 'blocks')
  const [activeGameId, setActiveGameId] = useState('match');

  // Floating AI helper modal state
  const [aiHelperOpen, setAiHelperOpen] = useState(false);
  const [guestScrolled, setGuestScrolled] = useState(false);
  const guestCtaRowRef = useRef(null);
  const guestDemoSectionRef = useRef(null);
  const isAutoSnappingRef = useRef(false);
  const [guestAudience, setGuestAudience] = useState('student'); // 'student' | 'teacher'
  const [guestSearchQuery, setGuestSearchQuery] = useState('');
  const [guestSearchFocused, setGuestSearchFocused] = useState(false);
  const [guestPlaceholderIdx, setGuestPlaceholderIdx] = useState(0);

  const guestSearchTopics = useMemo(
    () => [
      '"Kinh tế chính trị"',
      '"Lịch sử Đảng"',
      '"Tư tưởng Hồ Chí Minh"',
      '"Tiếng Trung HSK 1"',
      '"Thông tin cơ bản về ELearnX"',
    ],
    []
  );

  useEffect(() => {
    if ((isAuthenticated && user) || guestSearchQuery.trim() !== '' || guestSearchFocused) {
      return undefined;
    }
    const timer = setInterval(() => {
      setGuestPlaceholderIdx((prev) => (prev + 1) % guestSearchTopics.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [isAuthenticated, user, guestSearchQuery, guestSearchFocused, guestSearchTopics.length]);

  useEffect(() => {
    if (isAuthenticated && user) return undefined;
    let lastY = window.scrollY;
    let snapTimer = null;

    const onScroll = () => {
      const currentY = window.scrollY;
      setGuestScrolled(currentY > 220);

      const scrollingDown = currentY > lastY;
      lastY = currentY;

      if (snapTimer) clearTimeout(snapTimer);
      if (isAutoSnappingRef.current || !scrollingDown) return;

      snapTimer = setTimeout(() => {
        const ctaEl = guestCtaRowRef.current;
        const demoEl = guestDemoSectionRef.current;
        if (!ctaEl || !demoEl) return;

        const ctaRect = ctaEl.getBoundingClientRect();
        const demoRect = demoEl.getBoundingClientRect();
        const headerHeight = 64;

        // If user scrolled past the 3 sign-in buttons and stopped before the demo section top
        if (ctaRect.bottom < headerHeight + 24 && demoRect.top > headerHeight + 12 && demoRect.top < window.innerHeight) {
          isAutoSnappingRef.current = true;
          window.scrollTo({
            top: window.scrollY + demoRect.top - headerHeight,
            behavior: 'smooth',
          });
          setTimeout(() => {
            isAutoSnappingRef.current = false;
          }, 700);
        }
      }, 220);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (snapTimer) clearTimeout(snapTimer);
    };
  }, [isAuthenticated, user]);

  // User study progress state (null = loading, false = never studied, true = has study history)
  const [recentSets, setRecentSets] = useState([]);
  const [continueItems, setContinueItems] = useState([]);
  const [upNextSlots] = useState(() => {
    const first = Math.floor(Math.random() * 6);
    let second = Math.floor(Math.random() * 6);
    if (second === first) second = (first + 2) % 6;
    return { flashcards: first, learn: second };
  });
  const [feedCarouselsSlots] = useState(() => {
    const first = Math.floor(Math.random() * 8);
    let second = Math.floor(Math.random() * 8);
    if (second === first) second = (first + 3) % 8;
    let third = Math.floor(Math.random() * 8);
    if (third === first || third === second) third = (second + 2) % 8;
    const fourth = Math.floor(Math.random() * 8);
    return {
      novelty: first,
      becauseStudied: second,
      becauseStudied2: third,
      learnQuestion2: fourth,
      showSecondBecauseStudied: Math.random() < 0.5,
      showSecondLearnQuestion: Math.random() < 0.5,
    };
  });
  const [teacherFeedOrder] = useState(() => {
    const base = ['nextSession', 'basedOnRecent', 'othersViewed', 'becauseStudied'];
    for (let i = base.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [base[i], base[j]] = [base[j], base[i]];
    }
    return base;
  });
  const [exploreSets, setExploreSets] = useState([]);
  const [popularQuestions, setPopularQuestions] = useState([]);

  // Dismissed promo blocks & active/recently-closed 3-dot menu state
  const [dismissedBlocks, setDismissedBlocks] = useState({});
  const [openMenuId, setOpenMenuId] = useState(null);
  const [ringMenuId, setRingMenuId] = useState(null);

  useEffect(() => {
    const handleDocClick = (e) => {
      if (!e.target.closest('[data-card-menu]')) {
        setOpenMenuId((prev) => {
          if (prev) setRingMenuId(prev);
          return null;
        });
      }
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  useEffect(() => {
    let active = true;
    if (!isAuthenticated || !user) {
      setRecentSets([]);
      return;
    }

    Promise.all([
      flashcardApi.getRecentSets({ page: 0, size: 6 }).catch(() => null),
      flashcardApi.search({ sort: 'popular', page: 0, size: 24 }).catch(() => null),
      flashcardApi.explore().catch(() => null),
    ]).then(([recentRes, popularRes, exploreRes]) => {
      if (!active) return;
      const items = recentRes?.data?.content || recentRes?.data || [];
      if (Array.isArray(items)) {
        const mappedRecents = items
          .slice(0, 6)
          .map((r) => {
            const s = r?.set || r;
            const setId = r?.setId ?? s?.id;
            if (!setId) return null;
            return {
              id: setId,
              title: s?.title || 'Học phần',
              cardCount: s?.cardCount ?? 0,
              authorName: s?.owner?.username || s?.owner?.fullName || 'eLearner',
              categoryId: s?.category?.id ?? s?.categoryId ?? null,
              tags: Array.isArray(s?.tags) ? s.tags : [],
              lastStudyMode: r?.lastStudyMode || 'FLASHCARDS',
              resumeStateJson: r?.resumeStateJson || null,
              to: `/sets/${setId}`,
            };
          })
          .filter(Boolean);
        setRecentSets(mappedRecents);

        if (mappedRecents.length > 0) {
          const buildContinueBase = (item) => {
            const isTestMode = item.lastStudyMode === 'TEST';
            const isFlashcardMode = item.lastStudyMode === 'FLASHCARDS';
            const submode = item.resumeStateJson?.activeFlashcardSubmode;
            let variant = 'learn';
            if (isTestMode) {
              variant = 'test';
            } else if (isFlashcardMode) {
              if (submode === 'fsrs') variant = 'fsrs';
              else if (submode === 'browsing' || submode === 'browse') variant = 'browsing';
              else variant = 'basic';
            }

            const fcSort = item.resumeStateJson?.flashcardSorting;
            const fsrsProg = item.resumeStateJson?.fsrsProgress;
            const fcKnown = Array.isArray(fcSort?.knowCardIds) ? fcSort.knowCardIds.length : 0;
            const fcLearning = Array.isArray(fcSort?.stillLearningCardIds)
              ? fcSort.stillLearningCardIds.length
              : 0;
            const fsrsKnown = fsrsProg?.knowCount || 0;
            const fsrsLearning = fsrsProg?.stillLearningCount || 0;
            const fsrsCompleted =
              typeof fsrsProg?.completedCount === 'number'
                ? fsrsProg.completedCount
                : fsrsKnown + fsrsLearning;
            const rawBrowseIdx =
              typeof fcSort?.currentIndex === 'number'
                ? fcSort.currentIndex + 1
                : typeof item.resumeStateJson?.currentCardIndex === 'number'
                  ? item.resumeStateJson.currentCardIndex + 1
                  : 0;

            const learnSnap = item.resumeStateJson?.adaptiveLearn;
            let learnPct =
              typeof item.resumeStateJson?.progressPercent === 'number'
                ? Math.round(item.resumeStateJson.progressPercent)
                : null;
            if (
              learnPct === null &&
              Array.isArray(learnSnap?.questions) &&
              learnSnap.questions.length > 0
            ) {
              const answeredCount = Array.isArray(learnSnap.answers)
                ? learnSnap.answers.length
                : learnSnap.currentIndex || 0;
              learnPct = Math.round((answeredCount / learnSnap.questions.length) * 100);
            }

            const total = item.cardCount || 0;
            const reviewedCount = Math.min(total, Math.max(0, rawBrowseIdx));
            const completedCount = Math.min(total, Math.max(0, fsrsCompleted));
            const knownCount = variant === 'fsrs' ? fsrsKnown : fcKnown;
            const learningCount = variant === 'fsrs' ? fsrsLearning : fcLearning;
            const isLearnDone = Boolean(
              variant === 'learn' &&
                (item.resumeStateJson?.learnCompleted || (learnPct !== null && learnPct >= 100))
            );
            const isFlashcardDone = Boolean(
              (variant === 'basic' &&
                (fcSort?.completed || (total > 0 && fcKnown + fcLearning >= total))) ||
                (variant === 'browsing' &&
                  (fcSort?.completed || (total > 0 && reviewedCount >= total))) ||
                (variant === 'fsrs' &&
                  (fsrsProg?.completed || (total > 0 && completedCount >= total)))
            );
            const isCompleted = isLearnDone || isFlashcardDone;

            const continueTo = isTestMode
              ? `/sets/${item.id}/test`
              : isLearnDone
                ? `/sets/${item.id}/test`
                : isFlashcardDone
                  ? `/sets/${item.id}/learn`
                  : variant === 'learn'
                    ? `/sets/${item.id}/learn`
                    : variant === 'fsrs'
                      ? `/sets/${item.id}/flashcards?mode=fsrs`
                      : variant === 'browsing'
                        ? `/sets/${item.id}/flashcards?mode=browsing`
                        : `/sets/${item.id}/flashcards?mode=basic`;

            return {
              id: item.id,
              title: item.title,
              categoryId: item.categoryId ?? null,
              tags: Array.isArray(item.tags) ? item.tags : [],
              variant,
              isCompleted,
              hasFcSort: Boolean(fcSort),
              hasFsrsProg: Boolean(fsrsProg),
              progressPercent: isLearnDone ? 100 : (learnPct ?? 0),
              testScorePercent: Math.round(Number(item.resumeStateJson?.lastTestScorePercent ?? 0)),
              totalCards: total,
              reviewedCount,
              completedCount,
              knownCount,
              learningCount,
              to: continueTo,
            };
          };

          const baseItems = mappedRecents.map(buildContinueBase);
          setContinueItems(baseItems);

          Promise.all(
            mappedRecents.map((item) =>
              studyApi
                .getSetMastery(item.id)
                .then((mRes) => ({ id: item.id, data: mRes?.data || null }))
                .catch(() => ({ id: item.id, data: null }))
            )
          ).then((masteries) => {
            if (!active) return;
            const masteryMap = new Map(masteries.map((m) => [m.id, m.data]));
            setContinueItems(
              mappedRecents.map((item) => {
                const base = buildContinueBase(item);
                const m = masteryMap.get(item.id);
                if (!m) return base;
                const total = m.totalCards || base.totalCards || 0;
                const known = Math.max(base.knownCount, m.masteredCount ?? 0);
                const learning = Math.max(base.learningCount, m.learningCount ?? 0);
                const studied = Math.max(0, total - (m.newCount ?? total));
                const computedPct = total > 0 ? Math.round((studied / total) * 100) : 0;
                const keepOwnCounts =
                  (base.variant === 'basic' && base.hasFcSort) ||
                  (base.variant === 'fsrs' && base.hasFsrsProg);
                return {
                  ...base,
                  totalCards: total,
                  knownCount: keepOwnCounts ? base.knownCount : known,
                  learningCount: keepOwnCounts ? base.learningCount : learning,
                  reviewedCount:
                    base.reviewedCount > 0 ? base.reviewedCount : studied,
                  completedCount: base.hasFsrsProg
                    ? base.completedCount
                    : Math.max(base.completedCount, m.masteredCount ?? 0),
                  progressPercent: base.progressPercent > 0 ? base.progressPercent : computedPct,
                };
              })
            );
          });
        } else {
          setContinueItems([]);
        }
      }

      const popularItems = popularRes?.data?.items || popularRes?.data?.content || [];
      const explorePool = [
        ...popularItems,
        ...(exploreRes?.data?.popularSets || []),
        ...(exploreRes?.data?.trendingSets || []),
        ...(exploreRes?.data?.recentSets || []),
        ...(exploreRes?.data?.featuredSets || []),
      ];
      const seenExploreIds = new Set();
      const rawExplore = [];
      for (const s of explorePool) {
        if (!s?.id || seenExploreIds.has(String(s.id))) continue;
        seenExploreIds.add(String(s.id));
        rawExplore.push(s);
      }
      if (Array.isArray(rawExplore)) {
        const topSets = rawExplore.slice(0, 24);
        setExploreSets(topSets);

        const firstSet = topSets[0];
        if (firstSet?.id) {
          flashcardApi
            .getSetById(firstSet.id)
            .then((setRes) => {
              if (!active) return;
              const cards = setRes?.data?.cards || [];
              if (cards.length < 2) return;

              const built = cards.slice(0, 5).map((card, idx) => {
                const distractors = cards
                  .filter((c) => c.id !== card.id && c.definition)
                  .map((c) => c.definition)
                  .slice(0, 3);
                const rawOptions = [card.definition, ...distractors];
                // Deterministic rotation so options aren't always at index 0
                const shift = idx % rawOptions.length;
                const options = [
                  ...rawOptions.slice(shift),
                  ...rawOptions.slice(0, shift),
                ];
                const correctIndex = options.indexOf(card.definition);
                return {
                  id: card.id,
                  setTitle: firstSet.title,
                  prompt: card.term,
                  options,
                  correctIndex,
                };
              });

              setPopularQuestions(built);
              setQuestionIdx(0);
              setSelectedOption(null);
            })
            .catch(() => {});
        }
      }
    });

    return () => {
      active = false;
    };
  }, [isAuthenticated, user]);

  const handleJumpScroll = (nextIdx) => {
    const clamped = Math.max(0, Math.min(nextIdx, JUMP_BACK_IN_ITEMS.length - 1));
    setJumpIndex(clamped);
    if (jumpTrackRef.current) {
      const cardWidth = jumpTrackRef.current.firstElementChild?.offsetWidth || 560;
      jumpTrackRef.current.scrollTo({
        left: clamped * (cardWidth + 16),
        behavior: 'smooth',
      });
    }
  };

  const handleJumpTrackScroll = () => {
    const el = jumpTrackRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.offsetWidth || 560;
    const approxIdx = Math.round(el.scrollLeft / (cardWidth + 16));
    const clamped = Math.max(0, Math.min(approxIdx, JUMP_BACK_IN_ITEMS.length - 1));
    if (clamped !== jumpIndex) setJumpIndex(clamped);
  };

  const upNextFlashcardItem = useMemo(() => {
    if (!isAuthenticated || continueItems.length === 0) return null;
    const eligible = continueItems.filter(
      (item) =>
        item &&
        item.variant !== 'basic' &&
        item.variant !== 'browsing' &&
        item.variant !== 'fsrs'
    );
    if (eligible.length === 0) return null;
    const randomIdx = Math.floor(Math.random() * eligible.length);
    return eligible[randomIdx];
  }, [isAuthenticated, continueItems]);

  const upNextFlashcardsBlock =
    upNextFlashcardItem && !dismissedBlocks.upNextFlashcards ? (
      <section>
        <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
          Tiếp theo: Thẻ ghi nhớ
        </p>

        <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
          <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between mb-[12px]">
                {/* Two-card Flashcards icon (48x48) */}
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <rect x="13" y="16" width="26" height="20" rx="4" fill="#45C4F9" />
                  <rect x="9" y="10" width="26" height="20" rx="4" fill="#4255FF" />
                </svg>

                <CardOptionsMenu
                  menuId="upNextFlashcards"
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggle={() => {
                    if (openMenuId === 'upNextFlashcards') {
                      setOpenMenuId(null);
                      setRingMenuId('upNextFlashcards');
                    } else {
                      setOpenMenuId('upNextFlashcards');
                      setRingMenuId(null);
                    }
                  }}
                  onDismiss={() => {
                    setOpenMenuId(null);
                    setDismissedBlocks((prev) => ({ ...prev, upNextFlashcards: true }));
                  }}
                />
              </div>

              <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px] truncate">
                {upNextFlashcardItem.title}
              </h2>

              <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                Lật qua lại giữa thuật ngữ và định nghĩa
              </p>
            </div>

            <Link
              to={`/sets/${upNextFlashcardItem.id}/flashcards`}
              className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
            >
              Ôn tập bằng Thẻ ghi nhớ
            </Link>
          </div>

          <img
            src={HOME_BANNERS.upNextFlashcards}
            alt="Tiếp theo: Thẻ ghi nhớ"
            className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
          />
        </div>
      </section>
    ) : null;

  const upNextLearnItem = useMemo(() => {
    if (!isAuthenticated || continueItems.length === 0) return null;
    const eligible = continueItems.filter((item) => item && item.variant !== 'learn');
    if (eligible.length === 0) return null;
    const nonDuplicate = upNextFlashcardItem
      ? eligible.filter((item) => item.id !== upNextFlashcardItem.id)
      : eligible;
    const pool = nonDuplicate.length > 0 ? nonDuplicate : eligible;
    const randomIdx = Math.floor(Math.random() * pool.length);
    return pool[randomIdx];
  }, [isAuthenticated, continueItems, upNextFlashcardItem]);

  const upNextLearnBlock =
    upNextLearnItem && !dismissedBlocks.upNextLearn ? (
      <section>
        <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
          Tiếp theo: Học
        </p>

        <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
          <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between mb-[12px]">
                {/* Learn circular icon (48x48) */}
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 48 48"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="shrink-0"
                >
                  <path
                    d="M24 9.5C15.99 9.5 9.5 15.99 9.5 24C9.5 32.01 15.99 38.5 24 38.5C27.2 38.5 30.16 37.46 32.56 35.7"
                    stroke="#4255FF"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M36.3 31.4C37.7 29.26 38.5 26.72 38.5 24C38.5 15.99 32.01 9.5 24 9.5"
                    stroke="#45C4F9"
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    strokeDasharray="2.5 6.5"
                  />
                  <circle cx="24" cy="9.5" r="2.8" fill="#4255FF" />
                  <circle cx="32.8" cy="35.5" r="2.8" fill="#4255FF" />
                </svg>

                <CardOptionsMenu
                  menuId="upNextLearn"
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggle={() => {
                    if (openMenuId === 'upNextLearn') {
                      setOpenMenuId(null);
                      setRingMenuId('upNextLearn');
                    } else {
                      setOpenMenuId('upNextLearn');
                      setRingMenuId(null);
                    }
                  }}
                  onDismiss={() => {
                    setOpenMenuId(null);
                    setDismissedBlocks((prev) => ({ ...prev, upNextLearn: true }));
                  }}
                />
              </div>

              <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px] truncate">
                {upNextLearnItem.title}
              </h2>

              <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                Ôn luyện với các câu hỏi thích ứng
              </p>
            </div>

            <Link
              to={`/sets/${upNextLearnItem.id}/learn`}
              className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
            >
              Ôn luyện bằng chế độ Học
            </Link>
          </div>

          <img
            src={HOME_BANNERS.upNextLearn}
            alt="Tiếp theo: Học"
            className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
          />
        </div>
      </section>
    ) : null;

  const hasStudiedSets = isAuthenticated && continueItems.length > 0;

  const noveltySimilarSets = useMemo(() => {
    if (!hasStudiedSets || exploreSets.length === 0) return [];
    return rankSetsBySimilarity(exploreSets, continueItems).slice(0, 6);
  }, [hasStudiedSets, exploreSets, continueItems]);

  const becauseStudiedAnchor = useMemo(() => {
    if (!hasStudiedSets) return null;
    return continueItems[0] || null;
  }, [hasStudiedSets, continueItems]);

  const becauseStudiedAnchor2 = useMemo(() => {
    if (!hasStudiedSets || continueItems.length < 2) return null;
    return continueItems[1] || null;
  }, [hasStudiedSets, continueItems]);

  const becauseStudiedSets = useMemo(() => {
    if (!becauseStudiedAnchor || exploreSets.length === 0) return [];
    return rankSetsBySimilarity(exploreSets, [becauseStudiedAnchor, ...continueItems]).slice(0, 6);
  }, [becauseStudiedAnchor, exploreSets, continueItems]);

  const becauseStudiedSets2 = useMemo(() => {
    if (!becauseStudiedAnchor2 || exploreSets.length === 0) return [];
    return rankSetsBySimilarity(exploreSets, [becauseStudiedAnchor2, ...continueItems]).slice(0, 6);
  }, [becauseStudiedAnchor2, exploreSets, continueItems]);

  const freshGameSets = useMemo(() => {
    const studiedIds = new Set(continueItems.map((c) => String(c.id)));
    const unplayed = exploreSets.filter((s) => s?.id && !studiedIds.has(String(s.id)));
    const pool = unplayed.length >= 3 ? unplayed : exploreSets;
    return {
      blocks: pool[0] || exploreSets[0] || null,
      match: pool[1] || pool[0] || exploreSets[1] || exploreSets[0] || null,
      blast: pool[2] || pool[0] || exploreSets[2] || exploreSets[0] || null,
    };
  }, [exploreSets, continueItems]);

  const noveltyCarouselBlock =
    hasStudiedSets && !dismissedBlocks.recommendedCarousel && noveltySimilarSets.length > 0 ? (
      <NewUserSetCarousel
        menuId="recommendedCarousel"
        title="Nội dung mới lạ"
        items={noveltySimilarSets.map((s) => ({
          id: s.id,
          title: s.title,
          cardCount: s.cardCount ?? 0,
          authorName: s.owner?.username || s.owner?.fullName || 'eLearner',
          learnersToday: Number(s.learnersToday ?? s.studyCountToday ?? 0) || 0,
          to: `/sets/${s.id}`,
        }))}
        openMenuId={openMenuId}
        ringMenuId={ringMenuId}
        onToggleMenu={(id) => {
          if (openMenuId === id) {
            setOpenMenuId(null);
            setRingMenuId(id);
          } else {
            setOpenMenuId(id);
            setRingMenuId(null);
          }
        }}
        onCloseMenu={(id) => {
          setOpenMenuId(null);
          if (id) setRingMenuId(id);
        }}
        onDismissSection={() => {
          setOpenMenuId(null);
          setDismissedBlocks((prev) => ({ ...prev, recommendedCarousel: true }));
        }}
      />
    ) : null;

  const becauseStudiedCarouselBlock =
    hasStudiedSets &&
    becauseStudiedAnchor &&
    !dismissedBlocks.becauseStudiedCarousel &&
    becauseStudiedSets.length > 0 ? (
      <NewUserSetCarousel
        menuId="becauseStudiedCarousel"
        eyebrow="Do bạn đã học nội dung này"
        title={becauseStudiedAnchor.title}
        items={becauseStudiedSets.map((s) => ({
          id: s.id,
          title: s.title,
          cardCount: s.cardCount ?? 0,
          authorName: s.owner?.username || s.owner?.fullName || 'eLearner',
          learnersToday: Number(s.learnersToday ?? s.studyCountToday ?? 0) || 0,
          to: `/sets/${s.id}`,
        }))}
        openMenuId={openMenuId}
        ringMenuId={ringMenuId}
        onToggleMenu={(id) => {
          if (openMenuId === id) {
            setOpenMenuId(null);
            setRingMenuId(id);
          } else {
            setOpenMenuId(id);
            setRingMenuId(null);
          }
        }}
        onCloseMenu={(id) => {
          setOpenMenuId(null);
          if (id) setRingMenuId(id);
        }}
        onDismissSection={() => {
          setOpenMenuId(null);
          setDismissedBlocks((prev) => ({ ...prev, becauseStudiedCarousel: true }));
        }}
      />
    ) : null;

  const becauseStudiedCarouselBlock2 =
    hasStudiedSets &&
    feedCarouselsSlots.showSecondBecauseStudied &&
    becauseStudiedAnchor2 &&
    !dismissedBlocks.becauseStudiedCarousel2 &&
    becauseStudiedSets2.length > 0 ? (
      <NewUserSetCarousel
        menuId="becauseStudiedCarousel2"
        eyebrow="Do bạn đã học nội dung này"
        title={becauseStudiedAnchor2.title}
        items={becauseStudiedSets2.map((s) => ({
          id: s.id,
          title: s.title,
          cardCount: s.cardCount ?? 0,
          authorName: s.owner?.username || s.owner?.fullName || 'eLearner',
          learnersToday: Number(s.learnersToday ?? s.studyCountToday ?? 0) || 0,
          to: `/sets/${s.id}`,
        }))}
        openMenuId={openMenuId}
        ringMenuId={ringMenuId}
        onToggleMenu={(id) => {
          if (openMenuId === id) {
            setOpenMenuId(null);
            setRingMenuId(id);
          } else {
            setOpenMenuId(id);
            setRingMenuId(null);
          }
        }}
        onCloseMenu={(id) => {
          setOpenMenuId(null);
          if (id) setRingMenuId(id);
        }}
        onDismissSection={() => {
          setOpenMenuId(null);
          setDismissedBlocks((prev) => ({ ...prev, becauseStudiedCarousel2: true }));
        }}
      />
    ) : null;

  const learnQuestionBlock2 =
    feedCarouselsSlots.showSecondLearnQuestion && !dismissedBlocks.learnQuestion2
      ? (() => {
          const secondSet = freshGameSets.match || exploreSets[1] || exploreSets[0];
          const learnQuestions2 = DKT_QUICK_QUESTIONS.map((q) => ({
            ...q,
            setTitle: secondSet?.title || q.setTitle,
          }));
          const activeQ2 = learnQuestions2[questionIdx2 % learnQuestions2.length];
          return (
            <HomeLearnQuestionCard
              menuId="learnQuestion2"
              eyebrow="Câu hỏi chế độ Học"
              title={activeQ2.setTitle}
              questions={learnQuestions2}
              questionIdx={questionIdx2 % learnQuestions2.length}
              onNext={() => setQuestionIdx2((prev) => (prev + 1) % learnQuestions2.length)}
              openMenuId={openMenuId}
              ringMenuId={ringMenuId}
              onToggleMenu={() => {
                if (openMenuId === 'learnQuestion2') {
                  setOpenMenuId(null);
                  setRingMenuId('learnQuestion2');
                } else {
                  setOpenMenuId('learnQuestion2');
                  setRingMenuId(null);
                }
              }}
              onDismiss={() => {
                setOpenMenuId(null);
                setDismissedBlocks((prev) => ({ ...prev, learnQuestion2: true }));
              }}
            />
          );
        })()
      : null;

  if (isAuthenticated && user) {
    if (user.role === 'TEACHER') {
      const cardIconEl = <FreshFindsFlashcardsIcon className="w-[30px] h-[30px]" />;
      const mapCarouselItem = (s) => ({
        id: s.id,
        title: s.title,
        cardCount: s.cardCount ?? 0,
        authorName: s.owner?.username || s.owner?.fullName || 'SmartFlash',
        learnersToday: Number(s.learnersToday ?? s.studyCountToday ?? 0) || 0,
        to: `/sets/${s.id}`,
      });
      const handleTeacherMenuToggle = (id) => {
        if (openMenuId === id) {
          setOpenMenuId(null);
          setRingMenuId(id);
        } else {
          setOpenMenuId(id);
          setRingMenuId(null);
        }
      };
      const handleTeacherMenuClose = (id) => {
        setOpenMenuId(null);
        if (id) setRingMenuId(id);
      };

      let teacherFreshFinds = null;
      if (hasStudiedSets && exploreSets.length > 0) {
        const anchor0 = continueItems[0];
        const anchor1 = continueItems[1] || continueItems[0];
        const anchor2 = continueItems[2] || continueItems[1] || continueItems[0];

        const usedIds = new Set();
        const pickDistinct = (candidates, limit = 6) => {
          const unique = candidates.filter((s) => s?.id && !usedIds.has(String(s.id)));
          const chosen = unique.length >= 2 ? unique.slice(0, limit) : candidates.slice(0, limit);
          chosen.forEach((s) => usedIds.add(String(s.id)));
          return chosen;
        };

        const configs = {
          nextSession: {
            menuId: 'teacherNextSession',
            eyebrow: '',
            title: 'Gợi ý cho phiên học kế tiếp',
            items: pickDistinct(rankSetsBySimilarity(exploreSets, continueItems)),
          },
          basedOnRecent: {
            menuId: 'teacherBasedOnRecent',
            eyebrow: 'Dựa trên nội dung học gần đây của bạn',
            title: anchor0?.title || 'Học phần gần đây',
            items: pickDistinct(rankSetsBySimilarity(exploreSets, [anchor0])),
          },
          othersViewed: {
            menuId: 'teacherOthersViewed',
            eyebrow: 'Những người khác đã xem',
            title: anchor1?.title || 'Học phần phổ biến',
            items: pickDistinct(rankSetsBySimilarity(exploreSets, [anchor1])),
          },
          becauseStudied: {
            menuId: 'teacherBecauseStudied',
            eyebrow: 'Do bạn đã học nội dung này',
            title: anchor2?.title || 'Nội dung liên quan',
            items: pickDistinct(rankSetsBySimilarity(exploreSets, [anchor2])),
          },
        };

        const renderedBlocks = teacherFeedOrder
          .map((key) => configs[key])
          .filter((cfg) => cfg && cfg.items.length > 0 && !dismissedBlocks[cfg.menuId])
          .map((cfg) => (
            <NewUserSetCarousel
              key={cfg.menuId}
              menuId={cfg.menuId}
              eyebrow={cfg.eyebrow}
              title={cfg.title}
              customCardIcon={cardIconEl}
              items={cfg.items.map(mapCarouselItem)}
              openMenuId={openMenuId}
              ringMenuId={ringMenuId}
              onToggleMenu={handleTeacherMenuToggle}
              onCloseMenu={handleTeacherMenuClose}
              onDismissSection={() => {
                setOpenMenuId(null);
                setDismissedBlocks((prev) => ({ ...prev, [cfg.menuId]: true }));
              }}
            />
          ));

        if (renderedBlocks.length > 0) {
          teacherFreshFinds = <div className="space-y-[48px]">{renderedBlocks}</div>;
        }
      } else if (!dismissedBlocks.teacherFreshFinds && exploreSets.length > 0) {
        teacherFreshFinds = (
          <NewUserSetCarousel
            menuId="teacherFreshFinds"
            title="Khám phá mới"
            customCardIcon={cardIconEl}
            items={exploreSets.slice(0, 6).map(mapCarouselItem)}
            openMenuId={openMenuId}
            ringMenuId={ringMenuId}
            onToggleMenu={handleTeacherMenuToggle}
            onCloseMenu={handleTeacherMenuClose}
            onDismissSection={() => {
              setOpenMenuId(null);
              setDismissedBlocks((prev) => ({ ...prev, teacherFreshFinds: true }));
            }}
          />
        );
      }

      const teacherCreateFlashcardsPromo = !dismissedBlocks.teacherCreateFlashcardsPromo ? (
        <section>
          <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
            Hãy nắm rõ những gì bạn cần biết
          </p>

          <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
            <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between mb-[12px]">
                  <svg
                    width="64"
                    height="64"
                    viewBox="0 0 48 48"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <rect
                      x="23"
                      y="11"
                      width="16"
                      height="22"
                      rx="3"
                      transform="rotate(20 23 11)"
                      fill="#45C4F9"
                    />
                    <rect
                      x="16.5"
                      y="9.5"
                      width="17"
                      height="24"
                      rx="3.2"
                      transform="rotate(4 16.5 9.5)"
                      fill="#4255FF"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <rect
                      x="7"
                      y="12.5"
                      width="19"
                      height="26"
                      rx="3.5"
                      transform="rotate(-17 7 12.5)"
                      fill="#4255FF"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                    />
                  </svg>

                  <CardOptionsMenu
                    menuId="teacherCreateFlashcardsPromo"
                    openMenuId={openMenuId}
                    ringMenuId={ringMenuId}
                    onToggle={() => {
                      if (openMenuId === 'teacherCreateFlashcardsPromo') {
                        setOpenMenuId(null);
                        setRingMenuId('teacherCreateFlashcardsPromo');
                      } else {
                        setOpenMenuId('teacherCreateFlashcardsPromo');
                        setRingMenuId(null);
                      }
                    }}
                    onDismiss={() => {
                      setOpenMenuId(null);
                      setDismissedBlocks((prev) => ({
                        ...prev,
                        teacherCreateFlashcardsPromo: true,
                      }));
                    }}
                  />
                </div>

                <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px]">
                  Tạo thẻ ghi nhớ của riêng bạn
                </h2>

                <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                  Tạo nội dung từ ghi chú của bạn
                </p>
              </div>

              <Link
                to="/sets/create?new=1"
                className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
              >
                Tạo thẻ ghi nhớ
              </Link>
            </div>

            <img
              src="/images/create-cards-promo.png"
              alt="Tạo thẻ ghi nhớ của riêng bạn"
              className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
            />
          </div>
        </section>
      ) : null;

      const teacherStaffPicks = !dismissedBlocks.teacherStaffPicks ? (
        <NewUserSetCarousel
          menuId="teacherStaffPicks"
          eyebrow="Lựa chọn của đội ngũ"
          title="Hãy thử các học phần này"
          hideLearnersPill
          items={[
            {
              id: 'staff-1',
              title: 'Thông tin cơ bản về ELearnX',
              cardCount: 9,
              authorName: 'ELearnX',
              to: '/sets/486',
            },
            {
              id: 'staff-2',
              title: 'Các câu hỏi thường gặp về ELearnX',
              cardCount: 13,
              authorName: 'ELearnX',
              to: '/sets/487',
            },
            {
              id: 'staff-3',
              title: 'Chiến lược học tập hiệu quả',
              cardCount: 12,
              authorName: 'ELearnX',
              to: '/sets/488',
            },
          ]}
          openMenuId={openMenuId}
          ringMenuId={ringMenuId}
          onToggleMenu={(id) => {
            if (openMenuId === id) {
              setOpenMenuId(null);
              setRingMenuId(id);
            } else {
              setOpenMenuId(id);
              setRingMenuId(null);
            }
          }}
          onCloseMenu={(id) => {
            setOpenMenuId(null);
            if (id) setRingMenuId(id);
          }}
          onDismissSection={() => {
            setOpenMenuId(null);
            setDismissedBlocks((prev) => ({ ...prev, teacherStaffPicks: true }));
          }}
        />
      ) : null;

      const teacherContinueLearning =
        continueItems.length > 0 && !dismissedBlocks.continueLearning ? (
          <ContinueLearningSection
            items={continueItems}
            openMenuId={openMenuId}
            ringMenuId={ringMenuId}
            onToggleMenu={(id) => {
              if (openMenuId === id) {
                setOpenMenuId(null);
                setRingMenuId(id);
              } else {
                setOpenMenuId(id);
                setRingMenuId(null);
              }
            }}
            onDismissItem={(id) => {
              setOpenMenuId(null);
              setContinueItems((prev) => prev.filter((x) => x.id !== id));
            }}
          />
        ) : null;

      return (
        <MainLayout>
          <TeacherHomeView
            continueLearningSection={teacherContinueLearning}
            recentSets={recentSets}
            freshFindsSection={teacherFreshFinds}
            createFlashcardsPromoSection={teacherCreateFlashcardsPromo}
            staffPicksSection={teacherStaffPicks}
          />
          <div className="fixed bottom-[18px] left-1/2 -translate-x-1/2 z-40 flex flex-col items-center">
            <EmindFloatingButton onClick={() => setAiHelperOpen(true)} />
          </div>
          <AiChatDrawer
            open={aiHelperOpen}
            onClose={() => setAiHelperOpen(false)}
          />
        </MainLayout>
      );
    }

    const currentQuestion = DKT_QUICK_QUESTIONS[questionIdx];
    const activeGame =
      GAME_MODES_PROMO.find((g) => g.id === activeGameId) || GAME_MODES_PROMO[0];

    return (
      <MainLayout>
        <div className="max-w-[864px] mx-auto px-5 sm:px-8 pt-6 pb-0 space-y-10">
          <div className="font-hurme space-y-[48px]">
              {/* Continue Learning Block ("Học tiếp" - above Recents) */}
              {continueItems.length > 0 && !dismissedBlocks.continueLearning && (
                <ContinueLearningSection
                  items={continueItems}
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggleMenu={(id) => {
                    if (openMenuId === id) {
                      setOpenMenuId(null);
                      setRingMenuId(id);
                    } else {
                      setOpenMenuId(id);
                      setRingMenuId(null);
                    }
                  }}
                  onDismissItem={(id) => {
                    setOpenMenuId(null);
                    setContinueItems((prev) => prev.filter((x) => x.id !== id));
                  }}
                />
              )}

              {/* Recent Sets Block (above Study with friends, max 6 sets) */}
              {recentSets.length > 0 && (
                <section>
                  <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[16px]">
                    Gần đây
                  </h2>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-0 -mx-[16px] max-w-[832px]">
                    {recentSets.slice(0, 6).map((item) => (
                      <Link
                        key={item.id}
                        to={item.to}
                        className="w-full h-[72px] p-[16px] rounded-[8px] bg-transparent hover:bg-[#F6F7FB] dark:hover:bg-[#202140] flex items-center gap-[16px] transition-colors"
                      >
                        <div className="w-[40px] h-[40px] rounded-[8px] bg-[#EAF9FF] dark:bg-[#193A4A] p-[6px] flex items-center justify-center shrink-0 text-[#008EC4] dark:text-[#45C4F9]">
                          <SidebarFlashcardsIcon className="w-[28px] h-[28px]" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-[14px] font-semibold leading-[20px] text-[#282E3E] dark:text-white truncate">
                            {item.title}
                          </div>
                          <div className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] truncate">
                            {item.cardCount} thẻ • Tác giả: {item.authorName}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              {feedCarouselsSlots.novelty === 0 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 0 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 0 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 0 && learnQuestionBlock2}

              {/* New User Block 1: Học với bạn bè */}
              {!dismissedBlocks.studyWithFriends && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Học với bạn bè
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          {/* Two stylized faces icon (52x52, #4255ff) */}
                          <svg
                            width="52"
                            height="52"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0 text-[#4255FF]"
                          >
                            {/* Left face */}
                            <path
                              d="M7 9.5C13.5 9.5 18 13.2 18.8 18.5L22.5 24.5C23 25.3 22.4 26.2 21.5 26.2H18.8V31.5C18.8 33.8 17 35.5 14.7 35.5H10.5V40.5"
                              stroke="currentColor"
                              strokeWidth="3.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <circle cx="13.5" cy="19.5" r="1.8" fill="currentColor" />
                            <path
                              d="M10.2 28.2C12 30.2 14.6 30.5 16.5 29"
                              stroke="currentColor"
                              strokeWidth="2.8"
                              strokeLinecap="round"
                            />
                            {/* Right face */}
                            <path
                              d="M23.5 9.5C30 9.5 34.5 13.2 35.3 18.5L39 24.5C39.5 25.3 38.9 26.2 38 26.2H35.3V31.5C35.3 33.8 33.5 35.5 31.2 35.5H27V40.5"
                              stroke="currentColor"
                              strokeWidth="3.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                            <circle cx="30" cy="19.5" r="1.8" fill="currentColor" />
                          </svg>

                          <CardOptionsMenu
                            menuId="studyWithFriends"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'studyWithFriends') {
                                setOpenMenuId(null);
                                setRingMenuId('studyWithFriends');
                              } else {
                                setOpenMenuId('studyWithFriends');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, studyWithFriends: true }));
                            }}
                          />
                        </div>

                        <header className="w-full md:w-[370px]">
                          <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px]">
                            Giờ đây có thể học cùng bạn bè!
                          </h2>

                          <p className="text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                            Hãy mời bạn bè tham gia bất kỳ hoạt động nào và cùng chia sẻ tiến độ cũng như kết quả với nhau!
                          </p>
                        </header>
                      </div>

                      <Link
                        to="/study-friends"
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#423ED8] hover:bg-[#3632B8] text-white text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Bắt đầu học cùng bạn bè
                      </Link>
                    </div>

                    <img
                      src="/images/study-with-friends.png"
                      alt="Học với bạn bè"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {feedCarouselsSlots.novelty === 1 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 1 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 1 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 1 && learnQuestionBlock2}

              {/* New User Block 2: Cá nhân hóa nội dung cho bạn */}
              {!dismissedBlocks.personalizeContent && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Cá nhân hóa nội dung cho bạn
                  </p>

                  <div className="w-full max-w-[800px] min-h-[187px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px]">
                    <div className="h-[40px] flex items-center justify-between mb-[12px]">
                      <img
                        src={smartflashLogo}
                        alt="ELearnX"
                        className="w-[36px] h-[36px] object-contain rounded-lg shrink-0"
                      />

                      <CardOptionsMenu
                        menuId="personalizeContent"
                        openMenuId={openMenuId}
                        ringMenuId={ringMenuId}
                        onToggle={() => {
                          if (openMenuId === 'personalizeContent') {
                            setOpenMenuId(null);
                            setRingMenuId('personalizeContent');
                          } else {
                            setOpenMenuId('personalizeContent');
                            setRingMenuId(null);
                          }
                        }}
                        onDismiss={() => {
                          setOpenMenuId(null);
                          setDismissedBlocks((prev) => ({ ...prev, personalizeContent: true }));
                        }}
                      />
                    </div>

                    <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[24px]">
                      Tìm nội dung mới nhất dựa trên kỳ thi của bạn
                    </h2>

                    <Link
                      to="/explore"
                      className="min-w-[219px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] border-[1.64px] border-transparent text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                    >
                      Cập nhật kỳ thi chuẩn hóa
                    </Link>
                  </div>
                </section>
              )}

              {feedCarouselsSlots.novelty === 2 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 2 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 2 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 2 && learnQuestionBlock2}

              {/* New User Block 3: Phổ biến với những người học khác (khi user chưa phát sinh học) */}
              {!hasStudiedSets && !dismissedBlocks.recommendedCarousel && exploreSets.length > 0 && (
                <NewUserSetCarousel
                  menuId="recommendedCarousel"
                  title="Phổ biến với những người học khác"
                  items={exploreSets.slice(0, 6).map((s) => ({
                    id: s.id,
                    title: s.title,
                    cardCount: s.cardCount ?? 0,
                    authorName: s.owner?.username || s.owner?.fullName || 'SmartFlash',
                    learnersToday: Number(s.learnersToday ?? s.studyCountToday ?? 0) || 0,
                    to: `/sets/${s.id}`,
                  }))}
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggleMenu={(id) => {
                    if (openMenuId === id) {
                      setOpenMenuId(null);
                      setRingMenuId(id);
                    } else {
                      setOpenMenuId(id);
                      setRingMenuId(null);
                    }
                  }}
                  onCloseMenu={(id) => {
                    setOpenMenuId(null);
                    if (id) setRingMenuId(id);
                  }}
                  onDismissSection={() => {
                    setOpenMenuId(null);
                    setDismissedBlocks((prev) => ({ ...prev, recommendedCarousel: true }));
                  }}
                />
              )}

              {upNextSlots.flashcards === 0 && upNextFlashcardsBlock}
              {upNextSlots.learn === 0 && upNextLearnBlock}
              {feedCarouselsSlots.novelty === 3 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 3 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 3 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 3 && learnQuestionBlock2}

              {/* New User Block 4: Biến tấu bằng một trò chơi (Khối hộp) */}
              {!dismissedBlocks.gameBlocksPromo && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Biến tấu bằng một trò chơi
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          {/* Blocks 3x3 icon (48x48) */}
                          <svg
                            width="48"
                            height="48"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            {/* Row 1 */}
                            <rect x="6" y="6" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="18.75" y="6" width="10.5" height="10.5" rx="2.5" fill="#45C4F9" />
                            {/* Row 2 */}
                            <rect x="6" y="18.75" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="18.75" y="18.75" width="10.5" height="10.5" rx="2.5" fill="#45C4F9" />
                            <rect x="31.5" y="18.75" width="10.5" height="10.5" rx="2.5" fill="#45C4F9" />
                            {/* Row 3 */}
                            <rect x="6" y="31.5" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="18.75" y="31.5" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="31.5" y="31.5" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                          </svg>

                          <CardOptionsMenu
                            menuId="gameBlocksPromo"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'gameBlocksPromo') {
                                setOpenMenuId(null);
                                setRingMenuId('gameBlocksPromo');
                              } else {
                                setOpenMenuId('gameBlocksPromo');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, gameBlocksPromo: true }));
                            }}
                          />
                        </div>

                        <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px] truncate">
                          {exploreSets[0]?.title || 'Khối hộp'}
                        </h2>

                        <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                          Nhận thêm mảnh ghép bằng cách trả lời đúng
                        </p>
                      </div>

                      <Link
                        to={freshGameSets.blocks?.id ? `/sets/${freshGameSets.blocks.id}/blocks` : '/games'}
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Chơi Khối hộp
                      </Link>
                    </div>

                    <img
                      src="/images/blocks-promo.jpg"
                      alt="Chơi Khối hộp"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {upNextSlots.flashcards === 1 && upNextFlashcardsBlock}
              {upNextSlots.learn === 1 && upNextLearnBlock}
              {feedCarouselsSlots.novelty === 4 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 4 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 4 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 4 && learnQuestionBlock2}

              {/* New User Block 5: Câu hỏi chế độ Học */}
              {!dismissedBlocks.learnQuestion && (() => {
                const learnQuestions =
                  popularQuestions.length > 0 ? popularQuestions : DKT_QUICK_QUESTIONS;
                const activeQ = learnQuestions[questionIdx % learnQuestions.length];

                return (
                  <HomeLearnQuestionCard
                    menuId="learnQuestion"
                    eyebrow="Câu hỏi chế độ Học"
                    title={activeQ.setTitle}
                    questions={learnQuestions}
                    questionIdx={questionIdx % learnQuestions.length}
                    onAnswered={() => {
                      const firstSet = exploreSets[0];
                      if (!firstSet?.id) return;
                      flashcardApi
                        .saveResumeState(firstSet.id, {
                          studyMode: 'LEARN',
                          resumeStateJson: { questionIdx },
                        })
                        .catch(() => {});
                      setRecentSets((prev) => {
                        const nextItem = {
                          id: firstSet.id,
                          title: firstSet.title,
                          cardCount: firstSet.cardCount ?? 0,
                          authorName:
                            firstSet.owner?.username || firstSet.owner?.fullName || 'eLearner',
                          to: `/sets/${firstSet.id}`,
                        };
                        return [nextItem, ...prev.filter((x) => x.id !== firstSet.id)].slice(0, 6);
                      });
                      setContinueItems((prev) => {
                        const nextContinue = {
                          id: firstSet.id,
                          title: firstSet.title,
                          variant: 'learn',
                          progressPercent: 0,
                          totalCards: firstSet.cardCount ?? 0,
                          knownCount: 0,
                          learningCount: 0,
                          to: `/sets/${firstSet.id}/learn`,
                        };
                        const existing = prev.find((x) => x.id === firstSet.id);
                        return [
                          existing ? { ...existing, variant: 'learn', to: `/sets/${firstSet.id}/learn` } : nextContinue,
                          ...prev.filter((x) => x.id !== firstSet.id),
                        ].slice(0, 6);
                      });
                    }}
                    onNext={() => setQuestionIdx((prev) => (prev + 1) % learnQuestions.length)}
                    openMenuId={openMenuId}
                    ringMenuId={ringMenuId}
                    onToggleMenu={() => {
                      if (openMenuId === 'learnQuestion') {
                        setOpenMenuId(null);
                        setRingMenuId('learnQuestion');
                      } else {
                        setOpenMenuId('learnQuestion');
                        setRingMenuId(null);
                      }
                    }}
                    onDismiss={() => {
                      setOpenMenuId(null);
                      setDismissedBlocks((prev) => ({ ...prev, learnQuestion: true }));
                    }}
                  />
                );
              })()}

              {upNextSlots.flashcards === 2 && upNextFlashcardsBlock}
              {upNextSlots.learn === 2 && upNextLearnBlock}
              {feedCarouselsSlots.novelty === 5 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 5 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 5 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 5 && learnQuestionBlock2}

              {/* New User Block 6: Biến tấu bằng một trò chơi (Ghép thẻ) */}
              {!dismissedBlocks.gameMatchPromo && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Biến tấu bằng một trò chơi
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          {/* Match 2-card overlapping icon (54x54) */}
                          <svg
                            width="54"
                            height="54"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            {/* Back royal-blue card */}
                            <rect x="4" y="6" width="28" height="20" rx="4.5" fill="#4255FF" />
                            <rect x="10" y="14" width="14" height="4" rx="2" fill="#FFFFFF" />
                            {/* Front cyan card with white separator */}
                            <rect
                              x="18"
                              y="19"
                              width="24"
                              height="18"
                              rx="4.5"
                              fill="#45C4F9"
                              stroke="#FFFFFF"
                              strokeWidth="2"
                            />
                            <rect x="24" y="26.5" width="12" height="3.2" rx="1.6" fill="#FFFFFF" />
                          </svg>

                          <CardOptionsMenu
                            menuId="gameMatchPromo"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'gameMatchPromo') {
                                setOpenMenuId(null);
                                setRingMenuId('gameMatchPromo');
                              } else {
                                setOpenMenuId('gameMatchPromo');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, gameMatchPromo: true }));
                            }}
                          />
                        </div>

                        <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px] truncate">
                          {exploreSets[1]?.title || exploreSets[0]?.title || 'Ghép thẻ'}
                        </h2>

                        <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                          Chạy đua với thời gian để ghép các thuật ngữ
                        </p>
                      </div>

                      <Link
                        to={
                          freshGameSets.match?.id
                            ? `/sets/${freshGameSets.match.id}/match`
                            : '/games'
                        }
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Chơi Ghép thẻ
                      </Link>
                    </div>

                    <img
                      src="/images/match-promo.jpg"
                      alt="Chơi Ghép thẻ"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {upNextSlots.flashcards === 3 && upNextFlashcardsBlock}
              {upNextSlots.learn === 3 && upNextLearnBlock}
              {feedCarouselsSlots.novelty === 6 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 6 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 6 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 6 && learnQuestionBlock2}

              {/* New User Block 7: Biến tấu bằng một trò chơi (Blast) */}
              {!dismissedBlocks.gameBlastPromo && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Biến tấu bằng một trò chơi
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          {/* Blast Rocket icon (56x56) matching reference */}
                          <svg
                            width="56"
                            height="56"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            {/* Left fin */}
                            <path
                              d="M17 18L10.5 22.5C9.5 23.2 9.8 24.8 11 25L16.5 26L17 18Z"
                              fill="#45C4F9"
                            />
                            {/* Right fin */}
                            <path
                              d="M30 31L25.5 37.5C24.8 38.5 23.2 38.2 23 37L22 31.5L30 31Z"
                              fill="#45C4F9"
                            />
                            {/* Exhaust / thruster */}
                            <path
                              d="M14.5 27.5L12 30.2C11.3 31 11.4 32.2 12.1 32.9L15.1 35.9C15.8 36.6 17 36.7 17.8 36L20.5 33.5L14.5 27.5Z"
                              fill="#45C4F9"
                            />
                            {/* Rocket main body */}
                            <path
                              d="M37.5 10.5C37.5 10.5 27.5 10 20 17.5C15.5 22 14 27 14 27L21 34C21 34 26 32.5 30.5 28C38 20.5 37.5 10.5 37.5 10.5Z"
                              fill="#4255FF"
                            />
                            {/* Cyan nose cone */}
                            <path
                              d="M37.5 10.5C37.5 10.5 32.5 10.3 28.2 12L36 19.8C37.7 15.5 37.5 10.5 37.5 10.5Z"
                              fill="#45C4F9"
                            />
                            {/* Circular window */}
                            <circle cx="25.5" cy="22.5" r="4" fill="#FFFFFF" />
                          </svg>

                          <CardOptionsMenu
                            menuId="gameBlastPromo"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'gameBlastPromo') {
                                setOpenMenuId(null);
                                setRingMenuId('gameBlastPromo');
                              } else {
                                setOpenMenuId('gameBlastPromo');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, gameBlastPromo: true }));
                            }}
                          />
                        </div>

                        <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px] truncate">
                          {exploreSets[2]?.title || exploreSets[0]?.title || 'Blast'}
                        </h2>

                        <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                          Bắn vào câu trả lời đúng trước khi hết thời gian
                        </p>
                      </div>

                      <Link
                        to={
                          freshGameSets.blast?.id
                            ? `/sets/${freshGameSets.blast.id}/blast`
                            : '/games'
                        }
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Chơi Blast
                      </Link>
                    </div>

                    <img
                      src="/images/blast-promo.jpg"
                      alt="Chơi Blast"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {upNextSlots.flashcards === 4 && upNextFlashcardsBlock}
              {upNextSlots.learn === 4 && upNextLearnBlock}

              {/* New User Block 8: Hãy nắm rõ những gì bạn cần biết (Tạo thẻ ghi nhớ) */}
              {!dismissedBlocks.createFlashcardsPromo && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Hãy nắm rõ những gì bạn cần biết
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          {/* Create Flashcards 3-card fanned icon (56x56) matching reference */}
                          <svg
                            width="56"
                            height="56"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            {/* Back cyan card 3 */}
                            <rect
                              x="23"
                              y="11"
                              width="16"
                              height="22"
                              rx="3"
                              transform="rotate(20 23 11)"
                              fill="#45C4F9"
                            />
                            {/* Middle royal-blue card 2 with white separator */}
                            <rect
                              x="16.5"
                              y="9.5"
                              width="17"
                              height="24"
                              rx="3.2"
                              transform="rotate(4 16.5 9.5)"
                              fill="#4255FF"
                              stroke="#FFFFFF"
                              strokeWidth="2"
                            />
                            {/* Front royal-blue card 1 with white separator */}
                            <rect
                              x="7"
                              y="12.5"
                              width="19"
                              height="26"
                              rx="3.5"
                              transform="rotate(-17 7 12.5)"
                              fill="#4255FF"
                              stroke="#FFFFFF"
                              strokeWidth="2.2"
                            />
                          </svg>

                          <CardOptionsMenu
                            menuId="createFlashcardsPromo"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'createFlashcardsPromo') {
                                setOpenMenuId(null);
                                setRingMenuId('createFlashcardsPromo');
                              } else {
                                setOpenMenuId('createFlashcardsPromo');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, createFlashcardsPromo: true }));
                            }}
                          />
                        </div>

                        <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px]">
                          Tạo thẻ ghi nhớ của riêng bạn
                        </h2>

                        <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                          Học đúng những gì có trong bài kiểm tra của bạn
                        </p>
                      </div>

                      <Link
                        to="/sets/create?new=1"
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#423ED8] hover:bg-[#3632B8] text-white text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Tạo thẻ ghi nhớ
                      </Link>
                    </div>

                    <img
                      src="/images/create-cards-promo.png"
                      alt="Tạo thẻ ghi nhớ của riêng bạn"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {upNextSlots.flashcards === 5 && upNextFlashcardsBlock}
              {upNextSlots.learn === 5 && upNextLearnBlock}
              {feedCarouselsSlots.novelty === 7 && noveltyCarouselBlock}
              {feedCarouselsSlots.becauseStudied === 7 && becauseStudiedCarouselBlock}
              {feedCarouselsSlots.becauseStudied2 === 7 && becauseStudiedCarouselBlock2}
              {feedCarouselsSlots.learnQuestion2 === 7 && learnQuestionBlock2}

              {/* New User Block 9: Câu hỏi chế độ Học — Kiến thức chung */}
              {!dismissedBlocks.generalKnowledgeQuestion && (
                <HomeLearnQuestionCard
                  menuId="generalKnowledgeQuestion"
                  eyebrow="Câu hỏi chế độ Học"
                  title="Kiến thức chung"
                  questions={GENERAL_KNOWLEDGE_QUESTIONS}
                  questionIdx={gkQuestionIdx}
                  onNext={() =>
                    setGkQuestionIdx((prev) => (prev + 1) % GENERAL_KNOWLEDGE_QUESTIONS.length)
                  }
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggleMenu={() => {
                    if (openMenuId === 'generalKnowledgeQuestion') {
                      setOpenMenuId(null);
                      setRingMenuId('generalKnowledgeQuestion');
                    } else {
                      setOpenMenuId('generalKnowledgeQuestion');
                      setRingMenuId(null);
                    }
                  }}
                  onDismiss={() => {
                    setOpenMenuId(null);
                    setDismissedBlocks((prev) => ({
                      ...prev,
                      generalKnowledgeQuestion: true,
                    }));
                  }}
                />
              )}

              {/* New User Block 10: Lựa chọn của đội ngũ (3 bộ giới thiệu hệ thống) */}
              {!dismissedBlocks.staffPicks && (
                <NewUserSetCarousel
                  menuId="staffPicks"
                  eyebrow="Lựa chọn của đội ngũ"
                  title="Hãy thử các học phần này"
                  hideLearnersPill
                  items={[
                    {
                      id: 'staff-1',
                      title: 'Thông tin cơ bản về ELearnX',
                      cardCount: 9,
                      authorName: 'ELearnX',
                      to: '/sets/486',
                    },
                    {
                      id: 'staff-2',
                      title: 'Các câu hỏi thường gặp về ELearnX',
                      cardCount: 13,
                      authorName: 'ELearnX',
                      to: '/sets/487',
                    },
                    {
                      id: 'staff-3',
                      title: 'Chiến lược học tập hiệu quả',
                      cardCount: 12,
                      authorName: 'ELearnX',
                      to: '/sets/488',
                    },
                  ]}
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggleMenu={(id) => {
                    if (openMenuId === id) {
                      setOpenMenuId(null);
                      setRingMenuId(id);
                    } else {
                      setOpenMenuId(id);
                      setRingMenuId(null);
                    }
                  }}
                  onCloseMenu={(id) => {
                    setOpenMenuId(null);
                    if (id) setRingMenuId(id);
                  }}
                  onDismissSection={() => {
                    setOpenMenuId(null);
                    setDismissedBlocks((prev) => ({ ...prev, staffPicks: true }));
                  }}
                />
              )}

              {/* New User Block 11: Khối game cố định 1 — Xin chào bằng nhiều thứ tiếng (Blast) */}
              {!dismissedBlocks.fixedBlastPromo && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Biến tấu bằng một trò chơi
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          <svg
                            width="56"
                            height="56"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            <path d="M17 18L10.5 22.5C9.5 23.2 9.8 24.8 11 25L16.5 26L17 18Z" fill="#45C4F9" />
                            <path d="M30 31L25.5 37.5C24.8 38.5 23.2 38.2 23 37L22 31.5L30 31Z" fill="#45C4F9" />
                            <path d="M14.5 27.5L12 30.2C11.3 31 11.4 32.2 12.1 32.9L15.1 35.9C15.8 36.6 17 36.7 17.8 36L20.5 33.5L14.5 27.5Z" fill="#45C4F9" />
                            <path d="M37.5 10.5C37.5 10.5 27.5 10 20 17.5C15.5 22 14 27 14 27L21 34C21 34 26 32.5 30.5 28C38 20.5 37.5 10.5 37.5 10.5Z" fill="#4255FF" />
                            <path d="M37.5 10.5C37.5 10.5 32.5 10.3 28.2 12L36 19.8C37.7 15.5 37.5 10.5 37.5 10.5Z" fill="#45C4F9" />
                            <circle cx="25.5" cy="22.5" r="4" fill="#FFFFFF" />
                          </svg>

                          <CardOptionsMenu
                            menuId="fixedBlastPromo"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'fixedBlastPromo') {
                                setOpenMenuId(null);
                                setRingMenuId('fixedBlastPromo');
                              } else {
                                setOpenMenuId('fixedBlastPromo');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, fixedBlastPromo: true }));
                            }}
                          />
                        </div>

                        <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px]">
                          Xin chào bằng nhiều thứ tiếng
                        </h2>

                        <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                          Bắn vào câu trả lời đúng trước khi hết thời gian
                        </p>
                      </div>

                      <Link
                        to="/explore?mode=blast"
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Chơi Blast
                      </Link>
                    </div>

                    <img
                      src="/images/blast-promo.jpg"
                      alt="Xin chào bằng nhiều thứ tiếng"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {/* New User Block 12: Khối game cố định 2 — Quốc kỳ thế giới (Khối hộp) */}
              {!dismissedBlocks.fixedBlocksPromo && (
                <section>
                  <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[16px]">
                    Biến tấu bằng một trò chơi
                  </p>

                  <div className="w-full max-w-[800px] min-h-[255px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[16px] text-[#282E3E] dark:text-white leading-[26px] flex flex-col md:flex-row md:items-center md:justify-between gap-[24px]">
                    <div className="w-full md:w-[370px] md:h-[220px] flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between mb-[12px]">
                          <svg
                            width="48"
                            height="48"
                            viewBox="0 0 48 48"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            aria-hidden="true"
                            className="shrink-0"
                          >
                            <rect x="6" y="6" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="18.75" y="6" width="10.5" height="10.5" rx="2.5" fill="#45C4F9" />
                            <rect x="6" y="18.75" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="18.75" y="18.75" width="10.5" height="10.5" rx="2.5" fill="#45C4F9" />
                            <rect x="31.5" y="18.75" width="10.5" height="10.5" rx="2.5" fill="#45C4F9" />
                            <rect x="6" y="31.5" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="18.75" y="31.5" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                            <rect x="31.5" y="31.5" width="10.5" height="10.5" rx="2.5" fill="#4255FF" />
                          </svg>

                          <CardOptionsMenu
                            menuId="fixedBlocksPromo"
                            openMenuId={openMenuId}
                            ringMenuId={ringMenuId}
                            onToggle={() => {
                              if (openMenuId === 'fixedBlocksPromo') {
                                setOpenMenuId(null);
                                setRingMenuId('fixedBlocksPromo');
                              } else {
                                setOpenMenuId('fixedBlocksPromo');
                                setRingMenuId(null);
                              }
                            }}
                            onDismiss={() => {
                              setOpenMenuId(null);
                              setDismissedBlocks((prev) => ({ ...prev, fixedBlocksPromo: true }));
                            }}
                          />
                        </div>

                        <h2 className="w-full md:w-[370px] text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-[8px]">
                          Quốc kỳ thế giới
                        </h2>

                        <p className="w-full md:w-[370px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mt-0 mb-0">
                          Nhận thêm mảnh ghép bằng cách trả lời đúng
                        </p>
                      </div>

                      <Link
                        to="/explore?mode=blocks"
                        className="mt-4 md:mt-0 w-full md:w-[370px] h-[40px] rounded-[200px] bg-[#EDEFFF] hover:bg-[#E0E3FF] dark:bg-[#2E3856] dark:hover:bg-[#3A476B] text-[#4255FF] dark:text-[#93A3FF] text-[14px] font-semibold leading-[20px] px-[16px] py-[10px] inline-flex items-center justify-center gap-[8px] transition-colors"
                      >
                        Chơi Khối hộp
                      </Link>
                    </div>

                    <img
                      src="/images/blocks-promo.jpg"
                      alt="Quốc kỳ thế giới"
                      className="w-full md:w-[370px] h-[220px] object-cover rounded-[16px] shrink-0"
                    />
                  </div>
                </section>
              )}

              {/* Footer Bar: Quyền riêng tư, Điều khoản & Tiếng Việt */}
              <footer className="w-full max-w-[800px] py-[24px] px-0 flex items-center justify-between font-hurme leading-[26px]">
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
                  className="inline-flex items-center gap-1 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:underline focus:outline-none"
                >
                  <span>Tiếng Việt</span>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </footer>
            </div>
        </div>

        {/* Floating Bottom-Center AI Button ("Hỏi EMind ✨") */}
        <div className="fixed bottom-[18px] left-1/2 -translate-x-1/2 z-40 flex flex-col items-center">
          <EmindFloatingButton onClick={() => setAiHelperOpen(true)} />
        </div>

        <AiChatDrawer
          open={aiHelperOpen}
          onClose={() => setAiHelperOpen(false)}
        />
      </MainLayout>
    );
  }

  // Guest Home View (Quizlet.com style Hero + Feature showcase)
  const guestPopularItems = [
    { label: 'Kinh tế chính trị', to: '/explore?q=Kinh%20t%E1%BA%BF%20ch%C3%ADnh%20tr%E1%BB%8B' },
    { label: 'Lịch sử Đảng', to: '/explore?q=L%E1%BB%8Bch%20s%E1%BB%AD%20%C4%90%E1%BA%A3ng' },
    { label: 'Tư tưởng Hồ Chí Minh', to: '/explore?q=T%C6%B0%20t%C6%B0%E1%BB%9Fng%20H%E1%BB%93%20Ch%C3%AD%20Minh' },
    { label: 'Tiếng Trung HSK 1', to: '/explore?q=Ti%E1%BA%BFng%20Trung%20HSK%201' },
    { label: 'HSK 1 3.0', to: '/explore?q=HSK%201' },
  ];

  const handleGuestSearchSubmit = (e) => {
    e.preventDefault();
    const q = guestSearchQuery.trim();
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore');
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-white">
      <GuestHeader showSearch={guestScrolled} />

      {/* Hero Section matching Quizlet.com dimensions & smooth gradient crossfade */}
      <section className="relative overflow-hidden w-full pt-[32px] px-[16px] pb-[64px] text-center leading-[26px] bg-white dark:bg-[#0A082D]">
        <div
          aria-hidden="true"
          style={{ backgroundImage: 'linear-gradient(rgb(255, 255, 255), rgb(237, 239, 255))' }}
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out dark:hidden ${
            guestAudience === 'student' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          aria-hidden="true"
          style={{ backgroundImage: 'linear-gradient(rgb(255, 255, 255), rgb(230, 249, 247))' }}
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out dark:hidden ${
            guestAudience === 'teacher' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div className="relative z-10 max-w-[1171px] mx-auto">
          {/* Audience Toggle Pill with smooth sliding white indicator */}
          <div className="relative w-[280px] h-[47px] p-[2px] rounded-[200px] bg-[#D9DDE8] border-[0.55px] border-[#D9DDE8] dark:bg-[#202140] dark:border-[#2E3856] inline-flex items-center">
            <span
              aria-hidden="true"
              style={{
                transform: guestAudience === 'teacher' ? 'translateX(100%)' : 'translateX(0%)',
              }}
              className="pointer-events-none absolute top-[2px] left-[2px] w-[137px] h-[41px] rounded-[200px] bg-white dark:bg-[#2E3856] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
            <button
              type="button"
              onClick={() => setGuestAudience('student')}
              className={`relative z-10 w-[137px] h-[41px] rounded-[200px] font-hurme text-[16px] font-semibold leading-[26px] transition-colors duration-200 cursor-pointer ${
                guestAudience === 'student'
                  ? 'text-[#282E3E] dark:text-white'
                  : 'text-[#586380] dark:text-[#A8B1D1] hover:text-[#282E3E] dark:hover:text-white'
              }`}
            >
              Tôi là học sinh
            </button>
            <button
              type="button"
              onClick={() => setGuestAudience('teacher')}
              className={`relative z-10 w-[137px] h-[41px] rounded-[200px] font-hurme text-[16px] font-semibold leading-[26px] transition-colors duration-200 cursor-pointer ${
                guestAudience === 'teacher'
                  ? 'text-[#282E3E] dark:text-white'
                  : 'text-[#586380] dark:text-[#A8B1D1] hover:text-[#282E3E] dark:hover:text-white'
              }`}
            >
              Tôi là giáo viên
            </button>
          </div>

          {/* Hero Heading (56px font-bold, 62px line-height, #0a092d) */}
          <h1 className="mt-[32px] mx-auto max-w-[620px] font-hurme text-[38px] sm:text-[56px] font-bold leading-[46px] sm:leading-[62px] text-[#0A092D] dark:text-white text-center">
            {guestAudience === 'teacher'
              ? 'Ngày hôm nay bạn sẽ dạy gì?'
              : 'Ngày hôm nay bạn muốn học gì đây?'}
          </h1>

          {/* Hero Search Bar (724px max-width, 54px height, upward rotating suffix after "Tìm kiếm", light-blue border) */}
          <form
            onSubmit={handleGuestSearchSubmit}
            className="group mt-[32px] mx-auto max-w-[724px] h-[54px] rounded-full bg-white dark:bg-[#202140] border-[1.64px] border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#9BB0FF] focus-within:border-[#9BB0FF] focus-within:ring-2 focus-within:ring-[#9BB0FF]/40 px-[20px] flex items-center gap-[12px] shadow-[0_2px_12px_rgba(40,46,62,0.04)] transition-all"
          >
            <Search className="w-5 h-5 text-[#939BB4] group-hover:text-[#282E3E] dark:group-hover:text-white transition-colors shrink-0" />
            <div className="relative flex-1 h-[24px] flex items-center overflow-hidden">
              {guestSearchQuery === '' && (
                <div className="pointer-events-none absolute inset-0 flex items-center font-hurme text-[16px] font-semibold leading-[24px] text-[#939BB4] group-hover:text-[#282E3E] dark:text-[#A8B1D1] dark:group-hover:text-white transition-colors truncate">
                  {guestSearchFocused ? (
                    <span>Tìm kiếm học phần, khóa học và trường học</span>
                  ) : (
                    <>
                      <span>Tìm kiếm&nbsp;</span>
                      <span
                        key={guestPlaceholderIdx}
                        className="ai-gen-status-step-hold inline-block truncate"
                      >
                        {guestSearchTopics[guestPlaceholderIdx]}
                      </span>
                    </>
                  )}
                </div>
              )}
              <input
                type="text"
                value={guestSearchQuery}
                onFocus={() => setGuestSearchFocused(true)}
                onBlur={() => setGuestSearchFocused(false)}
                onChange={(e) => setGuestSearchQuery(e.target.value)}
                aria-label="Tìm kiếm học phần"
                className="relative z-10 w-full bg-transparent font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white focus:outline-none"
              />
            </div>
          </form>

          {/* Popular Links Row (21px + 4px li padding = 25px from search bar, 24px after PHỔ BIẾN, 27px between links) */}
          <div className="mt-[21px] mx-auto max-w-[724px] min-h-[34px] flex flex-wrap items-center justify-center gap-x-[24px] gap-y-2">
            <span className="inline-flex items-center gap-[4px] translate-y-[1px] font-hurme text-[12px] font-semibold leading-[16px] tracking-[0.02em] uppercase text-[#586380] dark:text-[#A8B1D1] shrink-0">
              <TrendingUp className="w-4 h-4" />
              <span>PHỔ BIẾN</span>
            </span>
            <ul className="flex flex-wrap items-center justify-center gap-x-[27px] gap-y-1 m-0 p-0 list-none">
              {guestPopularItems.map((item) => (
                <li key={item.label} className="py-[4px]">
                  <Link
                    to={item.to}
                    className="inline-flex items-center font-hurme text-[14px] font-semibold leading-[20px] text-[#4255FF] dark:text-[#93A3FF] underline underline-offset-4 hover:text-[#3446E1] whitespace-nowrap"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* 3-Button Auth CTA Row (240px x 56px each, 12px gap, 16px text) */}
          <div ref={guestCtaRowRef} className="mt-[28px] flex flex-wrap items-center justify-center gap-[12px]">
            <Link
              to="/register"
              className="w-[240px] h-[56px] px-[32px] py-[16px] rounded-[200px] bg-[#4255FF] hover:bg-[#3446E1] text-white font-hurme text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors"
            >
              Đăng ký miễn phí
            </Link>
            <Link
              to="/login"
              className="w-[240px] h-[56px] px-[16px] py-[16px] rounded-[200px] bg-[#1A1D28] hover:bg-[#11131B] border-[1.64px] border-[#1A1D28] text-white font-hurme text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="shrink-0">
                <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
              </svg>
              <span>Tiếp tục với Apple</span>
            </Link>
            <Link
              to="/login"
              className="w-[240px] h-[56px] px-[16px] py-[16px] rounded-[200px] bg-white dark:bg-[#202140] border-[1.64px] border-[#939BB4] dark:border-[#2E3856] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#1A1D28] dark:text-white font-hurme text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Tiếp tục với Google</span>
            </Link>
          </div>

          <p className="mt-[24px] font-hurme text-[16px] leading-[24px] font-normal text-[#586380] dark:text-[#A8B1D1] mb-0">
            Đã có tài khoản?
            <Link
              to="/login"
              className="text-[#4255FF] dark:text-[#93A3FF] font-semibold hover:underline ml-1.5"
            >
              Đăng nhập
            </Link>
          </p>
        </div>
      </section>

      <div ref={guestDemoSectionRef}>
        <GuestFeatureDemoCarousel />
      </div>

      <GuestAppDownloadSection />

      <GuestStudentFeaturesSection />

      {/* Bottom CTA Banner (#EDEFFF) */}
      <section className="w-full bg-[#EDEFFF] dark:bg-[#17193B] text-[#282E3E] dark:text-white py-[80px] px-[20px] text-center">
        <div className="max-w-[1163px] mx-auto flex flex-col items-center">
          <h2 className="font-hurme text-[30px] sm:text-[40px] font-bold leading-[38px] sm:leading-[46px] text-[#0A092D] dark:text-white m-0">
            Sẵn sàng học thông minh hơn chưa?
          </h2>

          <p className="mt-[12px] font-hurme text-[18px] leading-[26px] text-[#586380] dark:text-[#A8B1D1] m-0">
            Tạo tài khoản miễn phí trong chưa đầy một phút.
          </p>

          <Link
            to="/register"
            className="mt-[24px] inline-flex items-center justify-center gap-[8px] px-[25px] py-[17px] rounded-[200px] bg-[#4255FF] hover:bg-[#3446E1] text-white font-hurme text-[17px] font-semibold leading-[21px] shadow-[0_12px_28px_rgba(66,85,255,0.22)] transition-all"
          >
            Đăng ký miễn phí
          </Link>
        </div>
      </section>
    </div>
  );
}

function ContinueLearningCard({
  item,
  isMulti,
  isActive = true,
  openMenuId,
  ringMenuId,
  onToggleMenu,
  onDismiss,
}) {
  const [animateFill, setAnimateFill] = useState(false);

  useEffect(() => {
    if (!isActive) {
      setAnimateFill(false);
      return undefined;
    }
    setAnimateFill(false);
    let innerRaf = 0;
    const outerRaf = requestAnimationFrame(() => {
      innerRaf = requestAnimationFrame(() => setAnimateFill(true));
    });
    return () => {
      cancelAnimationFrame(outerRaf);
      if (innerRaf) cancelAnimationFrame(innerRaf);
    };
  }, [isActive, item.id]);
  const variant = item.variant || 'learn';
  const isTest = variant === 'test';
  const isCompleted = Boolean(item.isCompleted);
  const isSegmented = variant === 'basic' || variant === 'fsrs';
  const isBrowsing = variant === 'browsing';
  const totalCards = Math.max(0, item.totalCards || 0);
  const knownCount = Math.max(0, Math.min(totalCards, item.knownCount || 0));
  const learningCount = Math.max(
    0,
    Math.min(Math.max(0, totalCards - knownCount), item.learningCount || 0)
  );
  const sortedCount = knownCount + learningCount;
  const completedCount = Math.max(
    0,
    Math.min(totalCards, item.completedCount ?? knownCount)
  );
  const reviewedCount = Math.max(
    0,
    Math.min(totalCards, item.reviewedCount ?? 0)
  );
  const effectiveKnown =
    variant === 'fsrs' && knownCount === 0 && learningCount === 0 && completedCount > 0
      ? completedCount
      : knownCount;
  const knownPct = totalCards > 0 ? (effectiveKnown / totalCards) * 100 : 0;
  const learningPct = totalCards > 0 ? (learningCount / totalCards) * 100 : 0;
  const browsingPct = totalCards > 0 ? (reviewedCount / totalCards) * 100 : 0;
  const learnPct = Math.max(0, Math.min(100, item.progressPercent || 0));
  const testScorePct = Math.max(0, Math.min(100, item.testScorePercent || 0));
  const menuId = `continue-${item.id}`;

  const illustrationSrc =
    variant === 'browsing'
      ? '/images/continue-browsing.png'
      : variant === 'fsrs'
        ? '/images/continue-fsrs.png'
        : variant === 'basic'
          ? '/images/continue-flashcards.png'
          : '/images/continue-learning.png';

  const statusLabel = isTest
    ? `Bạn đã đạt ${testScorePct}% trong bài kiểm tra gần nhất`
    : variant === 'learn'
      ? isCompleted
        ? 'Đã hoàn thành tất cả các câu hỏi 🎉'
        : `Đã hoàn thành ${learnPct}% số câu hỏi`
      : isCompleted
        ? variant === 'browsing'
          ? 'Đã ôn tập tất cả các thẻ 🎉'
          : 'Đã sắp xếp tất cả các thẻ 🎉'
        : variant === 'browsing'
          ? `Đã ôn tập ${reviewedCount}/${totalCards} thẻ`
          : variant === 'fsrs'
            ? `${completedCount}/${totalCards} thẻ đã hoàn thành`
            : `Đã sắp xếp ${sortedCount}/${totalCards} thẻ`;

  const ctaLabel = isTest
    ? 'Bắt đầu bài kiểm tra khác'
    : isCompleted
      ? variant === 'learn'
        ? 'Bắt đầu bài kiểm tra'
        : 'Bắt đầu câu hỏi'
      : 'Tiếp tục';

  return (
    <div
      className={`relative bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] pt-[24px] px-[24px] pb-0 text-[#282E3E] dark:text-white leading-[26px] flex flex-col overflow-hidden ${
        isMulti
          ? 'shrink-0 w-[90%] sm:w-[640px] min-h-[207px]'
          : 'w-full max-w-[800px] min-h-[207px]'
      }`}
    >
      <div className="h-[40px] flex items-center justify-between gap-4 relative z-10">
        <h3 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white truncate m-0">
          {item.title}
        </h3>

        <CardOptionsMenu
          menuId={menuId}
          openMenuId={openMenuId}
          ringMenuId={ringMenuId}
          onToggle={() => onToggleMenu(menuId)}
          onDismiss={onDismiss}
        />
      </div>

      {!isTest && (
        <div
          className={`relative z-10 w-full ${
            isMulti ? 'max-w-[294px]' : 'max-w-[374px]'
          } h-[16px] mt-[16px] rounded-[200px] bg-[#EDEFF4] dark:bg-[#2E3856] overflow-hidden flex`}
        >
          {isCompleted ? (
            <div
              className="h-full rounded-[200px] bg-[#18AE79] transition-all duration-700 ease-out"
              style={{ width: animateFill ? '100%' : '0%' }}
            />
          ) : isSegmented ? (
            <>
              {knownPct > 0 && (
                <div
                  className={`h-full bg-[#18AE79] transition-all duration-700 ease-out ${
                    learningPct === 0 ? 'rounded-r-[200px]' : ''
                  }`}
                  style={{ width: `${animateFill ? knownPct : 0}%` }}
                />
              )}
              {learningPct > 0 && (
                <div
                  className="h-full bg-[#FF9E2C] rounded-r-[200px] transition-all duration-700 ease-out"
                  style={{ width: `${animateFill ? learningPct : 0}%` }}
                />
              )}
            </>
          ) : isBrowsing ? (
            <div
              className="h-full rounded-[200px] bg-[#38BDF8] transition-all duration-700 ease-out"
              style={{ width: `${animateFill ? browsingPct : 0}%` }}
            />
          ) : (
            <div
              className="h-full rounded-[200px] bg-[#23B26D] transition-all duration-700 ease-out"
              style={{ width: `${animateFill ? learnPct : 0}%` }}
            />
          )}
        </div>
      )}

      <div
        className={`relative z-10 text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] ${
          isTest ? 'mt-[8px] mb-[32px]' : 'mt-[8px] mb-[16px]'
        }`}
      >
        {statusLabel}
      </div>

      <div className="relative z-10 mb-[24px]">
        <Link
          to={item.to}
          className="h-[40px] px-[16px] py-[10px] rounded-[200px] bg-[#4255FF] hover:bg-[#3545E0] border-[1.64px] border-transparent text-white text-[14px] font-semibold leading-[20px] inline-flex items-center justify-center gap-[8px] transition-colors"
        >
          {ctaLabel}
        </Link>
      </div>

      <img
        src={illustrationSrc}
        alt=""
        aria-hidden="true"
        className="hidden sm:block pointer-events-none select-none absolute right-[24px] bottom-0 w-[322px] h-[130px] object-contain object-bottom"
      />
    </div>
  );
}

function ContinueLearningSection({
  items,
  openMenuId,
  ringMenuId,
  onToggleMenu,
  onDismissItem,
}) {
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isMulti = items.length >= 2;

  const syncScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.offsetWidth || 640;
    const viewportCenter = el.scrollLeft + el.clientWidth / 2;
    let closestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < items.length; i++) {
      const cardCenter = i * (cardWidth + 16) + cardWidth / 2;
      const dist = Math.abs(viewportCenter - cardCenter);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = i;
      }
    }
    setActiveIndex(closestIdx);
  };

  const scrollToIdx = (nextIdx) => {
    const clamped = Math.max(0, Math.min(nextIdx, items.length - 1));
    setActiveIndex(clamped);
    const el = trackRef.current;
    if (!el) return;
    const cardWidth = el.firstElementChild?.offsetWidth || 640;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    let targetLeft = 0;
    if (clamped === 0) {
      targetLeft = 0;
    } else if (clamped === items.length - 1) {
      targetLeft = maxScroll;
    } else {
      targetLeft = Math.max(
        0,
        Math.min(maxScroll, clamped * (cardWidth + 16) - (el.clientWidth - cardWidth) / 2)
      );
    }
    el.scrollTo({
      left: targetLeft,
      behavior: 'smooth',
    });
  };

  return (
    <section>
      <div className="flex items-end justify-between mb-[16px]">
        <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white m-0">
          Học tiếp
        </h2>
      </div>

      <div className="relative max-w-[800px]">
      {!isMulti ? (
        <ContinueLearningCard
          item={items[0]}
          isMulti={false}
          openMenuId={openMenuId}
          ringMenuId={ringMenuId}
          onToggleMenu={onToggleMenu}
          onDismiss={() => onDismissItem(items[0].id)}
        />
      ) : (
        <div className="max-w-[800px]">
          <div className="relative">
            {activeIndex > 0 && (
              <>
                <div className="pointer-events-none hidden sm:block absolute top-0 left-0 bottom-0 w-[76px] z-20 bg-gradient-to-r from-white via-white/80 dark:from-[#0A082D] dark:via-[#0A082D]/80 to-transparent" />
                <button
                  type="button"
                  onClick={() => scrollToIdx(activeIndex - 1)}
                  aria-label="Thẻ trước"
                  className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 z-30 w-[40px] h-[40px] rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] border-[1.64px] border-transparent dark:border-[#3D4870] shadow-sm items-center justify-center text-[#586380] dark:text-white hover:bg-[#E2E5EE] transition"
                >
                  <ChevronLeft className="w-6 h-6" strokeWidth={2.5} />
                </button>
              </>
            )}

            {activeIndex < items.length - 1 && (
              <>
                <div className="pointer-events-none hidden sm:block absolute top-0 right-0 bottom-0 w-[76px] z-20 bg-gradient-to-l from-white via-white/80 dark:from-[#0A082D] dark:via-[#0A082D]/80 to-transparent" />
                <button
                  type="button"
                  onClick={() => scrollToIdx(activeIndex + 1)}
                  aria-label="Thẻ tiếp theo"
                  className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 z-30 w-[40px] h-[40px] rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] border-[1.64px] border-transparent dark:border-[#3D4870] shadow-sm items-center justify-center text-[#586380] dark:text-white hover:bg-[#E2E5EE] transition"
                >
                  <ChevronRight className="w-6 h-6" strokeWidth={2.5} />
                </button>
              </>
            )}

            <div
              ref={trackRef}
              onScroll={syncScrollState}
              className="relative z-0 flex gap-[16px] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {items.map((item, idx) => (
                <ContinueLearningCard
                  key={item.id}
                  item={item}
                  isMulti
                  isActive={idx === activeIndex}
                  openMenuId={openMenuId}
                  ringMenuId={ringMenuId}
                  onToggleMenu={onToggleMenu}
                  onDismiss={() => onDismissItem(item.id)}
                />
              ))}
            </div>
          </div>

          {/* Pagination Dots (8x8px, #4255FF active, #58638029 inactive) */}
          <div className="mt-[12px] flex items-center justify-center gap-[8px]">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Chuyển đến thẻ ${idx + 1}`}
                onClick={() => scrollToIdx(idx)}
                className={`w-[8px] h-[8px] rounded-[200px] transition-colors ${
                  activeIndex === idx
                    ? 'bg-[#4255FF] dark:bg-white'
                    : 'bg-[#586380]/[0.16] dark:bg-[#3D4870]'
                }`}
              />
            ))}
          </div>
        </div>
      )}
      </div>
    </section>
  );
}

function HomeLearnQuestionCard({
  menuId,
  eyebrow,
  title,
  questions,
  questionIdx,
  onAnswered,
  onNext,
  openMenuId,
  ringMenuId,
  onToggleMenu,
  onDismiss,
}) {
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [isSlidingOut, setIsSlidingOut] = useState(false);
  const [completed, setCompleted] = useState(false);
  const timersRef = useRef([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  const activeQ = questions[questionIdx];
  const answered = selectedIdx !== null;
  const pickedCorrect = answered && selectedIdx === activeQ.correctIndex;

  const handleSelect = (idx) => {
    if (answered || isSlidingOut || completed) return;
    setSelectedIdx(idx);
    onAnswered?.();

    const isLastQuestion = questionIdx >= questions.length - 1;

    const t1 = setTimeout(() => {
      setIsSlidingOut(true);
    }, 850);

    const t2 = setTimeout(() => {
      setSelectedIdx(null);
      setIsSlidingOut(false);
      if (isLastQuestion) {
        setCompleted(true);
      } else {
        onNext();
      }
    }, 1070);

    timersRef.current = [t1, t2];
  };

  return (
    <section>
      <div className="flex items-start justify-between mb-[16px]">
        <div>
          <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
            {eyebrow}
          </p>
          <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-0">
            {title}
          </h2>
        </div>

        <CardOptionsMenu
          menuId={menuId}
          openMenuId={openMenuId}
          ringMenuId={ringMenuId}
          onToggle={onToggleMenu}
          onDismiss={onDismiss}
        />
      </div>

      <div className="overflow-hidden">
        {completed ? (
          <div className="relative overflow-hidden w-full max-w-[800px] h-[458px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] flex flex-col justify-end">
            {/* Light sky-blue brush swirl background matching Quizlet */}
            <svg
              viewBox="0 0 800 458"
              fill="none"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full pointer-events-none select-none opacity-95 dark:opacity-20"
            >
              <path
                d="M18 458C28 245 102 -12 204 -18C302 -24 302 225 224 352C146 479 52 435 128 190C196 -28 386 -36 442 152C498 340 374 478 294 452C228 430 278 228 382 142"
                stroke="#C2EEFF"
                strokeWidth="36"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M526 -24C476 118 498 338 614 344C724 350 756 178 672 130C588 82 526 218 624 274C712 324 794 232 828 118"
                stroke="#C2EEFF"
                strokeWidth="38"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <p className="relative z-10 px-[26px] font-hurme text-[34px] sm:text-[44px] font-bold leading-[44px] sm:leading-[56px] text-[#282E3E] dark:text-white m-0 mb-[80px]">
              Hãy phát huy!
            </p>

            <div className="relative z-10 pb-[26px] flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setCompleted(false);
                  onNext();
                }}
                className="min-w-[180px] h-[56px] px-[32px] py-[16px] rounded-[200px] bg-[#423ED8] hover:bg-[#3632B8] border-[1.64px] border-transparent text-white font-hurme text-[16px] font-semibold leading-[24px] inline-flex items-center justify-center gap-[8px] transition-colors cursor-pointer"
              >
                Tiếp tục ôn tập
              </button>
            </div>
          </div>
        ) : (
        <div
          key={activeQ.id || questionIdx}
          className={`w-full max-w-[800px] min-h-[458px] bg-white dark:bg-[#202140] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] rounded-[24px] p-[24px] text-[#282E3E] dark:text-white leading-[26px] transition-all duration-200 ease-in ${
            isSlidingOut ? '-translate-x-full opacity-0' : 'translate-x-0 opacity-100'
          }`}
        >
          <div className="flex items-center justify-between mb-[8px]">
            <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] m-0">
              {questionIdx + 1} / {questions.length}
            </p>
          </div>

          <div
            style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
            className="text-[22px] font-normal leading-[30.8px] tracking-normal text-[#282E3E] dark:text-white mb-[24px]"
          >
            {activeQ.prompt}
          </div>

          <div className="space-y-[16px]">
            {activeQ.options.map((opt, idx) => {
              const isSelected = selectedIdx === idx;
              const isCorrect = idx === activeQ.correctIndex;

              let optionStyle =
                'border-[1.64px] border-solid border-[#EDEFF4] dark:border-[#353D68] bg-white dark:bg-[#202140] hover:bg-[#EDEFFF] hover:border-transparent dark:hover:bg-[#2E3856] text-[#282E3E] dark:text-[#F6F7FB]';
              let iconEl = null;

              if (answered) {
                if (isSelected && isCorrect) {
                  optionStyle =
                    'border-[2px] border-solid border-[#23B26D] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-[#6EE7B7]';
                  iconEl = <Check className="w-5 h-5 text-[#23B26D] shrink-0" strokeWidth={2.5} />;
                } else if (isSelected && !isCorrect) {
                  optionStyle =
                    'border-[2px] border-solid border-[#D97706] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-[#F6F7FB]';
                  iconEl = <X className="w-5 h-5 text-[#D97706] shrink-0" strokeWidth={2.5} />;
                } else if (!pickedCorrect && isCorrect) {
                  optionStyle =
                    'border-[2px] border-dashed border-[#23B26D] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-[#6EE7B7]';
                } else {
                  optionStyle =
                    'border-[1.64px] border-solid border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-[#A8B1D1]';
                }
              }

              return (
                <button
                  key={`${activeQ.id}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                  className={`w-full min-h-[62px] p-[18px] rounded-[8px] text-left text-[17.6px] font-normal leading-[26.4px] tracking-normal flex items-center justify-start gap-[14px] focus:outline-none transition-colors ${optionStyle}`}
                >
                  {iconEl}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </section>
  );
}

function CardOptionsMenu({ menuId, openMenuId, ringMenuId, onToggle, onDismiss }) {
  const isOpen = openMenuId === menuId;
  const isRinged = !isOpen && ringMenuId === menuId;

  return (
    <div className="relative" data-card-menu>
      <button
        type="button"
        aria-label="Tùy chọn"
        aria-expanded={isOpen}
        onClick={onToggle}
        className={`w-[40px] h-[40px] rounded-full inline-flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] transition-all ${
          isRinged ? 'ring-2 ring-[#9BB0FF] bg-[#F6F7FB] dark:bg-[#2E3856]' : ''
        }`}
      >
        <MoreVertical className="w-6 h-6" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 top-[48px] z-30 w-[260px] rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_20px_rgba(40,46,62,0.12)] p-[8px]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onDismiss}
            className="w-full flex items-center gap-[16px] px-[16px] py-[12px] rounded-[12px] text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] hover:text-[#282E3E] dark:hover:text-white transition-colors"
          >
            <EyeOff className="w-5 h-5 shrink-0" />
            <span>Xóa</span>
          </button>
        </div>
      )}
    </div>
  );
}

function NewUserSetCarousel({
  menuId = 'recommendedCarousel',
  eyebrow = '',
  title,
  hideLearnersPill = false,
  customCardIcon = null,
  items,
  openMenuId,
  ringMenuId,
  onToggleMenu,
  onCloseMenu,
  onDismissSection,
}) {
  const trackRef = useRef(null);
  const [hiddenCardIds, setHiddenCardIds] = useState({});
  const visibleItems = items.filter((item) => !hiddenCardIds[item.id]);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(visibleItems.length > 2);

  const syncScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < maxScroll - 4);
  };

  useEffect(() => {
    syncScrollState();
  }, [visibleItems.length]);

  const scrollByCard = (dir) => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    // 2-step scroll for 6 cards: click 1 -> middle (both arrows), click 2 -> end (only left arrow)
    const step = maxScroll > 0 ? Math.max(304, Math.ceil(maxScroll / 2)) : 304;
    el.scrollBy({
      left: dir * step,
      behavior: 'smooth',
    });
  };

  if (visibleItems.length === 0) return null;

  return (
    <section>
      <div className={`flex justify-between ${eyebrow ? 'items-start mb-[16px]' : 'items-end mb-[22px]'}`}>
        <div>
          {eyebrow && (
            <p className="text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] mb-[2px]">
              {eyebrow}
            </p>
          )}
          <h2 className="text-[20px] font-semibold leading-[28px] text-[#282E3E] dark:text-white mt-0 mb-0">
            {title}
          </h2>
        </div>

        <CardOptionsMenu
          menuId={menuId}
          openMenuId={openMenuId}
          ringMenuId={ringMenuId}
          onToggle={() => onToggleMenu(menuId)}
          onDismiss={onDismissSection}
        />
      </div>

      <div className="relative">
        {canScrollLeft && (
          <>
            <div className="pointer-events-none hidden sm:block absolute top-0 left-0 bottom-[120px] w-[72px] z-20 bg-gradient-to-r from-white via-white/80 dark:from-[#0A082D] dark:via-[#0A082D]/80 to-transparent" />
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Thẻ trước"
              className="hidden sm:flex absolute left-3 top-[94px] -translate-y-1/2 z-30 w-[40px] h-[40px] rounded-full bg-[#F6F7FB] dark:bg-[#2E3856] border-[1.64px] border-[#EDEFF4] dark:border-[#3D4870] focus-visible:outline-none focus-visible:border-[#9BB0FF] focus-visible:ring-2 focus-visible:ring-[#9BB0FF]/60 active:border-[#9BB0FF] shadow-md items-center justify-center text-[#586380] dark:text-white hover:bg-[#EDEFFF] transition"
            >
              <ChevronLeft className="w-6 h-6" strokeWidth={2.5} />
            </button>
          </>
        )}

        {canScrollRight && (
          <>
            <div className="pointer-events-none hidden sm:block absolute top-0 right-0 bottom-[120px] w-[72px] z-20 bg-gradient-to-l from-white via-white/80 dark:from-[#0A082D] dark:via-[#0A082D]/80 to-transparent" />
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Thẻ tiếp theo"
              className="hidden sm:flex absolute right-3 top-[94px] -translate-y-1/2 z-30 w-[40px] h-[40px] rounded-full bg-[#F6F7FB] dark:bg-[#2E3856] border-[1.64px] border-[#EDEFF4] dark:border-[#3D4870] focus-visible:outline-none focus-visible:border-[#9BB0FF] focus-visible:ring-2 focus-visible:ring-[#9BB0FF]/60 active:border-[#9BB0FF] shadow-md items-center justify-center text-[#586380] dark:text-white hover:bg-[#EDEFFF] transition"
            >
              <ChevronRight className="w-6 h-6" strokeWidth={2.5} />
            </button>
          </>
        )}

        <div
          ref={trackRef}
          onScroll={syncScrollState}
          className="relative z-0 flex gap-[16px] overflow-x-auto snap-x snap-mandatory pb-[120px] -mb-[120px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {visibleItems.map((item) => {
            const cardMenuId = `${menuId}-card-${item.id}`;
            const isCardMenuOpen = openMenuId === cardMenuId;
            const isCardMenuRinged = !isCardMenuOpen && ringMenuId === cardMenuId;

            return (
              <div key={item.id} className="relative snap-start shrink-0">
                <Link
                  to={item.to}
                  className="w-[288px] h-[188px] rounded-[20px] border-[1.64px] border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] hover:border-[#008EC4] focus-visible:outline-none focus-visible:border-[#008EC4] active:border-[#008EC4] p-[24px] flex flex-col justify-between transition-colors"
                >
                  <div className="h-[48px] flex items-start justify-between gap-[8px] mb-[12px]">
                    <div className="w-[48px] h-[48px] rounded-[8px] bg-[#586380]/[0.08] dark:bg-[#2E3856] p-[6px] flex items-center justify-center shrink-0 text-[#586380] dark:text-[#A8B1D1]">
                      {customCardIcon ? customCardIcon : <SidebarFlashcardsIcon className="w-[36px] h-[36px]" />}
                    </div>

                    {!hideLearnersPill && (
                      <span className="inline-flex items-center gap-[4px] h-[20px] pl-[8px] pr-[10px] rounded-[200px] bg-[#EDEFFF] dark:bg-[#2E3856] text-[12px] font-semibold leading-[16px] text-[#2E3856] dark:text-white max-w-[158px]">
                        <TrendingUp className="w-3.5 h-3.5 shrink-0 text-[#2E3856] dark:text-[#93A3FF]" />
                        <span className="truncate">{item.learnersToday} người học hôm nay</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="h-[37px] flex items-end mb-[8px]">
                      <h3 className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white truncate w-full">
                        {item.title}
                      </h3>
                    </div>

                    <div className="h-[32px] flex items-center justify-between gap-[8px]">
                      <div className="w-[195px] h-[20px] text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] truncate">
                        {item.cardCount} thẻ • Tác giả: {item.authorName}
                      </div>
                      <div className="w-[32px] h-[32px] shrink-0" />
                    </div>
                  </div>
                </Link>

                {/* Card 3-dot menu button & dropdown */}
                <div className="absolute right-[24px] bottom-[24px]" data-card-menu>
                  <button
                    type="button"
                    aria-label="Tùy chọn học phần"
                    aria-expanded={isCardMenuOpen}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onToggleMenu(cardMenuId);
                    }}
                    className={`w-[32px] h-[32px] rounded-full inline-flex items-center justify-center text-[#2E3856] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] transition-all ${
                      isCardMenuRinged ? 'ring-2 ring-[#9BB0FF] bg-[#EDEFF4] dark:bg-[#2E3856]' : ''
                    }`}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>

                  {isCardMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 top-[38px] z-30 w-[256px] rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_20px_rgba(40,46,62,0.12)] p-[8px]"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => onCloseMenu(cardMenuId)}
                        className="w-full flex items-center gap-[14px] px-[14px] py-[10px] rounded-[12px] text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] hover:text-[#282E3E] dark:hover:text-white transition-colors"
                      >
                        <ThumbsUp className="w-5 h-5 shrink-0" />
                        <span>Nhiều nội dung tương tự hơn</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          onCloseMenu(null);
                          setHiddenCardIds((prev) => ({ ...prev, [item.id]: true }));
                        }}
                        className="w-full flex items-center gap-[14px] px-[14px] py-[10px] rounded-[12px] text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1] hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] hover:text-[#282E3E] dark:hover:text-white transition-colors"
                      >
                        <ThumbsDown className="w-5 h-5 shrink-0" />
                        <span>Ít nội dung tương tự hơn</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function SetCarouselSection({ eyebrow, title, items }) {
  const trackRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(items.length > 2);

  const syncScrollState = () => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < maxScroll - 4);

    const cardWidth = el.firstElementChild?.offsetWidth || 278;
    const approxIdx = Math.round(el.scrollLeft / (cardWidth + 16));
    const clamped = Math.max(0, Math.min(approxIdx, items.length - 1));
    setActiveIndex(clamped);
  };

  const scrollToCard = (nextIdx) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(nextIdx, items.length - 1));
    setActiveIndex(clamped);
    const cardWidth = el.firstElementChild?.offsetWidth || 278;
    el.scrollTo({
      left: clamped * (cardWidth + 16),
      behavior: 'smooth',
    });
  };

  return (
    <section>
      <div className="flex items-start justify-between mb-3.5">
        <div className="space-y-0.5">
          <p className="text-[13px] leading-tight font-semibold text-[#586380] dark:text-[#A8B1D1]">
            {eyebrow}
          </p>
          <h2 className="text-[20px] leading-snug font-extrabold tracking-tight text-[#282E3E] dark:text-white">
            {title}
          </h2>
        </div>
        <button
          type="button"
          aria-label="Tùy chọn mục đề xuất"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#202140]"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      <div className="relative">
        {canScrollLeft && (
          <>
            <div className="pointer-events-none hidden sm:block absolute top-0 left-0 bottom-6 w-12 z-10 bg-gradient-to-r from-white dark:from-[#0A082D] to-transparent" />
            <button
              type="button"
              onClick={() => scrollToCard(activeIndex - 1)}
              aria-label="Thẻ trước"
              className="hidden sm:flex absolute left-3 top-[91px] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white dark:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3D4870] shadow-md items-center justify-center text-[#282E3E] dark:text-white hover:scale-105 transition"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          </>
        )}

        {canScrollRight && (
          <>
            <div className="pointer-events-none hidden sm:block absolute top-0 right-0 bottom-6 w-16 z-10 bg-gradient-to-l from-white dark:from-[#0A082D] to-transparent" />
            <button
              type="button"
              onClick={() => scrollToCard(activeIndex + 1)}
              aria-label="Thẻ tiếp theo"
              className="hidden sm:flex absolute right-4 top-[91px] -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white dark:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3D4870] shadow-md items-center justify-center text-[#282E3E] dark:text-white hover:scale-105 transition"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        <div
          ref={trackRef}
          onScroll={syncScrollState}
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((setItem) => (
            <Link
              key={setItem.id}
              to={setItem.to}
              className="snap-start shrink-0 w-[80%] sm:w-[278px] rounded-2xl border-2 border-[#D9DDE8] dark:border-[#2E3856] bg-white dark:bg-[#202140] p-5 hover:border-[#3B82F6] dark:hover:border-[#60A5FA] transition-colors flex flex-col justify-between min-h-[182px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="w-11 h-11 rounded-xl bg-[#F6F7FB] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>

                {setItem.badgeText && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F6F7FB] dark:bg-[#2E3856] text-[11px] font-bold text-[#586380] dark:text-[#C4CCF0]">
                    <TrendingUp className="w-3 h-3" />
                    {setItem.badgeText}
                  </span>
                )}
              </div>

              <div className="mt-4">
                <h3 className="text-[16px] leading-snug font-bold text-[#282E3E] dark:text-white line-clamp-2">
                  {setItem.title}
                </h3>

                <div className="mt-1.5 flex items-center justify-between gap-2 text-[13.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  <span className="truncate">
                    {setItem.cardsCount} thẻ • bởi {setItem.author}
                  </span>
                  <MoreVertical className="w-4 h-4 shrink-0 opacity-60" />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Pagination Dots */}
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Chuyển đến thẻ ${idx + 1}`}
              onClick={() => scrollToCard(idx)}
              className={`h-1.5 rounded-full transition-all ${
                activeIndex === idx
                  ? 'w-3 bg-[#4255FF] dark:bg-white'
                  : 'w-1.5 bg-[#D9DDE8] dark:bg-[#3D4870]'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
