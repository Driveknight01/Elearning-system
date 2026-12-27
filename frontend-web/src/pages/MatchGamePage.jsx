import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  Crown,
  Share,
  X,
} from 'lucide-react';
import flashcardApi from '../api/flashcardApi';
import gamesApi from '../api/gamesApi';
import matchReadyArt from '../assets/match-ready-art.png';
import StudyModeDropdown from '../components/study/StudyModeDropdown';
import {
  StudyFriendsHeaderButton,
  StudyFriendsOverlay,
  StudyFriendsSummary,
  useStudyFriends,
} from '../components/study/StudyFriendsOverlay';
import { useAuthStore } from '../store/useAuthStore';
import { parseCardMedia } from '../utils/cardMediaHelper';
import {
  playMatchCorrectSound,
  playMatchVictorySound,
  playMatchWrongSound,
  playTestSubmitSound,
  startMatchBgm,
  startMatchIntroBgm,
  stopMatchBgm,
  stopMatchIntroBgm,
  unlockAudio,
} from '../utils/soundEffects';

const MAX_PAIRS = 6; // 4 columns x 3 rows (12 cards) matching Quizlet Web Match layout
const MISMATCH_PENALTY_MS = 1000;

const CONFETTI_PIECES = [
  { left: 5, color: '#4255FF', w: 10, h: 7, drift: 28, rot: 460, delay: 20, dur: 2900, round: false },
  { left: 10, color: '#FFCD1F', w: 11, h: 6, drift: -22, rot: 540, delay: 90, dur: 3200, round: false },
  { left: 15, color: '#18AE79', w: 9, h: 9, drift: 30, rot: 390, delay: 60, dur: 2700, round: true },
  { left: 20, color: '#FF725B', w: 10, h: 7, drift: -26, rot: 610, delay: 160, dur: 3400, round: false },
  { left: 25, color: '#A855F7', w: 9, h: 9, drift: 18, rot: 480, delay: 40, dur: 3000, round: false },
  { left: 30, color: '#38BDF8', w: 11, h: 6, drift: -20, rot: 520, delay: 230, dur: 3100, round: false },
  { left: 35, color: '#F472B6', w: 9, h: 9, drift: 26, rot: 440, delay: 120, dur: 2800, round: true },
  { left: 40, color: '#FFCD1F', w: 10, h: 10, drift: -18, rot: 580, delay: 50, dur: 3300, round: false },
  { left: 45, color: '#4255FF', w: 12, h: 6, drift: 22, rot: 490, delay: 210, dur: 2950, round: false },
  { left: 50, color: '#18AE79', w: 9, h: 9, drift: -28, rot: 510, delay: 80, dur: 3150, round: false },
  { left: 55, color: '#FF725B', w: 8, h: 8, drift: 20, rot: 430, delay: 290, dur: 2850, round: true },
  { left: 60, color: '#A855F7', w: 11, h: 7, drift: -24, rot: 600, delay: 130, dur: 3450, round: false },
  { left: 65, color: '#38BDF8', w: 9, h: 9, drift: 26, rot: 470, delay: 60, dur: 3050, round: false },
  { left: 70, color: '#FFCD1F', w: 10, h: 6, drift: -16, rot: 530, delay: 200, dur: 2900, round: false },
  { left: 75, color: '#F472B6', w: 9, h: 9, drift: 24, rot: 450, delay: 100, dur: 3250, round: false },
  { left: 80, color: '#4255FF', w: 10, h: 7, drift: -30, rot: 590, delay: 260, dur: 3100, round: false },
  { left: 85, color: '#18AE79', w: 9, h: 9, drift: 18, rot: 420, delay: 150, dur: 2750, round: true },
  { left: 90, color: '#FF725B', w: 11, h: 6, drift: -22, rot: 550, delay: 70, dur: 3350, round: false },
  { left: 94, color: '#38BDF8', w: 9, h: 9, drift: -24, rot: 490, delay: 310, dur: 3200, round: false },
  { left: 18, color: '#FFCD1F', w: 10, h: 6, drift: 32, rot: 510, delay: 420, dur: 3100, round: false },
  { left: 37, color: '#18AE79', w: 9, h: 9, drift: -24, rot: 470, delay: 460, dur: 2950, round: false },
  { left: 53, color: '#4255FF', w: 11, h: 7, drift: 24, rot: 620, delay: 390, dur: 3250, round: false },
  { left: 68, color: '#FF725B', w: 8, h: 8, drift: -20, rot: 480, delay: 500, dur: 2950, round: true },
  { left: 83, color: '#A855F7', w: 10, h: 6, drift: 22, rot: 560, delay: 440, dur: 3150, round: false },
  { left: 3, color: '#38BDF8', w: 9, h: 9, drift: 24, rot: 510, delay: 140, dur: 3000, round: true },
  { left: 8, color: '#FF725B', w: 11, h: 6, drift: -18, rot: 440, delay: 320, dur: 3250, round: false },
  { left: 13, color: '#18AE79', w: 8, h: 8, drift: 20, rot: 590, delay: 240, dur: 2850, round: false },
  { left: 22, color: '#4255FF', w: 10, h: 7, drift: -26, rot: 480, delay: 370, dur: 3300, round: false },
  { left: 27, color: '#FFCD1F', w: 9, h: 9, drift: 28, rot: 530, delay: 170, dur: 2950, round: true },
  { left: 33, color: '#F472B6', w: 11, h: 6, drift: -22, rot: 610, delay: 290, dur: 3150, round: false },
  { left: 39, color: '#18AE79', w: 9, h: 9, drift: 19, rot: 460, delay: 410, dur: 2800, round: false },
  { left: 43, color: '#A855F7', w: 10, h: 7, drift: -24, rot: 540, delay: 150, dur: 3200, round: false },
  { left: 48, color: '#38BDF8', w: 8, h: 8, drift: 26, rot: 500, delay: 340, dur: 3050, round: true },
  { left: 57, color: '#FFCD1F', w: 12, h: 6, drift: -20, rot: 570, delay: 190, dur: 2900, round: false },
  { left: 62, color: '#4255FF', w: 9, h: 9, drift: 22, rot: 450, delay: 470, dur: 3350, round: false },
  { left: 67, color: '#F472B6', w: 10, h: 7, drift: -28, rot: 600, delay: 220, dur: 3100, round: false },
  { left: 72, color: '#18AE79', w: 8, h: 8, drift: 24, rot: 420, delay: 360, dur: 2750, round: true },
  { left: 77, color: '#FF725B', w: 11, h: 6, drift: -16, rot: 550, delay: 110, dur: 3400, round: false },
  { left: 87, color: '#4255FF', w: 9, h: 9, drift: 20, rot: 490, delay: 450, dur: 3000, round: false },
  { left: 92, color: '#FFCD1F', w: 10, h: 6, drift: -26, rot: 520, delay: 270, dur: 3250, round: false },
  { left: 96, color: '#A855F7', w: 8, h: 8, drift: -18, rot: 470, delay: 390, dur: 2900, round: true },
];

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function MatchIntroGraphic() {
  return (
    <svg
      viewBox="0 0 180 180"
      fill="none"
      className="w-36 h-36 sm:w-44 sm:h-44 select-none"
      aria-hidden="true"
    >
      <g transform="rotate(-11 90 90)">
        {/* Top-left card with colorful icon */}
        <rect
          x="24"
          y="24"
          width="62"
          height="62"
          rx="10"
          fill="#FFFFFF"
          stroke="#5CE1BA"
          strokeWidth="2.5"
        />
        <circle cx="55" cy="52" r="16" fill="#FEE2E2" />
        <path
          d="M55 62s-10-6.2-10-12.4c0-3.3 2.5-5.8 5.6-5.8 1.9 0 3.6 1 4.4 2.4.8-1.4 2.5-2.4 4.4-2.4 3.1 0 5.6 2.5 5.6 5.8C65 55.8 55 62 55 62Z"
          fill="#FF5A5F"
        />
        <path d="M51 48c1-1.6 2.5-2.2 4-1.6" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />

        {/* Top-right mint solid card */}
        <rect x="94" y="24" width="62" height="62" rx="10" fill="#9AF0D4" />

        {/* Bottom-left mint solid card */}
        <rect x="24" y="94" width="62" height="62" rx="10" fill="#9AF0D4" />

        {/* Bottom-right card with definition lines */}
        <rect
          x="94"
          y="94"
          width="62"
          height="62"
          rx="10"
          fill="#FFFFFF"
          stroke="#5CE1BA"
          strokeWidth="2.5"
        />
        <rect x="110" y="114" width="30" height="6" rx="3" fill="#D2D7E5" />
        <rect x="114" y="128" width="22" height="6" rx="3" fill="#D2D7E5" />
      </g>
    </svg>
  );
}

function PartyPopperSvg({ className = 'w-32 h-32 sm:w-[152px] sm:h-[152px]' }) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      className={`${className} animate-party-popper shrink-0`}
      aria-hidden="true"
    >
      {/* Yellow celebration cone */}
      <path d="M74 44 121 94c3.6 3.8.5 10-4.7 9.2L52 82 74 44Z" fill="#FFE066" />
      <path d="M74 44 52 82l11 2L83 53.5 74 44Z" fill="#F5C33B" />
      <ellipse
        cx="63"
        cy="63"
        rx="7.5"
        ry="22"
        transform="rotate(30 63 63)"
        fill="#F4B427"
      />
      {/* Curled blue & cyan ribbons */}
      <path
        d="M46 60c-8-2.5-13-10-10-18 1.8-5.2 8.5-4.6 9.2.6.8 5.2-6.8 7.8-12.5 5"
        stroke="#2563EB"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M58 46c-3-9 2-18 10-22 4.5-2.2 9 .5 7.5 4.8-1.2 3.4-6.2 3.2-7-.4"
        stroke="#38BDF8"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M45 79c-9 1.5-15 6.5-18 14"
        stroke="#C084FC"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      <path
        d="M68 38c5-6 13-8.5 21-6"
        stroke="#FB923C"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Vibrant floating confetti pieces */}
      <rect x="26" y="26" width="9" height="9" rx="2" transform="rotate(-22 26 26)" fill="#38BDF8" />
      <rect x="52" y="14" width="8.5" height="8.5" rx="2" transform="rotate(18 52 14)" fill="#FB7185" />
      <rect x="18" y="61" width="8" height="8" rx="2" transform="rotate(15 18 61)" fill="#FB923C" />
      <rect x="84" y="20" width="8.5" height="8.5" rx="2" transform="rotate(28 84 20)" fill="#4255FF" />
      <rect x="34" y="102" width="7.5" height="7.5" rx="2" transform="rotate(-18 34 102)" fill="#FBBF24" />
      <circle cx="67" cy="65" r="3.6" fill="#34D399" />
      <circle cx="39" cy="94" r="3.5" fill="#FDE047" />
      <circle cx="99" cy="37" r="3.5" fill="#A855F7" />
      <circle cx="91" cy="56" r="3" fill="#EC4899" />
    </svg>
  );
}

function MatchSpeakerIcon({ muted = false, className = 'w-6 h-6' }) {
  if (muted) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M3.75 9.5A1 1 0 0 1 4.75 8.5H7.6L11.4 5.1c.65-.58 1.65-.12 1.65.75v12.3c0 .87-1 1.33-1.65.75L7.6 15.5H4.75a1 1 0 0 1-1-1v-5Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="m16.25 9.25 4.5 5.5M20.75 9.25l-4.5 5.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3.75 9.5A1 1 0 0 1 4.75 8.5H7.6L11.4 5.1c.65-.58 1.65-.12 1.65.75v12.3c0 .87-1 1.33-1.65.75L7.6 15.5H4.75a1 1 0 0 1-1-1v-5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M15.4 9.15a3.7 3.7 0 0 1 0 5.7"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M18.1 6.35a7.55 7.55 0 0 1 0 11.3"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MatchSettingsIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M9.93,5.63L10.07,2.90Q12.00,2.10 13.93,2.90L14.07,5.63Q15.20,6.46 16.48,7.02L18.91,5.78Q20.57,7.05 20.84,9.13L18.55,10.61Q18.40,12.00 18.55,13.39L20.84,14.87Q20.57,16.95 18.91,18.22L16.48,16.98Q15.20,17.54 14.07,18.37L13.93,21.10Q12.00,21.90 10.07,21.10L9.93,18.37Q8.80,17.54 7.52,16.98L5.09,18.22Q3.43,16.95 3.16,14.87L5.45,13.39Q5.60,12.00 5.45,10.61L3.16,9.13Q3.43,7.05 5.09,5.78L7.52,7.02Q8.80,6.46 9.93,5.63Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="3.2" fill="currentColor" />
    </svg>
  );
}

function MatchCloseIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6.75 6.75 17.25 17.25M17.25 6.75 6.75 17.25"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MatchButtonIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="5" width="11" height="8.5" rx="2" fill="currentColor" />
      <rect x="9.5" y="10.5" width="11" height="8.5" rx="2" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

function LearnButtonIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="2.2" strokeDasharray="32 10" />
      <circle cx="12" cy="4.5" r="2" fill="currentColor" />
      <circle cx="18.2" cy="15.8" r="1.8" fill="currentColor" opacity="0.85" />
    </svg>
  );
}

function ConfettiCelebration({ burstKey }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 4300);
    return () => window.clearTimeout(timer);
  }, [burstKey]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-40" aria-hidden="true">
      {CONFETTI_PIECES.map((piece, idx) => (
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

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span className="w-7 h-7 flex items-center justify-center shrink-0" title="Hạng 1">
        <Crown className="w-5 h-5 text-[#FFCD1F] fill-[#FFCD1F]" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="w-6 h-6 rounded-full bg-[#FF9838] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
        2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="w-6 h-6 rounded-full bg-[#4255FF] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
        3
      </span>
    );
  }
  return (
    <span className="w-6 h-6 rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-xs font-bold flex items-center justify-center shrink-0">
      {rank}
    </span>
  );
}

export default function MatchGamePage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const queryToken = searchParams.get('token') || '';
  const effectiveToken = shareToken || queryToken || undefined;

  const [setDetail, setSetDetail] = useState(null);
  const friends = useStudyFriends({
    setId: setDetail?.id || (id ? Number(id) : null),
    shareToken,
    queryToken,
    setTitle: setDetail?.title || '',
    cardCount: setDetail?.cards?.length || 0,
    modeKey: 'match',
    modeLabel: 'Ghép thẻ',
  });
  const [starredCardIds, setStarredCardIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Game flow state: 'ready' | 'playing' | 'finished'
  const [phase, setPhase] = useState('ready');
  const [tiles, setTiles] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [matchingIds, setMatchingIds] = useState([]);
  const [wrongIds, setWrongIds] = useState([]);
  const [clearedIds, setClearedIds] = useState([]);

  // Audio, Options & Timer state
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);

  const [elapsedMs, setElapsedMs] = useState(0);
  const [penaltyMs, setPenaltyMs] = useState(0);
  const [penaltyFloatKey, setPenaltyFloatKey] = useState(0);
  const [timerPenaltyActive, setTimerPenaltyActive] = useState(false);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [showCompleteRing, setShowCompleteRing] = useState(false);
  const [completeRingKey, setCompleteRingKey] = useState(0);

  // Result & Leaderboard state
  const [submitResult, setSubmitResult] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [submittingScore, setSubmittingScore] = useState(false);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [toast, setToast] = useState(null);

  const activeStartRef = useRef(0);
  const accumulatedElapsedRef = useRef(0);
  const penaltyMsRef = useRef(0);
  const mistakesCountRef = useRef(0);
  const wrongCardIdsRef = useRef([]);
  const boardLockedRef = useRef(false);
  const pendingTimeoutsRef = useRef([]);
  const penaltyFlashTimeoutRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const clearPendingTimeouts = useCallback(() => {
    pendingTimeoutsRef.current.forEach((tid) => window.clearTimeout(tid));
    pendingTimeoutsRef.current = [];
  }, []);

  const backToDetailUrl = useMemo(() => {
    if (shareToken) return `/sets/share/${encodeURIComponent(shareToken)}`;
    const base = `/sets/${setDetail?.id || id}`;
    return queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
  }, [shareToken, setDetail?.id, id, queryToken]);

  const buildModeUrl = useCallback(
    (subPath) => {
      if (shareToken) return `/sets/share/${encodeURIComponent(shareToken)}/${subPath}`;
      const base = `/sets/${setDetail?.id || id}/${subPath}`;
      return queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
    },
    [shareToken, setDetail?.id, id, queryToken]
  );

  // Load set & starred cards
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      setLoading(true);
      setErrorMessage('');
      try {
        const res = shareToken
          ? await flashcardApi.getSetByShareToken(shareToken)
          : await flashcardApi.getSetById(id, queryToken || undefined);
        const detail = res?.data;
        if (!active) return;
        setSetDetail(detail);

        const tokenForSubCalls = queryToken || detail?.shareToken || undefined;
        if (isAuthenticated && detail?.id) {
          try {
            const starRes = await flashcardApi.getStarredCards(detail.id, tokenForSubCalls);
            if (!active) return;
            const ids = starRes?.data?.starredCardIds || [];
            setStarredCardIds(ids);
          } catch {
            // Optional for guests/viewers
          }
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err?.message || err?.response?.data?.message || 'Không thể tải bộ thẻ để chơi Ghép thẻ.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [id, shareToken, queryToken, effectiveToken, isAuthenticated]);

  const availablePool = useMemo(() => {
    const cards = (setDetail?.cards || []).filter((c) => {
      const m = parseCardMedia(c);
      return Boolean(m.termText || m.termImageUrl || m.defText || m.defImageUrl);
    });
    if (starredOnly) {
      const starred = cards.filter((c) => starredCardIds.includes(c.id));
      return starred.length >= 2 ? starred : cards;
    }
    return cards;
  }, [setDetail?.cards, starredOnly, starredCardIds]);

  // Manage Intro & In-game BGM lifecycle whenever phase / soundEnabled changes
  useEffect(() => {
    if (!soundEnabled || showCompleteRing) {
      stopMatchIntroBgm();
      stopMatchBgm();
      return undefined;
    }

    if (phase === 'ready') {
      stopMatchBgm();
      const started = startMatchIntroBgm();
      if (!started) {
        const resumeOnGesture = () => {
          unlockAudio();
          startMatchIntroBgm();
        };
        window.addEventListener('pointerdown', resumeOnGesture, { once: true });
        return () => window.removeEventListener('pointerdown', resumeOnGesture);
      }
      return undefined;
    }

    if (phase === 'playing') {
      stopMatchIntroBgm();
      startMatchBgm();
      return undefined;
    }

    stopMatchIntroBgm();
    stopMatchBgm();
    return undefined;
  }, [phase, soundEnabled, showCompleteRing]);

  useEffect(() => {
    return () => {
      stopMatchIntroBgm();
      stopMatchBgm();
      if (penaltyFlashTimeoutRef.current) {
        window.clearTimeout(penaltyFlashTimeoutRef.current);
      }
      clearPendingTimeouts();
    };
  }, [clearPendingTimeouts]);

  // High-precision 0.1s timer loop (paused while Options modal or completion ring is active)
  useEffect(() => {
    if (phase !== 'playing' || optionsOpen || showCompleteRing) return undefined;

    activeStartRef.current = performance.now();
    const interval = window.setInterval(() => {
      const currentSegment = performance.now() - activeStartRef.current;
      setElapsedMs(accumulatedElapsedRef.current + currentSegment);
    }, 50);

    return () => {
      window.clearInterval(interval);
      accumulatedElapsedRef.current += performance.now() - activeStartRef.current;
      setElapsedMs(accumulatedElapsedRef.current);
    };
  }, [phase, optionsOpen, showCompleteRing]);

  const handleToggleSound = () => {
    unlockAudio();
    setSoundEnabled((prev) => !prev);
  };

  const handleOpenOptions = () => {
    setOptionsOpen(true);
  };

  const handleStartGame = useCallback(
    (overrideStarredOnly = starredOnly) => {
      unlockAudio();
      clearPendingTimeouts();

      const rawCards = (setDetail?.cards || []).filter((c) => {
        const m = parseCardMedia(c);
        return Boolean(m.termText || m.termImageUrl || m.defText || m.defImageUrl);
      });
      const filteredCards = overrideStarredOnly
        ? rawCards.filter((c) => starredCardIds.includes(c.id))
        : rawCards;

      const workingPool = filteredCards.length >= 2 ? filteredCards : rawCards;
      if (workingPool.length < 2) {
        showToast('Bộ thẻ cần ít nhất 2 thẻ để chơi Ghép thẻ.', 'info');
        return;
      }

      const chosenCards = shuffleArray(workingPool).slice(0, Math.min(MAX_PAIRS, workingPool.length));
      const deck = [];
      chosenCards.forEach((card) => {
        const media = parseCardMedia(card);
        deck.push({
          tileId: `term-${card.id}`,
          cardId: card.id,
          side: 'term',
          text: media.termImageUrl ? media.termText : media.termText || media.defText,
          imageUrl: media.termImageUrl || null,
        });
        deck.push({
          tileId: `def-${card.id}`,
          cardId: card.id,
          side: 'definition',
          text: media.defImageUrl ? media.defText : media.defText || media.termText,
          imageUrl: media.defImageUrl || null,
        });
      });

      boardLockedRef.current = false;
      accumulatedElapsedRef.current = 0;
      penaltyMsRef.current = 0;
      mistakesCountRef.current = 0;
      wrongCardIdsRef.current = [];

      setTiles(shuffleArray(deck));
      setSelectedIds([]);
      setMatchingIds([]);
      setWrongIds([]);
      setClearedIds([]);
      setElapsedMs(0);
      setPenaltyMs(0);
      setTimerPenaltyActive(false);
      setShowCompleteRing(false);
      setMistakesCount(0);
      setSubmitResult(null);
      setLeaderboard(null);
      setLeaderboardError('');
      setPhase('playing');
    },
    [setDetail?.cards, starredCardIds, starredOnly, clearPendingTimeouts, showToast]
  );

  const finishGame = useCallback(
    async (finalTotalTimeMs) => {
      stopMatchIntroBgm();
      stopMatchBgm();
      const roundedTimeMs = Math.max(100, Math.round(finalTotalTimeMs));
      setElapsedMs(Math.max(0, roundedTimeMs - penaltyMsRef.current));

      // Show Spell-style green progress ring + green checkmark before revealing results
      setCompleteRingKey((k) => k + 1);
      setShowCompleteRing(true);
      if (soundEnabled) {
        playTestSubmitSound();
      }

      const distinctWrongIds = Array.from(new Set(wrongCardIdsRef.current));
      if (friends.isFriendsMode) {
        friends.reportProgress({
          progressPct: 100,
          status: 'completed',
          timeMs: roundedTimeMs,
          missedCardIds: distinctWrongIds,
        });
      }
      setSubmittingScore(true);

      const submitAndFetchLeaderboard = async () => {
        if (!setDetail?.id) return;
        const tokenForSubCalls = effectiveToken || setDetail?.shareToken || undefined;
        try {
          if (isAuthenticated) {
            const submitRes = await gamesApi.submitScore({
              setId: setDetail.id,
              gameType: 'MATCH',
              score: 0,
              timeMs: roundedTimeMs,
              mistakesCount: mistakesCountRef.current,
              wrongCardIds: distinctWrongIds,
              shareToken: tokenForSubCalls,
            });
            setSubmitResult(submitRes?.data || null);
          }
        } catch (err) {
          console.warn('Could not submit Match score:', err);
          setLeaderboardError(
            err?.message || 'Không thể lưu điểm lên máy chủ. Hãy kiểm tra Backend đã khởi động lại với API T6.2 chưa.'
          );
        }

        try {
          const lbRes = await gamesApi.getLeaderboard(setDetail.id, {
            gameType: 'MATCH',
            limit: 10,
            shareToken: tokenForSubCalls,
          });
          setLeaderboard(lbRes?.data || null);
        } catch (err) {
          console.warn('Could not load Match leaderboard:', err);
          setLeaderboardError((prev) =>
            prev || err?.message || 'Không thể tải bảng xếp hạng từ máy chủ.'
          );
        } finally {
          setSubmittingScore(false);
        }
      };

      submitAndFetchLeaderboard();

      const revealTimer = window.setTimeout(() => {
        setShowCompleteRing(false);
        setPhase('finished');
        setConfettiBurstKey((k) => k + 1);
        if (soundEnabled) {
          unlockAudio();
          playMatchVictorySound();
        }
      }, 1150);
      pendingTimeoutsRef.current.push(revealTimer);
    },
    [soundEnabled, setDetail?.id, setDetail?.shareToken, isAuthenticated, effectiveToken]
  );

  const handleTileClick = (tile) => {
    if (phase !== 'playing' || optionsOpen || boardLockedRef.current) return;
    if (
      clearedIds.includes(tile.tileId) ||
      matchingIds.includes(tile.tileId) ||
      wrongIds.includes(tile.tileId)
    ) {
      return;
    }

    unlockAudio();

    if (selectedIds.includes(tile.tileId)) {
      setSelectedIds([]);
      return;
    }

    if (selectedIds.length === 0) {
      setSelectedIds([tile.tileId]);
      return;
    }

    const firstId = selectedIds[0];
    const firstTile = tiles.find((t) => t.tileId === firstId);
    if (!firstTile) {
      setSelectedIds([tile.tileId]);
      return;
    }

    const pairTileIds = [firstTile.tileId, tile.tileId];
    boardLockedRef.current = true;
    setSelectedIds(pairTileIds);

    const isMatch = firstTile.cardId === tile.cardId && firstTile.side !== tile.side;

    if (isMatch) {
      if (soundEnabled) {
        playMatchCorrectSound();
      }
      setSelectedIds([]);
      setMatchingIds(pairTileIds);

      const clearTimer = window.setTimeout(() => {
        setClearedIds((prev) => {
          const nextCleared = [...prev, ...pairTileIds];
          if (nextCleared.length >= tiles.length) {
            const currentSegment = performance.now() - activeStartRef.current;
            const totalActiveMs = accumulatedElapsedRef.current + currentSegment;
            accumulatedElapsedRef.current = totalActiveMs;
            finishGame(totalActiveMs + penaltyMsRef.current);
          }
          return nextCleared;
        });
        setMatchingIds((prev) => prev.filter((idItem) => !pairTileIds.includes(idItem)));
        boardLockedRef.current = false;
      }, 540);

      pendingTimeoutsRef.current.push(clearTimer);
    } else {
      if (soundEnabled) {
        playMatchWrongSound();
      }
      penaltyMsRef.current += MISMATCH_PENALTY_MS;
      mistakesCountRef.current += 1;
      wrongCardIdsRef.current.push(firstTile.cardId, tile.cardId);

      setPenaltyMs(penaltyMsRef.current);
      setMistakesCount(mistakesCountRef.current);
      setPenaltyFloatKey((k) => k + 1);
      setTimerPenaltyActive(true);
      if (penaltyFlashTimeoutRef.current) {
        window.clearTimeout(penaltyFlashTimeoutRef.current);
      }
      penaltyFlashTimeoutRef.current = window.setTimeout(() => {
        setTimerPenaltyActive(false);
      }, 650);
      setWrongIds(pairTileIds);

      const resetTimer = window.setTimeout(() => {
        setWrongIds([]);
        setSelectedIds([]);
        boardLockedRef.current = false;
      }, 520);

      pendingTimeoutsRef.current.push(resetTimer);
    }
  };

  const handleToggleStarredOnly = () => {
    if (starredCardIds.length < 2) {
      showToast('Bạn cần gắn sao ít nhất 2 thẻ để bật tùy chọn này.', 'info');
      return;
    }
    const nextValue = !starredOnly;
    setStarredOnly(nextValue);
    if (phase === 'playing') {
      handleStartGame(nextValue);
    }
  };

  const handleModeMenuNavigate = (item) => {
    if (item.key === 'match') return;
    if (
      item.key === 'flashcards' ||
      item.key === 'learn' ||
      item.key === 'test' ||
      item.key === 'blocks' ||
      item.key === 'blast' ||
      item.key === 'gems'
    ) {
      stopMatchIntroBgm();
      stopMatchBgm();
      navigate(buildModeUrl(item.key));
      return;
    }
    showToast(`Chế độ "${item.label}" đang được phát triển ở ${item.phaseNote}.`, 'info');
  };

  const totalDisplayMs = elapsedMs + penaltyMs;
  const formattedSeconds = (totalDisplayMs / 1000).toFixed(1);

  const handleShareScore = async () => {
    const shareText = `Mình vừa hoàn thành Ghép thẻ "${setDetail?.title || 'SmartFlash'}" trong ${formattedSeconds} giây!`;
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`);
      showToast('Đã sao chép kết quả và liên kết chia sẻ!', 'success');
    } catch {
      showToast(shareText, 'info');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] flex flex-col">
        <div className="h-16 bg-white dark:bg-[#0A082D] border-b border-[#EDEFF4] dark:border-[#2E3856]" />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-4 border-[#EDEFF4] border-t-[#4255FF] animate-spin" />
        </div>
      </div>
    );
  }

  if (errorMessage || !setDetail) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 text-center shadow-sm">
          <h2 className="text-xl font-extrabold text-[#282E3E] dark:text-white">Không thể mở Ghép thẻ</h2>
          <p className="mt-2 text-sm text-[#586380] dark:text-[#A8B1D1]">{errorMessage || 'Bộ thẻ không tồn tại.'}</p>
          <Link
            to="/explore"
            className="mt-6 inline-flex items-center justify-center h-11 px-6 rounded-full bg-[#4255FF] text-white text-sm font-bold"
          >
            Về trang Khám phá
          </Link>
        </div>
      </div>
    );
  }

  const bestTimeSeconds = leaderboard?.personalBest?.timeMs
    ? (Math.min(leaderboard.personalBest.timeMs, totalDisplayMs) / 1000).toFixed(1)
    : formattedSeconds;

  const hasEnoughStarred = starredCardIds.length >= 2;

  const gridColsClass =
    tiles.length <= 4
      ? 'max-w-[458px]'
      : tiles.length <= 6
        ? 'max-w-[693px]'
        : 'max-w-[928px]';

  const tileWidthClass =
    tiles.length <= 4
      ? 'w-[calc((100%-12px)/2)]'
      : tiles.length <= 6
        ? 'w-[calc((100%-12px)/2)] sm:w-[calc((100%-24px)/3)]'
        : 'w-[calc((100%-12px)/2)] sm:w-[calc((100%-24px)/3)] lg:w-[calc((100%-36px)/4)]';

  return (
    <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] text-[#282E3E] dark:text-white flex flex-col">
      {/* Shared Top Study Header matching Screenshots 1, 2, 4 */}
      <header className="relative z-30 bg-white dark:bg-[#0A082D] border-b border-[#EDEFF4] dark:border-[#2E3856]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center gap-3">
          {/* Left: Mode Dropdown */}
          <StudyModeDropdown currentMode="match" onSelectMode={handleModeMenuNavigate} />

          {/* Center: Set Title on Ready screen, Live/Final Timer (0.1s) on Playing & Result */}
          <div className="justify-self-center text-center min-w-0 w-full px-2 flex items-center justify-center">
            {phase === 'ready' ? (
              <div className="text-sm sm:text-[15px] font-bold text-[#282E3E] dark:text-white truncate max-w-[220px] sm:max-w-[420px]">
                {setDetail.title}
              </div>
            ) : (
              <span
                className={`text-[13.5px] sm:text-[14.5px] tabular-nums tracking-tight transition-colors duration-150 ${
                  timerPenaltyActive
                    ? 'font-bold text-[#FF725B] dark:text-[#FF8A75]'
                    : 'font-semibold text-[#282E3E] dark:text-white'
                }`}
              >
                {formattedSeconds}
              </span>
            )}
          </div>

          {/* Right: Speaker (Music + SFX), Options Gear, Close X matching reference icons */}
          <div className="flex items-center justify-end justify-self-end gap-2">
            <button
              type="button"
              onClick={handleToggleSound}
              title={soundEnabled ? 'Tắt nhạc & âm thanh' : 'Bật nhạc & âm thanh'}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition cursor-pointer"
            >
              <MatchSpeakerIcon muted={!soundEnabled} className="w-6 h-6" />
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
                onClick={handleOpenOptions}
                title="Tùy chọn"
                aria-label="Tùy chọn"
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition cursor-pointer"
              >
                <MatchSettingsIcon className="w-6 h-6" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                stopMatchIntroBgm();
                stopMatchBgm();
                navigate(backToDetailUrl);
              }}
              title="Quay lại bộ thẻ"
              aria-label="Đóng"
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF] transition cursor-pointer"
            >
              <MatchCloseIcon className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* SCREEN 1: Ready to Play Intro (Exact specs from 7 reference images) */}
      {phase === 'ready' && (
        <main className="font-hurme flex-1 flex flex-col items-center justify-start px-4 pt-[76px] pb-[76px] text-center">
          <img
            src={matchReadyArt}
            alt="Ghép thẻ"
            className="w-[158px] h-[171px] object-contain select-none"
          />

          <h1 className="mt-[32px] font-hurme text-[24px] font-bold leading-[32px] text-[#282E3E] dark:text-white tracking-normal text-center">
            Bạn đã sẵn sàng?
          </h1>

          <p className="mt-[32px] max-w-[327px] font-hurme text-[16px] font-normal leading-[24px] text-[#282E3E] dark:text-[#C4CBE0] text-center">
            Hãy ghép tất cả thuật ngữ với định nghĩa của chúng nhanh nhất có thể. Tránh ghép sai, vì bạn sẽ bị phạt thêm thời gian!
          </p>

          {availablePool.length < 2 ? (
            <div className="mt-[32px] px-5 py-3 rounded-2xl bg-[#FFF4F1] border border-[#FF725B]/40 text-sm font-semibold text-[#D94F2A]">
              Bộ thẻ cần tối thiểu 2 thẻ để bắt đầu Ghép thẻ.
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleStartGame()}
              className="font-hurme mt-[32px] h-[56px] px-10 sm:px-[140px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] active:scale-[0.99] text-white text-[16px] font-semibold leading-[24px] whitespace-nowrap transition cursor-pointer"
            >
              Bắt đầu chơi
            </button>
          )}
        </main>
      )}

      {/* SCREEN 2: Active Match Grid (Centered incomplete last row) */}
      {phase === 'playing' && (
        <main className="flex-1 flex items-center justify-center px-[24px] sm:px-[64px] lg:px-[104px] py-3 sm:py-4 overflow-x-hidden">
          <div className={`w-full mx-auto flex flex-wrap justify-center ${gridColsClass} gap-[12px]`}>
            {tiles.map((tile) => {
              const isCleared = clearedIds.includes(tile.tileId);
              const isMatching = matchingIds.includes(tile.tileId);
              const isWrong = wrongIds.includes(tile.tileId);
              const isSelected = selectedIds.includes(tile.tileId);

              const textLen = (tile.text || '').length;
              const textSizeClass =
                textLen > 110
                  ? 'text-[17px] leading-[24px]'
                  : textLen > 65
                    ? 'text-[20px] leading-[28px]'
                    : 'text-[24px] leading-[33.6px]';

              let cardClasses =
                'border-2 border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-[#D5DBEF] shadow-[0_2px_8px_rgba(40,46,62,0.05)] hover:bg-[#F6F7FB] hover:border-[#D9DDE8] dark:hover:bg-[#2E3856]/60 transition-colors duration-150';

              if (isMatching) {
                cardClasses =
                  'bg-[#E8F9F1] dark:bg-[#133A2E] border-2 border-[#18AE79] text-[#18AE79] dark:text-[#34D399] animate-match-correct pointer-events-none';
              } else if (isWrong) {
                cardClasses =
                  'bg-[#FFF3F0] dark:bg-[#3F1F1B] border-2 border-[#FF725B] text-[#E04F33] dark:text-[#FF8A75] animate-match-shake';
              } else if (isSelected) {
                cardClasses =
                  'bg-[#EEF1FF] dark:bg-[#2B3068] border-2 border-[#4255FF] text-[#282E3E] dark:text-white transition-colors duration-150';
              }

              const hasImage = Boolean(tile.imageUrl);
              const hasText = Boolean(tile.text && tile.text.trim());
              const isImageOnly = hasImage && !hasText;
              const isImageWithText = hasImage && hasText;

              let overlayTintClass = '';
              if (isMatching) {
                overlayTintClass = 'bg-[#E8F9F1]/45 dark:bg-[#133A2E]/50';
              } else if (isWrong) {
                overlayTintClass = 'bg-[#FFF3F0]/45 dark:bg-[#3F1F1B]/50';
              } else if (isSelected) {
                overlayTintClass = 'bg-[#4255FF]/15 dark:bg-[#4255FF]/25';
              }

              return (
                <button
                  key={tile.tileId}
                  type="button"
                  disabled={isCleared || isMatching}
                  onClick={() => handleTileClick(tile)}
                  className={`${tileWidthClass} relative overflow-hidden h-[calc((100vh-136px)/3)] min-h-[124px] max-h-[167px] rounded-2xl ${
                    isImageOnly ? 'p-0' : 'p-2'
                  } flex flex-col items-center justify-center text-center text-[20px] leading-[28px] select-none ${cardClasses} ${
                    isCleared
                      ? 'invisible pointer-events-none'
                      : isMatching
                        ? ''
                        : 'cursor-pointer'
                  }`}
                >
                  {hasImage && (
                    <img
                      src={tile.imageUrl}
                      alt={isImageOnly ? 'Hình ảnh thẻ' : ''}
                      className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none ${
                        isImageWithText ? 'opacity-30' : ''
                      }`}
                    />
                  )}
                  {isImageWithText && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-white/55 dark:bg-[#202140]/65 pointer-events-none"
                    />
                  )}
                  {isImageWithText && overlayTintClass && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 pointer-events-none ${overlayTintClass}`}
                    />
                  )}
                  {hasText && (
                    <span
                      style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                      className={`relative z-10 w-full ${textSizeClass} font-normal tracking-normal text-center line-clamp-4 break-words`}
                    >
                      {tile.text}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </main>
      )}

      {/* SCREEN 3: Result & Top 10 Leaderboard (Matches Screenshot 4) */}
      {phase === 'finished' && friends.isFriendsMode && (
        <StudyFriendsSummary
          friends={friends}
          modeKey="match"
          setTitle={setDetail?.title || ''}
          cards={setDetail?.cards || []}
          yourTimeMs={elapsedMs + penaltyMs}
          yourMissedCardIds={Array.from(new Set(wrongCardIdsRef.current))}
          onStudyAgain={() => handleStartGame()}
          onClose={() => navigate(backToDetailUrl)}
        />
      )}
      {phase === 'finished' && !friends.isFriendsMode && (
        <>
          <ConfettiCelebration burstKey={confettiBurstKey} />

          <main className="flex-1 bg-[#F6F7FB] dark:bg-[#0A082D] pb-28">
            <div className="max-w-[740px] mx-auto px-4 sm:px-6 pt-[21px] sm:pt-[37px]">
              {/* Hero Title horizontally aligned with larger Party Popper */}
              <div className="flex items-center justify-between gap-6">
                <h1 className="max-w-[440px] text-[22px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white leading-tight tracking-tight">
                  {leaderboard?.entries?.[0]?.currentUser
                    ? 'Chúc mừng! Bạn đã giành hạng nhất.'
                    : 'Làm tốt lắm! Bạn có thể ghép nhanh hơn nữa không?'}
                </h1>

                <PartyPopperSvg className="w-32 h-32 sm:w-[152px] sm:h-[152px]" />
              </div>

              <p className="-mt-[4px] text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
                Hãy thử vượt qua thời gian tốt nhất của bạn là{' '}
                <span className="font-bold text-[#475069] dark:text-white">{bestTimeSeconds} giây</span>.
              </p>

              {/* Leaderboard Section */}
              <div className="mt-[30px] flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">Top 10</h2>

                <button
                  type="button"
                  onClick={handleShareScore}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#4255FF] hover:text-[#3545E0] dark:text-[#8E9BFF] cursor-pointer"
                >
                  <Share className="w-4 h-4" />
                  <span>Chia sẻ điểm số</span>
                </button>
              </div>

              <div className="mt-3.5 space-y-2.5">
                {submittingScore ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-14 rounded-xl bg-[#ECEFF5] dark:bg-[#202140] animate-pulse"
                    />
                  ))
                ) : leaderboard?.entries && leaderboard.entries.length > 0 ? (
                  leaderboard.entries.map((entry) => {
                    const name = entry.displayName || entry.username;
                    const initial = (name || 'U').charAt(0).toUpperCase();
                    return (
                      <div
                        key={`${entry.userId}-${entry.rank}`}
                        className={`rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 transition ${
                          entry.currentUser
                            ? 'bg-white dark:bg-[#202140] border-2 border-[#FF4D94]'
                            : 'bg-[#EFF1F6] dark:bg-[#202140] border border-[#E2E6F0] dark:border-[#2E3856]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <RankBadge rank={entry.rank} />
                          {entry.avatarUrl ? (
                            <img
                              src={entry.avatarUrl}
                              alt={name}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#EDEFF4]"
                            />
                          ) : (
                            <span className="w-8 h-8 rounded-full bg-[#E0E4FF] dark:bg-[#2E3856] text-[#4255FF] dark:text-[#A8B1D1] text-xs font-extrabold flex items-center justify-center shrink-0">
                              {initial}
                            </span>
                          )}
                          <span className="text-[14.5px] font-bold text-[#282E3E] dark:text-white truncate">
                            {name}
                          </span>
                        </div>

                        <span className="text-[14.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] tabular-nums shrink-0">
                          {(entry.timeMs / 1000).toFixed(1)} giây
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-xl border border-[#E2E6F0] dark:border-[#2E3856] bg-[#EFF1F6] dark:bg-[#202140] p-6 text-center text-sm text-[#586380] dark:text-[#A8B1D1]">
                    {leaderboardError
                      ? leaderboardError
                      : isAuthenticated
                        ? 'Chưa có dữ liệu bảng xếp hạng cho bộ thẻ này.'
                        : 'Đăng nhập để lưu kỷ lục của bạn lên Bảng xếp hạng Top 10!'}
                  </div>
                )}
              </div>
            </div>
          </main>

          {/* Bottom Action Pills with Slide-Up Entrance */}
          <div className="animate-footer-slide-up fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0A082D]/95 backdrop-blur-sm border-t border-[#EDEFF4] dark:border-[#2E3856] py-4 px-4">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleStartGame()}
                className="h-12 px-7 rounded-full bg-[#EDEFFF] hover:bg-[#DFE3FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] text-[14.5px] font-bold inline-flex items-center gap-2.5 transition cursor-pointer"
              >
                <MatchButtonIcon className="w-5 h-5" />
                <span>Chơi lại</span>
              </button>

              <button
                type="button"
                onClick={() => navigate(buildModeUrl('learn'))}
                className="h-12 px-7 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14.5px] font-bold inline-flex items-center gap-2.5 shadow-sm transition cursor-pointer"
              >
                <LearnButtonIcon className="w-5 h-5" />
                <span>Luyện tập với câu hỏi</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Spell-style Circular Green Progress Ring + Checkmark on Completion */}
      {showCompleteRing && (
        <div
          key={completeRingKey}
          className="fixed inset-0 z-40 bg-[#0A092D]/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none"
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
              Hoàn thành!
            </span>
          </div>
        </div>
      )}

      {/* Options Pop-up Modal (Top 80px + standard Quizlet drop-in animation) */}
      {optionsOpen && (
        <div
          className="quizlet-popup-backdrop fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-start justify-center pt-[80px] px-4 pb-4"
          onClick={() => setOptionsOpen(false)}
        >
          <div
            className="quizlet-popup-drop-in font-hurme relative max-w-[640px] w-full rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] px-8 pt-12 pb-12 shadow-[0_24px_60px_rgba(10,8,45,0.28)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOptionsOpen(false)}
              aria-label="Đóng tùy chọn"
              className="absolute top-5 right-6 w-10 h-10 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <MatchCloseIcon className="w-6 h-6" />
            </button>

            <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-left tracking-normal">
              Tùy chọn
            </h2>

            <div className="mt-8 flex items-center justify-between gap-4">
              <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white text-left">
                Chỉ học thuật ngữ có gắn sao
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={starredOnly}
                disabled={!hasEnoughStarred}
                onClick={handleToggleStarredOnly}
                className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 focus:outline-none disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                  starredOnly
                    ? 'bg-[#C8CEFF] dark:bg-[#3A466B]'
                    : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
                }`}
              >
                <span
                  className={`pointer-events-none w-[22px] h-[22px] rounded-full transition-all duration-200 ${
                    starredOnly
                      ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
                      : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
          {toast.message}
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Ghép thẻ"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />
    </div>
  );
}
