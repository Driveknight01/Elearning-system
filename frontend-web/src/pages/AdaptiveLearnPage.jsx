import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { isFormulaFace, parseCardMedia } from '../utils/cardMediaHelper';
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

function LearnGearIcon({ className = 'w-[23px] h-[23px]' }) {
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

function normalizeText(value, smartGrading = true) {
  const raw = value || '';
  if (!smartGrading) return raw.trim();
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeStrictStyle(value) {
  return (value || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[.,!?;:'"“”‘’]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function stripDiacritics(value) {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

function getAcceptedCandidates(expected, acceptSingleAnswer) {
  const base = (expected || '').trim();
  if (!base) return [''];
  if (!acceptSingleAnswer) return [base];
  const parts = base
    .split(/[\/,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? Array.from(new Set([base, ...parts])) : [base];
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
  if (safeTotal < 7) {
    return { segmentsCount: 1, stepSize: safeTotal };
  }
  if (safeTotal < 21) {
    const segmentsCount = 2;
    const stepSize = Math.ceil(safeTotal / segmentsCount);
    return { segmentsCount, stepSize };
  }
  const segmentsCount = 3;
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

const LEARN_CONFETTI_COLORS = ['#4255FF', '#FFCD1F', '#3CCFAF', '#F43F8E', '#38BDF8', '#A855F7', '#FB923C'];
const LEARN_CONFETTI_PIECES = Array.from({ length: 46 }, (_, i) => ({
  left: ((i * 37) % 98) + 1,
  w: i % 3 === 0 ? 8 : 10,
  h: i % 3 === 0 ? 8 : 5,
  round: i % 5 === 0,
  color: LEARN_CONFETTI_COLORS[i % LEARN_CONFETTI_COLORS.length],
  drift: ((i % 7) - 3) * 28,
  rot: (i % 2 === 0 ? 1 : -1) * (360 + (i % 5) * 90),
  delay: (i % 10) * 110,
  dur: 2500 + (i % 6) * 280,
}));

function LearnConfettiCelebration({ burstKey }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 4300);
    return () => window.clearTimeout(timer);
  }, [burstKey]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-40" aria-hidden="true">
      {LEARN_CONFETTI_PIECES.map((piece, idx) => (
        <span
          key={`${burstKey}-${idx}`}
          className="animate-confetti-piece absolute top-0 block"
          style={{
            left: `${piece.left}%`,
            width: `${piece.w}px`,
            height: `${piece.h}px`,
            backgroundColor: piece.color,
            borderRadius: piece.round ? '9999px' : '2px',
            '--confetti-drift': `${piece.drift}px`,
            '--confetti-rot': `${piece.rot}deg`,
            '--confetti-delay': `${piece.delay}ms`,
            '--confetti-duration': `${piece.dur}ms`,
          }}
        />
      ))}
    </div>
  );
}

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
      <div className="max-w-[920px] w-full mx-auto px-4 pt-[5px] pb-[19px]">
        <div
          className={`relative flex items-center gap-2.5 ${
            smokeShakeActive ? 'animate-bar-shake' : fireBurstActive ? 'animate-[barShake_750ms_ease-in-out_4]' : ''
          }`}
        >
          <div className="flex-1 relative h-[16px]">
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
  const [summaryRestartOpen, setSummaryRestartOpen] = useState(false);

  // Unified Quizlet-style Learn Options
  const [settings, setSettings] = useState({
    shuffle: false,
    studyStarred: false,
    soundEnabled: true,
    autoTts: false,
    smartGrading: true,
    gradingMode: 'moderate',
    retypeCorrectAnswer: false,
    acceptSingleAnswer: false,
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
  const [retypeInput, setRetypeInput] = useState('');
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
  const [zoomPreview, setZoomPreview] = useState({
    open: false,
    expanded: false,
    src: '',
    alt: '',
    fromTransform: 'translate3d(0, 0, 0) scale(0.25)',
  });
  const zoomCloseTimerRef = useRef(null);
  const hasMountedSettingsRef = useRef(false);
  const suppressNextPrefsToastRef = useRef(false);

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
    setRetypeInput('');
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

            const restoredTypes = Array.isArray(saved.settings?.enabledTypes) && saved.settings.enabledTypes.length > 0
              ? saved.settings.enabledTypes
              : settings.enabledTypes;
            const activeModeCount = restoredTypes.length >= 3 ? 2 : Math.max(1, restoredTypes.length);
            const uniqueBaseIds = new Set(baseCardsRef.current.map((c) => c.cardId));
            const uniqueBaseCount = uniqueBaseIds.size || detail?.cards?.length || 0;
            const expectedMaxTotal = uniqueBaseCount * activeModeCount;
            const savedTotal = Number(saved.totalUniqueCards || saved.questions.length);

            if (uniqueBaseCount > 0 && savedTotal > expectedMaxTotal) {
              // Auto-heal stale resumed queues where switching 2 modes -> 1 mode kept duplicated items
              const rebuiltRemaining = rebuildRemainingQueue(
                baseCardsRef.current,
                completedModeKeysRef.current,
                restoredTypes,
                Boolean(saved.settings?.shuffle),
                missedCardIdsRef.current,
                saved.questions.slice(saved.currentIndex)
              );
              const safeKnown = Math.min(Number(saved.knownCount || 0), Math.max(0, expectedMaxTotal - rebuiltRemaining.length));
              setQuestions(rebuiltRemaining);
              setTotalUniqueCards(safeKnown + rebuiltRemaining.length);
              setCurrentIndex(0);
              setKnownCount(safeKnown);
            } else {
              setQuestions(saved.questions);
              setTotalUniqueCards(savedTotal);
              setCurrentIndex(saved.currentIndex);
              setKnownCount(saved.knownCount || 0);
            }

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
      if (typesChanged) {
        const remainingQueue = rebuildRemainingQueue(
          cardsSource,
          completedModeKeysRef.current,
          settings.enabledTypes,
          settings.shuffle,
          missedCardIdsRef.current,
          questions.slice(currentIndex)
        );
        setQuestions((prevQ) => [...prevQ.slice(0, currentIndex), ...remainingQueue]);
        setTotalUniqueCards(knownCount + remainingQueue.length);
      } else {
        const remainingTail = retypeRemainingItems(
          questions.slice(currentIndex),
          cardsSource,
          settings.enabledTypes,
          shuffleChanged ? settings.shuffle : false
        );
        setQuestions((prevQ) => [...prevQ.slice(0, currentIndex), ...remainingTail]);
      }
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

  const rawCurrentQuestion = questions[currentIndex] || null;

  const currentQuestion = useMemo(() => {
    if (!rawCurrentQuestion) return null;
    const allSetCards = setDetail?.cards || [];
    const promptIsDef = settings.promptSide === 'DEFINITION';
    const matchedCard = allSetCards.find(
      (c) => String(c.id) === String(rawCurrentQuestion.cardId)
    );
    if (!matchedCard) return rawCurrentQuestion;

    const cardMedia = parseCardMedia(matchedCard);
    const primaryImg = promptIsDef ? cardMedia.defImageUrl : cardMedia.termImageUrl;
    const otherImg = promptIsDef ? cardMedia.termImageUrl : cardMedia.defImageUrl;
    const primaryHasTxt = promptIsDef ? cardMedia.hasDefText : cardMedia.hasTermText;
    const otherHasTxt = promptIsDef ? cardMedia.hasTermText : cardMedia.hasDefText;
    const primaryTxt = promptIsDef ? cardMedia.defText : cardMedia.termText;
    const otherTxt = promptIsDef ? cardMedia.termText : cardMedia.defText;

    // Auto-flip reversed card: if prompt side has no image but answer side has image (and no text on image side, or WRITTEN needs text answer)
    const shouldReverse =
      !primaryImg &&
      Boolean(otherImg) &&
      primaryHasTxt &&
      (!otherHasTxt || rawCurrentQuestion.questionType === 'WRITTEN');

    if (!shouldReverse) {
      return rawCurrentQuestion;
    }

    const effectiveExpected = primaryTxt || rawCurrentQuestion.prompt || '';
    const effectivePrompt = otherHasTxt ? otherTxt : '';

    let fixedOptions = rawCurrentQuestion.options;
    if (Array.isArray(rawCurrentQuestion.options) && rawCurrentQuestion.options.length > 0) {
      const oldExpectedNorm = normalizeText(rawCurrentQuestion.expectedAnswer, true);
      const hasOld = rawCurrentQuestion.options.some(
        (opt) => normalizeText(opt, true) === oldExpectedNorm
      );
      if (hasOld) {
        fixedOptions = rawCurrentQuestion.options.map((opt) =>
          normalizeText(opt, true) === oldExpectedNorm ? effectiveExpected : opt
        );
      } else if (!rawCurrentQuestion.options.some((opt) => normalizeText(opt, true) === normalizeText(effectiveExpected, true))) {
        fixedOptions = [effectiveExpected, ...rawCurrentQuestion.options.slice(1)];
      }
    }

    return {
      ...rawCurrentQuestion,
      prompt: effectivePrompt,
      expectedAnswer: effectiveExpected,
      imageUrl: otherImg,
      options: fixedOptions,
      _effectivePromptIsDef: !promptIsDef,
    };
  }, [rawCurrentQuestion, setDetail?.cards, settings.promptSide]);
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
                progressPercent: 100,
                learnCompleted: true,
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
          const hitSegmentMilestone =
            isCorrect && nextKnown > 0 && nextKnown % stepSize === 0 && nextKnown < totalUniqueCards;
          const finishedPassWithMissed =
            !isCorrect &&
            nextKnown < totalUniqueCards &&
            (nextIdx % stepSize === 0 || nextIdx >= totalUniqueCards);

          // Trigger Round Break on segment milestone OR when finishing a pass with missed cards (and not on a >=10 streak)
          if (hitSegmentMilestone || finishedPassWithMissed) {
            // Pull missed cards from earlier segments to the front of the new progress segment
            setQuestions((prev) =>
              prioritizeMissedAtSegmentStart(prev, nextIdx, missedCardIdsRef.current, 2)
            );
            if (activeStreak < 10) {
              setJumpToNextSegment(false);
              if (hitSegmentMilestone) {
                setStarBurstActive(true);
              }
              if (settings.soundEnabled) {
                playRoundCompleteSound();
              }
              const seenCardIds = new Set();
              const recentRoundCards = [];
              const sourceAnswers = nextAnswers.slice(-Math.max(stepSize, totalUniqueCards));
              for (let i = sourceAnswers.length - 1; i >= 0; i -= 1) {
                const a = sourceAnswers[i];
                if (!a || seenCardIds.has(a.cardId)) continue;
                seenCardIds.add(a.cardId);
                recentRoundCards.unshift({
                  cardId: a.cardId,
                  prompt: a._prompt,
                  expectedAnswer: a._expectedAnswer,
                  imageUrl: a._imageUrl,
                  starred: a._starred,
                });
                if (recentRoundCards.length >= stepSize) break;
              }

              setTimeout(() => {
                setStarBurstActive(false);
                setSwipeAnim('');
                setRoundBreakCards(recentRoundCards);
                setJumpToNextSegment(true);
                setCurrentIndex(nextIdx);
                setFlipCount(0);
                setWrittenInput('');
                setShowWrittenHint(false);
                setFeedback(null);
                setSlideInKey((k) => k + 1);
                questionStartedAtRef.current = Date.now();
              }, hitSegmentMilestone ? 640 : 280);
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
    const candidates = getAcceptedCandidates(expected, settings.acceptSingleAnswer);

    // 1. Exact or strict style match (capitalization, punctuation, parentheticals)
    const isExactMatch = candidates.some(
      (cand) =>
        normalizeText(trimmed, true) === normalizeText(cand, true) ||
        normalizeStrictStyle(trimmed) === normalizeStrictStyle(cand)
    );
    if (isExactMatch) {
      recordAndShowFeedback({ userAnswer: trimmed }, true, trimmed, false, false);
      return;
    }
    if (mode === 'strict') {
      setRetypeInput('');
      recordAndShowFeedback({ userAnswer: trimmed }, false, trimmed, false, false);
      return;
    }

    // 2. Local typo / Vietnamese accent check for Moderate & Relaxed
    const normUser = stripDiacritics(normalizeStrictStyle(trimmed));
    const isLocalTypoMatch = candidates.some((cand) => {
      const normCand = stripDiacritics(normalizeStrictStyle(cand));
      if (!normCand) return false;
      if (normUser === normCand) return true;
      const maxDist = normCand.length >= 6 ? 2 : normCand.length >= 3 ? 1 : 0;
      return maxDist > 0 && levenshteinDistance(normUser, normCand) <= maxDist;
    });
    if (isLocalTypoMatch) {
      recordAndShowFeedback({ userAnswer: trimmed }, true, trimmed, false, true);
      return;
    }

    // 3. Semantic Embedding via ai-ml-service (with silent fallback on offline/timeout)
    setIsGradingWritten(true);
    try {
      for (const cand of candidates) {
        const res = await assessmentApi.gradeSemanticAnswer({
          userAnswer: trimmed,
          expectedAnswer: cand,
          gradingMode: mode,
        });
        const verdict = res?.verdict || 'WRONG';
        if (verdict === 'EXACT' || verdict === 'CLOSE_ENOUGH') {
          recordAndShowFeedback(
            { userAnswer: trimmed },
            true,
            trimmed,
            false,
            verdict === 'CLOSE_ENOUGH'
          );
          return;
        }
      }
      setRetypeInput('');
      recordAndShowFeedback({ userAnswer: trimmed }, false, trimmed, false, false);
    } catch {
      setRetypeInput('');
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

      // Dev/test shortcut: press '1' to jump straight to Results screen across all Learn modes
      if (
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
          completedAt: Date.now(),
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
        const mustRetype =
          currentQuestion.questionType === 'WRITTEN' &&
          !feedback.isCorrect &&
          !feedback.isSkipped &&
          Boolean(settings.retypeCorrectAnswer) &&
          normalizeStrictStyle(retypeInput) !== normalizeStrictStyle(feedback.expectedAnswer);
        if (mustRetype || document.activeElement?.tagName === 'INPUT') {
          return;
        }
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
      {/* Minimalist Quizlet Header (full-width flush edges matching Flashcard & Screenshots) */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0A092D]/95 backdrop-blur">
        <div className="w-full px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Left: Shared Quizlet-style Mode Pill Dropdown */}
          <StudyModeDropdown
            currentMode="learn"
            onSelectMode={(item) => {
              if (
                item.key === 'flashcards' ||
                item.key === 'test' ||
                item.key === 'blocks' ||
                item.key === 'blast' ||
                item.key === 'match' ||
                item.key === 'gems'
              ) {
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
                className="w-10 h-10 rounded-full hover:bg-[#EDEFF4] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
                title="Tùy chọn"
                aria-label="Tùy chọn"
              >
                <LearnGearIcon className="w-[23px] h-[23px]" />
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
          roundBreakCards ? 'max-w-[1180px] px-4 sm:px-8 pb-6' : 'max-w-[920px] px-4 pt-[4px]'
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
          /* Quizlet-style Completion Screen (matched reference layout + confetti + smaller E trophy emblem) */
          <div className="w-full max-w-3xl min-h-[calc(100vh-140px)] flex flex-col items-center justify-center text-center px-4 py-12">
            <LearnConfettiCelebration burstKey={summary?.completedAt || summary?.score || 'done'} />

            {/* Custom Trophy Illustration with smaller pink "E" emblem */}
            <svg viewBox="0 0 112 112" className="w-[116px] h-[116px] select-none mb-12" aria-hidden="true">
              {/* Confetti accents */}
              <path d="M40 16 L43 24" stroke="#FFCD1F" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M68 15 L65 23" stroke="#FFCD1F" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M49 32 C48 27, 52 25, 51 20" stroke="#F43F8E" strokeWidth="3.6" fill="none" strokeLinecap="round" />
              <path d="M67 34 C67 28, 72 28, 73 22" stroke="#F43F8E" strokeWidth="3.8" fill="none" strokeLinecap="round" />
              {/* Cup handles */}
              <path d="M35 45 H25 C22 45, 22 61, 30 63 L39 64" fill="none" stroke="#FFCD1F" strokeWidth="5.5" strokeLinecap="round" />
              <path d="M77 45 H87 C90 45, 90 61, 82 63 L73 64" fill="none" stroke="#FFCD1F" strokeWidth="5.5" strokeLinecap="round" />
              {/* Trophy cup body */}
              <path d="M33 38 H79 L72.5 70 C70.5 78, 64 82, 56 82 C48 82, 41.5 78, 39.5 70 Z" fill="#FFCD1F" />
              {/* Smaller crisp pink "E" emblem */}
              <path
                d="M61 52.5 H51 V67.5 H61 M51 60 H59"
                fill="none"
                stroke="#F43F8E"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Stem & Pink Base */}
              <rect x="51.5" y="81" width="9" height="12" fill="#F59E0B" />
              <rect x="39" y="92" width="34" height="9" rx="4.5" fill="#F43F8E" />
            </svg>

            <div className="space-y-3.5 max-w-2xl">
              <h2 className="font-hurme text-[28px] sm:text-[34px] font-bold tracking-tight text-[#282E3E] dark:text-white leading-tight">
                Chúc mừng! Bạn đã học tất cả các thuật ngữ.
              </h2>
              <p className="font-hurme text-[15px] sm:text-[16px] text-[#586380] dark:text-[#A8B1D1]">
                Hãy thử một vòng nữa để bạn có thể luyện tập thêm với những câu hỏi khó hơn.
              </p>
            </div>

            <div className="mt-[44px] flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    shareToken
                      ? `/sets/share/${encodeURIComponent(shareToken)}/test`
                      : `/sets/${resolvedSetId}/test${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`
                  )
                }
                className="min-w-[216px] h-[54px] px-8 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[15px] font-bold text-[#586380] dark:text-white transition cursor-pointer"
              >
                Làm bài kiểm tra
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={loadSession}
                className="min-w-[216px] h-[54px] px-8 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-[15px] font-bold transition shadow-sm cursor-pointer"
              >
                Tiếp tục ôn luyện
              </button>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => setSummaryRestartOpen(true)}
              className="mt-6 text-[15px] font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white transition cursor-pointer"
            >
              Khởi động lại Học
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
            {/* Mode 1: FLASHCARD_KNOW (Swipe out + smooth 3D rotateX flip, matched Detail border/media/buttons) */}
            {currentQuestion.questionType === 'FLASHCARD_KNOW' && (() => {
              const promptIsDef =
                currentQuestion._effectivePromptIsDef ?? settings.promptSide === 'DEFINITION';
              const allSetCards = setDetail?.cards || [];
              const matchedCard = allSetCards.find(
                (c) => String(c.id) === String(currentQuestion.cardId)
              );
              const cardMedia = parseCardMedia(matchedCard || {
                term: promptIsDef ? currentQuestion.expectedAnswer : currentQuestion.prompt,
                definition: promptIsDef ? currentQuestion.prompt : currentQuestion.expectedAnswer,
                imageUrl: currentQuestion.imageUrl,
              });

              const frontImg = promptIsDef ? cardMedia.defImageUrl : cardMedia.termImageUrl;
              const backImg = promptIsDef ? cardMedia.termImageUrl : cardMedia.defImageUrl;
              const frontHasTxt = promptIsDef ? cardMedia.hasDefText : cardMedia.hasTermText;
              const backHasTxt = promptIsDef ? cardMedia.hasTermText : cardMedia.hasDefText;
              const frontTxt = promptIsDef
                ? (cardMedia.hasDefText ? cardMedia.defText : (frontImg ? '' : currentQuestion.prompt))
                : (cardMedia.hasTermText ? cardMedia.termText : (frontImg ? '' : currentQuestion.prompt));
              const backTxt = promptIsDef
                ? (cardMedia.hasTermText ? cardMedia.termText : (backImg ? '' : currentQuestion.expectedAnswer))
                : (cardMedia.hasDefText ? cardMedia.defText : (backImg ? '' : currentQuestion.expectedAnswer));
              const frontLang = promptIsDef ? setDetail?.defLang : setDetail?.termLang;
              const backLang = promptIsDef ? setDetail?.termLang : setDetail?.defLang;
              const canSpeakFront = settings.soundEnabled && frontHasTxt && !isFormulaFace(frontTxt, frontLang);
              const canSpeakBack = settings.soundEnabled && backHasTxt && !isFormulaFace(backTxt, backLang);

              const renderLearnFlashcardFace = (text, imageUrl, hasText, altLabel) => {
                const handleImageClick = (e) => {
                  e.stopPropagation();
                  openImageZoom(imageUrl, altLabel, e.currentTarget);
                };

                if (imageUrl && !hasText) {
                  return (
                    <div className="w-full h-full flex items-center justify-center px-6 py-8">
                      <div className="w-[min(520px,86%)] h-[308px] sm:h-[373px] rounded-[12px] overflow-hidden flex items-center justify-center">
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
                if (imageUrl && hasText) {
                  return (
                    <div className="w-full h-full grid grid-cols-1 sm:grid-cols-2 items-center gap-6 px-8 sm:px-[31px] py-8 overflow-y-auto">
                      <div className="flex items-center justify-center">
                        <p className="text-2xl sm:text-[32px] font-medium text-[#282E3E] dark:text-white leading-snug break-words text-center whitespace-pre-wrap">
                          {text}
                        </p>
                      </div>
                      <div className="flex items-center justify-center">
                        <div className="w-[min(438px,100%)] h-[251px] sm:h-[302px] rounded-[12px] overflow-hidden flex items-center justify-center">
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
                return (
                  <div className="w-full h-full flex items-center justify-center px-8 sm:px-14 py-10 text-center overflow-y-auto">
                    <p className="text-2xl sm:text-[32px] font-medium text-[#282E3E] dark:text-white leading-snug break-words max-w-[660px] whitespace-pre-wrap">
                      {text}
                    </p>
                  </div>
                );
              };

              return (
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
                  className={`w-full h-[calc(100vh-181px)] min-h-[397px] cursor-pointer select-none focus:outline-none ${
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
                    {/* FRONT FACE (Detail-matched border & ambient shadow, clean without speaker/star buttons) */}
                    <div className="absolute inset-0 backface-hidden bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_0_22px_rgba(40,46,62,0.075),0_6px_22px_rgba(40,46,62,0.065)] dark:border dark:border-[#2E3856] flex flex-col overflow-hidden">
                      {renderLearnFlashcardFace(frontTxt, frontImg, frontHasTxt, frontTxt || 'Ảnh mặt trước')}
                    </div>

                    {/* BACK FACE (Detail-matched border & ambient shadow, clean without speaker/star buttons) */}
                    <div
                      className="absolute inset-0 backface-hidden bg-white dark:bg-[#202140] rounded-[20px] shadow-[0_0_22px_rgba(40,46,62,0.075),0_6px_22px_rgba(40,46,62,0.065)] dark:border dark:border-[#2E3856] flex flex-col overflow-hidden"
                      style={{ transform: 'rotateX(180deg)' }}
                    >
                      {renderLearnFlashcardFace(backTxt, backImg, backHasTxt, backTxt || 'Ảnh mặt sau')}
                    </div>
                  </div>
                </div>

                {/* Below-the-fold Pill Buttons: Don't know / Know (Detail basic-sort icon size + Hurme font) */}
                <div className="mt-5 flex items-center justify-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => handleFlashcardKnow(false)}
                    className="px-7 py-[12px] rounded-full bg-[#F6F7FB] border-2 border-transparent hover:bg-[#ECEFFF]/60 hover:border-[#94A1FF] focus:border-[#94A1FF] active:border-[#94A1FF] focus:outline-none dark:bg-[#202140] dark:hover:bg-[#2E3856] dark:hover:border-[#94A1FF] inline-flex items-center gap-2.5 font-hurme text-[16px] font-semibold text-[#586380] dark:text-[#D9DDE8] transition-all duration-150 cursor-pointer"
                  >
                    <X className="w-[24px] h-[24px] text-[#D9531E]" strokeWidth={2.5} />
                    <span>Chưa biết</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFlashcardKnow(true)}
                    className="px-7 py-[12px] rounded-full bg-[#F6F7FB] border-2 border-transparent hover:bg-[#ECEFFF]/60 hover:border-[#94A1FF] focus:border-[#94A1FF] active:border-[#94A1FF] focus:outline-none dark:bg-[#202140] dark:hover:bg-[#2E3856] dark:hover:border-[#94A1FF] inline-flex items-center gap-2.5 font-hurme text-[16px] font-semibold text-[#586380] dark:text-[#D9DDE8] transition-all duration-150 cursor-pointer"
                  >
                    <Check className="w-[24px] h-[24px] text-[#18AE79]" strokeWidth={2.6} />
                    <span>Đã biết</span>
                  </button>
                </div>
              </div>
              );
            })()}

            {/* Mode 2 & 3: MULTIPLE_CHOICE & WRITTEN inside Quizlet 2px-bordered card */}
            {currentQuestion.questionType !== 'FLASHCARD_KNOW' && (() => {
              const promptIsDef =
                currentQuestion._effectivePromptIsDef ?? settings.promptSide === 'DEFINITION';
              const allSetCards = setDetail?.cards || [];
              const matchedCard = allSetCards.find(
                (c) => String(c.id) === String(currentQuestion.cardId)
              );
              const cardMedia = parseCardMedia(matchedCard || {
                term: promptIsDef ? currentQuestion.expectedAnswer : currentQuestion.prompt,
                definition: promptIsDef ? currentQuestion.prompt : currentQuestion.expectedAnswer,
                imageUrl: currentQuestion.imageUrl,
              });
              const promptImageUrl = promptIsDef ? cardMedia.defImageUrl : cardMedia.termImageUrl;
              const promptHasText = promptIsDef ? cardMedia.hasDefText : cardMedia.hasTermText;
              const promptText = promptIsDef
                ? (cardMedia.hasDefText ? cardMedia.defText : (promptImageUrl ? '' : currentQuestion.prompt))
                : (cardMedia.hasTermText ? cardMedia.termText : (promptImageUrl ? '' : currentQuestion.prompt));
              const promptLang = promptIsDef ? setDetail?.defLang : setDetail?.termLang;
              const canSpeakPrompt =
                settings.soundEnabled && promptHasText && !isFormulaFace(promptText, promptLang);

              // Helper to resolve image + text for each MC option from set cards
              const resolveOptionMedia = (optText) => {
                const normOpt = normalizeText(optText, true);
                const optCard = allSetCards.find((c) => {
                  const m = parseCardMedia(c);
                  const ansRaw = promptIsDef ? c.term : c.definition;
                  const ansClean = promptIsDef ? m.termText : m.defText;
                  return (
                    normalizeText(ansRaw, true) === normOpt ||
                    normalizeText(ansClean, true) === normOpt
                  );
                });
                if (!optCard) {
                  return { text: optText, imageUrl: '', hasText: Boolean((optText || '').trim()) };
                }
                const m = parseCardMedia(optCard);
                const img = promptIsDef ? m.termImageUrl : m.defImageUrl;
                const hasTxt = promptIsDef ? m.hasTermText : m.hasDefText;
                const txt = promptIsDef
                  ? (hasTxt ? m.termText : (img ? '' : optText))
                  : (hasTxt ? m.defText : (img ? '' : optText));
                return { text: txt, imageUrl: img, hasText: hasTxt };
              };

              return (
              <div className="w-full max-w-[920px] min-h-[max(477px,calc(100vh-101px))] flex flex-col">
                <div
                  className={`w-full bg-white dark:bg-[#202140] rounded-2xl border-2 border-[#E2E6F0] dark:border-[#2E3856] shadow-[0_2px_14px_rgba(40,46,62,0.04)] px-7 sm:px-9 py-6 flex flex-col justify-start transition-all duration-200 ${
                    currentQuestion.questionType === 'MULTIPLE_CHOICE' && promptImageUrl
                      ? 'min-h-[max(630px,calc(100vh-40px))]'
                      : 'min-h-[max(430px,calc(100vh-175px))]'
                  }`}
                >
                  {/* Top: Definition/Term label (+1 size -> 13px) + speaker + 3 prompt media layouts */}
                  {promptImageUrl && !promptHasText ? (
                    /* Case 3 (Image 3): Prompt is IMAGE ONLY -> tall vertically-centered space + large centered image */
                    <div className="flex-1 flex flex-col">
                      <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        <span>{promptIsDef ? 'Định nghĩa' : 'Thuật ngữ'}</span>
                      </div>
                      <div className="flex-1 min-h-[290px] sm:min-h-[330px] w-full flex items-center justify-center py-6">
                        <div className="w-[min(390px,84%)] h-[240px] sm:h-[275px] rounded-[12px] overflow-hidden flex items-center justify-center">
                          <img
                            src={promptImageUrl}
                            alt="Hình minh họa câu hỏi"
                            onClick={(e) => {
                              e.stopPropagation();
                              openImageZoom(promptImageUrl, 'Hình minh họa câu hỏi', e.currentTarget);
                            }}
                            title="Nhấn để phóng to ảnh"
                            className="w-full h-full object-cover cursor-zoom-in select-none"
                          />
                        </div>
                      </div>
                    </div>
                  ) : promptImageUrl && promptHasText ? (
                    /* Case 1 (Image 1): Prompt has BOTH text + image -> label top-left, tall vertically-centered 2-column row */
                    <div className="flex-1 flex flex-col">
                      <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        <span>{promptIsDef ? 'Định nghĩa' : 'Thuật ngữ'}</span>
                        {canSpeakPrompt && (
                          <button
                            type="button"
                            onClick={() => speak(promptText, promptLang)}
                            className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                            title="Phát âm"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="flex-1 min-h-[290px] sm:min-h-[330px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-8 py-4">
                        <h2 className="flex-1 min-w-0 text-[20px] sm:text-[22px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                          {promptText}
                        </h2>
                        <div className="w-full sm:w-[345px] h-[225px] sm:h-[260px] rounded-[12px] overflow-hidden shrink-0">
                          <img
                            src={promptImageUrl}
                            alt={promptText || 'Hình minh họa câu hỏi'}
                            onClick={(e) => {
                              e.stopPropagation();
                              openImageZoom(promptImageUrl, promptText || 'Hình minh họa câu hỏi', e.currentTarget);
                            }}
                            title="Nhấn để phóng to ảnh"
                            className="w-full h-full object-cover cursor-zoom-in select-none"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Text-only prompt */
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                        <span>{promptIsDef ? 'Định nghĩa' : 'Thuật ngữ'}</span>
                        {canSpeakPrompt && (
                          <button
                            type="button"
                            onClick={() => speak(promptText, promptLang)}
                            className="p-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition"
                            title="Phát âm"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <h2 className="pt-[5px] text-[19px] sm:text-[21px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                        {promptText}
                      </h2>
                    </div>
                  )}

                  {currentQuestion.questionType === 'MULTIPLE_CHOICE' && (
                    <div className={`${promptImageUrl ? 'mt-auto pt-[48px]' : 'mt-[115px] flex-1'} flex flex-col`}>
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
                              : 'Chọn đáp án đúng'}
                          </p>
                          {!feedback && currentQuestion._previouslyMissed && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4E5] dark:bg-amber-950/50 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                              Thử lại nhé
                            </span>
                          )}
                        </div>

                        {/* 2x2 Option Tiles (supports text-only, image-only centered, and text+image) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {(currentQuestion.options || []).map((opt, idx) => {
                            const optMedia = resolveOptionMedia(opt);
                            const isSelected =
                              feedback &&
                              normalizeText(feedback.userAnswer, settings.smartGrading) ===
                                normalizeText(opt, settings.smartGrading);
                            const isExpected =
                              feedback &&
                              normalizeText(feedback.expectedAnswer, settings.smartGrading) ===
                                normalizeText(opt, settings.smartGrading);

                            let tileClass =
                              'border-2 border-[#E2E6F0] dark:border-[#2E3856] bg-white dark:bg-[#131432] hover:border-[#939BB4] dark:hover:border-[#939BB4]';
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
                                  <span className="w-6 h-6 flex items-center justify-center shrink-0">
                                    <svg
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      className="w-5 h-5 text-[#18AE79]"
                                      aria-hidden="true"
                                    >
                                      <path
                                        d="M5 13l4.5 4.5L19 7.5"
                                        stroke="currentColor"
                                        strokeWidth="2.8"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        className="animate-check-draw-fade"
                                      />
                                    </svg>
                                  </span>
                                ) : feedback && isSelected && !feedback.isCorrect ? (
                                  <span className="w-6 h-6 flex items-center justify-center shrink-0">
                                    <X className="w-5 h-5 text-[#D9531E]" strokeWidth={2.6} />
                                  </span>
                                ) : (
                                  <span className="w-6 h-6 rounded-full bg-[#F6F7FB] dark:bg-[#202140] text-xs font-bold flex items-center justify-center shrink-0 text-[#586380] dark:text-[#A8B1D1]">
                                    {idx + 1}
                                  </span>
                                )}

                                {!promptImageUrl && optMedia.imageUrl && !optMedia.hasText ? (
                                  /* Case 2 (Image 2): Option is IMAGE ONLY (only when prompt has NO image) */
                                  <div className="flex-1 flex items-center justify-center py-1">
                                    <img
                                      src={optMedia.imageUrl}
                                      alt={`Đáp án ${idx + 1}`}
                                      className="w-[155px] h-[113px] object-cover select-none"
                                    />
                                  </div>
                                ) : !promptImageUrl && optMedia.imageUrl && optMedia.hasText ? (
                                  /* Option has BOTH text + image (only when prompt has NO image) */
                                  <div className="flex-1 flex items-center justify-between gap-3 min-w-0">
                                    <span className="text-[14.5px] font-normal text-[#282E3E] dark:text-white leading-snug break-words">
                                      {optMedia.text}
                                    </span>
                                    <img
                                      src={optMedia.imageUrl}
                                      alt={optMedia.text}
                                      className="w-[92px] h-[68px] rounded-[8px] object-cover shrink-0 select-none"
                                    />
                                  </div>
                                ) : (
                                  <span className="text-[14.5px] font-normal text-[#282E3E] dark:text-white leading-snug break-words">
                                    {optMedia.text || opt}
                                  </span>
                                )}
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
                    <div className={`${promptImageUrl ? 'mt-8' : 'mt-[165px]'} flex-1 flex flex-col`}>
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
                              className="w-full px-4 py-4 rounded-[8px] border-2 border-transparent bg-[#F6F7FB] hover:bg-[#F1F3F9] focus:bg-[#F6F7FB] dark:bg-[#131432] dark:hover:bg-[#1A1C42] dark:focus:bg-[#131432] focus:border-[#94A1FF] outline-none text-[15px] font-semibold text-[#282E3E] dark:text-white placeholder:text-[#939BB4] transition-all"
                            />
                          </div>

                          {/* Bottom row: Show hint / Revealed HINT block (left) + Flag + Don't know? + Answer pill (right) */}
                          <div className="mt-auto pt-6 mb-[3px] flex flex-wrap items-center justify-between gap-3 min-h-[64px]">
                            <div className="min-h-[40px] flex items-center">
                              {!showWrittenHint ? (
                                <button
                                  type="button"
                                  onClick={() => setShowWrittenHint(true)}
                                  className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-sm font-bold text-[#586380] hover:text-[#282E3E] dark:text-[#D9DDE8] transition cursor-pointer"
                                >
                                  Hiển thị gợi ý
                                </button>
                              ) : (
                                <div className="space-y-0.5 text-left leading-tight">
                                  <p className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#939BB4] dark:text-[#A8B1D1]">
                                    GỢI Ý
                                  </p>
                                  <p className="text-[14.5px] font-normal tracking-wide text-[#586380] dark:text-[#D9DDE8]">
                                    {buildWrittenHint(currentQuestion.expectedAnswer, currentQuestion.hint)}
                                  </p>
                                </div>
                              )}
                            </div>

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
                                className={`text-[15px] font-bold ${
                                  feedback.isSkipped
                                    ? 'text-[#586380] dark:text-[#A8B1D1]'
                                    : 'text-[#B45309] dark:text-amber-400'
                                }`}
                              >
                                {feedback.isSkipped
                                  ? 'Thử lại câu này sau nhé!'
                                  : 'Chưa đúng, hãy cố gắng nhé!'}
                              </p>
                              {!feedback.isSkipped && (
                                <button
                                  type="button"
                                  onClick={handleOverrideWrittenCorrect}
                                  className="text-[13px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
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
                              <p className="text-[15px] font-bold text-[#0B6E4F] dark:text-[#18C57B]">
                                Đáp án đúng
                              </p>
                              {!feedback.isSkipped && (
                                <span className="text-[13px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                                  Đã áp dụng chấm điểm{' '}
                                  {settings.gradingMode === 'strict'
                                    ? 'Chặt chẽ'
                                    : settings.gradingMode === 'relaxed'
                                    ? 'Nới lỏng'
                                    : 'Vừa phải'}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={
                                Boolean(settings.retypeCorrectAnswer) &&
                                !feedback.isSkipped &&
                                normalizeStrictStyle(retypeInput) !== normalizeStrictStyle(feedback.expectedAnswer)
                              }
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

                            {Boolean(settings.retypeCorrectAnswer) && !feedback.isSkipped && (
                              <div className="pt-2 space-y-1.5">
                                <label className="block text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                                  Nhập lại câu trả lời đúng để tiếp tục
                                </label>
                                <input
                                  type="text"
                                  value={retypeInput}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setRetypeInput(val);
                                    if (normalizeStrictStyle(val) === normalizeStrictStyle(feedback.expectedAnswer)) {
                                      setRetypeInput('');
                                      advanceOrFinish(
                                        feedback.nextAnswers,
                                        null,
                                        feedback.nextStreak,
                                        feedback.isCorrect,
                                        feedback.nextKnown,
                                        feedback.nextQueueLength
                                      );
                                    }
                                  }}
                                  placeholder={feedback.expectedAnswer}
                                  autoFocus
                                  className="w-full px-4 py-3.5 rounded-[8px] border-2 border-transparent bg-[#F6F7FB] focus:bg-[#F6F7FB] dark:bg-[#131432] focus:border-[#94A1FF] outline-none text-[15px] font-semibold text-[#282E3E] dark:text-white placeholder:text-[#939BB4] transition-all"
                                />
                              </div>
                            )}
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
                        <span className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">
                          {feedback.isCloseEnough
                            ? 'Nhấn phím bất kỳ để tiếp tục'
                            : 'Chọn đáp án đúng hoặc nhấn phím bất kỳ để tiếp tục'}
                        </span>
                        <button
                          type="button"
                          disabled={
                            currentQuestion.questionType === 'WRITTEN' &&
                            !feedback.isCorrect &&
                            !feedback.isSkipped &&
                            Boolean(settings.retypeCorrectAnswer) &&
                            normalizeStrictStyle(retypeInput) !== normalizeStrictStyle(feedback.expectedAnswer)
                          }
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
                          className="px-7 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3445E0] disabled:opacity-45 disabled:cursor-not-allowed text-white text-sm font-bold transition shadow-sm"
                        >
                          Tiếp tục
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              );
            })()}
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
        <div
          style={{ backgroundColor: 'rgba(28, 32, 52, 0.56)' }}
          className="fixed inset-0 z-50 backdrop-blur-[3px] flex items-start justify-center pt-[49px] sm:pt-[81px] px-4 pb-6"
        >
          <div className="w-full max-w-[774px] bg-white dark:bg-[#202140] rounded-2xl shadow-2xl border border-[#EDEFF4] dark:border-[#2E3856] px-[17px] sm:px-[28px] pt-[44px] sm:pt-[48px] pb-[32px] sm:pb-[36px] animate-modal-drop-in">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  {setDetail?.title || 'Bộ thẻ học'}
                </p>
                <h2 className="font-hurme text-[26px] sm:text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white mt-1.5">
                  Chọn mục tiêu cho phiên học này
                </h2>
              </div>

              {/* Quizlet-style Learn segmented circular icon (matched reference) */}
              <svg viewBox="0 0 56 56" className="w-[58px] h-[58px] shrink-0" fill="none" aria-hidden="true">
                {/* Main solid royal-blue arc (counter-clockwise from ~11:15 to ~4:45) */}
                <path
                  d="M22.2 12.0 A17 17 0 1 0 39.2 40.8"
                  stroke="#4255FF"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                {/* Prominent end dots on the blue arc */}
                <circle cx="22.2" cy="12.0" r="3.5" fill="#4255FF" />
                <circle cx="39.2" cy="40.8" r="3.5" fill="#4255FF" />
                {/* 4 short rounded cyan dashed segments along the right arc */}
                <path
                  d="M29.4 11.1 A17 17 0 0 1 43.9 33.8"
                  stroke="#5EE0FA"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                  strokeDasharray="2.5 5.4"
                />
              </svg>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:-mx-1 mt-[41px]">
              <button
                type="button"
                onClick={() => setSelectedGoal('cram')}
                className={`group px-4 sm:px-5 py-[12.5px] rounded-[8px] border-2 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                  selectedGoal === 'cram'
                    ? 'border-[#4255FF] bg-[#F5F7FF] dark:bg-[#272A54]'
                    : 'border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#939BB4] bg-white dark:bg-[#1B1D3B]'
                }`}
              >
                <span
                  className={`text-[14px] transition-colors ${
                    selectedGoal === 'cram'
                      ? 'font-bold text-[#282E3E] dark:text-white'
                      : 'font-semibold text-[#586380] group-hover:text-[#282E3E] dark:text-[#A8B1D1] dark:group-hover:text-white'
                  }`}
                >
                  Ôn gấp cho bài kiểm tra
                </span>
                {/* Fast Stopwatch with 3 pink speed lines matched reference */}
                <svg viewBox="0 0 36 36" className="w-[34px] h-[34px] shrink-0 translate-x-[10px]" fill="none" aria-hidden="true">
                  {/* 3 clean horizontal pink speed lines */}
                  <path d="M8.5 14.2 H13.2" stroke="#F43F8E" strokeWidth="2" strokeLinecap="round" />
                  <path d="M4.2 18.2 H12.2" stroke="#F43F8E" strokeWidth="2" strokeLinecap="round" />
                  <path d="M7.5 22.2 H13.0" stroke="#F43F8E" strokeWidth="2" strokeLinecap="round" />
                  {/* Stopwatch top crown + side pusher */}
                  <path d="M20.2 7.2 H24.2 M22.2 7.2 V9.8" stroke="#4255FF" strokeWidth="1.9" strokeLinecap="round" />
                  <path d="M28.6 11.4 L30.1 9.9" stroke="#4255FF" strokeWidth="1.9" strokeLinecap="round" />
                  {/* Open-left clock circle + clean hands */}
                  <path
                    d="M16.8 12.2 A8.4 8.4 0 1 1 16.4 24.4"
                    stroke="#4255FF"
                    strokeWidth="2.0"
                    strokeLinecap="round"
                  />
                  <path d="M22.2 14.0 V18.6 L25.6 20.4" stroke="#4255FF" strokeWidth="2.0" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setSelectedGoal('memorize')}
                className={`group px-4 sm:px-5 py-[12.5px] rounded-[8px] border-2 text-left flex items-center justify-between gap-3 transition cursor-pointer ${
                  selectedGoal === 'memorize'
                    ? 'border-[#4255FF] bg-[#F5F7FF] dark:bg-[#272A54]'
                    : 'border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#939BB4] bg-white dark:bg-[#1B1D3B]'
                }`}
              >
                <span
                  className={`text-[14px] transition-colors ${
                    selectedGoal === 'memorize'
                      ? 'font-bold text-[#282E3E] dark:text-white'
                      : 'font-semibold text-[#586380] group-hover:text-[#282E3E] dark:text-[#A8B1D1] dark:group-hover:text-white'
                  }`}
                >
                  Ghi nhớ tất cả
                </span>
                {/* Side-profile pink Brain + brainstem + curved recall arrow matched reference */}
                <svg viewBox="0 0 36 36" className="w-[34px] h-[34px] shrink-0 translate-x-[10px]" fill="none" aria-hidden="true">
                  {/* Brainstem at bottom-right */}
                  <path
                    d="M21.2 24.4 L23.5 30.2 C23.8 31.0 25.0 31.1 25.6 30.4 L26.6 29.2 C26.9 28.8 26.8 28.2 26.5 27.6 L24.6 23.8 Z"
                    fill="#DF65FA"
                  />
                  {/* Main side-profile brain silhouette */}
                  <path
                    d="M9.6 24.8 C6.4 24.6 4.4 22.2 4.6 19.2 C4.7 17.5 5.6 16.0 7.0 15.1 C7.5 12.6 9.8 10.9 12.5 11.2 C13.7 10.0 15.7 9.7 17.3 10.5 C19.2 10.2 21.1 11.1 22.0 12.6 C24.6 12.5 27.0 13.7 28.0 16.1 C29.4 17.3 29.7 19.6 28.5 21.4 C27.4 23.1 25.6 23.8 23.6 23.9 C22.5 24.9 20.6 25.3 19.0 24.8 C17.6 25.7 15.5 25.7 14.1 24.9 C12.6 25.5 11.0 25.4 9.6 24.8 Z"
                    fill="#F8B0FC"
                  />
                  {/* 3 characteristic purple-pink folds inside brain */}
                  <path
                    d="M8.6 19.2 C9.2 16.3 11.3 15.0 13.2 15.8 C14.5 16.4 15.6 14.6 17.6 15.2"
                    stroke="#DF65FA"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M15.2 20.8 C16.6 20.2 18.0 20.9 18.6 22.3"
                    stroke="#DF65FA"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                  <path
                    d="M21.8 16.8 C22.9 18.2 24.5 18.2 25.7 17.0"
                    stroke="#DF65FA"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                  />
                  {/* Thick rounded pink curved arrow pointing down into brain */}
                  <path
                    d="M31.2 6.0 C26.6 6.2 24.2 8.4 23.2 12.2"
                    stroke="#FA3285"
                    strokeWidth="2.7"
                    strokeLinecap="round"
                  />
                  <path
                    d="M20.6 9.8 L22.9 12.7 L26.5 11.2"
                    stroke="#FA3285"
                    strokeWidth="2.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            <div className="mt-[71px] mb-[-18px] sm:mr-[-16px] flex justify-end">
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

      {/* Summary Restart Learn Confirmation Modal */}
      {summaryRestartOpen && (
        <div
          style={{ backgroundColor: 'rgba(40, 46, 62, 0.56)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 quizlet-popup-backdrop"
        >
          <div className="-mt-[175px] bg-white dark:bg-[#202140] rounded-2xl max-w-[767px] w-full shadow-[0_20px_60px_rgba(15,23,42,0.28)] relative overflow-hidden quizlet-popup-drop-in">
            <button
              type="button"
              onClick={() => setSummaryRestartOpen(false)}
              className="absolute top-6 right-6 w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" strokeWidth={2.2} />
            </button>

            <div className="px-8 pt-[34px] pb-[26px]">
              <h3 className="font-hurme text-[28px] sm:text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white pr-12">
                Khởi động lại Học?
              </h3>

              <p className="mt-4 text-[15.5px] leading-[1.65] text-[#282E3E]/90 dark:text-[#A8B1D1]">
                Chế độ Học căn cứ vào hành vi học tập trước đây của bạn để xác định nội dung nào là thách thức nhất đối với bạn, qua đó giúp các phiên học đúng trọng tâm hơn. Khởi động lại chế độ Học sẽ thiết lập lại mục tiêu học tập cũng như tiến độ của bạn. Điều đó có nghĩa là bạn sẽ thấy tất cả các thuật ngữ như trước, khởi động lại từ đầu.
              </p>
            </div>

            <div className="pl-8 pr-5 py-[17.5px] border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-end gap-3.5">
              <button
                type="button"
                onClick={() => setSummaryRestartOpen(false)}
                className="px-6 py-[8.5px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14.5px] font-bold text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                Không, tiếp tục
              </button>
              <button
                type="button"
                onClick={() => {
                  setSummaryRestartOpen(false);
                  handleRestartLearn();
                }}
                className="px-7 py-[8.5px] rounded-full bg-[#B90024] hover:bg-[#9E001E] text-white text-[14.5px] font-bold transition shadow-sm cursor-pointer"
              >
                Có, khởi động lại chế độ Học
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smooth Zoom-from-Thumbnail Landscape Image Lightbox (matched Detail page) */}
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
