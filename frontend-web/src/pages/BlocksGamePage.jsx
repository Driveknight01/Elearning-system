import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crown,
  HelpCircle,
  RotateCcw,
  Settings,
  Share,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import flashcardApi from '../api/flashcardApi';
import gamesApi from '../api/gamesApi';
import blocksStepPlaceArt from '../assets/blocks-step-place.png';
import blocksStepPiecesArt from '../assets/blocks-step-pieces.jpg';
import blocksStepScoreArt from '../assets/blocks-step-score.jpg';
import iconOptionsGear from '../assets/modes/icon-options-gear.jpg';
import StudyModeDropdown from '../components/study/StudyModeDropdown';
import {
  StudyFriendsHeaderButton,
  StudyFriendsOverlay,
  StudyFriendsSummary,
  useStudyFriends,
} from '../components/study/StudyFriendsOverlay';
import { useAuthStore } from '../store/useAuthStore';
import { parseCardMedia } from '../utils/cardMediaHelper';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import {
  playBlocksCorrectSound,
  playBlocksLineClearSound,
  playBlocksNoMoreMovesSound,
  playBlocksPickupSound,
  playBlocksPlaceSound,
  playBlocksWrongSound,
  playMatchVictorySound,
  unlockAudio,
} from '../utils/soundEffects';

const GRID_SIZE = 8;

const BLOCK_COLORS = [
  {
    id: 'indigo',
    flat: '#5C67F6',
    bg: 'linear-gradient(135deg, #989DF6 0%, #8488F1 28%, #7476EB 52%, #6060E3 76%, #4744D9 100%)',
    glow: 'radial-gradient(ellipse 46% 42% at 15% 15%, rgba(235, 238, 255, 0.92) 0%, rgba(204, 210, 254, 0.65) 34%, rgba(181, 187, 251, 0) 76%)',
    borderTop: '#7D80EE',
    borderBottom: '#4A47D9',
    bevelDark: 'rgba(56, 52, 196, 0.45)',
  },
  {
    id: 'green',
    flat: '#1DB974',
    bg: 'linear-gradient(135deg, #6CE39A 0%, #55D987 28%, #48C578 52%, #36AB64 76%, #208545 100%)',
    glow: 'radial-gradient(ellipse 46% 42% at 15% 15%, rgba(210, 255, 224, 0.92) 0%, rgba(171, 251, 190, 0.68) 34%, rgba(164, 251, 185, 0) 76%)',
    borderTop: '#41BA71',
    borderBottom: '#208545',
    bevelDark: 'rgba(20, 110, 56, 0.48)',
  },
  {
    id: 'cyan',
    flat: '#0095D9',
    bg: 'linear-gradient(135deg, #9BE6FF 0%, #7FDBFC 28%, #47D0FB 52%, #2ABBEA 76%, #139CD1 100%)',
    glow: 'radial-gradient(ellipse 46% 42% at 15% 15%, rgba(232, 252, 255, 0.94) 0%, rgba(207, 247, 255, 0.7) 34%, rgba(199, 243, 255, 0) 76%)',
    borderTop: '#3AC7F4',
    borderBottom: '#139CD1',
    bevelDark: 'rgba(12, 126, 176, 0.45)',
  },
  {
    id: 'red',
    flat: '#F43F5E',
    bg: 'linear-gradient(135deg, #FF8E7B 0%, #FF745F 28%, #FE594A 52%, #F52921 76%, #DB1616 100%)',
    glow: 'radial-gradient(ellipse 46% 42% at 15% 15%, rgba(255, 224, 210, 0.92) 0%, rgba(255, 188, 162, 0.68) 34%, rgba(255, 180, 155, 0) 76%)',
    borderTop: '#F84539',
    borderBottom: '#CF1414',
    bevelDark: 'rgba(182, 16, 16, 0.48)',
  },
  {
    id: 'pink',
    flat: '#EC38BC',
    bg: 'linear-gradient(135deg, #FDC0F3 0%, #FCA9ED 28%, #F97EED 52%, #ED32E8 76%, #C00EC3 100%)',
    glow: 'radial-gradient(ellipse 48% 44% at 16% 16%, rgba(255, 242, 250, 0.94) 0%, rgba(255, 220, 242, 0.72) 36%, rgba(255, 201, 236, 0) 78%)',
    borderTop: '#DF29DD',
    borderBottom: '#BA0DBD',
    bevelDark: 'rgba(158, 12, 162, 0.45)',
  },
];

// Classic Quizlet Q-Blocks polyomino shapes (normalized [r, c] offsets)
const POLYOMINO_SHAPES = [
  [[0, 0]], // 1x1
  [[0, 0], [0, 1]], // 1x2
  [[0, 0], [1, 0]], // 2x1
  [[0, 0], [0, 1], [0, 2]], // 1x3
  [[0, 0], [1, 0], [2, 0]], // 3x1
  [[0, 0], [0, 1], [0, 2], [0, 3]], // 1x4
  [[0, 0], [1, 0], [2, 0], [3, 0]], // 4x1
  [[0, 0], [0, 1], [1, 0], [1, 1]], // 2x2
  [[0, 0], [1, 0], [1, 1]], // small L
  [[0, 1], [1, 0], [1, 1]], // small J
  [[0, 0], [0, 1], [1, 0]], // small L flipped
  [[0, 0], [0, 1], [1, 1]], // small J flipped
  [[0, 0], [1, 0], [2, 0], [2, 1]], // L
  [[0, 1], [1, 1], [2, 1], [2, 0]], // J
  [[0, 0], [0, 1], [0, 2], [1, 1]], // T
  [[0, 1], [1, 0], [1, 1], [1, 2]], // T up
  [[0, 0], [0, 1], [1, 1], [1, 2]], // Z
  [[0, 1], [0, 2], [1, 0], [1, 1]], // S
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], // 2x3
  [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], // 3x3
];

const HOW_TO_PLAY_STEPS = [
  {
    title: 'Place your pieces',
    body: 'Drag pieces to any open spot on the grid. Complete a row or column to clear it and earn points.',
    image: blocksStepPlaceArt,
    bg: 'bg-[#F5D0FE]',
  },
  {
    title: 'Run out of pieces?',
    body: 'Answer a question correctly to get more.',
    image: blocksStepPiecesArt,
    bg: 'bg-[#D1FAE5]',
  },
  {
    title: 'Beat your high score',
    body: 'Keep playing to earn points until you can’t place any more pieces.',
    image: blocksStepScoreArt,
    bg: 'bg-[#4338CA]',
  },
];

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getShapeBounds(cells) {
  let maxR = 0;
  let maxC = 0;
  cells.forEach(([r, c]) => {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  });
  return { rows: maxR + 1, cols: maxC + 1 };
}

function canPlacePiece(grid, cells, startR, startC) {
  for (let i = 0; i < cells.length; i += 1) {
    const r = startR + cells[i][0];
    const c = startC + cells[i][1];
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
    if (grid[r][c] !== null) return false;
  }
  return true;
}

function canPieceFitAnywhere(grid, cells) {
  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      if (canPlacePiece(grid, cells, r, c)) return true;
    }
  }
  return false;
}

function generateThreePieces(grid) {
  const pieces = [];
  const shuffledColors = shuffleArray(BLOCK_COLORS);
  for (let i = 0; i < 3; i += 1) {
    // Bias toward placeable shapes on first piece so player is rarely soft-locked immediately
    let shape = POLYOMINO_SHAPES[Math.floor(Math.random() * POLYOMINO_SHAPES.length)];
    if (i === 0 && grid && !canPieceFitAnywhere(grid, shape)) {
      const fitting = POLYOMINO_SHAPES.filter((s) => canPieceFitAnywhere(grid, s));
      if (fitting.length > 0) {
        shape = fitting[Math.floor(Math.random() * fitting.length)];
      }
    }
    const color = shuffledColors[i % shuffledColors.length];
    const bounds = getShapeBounds(shape);
    pieces.push({
      uid: `p-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      cells: shape,
      color,
      rows: bounds.rows,
      cols: bounds.cols,
    });
  }
  return pieces;
}

function BlocksTrophyIcon({ className = 'w-5 h-5' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M7.25 4.25h9.5v5.1a4.75 4.75 0 0 1-9.5 0v-5.1Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M7.25 6.2H5.2a1.7 1.7 0 0 0-1.7 1.7v.6c0 1.9 1.55 3.45 3.45 3.45h.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.75 6.2h2.05a1.7 1.7 0 0 1 1.7 1.7v.6c0 1.9-1.55 3.45-3.45 3.45h-.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 14.1v5.35M7.5 19.75h9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BlocksLogoSvg({ className = 'w-14 h-14' }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="6" y="6" width="16" height="16" rx="4" fill="#4255FF" />
      <rect x="24" y="6" width="16" height="16" rx="4" fill="#67E8F9" />
      <rect x="6" y="24" width="16" height="16" rx="4" fill="#4255FF" />
      <rect x="24" y="24" width="16" height="16" rx="4" fill="#38BDF8" />
      <rect x="42" y="24" width="16" height="16" rx="4" fill="#38BDF8" />
      <rect x="6" y="42" width="16" height="16" rx="4" fill="#4255FF" />
      <rect x="24" y="42" width="16" height="16" rx="4" fill="#4255FF" />
      <rect x="42" y="42" width="16" height="16" rx="4" fill="#4255FF" />
    </svg>
  );
}

function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 cursor-pointer focus:outline-none ${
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

function GlossyBlockTile({ color, sizePx, flat = false, className = '' }) {
  if (flat) {
    const radiusCls = sizePx && sizePx >= 42 ? 'rounded-[7px]' : 'rounded-[5px]';
    return (
      <div
        style={{
          width: sizePx ? `${sizePx}px` : '100%',
          height: sizePx ? `${sizePx}px` : '100%',
          backgroundColor: color.flat,
        }}
        className={`${radiusCls} ${className}`}
      />
    );
  }
  return (
    <div
      style={{
        width: sizePx ? `${sizePx}px` : '100%',
        height: sizePx ? `${sizePx}px` : '100%',
        backgroundImage: `${color.glow}, ${color.bg}`,
        borderTop: `1.5px solid ${color.borderTop}`,
        borderLeft: `1.5px solid ${color.borderTop}`,
        borderRight: `1.5px solid ${color.borderBottom}`,
        borderBottom: `1.5px solid ${color.borderBottom}`,
        boxShadow: `inset 0 0 2.5px ${color.bevelDark}, inset -2px -2px 4px ${color.bevelDark}`,
      }}
      className={`rounded-[7px] ${className}`}
    />
  );
}

function PiecePreview({ piece, tileSize = 30, gapPx = 2, flat = false, dimmed = false }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${piece.cols}, ${tileSize}px)`,
        gridTemplateRows: `repeat(${piece.rows}, ${tileSize}px)`,
        gap: `${gapPx}px`,
      }}
      className={dimmed ? 'opacity-35 grayscale-[35%]' : ''}
    >
      {Array.from({ length: piece.rows }).map((_, r) =>
        Array.from({ length: piece.cols }).map((__, c) => {
          const filled = piece.cells.some(([cr, cc]) => cr === r && cc === c);
          return (
            <div key={`${r}-${c}`} style={{ width: `${tileSize}px`, height: `${tileSize}px` }}>
              {filled && <GlossyBlockTile color={piece.color} sizePx={tileSize} flat={flat} />}
            </div>
          );
        })
      )}
    </div>
  );
}

function PartyPopperSvg({ className = 'w-20 h-20 sm:w-24 sm:h-24' }) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      className={`${className} animate-party-popper shrink-0`}
      aria-hidden="true"
    >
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

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span className="w-7 h-7 rounded-full bg-[#FEF3C7] text-[#D97706] font-extrabold text-xs flex items-center justify-center shrink-0">
        1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="w-7 h-7 rounded-full bg-[#E2E8F0] text-[#475569] font-extrabold text-xs flex items-center justify-center shrink-0">
        2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="w-7 h-7 rounded-full bg-[#FFEDD5] text-[#C2410C] font-extrabold text-xs flex items-center justify-center shrink-0">
        3
      </span>
    );
  }
  return (
    <span className="w-7 h-7 rounded-full bg-[#F1F5F9] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] font-bold text-xs flex items-center justify-center shrink-0">
      {rank}
    </span>
  );
}

export default function BlocksGamePage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { speak } = useTextToSpeech();

  const queryToken = searchParams.get('token') || '';
  const effectiveToken = shareToken || queryToken || undefined;

  const [setDetail, setSetDetail] = useState(null);
  const friends = useStudyFriends({
    setId: setDetail?.id || (id ? Number(id) : null),
    shareToken,
    queryToken,
    setTitle: setDetail?.title || '',
    cardCount: setDetail?.cards?.length || 0,
    modeKey: 'blocks',
    modeLabel: 'Khối hộp',
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const [phase, setPhase] = useState('ready'); // 'ready' | 'playing' | 'finished'
  const [options, setOptions] = useState({
    written: false,
    multipleChoice: true,
    answerPhotos: true,
    answerTerm: true,
    answerDef: true,
    requireOneAnswer: false,
    retypeCorrect: true,
    textToSpeech: false,
    soundEffects: true,
    disableAi: false,
  });

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [draftOptions, setDraftOptions] = useState(options);
  const [questionTypesOpen, setQuestionTypesOpen] = useState(true);
  const [answerWithOpen, setAnswerWithOpen] = useState(true);

  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [howToPlayStep, setHowToPlayStep] = useState(0);
  const howToScrollRef = useRef(null);

  // Active Blocks Gameplay State
  const [grid, setGrid] = useState(createEmptyGrid);
  const [pieces, setPieces] = useState([]);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [linesCleared, setLinesCleared] = useState(0);
  const [clearingCells, setClearingCells] = useState(new Set());
  const [cellScorePops, setCellScorePops] = useState([]); // [{ id, r, c, delayMs }]
  const [scorePop, setScorePop] = useState(null); // { id, amount, label }
  const [selectedPieceUid, setSelectedPieceUid] = useState(null);

  // Drag-and-drop State
  const [dragState, setDragState] = useState(null); // { piece, clientX, clientY, anchorR, anchorC }
  const [hoverPlacement, setHoverPlacement] = useState(null); // { r, c, valid }
  const gridRef = useRef(null);

  // Question Panel State (shown when tray is empty)
  const [currentQuestion, setCurrentQuestion] = useState(null); // { uid, type: 'multipleChoice'|'written', card, prompt, correctAnswer, choices, status, selectedIndex }
  const [writtenInput, setWrittenInput] = useState('');
  const writtenInputRef = useRef(null);
  const [questionSlidingOut, setQuestionSlidingOut] = useState(false);
  const [noMoreMoves, setNoMoreMoves] = useState(false);
  const questionQueueRef = useRef([]);
  const questionTypeBagRef = useRef([]);
  const startTimeRef = useRef(0);
  const scoreRef = useRef(0);
  const mistakesCountRef = useRef(0);
  const wrongCardIdsRef = useRef([]);
  const knownCardIdsRef = useRef([]);
  const pendingTimeoutsRef = useRef([]);

  // Result & Leaderboard
  const [leaderboard, setLeaderboard] = useState(null);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [submittingScore, setSubmittingScore] = useState(false);
  const [animatedResultProgress, setAnimatedResultProgress] = useState(0);
  const [expandedTermGroup, setExpandedTermGroup] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (phase !== 'finished') {
      setAnimatedResultProgress(0);
      setExpandedTermGroup(null);
      return undefined;
    }
    let rafId = 0;
    const startTs = performance.now();
    const duration = 900;
    const tick = (now) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setAnimatedResultProgress(eased);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase]);

  const showToast = useCallback((message) => {
    setToast(message);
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

  const storageKey = useMemo(() => {
    const key = setDetail?.id || shareToken || id;
    return key ? `smartflash_blocks_progress_${key}` : null;
  }, [setDetail?.id, shareToken, id]);

  const [hasSavedProgress, setHasSavedProgress] = useState(false);
  const saveDbTimeoutRef = useRef(null);

  useEffect(() => {
    let active = true;
    const checkSaved = async () => {
      if (!storageKey || friends.isFriendsMode) {
        if (active) setHasSavedProgress(false);
        return;
      }
      // Prefer DB progress when authenticated
      if (isAuthenticated && setDetail?.id) {
        try {
          const res = await gamesApi.getProgress(setDetail.id, 'BLOCKS');
          const saved = res?.data?.state;
          if (
            active &&
            saved &&
            Array.isArray(saved.grid) &&
            saved.grid.length === GRID_SIZE &&
            Array.isArray(saved.pieces)
          ) {
            try {
              window.localStorage.setItem(storageKey, JSON.stringify(saved));
            } catch {
              // ignore
            }
            setHasSavedProgress(true);
            return;
          }
          if (active && res && res.data === null) {
            try {
              window.localStorage.removeItem(storageKey);
            } catch {
              // ignore
            }
            setHasSavedProgress(false);
            return;
          }
        } catch {
          // fallback to localStorage below
        }
      }
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (!raw) {
          if (active) setHasSavedProgress(false);
          return;
        }
        const parsed = JSON.parse(raw);
        const valid =
          parsed &&
          Array.isArray(parsed.grid) &&
          parsed.grid.length === GRID_SIZE &&
          Array.isArray(parsed.pieces);
        if (active) setHasSavedProgress(Boolean(valid));
      } catch {
        if (active) setHasSavedProgress(false);
      }
    };
    checkSaved();
    return () => {
      active = false;
    };
  }, [storageKey, friends.isFriendsMode, isAuthenticated, setDetail?.id]);

  // Auto-save active game state to PostgreSQL (when authenticated) + localStorage fallback
  useEffect(() => {
    if (!storageKey || friends.isFriendsMode || phase !== 'playing') return undefined;
    const payload = {
      grid,
      pieces,
      score: scoreRef.current,
      bestScore: Math.max(bestScore, scoreRef.current),
      linesCleared,
      mistakesCount: mistakesCountRef.current,
      wrongCardIds: wrongCardIdsRef.current,
      knownCardIds: knownCardIdsRef.current,
      options,
      savedAt: Date.now(),
    };
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
      setHasSavedProgress(true);
    } catch {
      // ignore storage quota errors
    }

    if (isAuthenticated && setDetail?.id) {
      if (saveDbTimeoutRef.current) {
        window.clearTimeout(saveDbTimeoutRef.current);
      }
      saveDbTimeoutRef.current = window.setTimeout(() => {
        gamesApi
          .saveProgress({
            setId: setDetail.id,
            gameType: 'BLOCKS',
            state: payload,
          })
          .catch(() => {});
      }, 350);
    }
    return () => {
      if (saveDbTimeoutRef.current) {
        window.clearTimeout(saveDbTimeoutRef.current);
      }
    };
  }, [storageKey, friends.isFriendsMode, phase, grid, pieces, score, bestScore, linesCleared, options, isAuthenticated, setDetail?.id]);

  const buildModeUrl = useCallback(
    (subPath) => {
      if (shareToken) return `/sets/share/${encodeURIComponent(shareToken)}/${subPath}`;
      const base = `/sets/${setDetail?.id || id}/${subPath}`;
      return queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
    },
    [shareToken, setDetail?.id, id, queryToken]
  );

  const playableCards = useMemo(
    () =>
      (setDetail?.cards || []).filter(
        (c) => c.term && c.term.trim() && c.definition && c.definition.trim()
      ),
    [setDetail?.cards]
  );

  useEffect(() => {
    let active = true;
    const loadSet = async () => {
      setLoading(true);
      setErrorMessage('');
      try {
        const res = shareToken
          ? await flashcardApi.getSetByShareToken(shareToken)
          : await flashcardApi.getSetById(id, queryToken || undefined);
        if (!active) return;
        setSetDetail(res.data);

        // Pre-fetch best score for trophy display
        if (res.data?.id) {
          try {
            const lbRes = await gamesApi.getLeaderboard(res.data.id, {
              gameType: 'BLOCKS',
              limit: 10,
              shareToken: shareToken || queryToken || res.data.shareToken || undefined,
            });
            if (active && lbRes?.data?.entries?.[0]?.score) {
              setBestScore(lbRes.data.entries[0].score);
            }
          } catch {
            // ignore leaderboard pre-fetch errors
          }
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(err?.message || 'Không thể tải bộ thẻ để chơi Khối hộp.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSet();
    return () => {
      active = false;
      clearPendingTimeouts();
    };
  }, [id, shareToken, queryToken, clearPendingTimeouts]);

  useEffect(() => {
    if (howToPlayOpen && howToScrollRef.current) {
      howToScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [howToPlayOpen, howToPlayStep]);

  const triggerScorePop = useCallback((amount, label = '') => {
    const pid = Date.now() + Math.random();
    setScorePop({ id: pid, amount, label });
    const tid = window.setTimeout(() => {
      setScorePop((prev) => (prev?.id === pid ? null : prev));
    }, 900);
    pendingTimeoutsRef.current.push(tid);
  }, []);

  const buildNextQuestion = useCallback(
    (cardsPool, optsOverride = null) => {
      if (!cardsPool || cardsPool.length < 2) return null;
      const activeOpts = optsOverride || options;
      if (questionQueueRef.current.length === 0) {
        questionQueueRef.current = shuffleArray(cardsPool);
      }
      const targetCard = questionQueueRef.current.shift();
      const targetMedia = parseCardMedia(targetCard);
      // Determine prompt vs answer direction based on options
      const answerWithTerm =
        activeOpts.answerTerm && !activeOpts.answerDef
          ? true
          : !activeOpts.answerDef
            ? true
            : activeOpts.answerTerm && Math.random() < 0.5;
      const promptText = answerWithTerm ? targetMedia.defText : targetMedia.termText;
      const promptImageUrl = activeOpts.answerPhotos
        ? (answerWithTerm ? targetMedia.defImageUrl : targetMedia.termImageUrl) || null
        : null;
      const correctText = answerWithTerm ? targetMedia.termText : targetMedia.defText;
      // Never show images on answer choices when the question prompt itself already has an image
      const showChoiceImages = activeOpts.answerPhotos && !promptImageUrl;
      const correctImageUrl =
        showChoiceImages || !correctText.trim()
          ? (answerWithTerm ? targetMedia.termImageUrl : targetMedia.defImageUrl) || null
          : null;

      // Determine question type (written vs multipleChoice) from Options
      // When both are enabled, use a balanced 50/50 shuffled bag so every 2 questions contain 1 written & 1 multipleChoice
      let questionType;
      if (activeOpts.written && !activeOpts.multipleChoice) {
        questionType = 'written';
      } else if (!activeOpts.written && activeOpts.multipleChoice) {
        questionType = 'multipleChoice';
      } else {
        if (questionTypeBagRef.current.length === 0) {
          questionTypeBagRef.current = shuffleArray(['written', 'multipleChoice']);
        }
        questionType = questionTypeBagRef.current.shift();
      }

      // Written questions require a text answer to type; fall back to multipleChoice if answer is image-only
      if (questionType === 'written' && !correctText.trim()) {
        questionType = 'multipleChoice';
      }

      const candidateDistractors = cardsPool.filter((c) => c.id !== targetCard.id);
      const preferredDistractors = showChoiceImages
        ? candidateDistractors
        : candidateDistractors.filter((c) => {
            const m = parseCardMedia(c);
            const txt = answerWithTerm ? m.termText : m.defText;
            return Boolean(txt && txt.trim());
          });
      const distractorPool =
        preferredDistractors.length >= Math.min(3, candidateDistractors.length)
          ? preferredDistractors
          : candidateDistractors;

      const distractors = shuffleArray(distractorPool)
        .slice(0, Math.min(3, distractorPool.length))
        .map((c) => {
          const m = parseCardMedia(c);
          const txt = answerWithTerm ? m.termText : m.defText;
          return {
            cardId: c.id,
            text: txt,
            imageUrl:
              showChoiceImages || !txt.trim()
                ? (answerWithTerm ? m.termImageUrl : m.defImageUrl) || null
                : null,
            isCorrect: false,
          };
        });

      const choices = shuffleArray([
        {
          cardId: targetCard.id,
          text: correctText,
          imageUrl: correctImageUrl,
          isCorrect: true,
        },
        ...distractors,
      ]);

      return {
        uid: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: questionType,
        card: targetCard,
        prompt: promptText,
        correctAnswer: correctText,
        promptLang: answerWithTerm ? setDetail?.defLang : setDetail?.termLang,
        imageUrl: promptImageUrl,
        choices,
        status: 'idle',
        selectedIndex: null,
      };
    },
    [options, setDetail?.defLang, setDetail?.termLang]
  );

  // Auto-focus & reset input whenever a new Written question appears
  useEffect(() => {
    if (currentQuestion?.type === 'written' && currentQuestion.status === 'idle') {
      setWrittenInput('');
      const focusTid = window.setTimeout(() => {
        writtenInputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(focusTid);
    }
    return undefined;
  }, [currentQuestion?.uid, currentQuestion?.type, currentQuestion?.status]);

  const finishBlocksGame = useCallback(async () => {
    clearPendingTimeouts();
    setDragState(null);
    setHoverPlacement(null);
    if (storageKey && !friends.isFriendsMode) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      if (isAuthenticated && setDetail?.id) {
        gamesApi.deleteProgress(setDetail.id, 'BLOCKS').catch(() => {});
      }
      setHasSavedProgress(false);
    }
    setPhase('finished');

    if (options.soundEffects) {
      unlockAudio();
      playMatchVictorySound();
    }

    if (!setDetail?.id) return;
    setSubmittingScore(true);
    setLeaderboardError('');
    const tokenForSubCalls = effectiveToken || setDetail?.shareToken || undefined;
    const distinctWrong = Array.from(new Set(wrongCardIdsRef.current));
    const elapsedMs = Math.max(1000, Date.now() - (startTimeRef.current || Date.now()));
    if (friends.isFriendsMode) {
      friends.reportProgress({
        progressPct: 100,
        status: 'completed',
        score: scoreRef.current,
        timeMs: elapsedMs,
        missedCardIds: distinctWrong,
        knownCardIds: Array.from(new Set(knownCardIdsRef.current)),
      });
    }

    try {
      if (isAuthenticated) {
        await gamesApi.submitScore({
          setId: setDetail.id,
          gameType: 'BLOCKS',
          score: scoreRef.current,
          timeMs: elapsedMs,
          mistakesCount: mistakesCountRef.current,
          wrongCardIds: distinctWrong,
          shareToken: tokenForSubCalls,
        });
      }
    } catch (err) {
      setLeaderboardError(err?.message || 'Không thể lưu điểm lên máy chủ.');
    }

    try {
      const lbRes = await gamesApi.getLeaderboard(setDetail.id, {
        gameType: 'BLOCKS',
        limit: 10,
        shareToken: tokenForSubCalls,
      });
      setLeaderboard(lbRes?.data || null);
      if (lbRes?.data?.entries?.[0]?.score) {
        setBestScore((prev) => Math.max(prev, lbRes.data.entries[0].score));
      }
    } catch (err) {
      setLeaderboardError((prev) => prev || err?.message || 'Không thể tải bảng xếp hạng.');
    } finally {
      setSubmittingScore(false);
    }
  }, [clearPendingTimeouts, options.soundEffects, setDetail?.id, setDetail?.shareToken, effectiveToken, isAuthenticated]);

  const triggerNoMoreMoves = useCallback(() => {
    setDragState(null);
    setHoverPlacement(null);
    setNoMoreMoves(true);
    if (options.soundEffects) {
      playBlocksNoMoreMovesSound();
    }
    const overTimer = window.setTimeout(() => {
      setNoMoreMoves(false);
      finishBlocksGame();
    }, 3000);
    pendingTimeoutsRef.current.push(overTimer);
  }, [finishBlocksGame, options.soundEffects]);

  const handleStartBlocks = useCallback((forceFresh = false) => {
    if (playableCards.length < 2) {
      showToast('Bộ thẻ cần ít nhất 2 thẻ để chơi Khối hộp.');
      return;
    }
    unlockAudio();
    clearPendingTimeouts();

    if (!forceFresh && storageKey && !friends.isFriendsMode) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        if (raw) {
          const saved = JSON.parse(raw);
          if (
            saved &&
            Array.isArray(saved.grid) &&
            saved.grid.length === GRID_SIZE &&
            Array.isArray(saved.pieces)
          ) {
            const restoredGrid = saved.grid;
            const restoredPieces =
              saved.pieces.length > 0 ? saved.pieces : generateThreePieces(restoredGrid);
            const restoredScore = Number(saved.score) || 0;
            const restoredBest = Math.max(restoredScore, Number(saved.bestScore) || 0);
            const restoredOpts = saved.options ? { ...options, ...saved.options } : options;

            scoreRef.current = restoredScore;
            mistakesCountRef.current = Number(saved.mistakesCount) || 0;
            wrongCardIdsRef.current = Array.isArray(saved.wrongCardIds) ? saved.wrongCardIds : [];
            knownCardIdsRef.current = Array.isArray(saved.knownCardIds) ? saved.knownCardIds : [];
            questionQueueRef.current = shuffleArray(playableCards);
            questionTypeBagRef.current = [];
            startTimeRef.current = Date.now();

            setOptions(restoredOpts);
            setGrid(restoredGrid);
            setPieces(restoredPieces);
            setScore(restoredScore);
            setBestScore((prev) => Math.max(prev, restoredBest));
            setLinesCleared(Number(saved.linesCleared) || 0);
            setClearingCells(new Set());
            setCellScorePops([]);
            setScorePop(null);
            setSelectedPieceUid(null);
            setDragState(null);
            setHoverPlacement(null);
            setCurrentQuestion(saved.pieces.length === 0 ? buildNextQuestion(playableCards, restoredOpts) : null);
            setQuestionSlidingOut(false);
            setNoMoreMoves(false);
            setLeaderboard(null);
            setLeaderboardError('');
            setPhase('playing');
            return;
          }
        }
      } catch {
        // fallback to fresh game
      }
    }

    if (storageKey && !friends.isFriendsMode) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      if (isAuthenticated && setDetail?.id) {
        gamesApi.deleteProgress(setDetail.id, 'BLOCKS').catch(() => {});
      }
      setHasSavedProgress(false);
    }

    const freshGrid = createEmptyGrid();
    const initialPieces = generateThreePieces(freshGrid);

    scoreRef.current = 0;
    mistakesCountRef.current = 0;
    wrongCardIdsRef.current = [];
    knownCardIdsRef.current = [];
    questionQueueRef.current = shuffleArray(playableCards);
    questionTypeBagRef.current = [];
    startTimeRef.current = Date.now();

    setGrid(freshGrid);
    setPieces(initialPieces);
    setScore(0);
    setLinesCleared(0);
    setClearingCells(new Set());
    setCellScorePops([]);
    setScorePop(null);
    setSelectedPieceUid(null);
    setDragState(null);
    setHoverPlacement(null);
    setCurrentQuestion(null);
    setQuestionSlidingOut(false);
    setNoMoreMoves(false);
    setLeaderboard(null);
    setLeaderboardError('');
    setPhase('playing');
  }, [playableCards, clearPendingTimeouts, showToast, storageKey, friends.isFriendsMode, options, buildNextQuestion]);

  const commitPiecePlacement = useCallback(
    (piece, startR, startC) => {
      if (!canPlacePiece(grid, piece.cells, startR, startC)) return false;

      const nextGrid = grid.map((row) => [...row]);
      piece.cells.forEach(([dr, dc]) => {
        nextGrid[startR + dr][startC + dc] = piece.color;
      });

      // Check completed rows & columns
      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < GRID_SIZE; r += 1) {
        if (nextGrid[r].every((cell) => cell !== null)) fullRows.push(r);
      }
      for (let c = 0; c < GRID_SIZE; c += 1) {
        let allFilled = true;
        for (let r = 0; r < GRID_SIZE; r += 1) {
          if (nextGrid[r][c] === null) {
            allFilled = false;
            break;
          }
        }
        if (allFilled) fullCols.push(c);
      }

      const clearedLinesCount = fullRows.length + fullCols.length;
      const squarePoints = piece.cells.length * 10;
      const linePoints = clearedLinesCount * 80;
      const gained = squarePoints + linePoints;

      const nextScore = scoreRef.current + gained;
      scoreRef.current = nextScore;
      setScore(nextScore);
      setBestScore((prev) => Math.max(prev, nextScore));

      const remainingPieces = pieces.filter((p) => p.uid !== piece.uid);
      setSelectedPieceUid(null);

      if (clearedLinesCount > 0) {
        setLinesCleared((prev) => prev + clearedLinesCount);
        triggerScorePop(gained, clearedLinesCount > 1 ? `Combo ×${clearedLinesCount}!` : '');

        const clearingSet = new Set();
        const orderedClearedCells = [];
        fullRows.forEach((r) => {
          for (let c = 0; c < GRID_SIZE; c += 1) {
            const k = `${r}-${c}`;
            if (!clearingSet.has(k)) {
              clearingSet.add(k);
              orderedClearedCells.push({ r, c });
            }
          }
        });
        fullCols.forEach((c) => {
          for (let r = 0; r < GRID_SIZE; r += 1) {
            const k = `${r}-${c}`;
            if (!clearingSet.has(k)) {
              clearingSet.add(k);
              orderedClearedCells.push({ r, c });
            }
          }
        });

        if (options.soundEffects) {
          playBlocksPlaceSound();
          playBlocksLineClearSound(clearedLinesCount, orderedClearedCells.length);
        }

        const waveId = Date.now();
        const newPops = orderedClearedCells.map((cell, idx) => ({
          id: `${waveId}-${cell.r}-${cell.c}`,
          r: cell.r,
          c: cell.c,
          delayMs: idx * 90,
        }));
        const popIds = new Set(newPops.map((p) => p.id));
        setCellScorePops((prev) => [...prev, ...newPops]);
        const cleanPopTimer = window.setTimeout(() => {
          setCellScorePops((prev) => prev.filter((p) => !popIds.has(p.id)));
        }, 1350 + newPops.length * 90);
        pendingTimeoutsRef.current.push(cleanPopTimer);

        setGrid(nextGrid);
        setPieces(remainingPieces);
        setClearingCells(clearingSet);

        const clearTimer = window.setTimeout(() => {
          const cleanedGrid = nextGrid.map((row, r) =>
            row.map((cell, c) => (clearingSet.has(`${r}-${c}`) ? null : cell))
          );
          setGrid(cleanedGrid);
          setClearingCells(new Set());

          if (remainingPieces.length === 0) {
            setQuestionSlidingOut(false);
            setCurrentQuestion(buildNextQuestion(playableCards));
          } else {
            const anyFit = remainingPieces.some((p) => canPieceFitAnywhere(cleanedGrid, p.cells));
            if (!anyFit) {
              triggerNoMoreMoves();
            }
          }
        }, 420);
        pendingTimeoutsRef.current.push(clearTimer);
      } else {
        if (options.soundEffects) playBlocksPlaceSound();
        setGrid(nextGrid);
        setPieces(remainingPieces);

        if (remainingPieces.length === 0) {
          setQuestionSlidingOut(false);
          setCurrentQuestion(buildNextQuestion(playableCards));
        } else {
          const anyFit = remainingPieces.some((p) => canPieceFitAnywhere(nextGrid, p.cells));
          if (!anyFit) {
            triggerNoMoreMoves();
          }
        }
      }

      return true;
    },
    [grid, pieces, options.soundEffects, triggerScorePop, buildNextQuestion, playableCards, triggerNoMoreMoves]
  );

  // Compute grid cell from pointer position during drag
  const computeGridTarget = useCallback(
    (clientX, clientY, piece) => {
      if (!gridRef.current || !piece) return null;
      const rect = gridRef.current.getBoundingClientRect();
      if (
        clientX < rect.left - 32 ||
        clientX > rect.right + 32 ||
        clientY < rect.top - 32 ||
        clientY > rect.bottom + 32
      ) {
        return null;
      }
      const cellW = rect.width / GRID_SIZE;
      const cellH = rect.height / GRID_SIZE;
      // Center piece around cursor
      const rawC = Math.round((clientX - rect.left) / cellW - piece.cols / 2);
      const rawR = Math.round((clientY - rect.top) / cellH - piece.rows / 2);
      const clampedR = Math.max(0, Math.min(GRID_SIZE - piece.rows, rawR));
      const clampedC = Math.max(0, Math.min(GRID_SIZE - piece.cols, rawC));
      const valid = canPlacePiece(grid, piece.cells, clampedR, clampedC);
      return { r: clampedR, c: clampedC, valid };
    },
    [grid]
  );

  // Global pointer listeners while dragging a piece
  useEffect(() => {
    if (!dragState) return undefined;

    const handlePointerMove = (e) => {
      setDragState((prev) =>
        prev ? { ...prev, clientX: e.clientX, clientY: e.clientY } : null
      );
      setHoverPlacement(computeGridTarget(e.clientX, e.clientY, dragState.piece));
    };

    const handlePointerUp = (e) => {
      const target = computeGridTarget(e.clientX, e.clientY, dragState.piece);
      if (target && target.valid) {
        commitPiecePlacement(dragState.piece, target.r, target.c);
      }
      setDragState(null);
      setHoverPlacement(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState, computeGridTarget, commitPiecePlacement]);

  const handleQuestionCorrectSuccess = useCallback(
    (cardId) => {
      if (options.soundEffects) playBlocksCorrectSound();
      if (cardId) {
        knownCardIdsRef.current.push(cardId);
      }
      const nextScore = scoreRef.current + 100;
      scoreRef.current = nextScore;
      setScore(nextScore);
      setBestScore((prev) => Math.max(prev, nextScore));

      // Show green confirmation briefly, then smoothly slide entire question block down
      const slideTimer = window.setTimeout(() => {
        setQuestionSlidingOut(true);
      }, 420);
      pendingTimeoutsRef.current.push(slideTimer);

      const spawnTimer = window.setTimeout(() => {
        const newPieces = generateThreePieces(grid);
        setCurrentQuestion(null);
        setQuestionSlidingOut(false);
        setPieces(newPieces);

        const anyFit = newPieces.some((p) => canPieceFitAnywhere(grid, p.cells));
        if (!anyFit) {
          triggerNoMoreMoves();
        }
      }, 880);
      pendingTimeoutsRef.current.push(spawnTimer);
    },
    [grid, options.soundEffects, triggerScorePop, triggerNoMoreMoves]
  );

  // Handle Multiple Choice Answer in Question Panel
  const handleSelectChoice = (choiceIndex) => {
    if (!currentQuestion || currentQuestion.status !== 'idle') return;
    unlockAudio();
    const chosen = currentQuestion.choices[choiceIndex];

    if (chosen?.isCorrect) {
      setCurrentQuestion((prev) =>
        prev ? { ...prev, status: 'correct', selectedIndex: choiceIndex } : null
      );
      handleQuestionCorrectSuccess(currentQuestion.card?.id);
    } else {
      if (options.soundEffects) playBlocksWrongSound();
      mistakesCountRef.current += 1;
      if (currentQuestion.card?.id) {
        wrongCardIdsRef.current.push(currentQuestion.card.id);
      }
      setCurrentQuestion((prev) =>
        prev ? { ...prev, status: 'wrong', selectedIndex: choiceIndex } : null
      );

      const t = window.setTimeout(() => {
        setCurrentQuestion(buildNextQuestion(playableCards));
      }, 1150);
      pendingTimeoutsRef.current.push(t);
    }
  };

  // Handle Written Answer Submission (supports normal submission + retype-correct mode)
  const handleWrittenSubmit = (e) => {
    e?.preventDefault();
    if (!currentQuestion || currentQuestion.type !== 'written') return;
    if (currentQuestion.status !== 'idle' && !currentQuestion.retyping) {
      return;
    }
    unlockAudio();
    const normalize = (s) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const userNorm = normalize(writtenInput);
    const correctNorm = normalize(currentQuestion.correctAnswer);

    let isMatch = userNorm.length > 0 && userNorm === correctNorm;
    if (!isMatch && userNorm.length > 0 && options.requireOneAnswer) {
      const parts = (currentQuestion.correctAnswer || '')
        .split(/[,;/]+/)
        .map((p) => normalize(p))
        .filter(Boolean);
      isMatch = parts.includes(userNorm);
    }

    if (currentQuestion.retyping) {
      if (isMatch) {
        if (options.soundEffects) playBlocksCorrectSound();
        setCurrentQuestion((prev) =>
          prev ? { ...prev, status: 'correct', retyping: false } : null
        );
        const t = window.setTimeout(() => {
          setWrittenInput('');
          setCurrentQuestion(buildNextQuestion(playableCards));
        }, 700);
        pendingTimeoutsRef.current.push(t);
      } else {
        if (options.soundEffects) playBlocksWrongSound();
      }
      return;
    }

    if (isMatch) {
      setCurrentQuestion((prev) => (prev ? { ...prev, status: 'correct' } : null));
      handleQuestionCorrectSuccess(currentQuestion.card?.id);
    } else {
      if (options.soundEffects) playBlocksWrongSound();
      mistakesCountRef.current += 1;
      if (currentQuestion.card?.id) {
        wrongCardIdsRef.current.push(currentQuestion.card.id);
      }
      if (options.retypeCorrect) {
        setWrittenInput('');
        setCurrentQuestion((prev) =>
          prev ? { ...prev, status: 'wrong', retyping: true, dontKnow: false } : null
        );
        window.setTimeout(() => writtenInputRef.current?.focus(), 60);
      } else {
        setCurrentQuestion((prev) => (prev ? { ...prev, status: 'wrong' } : null));
        const t = window.setTimeout(() => {
          setCurrentQuestion(buildNextQuestion(playableCards));
        }, 1350);
        pendingTimeoutsRef.current.push(t);
      }
    }
  };

  const handleDontKnow = () => {
    if (!currentQuestion || currentQuestion.status !== 'idle') return;
    unlockAudio();
    if (options.soundEffects) playBlocksWrongSound();
    mistakesCountRef.current += 1;
    if (currentQuestion.card?.id) {
      wrongCardIdsRef.current.push(currentQuestion.card.id);
    }

    if (currentQuestion.type === 'written') {
      setWrittenInput('');
      if (options.retypeCorrect) {
        setCurrentQuestion((prev) =>
          prev ? { ...prev, status: 'wrong', retyping: true, dontKnow: true } : null
        );
        window.setTimeout(() => writtenInputRef.current?.focus(), 60);
      } else {
        setCurrentQuestion((prev) =>
          prev ? { ...prev, status: 'wrong', dontKnow: true, retyping: false } : null
        );
      }
      return;
    }

    // Multiple-choice "Không biết": show correct answer & wait for user to click "Tiếp tục"
    setCurrentQuestion((prev) =>
      prev ? { ...prev, status: 'wrong', selectedIndex: -1, dontKnow: true } : null
    );
  };

  const handleContinueAfterDontKnow = () => {
    if (!currentQuestion) return;
    setWrittenInput('');
    setCurrentQuestion(buildNextQuestion(playableCards));
  };

  const handleModeMenuNavigate = (item) => {
    if (item.key === 'blocks') return;
    if (
      item.key === 'flashcards' ||
      item.key === 'learn' ||
      item.key === 'test' ||
      item.key === 'match' ||
      item.key === 'blast' ||
      item.key === 'gems'
    ) {
      navigate(buildModeUrl(item.key));
      return;
    }
    showToast(`Chế độ "${item.label}" đang được phát triển ở ${item.phaseNote}.`);
  };

  const openOptionsModal = () => {
    setDraftOptions(options);
    setOptionsOpen(true);
  };

  const handleSaveOptions = () => {
    const normalized = { ...draftOptions };
    if (!normalized.written && !normalized.multipleChoice) {
      normalized.multipleChoice = true;
    }
    if (!normalized.answerTerm && !normalized.answerDef) {
      normalized.answerDef = true;
    }

    questionTypeBagRef.current = [];
    setOptions(normalized);
    setOptionsOpen(false);
    if (normalized.soundEffects) {
      unlockAudio();
    }

    // Immediately apply updated mode to any active question panel
    if (phase === 'playing' && currentQuestion && currentQuestion.status === 'idle') {
      setWrittenInput('');
      setQuestionSlidingOut(false);
      setCurrentQuestion(buildNextQuestion(playableCards, normalized));
    }

    const modeLabel =
      normalized.written && normalized.multipleChoice
        ? 'Tự luận & Trắc nghiệm (50/50)'
        : normalized.written
          ? 'Tự luận'
          : 'Trắc nghiệm';
    showToast(`Đã cập nhật chế độ: ${modeLabel}`);
  };

  const openHowToPlayModal = () => {
    setHowToPlayStep(0);
    setHowToPlayOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0A082D] flex flex-col">
        <div className="h-16 bg-white dark:bg-[#0A082D]" />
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
          <h2 className="text-xl font-extrabold text-[#282E3E] dark:text-white">
            Không thể mở Khối hộp
          </h2>
          <p className="mt-2 text-sm text-[#586380] dark:text-[#A8B1D1]">
            {errorMessage || 'Bộ thẻ không tồn tại.'}
          </p>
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

  const currentHowToStep = HOW_TO_PLAY_STEPS[howToPlayStep];
  const isLastHowToStep = howToPlayStep >= HOW_TO_PLAY_STEPS.length - 1;
  const formatLangLabel = (lang, fallback) => {
    const raw = (lang || '').trim().toLowerCase();
    if (!raw) return fallback;
    if (raw === 'en' || raw.startsWith('en-') || raw === 'english') return 'Tiếng Anh';
    if (raw === 'vi' || raw.startsWith('vi-') || raw === 'vietnamese') return 'Tiếng Việt';
    return lang;
  };
  const termLabel = formatLangLabel(setDetail.termLang, 'Tiếng Anh');
  const defLabel = formatLangLabel(setDetail.defLang, 'Tiếng Việt');

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-white flex flex-col relative overflow-x-hidden select-none">
      {/* Top Header */}
      <header className="relative z-30 bg-white dark:bg-[#0A082D] border-b border-[#EDEFF4] dark:border-[#2E3856]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center gap-3">
          <StudyModeDropdown currentMode="blocks" onSelectMode={handleModeMenuNavigate} />

          <div className="justify-self-center text-center min-w-0 w-full px-2">
            <div className="text-sm sm:text-[15px] font-bold text-[#282E3E] dark:text-white truncate max-w-[240px] sm:max-w-[420px] mx-auto">
              {setDetail.title}
            </div>
          </div>

          <div className="flex items-center justify-end justify-self-end gap-1.5 sm:gap-2">
            {phase === 'playing' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const nextOn = !options.soundEffects;
                    setOptions((prev) => ({ ...prev, soundEffects: nextOn }));
                    if (nextOn) {
                      unlockAudio();
                      playBlocksPickupSound();
                    }
                  }}
                  aria-label="Âm thanh"
                  className="p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                >
                  {options.soundEffects ? (
                    <Volume2 className="w-5 h-5" />
                  ) : (
                    <VolumeX className="w-5 h-5" />
                  )}
                </button>
                {!friends.isFriendsMode && (
                  <button
                    type="button"
                    onClick={openOptionsModal}
                    aria-label="Tùy chọn"
                    className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
                  >
                    <img
                      src={iconOptionsGear}
                      alt=""
                      className="w-6 h-6 object-contain mix-blend-multiply dark:mix-blend-normal dark:invert select-none pointer-events-none"
                    />
                  </button>
                )}
              </>
            )}

            {friends.isFriendsMode && (
              <StudyFriendsHeaderButton
                participants={friends.participants}
                identity={friends.identity}
                active={friends.sidebarOpen}
                onClick={() => friends.setSidebarOpen(true)}
              />
            )}

            <button
              type="button"
              onClick={() => navigate(backToDetailUrl)}
              aria-label="Đóng"
              className="p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* SCREEN 1: Pure-White Ready Screen (Exact specs from 13 reference images) */}
      {phase === 'ready' && (
        <main className="font-hurme flex-1 bg-white dark:bg-[#0A082D] relative flex flex-col items-center justify-start px-4 pt-[50px] pb-[50px] overflow-hidden">
          <div className="relative z-10 max-w-[500px] w-full flex flex-col items-center text-center">
            <div className="h-[88px] flex items-center justify-center mb-[39px]">
              <BlocksLogoSvg className="w-[80px] h-[80px]" />
            </div>

            <h1 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white mb-[16px] tracking-normal text-center">
              Chơi trò chơi Khối hộp
            </h1>

            <p className="font-hurme max-w-[500px] text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] mb-[48px] text-center">
              Trả lời đúng các câu hỏi để kiếm được các khối hình. Lấp đầy lưới trò chơi và kiếm điểm bằng cách hoàn thành các đường dọc và ngang.
            </p>

            <button
              type="button"
              onClick={() => handleStartBlocks(false)}
              className="font-hurme h-[48px] w-full rounded-full bg-[#4255FF] hover:bg-[#3545E0] active:scale-[0.99] text-white text-[16px] font-semibold leading-[19.2px] transition cursor-pointer"
            >
              {hasSavedProgress ? 'Tiếp tục' : 'Tiếp tục'}
            </button>

            <div className="mt-[16px] grid grid-cols-2 gap-[16px] w-full">
              <button
                type="button"
                onClick={openOptionsModal}
                className="font-hurme h-[48px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[16px] font-semibold leading-[19.2px] inline-flex items-center justify-center gap-[10px] transition cursor-pointer"
              >
                <img
                  src={iconOptionsGear}
                  alt=""
                  className="w-6 h-6 object-contain shrink-0 mix-blend-multiply dark:mix-blend-normal dark:invert select-none pointer-events-none"
                />
                <span>Tùy chọn</span>
              </button>

              <button
                type="button"
                onClick={openHowToPlayModal}
                className="font-hurme h-[48px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[16px] font-semibold leading-[19.2px] inline-flex items-center justify-center gap-[10px] transition cursor-pointer"
              >
                <HelpCircle className="w-6 h-6 shrink-0" strokeWidth={2} />
                <span>Cách chơi</span>
              </button>
            </div>
          </div>
        </main>
      )}

      {/* SCREEN 2: Quizlet-Style Blocks 8x8 Gameplay (Left: Pieces / Question, Right: 8x8 Grid flush next to left column) */}
      {phase === 'playing' && (
        <main className="font-hurme flex-1 bg-white dark:bg-[#0A082D] flex items-start justify-center px-4 sm:px-6 pt-0 pb-6">
          <div className="max-w-[820px] w-full grid grid-cols-1 md:grid-cols-[324px_1fr] gap-4 md:gap-0 items-start">
            {/* LEFT COLUMN: Piece Tray OR Question (324px wide, 24px right padding, whole-column scroll at far right when answers overflow) */}
            <div
              className={`flex flex-col w-full md:w-[324px] md:py-6 md:pr-6 md:pl-0 min-h-[430px] md:max-h-[calc(100vh-80px)] overflow-y-auto modal-soft-scrollbar ${
                pieces.length > 0 ? 'items-center justify-center' : 'items-stretch justify-start'
              }`}
            >
              {pieces.length > 0 ? (
                <div className="w-full flex flex-row md:flex-col items-center justify-center gap-[44px] py-4 md:pl-8 md:translate-x-[15px]">
                  {pieces.map((piece) => {
                    const fits = canPieceFitAnywhere(grid, piece.cells);
                    const isDraggingThis = dragState?.piece?.uid === piece.uid;
                    return (
                      <div
                        key={piece.uid}
                        onPointerDown={(e) => {
                          if (!fits || noMoreMoves) return;
                          e.preventDefault();
                          unlockAudio();
                          if (options.soundEffects) playBlocksPickupSound();
                          const gridRect = gridRef.current?.getBoundingClientRect();
                          const liveTileSize = gridRect
                            ? Math.round((gridRect.width - 8 - 21) / GRID_SIZE)
                            : 57;
                          setDragState({
                            piece,
                            clientX: e.clientX,
                            clientY: e.clientY,
                            tileSize: liveTileSize,
                          });
                        }}
                        className={`p-1 touch-none ${
                          !fits || noMoreMoves
                            ? 'cursor-not-allowed'
                            : isDraggingThis
                              ? 'opacity-0 cursor-grabbing'
                              : 'cursor-grab'
                        }`}
                      >
                        <PiecePreview piece={piece} tileSize={32} gapPx={2} flat dimmed={!fits} />
                      </div>
                    );
                  })}
                </div>
              ) : currentQuestion ? (
                <div
                  key={currentQuestion.uid || `${currentQuestion.card?.id}-${currentQuestion.prompt}`}
                  className={`font-hurme w-full flex flex-col pt-[25px] ${
                    questionSlidingOut
                      ? 'animate-blocks-question-out pointer-events-none'
                      : 'animate-blocks-question-in'
                  }`}
                >
                  {/* Prompt + Speaker: scrollbar at far right edge next to grid, speaker centered vertically, auto-shrinking font for long text */}
                  {(() => {
                    const hasPromptImg = Boolean(currentQuestion.imageUrl);
                    const hasPromptTxt = Boolean(currentQuestion.prompt && currentQuestion.prompt.trim());
                    const isImageOnlyPrompt = hasPromptImg && !hasPromptTxt;
                    const promptLen = (currentQuestion.prompt || '').length;
                    const promptSizeCls =
                      promptLen > 150
                        ? 'text-[16px] leading-[24px]'
                        : promptLen > 90
                          ? 'text-[18px] leading-[26px]'
                          : promptLen > 45
                            ? 'text-[20px] leading-[30px]'
                            : 'text-[24px] leading-[36px]';
                    return (
                      <div
                        className={`w-full max-h-[144px] overflow-y-auto modal-soft-scrollbar mb-[16px] ${
                          isImageOnlyPrompt ? 'leading-none' : 'pr-1.5'
                        }`}
                      >
                        <div
                          className={`flex items-center justify-center text-center ${
                            isImageOnlyPrompt ? 'leading-none' : 'gap-2 min-h-[36px]'
                          }`}
                        >
                          <div className="flex-1 min-w-0 leading-none">
                            {hasPromptImg && (
                              <img
                                src={currentQuestion.imageUrl}
                                alt=""
                                className={`block w-[87px] h-[64px] object-cover mx-auto pointer-events-none select-none ${
                                  hasPromptTxt ? 'mb-2.5' : ''
                                }`}
                              />
                            )}
                            {hasPromptTxt && (
                              <p
                                style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                                className={`${promptSizeCls} font-semibold text-[#282E3E] dark:text-white text-center break-words`}
                              >
                                {currentQuestion.prompt}
                              </p>
                            )}
                          </div>
                          {hasPromptTxt && (
                            <button
                              type="button"
                              onClick={() => speak(currentQuestion.prompt, currentQuestion.promptLang)}
                              aria-label="Đọc câu hỏi"
                              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] shrink-0 self-center cursor-pointer"
                            >
                              <Volume2 className="w-[18px] h-[18px]" strokeWidth={2} />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {currentQuestion.type === 'written' ? (
                    <form
                      onSubmit={(e) => {
                        if (currentQuestion.dontKnow && !currentQuestion.retyping) {
                          e.preventDefault();
                          handleContinueAfterDontKnow();
                          return;
                        }
                        handleWrittenSubmit(e);
                      }}
                      className="flex flex-col"
                    >
                      <div className="relative">
                        <input
                          ref={writtenInputRef}
                          type="text"
                          value={writtenInput}
                          disabled={currentQuestion.status !== 'idle' && !currentQuestion.retyping}
                          onChange={(e) => setWrittenInput(e.target.value)}
                          placeholder={
                            currentQuestion.retyping
                              ? 'Nhập lại câu trả lời đúng'
                              : currentQuestion.dontKnow
                                ? 'Không biết'
                                : 'Nhập câu trả lời của bạn'
                          }
                          style={{ fontFamily: "'Hurme Geometric Sans 2', sans-serif" }}
                          className={`font-hurme w-full min-h-[59px] p-[16px] pr-10 rounded-[8px] border-2 text-[16px] leading-[24px] font-semibold bg-white dark:bg-[#202140] text-[#2E3856] dark:text-white placeholder:text-[16px] placeholder:leading-[24px] placeholder:font-semibold placeholder-[#939BB4] outline-none transition-all ${
                            currentQuestion.status === 'correct'
                              ? 'border-[#0F8A5F]'
                              : currentQuestion.retyping
                                ? 'border-[#94A1FF] focus:border-[#94A1FF]'
                                : currentQuestion.status === 'wrong' && !currentQuestion.dontKnow
                                  ? 'border-[#D94A00]'
                                  : 'border-[#D9DDE8] focus:border-[#94A1FF] dark:border-[#394270] dark:focus:border-[#94A1FF]'
                          }`}
                        />
                        {currentQuestion.status === 'correct' && (
                          <span className="pointer-events-none absolute right-3.5 inset-y-0 flex items-center">
                            <Check
                              className="animate-check-draw-fade w-5 h-5 text-[#0F8A5F]"
                              strokeWidth={2.6}
                            />
                          </span>
                        )}
                        {currentQuestion.status === 'wrong' &&
                          !currentQuestion.dontKnow &&
                          !currentQuestion.retyping && (
                            <span className="pointer-events-none absolute right-3.5 inset-y-0 flex items-center">
                              <X
                                className="animate-check-draw-fade w-5 h-5 text-[#D94A00]"
                                strokeWidth={2.6}
                              />
                            </span>
                          )}
                      </div>

                      {(currentQuestion.status === 'wrong' || currentQuestion.retyping) && (
                        <p className="font-hurme mt-[16px] text-[16px] font-bold leading-[24px] text-[#12815A] dark:text-[#34D399] text-left break-words">
                          Câu trả lời đúng: {currentQuestion.correctAnswer}
                        </p>
                      )}

                      <div className="mt-[16px] flex items-center justify-end gap-2.5">
                        {currentQuestion.retyping ? (
                          <>
                            <button
                              type="button"
                              onClick={handleContinueAfterDontKnow}
                              className="font-hurme h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[14px] font-semibold transition cursor-pointer"
                            >
                              Bỏ qua
                            </button>
                            <button
                              type="submit"
                              className="font-hurme h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer"
                            >
                              Gửi
                            </button>
                          </>
                        ) : currentQuestion.dontKnow ? (
                          <button
                            type="button"
                            autoFocus
                            onClick={handleContinueAfterDontKnow}
                            className="font-hurme h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF]"
                          >
                            Thử lại
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={currentQuestion.status !== 'idle'}
                              onClick={handleDontKnow}
                              className="font-hurme h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[14px] font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              Không biết
                            </button>
                            <button
                              type="submit"
                              disabled={currentQuestion.status !== 'idle'}
                              className="font-hurme h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              Gửi
                            </button>
                          </>
                        )}
                      </div>
                    </form>
                  ) : (
                    <>
                      {/* 4 Stacked Multiple-Choice Option Buttons (Lucida Grande 16px/18.4px, border-2, border-only hover) */}
                      <div className="space-y-[16px]">
                        {currentQuestion.choices.map((choice, idx) => {
                          const isAnswered = currentQuestion.status !== 'idle';
                          const isSelected = currentQuestion.selectedIndex === idx;
                          const isWrongStatus = currentQuestion.status === 'wrong';
                          const hasImg = Boolean(choice.imageUrl);
                          const hasTxt = Boolean(choice.text && choice.text.trim());

                          let btnCls =
                            'bg-white dark:bg-[#202140] border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#939BB4] dark:hover:border-[#6C7BFF] text-[#2E3856] dark:text-white';
                          let rightIcon = null;

                          if (isAnswered) {
                            if (choice.isCorrect) {
                              btnCls = isWrongStatus
                                ? 'bg-white dark:bg-[#202140] border-[#0F8A5F] border-dashed text-[#2E3856] dark:text-white'
                                : 'bg-white dark:bg-[#202140] border-[#0F8A5F] text-[#2E3856] dark:text-white';
                              rightIcon = (
                                <span className="pointer-events-none absolute right-4 inset-y-0 flex items-center">
                                  <Check
                                    className="animate-check-draw-fade w-5 h-5 text-[#0F8A5F]"
                                    strokeWidth={2.6}
                                  />
                                </span>
                              );
                            } else if (isSelected) {
                              btnCls =
                                'bg-white dark:bg-[#202140] border-[#D94A00] text-[#2E3856] dark:text-white';
                              rightIcon = (
                                <span className="pointer-events-none absolute right-4 inset-y-0 flex items-center">
                                  <X
                                    className="animate-check-draw-fade w-5 h-5 text-[#D94A00]"
                                    strokeWidth={2.6}
                                  />
                                </span>
                              );
                            } else {
                              btnCls =
                                'bg-white dark:bg-[#202140] border-[#EDEFF4] dark:border-[#2E3856] text-[#939BB4]';
                            }
                          }

                          return (
                            <button
                              key={`${choice.cardId}-${idx}`}
                              type="button"
                              disabled={isAnswered}
                              onClick={() => handleSelectChoice(idx)}
                              className={`relative w-full rounded-[8px] border-2 flex flex-col items-center justify-center text-center transition cursor-pointer ${
                                hasImg && hasTxt
                                  ? 'pt-[16px] pb-[24px] px-[40px] gap-[31px]'
                                  : hasImg
                                    ? 'pt-[16px] pb-[23px] px-[40px]'
                                    : 'px-[42px] py-[26px]'
                              } ${btnCls}`}
                            >
                              {hasImg && (
                                <img
                                  src={choice.imageUrl}
                                  alt=""
                                  className={`block h-[64px] object-cover pointer-events-none select-none ${
                                    hasTxt ? 'w-[86px]' : 'w-[75px]'
                                  }`}
                                />
                              )}
                              {hasTxt && (
                                <span
                                  style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                                  className="w-full text-center break-words text-[16px] leading-[18.4px] font-normal tracking-normal"
                                >
                                  {choice.text}
                                </span>
                              )}
                              {rightIcon}
                            </button>
                          );
                        })}
                      </div>

                      {/* Bottom-Right "Không biết" OR "Tiếp tục" Pill */}
                      <div className="mt-[16px] flex justify-end">
                        {currentQuestion.dontKnow ? (
                          <button
                            type="button"
                            autoFocus
                            onClick={handleContinueAfterDontKnow}
                            className="font-hurme h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8B1FF]"
                          >
                            Tiếp tục
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={currentQuestion.status !== 'idle'}
                            onClick={handleDontKnow}
                            className="font-hurme h-9 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[14px] font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Không biết
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            {/* RIGHT COLUMN: Score Header + 8x8 Interactive Grid (sits flush next to left column) */}
            <div className="w-full max-w-[488px] md:mt-[24px] relative">
              {/* Score & Trophy High Score Bar */}
              <div className="flex items-center justify-between mb-3 px-0.5">
                <div className="text-[19px] font-semibold text-[#282E3E] dark:text-white tabular-nums">
                  {score}
                </div>
                <div className="inline-flex items-center gap-1.5 text-[18px] font-extrabold text-[#FACC15] tabular-nums">
                  <BlocksTrophyIcon className="w-[22px] h-[22px]" />
                  <span>{Math.max(score, bestScore)}</span>
                </div>
              </div>

              {/* Floating Score Pop Badge (Matches glowing #4255FF highlight color) */}
              {scorePop && (
                <div
                  key={scorePop.id}
                  className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30 animate-blast-score"
                >
                  <div className="px-4 py-1.5 rounded-xl bg-[#4255FF] text-white text-[18px] font-extrabold shadow-[0_4px_14px_rgba(66,85,255,0.45)] whitespace-nowrap">
                    + {scorePop.amount}
                    {scorePop.label ? ` · ${scorePop.label}` : ''}
                  </div>
                </div>
              )}

              {/* 8x8 Grid (3px cell gap, 3D glossy tiles only when placed) */}
              {(() => {
                const previewClearRows = [];
                const previewClearCols = [];
                if (dragState && hoverPlacement?.valid) {
                  const simGrid = grid.map((row) => [...row]);
                  dragState.piece.cells.forEach(([dr, dc]) => {
                    simGrid[hoverPlacement.r + dr][hoverPlacement.c + dc] = dragState.piece.color;
                  });
                  for (let r = 0; r < GRID_SIZE; r += 1) {
                    if (simGrid[r].every((cell) => cell !== null)) previewClearRows.push(r);
                  }
                  for (let c = 0; c < GRID_SIZE; c += 1) {
                    let allFilled = true;
                    for (let r = 0; r < GRID_SIZE; r += 1) {
                      if (simGrid[r][c] === null) {
                        allFilled = false;
                        break;
                      }
                    }
                    if (allFilled) previewClearCols.push(c);
                  }
                }

                return (
                  <div className="relative">
                    <div
                      ref={gridRef}
                      onMouseLeave={() => {
                        if (!dragState) setHoverPlacement(null);
                      }}
                      className="w-full aspect-square grid grid-cols-8 grid-rows-8 gap-[3px] p-1 rounded-2xl bg-white dark:bg-[#131538]"
                    >
                      {grid.map((row, r) =>
                        row.map((cellColor, c) => {
                          const key = `${r}-${c}`;
                          const isClearing = clearingCells.has(key);

                          return (
                            <div
                              key={key}
                              className={`relative rounded-[7px] transition-all duration-300 ${
                                !cellColor ? 'bg-[#ECEFF5] dark:bg-[#1D2047]' : ''
                              } ${isClearing ? 'scale-110 opacity-0' : ''}`}
                            >
                              {cellColor && <GlossyBlockTile color={cellColor} />}
                            </div>
                          );
                        })
                      )}
                    </div>

                    {/* Glowing Blue (#4255FF) Preview Border on Rows/Columns Ready to Clear */}
                    {(previewClearRows.length > 0 || previewClearCols.length > 0) && (
                      <div className="pointer-events-none absolute inset-1 z-20">
                        {previewClearRows.map((r) => (
                          <div
                            key={`clear-row-${r}`}
                            style={{
                              top: `calc(${(r / GRID_SIZE) * 100}% - 2px)`,
                              height: `calc(${(1 / GRID_SIZE) * 100}% + 4px)`,
                              left: '-3px',
                              right: '-3px',
                            }}
                            className="absolute rounded-[10px] border-[2.5px] border-[#4255FF] shadow-[0_0_10px_rgba(66,85,255,0.5)]"
                          />
                        ))}
                        {previewClearCols.map((c) => (
                          <div
                            key={`clear-col-${c}`}
                            style={{
                              left: `calc(${(c / GRID_SIZE) * 100}% - 2px)`,
                              width: `calc(${(1 / GRID_SIZE) * 100}% + 4px)`,
                              top: '-3px',
                              bottom: '-3px',
                            }}
                            className="absolute rounded-[10px] border-[2.5px] border-[#4255FF] shadow-[0_0_10px_rgba(66,85,255,0.5)]"
                          />
                        ))}
                      </div>
                    )}

                    {/* Staggered +10 Wave Popups Along Cleared Rows/Columns (#4255FF matching clear border) */}
                    {cellScorePops.length > 0 && (
                      <div className="pointer-events-none absolute inset-1 z-30">
                        {cellScorePops.map((pop) => (
                          <div
                            key={pop.id}
                            style={{
                              left: `${((pop.c + 0.5) / GRID_SIZE) * 100}%`,
                              top: `${((pop.r + 0.5) / GRID_SIZE) * 100}%`,
                              animationDelay: `${pop.delayMs}ms`,
                            }}
                            className="animate-blocks-cell-pop absolute whitespace-nowrap"
                          >
                            <span className="inline-block text-[18px] sm:text-[20px] font-extrabold tracking-tight text-[#4255FF] drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
                              +10
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Floating Dragged Piece Following Pointer (zoomed to grid cell size, flat color, no 3D shadow) */}
          {dragState && (
            <div
              style={{
                left: `${dragState.clientX}px`,
                top: `${dragState.clientY}px`,
                transform: 'translate(-50%, -50%)',
              }}
              className="fixed z-50 pointer-events-none"
            >
              <PiecePreview piece={dragState.piece} tileSize={dragState.tileSize || 57} gapPx={3} flat />
            </div>
          )}

          {/* No More Moves Blurred Overlay (3 seconds before Result Screen) */}
          {noMoreMoves && (
            <div className="fixed inset-0 z-40 bg-white/65 dark:bg-[#0A082D]/70 backdrop-blur-[5px] flex items-center justify-center animate-fade-in">
              <div className="text-center px-6">
                <div className="text-[40px] sm:text-[56px] font-extrabold tracking-tight text-[#4255FF] drop-shadow-sm">
                  Không còn nước đi
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* SCREEN 3: Blast-Style Animated Result, Term Progress Donut & Top 10 Leaderboard */}
      {phase === 'finished' && friends.isFriendsMode && (
        <StudyFriendsSummary
          friends={friends}
          modeKey="blocks"
          setTitle={setDetail?.title || ''}
          cards={setDetail?.cards || []}
          yourScore={score}
          yourMissedCardIds={Array.from(new Set(wrongCardIdsRef.current))}
          onStudyAgain={handleStartBlocks}
          onClose={() => navigate(backToDetailUrl)}
        />
      )}
      {phase === 'finished' && !friends.isFriendsMode && (() => {
        const displayBest = Math.max(score, bestScore, leaderboard?.entries?.[0]?.score || 0);
        const animScore = Math.round(score * animatedResultProgress);
        const animBest = Math.round(displayBest * animatedResultProgress);
        const scoreBarPct =
          displayBest > 0 ? Math.min(100, Math.max(4, (score / displayBest) * 100)) * animatedResultProgress : 0;

        const wrongCounts = {};
        wrongCardIdsRef.current.forEach((cid) => {
          wrongCounts[cid] = (wrongCounts[cid] || 0) + 1;
        });
        const knownSet = new Set(knownCardIdsRef.current);

        const oftenMissedCards = playableCards.filter((c) => (wrongCounts[c.id] || 0) >= 2);
        const stillLearningCards = playableCards.filter((c) => (wrongCounts[c.id] || 0) === 1);
        const knowCards = playableCards.filter((c) => !wrongCounts[c.id] && knownSet.has(c.id));
        const unstudiedCards = playableCards.filter((c) => !wrongCounts[c.id] && !knownSet.has(c.id));

        const totalTerms = Math.max(1, playableCards.length);
        const groups = [
          { key: 'oftenMissed', label: 'Thường sai', count: oftenMissedCards.length, cards: oftenMissedCards, color: '#FB7185', badgeBg: 'bg-[#FB7185]' },
          { key: 'stillLearning', label: 'Đang học', count: stillLearningCards.length, cards: stillLearningCards, color: '#FBBF24', badgeBg: 'bg-[#FBBF24]' },
          { key: 'know', label: 'Đã thuộc', count: knowCards.length, cards: knowCards, color: '#34D399', badgeBg: 'bg-[#34D399]' },
          { key: 'unstudied', label: 'Chưa học', count: unstudiedCards.length, cards: unstudiedCards, color: '#94A3B8', badgeBg: 'bg-[#94A3B8]' },
        ];

        const donutR = 62;
        const donutC = 2 * Math.PI * donutR;
        let offsetAcc = 0;

        return (
          <main className="flex-1 bg-white dark:bg-[#0A082D] pb-20">
            <div className="max-w-[820px] mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
              {/* Top Title + Fireworks Party Popper Icon */}
              <div className="flex items-center justify-between gap-4">
                <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                  Làm tốt lắm!
                </h1>
                <PartyPopperSvg className="w-20 h-20 sm:w-24 sm:h-24 -my-2" />
              </div>

              {/* Animated Score Count-Up + Crown Best Score + Animated Emerald Bar */}
              <div className="mt-5 flex items-end justify-between gap-4">
                <span className="text-[40px] sm:text-[48px] font-extrabold text-[#282E3E] dark:text-white leading-none tabular-nums">
                  {animScore}
                </span>
                <div className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#282E3E] dark:text-[#E2E8F0] tabular-nums">
                  <Crown className="w-4 h-4 text-[#FACC15] fill-[#FACC15]" />
                  <span>{animBest}</span>
                </div>
              </div>

              <div className="mt-3 h-3 w-full rounded-full bg-[#EDEFFF] dark:bg-[#202140] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#34D399]"
                  style={{ width: `${scoreBarPct}%` }}
                />
              </div>

              {/* Action Buttons */}
              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={() => navigate(buildModeUrl('learn'))}
                  className="w-full h-12 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[15px] font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <span>Ôn lại câu hỏi trong Học (Learn)</span>
                </button>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleStartBlocks(true)}
                    className="h-12 rounded-full bg-[#EEF1FF] hover:bg-[#E0E5FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-white text-[15px] font-bold transition cursor-pointer"
                  >
                    Chơi lại
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(backToDetailUrl)}
                    className="h-12 rounded-full bg-[#EEF1FF] hover:bg-[#E0E5FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-white text-[15px] font-bold transition cursor-pointer"
                  >
                    Hoạt động khác
                  </button>
                </div>
              </div>

              {/* Term Progress Donut + Animated Horizontal Bars */}
              <div className="mt-10">
                <h2 className="text-[18px] font-extrabold text-[#282E3E] dark:text-white">
                  Tiến độ thuật ngữ
                </h2>

                <div className="mt-6 grid grid-cols-1 sm:grid-cols-[190px_1fr] items-center gap-8">
                  <div className="relative w-[170px] h-[170px] mx-auto">
                    <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
                      <circle
                        cx="80"
                        cy="80"
                        r={donutR}
                        fill="none"
                        stroke="#E2E8F0"
                        strokeWidth="18"
                        className="dark:opacity-20"
                      />
                      {groups.map((g) => {
                        const segLen = (g.count / totalTerms) * donutC * animatedResultProgress;
                        const el =
                          segLen > 0 ? (
                            <circle
                              key={g.key}
                              cx="80"
                              cy="80"
                              r={donutR}
                              fill="none"
                              stroke={g.color}
                              strokeWidth="18"
                              strokeDasharray={`${segLen} ${donutC}`}
                              strokeDashoffset={-offsetAcc}
                            />
                          ) : null;
                        offsetAcc += segLen;
                        return el;
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[30px] font-extrabold text-[#282E3E] dark:text-white leading-none tabular-nums">
                        {playableCards.length}
                      </span>
                      <span className="mt-1 text-xs font-semibold text-[#586380] dark:text-[#A8B1D1]">
                        thuật ngữ
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {groups.map((g) => {
                      const pct = Math.round((g.count / totalTerms) * 100);
                      const animPct = Math.round(pct * animatedResultProgress);
                      const animWidth = pct * animatedResultProgress;
                      return (
                        <div key={g.key} className="grid grid-cols-[120px_48px_1fr] items-center gap-3">
                          <span className="text-sm font-bold text-[#282E3E] dark:text-white">
                            {g.label}
                          </span>
                          <span className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1] text-right tabular-nums">
                            {animPct}%
                          </span>
                          <div className="h-2.5 w-full rounded-full bg-[#EDEFFF] dark:bg-[#202140] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${animWidth}%`, backgroundColor: g.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Collapsible Term Category Rows */}
                <div className="mt-8 divide-y divide-[#EDEFF4] dark:divide-[#2E3856] border-t border-b border-[#EDEFF4] dark:border-[#2E3856]">
                  {groups.map((g) => {
                    const isOpen = expandedTermGroup === g.key;
                    return (
                      <div key={g.key} className="py-3.5">
                        <button
                          type="button"
                          onClick={() => setExpandedTermGroup(isOpen ? null : g.key)}
                          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-4">
                            <span
                              className={`w-10 h-10 rounded-xl ${g.badgeBg} text-[#282E3E] font-extrabold text-sm flex items-center justify-center tabular-nums`}
                            >
                              {g.count}
                            </span>
                            <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                              {g.label}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-5 h-5 text-[#586380] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && g.cards.length > 0 && (
                          <div className="mt-3 pl-14 space-y-2">
                            {g.cards.map((c) => (
                              <div
                                key={c.id}
                                className="flex items-center justify-between gap-4 rounded-xl bg-[#F6F7FB] dark:bg-[#202140] px-4 py-2.5 text-sm"
                              >
                                <span className="font-bold text-[#282E3E] dark:text-white">{c.term}</span>
                                <span className="text-[#586380] dark:text-[#A8B1D1]">{c.definition}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Top 10 Leaderboard */}
              <div className="mt-10 flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1]">Top 10</h2>
                <button
                  type="button"
                  onClick={async () => {
                    const txt = `Mình vừa đạt ${score} điểm trong Khối hộp "${setDetail.title}"!`;
                    try {
                      await navigator.clipboard.writeText(`${txt}\n${window.location.href}`);
                      showToast('Đã sao chép điểm số!');
                    } catch {
                      showToast(txt);
                    }
                  }}
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#4255FF] hover:text-[#3545E0] cursor-pointer"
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
                        className={`rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 ${
                          entry.currentUser
                            ? 'bg-white dark:bg-[#202140] border-2 border-[#4255FF]'
                            : 'bg-white dark:bg-[#202140] border border-[#E2E6F0] dark:border-[#2E3856]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <RankBadge rank={entry.rank} />
                          {entry.avatarUrl ? (
                            <img
                              src={entry.avatarUrl}
                              alt={name}
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <span className="w-8 h-8 rounded-full bg-[#E0E4FF] text-[#4255FF] text-xs font-extrabold flex items-center justify-center shrink-0">
                              {initial}
                            </span>
                          )}
                          <span className="text-[14.5px] font-bold text-[#282E3E] dark:text-white truncate">
                            {name}
                          </span>
                        </div>
                        <span className="text-[14.5px] font-semibold text-[#282E3E] dark:text-[#E2E8F0] tabular-nums shrink-0">
                          {entry.score} điểm
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-xl border border-[#E2E6F0] dark:border-[#2E3856] bg-white dark:bg-[#202140] p-6 text-center text-sm text-[#586380]">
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
        );
      })()}

      {/* Options Modal (Exact specs from reference images: dark backdrop, 80px top/bottom, max-w 784px) */}
      {optionsOpen && (
        <div
          className="quizlet-popup-backdrop fixed inset-0 z-50 bg-[#282E3E]/60 flex items-start justify-center pt-[80px] pb-[80px] px-4"
          onClick={() => setOptionsOpen(false)}
        >
          <div
            className="quizlet-popup-drop-in font-hurme relative max-w-[784px] w-full max-h-[calc(100vh-160px)] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOptionsOpen(false)}
              aria-label="Đóng tùy chọn"
              className="absolute top-5 right-6 z-10 w-10 h-10 rounded-full bg-[#F6F7FB]/90 hover:bg-[#EDEFF4] dark:bg-[#2E3856]/80 dark:hover:bg-[#3A466B] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-6 h-6" strokeWidth={2.05} />
            </button>

            <div className="flex-1 overflow-y-auto modal-soft-scrollbar px-[32px] pt-[48px] pb-6">
              <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white tracking-normal text-left">
                Tùy chọn
              </h2>

              <div className="mt-[28px] divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
                {/* Section 1: Question types */}
                <div className="pb-[34px]">
                  <button
                    type="button"
                    onClick={() => setQuestionTypesOpen((prev) => !prev)}
                    className="font-hurme w-full flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Loại câu hỏi
                    </span>
                    {questionTypesOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#282E3E] dark:text-[#A8B1D1]" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#282E3E] dark:text-[#A8B1D1]" />
                    )}
                  </button>
                  {questionTypesOpen && (
                    <div className="mt-[22px] space-y-[28px] pl-[32px]">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D5DBEF]">
                          Tự luận
                        </span>
                        <ToggleSwitch
                          checked={draftOptions.written}
                          onChange={() =>
                            setDraftOptions((prev) => ({ ...prev, written: !prev.written }))
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D5DBEF]">
                          Trắc nghiệm
                        </span>
                        <ToggleSwitch
                          checked={draftOptions.multipleChoice}
                          onChange={() =>
                            setDraftOptions((prev) => ({
                              ...prev,
                              multipleChoice: !prev.multipleChoice,
                            }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Section 2: Answer with */}
                <div className="pt-[20px] pb-[34px]">
                  <button
                    type="button"
                    onClick={() => setAnswerWithOpen((prev) => !prev)}
                    className="font-hurme w-full flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Trả lời bằng
                    </span>
                    {answerWithOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#282E3E] dark:text-[#A8B1D1]" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#282E3E] dark:text-[#A8B1D1]" />
                    )}
                  </button>
                  {answerWithOpen && (
                    <div className="mt-[22px] space-y-[28px] pl-[32px]">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D5DBEF]">
                          Hình ảnh
                        </span>
                        <ToggleSwitch
                          checked={draftOptions.answerPhotos}
                          onChange={() =>
                            setDraftOptions((prev) => ({
                              ...prev,
                              answerPhotos: !prev.answerPhotos,
                            }))
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D5DBEF]">
                          {termLabel}
                        </span>
                        <ToggleSwitch
                          checked={draftOptions.answerTerm}
                          onChange={() =>
                            setDraftOptions((prev) => ({ ...prev, answerTerm: !prev.answerTerm }))
                          }
                        />
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[14px] font-normal leading-[20px] text-[#282E3E] dark:text-[#D5DBEF]">
                          {defLabel}
                        </span>
                        <ToggleSwitch
                          checked={draftOptions.answerDef}
                          onChange={() =>
                            setDraftOptions((prev) => ({ ...prev, answerDef: !prev.answerDef }))
                          }
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Require 1 answer only */}
                <div className="py-[20px] flex items-center justify-between gap-4">
                  <span className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                    Chỉ yêu cầu 1 đáp án
                  </span>
                  <ToggleSwitch
                    checked={draftOptions.requireOneAnswer}
                    onChange={() =>
                      setDraftOptions((prev) => ({
                        ...prev,
                        requireOneAnswer: !prev.requireOneAnswer,
                      }))
                    }
                  />
                </div>

                {/* Retype correct answers */}
                <div className="py-[20px] flex items-start justify-between gap-6">
                  <div>
                    <div className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Nhập lại câu trả lời đúng
                    </div>
                    <p className="mt-2 text-[14px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-[20px]">
                      Nếu bạn trả lời sai một câu hỏi tự luận, bạn sẽ nhìn thấy câu trả lời đúng và được yêu cầu nhập câu trả lời đó vào trước khi chuyển sang câu hỏi tiếp theo. Tính năng này chỉ khả dụng khi bật câu hỏi tự luận.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draftOptions.retypeCorrect}
                    onChange={() =>
                      setDraftOptions((prev) => ({
                        ...prev,
                        retypeCorrect: !prev.retypeCorrect,
                      }))
                    }
                  />
                </div>

                {/* Text to speech */}
                <div className="py-[20px] flex items-center justify-between gap-4">
                  <span className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                    Chuyển văn bản thành lời nói
                  </span>
                  <ToggleSwitch
                    checked={draftOptions.textToSpeech}
                    onChange={() =>
                      setDraftOptions((prev) => ({
                        ...prev,
                        textToSpeech: !prev.textToSpeech,
                      }))
                    }
                  />
                </div>

                {/* Sound effects */}
                <div className="py-[20px] flex items-center justify-between gap-4">
                  <span className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                    Hiệu ứng âm thanh
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftOptions((prev) => ({ ...prev, soundEffects: !prev.soundEffects }))
                    }
                    aria-label="Bật tắt hiệu ứng âm thanh"
                    className="w-10 h-10 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
                  >
                    {draftOptions.soundEffects ? (
                      <Volume2 className="w-5 h-5" />
                    ) : (
                      <VolumeX className="w-5 h-5" />
                    )}
                  </button>
                </div>

                {/* Disable AI features */}
                <div className="py-[20px] flex items-start justify-between gap-6">
                  <div>
                    <div className="text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Tắt các tính năng AI
                    </div>
                    <p className="mt-2 text-[14px] font-normal text-[#586380] dark:text-[#A8B1D1] leading-[20px]">
                      Ngừng sử dụng AI để tạo câu hỏi và chấm điểm câu trả lời viết. Câu hỏi được lấy trực tiếp từ học phần của bạn và câu trả lời được chấm điểm mà không cần AI.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={draftOptions.disableAi}
                    onChange={() =>
                      setDraftOptions((prev) => ({ ...prev, disableAi: !prev.disableAi }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="px-[32px] pt-[17px] pb-[16px] border-t border-[#EDEFF4] dark:border-[#2E3856] flex items-center justify-between gap-4 bg-white dark:bg-[#202140]">
              <div>
                {phase === 'playing' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOptionsOpen(false);
                      finishBlocksGame();
                    }}
                    className="font-hurme text-[16px] font-semibold leading-[24px] text-[#B00020] hover:text-[#8E001A] dark:text-[#F87171] dark:hover:text-[#FCA5A5] text-left transition cursor-pointer"
                  >
                    Kết thúc
                  </button>
                )}
              </div>
              <div className="flex items-center gap-[16px]">
                <button
                  type="button"
                  onClick={() => setOptionsOpen(false)}
                  className="font-hurme h-[40px] px-[20px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#586380] dark:text-white text-[14px] font-semibold transition cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveOptions}
                  className="font-hurme h-[40px] px-[20px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* How-to-Play Guide Modal */}
      {howToPlayOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setHowToPlayOpen(false)}
        >
          <div
            className="relative max-w-[740px] w-full max-h-[470px] h-[470px] rounded-2xl bg-white dark:bg-[#202140] shadow-[0_24px_60px_rgba(10,8,45,0.28)] overflow-hidden flex flex-col animate-modal-drop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setHowToPlayOpen(false)}
              aria-label="Đóng hướng dẫn"
              className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-white hover:bg-[#F6F7FB] text-[#586380] shadow-md flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div ref={howToScrollRef} className="flex-1 overflow-y-auto modal-soft-scrollbar">
              <div className={`w-full h-[296px] sm:h-[316px] ${currentHowToStep.bg} overflow-hidden`}>
                <img
                  src={currentHowToStep.image}
                  alt={currentHowToStep.title}
                  className="w-full h-full object-contain mx-auto"
                />
              </div>

              <div className="px-7 pt-5 pb-12">
                <h2 className="text-[24px] sm:text-[26px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                  {currentHowToStep.title}
                </h2>
                <p className="mt-[20px] text-[15px] text-[#586380] dark:text-[#C4CBE0] leading-relaxed">
                  {currentHowToStep.body}
                </p>
              </div>
            </div>

            <div className="px-7 py-3.5 border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex items-center justify-between gap-3">
              <div>
                {howToPlayStep > 0 && (
                  <button
                    type="button"
                    onClick={() => setHowToPlayStep((prev) => Math.max(0, prev - 1))}
                    className="h-10 px-5 rounded-full bg-[#EEF1FF] hover:bg-[#E0E5FF] dark:bg-[#2E3856] text-[#4255FF] dark:text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Quay lại</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (isLastHowToStep) {
                    setHowToPlayOpen(false);
                  } else {
                    setHowToPlayStep((prev) => prev + 1);
                  }
                }}
                className="h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
              >
                <span>{isLastHowToStep ? 'Đã hiểu!' : 'Tiếp theo'}</span>
                {!isLastHowToStep && <ArrowRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Khối hộp"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />
    </div>
  );
}
