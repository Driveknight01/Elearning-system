import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  HelpCircle,
  Keyboard,
  MousePointerClick,
  Settings,
  Share,
  Snowflake,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import flashcardApi from '../api/flashcardApi';
import gamesApi from '../api/gamesApi';
import blastHowToPlayArt from '../assets/blast-how-to-play.jpg';
import blastStepPromptArt from '../assets/blast-step-prompt.jpg';
import blastStepMatchArt from '../assets/blast-step-match.jpg';
import blastStepScoreArt from '../assets/blast-step-score.jpg';
import blastStepStreakArt from '../assets/blast-step-streak.jpg';
import blastStepPowerupsArt from '../assets/blast-step-powerups.jpg';
import iconOptionsGear from '../assets/modes/icon-options-gear.jpg';
import blastModeClassicIcon from '../assets/modes/blast-mode-classic.png';
import blastModeTypingIcon from '../assets/modes/blast-mode-typing.png';
import StudyModeDropdown from '../components/study/StudyModeDropdown';
import {
  StudyFriendsHeaderButton,
  StudyFriendsOverlay,
  StudyFriendsSummary,
  useStudyFriends,
} from '../components/study/StudyFriendsOverlay';
import {
  AsteroidSvg,
  SHIP_SKINS,
  ShipAvatarSvg,
  SquigglyShockwaveSvg,
} from '../components/games/BlastSpaceAssets';
import { useAuthStore } from '../store/useAuthStore';
import { parseCardMedia } from '../utils/cardMediaHelper';
import {
  playBlastCountdownTickSound,
  playBlastHitSound,
  playBlastLevelUpSound,
  playBlastPowerupSound,
  playBlastTimeUpSound,
  playBlastWrongSound,
  playMatchVictorySound,
  startBlastBgm,
  stopBlastBgm,
  unlockAudio,
} from '../utils/soundEffects';

const HOW_TO_PLAY_STEPS = [
  {
    image: blastHowToPlayArt,
    titleClassic: 'Cách chơi Bắn thiên thạch (Cổ điển)',
    titleTyping: 'Cách chơi Bắn thiên thạch (Gõ đáp án)',
    descriptionClassic: 'Đây là hướng dẫn chi tiết cách chơi chế độ Bắn thiên thạch — Cổ điển!',
    descriptionTyping: 'Đây là hướng dẫn chi tiết cách chơi chế độ Bắn thiên thạch — Gõ đáp án!',
  },
  {
    image: blastStepPromptArt,
    titleClassic: 'Đọc đề bài',
    titleTyping: 'Đọc đề bài',
    descriptionClassic: 'Một thuật ngữ hoặc định nghĩa sẽ xuất hiện ở phía trên màn hình.',
    descriptionTyping: 'Một thuật ngữ hoặc định nghĩa sẽ xuất hiện ở phía trên màn hình.',
  },
  {
    image: blastStepMatchArt,
    titleClassic: 'Bắn đáp án đúng',
    titleTyping: 'Gõ & bắn đáp án đúng',
    descriptionClassic: 'Tìm thuật ngữ hoặc định nghĩa khớp trên các thiên thạch đang bay và nhấp chuột để bắn hạ.',
    descriptionTyping: 'Tìm thuật ngữ hoặc định nghĩa khớp trên các thiên thạch đang bay và gõ đáp án để bắn hạ.',
  },
  {
    image: blastStepScoreArt,
    titleClassic: 'Ghi điểm',
    titleTyping: 'Ghi điểm',
    descriptionClassic:
      'Nhận +5 điểm cho mỗi đáp án đúng và bị trừ 2 điểm nếu chọn sai. Đạt đủ tổng điểm yêu cầu để hoàn thành màn chơi.',
    descriptionTyping:
      'Nhận +5 điểm cho mỗi đáp án đúng và bị trừ 2 điểm nếu gõ sai. Đạt đủ tổng điểm yêu cầu để hoàn thành màn chơi.',
  },
  {
    image: blastStepStreakArt,
    titleClassic: 'Xây dựng chuỗi Combo',
    titleTyping: 'Xây dựng chuỗi Combo',
    descriptionClassic:
      'Bắn trúng liên tiếp các thiên thạch đúng sẽ tích lũy điểm thưởng chuỗi (Streak) và tăng hệ số điểm của bạn.',
    descriptionTyping:
      'Gõ đúng liên tiếp các thiên thạch sẽ tích lũy điểm thưởng chuỗi (Streak) và tăng hệ số điểm của bạn.',
  },
  {
    image: blastStepPowerupsArt,
    titleClassic: 'Dùng vật phẩm hỗ trợ',
    titleTyping: 'Dùng vật phẩm hỗ trợ',
    descriptionClassic:
      'Sử dụng vật phẩm hỗ trợ (Power-ups) để tăng điểm nhanh hơn nữa! Bắn trúng các mục tiêu đặc biệt để nhận kỹ năng phi thuyền trong thời gian giới hạn.',
    descriptionTyping:
      'Sử dụng vật phẩm hỗ trợ (Power-ups) để tăng điểm nhanh hơn nữa! Bắn trúng các mục tiêu đặc biệt để nhận kỹ năng phi thuyền trong thời gian giới hạn.',
  },
];

const STAR_FIELD = Array.from({ length: 38 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 13) % 94) + 3,
  top: ((i * 53 + 7) % 88) + 6,
  size: (i % 3) + 1.5,
  opacity: 0.25 + (i % 5) * 0.14,
}));

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeAnswer(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function getLevelGoal(lvl) {
  return 50 + Math.max(0, lvl - 1) * 25;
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

function PillSelect({
  value,
  onChange,
  options,
  highlightBlue = false,
  isOpen = false,
  onToggle,
  onClose,
  minWidthClass = 'min-w-[82px]',
  menuWidthClass = 'w-[256px]',
  openUp = false,
}) {
  const triggerRef = useRef(null);
  const [menuPos, setMenuPos] = useState(null);
  const selectedOpt = options.find((opt) => String(opt.value) === String(value)) || options[0];
  const isActiveStyle = highlightBlue || isOpen;

  useEffect(() => {
    if (!isOpen || !triggerRef.current) {
      setMenuPos(null);
      return undefined;
    }
    const updatePosition = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const approxHeight = options.length * 44 + 16;
      const shouldOpenUp =
        openUp && rect.bottom + 8 + approxHeight > window.innerHeight - 16
          ? true
          : openUp;
      setMenuPos({
        left: Math.min(rect.left, window.innerWidth - 268),
        top: shouldOpenUp ? rect.top - 8 : rect.bottom + 8,
        openUp: shouldOpenUp,
      });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, openUp, options.length]);

  return (
    <div className="relative inline-flex items-center shrink-0">
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.();
        }}
        className={`font-hurme inline-flex items-center justify-center gap-[8px] h-[40px] px-[16px] ${minWidthClass} rounded-full text-[14px] font-semibold leading-[20px] border-[1.64px] outline-none cursor-pointer transition select-none whitespace-nowrap ${
          isOpen
            ? 'bg-[#EDEFFF] border-[#A8B1FF] text-[#4255FF] dark:bg-[#272B5E] dark:border-[#6366F1] dark:text-[#A5B4FC]'
            : highlightBlue
              ? 'bg-[#EDEFFF] hover:bg-[#E2E6FF] border-transparent text-[#4255FF] dark:bg-[#272B5E] dark:text-[#A5B4FC]'
              : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] border-transparent text-[#586380] dark:bg-[#131432] dark:hover:bg-[#2E3856] dark:text-[#C4CBE0]'
        }`}
      >
        <span>{selectedOpt?.label}</span>
        <ChevronDown
          className={`w-[16px] h-[16px] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          } ${isActiveStyle ? 'text-[#4255FF] dark:text-[#A5B4FC]' : 'text-[#586380] dark:text-[#A8B1D1]'}`}
          strokeWidth={2.2}
        />
      </button>

      {isOpen &&
        menuPos &&
        createPortal(
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              left: `${menuPos.left}px`,
              top: `${menuPos.top}px`,
              transform: menuPos.openUp ? 'translateY(-100%)' : 'none',
            }}
            className={`${menuWidthClass} rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_8px_28px_rgba(40,46,62,0.14)] py-[8px] z-[70]`}
          >
            {options.map((opt) => {
              const active = String(opt.value) === String(value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    onClose?.();
                  }}
                  className={`font-hurme w-full text-left px-[24px] py-[12px] text-[14px] font-semibold leading-[20px] transition cursor-pointer ${
                    active
                      ? 'bg-[#F6F7FB] text-[#586380] dark:bg-[#2E3856] dark:text-[#C4CBE0]'
                      : 'text-[#586380] hover:bg-[#F6F7FB] dark:text-[#C4CBE0] dark:hover:bg-[#2E3856]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>,
          document.body
        )}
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

class BlastErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Đã xảy ra lỗi hiển thị.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070826] text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#131542] border border-[#2E3856] p-7 text-center shadow-xl">
            <h2 className="text-xl font-extrabold text-[#FFF04D]">Rất tiếc, game gặp sự cố</h2>
            <p className="mt-2 text-sm text-[#C4CBE0]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function BlastGamePage() {
  return (
    <BlastErrorBoundary>
      <BlastGamePageInner />
    </BlastErrorBoundary>
  );
}

function BlastGamePageInner() {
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
    modeKey: 'blast',
    modeLabel: 'Blast',
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Ready screen & Options state
  const [phase, setPhase] = useState('ready'); // 'ready' | 'playing' | 'finished'
  const [shipIndex, setShipIndex] = useState(0);
  const [options, setOptions] = useState({
    gameMode: 'classic',
    asteroidSpeed: 'normal',
    answerCount: '4',
    durationSec: '60',
    soundEffects: true,
    disableAi: false,
  });

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [openOptionDropdown, setOpenOptionDropdown] = useState(null);
  const [draftOptions, setDraftOptions] = useState(options);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [howToPlayStep, setHowToPlayStep] = useState(0);
  const howToScrollRef = useRef(null);

  // Active Gameplay State
  const [bannerPhase, setBannerPhase] = useState('none'); // 'levelComplete' | 'level' | 'goal' | 'none'
  const [completedLevelInfo, setCompletedLevelInfo] = useState(null);
  const [animatedLevelTotalScore, setAnimatedLevelTotalScore] = useState(0);
  const [animatedResultProgress, setAnimatedResultProgress] = useState(0);
  const [expandedTermGroup, setExpandedTermGroup] = useState(null);
  const [level, setLevel] = useState(1);
  const [levelScore, setLevelScore] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(60000);
  const [currentPromptCard, setCurrentPromptCard] = useState(null);
  const [asteroids, setAsteroids] = useState([]);
  const [powerupOrb, setPowerupOrb] = useState(null);
  const [laserUntil, setLaserUntil] = useState(0);
  const [laserRemainingMs, setLaserRemainingMs] = useState(0);
  const [doubleGunUntil, setDoubleGunUntil] = useState(0);
  const [doubleGunRemainingMs, setDoubleGunRemainingMs] = useState(0);
  const [freezeUntil, setFreezeUntil] = useState(0);
  const [freezeRemainingMs, setFreezeRemainingMs] = useState(0);
  const [laserBeams, setLaserBeams] = useState([]);
  const [shockwavePulses, setShockwavePulses] = useState([]);
  const [projectiles, setProjectiles] = useState([]);
  const [explosions, setExplosions] = useState([]);
  const [wrongBursts, setWrongBursts] = useState([]);
  const [shipAngle, setShipAngle] = useState(0);
  const [typingInput, setTypingInput] = useState('');
  const [aimTargetUid, setAimTargetUid] = useState(null);
  const [typingMissShake, setTypingMissShake] = useState(false);
  const [showMaxStreakWord, setShowMaxStreakWord] = useState(false);

  // Result & Leaderboard
  const [leaderboard, setLeaderboard] = useState(null);
  const [leaderboardError, setLeaderboardError] = useState('');
  const [submittingScore, setSubmittingScore] = useState(false);
  const [toast, setToast] = useState(null);

  const arenaRef = useRef(null);
  const typingInputRef = useRef(null);
  const phaseRef = useRef(phase);
  const asteroidsRef = useRef(asteroids);
  phaseRef.current = phase;
  asteroidsRef.current = asteroids;
  const scoreRef = useRef(0);
  const levelScoreRef = useRef(0);
  const levelRef = useRef(1);
  const streakRef = useRef(0);
  const mistakesCountRef = useRef(0);
  const wrongCardIdsRef = useRef([]);
  const knownCardIdsRef = useRef([]);
  const hitsCountRef = useRef(0);
  const roundLockRef = useRef(false);
  const pendingTimeoutsRef = useRef([]);
  const questionQueueRef = useRef([]);
  const lastCountdownTickRef = useRef(0);
  const lastPowerupTypeRef = useRef(null);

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
        setSetDetail(res?.data || null);
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err?.message || err?.response?.data?.message || 'Không thể tải bộ thẻ để chơi Bắn thiên thạch.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSet();
    return () => {
      active = false;
      stopBlastBgm();
      clearPendingTimeouts();
    };
  }, [id, shareToken, queryToken, clearPendingTimeouts]);

  useEffect(() => {
    if (howToPlayOpen && howToScrollRef.current) {
      howToScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [howToPlayOpen, howToPlayStep]);

  // Manage BGM during playing
  useEffect(() => {
    if (phase === 'playing' && options.soundEffects) {
      startBlastBgm();
    } else {
      stopBlastBgm();
    }
  }, [phase, options.soundEffects]);

  const spawnRound = useCallback(
    (cardsPool, answerCountNum, speedSetting) => {
      if (!cardsPool || cardsPool.length < 2) return;
      if (questionQueueRef.current.length === 0) {
        questionQueueRef.current = shuffleArray(cardsPool);
      }
      const targetCard = questionQueueRef.current.shift();
      const distractors = shuffleArray(cardsPool.filter((c) => c.id !== targetCard.id)).slice(
        0,
        Math.max(1, Math.min(answerCountNum - 1, cardsPool.length - 1))
      );

      const candidates = shuffleArray([targetCard, ...distractors]);
      const baseSpeed = speedSetting === 'slow' ? 0.045 : speedSetting === 'fast' ? 0.12 : 0.078;

      // Spread asteroids cleanly without overlapping center ship or prompt
      const cols = candidates.length <= 4 ? 2 : 3;
      const spawned = candidates.map((c, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const xBase = cols === 2 ? (col === 0 ? 25 : 75) : col === 0 ? 20 : col === 1 ? 50 : 80;
        const yBase = row === 0 ? 27 : 54;
        const angle = Math.random() * Math.PI * 2;
        const media = parseCardMedia(c);

        return {
          uid: `${c.id}-${Date.now()}-${idx}`,
          cardId: c.id,
          label: media.defText,
          imageUrl: media.defImageUrl || null,
          isTarget: c.id === targetCard.id,
          x: Math.min(86, Math.max(14, xBase + (Math.random() * 14 - 7))),
          y: Math.min(68, Math.max(18, yBase + (Math.random() * 12 - 6))),
          vx: Math.cos(angle) * baseSpeed,
          vy: Math.sin(angle) * baseSpeed,
          status: 'idle', // 'idle' | 'wrong' | 'correct'
        };
      });

      roundLockRef.current = false;
      setCurrentPromptCard(targetCard);
      setAsteroids(spawned);
      setTypingInput('');
      if (options.gameMode === 'typing') {
        window.setTimeout(() => typingInputRef.current?.focus(), 40);
      }
    },
    [options.gameMode]
  );

  const showLevelThenGoal = useCallback(
    (nextLevel, onReady) => {
      setBannerPhase('level');
      const t1 = window.setTimeout(() => {
        setBannerPhase('goal');
        const t2 = window.setTimeout(() => {
          setBannerPhase('none');
          onReady?.();
        }, 900);
        pendingTimeoutsRef.current.push(t2);
      }, 850);
      pendingTimeoutsRef.current.push(t1);
    },
    []
  );

  const finishBlastGame = useCallback(async () => {
    stopBlastBgm();
    clearPendingTimeouts();
    setPhase('finished');
    if (options.soundEffects) {
      unlockAudio();
      playBlastTimeUpSound();
      playMatchVictorySound();
    }

    if (!setDetail?.id) return;
    setSubmittingScore(true);
    setLeaderboardError('');
    const tokenForSubCalls = effectiveToken || setDetail?.shareToken || undefined;
    const distinctWrong = Array.from(new Set(wrongCardIdsRef.current));
    if (friends.isFriendsMode) {
      friends.reportProgress({
        progressPct: 100,
        status: 'completed',
        score: scoreRef.current,
        timeMs: Number(options.durationSec) * 1000,
        missedCardIds: distinctWrong,
        knownCardIds: Array.from(new Set(knownCardIdsRef.current)),
      });
    }

    try {
      if (isAuthenticated) {
        await gamesApi.submitScore({
          setId: setDetail.id,
          gameType: 'BLAST',
          score: scoreRef.current,
          timeMs: Number(options.durationSec) * 1000,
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
        gameType: 'BLAST',
        limit: 10,
        shareToken: tokenForSubCalls,
      });
      setLeaderboard(lbRes?.data || null);
    } catch (err) {
      setLeaderboardError((prev) => prev || err?.message || 'Không thể tải bảng xếp hạng.');
    } finally {
      setSubmittingScore(false);
    }
  }, [
    clearPendingTimeouts,
    options.soundEffects,
    options.durationSec,
    setDetail?.id,
    setDetail?.shareToken,
    effectiveToken,
    isAuthenticated,
  ]);

  const handleStartBlast = useCallback(
    (customOptions = options) => {
      if (playableCards.length < 2) {
        showToast('Bộ thẻ cần ít nhất 2 thẻ để chơi Bắn thiên thạch.');
        return;
      }

      unlockAudio();
      clearPendingTimeouts();

      scoreRef.current = 0;
      levelScoreRef.current = 0;
      levelRef.current = 1;
      streakRef.current = 0;
      mistakesCountRef.current = 0;
      wrongCardIdsRef.current = [];
      knownCardIdsRef.current = [];
      hitsCountRef.current = 0;
      lastCountdownTickRef.current = 0;
      questionQueueRef.current = shuffleArray(playableCards);

      setLevel(1);
      setLevelScore(0);
      setScore(0);
      setStreak(0);
      setPowerupOrb(null);
      setLaserUntil(0);
      setLaserRemainingMs(0);
      setDoubleGunUntil(0);
      setDoubleGunRemainingMs(0);
      setFreezeUntil(0);
      setFreezeRemainingMs(0);
      setLaserBeams([]);
      setProjectiles([]);
      setExplosions([]);
      setWrongBursts([]);
      setAsteroids([]);
      setLeaderboard(null);
      setLeaderboardError('');
      setTimeLeftMs(Number(customOptions.durationSec) * 1000);
      setPhase('playing');

      showLevelThenGoal(1, () => {
        spawnRound(playableCards, Number(customOptions.answerCount), customOptions.asteroidSpeed);
      });
    },
    [options, playableCards, clearPendingTimeouts, showLevelThenGoal, spawnRound, showToast]
  );

  // Power-up countdown tickers (Freeze 5.5s, Laser 8s, Double Gun 8s)
  useEffect(() => {
    if (phase !== 'playing' || (!freezeUntil && !laserUntil && !doubleGunUntil)) return undefined;
    const updatePowerups = () => {
      const now = Date.now();
      if (freezeUntil) {
        const rem = Math.max(0, freezeUntil - now);
        setFreezeRemainingMs(rem);
        if (rem === 0) setFreezeUntil(0);
      } else {
        setFreezeRemainingMs(0);
      }
      if (laserUntil) {
        const rem = Math.max(0, laserUntil - now);
        setLaserRemainingMs(rem);
        if (rem === 0) setLaserUntil(0);
      } else {
        setLaserRemainingMs(0);
      }
      if (doubleGunUntil) {
        const rem = Math.max(0, doubleGunUntil - now);
        setDoubleGunRemainingMs(rem);
        if (rem === 0) setDoubleGunUntil(0);
      } else {
        setDoubleGunRemainingMs(0);
      }
    };
    updatePowerups();
    const interval = window.setInterval(updatePowerups, 80);
    return () => window.clearInterval(interval);
  }, [phase, freezeUntil, laserUntil, doubleGunUntil]);

  const isFrozen = freezeRemainingMs > 0;
  const isFreezeBlinking = isFrozen && freezeRemainingMs <= 1500;
  const isLaserActive = laserRemainingMs > 0;
  const isDoubleGunActive = doubleGunRemainingMs > 0;

  // Show "MAX STREAK" watermark for only 2s when reaching 10/10
  const prevStreakForBannerRef = useRef(0);
  useEffect(() => {
    if (streak >= 10 && prevStreakForBannerRef.current < 10) {
      setShowMaxStreakWord(true);
      const t = window.setTimeout(() => setShowMaxStreakWord(false), 2000);
      prevStreakForBannerRef.current = streak;
      return () => window.clearTimeout(t);
    }
    if (streak < 10) {
      setShowMaxStreakWord(false);
    }
    prevStreakForBannerRef.current = streak;
    return undefined;
  }, [streak]);

  // Animate Total Score from 0 -> completedLevelInfo.totalScore on Level Complete
  useEffect(() => {
    if (bannerPhase !== 'levelComplete' || !completedLevelInfo) {
      setAnimatedLevelTotalScore(0);
      return undefined;
    }
    const target = completedLevelInfo.totalScore || 0;
    const duration = 700;
    const start = performance.now();
    let raf = 0;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - (1 - t) * (1 - t);
      setAnimatedLevelTotalScore(Math.round(target * ease));
      if (t < 1) raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [bannerPhase, completedLevelInfo]);

  // Animate Result screen numbers & progress bars from 0 -> 100%
  useEffect(() => {
    if (phase !== 'finished') {
      setAnimatedResultProgress(0);
      setExpandedTermGroup(null);
      return undefined;
    }
    const duration = 900;
    const start = performance.now();
    let raf = 0;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      setAnimatedResultProgress(ease);
      if (t < 1) raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [phase]);

  // Countdown timer loop (paused during Level/Goal splash, Options modal, or Freeze power-up)
  useEffect(() => {
    if (phase !== 'playing' || bannerPhase !== 'none' || optionsOpen || isFrozen) return undefined;

    let last = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = now - last;
      last = now;
      setTimeLeftMs((prev) => Math.max(0, prev - dt));
    }, 80);

    return () => window.clearInterval(interval);
  }, [phase, bannerPhase, optionsOpen, isFrozen]);

  // Trigger game finish cleanly outside state updaters when timer hits 0
  useEffect(() => {
    if (phase === 'playing' && timeLeftMs <= 0 && bannerPhase === 'none') {
      finishBlastGame();
    }
  }, [phase, timeLeftMs, bannerPhase, finishBlastGame]);

  // Quick test hotkeys 1, 2, 3, 4 to activate Freeze / Laser / Double Gun / +7s
  useEffect(() => {
    if (phase !== 'playing' || bannerPhase !== 'none' || optionsOpen) return undefined;
    const onKeyDown = (e) => {
      if (!['1', '2', '3', '4'].includes(e.key)) return;
      const isTypingField = e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA';
      if (isTypingField && options.gameMode === 'typing' && typingInput.length > 0 && !e.altKey) {
        return;
      }
      e.preventDefault();
      unlockAudio();
      if (options.soundEffects) {
        playBlastPowerupSound();
      }
      if (e.key === '1') {
        setFreezeUntil(Date.now() + 5000);
        setFreezeRemainingMs(5000);
      } else if (e.key === '2') {
        setLaserUntil(Date.now() + 5000);
        setLaserRemainingMs(5000);
      } else if (e.key === '3') {
        setDoubleGunUntil(Date.now() + 5000);
        setDoubleGunRemainingMs(5000);
      } else if (e.key === '4') {
        setTimeLeftMs((prev) => prev + 7000);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, bannerPhase, optionsOpen, options.gameMode, options.soundEffects, typingInput.length]);

  // Play rapid urgent ticking sound during the final 5 seconds
  useEffect(() => {
    if (
      phase !== 'playing' ||
      bannerPhase !== 'none' ||
      optionsOpen ||
      isFrozen ||
      !options.soundEffects
    ) {
      return;
    }
    if (timeLeftMs > 0 && timeLeftMs <= 5000) {
      const tickBucket = Math.floor(timeLeftMs / 280);
      if (lastCountdownTickRef.current !== tickBucket) {
        lastCountdownTickRef.current = tickBucket;
        const sec = Math.max(1, Math.ceil(timeLeftMs / 1000));
        unlockAudio();
        playBlastCountdownTickSound(sec);
      }
    } else if (timeLeftMs > 5000) {
      lastCountdownTickRef.current = 0;
    }
  }, [phase, bannerPhase, optionsOpen, isFrozen, options.soundEffects, timeLeftMs]);

  // Smooth Pixel-Accurate Asteroid Physics (Paused when Frozen; tighter ship collision)
  useEffect(() => {
    if (phase !== 'playing' || bannerPhase !== 'none' || optionsOpen || isFrozen) return undefined;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now) => {
      const dt = Math.min(40, now - lastTime) / 16.67;
      lastTime = now;

      const rect = arenaRef.current?.getBoundingClientRect();
      const W = rect?.width || 1100;
      const H = rect?.height || 540;
      // Tighter visual rock radius (matches SVG silhouette edges)
      const rAst = W < 640 ? 57 : 67;
      const shipX = W * 0.5;
      const shipR = W < 640 ? 38 : 44;
      const shipY = H - 8 - (W < 640 ? 48 : 56);

      setAsteroids((prev) => {
        if (prev.length === 0) return prev;
        const next = prev.map((a) => {
          if (a.status === 'correct') return a;
          let px = (a.x / 100) * W + (a.vx / 100) * W * dt;
          let py = (a.y / 100) * H + (a.vy / 100) * H * dt;
          let pvx = (a.vx / 100) * W;
          let pvy = (a.vy / 100) * H;

          // Tight 4-wall boundary collision
          const minX = rAst;
          const maxX = Math.max(minX + 10, W - rAst);
          const minY = rAst + 4;
          const maxY = Math.max(minY + 10, H - rAst - 4);

          if (px < minX) {
            px = minX;
            pvx = Math.abs(pvx);
          } else if (px > maxX) {
            px = maxX;
            pvx = -Math.abs(pvx);
          }
          if (py < minY) {
            py = minY;
            pvy = Math.abs(pvy);
          } else if (py > maxY) {
            py = maxY;
            pvy = -Math.abs(pvy);
          }

          // Tight ship circular hitbox collision
          const sdx = px - shipX;
          const sdy = py - shipY;
          const sDist = Math.hypot(sdx, sdy) || 0.001;
          const minShipDist = rAst + shipR - 2;
          if (sDist < minShipDist) {
            const nx = sdx / sDist;
            const ny = sdy / sDist;
            px = shipX + nx * minShipDist;
            py = shipY + ny * minShipDist;
            const vn = pvx * nx + pvy * ny;
            if (vn < 0) {
              pvx -= 2 * vn * nx;
              pvy -= 2 * vn * ny;
            }
          }

          return { ...a, _px: px, _py: py, _pvx: pvx, _pvy: pvy };
        });

        // Tight elastic Asteroid-to-Asteroid collisions right at rock edges
        const minPairDist = rAst * 2;
        for (let i = 0; i < next.length; i += 1) {
          const a = next[i];
          if (a.status === 'correct') continue;
          for (let j = i + 1; j < next.length; j += 1) {
            const b = next[j];
            if (b.status === 'correct') continue;
            const dx = b._px - a._px;
            const dy = b._py - a._py;
            const dist = Math.hypot(dx, dy) || 0.001;
            if (dist < minPairDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = (minPairDist - dist) * 0.5;
              a._px -= nx * overlap;
              a._py -= ny * overlap;
              b._px += nx * overlap;
              b._py += ny * overlap;

              const dvx = a._pvx - b._pvx;
              const dvy = a._pvy - b._pvy;
              const relVel = dvx * nx + dvy * ny;
              if (relVel > 0) {
                a._pvx -= relVel * nx;
                a._pvy -= relVel * ny;
                b._pvx += relVel * nx;
                b._pvy += relVel * ny;
              }
            }
          }
        }

        return next.map((a) =>
          a.status === 'correct'
            ? a
            : {
                ...a,
                x: (a._px / W) * 100,
                y: (a._py / H) * 100,
                vx: (a._pvx / W) * 100,
                vy: (a._pvy / H) * 100,
              }
        );
      });

      setPowerupOrb((prevOrb) => {
        if (!prevOrb) return prevOrb;
        let ox = prevOrb.x + (prevOrb.vx || 0.055) * dt;
        let oy = prevOrb.y + (prevOrb.vy || 0.045) * dt;
        let ovx = prevOrb.vx ?? 0.055;
        let ovy = prevOrb.vy ?? 0.045;
        if (ox < 10) {
          ox = 10;
          ovx = Math.abs(ovx);
        } else if (ox > 90) {
          ox = 90;
          ovx = -Math.abs(ovx);
        }
        if (oy < 16) {
          oy = 16;
          ovy = Math.abs(ovy);
        } else if (oy > 72) {
          oy = 72;
          ovy = -Math.abs(ovy);
        }
        return { ...prevOrb, x: ox, y: oy, vx: ovx, vy: ovy };
      });

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, bannerPhase, optionsOpen, isFrozen]);

  const fireProjectileAt = (
    targetXPercent,
    targetYPercent,
    onImpact,
    edgeRadiusPx = 0,
    shotCount = 1
  ) => {
    unlockAudio();
    const rect = arenaRef.current?.getBoundingClientRect();
    const W = rect?.width || 1100;
    const H = rect?.height || 540;
    const shipSize = W < 640 ? 96 : 112;
    const shipCenterX = W * 0.5;
    const shipCenterY = H - 8 - shipSize / 2;
    const targetPxX = (targetXPercent / 100) * W;
    const targetPxY = (targetYPercent / 100) * H;

    const dxPx = targetPxX - shipCenterX;
    const dyPx = shipCenterY - targetPxY;
    const angleRad = Math.atan2(dxPx, dyPx);
    const angleDeg = (angleRad * 180) / Math.PI;
    setShipAngle(angleDeg);

    // Spawn bullet at the exact pointed tip of the rotated starfighter nose
    const noseDist = shipSize * 0.44;
    const noseX = shipCenterX + Math.sin(angleRad) * noseDist;
    const noseY = shipCenterY - Math.cos(angleRad) * noseDist;

    // Stop at the outer rim of the target instead of its center
    const vecX = targetPxX - noseX;
    const vecY = targetPxY - noseY;
    const vecLen = Math.hypot(vecX, vecY) || 1;
    const clampedRim = Math.min(edgeRadiusPx, vecLen * 0.65);
    const endPxX = targetPxX - (vecX / vecLen) * clampedRim;
    const endPxY = targetPxY - (vecY / vecLen) * clampedRim;
    const endX = (endPxX / W) * 100;
    const endY = (endPxY / H) * 100;

    // Wing-mounted cannon origins: 1 = nose, 2 = left/right wings, 3 = wings + nose
    const wingForward = shipSize * 0.22;
    const wingSide = shipSize * 0.28;
    const wingOffsets = shotCount >= 3 ? [-1, 0, 1] : shotCount === 2 ? [-1, 1] : [0];
    const boltIds = wingOffsets.map((_, idx) => Date.now() + Math.random() + idx * 0.001);

    const durationMs = Math.max(170, Math.min(520, (vecLen / 1200) * 1000));
    const startTime = performance.now();

    const animateBolt = (now) => {
      if (phaseRef.current !== 'playing') {
        setProjectiles((prev) => prev.filter((p) => !boltIds.includes(p.id)));
        return;
      }

      const t = Math.min(1, (now - startTime) / durationMs);

      if (t < 1) {
        const nextBolts = wingOffsets.map((mult, idx) => {
          const spawnPxX =
            mult === 0
              ? noseX
              : shipCenterX + Math.sin(angleRad) * wingForward + Math.cos(angleRad) * (wingSide * mult);
          const spawnPxY =
            mult === 0
              ? noseY
              : shipCenterY - Math.cos(angleRad) * wingForward + Math.sin(angleRad) * (wingSide * mult);
          const targetSpreadX = mult === 0 ? endPxX : endPxX + Math.cos(angleRad) * (10 * mult);
          const targetSpreadY = mult === 0 ? endPxY : endPxY + Math.sin(angleRad) * (10 * mult);
          const sx = (spawnPxX / W) * 100;
          const sy = (spawnPxY / H) * 100;
          const ex = (targetSpreadX / W) * 100;
          const ey = (targetSpreadY / H) * 100;
          return {
            id: boltIds[idx],
            x: sx + (ex - sx) * t,
            y: sy + (ey - sy) * t,
            angleDeg,
          };
        });
        setProjectiles((prev) => [
          ...prev.filter((p) => !boltIds.includes(p.id)),
          ...nextBolts,
        ]);
        window.requestAnimationFrame(animateBolt);
      } else {
        setProjectiles((prev) => prev.filter((p) => !boltIds.includes(p.id)));
        onImpact?.({ impactX: endX, impactY: endY });
      }
    };

    window.requestAnimationFrame(animateBolt);
  };

  const fireLaserAt = (targetXPercent, targetYPercent, onImpact, edgeRadiusPx = 0) => {
    unlockAudio();
    const rect = arenaRef.current?.getBoundingClientRect();
    const W = rect?.width || 1100;
    const H = rect?.height || 540;
    const shipSize = W < 640 ? 96 : 112;
    const shipCenterX = W * 0.5;
    const shipCenterY = H - 8 - shipSize / 2;
    const targetPxX = (targetXPercent / 100) * W;
    const targetPxY = (targetYPercent / 100) * H;

    const dxPx = targetPxX - shipCenterX;
    const dyPx = shipCenterY - targetPxY;
    const angleRad = Math.atan2(dxPx, dyPx);
    const angleDeg = (angleRad * 180) / Math.PI;
    setShipAngle(angleDeg);

    const noseDist = shipSize * 0.44;
    const noseX = shipCenterX + Math.sin(angleRad) * noseDist;
    const noseY = shipCenterY - Math.cos(angleRad) * noseDist;
    const startX = (noseX / W) * 100;
    const startY = (noseY / H) * 100;

    const vecX = targetPxX - noseX;
    const vecY = targetPxY - noseY;
    const vecLen = Math.hypot(vecX, vecY) || 1;
    const clampedRim = Math.min(edgeRadiusPx, vecLen * 0.65);
    const endX = ((targetPxX - (vecX / vecLen) * clampedRim) / W) * 100;
    const endY = ((targetPxY - (vecY / vecLen) * clampedRim) / H) * 100;

    const beamId = Date.now() + Math.random();
    const durationMs = Math.max(220, Math.min(500, (vecLen / 950) * 1000));
    const startTime = performance.now();

    const animateLaser = (now) => {
      if (phaseRef.current !== 'playing') {
        setLaserBeams((prev) => prev.filter((b) => b.id !== beamId));
        return;
      }
      const t = Math.min(1, (now - startTime) / durationMs);
      const curX = startX + (endX - startX) * t;
      const curY = startY + (endY - startY) * t;

      setLaserBeams((prev) => [
        ...prev.filter((b) => b.id !== beamId),
        { id: beamId, lines: [{ x1: startX, y1: startY, x2: curX, y2: curY }] },
      ]);

      if (t < 1) {
        window.requestAnimationFrame(animateLaser);
      } else {
        window.setTimeout(() => {
          setLaserBeams((prev) => prev.filter((b) => b.id !== beamId));
        }, 160);
        onImpact?.({ impactX: endX, impactY: endY });
      }
    };

    window.requestAnimationFrame(animateLaser);
  };

  const replaceBlastedAsteroidAndAdvancePrompt = useCallback(
    (blastedUid) => {
      const baseSpeed =
        options.asteroidSpeed === 'slow' ? 0.045 : options.asteroidSpeed === 'fast' ? 0.12 : 0.078;

      const prev = asteroidsRef.current || [];
      const survivors = prev.filter((a) => a.uid !== blastedUid);
      const usedIds = new Set(survivors.map((a) => a.cardId));

      if (questionQueueRef.current.length === 0) {
        questionQueueRef.current = shuffleArray(playableCards);
      }
      let replacementCard = questionQueueRef.current.find((c) => !usedIds.has(c.id));
      if (!replacementCard) {
        replacementCard =
          playableCards.find((c) => !usedIds.has(c.id)) || questionQueueRef.current.shift();
      } else {
        questionQueueRef.current = questionQueueRef.current.filter(
          (c) => c.id !== replacementCard.id
        );
      }

      const angle = Math.random() * Math.PI * 2;
      const spawnX = 18 + Math.random() * 64;
      const spawnY = 22 + Math.random() * 42;
      const newAsteroid = replacementCard
        ? (() => {
            const media = parseCardMedia(replacementCard);
            return {
              uid: `${replacementCard.id}-${Date.now()}-rep`,
              cardId: replacementCard.id,
              label: media.defText,
              imageUrl: media.defImageUrl || null,
              isTarget: false,
              x: spawnX,
              y: spawnY,
              vx: Math.cos(angle) * baseSpeed,
              vy: Math.sin(angle) * baseSpeed,
              status: 'idle',
            };
          })()
        : null;

      const combined = newAsteroid ? [...survivors, newAsteroid] : survivors;
      if (combined.length === 0) {
        setAsteroids([]);
        roundLockRef.current = false;
        return;
      }

      const nextTargetAst = combined[Math.floor(Math.random() * combined.length)];
      const nextCard = playableCards.find((c) => c.id === nextTargetAst.cardId);
      if (nextCard) {
        setCurrentPromptCard(nextCard);
      }

      setAsteroids(
        combined.map((a) => ({
          ...a,
          isTarget: a.uid === nextTargetAst.uid,
        }))
      );

      roundLockRef.current = false;
      if (options.gameMode === 'typing') {
        window.setTimeout(() => typingInputRef.current?.focus(), 40);
      }
    },
    [options.asteroidSpeed, options.gameMode, playableCards]
  );

  const explodeAllAsteroids = useCallback((basePoints = 0) => {
    const current = asteroidsRef.current || [];
    if (current.length === 0) return;

    const newExplosions = current.map((a, i) => ({
      id: Date.now() + Math.random() + i * 0.001,
      x: a.x,
      y: a.y,
      points: a.isTarget && basePoints > 0 ? basePoints : 5,
      sparks: Array.from({ length: 10 }, (_, idx) => {
        const ang = (Math.PI * 2 * idx) / 10 + (Math.random() - 0.5) * 0.35;
        const dist = 42 + Math.random() * 32;
        return {
          dx: Math.round(Math.cos(ang) * dist),
          dy: Math.round(Math.sin(ang) * dist),
          size: 6 + Math.round(Math.random() * 4),
          color: idx % 2 === 0 ? '#4ADE80' : '#38BDF8',
        };
      }),
    }));

    setAsteroids((prev) => prev.map((a) => ({ ...a, status: 'correct' })));
    setExplosions((prev) => [...prev, ...newExplosions]);
    const expIds = new Set(newExplosions.map((e) => e.id));
    const cleanTimer = window.setTimeout(() => {
      setExplosions((prev) => prev.filter((e) => !expIds.has(e.id)));
    }, 950);
    pendingTimeoutsRef.current.push(cleanTimer);
  }, []);

  const handleBlastAsteroid = (asteroid, fromTyping = false) => {
    if (phase !== 'playing' || bannerPhase !== 'none' || roundLockRef.current) return;
    if (options.gameMode === 'typing' && !fromTyping) return;
    if (asteroid.status === 'correct') return;

    unlockAudio();

    if (asteroid.isTarget) {
      roundLockRef.current = true;
    }

    const rect = arenaRef.current?.getBoundingClientRect();
    const asteroidRimPx = (rect?.width || 1100) < 640 ? 55 : 65;
    const useTripleShockwave = Date.now() < laserUntil;
    const shotCount = useTripleShockwave ? 3 : Date.now() < doubleGunUntil ? 2 : 1;

    fireProjectileAt(
      asteroid.x,
      asteroid.y,
      ({ impactX, impactY }) => {
        if (phaseRef.current !== 'playing') return;

        if (asteroid.isTarget) {
          if (options.soundEffects) {
            playBlastHitSound();
          }

          const nextStreak = streakRef.current + 1;
          streakRef.current = nextStreak;
          setStreak(nextStreak);

          if (asteroid.cardId) {
            knownCardIdsRef.current.push(asteroid.cardId);
          }

          // 10 streak levels: level 1 = 1.2x up to level 10 = 3.0x; Double Gun also doubles hit points
          const streakMult = Math.min(3.0, 1.0 + Math.min(10, nextStreak) * 0.2);
          const laserActiveNow = Date.now() < laserUntil;
          const doubleGunActiveNow = Date.now() < doubleGunUntil;
          const earned = Math.round(5 * streakMult * (doubleGunActiveNow ? 2 : 1));
          const otherCount = Math.max(0, (asteroidsRef.current?.length || 1) - 1);
          const laserBonus = laserActiveNow ? otherCount * 5 : 0;
          const totalGain = earned + laserBonus;
          const nextLevelScore = levelScoreRef.current + totalGain;
          const nextScore = scoreRef.current + totalGain;
          levelScoreRef.current = nextLevelScore;
          scoreRef.current = nextScore;
          setLevelScore(nextLevelScore);
          setScore(nextScore);

          hitsCountRef.current += 1;
          // Power-ups start appearing from Level 2 onwards (Freeze / Laser / Double Gun / +7s Time)
          // Never repeat the same power-up type consecutively
          if (levelRef.current >= 2 && hitsCountRef.current % 4 === 0 && !powerupOrb) {
            const allTypes = ['freeze', 'laser', 'doubleGun', 'time'];
            const eligible = allTypes.filter((t) => t !== lastPowerupTypeRef.current);
            const chosenType = eligible[Math.floor(Math.random() * eligible.length)];
            lastPowerupTypeRef.current = chosenType;
            const ang = Math.random() * Math.PI * 2;
            setPowerupOrb({
              id: Date.now(),
              type: chosenType,
              x: 24 + Math.random() * 52,
              y: 26 + Math.random() * 32,
              vx: Math.cos(ang) * 0.065,
              vy: Math.sin(ang) * 0.055,
            });
          }

          const goalForCurrentLevel = getLevelGoal(levelRef.current);

          const triggerNextLevelSequence = () => {
            clearPendingTimeouts();
            const finishedLvl = levelRef.current;
            const nextLvl = finishedLvl + 1;
            if (options.soundEffects) playBlastLevelUpSound();
            setAsteroids([]);
            setPowerupOrb(null);
            setProjectiles([]);
            setLaserBeams([]);
            setCompletedLevelInfo({ level: finishedLvl, totalScore: nextScore });
            setBannerPhase('levelComplete');
            const lcTimer = window.setTimeout(() => {
              // Reset per-level score and countdown timer when entering next level
              levelRef.current = nextLvl;
              levelScoreRef.current = 0;
              lastCountdownTickRef.current = 0;
              setLevel(nextLvl);
              setLevelScore(0);
              setTimeLeftMs(Number(options.durationSec) * 1000);
              setCompletedLevelInfo(null);
              showLevelThenGoal(nextLvl, () => {
                spawnRound(playableCards, Number(options.answerCount), options.asteroidSpeed);
              });
            }, 1350);
            pendingTimeoutsRef.current.push(lcTimer);
          };

          if (laserActiveNow) {
            // Triple-shot shockwave wave expands from target and explodes all remaining asteroids
            const pulseId = Date.now() + Math.random();
            setShockwavePulses((prev) => [...prev, { id: pulseId, x: asteroid.x, y: asteroid.y }]);
            const cleanPulse = window.setTimeout(() => {
              setShockwavePulses((prev) => prev.filter((p) => p.id !== pulseId));
            }, 850);
            pendingTimeoutsRef.current.push(cleanPulse);

            explodeAllAsteroids(earned);

            const laserDoneTimer = window.setTimeout(() => {
              if (nextLevelScore >= goalForCurrentLevel) {
                triggerNextLevelSequence();
              } else {
                spawnRound(playableCards, Number(options.answerCount), options.asteroidSpeed);
              }
            }, 560);
            pendingTimeoutsRef.current.push(laserDoneTimer);
            return;
          }

          if (nextLevelScore >= goalForCurrentLevel) {
            // Level complete: explode ALL remaining asteroids & turn progress bars bright yellow
            explodeAllAsteroids(earned);
            const nextTimer = window.setTimeout(triggerNextLevelSequence, 460);
            pendingTimeoutsRef.current.push(nextTimer);
            return;
          }

          setAsteroids((prev) =>
            prev.map((a) => (a.uid === asteroid.uid ? { ...a, status: 'correct' } : a))
          );

          const expId = Date.now() + Math.random();
          const sparks = Array.from({ length: 10 }, (_, idx) => {
            const angle = (Math.PI * 2 * idx) / 10 + (Math.random() - 0.5) * 0.35;
            const dist = 42 + Math.random() * 34;
            return {
              dx: Math.round(Math.cos(angle) * dist),
              dy: Math.round(Math.sin(angle) * dist),
              size: 6 + Math.round(Math.random() * 5),
              color: idx % 2 === 0 ? '#4ADE80' : '#38BDF8',
            };
          });
          setExplosions((prev) => [
            ...prev,
            { id: expId, x: asteroid.x, y: asteroid.y, points: earned, sparks },
          ]);
          const cleanExp = window.setTimeout(() => {
            setExplosions((prev) => prev.filter((e) => e.id !== expId));
          }, 900);
          pendingTimeoutsRef.current.push(cleanExp);

          const nextTimer = window.setTimeout(() => {
            replaceBlastedAsteroidAndAdvancePrompt(asteroid.uid);
          }, 360);
          pendingTimeoutsRef.current.push(nextTimer);
        } else {
          if (options.soundEffects) {
            playBlastWrongSound();
          }
          streakRef.current = 0;
          setStreak(0);
          mistakesCountRef.current += 1;
          if (currentPromptCard?.id) {
            wrongCardIdsRef.current.push(currentPromptCard.id);
          }

          const wrongPenalty = Date.now() < doubleGunUntil ? 4 : 2;
          const nextLevelScore = Math.max(0, levelScoreRef.current - wrongPenalty);
          const nextScore = Math.max(0, scoreRef.current - wrongPenalty);
          levelScoreRef.current = nextLevelScore;
          scoreRef.current = nextScore;
          setLevelScore(nextLevelScore);
          setScore(nextScore);

          // Clear rim impact ring + orange droplets right at the asteroid edge
          const burstId = Date.now() + Math.random();
          const droplets = Array.from({ length: 6 }, (_, idx) => {
            const ang = (idx / 6) * Math.PI * 2 + (Math.random() * 0.45 - 0.22);
            const dist = 24 + Math.random() * 22;
            return {
              dx: Math.round(Math.cos(ang) * dist),
              dy: Math.round(Math.sin(ang) * dist),
              size: 5 + (idx % 3) * 1.5,
            };
          });
          setWrongBursts((prev) => [
            ...prev,
            { id: burstId, x: impactX, y: impactY, droplets, penalty: wrongPenalty },
          ]);
          const cleanBurst = window.setTimeout(() => {
            setWrongBursts((prev) => prev.filter((b) => b.id !== burstId));
          }, 600);
          pendingTimeoutsRef.current.push(cleanBurst);

          setAsteroids((prev) =>
            prev.map((a) => (a.uid === asteroid.uid ? { ...a, status: 'wrong' } : a))
          );
          const resetWrong = window.setTimeout(() => {
            setAsteroids((prev) =>
              prev.map((a) => (a.uid === asteroid.uid ? { ...a, status: 'idle' } : a))
            );
          }, 480);
          pendingTimeoutsRef.current.push(resetWrong);
        }
      },
      asteroidRimPx,
      shotCount
    );
  };

  const handleBlastPowerup = () => {
    if (!powerupOrb) return;
    unlockAudio();
    const target = powerupOrb;
    const rect = arenaRef.current?.getBoundingClientRect();
    const orbRimPx = (rect?.width || 1100) < 640 ? 36 : 44;
    const orbShotCount = Date.now() < laserUntil ? 3 : Date.now() < doubleGunUntil ? 2 : 1;
    fireProjectileAt(
      target.x,
      target.y,
      () => {
        if (options.soundEffects) {
          playBlastPowerupSound();
        }
        if (target.type === 'freeze') {
          setFreezeUntil(Date.now() + 5000);
          setFreezeRemainingMs(5000);
        } else if (target.type === 'laser') {
          setLaserUntil(Date.now() + 5000);
          setLaserRemainingMs(5000);
        } else if (target.type === 'time') {
          setTimeLeftMs((prev) => prev + 7000);
        } else {
          setDoubleGunUntil(Date.now() + 5000);
          setDoubleGunRemainingMs(5000);
        }
        setPowerupOrb(null);
      },
      orbRimPx,
      orbShotCount
    );
  };

  const handleTypingChange = (val) => {
    setTypingInput(val);
    const cleaned = normalizeAnswer(val);
    if (!cleaned) {
      setAimTargetUid(null);
      return;
    }
    const matched = asteroids.find((a) => normalizeAnswer(a.label) === cleaned);
    if (matched) {
      // Auto-lock Aim Reticle & fire immediately without requiring Enter
      setAimTargetUid(matched.uid);
      handleBlastAsteroid(matched, true);
      setTypingInput('');
      window.setTimeout(() => {
        setAimTargetUid((prev) => (prev === matched.uid ? null : prev));
      }, 380);
    } else {
      setAimTargetUid(null);
    }
  };

  const handleTypingSubmit = (e) => {
    e.preventDefault();
    const cleaned = normalizeAnswer(typingInput);
    if (!cleaned) return;
    const matched = asteroids.find((a) => normalizeAnswer(a.label) === cleaned);
    if (!matched) {
      setTypingMissShake(true);
      window.setTimeout(() => setTypingMissShake(false), 360);
    }
  };

  const handleArenaMouseMove = (e) => {
    if (phase !== 'playing' || !arenaRef.current) return;
    const rect = arenaRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    const dx = xPct - 50;
    const dy = Math.max(6, 86 - yPct);
    const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
    if (Number.isFinite(deg)) {
      setShipAngle(Math.max(-68, Math.min(68, deg)));
    }
  };

  const handleModeMenuNavigate = (item) => {
    if (item.key === 'blast') return;
    if (
      item.key === 'flashcards' ||
      item.key === 'learn' ||
      item.key === 'test' ||
      item.key === 'match' ||
      item.key === 'blocks' ||
      item.key === 'gems'
    ) {
      stopBlastBgm();
      navigate(buildModeUrl(item.key));
      return;
    }
    showToast(`Chế độ "${item.label}" đang được phát triển ở ${item.phaseNote}.`);
  };

  const openOptionsModal = () => {
    setDraftOptions(options);
    setOpenOptionDropdown(null);
    setOptionsOpen(true);
  };

  const handleSaveOptions = () => {
    setOptions(draftOptions);
    setOpenOptionDropdown(null);
    setOptionsOpen(false);
    if (phase === 'playing') {
      handleStartBlast(draftOptions);
    }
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
          <h2 className="text-xl font-extrabold text-[#282E3E] dark:text-white">Không thể mở Bắn thiên thạch</h2>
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

  const currentShip = SHIP_SKINS[shipIndex];
  const currentHowToStep = HOW_TO_PLAY_STEPS[howToPlayStep];
  const isLastHowToStep = howToPlayStep >= HOW_TO_PLAY_STEPS.length - 1;
  const totalDurationMs = Number(options.durationSec) * 1000;
  const timeProgressPct = Math.max(0, Math.min(100, (timeLeftMs / totalDurationMs) * 100));
  const secondsDisplay = Math.ceil(timeLeftMs / 1000);
  const currentGoal = getLevelGoal(level);
  const levelProgressPct = Math.max(
    0,
    Math.min(100, (levelScore / Math.max(1, currentGoal)) * 100)
  );
  const streakMultiplier = (
    streak <= 0 ? 1.0 : Math.min(3.0, 1.0 + Math.min(10, streak) * 0.2)
  ).toFixed(1);
  const activePowerup = isFrozen
    ? {
        key: 'freeze',
        color: '#7DD3FC',
        pct: Math.max(0, Math.min(100, (freezeRemainingMs / 5000) * 100)),
      }
    : isLaserActive
      ? {
          key: 'laser',
          color: '#38BDF8',
          pct: Math.max(0, Math.min(100, (laserRemainingMs / 5000) * 100)),
        }
      : isDoubleGunActive
        ? {
            key: 'doubleGun',
            color: '#FB923C',
            pct: Math.max(0, Math.min(100, (doubleGunRemainingMs / 5000) * 100)),
          }
        : null;
  const isLevelGoalReached = levelScore >= currentGoal || bannerPhase === 'levelComplete';

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-white flex flex-col relative overflow-hidden">
      {/* Top Header */}
      <header className="relative z-30 bg-white dark:bg-[#0A082D] border-b border-[#EDEFF4] dark:border-[#2E3856]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center gap-3">
          <StudyModeDropdown currentMode="blast" onSelectMode={handleModeMenuNavigate} />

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
                  onClick={() =>
                    setOptions((prev) => ({ ...prev, soundEffects: !prev.soundEffects }))
                  }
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
              onClick={() => {
                stopBlastBgm();
                navigate(backToDetailUrl);
              }}
              title="Quay lại bộ thẻ"
              aria-label="Đóng"
              className="p-2.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#202140] text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* SCREEN 1: Ready Screen (Exact specs from reference images, keeping ship avatar) */}
      {phase === 'ready' && (
        <main className="font-hurme relative z-10 flex-1 bg-white dark:bg-[#0A082D] flex flex-col items-center justify-start px-4 pt-[18px] pb-12 text-center">
          <div className="max-w-[500px] w-full flex flex-col items-center">
            <div className="flex items-center justify-center gap-8 sm:gap-10">
              <button
                type="button"
                onClick={() => setShipIndex((prev) => (prev - 1 + SHIP_SKINS.length) % SHIP_SKINS.length)}
                aria-label="Phi thuyền trước"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#202140] transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" strokeWidth={2.4} />
              </button>

              <div title={currentShip.name} className="transition-transform duration-200 hover:scale-105">
                <ShipAvatarSvg skin={currentShip} />
              </div>

              <button
                type="button"
                onClick={() => setShipIndex((prev) => (prev + 1) % SHIP_SKINS.length)}
                aria-label="Phi thuyền tiếp theo"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#586380] hover:bg-[#F6F7FB] dark:text-[#A8B1D1] dark:hover:bg-[#202140] transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" strokeWidth={2.4} />
              </button>
            </div>

            <h1 className="font-hurme mt-[28px] mb-[16px] text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-center">
              Chơi trò chơi Blast!
            </h1>

            <p className="font-hurme mb-[32px] max-w-[500px] w-full text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] text-center">
              Tìm các tiểu hành tinh chính xác và bắn nổ chúng bằng tàu của bạn trước khi hết giờ!
            </p>

            <div className="grid grid-cols-2 gap-[16px] w-full">
              <button
                type="button"
                onClick={() => setOptions((prev) => ({ ...prev, gameMode: 'classic' }))}
                className={`font-hurme rounded-[12px] py-[18px] px-[16px] border-2 flex flex-col items-center text-center transition cursor-pointer ${
                  options.gameMode === 'classic'
                    ? 'border-[#4255FF] bg-[#EDEFFF] dark:bg-[#242862]'
                    : 'border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] hover:border-[#D9DDE8] dark:hover:bg-[#292C58]'
                }`}
              >
                <span
                  className={`w-[32px] h-[32px] rounded-[8px] flex items-center justify-center mb-[10px] ${
                    options.gameMode === 'classic'
                      ? 'bg-[#4255FF]'
                      : 'bg-[#EDEFFF] dark:bg-[#2E3856]'
                  }`}
                >
                  <img
                    src={blastModeClassicIcon}
                    alt=""
                    className={`w-[18px] h-[18px] object-contain pointer-events-none select-none ${
                      options.gameMode === 'classic'
                        ? 'mix-blend-screen'
                        : 'invert opacity-60'
                    }`}
                  />
                </span>
                <span className="font-hurme text-[14px] font-semibold leading-[20px] text-[#282E3E] dark:text-white text-center">
                  Cổ điển
                </span>
                <span className="font-hurme mt-[4px] text-[12px] font-normal leading-[16px] text-[#586380] dark:text-[#A8B1D1] text-center">
                  Nhấp vào các tiểu hành tinh để bắn hạ chúng
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOptions((prev) => ({ ...prev, gameMode: 'typing' }))}
                className={`font-hurme rounded-[12px] py-[18px] px-[16px] border-2 flex flex-col items-center text-center transition cursor-pointer ${
                  options.gameMode === 'typing'
                    ? 'border-[#4255FF] bg-[#EDEFFF] dark:bg-[#242862]'
                    : 'border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] hover:border-[#D9DDE8] dark:hover:bg-[#292C58]'
                }`}
              >
                <span
                  className={`w-[32px] h-[32px] rounded-[8px] flex items-center justify-center mb-[10px] ${
                    options.gameMode === 'typing'
                      ? 'bg-[#4255FF]'
                      : 'bg-[#EDEFFF] dark:bg-[#2E3856]'
                  }`}
                >
                  <img
                    src={blastModeTypingIcon}
                    alt=""
                    className={`w-[18px] h-[18px] object-contain pointer-events-none select-none ${
                      options.gameMode === 'typing'
                        ? 'brightness-0 invert'
                        : 'mix-blend-multiply opacity-75 dark:brightness-0 dark:invert'
                    }`}
                  />
                </span>
                <span className="font-hurme text-[14px] font-semibold leading-[20px] text-[#282E3E] dark:text-white text-center">
                  Nhập
                </span>
                <span className="font-hurme mt-[4px] text-[12px] font-normal leading-[16px] text-[#586380] dark:text-[#A8B1D1] text-center">
                  Nhập câu trả lời trên các tiểu hành tinh để bắn nổ chúng
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleStartBlast(options)}
              className="font-hurme mt-[16px] h-[48px] w-full rounded-full bg-[#4255FF] hover:bg-[#3545E0] active:scale-[0.99] text-white text-[16px] font-semibold leading-[19.2px] transition cursor-pointer"
            >
              Chơi
            </button>

            <div className={`mt-[16px] grid gap-[16px] w-full ${friends.isFriendsMode ? 'grid-cols-1' : 'grid-cols-2'}`}>
              {!friends.isFriendsMode && (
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
              )}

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

      {/* SCREEN 2: Deep Space Blast Arena (Synced Header + Space Playfield) */}
      {phase === 'playing' && (
        <main className="flex-1 bg-[radial-gradient(ellipse_at_20%_25%,rgba(67,56,202,0.34),transparent_52%),radial-gradient(ellipse_at_82%_75%,rgba(124,58,237,0.28),transparent_55%),radial-gradient(ellipse_at_50%_50%,rgba(15,23,66,0.92),#05061B)] text-white flex flex-col relative select-none overflow-hidden">
          {/* Prompt Band (Color-synced with space block below, supports image-only & image+text prompts) + 6px Countdown Line */}
          <div className="relative bg-transparent px-4 py-3 sm:py-4 text-center z-20 min-h-[72px] flex items-center justify-center">
            {bannerPhase === 'none' &&
              currentPromptCard &&
              (() => {
                const promptMedia = parseCardMedia(currentPromptCard);
                const hasPromptImg = Boolean(promptMedia.termImageUrl);
                const hasPromptTxt = Boolean(promptMedia.termText && promptMedia.termText.trim());
                return (
                  <div className="flex items-center justify-center gap-4">
                    {hasPromptImg && (
                      <img
                        src={promptMedia.termImageUrl}
                        alt=""
                        decoding="async"
                        draggable={false}
                        className="block w-[92px] h-[64px] object-cover rounded-[6px] pointer-events-none select-none shadow-[0_2px_12px_rgba(0,0,0,0.35)]"
                      />
                    )}
                    {hasPromptTxt && (
                      <div className="text-[22px] sm:text-[26px] font-bold text-white tracking-tight drop-shadow-[0_0_14px_rgba(255,255,255,0.45)]">
                        {promptMedia.termText}
                      </div>
                    )}
                  </div>
                );
              })()}
            {/* 6px Countdown bar filling left-to-right; yellow on level clear, ice-blue when frozen, red when <= 5s */}
            <div className="absolute bottom-0 inset-x-0 h-[6px] bg-white/15">
              <div
                className={`h-full transition-colors duration-150 ${
                  isLevelGoalReached
                    ? 'bg-[#FFF04D]'
                    : isFrozen
                      ? 'bg-[#7DD3FC] shadow-[0_0_10px_rgba(125,211,252,0.85)]'
                      : secondsDisplay <= 5
                        ? 'bg-[#EF4444] shadow-[0_0_10px_rgba(239,68,68,0.85)]'
                        : 'bg-[#A5B4FC]'
                }`}
                style={{ width: isLevelGoalReached ? '100%' : `${100 - timeProgressPct}%` }}
              />
            </div>
          </div>

          {/* Yellow Level Complete / Level -> Goal Splash Overlay */}
          {bannerPhase !== 'none' && (
            <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
              <div
                key={`${bannerPhase}-${level}-${completedLevelInfo?.level || 0}`}
                className="animate-blast-level text-center px-6"
              >
                {bannerPhase === 'levelComplete' && completedLevelInfo ? (
                  <div>
                    <div className="text-[38px] sm:text-[50px] font-extrabold text-[#FFF04D] drop-shadow-[0_0_26px_rgba(255,240,77,0.8)] tracking-tight">
                      Level {completedLevelInfo.level} complete
                    </div>
                    <div className="mt-2 text-[20px] sm:text-[24px] font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] tabular-nums">
                      Tổng điểm: {animatedLevelTotalScore}
                    </div>
                  </div>
                ) : bannerPhase === 'level' ? (
                  <div className="text-[42px] sm:text-[56px] font-extrabold text-[#FFF04D] drop-shadow-[0_0_28px_rgba(255,240,77,0.85)] tracking-tight">
                    Level {level}
                  </div>
                ) : (
                  <div className="text-[30px] sm:text-[40px] font-extrabold text-[#FFF04D] drop-shadow-[0_0_28px_rgba(255,240,77,0.85)] tracking-tight">
                    Mục tiêu: {currentGoal} điểm
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Space Playfield */}
          <div
            ref={arenaRef}
            onMouseMove={handleArenaMouseMove}
            className="flex-1 relative overflow-hidden bg-transparent"
          >
            {/* Frosted-Ice Misty Freeze Border + Snowflakes Overlay (blinks in last 1.5s) */}
            {isFrozen && (
              <div
                className={`pointer-events-none absolute inset-0 z-30 shadow-[inset_0_0_78px_rgba(125,211,252,0.72),inset_0_0_28px_rgba(224,242,254,0.6)] ${
                  isFreezeBlinking ? 'animate-freeze-blink' : ''
                }`}
              >
                <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-sky-300/35 to-transparent blur-[2px]" />
                <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-sky-300/35 to-transparent blur-[2px]" />
                <div className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-sky-300/35 to-transparent blur-[2px]" />
                <div className="absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-sky-300/35 to-transparent blur-[2px]" />
                {[
                  { top: '6%', left: '4%', size: 'w-5 h-5', op: 'opacity-75' },
                  { top: '12%', right: '5%', size: 'w-6 h-6', op: 'opacity-80' },
                  { top: '34%', left: '2.5%', size: 'w-4 h-4', op: 'opacity-60' },
                  { top: '42%', right: '3%', size: 'w-5 h-5', op: 'opacity-65' },
                  { bottom: '18%', left: '5%', size: 'w-6 h-6', op: 'opacity-75' },
                  { bottom: '14%', right: '6%', size: 'w-5 h-5', op: 'opacity-70' },
                  { top: '5%', left: '28%', size: 'w-4 h-4', op: 'opacity-55' },
                  { top: '7%', right: '26%', size: 'w-4 h-4', op: 'opacity-55' },
                  { bottom: '8%', left: '34%', size: 'w-4 h-4', op: 'opacity-50' },
                  { bottom: '9%', right: '32%', size: 'w-4 h-4', op: 'opacity-50' },
                ].map((sf, idx) => (
                  <Snowflake
                    key={idx}
                    style={{ top: sf.top, bottom: sf.bottom, left: sf.left, right: sf.right }}
                    className={`absolute ${sf.size} ${sf.op} text-[#E0F2FE] drop-shadow-[0_0_6px_rgba(125,211,252,0.95)]`}
                  />
                ))}
              </div>
            )}
            {/* Blurred Pink Mist Around 4 Edges + 2s "MAX STREAK" Watermark (ONLY when streak >= 10) */}
            {!isFrozen && streak >= 10 && (
              <div className="pointer-events-none absolute inset-0 z-30 shadow-[inset_0_0_75px_rgba(232,121,249,0.58),inset_0_0_28px_rgba(240,171,252,0.45)] transition-opacity duration-300">
                <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-fuchsia-400/30 to-transparent blur-[2px]" />
                <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-fuchsia-400/30 to-transparent blur-[2px]" />
                <div className="absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-fuchsia-400/30 to-transparent blur-[2px]" />
                <div className="absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-fuchsia-400/30 to-transparent blur-[2px]" />
                {showMaxStreakWord && (
                  <div className="absolute inset-0 flex items-center justify-center animate-blast-level">
                    <span className="text-[34px] sm:text-[52px] font-black tracking-[0.22em] text-[#F0ABFC]/30 uppercase select-none">
                      MAX STREAK
                    </span>
                  </div>
                )}
              </div>
            )}
            {/* Deep Space Nebula Arcs, Distant Planets & Starfield */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <div className="absolute -left-28 top-10 w-[520px] h-[520px] rounded-full border-[44px] border-indigo-400/[0.04]" />
              <div className="absolute right-10 -bottom-24 w-[460px] h-[460px] rounded-full border-[48px] border-purple-400/[0.04]" />
              <div className="absolute left-[14%] top-[18%] w-40 h-40 rounded-full bg-indigo-500/10 blur-3xl" />
              <div className="absolute right-[16%] top-[28%] w-52 h-52 rounded-full bg-fuchsia-500/10 blur-3xl" />
              <div className="absolute left-[48%] bottom-[12%] w-64 h-36 rounded-full bg-cyan-500/10 blur-3xl" />
              {STAR_FIELD.map((s, idx) => (
                <span
                  key={s.id}
                  className={`absolute rounded-full ${
                    idx % 5 === 0
                      ? 'bg-cyan-200 shadow-[0_0_6px_rgba(165,243,252,0.9)]'
                      : idx % 3 === 0
                        ? 'bg-white shadow-[0_0_4px_rgba(255,255,255,0.8)]'
                        : 'bg-indigo-300'
                  }`}
                  style={{
                    left: `${s.left}%`,
                    top: `${s.top}%`,
                    width: `${s.size}px`,
                    height: `${s.size}px`,
                    opacity: s.opacity,
                  }}
                />
              ))}
            </div>

            {/* Countdown Timer Number Centered Below Prompt Bar */}
            <div className="relative z-10 pt-2 text-center">
              <span
                className={`text-[15px] font-bold tabular-nums transition-colors ${
                  isFrozen ? 'text-[#38BDF8]' : 'text-[#7A82B8]'
                }`}
              >
                {secondsDisplay}
              </span>
            </div>

            {/* Flying Pure-White Teardrop Bullet (Matches Quizlet Blast screenshots) */}
            {projectiles.map((bolt) => (
              <div
                key={bolt.id}
                style={{
                  left: `${bolt.x}%`,
                  top: `${bolt.y}%`,
                  transform: `translate(-50%, -50%) rotate(${bolt.angleDeg}deg)`,
                }}
                className="pointer-events-none absolute z-20"
              >
                <svg
                  viewBox="0 0 28 44"
                  fill="none"
                  className={`w-7 h-11 ${
                    isDoubleGunActive
                      ? 'drop-shadow-[0_0_12px_rgba(251,146,60,0.98)]'
                      : 'drop-shadow-[0_0_12px_rgba(255,255,255,0.98)]'
                  }`}
                >
                  <path
                    d="M14 2 C21 12 24 22 20.5 34 C18.5 40 9.5 40 7.5 34 C4 22 7 12 14 2 Z"
                    fill={isDoubleGunActive ? '#FDBA74' : '#FFFFFF'}
                    opacity="0.48"
                  />
                  <path
                    d="M14 5 C19 13 21 21 18.2 30 C16.6 35 11.4 35 9.8 30 C7 21 9 13 14 5 Z"
                    fill="#FFFFFF"
                  />
                </svg>
              </div>
            ))}

            {/* Floating Asteroids (inner shake wrapper so outer translate(-50%,-50%) never jumps) */}
            {bannerPhase === 'none' &&
              asteroids.map((asteroid) => {
                const len = (asteroid.label || '').length;
                const textCls =
                  len > 45
                    ? 'text-[12px] sm:text-[13px]'
                    : len > 20
                      ? 'text-[13.5px] sm:text-[15px]'
                      : 'text-[15px] sm:text-[17px]';

                return (
                  <button
                    key={asteroid.uid}
                    type="button"
                    onClick={() => handleBlastAsteroid(asteroid)}
                    style={{
                      left: `${asteroid.x}%`,
                      top: `${asteroid.y}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute z-10 w-[128px] h-[128px] sm:w-[152px] sm:h-[152px] ${
                      options.gameMode === 'typing' ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      asteroid.status === 'correct'
                        ? 'scale-110 opacity-0 transition-all duration-300 pointer-events-none'
                        : options.gameMode === 'typing'
                          ? ''
                          : 'hover:scale-105 transition-transform duration-150'
                    }`}
                  >
                    <div className="relative w-full h-full flex items-center justify-center p-4 text-center">
                      <AsteroidSvg status={asteroid.status} uid={asteroid.uid} isFrozen={isFrozen} />
                      {asteroid.imageUrl && (
                        <div
                          className="pointer-events-none absolute inset-[11.5%] rounded-full overflow-hidden z-[5] shadow-[0_7px_16px_rgba(8,6,36,0.72),0_2px_5px_rgba(8,6,36,0.55),0_0_0_2.5px_rgba(255,255,255,0.42)]"
                        >
                          <img
                            src={asteroid.imageUrl}
                            alt=""
                            decoding="async"
                            draggable={false}
                            className={`w-full h-full object-cover select-none ${
                              asteroid.label && asteroid.label.trim() ? 'opacity-55' : 'opacity-100'
                            }`}
                          />
                          {asteroid.label && asteroid.label.trim() && (
                            <div className="absolute inset-0 bg-[#16124A]/45" />
                          )}
                          {/* Convex 3D dome sheen & bevel rim overlay */}
                          <div
                            className="absolute inset-0 rounded-full"
                            style={{
                              background:
                                'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.10) 34%, rgba(255,255,255,0) 60%, rgba(12,10,48,0.42) 100%)',
                              boxShadow:
                                'inset 0 2.5px 5px rgba(255,255,255,0.48), inset 0 -6px 12px rgba(10,8,45,0.46)',
                            }}
                          />
                        </div>
                      )}
                      {aimTargetUid === asteroid.uid && (
                        <svg
                          viewBox="0 0 180 180"
                          fill="none"
                          className="pointer-events-none absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] z-20 drop-shadow-[0_0_12px_rgba(250,204,21,0.85)]"
                          aria-hidden="true"
                        >
                          <circle cx="90" cy="90" r="68" stroke="#FACC15" strokeWidth="3.5" />
                          <path d="M90 14 V28 M90 152 V166 M14 90 H28 M152 90 H166" stroke="#FACC15" strokeWidth="4" strokeLinecap="round" />
                          <path d="M26 42 V26 H42 M138 26 H154 V42 M26 138 V154 H42 M138 154 H154 V138" stroke="#4ADE80" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                      {asteroid.label && asteroid.label.trim() && (
                        <span
                          className={`relative z-10 ${textCls} font-semibold text-white leading-tight line-clamp-4 break-words drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]`}
                        >
                          {asteroid.label}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

            {/* Large Quizlet-style Cyan Crosshair Power-up Orb (Level 2+: Freeze / Laser / Double Gun / +7s) */}
            {bannerPhase === 'none' && powerupOrb && (
              <button
                type="button"
                onClick={handleBlastPowerup}
                style={{
                  left: `${powerupOrb.x}%`,
                  top: `${powerupOrb.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                title={
                  powerupOrb.type === 'freeze'
                    ? 'Đóng băng thời gian & thiên thạch (5s)!'
                    : powerupOrb.type === 'laser'
                      ? 'Lazer xanh dương: Bắn trúng nổ toàn bộ thiên thạch (5s)!'
                      : powerupOrb.type === 'time'
                        ? 'Cộng thêm +7 giây!'
                        : 'Súng đôi cam: Bắn 2 viên & gấp đôi điểm (5s)!'
                }
                className="group absolute z-20 w-[100px] h-[100px] sm:w-[116px] sm:h-[116px] rounded-full flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
              >
                <svg
                  viewBox="0 0 100 100"
                  fill="none"
                  className="absolute inset-0 w-full h-full drop-shadow-[0_0_16px_rgba(34,211,238,0.9)]"
                  aria-hidden="true"
                >
                  <circle cx="50" cy="50" r="38" fill="rgba(14,165,233,0.16)" stroke="#22D3EE" strokeWidth="4.5" />
                  <line x1="50" y1="4" x2="50" y2="18" stroke="#22D3EE" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="50" y1="82" x2="50" y2="96" stroke="#22D3EE" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="4" y1="50" x2="18" y2="50" stroke="#22D3EE" strokeWidth="4.5" strokeLinecap="round" />
                  <line x1="82" y1="50" x2="96" y2="50" stroke="#22D3EE" strokeWidth="4.5" strokeLinecap="round" />
                </svg>
                {powerupOrb.type === 'freeze' ? (
                  <Snowflake className="relative z-10 w-[52px] h-[52px] sm:w-14 sm:h-14 text-[#7DD3FC] drop-shadow-[0_0_8px_rgba(125,211,252,0.85)]" />
                ) : powerupOrb.type === 'laser' ? (
                  <Zap className="relative z-10 w-[52px] h-[52px] sm:w-14 sm:h-14 text-[#38BDF8] fill-[#38BDF8] drop-shadow-[0_0_10px_rgba(56,189,248,0.95)]" />
                ) : powerupOrb.type === 'time' ? (
                  <div className="relative z-10 flex flex-col items-center justify-center text-[#FDE047] drop-shadow-[0_0_8px_rgba(253,224,71,0.85)]">
                    <Clock className="w-10 h-10 sm:w-11 sm:h-11" />
                    <span className="text-[13px] font-black leading-none mt-0.5">+7s</span>
                  </div>
                ) : (
                  <svg
                    viewBox="0 0 40 40"
                    fill="none"
                    className="relative z-10 w-14 h-14 -rotate-25 drop-shadow-[0_0_8px_rgba(56,189,248,0.85)]"
                  >
                    <path d="M13 7 C17 14 18 22 15.5 29 C14.5 32 11.5 32 10.5 29 C8 22 9 14 13 7 Z" fill="#38BDF8" />
                    <path d="M27 7 C31 14 32 22 29.5 29 C28.5 32 25.5 32 24.5 29 C22 22 23 14 27 7 Z" fill="#38BDF8" />
                  </svg>
                )}
              </button>
            )}

            {/* Pure-White Laser Beam with Blue Glow & Energy Sparkles (Matches Screenshot) */}
            {laserBeams.map((beam) => (
              <svg
                key={beam.id}
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full z-25"
              >
                {beam.lines.map((ln, idx) => {
                  const dx = ln.x2 - ln.x1;
                  const dy = ln.y2 - ln.y1;
                  const len = Math.hypot(dx, dy) || 1;
                  const px = -dy / len;
                  const py = dx / len;
                  const sparkles = [
                    0.08, 0.14, 0.2, 0.26, 0.33, 0.4, 0.46, 0.52,
                    0.59, 0.65, 0.72, 0.78, 0.84, 0.9, 0.94, 0.97,
                  ].map((tPos, sIdx) => {
                    const side = sIdx % 2 === 0 ? 1 : -1;
                    const offset = (1.0 + (sIdx % 4) * 0.65) * side;
                    return {
                      cx: ln.x1 + dx * tPos + px * offset,
                      cy: ln.y1 + dy * tPos + py * offset,
                      r: sIdx % 3 === 0 ? 0.62 : 0.38,
                    };
                  });
                  return (
                    <g key={idx}>
                      <line
                        x1={ln.x1}
                        y1={ln.y1}
                        x2={ln.x2}
                        y2={ln.y2}
                        stroke="#C026D3"
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        opacity="0.34"
                      />
                      <line
                        x1={ln.x1}
                        y1={ln.y1}
                        x2={ln.x2}
                        y2={ln.y2}
                        stroke="#E879F9"
                        strokeWidth="2.3"
                        strokeLinecap="round"
                        opacity="0.72"
                      />
                      <line
                        x1={ln.x1}
                        y1={ln.y1}
                        x2={ln.x2}
                        y2={ln.y2}
                        stroke="#FFFFFF"
                        strokeWidth="1.05"
                        strokeLinecap="round"
                      />
                      {sparkles.map((sp, sIdx) => (
                        <circle
                          key={sIdx}
                          cx={sp.cx}
                          cy={sp.cy}
                          r={sp.r}
                          fill={sIdx % 2 === 0 ? '#F0ABFC' : '#E879F9'}
                          opacity="0.92"
                        />
                      ))}
                      {/* Muzzle flare */}
                      <circle cx={ln.x1} cy={ln.y1} r="2.2" fill="#E879F9" opacity="0.55" />
                      <circle cx={ln.x1} cy={ln.y1} r="1.1" fill="#FFFFFF" opacity="0.95" />
                      {/* Impact flare cluster */}
                      <circle cx={ln.x2} cy={ln.y2} r="3.4" fill="#D946EF" opacity="0.45" />
                      <circle cx={ln.x2} cy={ln.y2} r="2.1" fill="#F0ABFC" opacity="0.78" />
                      <circle cx={ln.x2} cy={ln.y2} r="1.15" fill="#FFFFFF" opacity="0.98" />
                    </g>
                  );
                })}
              </svg>
            ))}

            {/* Expanding Shockwave Pulse Ring (Triple-Shot Power-up #2) */}
            {shockwavePulses.map((pulse) => (
              <div
                key={pulse.id}
                style={{ left: `${pulse.x}%`, top: `${pulse.y}%` }}
                className="pointer-events-none absolute z-25 -translate-x-1/2 -translate-y-1/2"
              >
                <div className="w-24 h-24 rounded-full border-[5px] border-[#38BDF8] shadow-[0_0_32px_rgba(56,189,248,0.95),inset_0_0_24px_rgba(125,211,252,0.7)] animate-[ping_750ms_cubic-bezier(0,0,0.2,1)_forwards]" />
              </div>
            ))}

            {/* Squiggly Blue Shockwave + Center +Points Explosions */}
            {explosions.map((exp) => (
              <div
                key={exp.id}
                style={{ left: `${exp.x}%`, top: `${exp.y}%` }}
                className="pointer-events-none absolute z-30"
              >
                <div className="animate-blast-shockwave">
                  <SquigglyShockwaveSvg />
                </div>
                {(exp.sparks || []).map((s, idx) => (
                  <span
                    key={idx}
                    className="animate-blast-droplet absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: `${s.size}px`,
                      height: `${s.size}px`,
                      backgroundColor: s.color,
                      boxShadow: `0 0 10px ${s.color}`,
                      '--dx': `${s.dx}px`,
                      '--dy': `${s.dy}px`,
                    }}
                  />
                ))}
                <div className="animate-blast-score absolute left-1/2 top-1/2 text-[24px] sm:text-[28px] font-extrabold text-[#4ADE80] drop-shadow-[0_2px_10px_rgba(34,197,94,0.65)] whitespace-nowrap">
                  +{exp.points}
                </div>
              </div>
            ))}

            {/* Wrong Asteroid Hit: Clear Orange Rim Impact Ring + Droplets + Floating -2 */}
            {wrongBursts.map((burst) => (
              <div
                key={burst.id}
                style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
                className="pointer-events-none absolute z-30"
              >
                <span className="animate-blast-shockwave absolute -left-6 -top-6 w-12 h-12 rounded-full border-[3px] border-[#FF725B] shadow-[0_0_16px_rgba(255,114,91,0.9)]" />
                {burst.droplets.map((d, i) => (
                  <span
                    key={i}
                    className="animate-blast-droplet absolute rounded-full bg-[#FF725B] shadow-[0_0_8px_rgba(255,114,91,0.9)]"
                    style={{
                      width: `${d.size}px`,
                      height: `${d.size}px`,
                      '--dx': `${d.dx}px`,
                      '--dy': `${d.dy}px`,
                    }}
                  />
                ))}
                <div className="animate-blast-score absolute left-1/2 top-1/2 text-[22px] sm:text-[26px] font-extrabold text-[#FF725B] drop-shadow-[0_2px_10px_rgba(255,114,91,0.9)] whitespace-nowrap">
                  -{burst.penalty || 2}
                </div>
              </div>
            ))}

            {/* Typing Mode Input Bar (Matches Quizlet Screenshot: translucent dark slate pill over ship) */}
            {options.gameMode === 'typing' && bannerPhase === 'none' && (
              <form
                onSubmit={handleTypingSubmit}
                className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 w-[260px] sm:w-[330px]"
              >
                <input
                  ref={typingInputRef}
                  type="text"
                  value={typingInput}
                  onChange={(e) => handleTypingChange(e.target.value)}
                  placeholder="Gõ đáp án..."
                  className={`w-full h-11 px-5 rounded-full bg-[#3B4268]/85 backdrop-blur-sm text-center text-white placeholder-[#A3ABC9] text-[15px] font-semibold outline-none shadow-[0_6px_24px_rgba(0,0,0,0.35)] transition ${
                    typingMissShake ? 'ring-2 ring-[#FF725B]' : 'focus:ring-2 focus:ring-[#A5B4FC]/60'
                  }`}
                />
              </form>
            )}

            {/* Bottom-Left HUD: Level & Per-Level Score Progress (Matches Screenshot) */}
            <div className="absolute bottom-5 left-5 sm:left-7 z-20 w-[140px] sm:w-[168px]">
              <div className="flex items-center justify-between text-[14px] font-extrabold text-[#FDE047] tabular-nums">
                <span>{level}</span>
                <span>
                  {levelScore}/{currentGoal}
                </span>
              </div>
              <div className="mt-1.5 h-3 w-full rounded-full bg-white/15 border border-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isLevelGoalReached
                      ? 'bg-[#FFF04D] shadow-[0_0_12px_rgba(255,240,77,0.9)]'
                      : 'bg-[#FFF04D]'
                  }`}
                  style={{ width: isLevelGoalReached ? '100%' : `${levelProgressPct}%` }}
                />
              </div>
            </div>

            {/* Fixed Bottom-Center Starfighter (silhouette contour glow matching active power-up) */}
            <div
              className="absolute bottom-2 left-1/2 z-20 pointer-events-none transition-transform duration-100 ease-out"
              style={{ transform: `translateX(-50%) rotate(${shipAngle}deg)` }}
            >
              <div
                className="transition-all duration-200"
                style={
                  activePowerup
                    ? {
                        filter: `drop-shadow(0 0 3px ${activePowerup.color}) drop-shadow(0 0 11px ${activePowerup.color})`,
                      }
                    : undefined
                }
              >
                <ShipAvatarSvg skin={currentShip} className="w-24 h-24 sm:w-28 sm:h-28" />
              </div>
            </div>

            {/* Small Power-up Duration Progress Bar Directly Under the Ship */}
            {activePowerup && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-30 w-20 sm:w-24 h-2.5 rounded-full bg-[#090B1A]/90 border border-white/25 overflow-hidden shadow-md pointer-events-none">
                <div
                  className="h-full rounded-full transition-[width] duration-75"
                  style={{
                    width: `${activePowerup.pct}%`,
                    backgroundColor: activePowerup.color,
                  }}
                />
              </div>
            )}

            {/* Bottom-Right HUD: Streak Multiplier & 10-Segment Capsule Meter (Matches Screenshot) */}
            <div className="absolute bottom-5 right-5 sm:right-7 z-20 text-center">
              <div
                className={`text-[13px] font-bold ${
                  streak >= 10 ? 'text-[#F0ABFC] drop-shadow-[0_0_8px_rgba(232,121,249,0.85)]' : 'text-[#C4B5FD]'
                }`}
              >
                {streak >= 10
                  ? 'Max Streak ×3.0'
                  : streak > 0
                    ? `Streak ×${streakMultiplier}`
                    : 'Streak'}
              </div>
              <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#1C1145]/90 border border-[#7C3AED]/45 shadow-inner">
                {Array.from({ length: 10 }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`w-2 sm:w-2.5 h-2 rounded-[3px] transition-colors ${
                      idx < Math.min(10, streak)
                        ? 'bg-[#E879F9] shadow-[0_0_8px_rgba(232,121,249,0.85)]'
                        : 'bg-[#5B21B6]/55'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* SCREEN 3: Quizlet-Style Animated Result, Term Progress & Top 10 Leaderboard */}
      {phase === 'finished' && friends.isFriendsMode && (
        <StudyFriendsSummary
          friends={friends}
          modeKey="blast"
          setTitle={setDetail?.title || ''}
          cards={setDetail?.cards || []}
          yourScore={score}
          yourMissedCardIds={Array.from(new Set(wrongCardIdsRef.current))}
          onStudyAgain={() => handleStartBlast(options)}
          onClose={() => navigate(backToDetailUrl)}
        />
      )}
      {phase === 'finished' && !friends.isFriendsMode && (() => {
        const bestScore = Math.max(score, leaderboard?.entries?.[0]?.score || 0);
        const animScore = Math.round(score * animatedResultProgress);
        const animBest = Math.round(bestScore * animatedResultProgress);
        const scoreBarPct =
          bestScore > 0 ? Math.min(100, Math.max(4, (score / bestScore) * 100)) * animatedResultProgress : 0;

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
              {/* Top Title + Burnt-Orange Level Badge */}
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                  Làm tốt lắm!
                </h1>
                <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-2xl bg-[#C2410C] text-white flex flex-col items-center justify-center shadow-sm shrink-0">
                  <span className="text-[10px] font-extrabold tracking-widest uppercase opacity-90">
                    LEVEL
                  </span>
                  <span className="text-[26px] font-extrabold leading-none mt-0.5 tabular-nums">
                    {level}
                  </span>
                </div>
              </div>

              {/* Animated Score Count-Up + Crown Best Score + Animated Emerald Bar */}
              <div className="mt-5 flex items-end justify-between gap-4">
                <span className="text-[40px] sm:text-[48px] font-extrabold text-[#282E3E] dark:text-white leading-none tabular-nums">
                  {animScore}
                </span>
                <div className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#282E3E] dark:text-[#E2E8F0] tabular-nums">
                  <Crown className="w-4 h-4 text-[#FBBF24] fill-[#FBBF24]" />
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
                    onClick={() => handleStartBlast(options)}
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
                    const txt = `Mình vừa đạt ${score} điểm trong Bắn thiên thạch "${setDetail.title}"!`;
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
                    <div key={idx} className="h-14 rounded-xl bg-[#ECEFF5] dark:bg-[#202140] animate-pulse" />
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
                  <div className="rounded-xl border border-[#E2E6F0] dark:border-[#2E3856] bg-[#EFF1F6] dark:bg-[#202140] p-6 text-center text-sm text-[#586380]">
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

      {/* Options Modal */}
      {optionsOpen && (
        <div
          className="quizlet-popup-backdrop fixed inset-0 z-50 bg-[#282E3E]/60 flex items-start justify-center pt-[80px] pb-[80px] px-4"
          onClick={() => {
            setOpenOptionDropdown(null);
            setOptionsOpen(false);
          }}
        >
          <div
            className="quizlet-popup-drop-in font-hurme relative max-w-[784px] w-full max-h-[calc(100vh-160px)] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] flex flex-col overflow-hidden"
            onClick={(e) => {
              e.stopPropagation();
              setOpenOptionDropdown(null);
            }}
          >
            <button
              type="button"
              onClick={() => {
                setOpenOptionDropdown(null);
                setOptionsOpen(false);
              }}
              aria-label="Đóng tùy chọn"
              className="absolute top-5 right-6 z-10 w-10 h-10 rounded-full bg-[#F6F7FB]/90 hover:bg-[#EDEFF4] dark:bg-[#2E3856]/80 dark:hover:bg-[#3A466B] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-6 h-6" strokeWidth={2.05} />
            </button>

            <div className="flex-1 overflow-y-auto modal-soft-scrollbar px-[32px] pt-[48px] pb-6">
              <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white tracking-normal text-left">
                Tùy chọn
              </h2>

              {phase === 'playing' && (
                <div className="mt-[16px] rounded-[16px] bg-[#FFF9E3] dark:bg-[#3A3219] p-[16px] font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-[#FEF3C7] text-left">
                  Thay đổi tùy chọn giữa ván chơi sẽ đặt lại tiến độ và khởi động lại trò chơi.
                </div>
              )}

              <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
                {/* Row 1: Game Mode */}
                <div className="pt-[20px] pb-[28px] flex items-center justify-between gap-4">
                  <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                    Chế độ chơi
                  </div>
                  <PillSelect
                    value={draftOptions.gameMode}
                    onChange={(val) => setDraftOptions((prev) => ({ ...prev, gameMode: val }))}
                    highlightBlue
                    minWidthClass="min-w-[110px]"
                    menuWidthClass="w-[256px]"
                    isOpen={openOptionDropdown === 'gameMode'}
                    onToggle={() =>
                      setOpenOptionDropdown((prev) => (prev === 'gameMode' ? null : 'gameMode'))
                    }
                    onClose={() => setOpenOptionDropdown(null)}
                    options={[
                      { value: 'classic', label: 'Cổ điển' },
                      { value: 'typing', label: 'Nhập' },
                    ]}
                  />
                </div>

                {/* Row 2: Asteroid Speed */}
                <div className="pt-[20px] pb-[20px] flex items-center justify-between gap-4">
                  <div>
                    <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Tốc độ tiểu hành tinh
                    </div>
                    <p className="mt-[8px] font-hurme text-[14px] font-normal leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Thay đổi tốc độ di chuyển của các tiểu hành tinh
                    </p>
                  </div>
                  <PillSelect
                    value={draftOptions.asteroidSpeed}
                    onChange={(val) => setDraftOptions((prev) => ({ ...prev, asteroidSpeed: val }))}
                    minWidthClass="min-w-[112px]"
                    menuWidthClass="w-[256px]"
                    isOpen={openOptionDropdown === 'asteroidSpeed'}
                    onToggle={() =>
                      setOpenOptionDropdown((prev) =>
                        prev === 'asteroidSpeed' ? null : 'asteroidSpeed'
                      )
                    }
                    onClose={() => setOpenOptionDropdown(null)}
                    options={[
                      { value: 'slow', label: 'Chậm' },
                      { value: 'normal', label: 'Thường' },
                      { value: 'fast', label: 'Nhanh' },
                    ]}
                  />
                </div>

                {/* Row 3: Number of answers */}
                <div className="pt-[20px] pb-[20px] flex items-center justify-between gap-4">
                  <div>
                    <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Số câu trả lời
                    </div>
                    <p className="mt-[8px] font-hurme text-[14px] font-normal leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Chọn số phương án trả lời để hiển thị cùng một lúc
                    </p>
                  </div>
                  <PillSelect
                    value={draftOptions.answerCount}
                    onChange={(val) => setDraftOptions((prev) => ({ ...prev, answerCount: val }))}
                    minWidthClass="min-w-[68px]"
                    menuWidthClass="w-[256px]"
                    isOpen={openOptionDropdown === 'answerCount'}
                    onToggle={() =>
                      setOpenOptionDropdown((prev) =>
                        prev === 'answerCount' ? null : 'answerCount'
                      )
                    }
                    onClose={() => setOpenOptionDropdown(null)}
                    options={[
                      { value: '4', label: '4' },
                      { value: '5', label: '5' },
                      { value: '6', label: '6' },
                    ]}
                  />
                </div>

                {/* Row 4: Duration */}
                <div className="pt-[20px] pb-[20px] flex items-center justify-between gap-4">
                  <div>
                    <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Thời lượng trò chơi
                    </div>
                    <p className="mt-[8px] font-hurme text-[14px] font-normal leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Chọn xem bạn có bao nhiêu thời gian để ghi điểm
                    </p>
                  </div>
                  <PillSelect
                    value={draftOptions.durationSec}
                    onChange={(val) => setDraftOptions((prev) => ({ ...prev, durationSec: val }))}
                    minWidthClass="min-w-[84px]"
                    menuWidthClass="w-[256px]"
                    openUp
                    isOpen={openOptionDropdown === 'durationSec'}
                    onToggle={() =>
                      setOpenOptionDropdown((prev) =>
                        prev === 'durationSec' ? null : 'durationSec'
                      )
                    }
                    onClose={() => setOpenOptionDropdown(null)}
                    options={[
                      { value: '30', label: '30s' },
                      { value: '60', label: '60s' },
                      { value: '90', label: '90s' },
                      { value: '120', label: '120 giây' },
                      { value: '150', label: '150 giây' },
                      { value: '180', label: '180 giây' },
                    ]}
                  />
                </div>

                {/* Row 5: Sound Effects */}
                <div className="pt-[20px] pb-[24px] flex items-center justify-between gap-4">
                  <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                    Hiệu ứng âm thanh
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftOptions((prev) => ({ ...prev, soundEffects: !prev.soundEffects }))
                    }
                    className="w-10 h-10 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center transition cursor-pointer"
                  >
                    {draftOptions.soundEffects ? (
                      <Volume2 className="w-5 h-5" />
                    ) : (
                      <VolumeX className="w-5 h-5" />
                    )}
                  </button>
                </div>

                {/* Row 6: Disable AI */}
                <div className="pt-[20px] pb-[12px] flex items-center justify-between gap-6">
                  <div>
                    <div className="font-hurme text-[16px] font-semibold leading-[24px] text-[#282E3E] dark:text-white">
                      Tắt tính năng AI
                    </div>
                    <p className="mt-[8px] font-hurme text-[14px] font-normal leading-[20px] text-[#586380] dark:text-[#A8B1D1]">
                      Ngừng dùng AI để sinh câu hỏi và chấm đáp án tự luận. Câu hỏi sẽ lấy trực tiếp từ bộ thẻ và chấm không dùng AI.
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
                      setOpenOptionDropdown(null);
                      setOptionsOpen(false);
                      finishBlastGame();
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
                  onClick={() => {
                    setOpenOptionDropdown(null);
                    setOptionsOpen(false);
                  }}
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

      {/* How to Play Modal (Scroll reduced by 6px: pb-[26px]) */}
      {howToPlayOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A082D]/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setHowToPlayOpen(false)}
        >
          <div
            className="relative max-w-[757px] w-full h-[422px] sm:h-[456px] rounded-2xl bg-white dark:bg-[#202140] overflow-hidden shadow-[0_24px_60px_rgba(10,8,45,0.32)] flex flex-col animate-modal-drop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setHowToPlayOpen(false)}
              aria-label="Đóng hướng dẫn"
              className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-white hover:bg-[#F6F7FB] text-[#282E3E] shadow-md flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div ref={howToScrollRef} className="flex-1 overflow-y-auto modal-soft-scrollbar">
              <div className="h-[276px] sm:h-[304px] w-full bg-[#090B2A]">
                <img
                  src={currentHowToStep.image}
                  alt={currentHowToStep.titleClassic}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="px-6 sm:px-8 pt-6 pb-[26px]">
                <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                  {options.gameMode === 'classic'
                    ? currentHowToStep.titleClassic
                    : currentHowToStep.titleTyping}
                </h2>
                <p className="mt-[27px] text-[17px] sm:text-[18px] text-[#586380] dark:text-[#A8B1D1] leading-relaxed">
                  {options.gameMode === 'classic'
                    ? currentHowToStep.descriptionClassic
                    : currentHowToStep.descriptionTyping}
                </p>
              </div>
            </div>

            <div className="px-6 sm:px-8 py-3.5 border-t border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-1.5">
                {HOW_TO_PLAY_STEPS.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 rounded-full transition-all ${
                      idx === howToPlayStep
                        ? 'w-5 bg-[#4255FF]'
                        : 'w-2 bg-[#D9DDE8] dark:bg-[#2E3856]'
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                {howToPlayStep > 0 && (
                  <button
                    type="button"
                    onClick={() => setHowToPlayStep((prev) => Math.max(0, prev - 1))}
                    className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-sm font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Quay lại</span>
                  </button>
                )}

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
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Blast"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />
    </div>
  );
}
