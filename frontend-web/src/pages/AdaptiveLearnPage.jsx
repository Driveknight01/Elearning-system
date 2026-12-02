import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BrainCircuit,
  Check,
  ChevronDown,
  FileCheck2,
  Flag,
  Flame,
  Layers,
  Loader2,
  Settings,
  Star,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import assessmentApi from '../api/assessmentApi';
import flashcardApi from '../api/flashcardApi';
import LearnOptionsModal from '../components/study/LearnOptionsModal';
import LearnOptionsPopover from '../components/study/LearnOptionsPopover';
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
import { useAuthStore } from '../store/useAuthStore';
import { readCardStudyStats, recordCardStudyExposure } from '../utils/cardStatsStorage';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { extractApiErrorMessage } from '../utils/userHelpers';
import {
  buildAdaptiveLearnQueue,
  buildWrittenHint,
  prioritizeMissedAtSegmentStart,
  rebuildRemainingQueue,
  requeueMissedQuestion,
  retypeRemainingItems,
} from '../utils/adaptiveLearnScheduler';
import {
  playCorrectSound,
  playIncorrectSound,
  playRoundCompleteSound,
  playStreakFireSound,
} from '../utils/soundEffects';

function normalizeText(value, smartGrading = true) {
  const raw = value || '';
  if (!smartGrading) return raw.trim();
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const CARDS_PER_ROUND = 7;
const MAX_VISIBLE_SEGMENTS = 6;

function computeSegmentPlan(total) {
  const safeTotal = Math.max(1, total);
  if (safeTotal < 3) {
    return { segmentsCount: safeTotal, stepSize: 1 };
  }
  if (safeTotal < 21) {
    const segmentsCount = 3;
    const stepSize = Math.ceil(safeTotal / segmentsCount); // e.g. 15 -> 5, 12 -> 4, 13 -> 5
    return { segmentsCount, stepSize };
  }
  const segmentsCount = Math.min(
    MAX_VISIBLE_SEGMENTS,
    Math.ceil(safeTotal / CARDS_PER_ROUND)
  );
  const stepSize = Math.ceil(safeTotal / segmentsCount);
  return { segmentsCount, stepSize };
}

const STAR_BURST_VECTORS = [
  { tx: '0px', ty: '-36px' },
  { tx: '26px', ty: '-26px' },
  { tx: '36px', ty: '0px' },
  { tx: '24px', ty: '26px' },
  { tx: '0px', ty: '34px' },
  { tx: '-24px', ty: '26px' },
  { tx: '-36px', ty: '0px' },
  { tx: '-26px', ty: '-26px' },
];

function QuizletFlameBadge({ count, glowing = false, shaking = false }) {
  return (
    <div
      className={`relative w-12 h-14 flex items-end justify-center select-none ${
        shaking ? 'animate-bar-shake' : ''
      }`}
    >
      {glowing && (
        <span className="absolute inset-0 rounded-full bg-gradient-to-t from-[#FF7A00]/60 via-[#FFB800]/50 to-transparent blur-md animate-pulse pointer-events-none" />
      )}

      <div className={`relative w-12 h-14 ${glowing ? 'animate-flame-flicker' : ''}`}>
        <svg viewBox="0 0 48 56" className="w-12 h-14 overflow-visible drop-shadow-sm">
          <path
            d="M24.8 1.5 C27.5 7.5, 34.5 11.5, 39.2 18.5 C42.4 23.4, 44.0 29.0, 43.6 34.8 C42.8 45.6, 34.4 53.5, 24 53.5 C13.6 53.5, 5.2 45.6, 4.4 34.8 C4.0 28.5, 6.2 22.4, 10.6 17.2 C12.8 14.6, 15.0 11.8, 16.0 9.2 C17.8 11.4, 19.8 12.0, 21.4 10.2 C23.0 8.2, 23.9 4.8, 24.8 1.5 Z"
            fill="#FF8C00"
          />
          <circle cx="24" cy="34.5" r="16.2" fill="#FFD02C" />
        </svg>

        <span className="absolute bottom-[13px] inset-x-0 text-center text-[14px] font-extrabold text-[#282E3E] leading-none">
          {count}
        </span>
      </div>
    </div>
  );
}

function SegmentedProgressBar({
  completedCount,
  displayNumber,
  total,
  streak = 0,
  starBurstActive = false,
  knowShimmerKey = 0,
  dontKnowFlash = false,
  streak10Glow = false,
  fireBurstActive = false,
  smokeShakeActive = false,
  smokeBurstKey = 0,
  jumpToNextSegment = false,
}) {
  const safeTotal = Math.max(total, 1);
  const { segmentsCount, stepSize } = computeSegmentPlan(safeTotal);
  const isStreak10 = streak >= 10 && !dontKnowFlash;
  const isStreak15 = streak >= 15 && !dontKnowFlash;
  const isGlowing = isStreak15 || streak10Glow || fireBurstActive;

  const clampedCompleted = Math.min(safeTotal, Math.max(0, completedCount));
  const rawFilled = Math.min(segmentsCount, clampedCompleted / stepSize);
  const filledTrackPct = (rawFilled / segmentsCount) * 100;

  // Exact CSS Grid geometry (`gap-1.5` = 6px, circle badge `w-9 h-9` = 36px diameter / 18px radius):
  // - At segment end (e.g. card 7/5 before Round Break): circle right edge sits flush with segment end.
  // - Right after exiting Round Break (`jumpToNextSegment`): circle left edge sits flush with next segment start.
  const isAtBoundary =
    clampedCompleted > 0 &&
    clampedCompleted % stepSize === 0 &&
    clampedCompleted < safeTotal;

  let activeSegIdx;
  let localPos;
  if (isAtBoundary && !jumpToNextSegment) {
    activeSegIdx = Math.min(segmentsCount - 1, Math.floor(clampedCompleted / stepSize) - 1);
    localPos = stepSize;
  } else {
    activeSegIdx = Math.min(segmentsCount - 1, Math.floor(clampedCompleted / stepSize));
    localPos = clampedCompleted - activeSegIdx * stepSize;
  }

  const isLastSegment = activeSegIdx === segmentsCount - 1;
  const segCapacity = isLastSegment
    ? Math.max(1, safeTotal - activeSegIdx * stepSize)
    : stepSize;
  const localRatio = Math.min(1, Math.max(0, localPos / segCapacity));

  const totalGapPx = (segmentsCount - 1) * 6;
  const segWidthExpr = `(100% - ${totalGapPx}px) / ${segmentsCount}`;
  const segLeftExpr = `${activeSegIdx} * ((${segWidthExpr}) + 6px)`;
  const badgeLeftCss = `calc(${segLeftExpr} + 18px + ((${segWidthExpr}) - 36px) * ${localRatio})`;

  return (
    <div className="sticky top-16 z-20 bg-white/95 dark:bg-[#0A092D]/95 backdrop-blur">
      <div className="max-w-[920px] w-full mx-auto px-4 pt-2 pb-4">
        <div
          className={`relative flex items-center gap-2.5 ${
            smokeShakeActive ? 'animate-bar-shake' : fireBurstActive ? 'animate-[barShake_750ms_ease-in-out_4]' : ''
          }`}
        >
          <div className="flex-1 relative h-3.5">
            <div
              className="w-full h-full grid gap-1.5"
              style={{ gridTemplateColumns: `repeat(${segmentsCount}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: segmentsCount }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-full rounded-full bg-[#D9DDE8] dark:bg-[#2E3856]"
                />
              ))}
            </div>

            {/* Unified gradient fill clipped cleanly across all traversed segments */}
            <div
              className={`absolute inset-0 grid gap-1.5 pointer-events-none ${
                isGlowing && filledTrackPct > 0 ? 'drop-shadow-[0_0_8px_rgba(255,168,0,0.7)]' : ''
              }`}
              style={{ gridTemplateColumns: `repeat(${segmentsCount}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: segmentsCount }).map((_, idx) => {
                let segFill = 0;
                if (idx < activeSegIdx) {
                  segFill = 1;
                } else if (idx === activeSegIdx) {
                  segFill = localRatio;
                }
                const fillWidthCss =
                  segFill >= 1
                    ? '100%'
                    : segFill <= 0
                    ? '0%'
                    : `calc(18px + (100% - 36px) * ${segFill})`;
                return (
                  <div key={idx} className="relative h-full rounded-full overflow-hidden">
                    {segFill > 0 && (
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: fillWidthCss,
                          background: dontKnowFlash
                            ? '#FB923C'
                            : isGlowing
                            ? 'linear-gradient(90deg, #FF8A00 0%, #FFB800 50%, #FFE066 100%)'
                            : isStreak10
                            ? '#FFDC5E'
                            : '#18C57B',
                          backgroundSize: isGlowing ? `${segmentsCount * 100}% 100%` : undefined,
                          backgroundPosition: isGlowing
                            ? `${segmentsCount > 1 ? (idx / (segmentsCount - 1)) * 100 : 0}% 0`
                            : undefined,
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Diagonal shimmer sweep from start of 1st bar to current badge on Know */}
            {knowShimmerKey > 0 && (
              <div
                key={knowShimmerKey}
                className="absolute inset-y-0 left-0 overflow-hidden rounded-full pointer-events-none"
                style={{ width: `${Math.max(filledTrackPct, 4)}%` }}
              >
                <div
                  className="h-full w-24 animate-progress-sweep"
                  style={{
                    background:
                      'linear-gradient(115deg, transparent 0%, rgba(255,255,255,0.88) 50%, transparent 100%)',
                  }}
                />
              </div>
            )}

            {/* Sliding Current Badge (shakes together with the bar!) */}
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-300 pointer-events-none"
              style={{ left: badgeLeftCss }}
            >
              {isStreak10 ? (
                <div className="-mt-2.5">
                  <QuizletFlameBadge
                    count={Math.min(displayNumber, safeTotal)}
                    glowing={isGlowing}
                    shaking={smokeShakeActive || fireBurstActive}
                  />
                </div>
              ) : (
                <div
                  className={`w-9 h-9 rounded-full text-sm font-extrabold flex items-center justify-center shadow-md transition-colors duration-200 ${
                    dontKnowFlash ? 'bg-[#F97316] text-white' : 'bg-[#0B6E4F] text-white'
                  }`}
                >
                  {Math.min(displayNumber, safeTotal)}
                </div>
              )}

              {/* Clearer, slower smoke wisps when breaking a fire streak */}
              {smokeBurstKey > 0 && (
                <div key={smokeBurstKey} className="absolute -top-3 left-1/2 -translate-x-1/2 pointer-events-none">
                  <span
                    className="absolute w-5 h-5 rounded-full bg-[#6B7280]/80 blur-[1px] animate-smoke-puff"
                    style={{ '--sx': '-18px', left: '-8px' }}
                  />
                  <span
                    className="absolute w-6 h-6 rounded-full bg-[#9CA3AF]/85 blur-[1px] animate-smoke-puff"
                    style={{ '--sx': '2px', animationDelay: '140ms' }}
                  />
                  <span
                    className="absolute w-4 h-4 rounded-full bg-[#4B5563]/70 blur-[1px] animate-smoke-puff"
                    style={{ '--sx': '18px', left: '8px', animationDelay: '260ms' }}
                  />
                  <span
                    className="absolute w-5 h-5 rounded-full bg-[#9CA3AF]/80 blur-[1px] animate-smoke-puff"
                    style={{ '--sx': '-10px', left: '2px', animationDelay: '400ms' }}
                  />
                  <span
                    className="absolute w-4 h-4 rounded-full bg-[#6B7280]/75 blur-[1px] animate-smoke-puff"
                    style={{ '--sx': '10px', left: '-2px', animationDelay: '540ms' }}
                  />
                </div>
              )}

              {/* Small green stars bursting out ONLY right before Round Break */}
              {starBurstActive && (
                <div className="absolute inset-0 pointer-events-none">
                  {STAR_BURST_VECTORS.map((vec, idx) => (
                    <Star
                      key={idx}
                      className="w-3.5 h-3.5 text-[#18C57B] fill-[#18C57B] absolute top-1/2 left-1/2 animate-star-burst"
                      style={{ '--tx': vec.tx, '--ty': vec.ty }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Total Count Badge */}
          <div className="w-9 h-9 rounded-full bg-[#D9DDE8]/85 dark:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] text-sm font-bold flex items-center justify-center shrink-0">
            {total}
          </div>
        </div>
      </div>
    </div>
  );
}

function RoundBreakProgress({ knownCount, totalUniqueCards, streak }) {
  const safeTotal = Math.max(totalUniqueCards, 1);
  const targetPct = Math.min(100, Math.round((knownCount / safeTotal) * 100));
  const prevKnown = Math.max(0, knownCount - CARDS_PER_ROUND);
  const startPct = Math.min(100, Math.round((prevKnown / safeTotal) * 100));

  const [barPct, setBarPct] = useState(startPct);
  const [displayPct, setDisplayPct] = useState(startPct);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setBarPct(targetPct);
    });

    const duration = 700;
    const startTime = performance.now();
    let frameId;
    const tick = (now) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayPct(Math.round(startPct + (targetPct - startPct) * eased));
      if (elapsed < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };
    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(frameId);
    };
  }, [startPct, targetPct]);

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
        Tiến độ tổng học phần:{' '}
        <span className="text-[#0B6E4F] dark:text-[#18C57B] font-extrabold">
          {displayPct}%
        </span>
      </p>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 h-3.5 rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] overflow-visible">
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              streak >= 10 ? 'bg-[#FFCD1F]' : 'bg-[#18C57B]'
            }`}
            style={{ width: `${barPct}%` }}
          />
          <div
            className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full text-xs font-extrabold flex items-center justify-center shadow transition-all duration-700 ease-out ${
              streak >= 10 ? 'bg-[#F59E0B] text-[#282E3E]' : 'bg-[#0B6E4F] text-white'
            }`}
            style={{ left: `${Math.max(2, Math.min(98, barPct))}%` }}
          >
            {knownCount}
          </div>
        </div>
        <div className="w-9 h-9 rounded-full bg-[#EDEFF4] dark:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] text-xs font-bold flex items-center justify-center shrink-0">
          {totalUniqueCards}
        </div>
      </div>

      <div className="flex items-center justify-between text-sm font-bold text-[#586380] dark:text-[#A8B1D1] border-b border-[#EDEFF4] dark:border-[#2E3856] pb-6">
        <span className="text-[#0B6E4F] dark:text-[#18C57B]">Đã hoàn thành</span>
        <span>Tổng số câu hỏi</span>
      </div>
    </div>
  );
}

function BottomStreakFire() {
  return (
    <div className="fixed bottom-0 inset-x-0 pointer-events-none z-10 flex justify-center overflow-hidden">
      <div className="relative w-full max-w-[820px] h-32 animate-fire-rise">
        {/* Soft warm glow */}
        <div className="absolute inset-x-12 bottom-0 h-28 bg-gradient-to-t from-[#FF9500]/35 via-[#FFCD1F]/20 to-transparent blur-xl" />

        {/* Rising embers */}
        <span className="absolute left-[22%] bottom-12 w-2 h-4 rounded-full bg-[#EA580C] animate-ember-float" />
        <span
          className="absolute right-[24%] bottom-16 w-2 h-4 rounded-full bg-[#D97706] animate-ember-float"
          style={{ animationDelay: '0.45s' }}
        />
        <span
          className="absolute left-[52%] bottom-20 w-1.5 h-3.5 rounded-full bg-[#F59E0B] animate-ember-float"
          style={{ animationDelay: '0.9s' }}
        />

        {/* Stylized layered flame peaks with flicker motion */}
        <svg
          viewBox="0 0 800 120"
          preserveAspectRatio="none"
          className="w-full h-full block animate-flame-flicker"
        >
          <path
            d="M40,120 L110,45 L175,95 L235,35 L295,88 L375,20 L455,85 L535,38 L610,82 L680,22 L760,120 Z"
            fill="#D9531E"
          />
          <path
            d="M85,120 L145,62 L215,105 L280,55 L345,100 L425,45 L505,98 L585,55 L660,102 L725,52 L775,120 Z"
            fill="#EA580C"
          />
          <path
            d="M120,120 L175,78 L245,112 L320,68 L395,110 L470,62 L545,108 L625,70 L695,112 L745,82 L780,120 Z"
            fill="#FFCD1F"
          />
        </svg>
      </div>
    </div>
  );
}

export default function AdaptiveLearnPage() {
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
    modeKey: 'learn',
    modeLabel: 'Học',
  });
  const [starredCardIds, setStarredCardIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Menus & Modals
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [allOptionsOpen, setAllOptionsOpen] = useState(false);

  // Unified Quizlet-style Learn Options
  const [settings, setSettings] = useState({
    shuffle: false,
    studyStarred: false,
    soundEnabled: true,
    autoTts: false,
    smartGrading: true,
    promptSide: 'TERM',
    enabledTypes: ['MULTIPLE_CHOICE', 'WRITTEN'],
  });

  // Session State
  const [questions, setQuestions] = useState([]);
  const [totalUniqueCards, setTotalUniqueCards] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [knownCount, setKnownCount] = useState(0);
  const [jumpToNextSegment, setJumpToNextSegment] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [flipCount, setFlipCount] = useState(0);
  const [writtenInput, setWrittenInput] = useState('');
  const [showWrittenHint, setShowWrittenHint] = useState(false);
  const [isGradingWritten, setIsGradingWritten] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [streak, setStreak] = useState(0);
  const [starBurstActive, setStarBurstActive] = useState(false);
  const [knowShimmerKey, setKnowShimmerKey] = useState(0);
  const [dontKnowFlash, setDontKnowFlash] = useState(false);
  const [streak10Glow, setStreak10Glow] = useState(false);
  const [fireBurstActive, setFireBurstActive] = useState(false);
  const [smokeShakeActive, setSmokeShakeActive] = useState(false);
  const [smokeBurstKey, setSmokeBurstKey] = useState(0);
  const [swipeAnim, setSwipeAnim] = useState(''); // 'animate-swipe-right' | 'animate-swipe-left' | ''
  const [slideInKey, setSlideInKey] = useState(0);
  const [roundBreakCards, setRoundBreakCards] = useState(null);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState('memorize');
  const [prefsToastVisible, setPrefsToastVisible] = useState(false);
  const [prefsToastKey, setPrefsToastKey] = useState(0);
  const hasMountedSettingsRef = useRef(false);
  const suppressNextPrefsToastRef = useRef(false);

  const goalStorageKey = resolvedSetId
    ? `smartflash_learn_goal_${resolvedSetId}`
    : shareToken
    ? `smartflash_learn_goal_share_${shareToken}`
    : null;
  const friendsUserPart = user?.id ? `u${user.id}` : 'guest';
  const resumeStorageKey = friends.isFriendsMode
    ? `smartflash_learn_friends_resume_${friendsUserPart}_${friends.sessionId}`
    : resolvedSetId
    ? `smartflash_learn_resume_${resolvedSetId}`
    : shareToken
    ? `smartflash_learn_resume_share_${shareToken}`
    : null;
  const friendsSummaryStorageKey = friends.isFriendsMode
    ? `smartflash_learn_friends_summary_${friendsUserPart}_${friends.sessionId}`
    : null;
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState(null);

  const cardFlipped = flipCount % 2 === 1;

  const startedAtRef = useRef(Date.now());
  const questionStartedAtRef = useRef(Date.now());
  const modeMenuRef = useRef(null);
  const missedCardIdsRef = useRef(new Set());
  const baseCardsRef = useRef([]);
  const completedModeKeysRef = useRef(new Set());
  const prevOptionsRef = useRef(null);
  const lastSpokenKeyRef = useRef('');

  const backUrl = shareToken
    ? `/sets/share/${encodeURIComponent(shareToken)}`
    : `/sets/${resolvedSetId || id}${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`;

  useEffect(() => {
    if (!modeMenuOpen) return;
    const handleOutside = (e) => {
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target)) {
        setModeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [modeMenuOpen]);

  const loadSession = useCallback(async (forceRestart = false) => {
    const isInitialLoad = questions.length === 0 && !setDetail;
    if (isInitialLoad) {
      setLoading(true);
    } else {
      setSwitchingMode(true);
    }
    setError('');
    setSummary(null);
    setAnswers([]);
    setStreak(0);
    setStarBurstActive(false);
    setKnowShimmerKey(0);
    setDontKnowFlash(false);
    setStreak10Glow(false);
    setFireBurstActive(false);
    setSmokeShakeActive(false);
    setSmokeBurstKey(0);
    setSwipeAnim('');
    setSlideInKey(0);
    setRoundBreakCards(null);
    setCurrentIndex(0);
    setKnownCount(0);
    setJumpToNextSegment(false);
    setFlipCount(0);
    setWrittenInput('');
    setShowWrittenHint(false);
    setFeedback(null);
    missedCardIdsRef.current = new Set();
    completedModeKeysRef.current = new Set();
    lastSpokenKeyRef.current = '';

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

        if (isAuthenticated) {
          flashcardApi
            .getStarredCards(targetSetId, queryToken)
            .then((s) => setStarredCardIds(s.data?.cardIds || []))
            .catch(() => {});
        }
      }

      const initGoalKey = targetSetId
        ? `smartflash_learn_goal_${targetSetId}`
        : shareToken
        ? `smartflash_learn_goal_share_${shareToken}`
        : null;
      const initResumeKey = friends.isFriendsMode
        ? `smartflash_learn_friends_resume_${friendsUserPart}_${friends.sessionId}`
        : targetSetId
        ? `smartflash_learn_resume_${targetSetId}`
        : shareToken
        ? `smartflash_learn_resume_share_${shareToken}`
        : null;
      const initFriendsSummaryKey = friends.isFriendsMode
        ? `smartflash_learn_friends_summary_${friendsUserPart}_${friends.sessionId}`
        : null;

      let serverFriendsCheckpoint = null;
      let serverSoloResume = null;
      if (!forceRestart) {
        if (friends.isFriendsMode && friends.sessionId) {
          serverFriendsCheckpoint = await fetchCurrentUserFriendsCheckpoint(friends.sessionId, user);
        } else if (!friends.isFriendsMode && isAuthenticated && targetSetId) {
          try {
            const interRes = await flashcardApi.getInteraction(
              targetSetId,
              queryToken || detail?.shareToken
            );
            serverSoloResume = interRes?.data?.resumeStateJson?.adaptiveLearn || null;
          } catch {
            // Fallback to localStorage
          }
        }
      }

      // If THIS user already completed this Study with Friends session, restore Results screen
      if (!forceRestart && friends.isFriendsMode) {
        let localSummaryPayload = null;
        if (initFriendsSummaryKey) {
          try {
            const rawSummary = localStorage.getItem(initFriendsSummaryKey);
            if (rawSummary) localSummaryPayload = JSON.parse(rawSummary);
          } catch {
            // Ignore corrupted summary cache
          }
        }
        const resolvedSummaryPayload =
          localSummaryPayload?.summary
            ? localSummaryPayload
            : serverFriendsCheckpoint?.completedSummary
            ? {
                summary: serverFriendsCheckpoint.completedSummary,
                totalUniqueCards: serverFriendsCheckpoint.totalUniqueCards,
                missedCardIds: serverFriendsCheckpoint.missedCardIds,
              }
            : null;
        if (resolvedSummaryPayload?.summary) {
          missedCardIdsRef.current = new Set(resolvedSummaryPayload.missedCardIds || []);
          setTotalUniqueCards(resolvedSummaryPayload.totalUniqueCards || detail?.cards?.length || 1);
          setKnownCount(resolvedSummaryPayload.totalUniqueCards || detail?.cards?.length || 1);
          setSummary(resolvedSummaryPayload.summary);
          return;
        }
      }

      // Restore in-progress session from PostgreSQL or localStorage when re-entering without forceRestart
      if (!forceRestart && (initResumeKey || serverFriendsCheckpoint || serverSoloResume)) {
        try {
          let localSaved = null;
          if (initResumeKey) {
            const rawSaved = localStorage.getItem(initResumeKey);
            if (rawSaved) localSaved = JSON.parse(rawSaved);
          }
          const serverCandidate = friends.isFriendsMode ? serverFriendsCheckpoint : serverSoloResume;
          const saved = (() => {
            if (!localSaved) return serverCandidate || null;
            if (!serverCandidate) return localSaved;
            const tl = Number(localSaved.updatedAt) || 0;
            const ts = Number(serverCandidate.updatedAt) || 0;
            return ts > tl ? serverCandidate : localSaved;
          })();
          if (
            Array.isArray(saved?.questions) &&
            saved.questions.length > 0 &&
            typeof saved.currentIndex === 'number' &&
            saved.currentIndex < saved.questions.length
          ) {
            baseCardsRef.current = Array.isArray(saved.baseCards) ? saved.baseCards : saved.questions;
            missedCardIdsRef.current = new Set(saved.missedCardIds || []);
            completedModeKeysRef.current = new Set(saved.completedModeKeys || []);
            setQuestions(saved.questions);
            setTotalUniqueCards(saved.totalUniqueCards || saved.questions.length);
            setCurrentIndex(saved.currentIndex);
            setKnownCount(saved.knownCount || 0);
            setAnswers(Array.isArray(saved.answers) ? saved.answers : []);
            setStreak(saved.streak || 0);
            if (saved.settings) {
              suppressNextPrefsToastRef.current = true;
              setSettings(saved.settings);
              prevOptionsRef.current = {
                enabledTypes: saved.settings.enabledTypes,
                shuffle: saved.settings.shuffle,
                promptSide: saved.settings.promptSide,
                studyStarred: saved.settings.studyStarred,
              };
            }
            startedAtRef.current = Date.now();
            questionStartedAtRef.current = Date.now();
            return;
          }
        } catch {
          // Ignore corrupted resume cache and start fresh
        }
      }

      if (!friends.isFriendsMode && initGoalKey && !localStorage.getItem(initGoalKey)) {
        setSelectedGoal('memorize');
        setGoalModalOpen(true);
      }

      const effectiveShareToken = queryToken || (shareToken ? detail?.shareToken : undefined);
      const effectiveQuestionTypes = friends.isFriendsMode
        ? ['MULTIPLE_CHOICE', 'WRITTEN']
        : settings.enabledTypes;

      const res = await assessmentApi.generateTest({
        setId: targetSetId,
        mode: 'ADAPTIVE_LEARN',
        questionTypes: effectiveQuestionTypes,
        promptSide: settings.promptSide,
        starredOnly: friends.isFriendsMode ? false : settings.studyStarred,
        shareToken: effectiveShareToken,
      });

      const rawQuestions = res.data?.questions || [];
      baseCardsRef.current = rawQuestions;

      let activeEnabledTypes = effectiveQuestionTypes;
      if (friends.isFriendsMode) {
        // In Study with Friends Learn mode, ALWAYS combine MULTIPLE_CHOICE + WRITTEN for ALL users
        activeEnabledTypes = ['MULTIPLE_CHOICE', 'WRITTEN'];
        suppressNextPrefsToastRef.current = true;
        setSettings((prev) => ({
          ...prev,
          enabledTypes: activeEnabledTypes,
          studyStarred: false,
        }));
      }

      const { queue, totalTarget } = buildAdaptiveLearnQueue(
        rawQuestions,
        activeEnabledTypes,
        settings.shuffle
      );
      prevOptionsRef.current = {
        enabledTypes: activeEnabledTypes,
        shuffle: settings.shuffle,
        promptSide: settings.promptSide,
        studyStarred: settings.studyStarred,
      };
      setQuestions(queue);
      setTotalUniqueCards(totalTarget);
      startedAtRef.current = Date.now();
      questionStartedAtRef.current = Date.now();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể khởi tạo phiên Học thích ứng.'));
    } finally {
      setLoading(false);
      setSwitchingMode(false);
    }
  }, [id, shareToken, queryToken, isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadSession(false);
  }, [loadSession]);

  // Sync live progress percentage, accuracy & missed/known cards to Study with Friends sidebar & summary
  useEffect(() => {
    if (loading || !friends.isFriendsMode || totalUniqueCards <= 0) return;
    const pct = summary
      ? 100
      : Math.min(100, Math.round((knownCount / totalUniqueCards) * 100));
    const totalAnswered = answers.length;
    const correctAnswered = answers.filter((a) => a._isCorrect).length;
    const accuracyPct =
      summary && typeof summary.scorePercent === 'number'
        ? Math.round(summary.scorePercent)
        : totalAnswered > 0
        ? Math.round((correctAnswered / totalAnswered) * 100)
        : undefined;
    const missedIds = Array.from(missedCardIdsRef.current || []);
    const allCardIds = (setDetail?.cards || []).map((c) => c.id);
    const knownIds = summary
      ? allCardIds.filter((cid) => !missedIds.includes(cid))
      : undefined;

    friends.reportProgress({
      progressPct: pct,
      status: summary || pct >= 100 ? 'completed' : 'studying',
      ...(accuracyPct !== undefined ? { accuracyPct } : {}),
      missedCardIds: missedIds,
      ...(knownIds !== undefined ? { knownCardIds: knownIds } : {}),
    });
  }, [
    loading,
    friends.isFriendsMode,
    knownCount,
    totalUniqueCards,
    summary,
    answers,
    setDetail?.cards,
    friends.reportProgress,
  ]);

  // Mid-session option changes: apply to remaining cards WITHOUT resetting knownCount to 0
  useEffect(() => {
    if (loading || summary || baseCardsRef.current.length === 0) return;
    const prev = prevOptionsRef.current;
    if (!prev) {
      prevOptionsRef.current = {
        enabledTypes: settings.enabledTypes,
        shuffle: settings.shuffle,
        promptSide: settings.promptSide,
        studyStarred: settings.studyStarred,
      };
      return;
    }

    const typesChanged =
      JSON.stringify(prev.enabledTypes) !== JSON.stringify(settings.enabledTypes);
    const shuffleChanged = prev.shuffle !== settings.shuffle;
    const promptChanged = prev.promptSide !== settings.promptSide;
    const starChanged = prev.studyStarred !== settings.studyStarred;

    if (!typesChanged && !shuffleChanged && !promptChanged && !starChanged) return;

    prevOptionsRef.current = {
      enabledTypes: settings.enabledTypes,
      shuffle: settings.shuffle,
      promptSide: settings.promptSide,
      studyStarred: settings.studyStarred,
    };

    // Preserve exact progress bar state (`knownCount` & `totalUniqueCards`) when switching modes, shuffle, or promptSide
    const applyInPlaceRetype = (cardsSource) => {
      const remainingTail = retypeRemainingItems(
        questions.slice(currentIndex),
        cardsSource,
        settings.enabledTypes,
        shuffleChanged ? settings.shuffle : false
      );
      setQuestions((prevQ) => [...prevQ.slice(0, currentIndex), ...remainingTail]);
      setFeedback(null);
      setWrittenInput('');
      setShowWrittenHint(false);
      setFlipCount(0);
      lastSpokenKeyRef.current = '';
      setSlideInKey((k) => k + 1);
    };

    if ((promptChanged || starChanged) && resolvedSetId) {
      setSwitchingMode(true);
      const effectiveShareToken = queryToken || (shareToken ? setDetail?.shareToken : undefined);
      assessmentApi
        .generateTest({
          setId: resolvedSetId,
          mode: 'ADAPTIVE_LEARN',
          questionTypes: settings.enabledTypes,
          promptSide: settings.promptSide,
          starredOnly: settings.studyStarred,
          shareToken: effectiveShareToken,
        })
        .then((res) => {
          const freshCards = res.data?.questions || [];
          baseCardsRef.current = freshCards;
          if (starChanged) {
            const remainingQueue = rebuildRemainingQueue(
              freshCards,
              completedModeKeysRef.current,
              settings.enabledTypes,
              settings.shuffle,
              missedCardIdsRef.current,
              questions.slice(currentIndex)
            );
            setQuestions((prevQ) => [...prevQ.slice(0, currentIndex), ...remainingQueue]);
            setTotalUniqueCards(knownCount + remainingQueue.length);
            setFeedback(null);
            setWrittenInput('');
            setShowWrittenHint(false);
            setFlipCount(0);
            lastSpokenKeyRef.current = '';
            setSlideInKey((k) => k + 1);
          } else {
            applyInPlaceRetype(freshCards);
          }
        })
        .catch(() => {})
        .finally(() => setSwitchingMode(false));
    } else {
      applyInPlaceRetype(baseCardsRef.current);
    }
  }, [
    settings.enabledTypes,
    settings.shuffle,
    settings.promptSide,
    settings.studyStarred,
    loading,
    summary,
    resolvedSetId,
    queryToken,
    shareToken,
    setDetail?.shareToken,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-save in-progress Learn state to localStorage & PostgreSQL so leaving & returning resumes seamlessly
  useEffect(() => {
    if (
      loading ||
      summary ||
      !resumeStorageKey ||
      questions.length === 0 ||
      currentIndex >= questions.length
    ) {
      return undefined;
    }
    const snapshot = {
      questions,
      baseCards: baseCardsRef.current,
      currentIndex,
      knownCount,
      totalUniqueCards,
      answers,
      streak,
      settings,
      missedCardIds: Array.from(missedCardIdsRef.current),
      completedModeKeys: Array.from(completedModeKeysRef.current),
      updatedAt: Date.now(),
    };
    try {
      localStorage.setItem(resumeStorageKey, JSON.stringify(snapshot));
    } catch {
      // Ignore storage quota errors silently
    }

    const syncTimer = window.setTimeout(() => {
      if (friends.isFriendsMode && friends.sessionId) {
        syncProgressToServer(friends.sessionId, user, {
          checkpointState: snapshot,
        }).catch(() => {});
      } else if (!friends.isFriendsMode && isAuthenticated && resolvedSetId) {
        flashcardApi
          .saveResumeState(
            resolvedSetId,
            {
              studyMode: 'LEARN',
              resumeStateJson: {
                adaptiveLearn: snapshot,
              },
            },
            queryToken || setDetail?.shareToken
          )
          .catch(() => {});
      }
    }, 350);

    return () => window.clearTimeout(syncTimer);
  }, [
    resumeStorageKey,
    loading,
    summary,
    questions,
    currentIndex,
    knownCount,
    totalUniqueCards,
    answers,
    streak,
    settings,
    friends.isFriendsMode,
    friends.sessionId,
    user,
    isAuthenticated,
    resolvedSetId,
    queryToken,
    setDetail?.shareToken,
  ]);

  const currentQuestion = questions[currentIndex] || null;
  const totalQuestions = questions.length;

  // Auto-open hint in Written mode if the learner missed this card 2+ times (scaffolding)
  useEffect(() => {
    if (
      currentQuestion &&
      currentQuestion.questionType === 'WRITTEN' &&
      (currentQuestion._missCount || 0) >= 2
    ) {
      setShowWrittenHint(true);
    }
  }, [currentIndex, currentQuestion]);

  // Auto TTS: read prompt ONLY ONCE per displayed card
  useEffect(() => {
    if (!currentQuestion || loading || summary || roundBreakCards || goalModalOpen) return;
    if (!settings.autoTts || !settings.soundEnabled) return;
    const speakKey = `${currentIndex}-${currentQuestion.cardId}-${currentQuestion.questionType}`;
    if (lastSpokenKeyRef.current === speakKey) return;
    lastSpokenKeyRef.current = speakKey;
    const lang = settings.promptSide === 'TERM' ? setDetail?.termLang : setDetail?.defLang;
    speak(currentQuestion.prompt, lang);
  }, [currentIndex, currentQuestion, loading, summary, roundBreakCards, goalModalOpen, settings.autoTts, settings.soundEnabled, settings.promptSide, setDetail?.termLang, setDetail?.defLang, speak]);

  // Auto TTS for Flashcard mode inside Learn: read back face when flipped (and front face when flipped back)
  useEffect(() => {
    if (flipCount === 0) return;
    if (!currentQuestion || currentQuestion.questionType !== 'FLASHCARD_KNOW') return;
    if (loading || summary || roundBreakCards || goalModalOpen) return;
    if (!settings.autoTts || !settings.soundEnabled) return;

    const isBackFace = flipCount % 2 === 1;
    const textToSpeak = isBackFace ? currentQuestion.expectedAnswer : currentQuestion.prompt;
    const lang = isBackFace
      ? settings.promptSide === 'TERM'
        ? setDetail?.defLang
        : setDetail?.termLang
      : settings.promptSide === 'TERM'
      ? setDetail?.termLang
      : setDetail?.defLang;

    if (textToSpeak) {
      speak(textToSpeak, lang);
    }
  }, [flipCount, currentQuestion, loading, summary, roundBreakCards, goalModalOpen, settings.autoTts, settings.soundEnabled, settings.promptSide, setDetail?.termLang, setDetail?.defLang, speak]);

  const finishSession = useCallback(
    async (finalAnswers) => {
      if (resumeStorageKey) {
        localStorage.removeItem(resumeStorageKey);
      }
      if (!friends.isFriendsMode && isAuthenticated && resolvedSetId) {
        flashcardApi
          .saveResumeState(
            resolvedSetId,
            {
              studyMode: 'LEARN',
              resumeStateJson: {
                adaptiveLearn: null,
              },
            },
            queryToken || setDetail?.shareToken
          )
          .catch(() => {});
      }
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const correctCount = finalAnswers.filter((a) => a._isCorrect).length;
      const total = finalAnswers.length;
      const localSummary = {
        totalQuestions: total,
        correctAnswers: correctCount,
        scorePercent: total > 0 ? Math.round((correctCount * 10000) / total) / 100 : 0,
        durationSeconds,
        results: finalAnswers.map((a) => ({
          cardId: a.cardId,
          prompt: a._prompt,
          userAnswer: a._displayAnswer,
          correctAnswer: a._expectedAnswer,
          correct: a._isCorrect,
          questionType: a.questionType,
        })),
      };

      const persistFriendsSummary = (finalSummary) => {
        if (!friendsSummaryStorageKey || !finalSummary) return;
        const missedIds = Array.from(missedCardIdsRef.current || []);
        try {
          localStorage.setItem(
            friendsSummaryStorageKey,
            JSON.stringify({
              summary: finalSummary,
              totalUniqueCards,
              missedCardIds: missedIds,
              completedAt: Date.now(),
            })
          );
        } catch {
          // Ignore storage quota errors
        }
        if (friends.isFriendsMode && friends.sessionId) {
          syncProgressToServer(friends.sessionId, user, {
            status: 'completed',
            progressPct: 100,
            accuracyPct: Math.round(finalSummary?.scorePercent ?? 0),
            missedCardIds: missedIds,
            checkpointState: {
              completedSummary: finalSummary,
              totalUniqueCards,
              missedCardIds: missedIds,
              completedAt: Date.now(),
            },
          }).catch(() => {});
        }
      };

      if (!isAuthenticated || !resolvedSetId) {
        persistFriendsSummary(localSummary);
        setSummary(localSummary);
        return;
      }

      setSubmitting(true);
      try {
        const res = await assessmentApi.submitTest({
          setId: resolvedSetId,
          mode: 'ADAPTIVE_LEARN',
          promptSide: settings.promptSide,
          durationSeconds,
          shareToken: queryToken || (shareToken ? setDetail?.shareToken : undefined),
          answers: finalAnswers.map(({ _isCorrect, _prompt, _displayAnswer, _expectedAnswer, ...payload }) => payload),
        });
        const resolvedSummary = res.data || localSummary;
        persistFriendsSummary(resolvedSummary);
        setSummary(resolvedSummary);
      } catch {
        persistFriendsSummary(localSummary);
        setSummary(localSummary);
      } finally {
        setSubmitting(false);
      }
    },
    [
      isAuthenticated,
      resolvedSetId,
      settings.promptSide,
      queryToken,
      shareToken,
      setDetail?.shareToken,
      resumeStorageKey,
      friendsSummaryStorageKey,
      totalUniqueCards,
    ]
  );

  const advanceOrFinish = useCallback(
    (nextAnswers, swipeDirection = null, activeStreak = 0, isCorrect = true, nextKnown = knownCount, nextQueueLength = questions.length) => {
      const nextIdx = currentIndex + 1;
      const runTransition = () => {
        if (nextIdx < nextQueueLength) {
          const { stepSize } = computeSegmentPlan(totalUniqueCards);
          // Trigger Round Break ONLY when a segment milestone is reached AND not on a streak (>= 10)
          if (isCorrect && nextKnown > 0 && nextKnown % stepSize === 0 && nextKnown < totalUniqueCards) {
            // Pull missed cards from earlier segments to the front of the new progress segment
            setQuestions((prev) =>
              prioritizeMissedAtSegmentStart(prev, nextIdx, missedCardIdsRef.current, 2)
            );
            if (activeStreak < 10) {
              setJumpToNextSegment(false);
              setStarBurstActive(true);
              if (settings.soundEnabled) {
                playRoundCompleteSound();
              }
              const recentKnownCards = nextAnswers
                .filter((a) => a._isCorrect)
                .slice(-stepSize)
                .map((a) => ({
                  cardId: a.cardId,
                  prompt: a._prompt,
                  expectedAnswer: a._expectedAnswer,
                  imageUrl: a._imageUrl,
                  starred: a._starred,
                }));

              setTimeout(() => {
                setStarBurstActive(false);
                setSwipeAnim('');
                setRoundBreakCards(recentKnownCards);
                setJumpToNextSegment(true);
                setCurrentIndex(nextIdx);
                setFlipCount(0);
                setWrittenInput('');
                setShowWrittenHint(false);
                setFeedback(null);
                setSlideInKey((k) => k + 1);
                questionStartedAtRef.current = Date.now();
              }, 640);
              return;
            }
            // On a streak (>= 10): skip Round Break and jump to start of next segment
            setJumpToNextSegment(true);
          } else {
            setJumpToNextSegment(false);
          }

          setSwipeAnim('');
          setCurrentIndex(nextIdx);
          setFlipCount(0);
          setWrittenInput('');
          setShowWrittenHint(false);
          setFeedback(null);
          setSlideInKey((k) => k + 1);
          questionStartedAtRef.current = Date.now();
        } else {
          setSwipeAnim('');
          finishSession(nextAnswers);
        }
      };

      if (swipeDirection) {
        setSwipeAnim(swipeDirection === 'right' ? 'animate-learn-out-right' : 'animate-learn-out-left');
        setTimeout(runTransition, 420);
      } else {
        runTransition();
      }
    },
    [currentIndex, knownCount, totalUniqueCards, questions.length, settings.soundEnabled, finishSession]
  );

  const recordAndShowFeedback = useCallback(
    (itemPayload, isCorrect, displayAnswer, autoAdvance = false, isCloseEnough = false) => {
      if (!currentQuestion || feedback || swipeAnim) return;
      const responseTimeMs = Math.max(100, Date.now() - questionStartedAtRef.current);
      const entry = {
        ...itemPayload,
        cardId: currentQuestion.cardId,
        questionType: currentQuestion.questionType,
        responseTimeMs,
        _isCorrect: isCorrect,
        _prompt: currentQuestion.prompt,
        _displayAnswer: displayAnswer,
        _expectedAnswer: currentQuestion.expectedAnswer || '',
        _imageUrl: currentQuestion.imageUrl || null,
        _starred: currentQuestion.starred || false,
      };
      const nextAnswers = [...answers, entry];
      setAnswers(nextAnswers);
      if (resolvedSetId) {
        recordCardStudyExposure(user?.id, resolvedSetId, currentQuestion.cardId, isCorrect);
      }

      // Don't know / Wrong does NOT advance progress; instead re-queues card ~5 questions ahead
      let nextKnown = knownCount;
      let nextQueueLength = questions.length;
      if (isCorrect) {
        completedModeKeysRef.current.add(
          `${currentQuestion.cardId}-${currentQuestion.questionType}`
        );
        nextKnown = knownCount + 1;
        setKnownCount(nextKnown);
        setJumpToNextSegment(false);
      } else {
        missedCardIdsRef.current.add(currentQuestion.cardId);
        setQuestions((prev) => requeueMissedQuestion(prev, currentIndex, currentQuestion));
        nextQueueLength = questions.length + 1;
      }

      const wasOnFire = streak >= 10;
      const nextStreak = isCorrect ? streak + 1 : 0;
      setStreak(nextStreak);

      if (isCorrect) {
        setKnowShimmerKey((k) => k + 1);
        setDontKnowFlash(false);
        if (nextStreak === 10) {
          setStreak10Glow(true);
          setTimeout(() => setStreak10Glow(false), 2000);
        }
        if (nextStreak === 15) {
          setFireBurstActive(true);
          setTimeout(() => setFireBurstActive(false), 3000);
        }
      } else {
        if (wasOnFire) {
          setSmokeShakeActive(true);
          setSmokeBurstKey((k) => k + 1);
          setTimeout(() => setSmokeShakeActive(false), 1200);
        } else {
          setDontKnowFlash(true);
          setTimeout(() => setDontKnowFlash(false), 650);
        }
        setStreak10Glow(false);
        setFireBurstActive(false);
      }

      if (settings.soundEnabled) {
        if (isCorrect && (nextStreak === 10 || nextStreak === 15)) {
          playStreakFireSound();
        } else if (isCorrect) {
          playCorrectSound();
        } else {
          playIncorrectSound();
        }
      }

      if (autoAdvance) {
        advanceOrFinish(nextAnswers, isCorrect ? 'right' : 'left', nextStreak, isCorrect, nextKnown, nextQueueLength);
      } else {
        setFeedback({
          isCorrect,
          isCloseEnough,
          isSkipped: displayAnswer === '(Chưa biết)' && itemPayload?.userAnswer === '',
          userAnswer: displayAnswer,
          expectedAnswer: currentQuestion.expectedAnswer || '',
          nextAnswers,
          nextStreak,
          nextKnown,
          nextQueueLength,
        });

        // Auto TTS: speak the correct answer after answering MC or Written (right, wrong, or skipped)
        if (
          settings.autoTts &&
          settings.soundEnabled &&
          (currentQuestion.questionType === 'MULTIPLE_CHOICE' ||
            currentQuestion.questionType === 'WRITTEN') &&
          currentQuestion.expectedAnswer
        ) {
          const answerLang =
            settings.promptSide === 'TERM' ? setDetail?.defLang : setDetail?.termLang;
          setTimeout(() => {
            speak(currentQuestion.expectedAnswer, answerLang);
          }, 160);
        }

        // Auto-advance smoothly when answering Multiple Choice or Written exact-correctly
        // Give TTS enough time to finish reading the answer if autoTts is enabled
        if (
          isCorrect &&
          !isCloseEnough &&
          (currentQuestion.questionType === 'MULTIPLE_CHOICE' ||
            currentQuestion.questionType === 'WRITTEN')
        ) {
          const autoDelay =
            settings.autoTts && settings.soundEnabled
              ? Math.min(2800, Math.max(1500, (currentQuestion.expectedAnswer || '').length * 55))
              : 850;
          setTimeout(() => {
            advanceOrFinish(nextAnswers, null, nextStreak, true, nextKnown, nextQueueLength);
          }, autoDelay);
        }
      }
    },
    [
      currentQuestion,
      feedback,
      swipeAnim,
      answers,
      knownCount,
      questions.length,
      streak,
      settings.soundEnabled,
      settings.autoTts,
      settings.promptSide,
      setDetail?.termLang,
      setDetail?.defLang,
      speak,
      advanceOrFinish,
    ]
  );

  const handleSelectOption = useCallback(
    (option) => {
      if (!currentQuestion || feedback) return;
      const isCorrect =
        normalizeText(option, settings.smartGrading) ===
        normalizeText(currentQuestion.expectedAnswer, settings.smartGrading);
      recordAndShowFeedback({ userAnswer: option }, isCorrect, option, false);
    },
    [currentQuestion, feedback, settings.smartGrading, recordAndShowFeedback]
  );

  const handleSubmitWritten = async (e) => {
    e?.preventDefault();
    if (!currentQuestion || feedback || isGradingWritten) return;
    const trimmed = writtenInput.trim();
    if (!trimmed) return;

    const expected = currentQuestion.expectedAnswer || '';
    const mode = settings.gradingMode || 'moderate';

    // Fast local exact match
    if (normalizeText(trimmed, true) === normalizeText(expected, true)) {
      recordAndShowFeedback({ userAnswer: trimmed }, true, trimmed, false, false);
      return;
    }
    if (mode === 'strict') {
      recordAndShowFeedback({ userAnswer: trimmed }, false, trimmed, false, false);
      return;
    }

    // Approach 2: Semantic Embedding via ai-ml-service (with silent fallback on offline/timeout)
    setIsGradingWritten(true);
    try {
      const res = await assessmentApi.gradeSemanticAnswer({
        userAnswer: trimmed,
        expectedAnswer: expected,
        gradingMode: mode,
      });
      const verdict = res?.verdict || 'WRONG';
      const isCorrect = verdict === 'EXACT' || verdict === 'CLOSE_ENOUGH';
      const isCloseEnough = verdict === 'CLOSE_ENOUGH';
      recordAndShowFeedback({ userAnswer: trimmed }, isCorrect, trimmed, false, isCloseEnough);
    } catch {
      recordAndShowFeedback({ userAnswer: trimmed }, false, trimmed, false, false);
    } finally {
      setIsGradingWritten(false);
    }
  };

  const handleDontKnowWritten = () => {
    if (!currentQuestion || feedback) return;
    recordAndShowFeedback({ userAnswer: '' }, false, '(Chưa biết)', false);
  };

  const handleFlashcardKnow = (isKnown) => {
    if (!currentQuestion) return;
    recordAndShowFeedback(
      { isKnown },
      isKnown,
      isKnown ? 'Đã biết' : 'Chưa biết',
      true
    );
  };

  const handleToggleStar = async (e) => {
    e.stopPropagation();
    if (!currentQuestion || !isAuthenticated || !resolvedSetId) return;
    const cid = currentQuestion.cardId;
    const currentlyStarred = starredCardIds.includes(cid);
    try {
      if (currentlyStarred) {
        await flashcardApi.unstarCard(resolvedSetId, cid);
        setStarredCardIds((prev) => prev.filter((x) => x !== cid));
      } else {
        await flashcardApi.starCard(resolvedSetId, cid, queryToken);
        setStarredCardIds((prev) => (prev.includes(cid) ? prev : [...prev, cid]));
      }
    } catch {
      // Ignore star toggle error silently
    }
  };

  const handleOverrideWrittenCorrect = () => {
    if (!feedback || feedback.isCorrect || !currentQuestion) return;
    const updatedAnswers = answers.map((a, idx) =>
      idx === answers.length - 1 ? { ...a, _isCorrect: true } : a
    );
    const nextKnown = knownCount + 1;
    const nextStreak = streak + 1;
    completedModeKeysRef.current.add(
      `${currentQuestion.cardId}-${currentQuestion.questionType}`
    );
    setAnswers(updatedAnswers);
    setKnownCount(nextKnown);
    setStreak(nextStreak);
    setDontKnowFlash(false);
    setKnowShimmerKey((k) => k + 1);
    if (settings.soundEnabled) {
      playCorrectSound();
    }
    advanceOrFinish(
      updatedAnswers,
      null,
      nextStreak,
      true,
      nextKnown,
      questions.length
    );
  };

  const handleOverrideWrittenIncorrect = () => {
    if (!feedback || !feedback.isCorrect || !currentQuestion) return;
    const updatedAnswers = answers.map((a, idx) =>
      idx === answers.length - 1 ? { ...a, _isCorrect: false } : a
    );
    const nextKnown = Math.max(0, knownCount - 1);
    const nextQueueLength = questions.length + 1;
    completedModeKeysRef.current.delete(
      `${currentQuestion.cardId}-${currentQuestion.questionType}`
    );
    setAnswers(updatedAnswers);
    setKnownCount(nextKnown);
    setStreak(0);
    missedCardIdsRef.current.add(currentQuestion.cardId);
    setQuestions((prev) => requeueMissedQuestion(prev, currentIndex, currentQuestion));
    setDontKnowFlash(true);
    setTimeout(() => setDontKnowFlash(false), 650);
    if (settings.soundEnabled) {
      playIncorrectSound();
    }
    advanceOrFinish(
      updatedAnswers,
      null,
      0,
      false,
      nextKnown,
      nextQueueLength
    );
  };

  // Keyboard shortcuts (including "Press any key to continue" on Round Break & wrong MC/Written)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (goalModalOpen || popoverOpen || allOptionsOpen || loading || summary || !currentQuestion) return;

      // Dev/test shortcut: press '1' in Study with Friends mode to jump straight to Group Results screen
      if (
        friends.isFriendsMode &&
        e.key === '1' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        const totalAns = answers.length;
        const correctAns = answers.filter((a) => a._isCorrect).length;
        const quickPct = totalAns > 0 ? Math.round((correctAns / totalAns) * 100) : 75;
        setRoundBreakCards(null);
        setFeedback(null);
        setSummary({
          scorePercent: quickPct,
          correctCount: totalAns > 0 ? correctAns : Math.round((totalUniqueCards || 1) * 0.75),
          totalQuestions: totalAns > 0 ? totalAns : totalUniqueCards || 1,
        });
        return;
      }

      if (roundBreakCards) {
        if (!['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) {
          e.preventDefault();
          setRoundBreakCards(null);
          questionStartedAtRef.current = Date.now();
        }
        return;
      }
      if (feedback) {
        if (
          (!feedback.isCorrect || feedback.isCloseEnough) &&
          !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)
        ) {
          e.preventDefault();
          advanceOrFinish(
            feedback.nextAnswers,
            null,
            feedback.nextStreak,
            feedback.isCorrect,
            feedback.nextKnown,
            feedback.nextQueueLength
          );
        } else if (feedback.isCorrect && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          advanceOrFinish(
            feedback.nextAnswers,
            null,
            feedback.nextStreak,
            feedback.isCorrect,
            feedback.nextKnown,
            feedback.nextQueueLength
          );
        }
        return;
      }
      if (currentQuestion.questionType === 'MULTIPLE_CHOICE' && currentQuestion.options) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(currentQuestion.options[idx]);
        }
      } else if (currentQuestion.questionType === 'FLASHCARD_KNOW' && e.code === 'Space') {
        e.preventDefault();
        setFlipCount((prev) => prev + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [friends.isFriendsMode, answers, totalUniqueCards, goalModalOpen, popoverOpen, allOptionsOpen, loading, summary, roundBreakCards, currentQuestion, feedback, advanceOrFinish, handleSelectOption]);

  const togglePopoverQuestionType = (type) => {
    setSettings((prev) => {
      const exists = prev.enabledTypes.includes(type);
      if (exists) {
        if (prev.enabledTypes.length <= 1) return prev;
        return { ...prev, enabledTypes: prev.enabledTypes.filter((t) => t !== type) };
      }
      return { ...prev, enabledTypes: [...prev.enabledTypes, type] };
    });
  };

  const handleStartQuickMode = (quickMode) => {
    if (quickMode === 'WRITE') {
      const writeUrl = shareToken
        ? `/sets/share/${encodeURIComponent(shareToken)}/write`
        : `/sets/${resolvedSetId || id}/write${
            queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''
          }`;
      navigate(writeUrl);
    } else if (quickMode === 'SPELL') {
      const spellUrl = shareToken
        ? `/sets/share/${encodeURIComponent(shareToken)}/spell`
        : `/sets/${resolvedSetId || id}/spell${
            queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''
          }`;
      navigate(spellUrl);
    }
  };

  const isCurrentStarred = currentQuestion
    ? starredCardIds.includes(currentQuestion.cardId) || currentQuestion.starred
    : false;

  useEffect(() => {
    if (!hasMountedSettingsRef.current) {
      hasMountedSettingsRef.current = true;
      return;
    }
    if (suppressNextPrefsToastRef.current) {
      suppressNextPrefsToastRef.current = false;
      return;
    }
    setPrefsToastVisible(true);
    setPrefsToastKey((k) => k + 1);
  }, [settings]);

  const handleConfirmGoal = () => {
    if (goalStorageKey) {
      localStorage.setItem(goalStorageKey, selectedGoal);
    }
    const nextTypes =
      selectedGoal === 'cram' ? ['MULTIPLE_CHOICE'] : ['MULTIPLE_CHOICE', 'WRITTEN'];
    suppressNextPrefsToastRef.current = true;
    setSettings((prev) => ({
      ...prev,
      enabledTypes: nextTypes,
    }));
    setGoalModalOpen(false);
  };

  const handleRestartLearn = useCallback(() => {
    if (goalStorageKey) {
      localStorage.removeItem(goalStorageKey);
    }
    if (resumeStorageKey) {
      localStorage.removeItem(resumeStorageKey);
    }
    if (friendsSummaryStorageKey) {
      localStorage.removeItem(friendsSummaryStorageKey);
    }
    if (friends.isFriendsMode && friends.sessionId) {
      syncProgressToServer(friends.sessionId, user, {
        status: 'studying',
        progressPct: 0,
        clearCheckpoint: true,
      }).catch(() => {});
    } else if (!friends.isFriendsMode && isAuthenticated && resolvedSetId) {
      flashcardApi
        .saveResumeState(
          resolvedSetId,
          {
            studyMode: 'LEARN',
            resumeStateJson: {
              adaptiveLearn: null,
            },
          },
          queryToken || setDetail?.shareToken
        )
        .catch(() => {});
    }
    setSelectedGoal('memorize');
    setGoalModalOpen(true);
    loadSession(true);
  }, [goalStorageKey, resumeStorageKey, loadSession]);

  useEffect(() => {
    if (!prefsToastVisible) return undefined;
    const timer = setTimeout(() => setPrefsToastVisible(false), 3800);
    return () => clearTimeout(timer);
  }, [prefsToastVisible, prefsToastKey]);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A092D] text-[#282E3E] dark:text-white flex flex-col">
      {/* Minimalist Quizlet Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0A092D]/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Left: Shared Quizlet-style Mode Pill Dropdown */}
          <StudyModeDropdown
            currentMode="learn"
            onSelectMode={(item) => {
              if (item.key === 'flashcards' || item.key === 'test' || item.key === 'match' || item.key === 'blast') {
                navigate(
                  shareToken
                    ? `/sets/share/${encodeURIComponent(shareToken)}/${item.key}`
                    : `/sets/${resolvedSetId || id}/${item.key}${
                        queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''
                      }`
                );
              }
            }}
          />

          {/* Right: Options Gear (or Study With Friends pill) + Close X */}
          <div className="relative flex items-center gap-2">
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
                onClick={() => setPopoverOpen((p) => !p)}
                className="p-2.5 rounded-full hover:bg-white dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition"
                title="Tùy chọn"
              >
                <Settings className="w-5 h-5" />
              </button>
            )}

            <LearnOptionsPopover
              open={popoverOpen}
              onClose={() => setPopoverOpen(false)}
              shuffle={settings.shuffle}
              onToggleShuffle={() => setSettings((p) => ({ ...p, shuffle: !p.shuffle }))}
              studyStarred={settings.studyStarred}
              hasStarredCards={starredCardIds.length > 0}
              onToggleStudyStarred={() =>
                setSettings((p) => ({ ...p, studyStarred: !p.studyStarred }))
              }
              soundEnabled={settings.soundEnabled}
              onToggleSound={() => setSettings((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
              enabledTypes={settings.enabledTypes}
              onToggleQuestionType={togglePopoverQuestionType}
              onOpenAllOptions={() => setAllOptionsOpen(true)}
            />

            <Link
              to={backUrl}
              className="p-2.5 rounded-full hover:bg-white dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Segmented Progress Bar (hidden on Round Break & Final Summary) */}
      {!loading && !error && !summary && !roundBreakCards && totalUniqueCards > 0 && (
        <SegmentedProgressBar
          completedCount={knownCount}
          displayNumber={knownCount}
          total={totalUniqueCards}
          streak={streak}
          starBurstActive={starBurstActive}
          knowShimmerKey={knowShimmerKey}
          dontKnowFlash={dontKnowFlash}
          streak10Glow={streak10Glow}
          fireBurstActive={fireBurstActive}
          smokeShakeActive={smokeShakeActive}
          smokeBurstKey={smokeBurstKey}
          jumpToNextSegment={jumpToNextSegment}
        />
      )}

      {/* Main Content (1180px on Round Break; extra pb-[132px] when bottom feedback bar is shown) */}
      <main
        className={`flex-1 w-full mx-auto flex flex-col items-center transition-opacity duration-200 ${
          roundBreakCards ? 'max-w-[1180px] px-4 sm:px-8 pb-6' : 'max-w-[920px] px-4'
        } ${
          !roundBreakCards && feedback && (!feedback.isCorrect || feedback.isCloseEnough)
            ? 'pb-[120px]'
            : 'pb-[44px]'
        } ${switchingMode ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}
      >
        {loading ? (
          <div className="w-full min-h-[420px] bg-white dark:bg-[#202140] rounded-2xl shadow-sm border border-[#EDEFF4] dark:border-[#2E3856] flex flex-col items-center justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-[#4255FF]" />
            <p className="mt-3 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
              Đang chuẩn bị lộ trình học thích ứng...
            </p>
          </div>
        ) : error ? (
          <div className="w-full max-w-xl bg-white dark:bg-[#202140] rounded-2xl border border-rose-200 dark:border-rose-800 p-8 text-center mt-8">
            <p className="text-rose-600 dark:text-rose-400 font-bold">{error}</p>
            <div className="mt-4 flex justify-center gap-3">
              <button
                type="button"
                onClick={loadSession}
                className="px-5 py-2.5 rounded-full bg-[#4255FF] text-white font-bold text-sm"
              >
                Thử lại
              </button>
              <Link
                to={backUrl}
                className="px-5 py-2.5 rounded-full border border-[#D9DDE8] dark:border-[#2E3856] font-bold text-sm"
              >
                Quay lại
              </Link>
            </div>
          </div>
        ) : summary && friends.isFriendsMode ? (
          <StudyFriendsSummary
            friends={friends}
            setTitle={setDetail?.title || ''}
            cards={setDetail?.cards || []}
            yourAccuracy={Math.round(summary?.scorePercent ?? 0)}
            yourMissedCardIds={Array.from(missedCardIdsRef.current || [])}
            onStudyAgain={() => loadSession(true)}
            onClose={() => navigate(backUrl)}
          />
        ) : summary ? (
          /* Quizlet-style Completion Screen (Image 2) */
          <div className="w-full max-w-2xl min-h-[calc(100vh-140px)] flex flex-col items-center justify-center text-center px-4 py-12 space-y-6">
            {/* Custom Quizlet Trophy Illustration */}
            <svg viewBox="0 0 96 96" className="w-24 h-24 select-none">
              {/* Confetti accents */}
              <path d="M26 16 L31 11" stroke="#FFCD1F" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M48 11 L48 5" stroke="#FFCD1F" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M70 16 L65 11" stroke="#38BDF8" strokeWidth="3.5" strokeLinecap="round" />
              <path d="M35 20 C37 16, 40 16, 42 19" stroke="#F43F8E" strokeWidth="3" fill="none" strokeLinecap="round" />
              <path d="M56 19 C58 16, 61 16, 63 20" stroke="#F43F8E" strokeWidth="3" fill="none" strokeLinecap="round" />
              {/* Cup handles */}
              <path d="M28 32 H19 C16 32, 16 47, 23 49 L31 50" fill="none" stroke="#FFCD1F" strokeWidth="5" strokeLinecap="round" />
              <path d="M68 32 H77 C80 32, 80 47, 73 49 L65 50" fill="none" stroke="#FFCD1F" strokeWidth="5" strokeLinecap="round" />
              {/* Trophy cup body */}
              <path d="M26 26 H70 L64 56 C62 63, 56 67, 48 67 C40 67, 34 63, 32 56 Z" fill="#FFCD1F" />
              {/* Pink Q emblem */}
              <circle cx="48" cy="45" r="10.5" fill="#F43F8E" />
              <circle cx="48" cy="45" r="5" fill="#FFCD1F" />
              <path d="M51 48 L56 53" stroke="#F43F8E" strokeWidth="3.2" strokeLinecap="round" />
              {/* Stem & Pink Base */}
              <rect x="44" y="67" width="8" height="11" fill="#F59E0B" />
              <rect x="33" y="77" width="30" height="8" rx="4" fill="#F43F8E" />
            </svg>

            <div className="space-y-2.5">
              <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white">
                Tuyệt vời! Bạn đã học xong tất cả thuật ngữ.
              </h2>
              <p className="text-sm sm:text-[15px] text-[#586380] dark:text-[#A8B1D1]">
                Hãy thử một vòng nữa để luyện tập thêm những thẻ khó nhé.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    shareToken
                      ? `/sets/share/${encodeURIComponent(shareToken)}/test`
                      : `/sets/${resolvedSetId}/test${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`
                  )
                }
                className="min-w-[180px] px-8 py-3.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-sm font-bold text-[#282E3E] dark:text-white transition"
              >
                Làm bài kiểm tra
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={loadSession}
                className="min-w-[180px] px-8 py-3.5 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-sm font-bold transition shadow-sm"
              >
                Tiếp tục luyện tập
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={handleRestartLearn}
              className="pt-1 text-sm font-bold text-[#282E3E] hover:underline dark:text-[#A8B1D1] dark:hover:text-white transition"
            >
              Khởi động lại
            </button>
          </div>
        ) : roundBreakCards ? (
          /* Quizlet-style Round Checkpoint Screen after every 7 cards (slim margins + animated % + frosted bottom bar) */
          <div className="w-full pt-4 pb-32 space-y-6">
            <div className="space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#282E3E] dark:text-white">
                Tuyệt vời, bạn đang tiến bộ rất tốt.
              </h2>

              <RoundBreakProgress
                knownCount={knownCount}
                totalUniqueCards={totalUniqueCards}
                streak={streak}
              />
            </div>

            {/* Terms studied in this round */}
            <div className="space-y-3.5 pt-4">
              <h3 className="text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                Các thuật ngữ đã học trong vòng này
              </h3>
              <div className="space-y-3">
                {roundBreakCards.map((card) => {
                  const starred = starredCardIds.includes(card.cardId) || card.starred;
                  return (
                    <div
                      key={card.cardId}
                      className="rounded-lg border-2 border-[#E2E6F0] dark:border-[#2E3856] bg-white dark:bg-[#202140] px-6 py-4 flex items-center justify-between gap-4"
                    >
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-center">
                        <span className="sm:col-span-3 text-[13.5px] font-normal text-[#282E3E] dark:text-white break-words">
                          {card.prompt}
                        </span>
                        <div className="sm:col-span-9 space-y-2.5 sm:border-l sm:border-[#EDEFF4] sm:dark:border-[#2E3856] sm:pl-6">
                          <p className="text-[13.5px] font-normal text-[#282E3E] dark:text-[#D9DDE8] break-words">
                            {card.expectedAnswer}
                          </p>
                          {card.imageUrl && (
                            <img
                              src={card.imageUrl}
                              alt="Card"
                              className="h-24 w-28 rounded-lg object-cover border border-[#EDEFF4] dark:border-[#2E3856]"
                            />
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isAuthenticated && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                if (starred) {
                                  await flashcardApi.unstarCard(resolvedSetId, card.cardId);
                                  setStarredCardIds((prev) => prev.filter((x) => x !== card.cardId));
                                } else {
                                  await flashcardApi.starCard(resolvedSetId, card.cardId, queryToken);
                                  setStarredCardIds((prev) =>
                                    prev.includes(card.cardId) ? prev : [...prev, card.cardId]
                                  );
                                }
                              } catch {
                                // Ignore error
                              }
                            }}
                            className={`p-2 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] transition ${
                              starred ? 'text-amber-400' : 'text-[#586380] dark:text-[#A8B1D1]'
                            }`}
                          >
                            <Star className={`w-4 h-4 ${starred ? 'fill-current' : ''}`} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            speak(
                              card.prompt,
                              settings.promptSide === 'TERM' ? setDetail?.termLang : setDetail?.defLang
                            )
                          }
                          className="p-2 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Continue Bar: solid white bar with soft faded top edge */}
            <div className="fixed bottom-0 inset-x-0 z-20 pointer-events-none">
              <div className="h-10 bg-gradient-to-t from-white to-transparent dark:from-[#0A092D]" />
              <div className="bg-white dark:bg-[#0A092D] pb-5 pt-1 px-4 sm:px-8 pointer-events-auto">
                <div className="max-w-[1180px] mx-auto flex items-center justify-between gap-4">
                  <span className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1] pl-4 sm:pl-16">
                    Nhấn phím bất kỳ để tiếp tục
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setRoundBreakCards(null);
                      questionStartedAtRef.current = Date.now();
                    }}
                    className="px-8 py-3 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-sm font-bold transition shadow-sm mr-2 sm:mr-12"
                  >
                    Tiếp tục
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : currentQuestion ? (
          <>
            {/* Mode 1: FLASHCARD_KNOW (Swipe out + smooth 3D rotateX flip) */}
            {currentQuestion.questionType === 'FLASHCARD_KNOW' && (
              <div className="w-full max-w-[920px] flex flex-col items-center">
                <div
                  key={`${currentQuestion.cardId}-${slideInKey}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipCount((prev) => prev + 1)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setFlipCount((prev) => prev + 1);
                  }}
                  aria-label="Lật thẻ flashcard"
                  style={{ perspective: '1200px' }}
                  className={`w-full h-[calc(100vh-158px)] min-h-[420px] cursor-pointer select-none focus:outline-none ${
                    swipeAnim || 'animate-slide-next'
                  }`}
                >
                  <div
                    className="relative w-full h-full transform-style-3d will-change-transform"
                    style={{
                      transform: `rotateX(${flipCount * 180}deg)`,
                      transition: 'transform 460ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {/* FRONT FACE */}
                    <div className="absolute inset-0 backface-hidden bg-white dark:bg-[#202140] rounded-2xl shadow-[0_8px_36px_rgba(40,46,62,0.12)] border border-[#E6EAF2] dark:border-[#2E3856] flex flex-col items-center justify-center p-8 sm:p-14">
                      <div className="absolute top-5 right-5 flex items-center gap-1.5">
                        {settings.soundEnabled && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const lang = settings.promptSide === 'TERM' ? setDetail?.termLang : setDetail?.defLang;
                              speak(currentQuestion.prompt, lang);
                            }}
                            className="p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                            title="Phát âm"
                          >
                            <Volume2 className="w-5 h-5" />
                          </button>
                        )}
                        {isAuthenticated && (
                          <button
                            type="button"
                            onClick={handleToggleStar}
                            className={`p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] transition ${
                              isCurrentStarred ? 'text-amber-400' : 'text-[#586380] dark:text-[#A8B1D1]'
                            }`}
                            title="Gắn sao thẻ khó"
                          >
                            <Star className={`w-5 h-5 ${isCurrentStarred ? 'fill-current' : ''}`} />
                          </button>
                        )}
                      </div>

                      <div className="max-w-2xl text-center space-y-4">
                        {currentQuestion.imageUrl && (
                          <img
                            src={currentQuestion.imageUrl}
                            alt="Card visual"
                            className="max-h-44 mx-auto rounded-xl object-contain"
                          />
                        )}
                        <p className="text-2xl sm:text-[28px] font-medium text-[#282E3E] dark:text-white leading-snug break-words">
                          {currentQuestion.prompt}
                        </p>
                      </div>
                    </div>

                    {/* BACK FACE */}
                    <div
                      className="absolute inset-0 backface-hidden bg-white dark:bg-[#202140] rounded-2xl shadow-[0_8px_36px_rgba(40,46,62,0.12)] border border-[#E6EAF2] dark:border-[#2E3856] flex flex-col items-center justify-center p-8 sm:p-14"
                      style={{ transform: 'rotateX(180deg)' }}
                    >
                      <div className="absolute top-5 right-5 flex items-center gap-1.5">
                        {settings.soundEnabled && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const lang = settings.promptSide === 'TERM' ? setDetail?.defLang : setDetail?.termLang;
                              speak(currentQuestion.expectedAnswer, lang);
                            }}
                            className="p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                            title="Phát âm đáp án"
                          >
                            <Volume2 className="w-5 h-5" />
                          </button>
                        )}
                        {isAuthenticated && (
                          <button
                            type="button"
                            onClick={handleToggleStar}
                            className={`p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] transition ${
                              isCurrentStarred ? 'text-amber-400' : 'text-[#586380] dark:text-[#A8B1D1]'
                            }`}
                            title="Gắn sao thẻ khó"
                          >
                            <Star className={`w-5 h-5 ${isCurrentStarred ? 'fill-current' : ''}`} />
                          </button>
                        )}
                      </div>

                      <div className="max-w-2xl text-center space-y-3">
                        <p className="text-2xl sm:text-[28px] font-medium text-[#282E3E] dark:text-white leading-snug break-words">
                          {currentQuestion.expectedAnswer}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Below-the-fold Pill Buttons: Don't know / Know */}
                <div className="mt-5 flex items-center justify-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleFlashcardKnow(false)}
                    className="px-7 py-3.5 rounded-full bg-[#F6F7FB] border-2 border-transparent hover:bg-[#ECEFFF]/60 hover:border-[#7B8CFF] dark:bg-[#202140] dark:hover:bg-[#2E3856] dark:hover:border-[#8E9BFF] inline-flex items-center gap-2.5 text-[15px] font-semibold text-[#586380] dark:text-[#D9DDE8] transition-all duration-150"
                  >
                    <X className="w-5 h-5 text-[#D9531E]" strokeWidth={2.4} />
                    <span>Chưa biết</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFlashcardKnow(true)}
                    className="px-7 py-3.5 rounded-full bg-[#F6F7FB] border-2 border-transparent hover:bg-[#ECEFFF]/60 hover:border-[#7B8CFF] dark:bg-[#202140] dark:hover:bg-[#2E3856] dark:hover:border-[#8E9BFF] inline-flex items-center gap-2.5 text-[15px] font-semibold text-[#586380] dark:text-[#D9DDE8] transition-all duration-150"
                  >
                    <Check className="w-5 h-5 text-[#18AE79]" strokeWidth={2.4} />
                    <span>Đã biết</span>
                  </button>
                </div>
              </div>
            )}

            {/* Mode 2 & 3: MULTIPLE_CHOICE & WRITTEN inside Quizlet 2px-bordered card */}
            {currentQuestion.questionType !== 'FLASHCARD_KNOW' && (
              <div className="w-full max-w-[920px] min-h-[max(477px,calc(100vh-101px))] flex flex-col">
                <div
                  className={`w-full bg-white dark:bg-[#202140] rounded-2xl border-2 border-[#E2E6F0] dark:border-[#2E3856] shadow-[0_2px_14px_rgba(40,46,62,0.04)] px-7 sm:px-9 py-6 flex flex-col justify-start transition-all duration-200 ${
                    currentQuestion.questionType === 'WRITTEN' && showWrittenHint && !feedback
                      ? 'min-h-[max(454px,calc(100vh-151px))]'
                      : 'min-h-[max(430px,calc(100vh-175px))]'
                  }`}
                >
                  {/* Top: Definition/Term label + speaker right next to it + Question text */}
                  <div className="space-y-4">
                    <div className="inline-flex items-center gap-2 text-xs font-bold text-[#586380] dark:text-[#A8B1D1]">
                      <span>
                        {settings.promptSide === 'DEFINITION' ? 'Định nghĩa' : 'Thuật ngữ'}
                      </span>
                      {settings.soundEnabled && (
                        <button
                          type="button"
                          onClick={() =>
                            speak(
                              currentQuestion.prompt,
                              settings.promptSide === 'TERM' ? setDetail?.termLang : setDetail?.defLang
                            )
                          }
                          className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                          title="Phát âm"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <h2 className="text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                      {currentQuestion.prompt}
                    </h2>
                  </div>

                  {currentQuestion.questionType === 'MULTIPLE_CHOICE' && (
                    <div className="mt-[121px] flex-1 flex flex-col">
                      <div className="space-y-3.5">
                        {/* Status / Prompt header above 4 options */}
                        <div className="flex items-center gap-2.5">
                          <p
                            className={`text-sm font-bold ${
                              feedback
                                ? feedback.isCorrect
                                  ? 'text-[#0B6E4F] dark:text-[#18C57B]'
                                  : 'text-[#B45309] dark:text-amber-400'
                                : 'text-[#586380] dark:text-[#A8B1D1]'
                            }`}
                          >
                            {feedback
                              ? feedback.isCorrect
                                ? 'Tuyệt vời!'
                                : 'Đừng lo, bạn vẫn đang học mà!'
                              : 'Chọn đáp án'}
                          </p>
                          {!feedback && currentQuestion._previouslyMissed && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4E5] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                              Thử lại nhé
                            </span>
                          )}
                        </div>

                        {/* 2x2 Compact Option Tiles */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {(currentQuestion.options || []).map((opt, idx) => {
                            const isSelected =
                              feedback &&
                              normalizeText(feedback.userAnswer, settings.smartGrading) ===
                                normalizeText(opt, settings.smartGrading);
                            const isExpected =
                              feedback &&
                              normalizeText(feedback.expectedAnswer, settings.smartGrading) ===
                                normalizeText(opt, settings.smartGrading);

                            let tileClass =
                              'border-2 border-[#E2E6F0] dark:border-[#2E3856] bg-white dark:bg-[#131432] hover:bg-[#F6F7FB] hover:border-[#C5CCD9] dark:hover:bg-[#2E3856]/60';
                            if (feedback) {
                              if (isExpected && feedback.isCorrect) {
                                tileClass =
                                  'border-2 border-[#18AE79] bg-white dark:bg-emerald-950/20';
                              } else if (isExpected && !feedback.isCorrect) {
                                tileClass =
                                  'border-2 border-dashed border-[#18AE79] bg-white dark:bg-emerald-950/20 cursor-pointer hover:bg-emerald-50/40';
                              } else if (isSelected && !feedback.isCorrect) {
                                tileClass =
                                  'border-2 border-[#F59E0B]/70 bg-white dark:bg-amber-950/20';
                              } else {
                                tileClass =
                                  'border-2 border-[#EDEFF4] dark:border-[#2E3856] opacity-45';
                              }
                            }

                            return (
                              <button
                                key={`${idx}-${opt}`}
                                type="button"
                                disabled={Boolean(feedback) && !( !feedback.isCorrect && isExpected )}
                                onClick={() => {
                                  if (feedback && !feedback.isCorrect && isExpected) {
                                    advanceOrFinish(
                                      feedback.nextAnswers,
                                      null,
                                      feedback.nextStreak,
                                      feedback.isCorrect,
                                      feedback.nextKnown,
                                      feedback.nextQueueLength
                                    );
                                  } else {
                                    handleSelectOption(opt);
                                  }
                                }}
                                className={`px-4 py-4 rounded-lg text-left transition flex items-center gap-3 ${tileClass}`}
                              >
                                {feedback && isExpected ? (
                                  <Check className="w-5 h-5 text-[#18AE79] shrink-0" strokeWidth={2.6} />
                                ) : feedback && isSelected && !feedback.isCorrect ? (
                                  <X className="w-5 h-5 text-[#D9531E] shrink-0" strokeWidth={2.6} />
                                ) : (
                                  <span className="w-6 h-6 rounded-full bg-[#F6F7FB] dark:bg-[#202140] text-xs font-bold flex items-center justify-center shrink-0 text-[#586380] dark:text-[#A8B1D1]">
                                    {idx + 1}
                                  </span>
                                )}
                                <span className="text-[14.5px] font-normal text-[#282E3E] dark:text-white leading-snug break-words">
                                  {opt}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Bottom-right Flag + "Don't know?" row */}
                      <div className="mt-auto pt-6 flex items-center justify-end gap-5">
                        <span
                          className="text-[#586380] dark:text-[#A8B1D1] opacity-75"
                          title="Báo cáo câu hỏi"
                        >
                          <Flag className="w-4 h-4" />
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() =>
                            recordAndShowFeedback(
                              { userAnswer: '' },
                              false,
                              '(Không biết)',
                              false
                            )
                          }
                          className={`text-[13.5px] font-bold transition ${
                            feedback
                              ? 'text-[#939BB4] cursor-default'
                              : 'text-[#4255FF] hover:underline dark:text-[#8E9BFF]'
                          }`}
                        >
                          Chưa biết?
                        </button>
                      </div>
                    </div>
                  )}

                  {currentQuestion.questionType === 'WRITTEN' && (
                    <div className="mt-[169px] flex-1 flex flex-col">
                      {!feedback ? (
                        <form onSubmit={handleSubmitWritten} className="flex-1 flex flex-col">
                          <div className="space-y-3">
                            <div className="flex items-center gap-2.5">
                              <span className="text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                                Câu trả lời của bạn
                              </span>
                              {currentQuestion._previouslyMissed && (
                                <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4E5] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                                  Thử lại nhé
                                </span>
                              )}
                            </div>

                            <input
                              type="text"
                              value={writtenInput}
                              onChange={(e) => setWrittenInput(e.target.value)}
                              placeholder="Nhập đáp án"
                              autoFocus
                              className="w-full px-4 py-4 rounded-lg border-2 border-transparent bg-[#F6F7FB] dark:bg-[#131432] focus:bg-white dark:focus:bg-[#131432] focus:border-[#4255FF] outline-none text-[15px] text-[#282E3E] dark:text-white placeholder-[#939BB4] transition"
                            />
                          </div>

                          {/* Bottom row: Show hint / Revealed HINT block (left) + Flag + Don't know? + Answer pill (right) */}
                          <div className="mt-auto pt-6 flex flex-wrap items-end justify-between gap-3">
                            {!showWrittenHint ? (
                              <button
                                type="button"
                                onClick={() => setShowWrittenHint(true)}
                                className="px-4 py-2 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[13px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#D9DDE8] transition"
                              >
                                Hiện gợi ý
                              </button>
                            ) : (
                              <div className="space-y-2 text-left pb-1">
                                <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#939BB4] dark:text-[#A8B1D1]">
                                  GỢI Ý
                                </p>
                                <p className="text-[15px] font-normal tracking-wide text-[#586380] dark:text-[#D9DDE8]">
                                  {buildWrittenHint(currentQuestion.expectedAnswer, currentQuestion.hint)}
                                </p>
                              </div>
                            )}

                            <div className="flex items-center gap-5">
                              <span
                                className="text-[#586380] dark:text-[#A8B1D1] opacity-75"
                                title="Báo cáo câu hỏi"
                              >
                                <Flag className="w-4 h-4" />
                              </span>
                              <button
                                type="button"
                                onClick={handleDontKnowWritten}
                                className="text-[13.5px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline"
                              >
                                Chưa biết?
                              </button>
                              <button
                                type="submit"
                                disabled={!writtenInput.trim() || isGradingWritten}
                                className={`px-6 py-2.5 rounded-full text-sm font-bold transition ${
                                  writtenInput.trim() && !isGradingWritten
                                    ? 'bg-[#4255FF] hover:bg-[#3445E0] text-white'
                                    : 'bg-[#F6F7FB] dark:bg-[#131432] text-[#939BB4] cursor-not-allowed'
                                }`}
                              >
                                {isGradingWritten ? 'Đang chấm...' : 'Trả lời'}
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : feedback.isCorrect ? (
                        /* Written Correct / Close Enough State */
                        <div className="space-y-4">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-[#0B6E4F] dark:text-[#18C57B]">
                                {feedback.isCloseEnough
                                  ? 'Gần đúng, bạn làm được rồi!'
                                  : 'Làm tốt lắm!'}
                              </p>
                              {feedback.isCloseEnough && (
                                <button
                                  type="button"
                                  onClick={handleOverrideWrittenIncorrect}
                                  className="text-xs font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline"
                                >
                                  Tôi đã trả lời sai
                                </button>
                              )}
                            </div>
                            <div className="w-full px-4 py-4 rounded-lg border-2 border-[#18AE79] bg-white dark:bg-emerald-950/20 flex items-center gap-3">
                              <Check className="w-5 h-5 text-[#18AE79] shrink-0" strokeWidth={2.6} />
                              <span className="text-[15px] font-normal text-[#282E3E] dark:text-white break-words">
                                {feedback.userAnswer}
                              </span>
                            </div>
                          </div>

                          {feedback.isCloseEnough && (
                            <div className="w-full px-4 py-4 rounded-lg border-2 border-[#E2E6F0] dark:border-[#2E3856] bg-[#F6F7FB]/50 dark:bg-[#131432]/50 flex items-center">
                              <span className="text-[15px] font-normal text-[#586380] dark:text-[#A8B1D1] break-words">
                                {feedback.expectedAnswer}
                              </span>
                            </div>
                          )}
                        </div>
                      ) : (
                        /* Written Wrong / Skipped State */
                        <div className="space-y-10 pb-[18px]">
                          <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-sm font-bold ${
                                  feedback.isSkipped
                                    ? 'text-[#586380] dark:text-[#A8B1D1]'
                                    : 'text-[#B45309] dark:text-amber-400'
                                }`}
                              >
                                {feedback.isSkipped
                                  ? 'Thử lại câu này sau nhé!'
                                  : 'Đừng lo, bạn vẫn đang học mà!'}
                              </p>
                              {!feedback.isSkipped && (
                                <button
                                  type="button"
                                  onClick={handleOverrideWrittenCorrect}
                                  className="text-xs font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline"
                                >
                                  Tôi đã trả lời đúng
                                </button>
                              )}
                            </div>
                            <div
                              className={`w-full px-4 py-4 rounded-lg border-2 flex items-center gap-3 ${
                                feedback.isSkipped
                                  ? 'border-[#C8CEDE] dark:border-[#4B5578] bg-white dark:bg-[#131432]/60 animate-written-skip-border'
                                  : 'border-[#F59E0B]/85 bg-white dark:bg-amber-950/20 animate-written-wrong-border'
                              }`}
                            >
                              <X
                                className={`w-5 h-5 shrink-0 ${
                                  feedback.isSkipped
                                    ? 'text-[#586380] dark:text-[#A8B1D1]'
                                    : 'text-[#D9531E]'
                                }`}
                                strokeWidth={2.6}
                              />
                              <span
                                className={`text-[15px] font-normal break-words ${
                                  feedback.isSkipped
                                    ? 'text-[#586380] dark:text-[#A8B1D1]'
                                    : 'text-[#282E3E] dark:text-white'
                                }`}
                              >
                                {feedback.isSkipped ? 'Đã bỏ qua' : feedback.userAnswer}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-3 animate-written-correct-reveal">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-bold text-[#0B6E4F] dark:text-[#18C57B]">
                                Đáp án đúng
                              </p>
                              {!feedback.isSkipped && (
                                <span className="text-xs font-semibold text-[#586380] dark:text-[#A8B1D1]">
                                  Chấm điểm:{' '}
                                  {settings.gradingMode === 'strict'
                                    ? 'Chặt chẽ'
                                    : settings.gradingMode === 'relaxed'
                                    ? 'Linh hoạt'
                                    : 'Trung bình'}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                advanceOrFinish(
                                  feedback.nextAnswers,
                                  null,
                                  feedback.nextStreak,
                                  feedback.isCorrect,
                                  feedback.nextKnown,
                                  feedback.nextQueueLength
                                )
                              }
                              className="w-full px-4 py-4 rounded-lg border-2 border-dashed border-[#18AE79] bg-white dark:bg-emerald-950/20 hover:bg-emerald-50/40 text-left flex items-center gap-3 transition"
                            >
                              <Check className="w-5 h-5 text-[#18AE79] shrink-0" strokeWidth={2.6} />
                              <span className="text-[15px] font-normal text-[#282E3E] dark:text-white break-words">
                                {feedback.expectedAnswer}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Fixed bottom bar aligned with 920px card edges when wrong or close-enough in MC / Written */}
                {feedback &&
                  (!feedback.isCorrect || feedback.isCloseEnough) &&
                  (currentQuestion.questionType === 'MULTIPLE_CHOICE' ||
                    currentQuestion.questionType === 'WRITTEN') && (
                  <div className="fixed bottom-0 inset-x-0 z-30 pointer-events-none animate-bottom-slide-up">
                    <div className="h-10 bg-gradient-to-t from-white to-transparent dark:from-[#0A092D]" />
                    <div className="bg-white dark:bg-[#0A092D] pb-4 pt-1 pointer-events-auto">
                      <div className="max-w-[920px] w-full mx-auto px-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                          {feedback.isCloseEnough
                            ? 'Nhấn phím bất kỳ để tiếp tục'
                            : 'Chọn đáp án đúng hoặc nhấn phím bất kỳ để tiếp tục'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            advanceOrFinish(
                              feedback.nextAnswers,
                              null,
                              feedback.nextStreak,
                              feedback.isCorrect,
                              feedback.nextKnown,
                              feedback.nextQueueLength
                            )
                          }
                          className="px-7 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-sm font-bold transition shadow-sm"
                        >
                          Tiếp tục
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : null}
      </main>

      {/* 15-Streak Bottom Stylized Fire Overlay (lasts ~2s) */}
      {!loading && !error && !summary && !roundBreakCards && fireBurstActive && <BottomStreakFire />}

      {/* Full Quizlet-style "Options" Modal */}
      <LearnOptionsModal
        open={allOptionsOpen}
        onClose={() => setAllOptionsOpen(false)}
        initialSettings={settings}
        hasStarredCards={starredCardIds.length > 0}
        onSave={(newSettings) => setSettings(newSettings)}
        onRestartLearn={handleRestartLearn}
        onStartQuickMode={handleStartQuickMode}
      />

      {/* First-time / Reset Goal Selection Modal */}
      {goalModalOpen && !loading && !error && (
        <div className="fixed inset-0 z-50 bg-[#0A092D]/35 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4 pb-6">
          <div className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-2xl border border-[#EDEFF4] dark:border-[#2E3856] px-[33px] sm:px-[44px] pt-[44px] sm:pt-[48px] pb-[32px] sm:pb-[36px] animate-modal-drop-in">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  {setDetail?.title || 'Bộ thẻ học'}
                </p>
                <h2 className="text-[25px] sm:text-[28px] font-extrabold tracking-tight text-[#282E3E] dark:text-white mt-1.5">
                  Chọn mục tiêu cho phiên học này
                </h2>
              </div>

              {/* Quizlet-style Learn segmented circular icon */}
              <svg viewBox="0 0 48 48" className="w-11 h-11 shrink-0" fill="none">
                <path
                  d="M24 6.5 A17.5 17.5 0 0 1 38.6 14.3"
                  stroke="#4255FF"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d="M41.3 22 A17.5 17.5 0 0 1 35.8 36.8"
                  stroke="#5B6CFF"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d="M28.5 40.9 A17.5 17.5 0 0 1 11.2 35.8"
                  stroke="#3B82F6"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d="M7.1 28.4 A17.5 17.5 0 0 1 11.2 12.2"
                  stroke="#60A5FA"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <circle cx="17.2" cy="7.9" r="2.3" fill="#4255FF" />
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:-mx-1 mt-[41px]">
              <button
                type="button"
                onClick={() => setSelectedGoal('cram')}
                className={`group px-4 sm:px-5 py-[15px] rounded-xl border-2 text-left flex items-center justify-between gap-3 transition ${
                  selectedGoal === 'cram'
                    ? 'border-[#4255FF] bg-white dark:bg-[#272A54]'
                    : 'border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#939BB4] bg-white dark:bg-[#1B1D3B]'
                }`}
              >
                <span
                  className={`text-[13.5px] font-semibold transition-colors ${
                    selectedGoal === 'cram'
                      ? 'text-[#282E3E] dark:text-white'
                      : 'text-[#586380] group-hover:text-[#282E3E] dark:text-[#A8B1D1] dark:group-hover:text-white'
                  }`}
                >
                  Ôn gấp cho bài kiểm tra
                </span>
                {/* Fast Stopwatch with speed lines */}
                <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" fill="none">
                  <path d="M4 14 H10 M2 18.5 H8.5 M5 23 H10" stroke="#EC4899" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M19.5 7 H24.5 M22 7 V10" stroke="#4255FF" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M29.2 11.5 L31 9.8" stroke="#4255FF" strokeWidth="2.2" strokeLinecap="round" />
                  <circle cx="22" cy="19.5" r="9.2" fill="#EEF0FF" stroke="#4255FF" strokeWidth="2.2" />
                  <path d="M22 14.5 V19.5 L25.6 21.6" stroke="#4255FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setSelectedGoal('memorize')}
                className={`group px-4 sm:px-5 py-[15px] rounded-xl border-2 text-left flex items-center justify-between gap-3 transition ${
                  selectedGoal === 'memorize'
                    ? 'border-[#4255FF] bg-white dark:bg-[#272A54]'
                    : 'border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#939BB4] bg-white dark:bg-[#1B1D3B]'
                }`}
              >
                <span
                  className={`text-[13.5px] font-semibold transition-colors ${
                    selectedGoal === 'memorize'
                      ? 'text-[#282E3E] dark:text-white'
                      : 'text-[#586380] group-hover:text-[#282E3E] dark:text-[#A8B1D1] dark:group-hover:text-white'
                  }`}
                >
                  Ghi nhớ tất cả
                </span>
                {/* Pink Brain with recall arrow */}
                <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" fill="none">
                  <path
                    d="M14 27 C10.8 27 8.5 24.7 8.5 21.8 C8.5 20.3 9.1 19 10 18 C9.4 15.6 10.9 13.1 13.4 12.5 C14.4 10.6 16.5 9.8 18.2 10.8 C19.9 9.8 22 10.6 23 12.5 C25.5 13.1 27 15.6 26.4 18 C27.3 19 27.9 20.3 27.9 21.8 C27.9 24.7 25.6 27 22.4 27 C20.8 27 19.3 26.3 18.2 25.2 C17.1 26.3 15.6 27 14 27 Z"
                    fill="#F9A8D4"
                    fillOpacity="0.45"
                    stroke="#EC4899"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path d="M18.2 11.2 V25" stroke="#EC4899" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M13 16.5 C14.5 16.5 15.3 17.5 15.3 18.8 M23.4 16.5 C21.9 16.5 21.1 17.5 21.1 18.8" stroke="#EC4899" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M29.5 7 L25.5 11 M25.5 7.5 V11 H29" stroke="#F43F8E" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            <div className="mt-[68px] mb-[-15px] sm:mr-[-16px] flex justify-end">
              <button
                type="button"
                onClick={handleConfirmGoal}
                className="px-6 py-3 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-sm font-bold inline-flex items-center gap-2 transition shadow-sm"
              >
                <span>Bắt đầu học</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-left slide-in preferences toast */}
      {prefsToastVisible && (
        <div
          key={prefsToastKey}
          role="status"
          aria-live="polite"
          className="fixed bottom-10 left-10 z-50 animate-toast-slide-left"
        >
          <div className="min-w-[320px] sm:min-w-[360px] bg-[#1C1E33] dark:bg-[#141529] text-white rounded-2xl shadow-[0_14px_36px_rgba(15,23,42,0.34)] border border-white/10 px-6 py-5 flex items-center justify-between gap-8">
            <span className="text-[15px] font-medium">
              Đã cập nhật tùy chọn của bạn!
            </span>
            <button
              type="button"
              onClick={() => setPrefsToastVisible(false)}
              className="text-[15px] font-bold text-[#A8B1D1] hover:text-white transition shrink-0"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Học"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />
    </div>
  );
}
