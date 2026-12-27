import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Settings,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import LiveBarsIcon, { MatchLiveIcon } from './LiveBarsIcon';
import { BlastRocketIcon } from '../games/BlastSpaceAssets';
import TeamMascotIcon, { getTeamThemeColor } from './TeamMascotIcon';
import UserAvatar from '../common/UserAvatar';
import { playMatchVictorySound } from '../../utils/soundEffects';
import liveSoundEngine from '../../utils/liveSoundEngine';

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

function ConfettiCelebration() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 4300);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-40"
      aria-hidden="true"
    >
      {CONFETTI_PIECES.map((piece, idx) => (
        <span
          key={idx}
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

function resolveAvatarSrc(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';
  try {
    const origin = new URL(apiUrl, window.location.origin).origin;
    return `${origin}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  } catch {
    return trimmed;
  }
}

/**
 * Festive Quizlet-style Golden Trophy + Confetti Ribbons illustration (Screenshots 1, 2, 4, 7).
 */
function CelebrationTrophyArt() {
  return (
    <svg
      width="128"
      height="114"
      viewBox="0 0 124 112"
      fill="none"
      aria-hidden="true"
      className="shrink-0 select-none"
    >
      {/* Confetti ribbons & shapes */}
      <path
        d="M28 20C36 12 47 12 55 18"
        stroke="#D946EF"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M14 40C20 36 25 42 32 38"
        stroke="#FB923C"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M96 22C102 27 98 34 105 39"
        stroke="#34D399"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M26 70C20 65 21 57 28 57C33 57 33 64 27 67L22 77"
        stroke="#38BDF8"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="74" y="12" width="8" height="6" rx="1.5" transform="rotate(28 74 12)" fill="#4255FF" />
      <rect x="92" y="74" width="9" height="6" rx="1.5" transform="rotate(-32 92 74)" fill="#FACC15" />
      <rect x="57" y="96" width="8" height="5" rx="1.5" transform="rotate(8 57 96)" fill="#EC4899" />
      <path d="M84 32L90 25" stroke="#FB7185" strokeWidth="3.5" strokeLinecap="round" />

      {/* Sparkle rays above cup */}
      <path d="M64 23V28M54 26L57 30M74 26L71 30" stroke="#FACC15" strokeWidth="2.8" strokeLinecap="round" />

      {/* Trophy handles */}
      <path
        d="M46 44H39C35.5 44 34 48 35.5 52C37.5 57 43 60 49 60"
        stroke="#FACC15"
        strokeWidth="4.8"
        strokeLinecap="round"
      />
      <path
        d="M82 44H89C92.5 44 94 48 92.5 52C90.5 57 85 60 79 60"
        stroke="#FACC15"
        strokeWidth="4.8"
        strokeLinecap="round"
      />

      {/* Trophy cup body */}
      <g transform="rotate(8 64 58)">
        <path
          d="M45 36H83L79 60C77.5 69 71.2 74 64 74C56.8 74 50.5 69 49 60L45 36Z"
          fill="#FFD426"
        />
        <rect x="60" y="72" width="8" height="14" rx="2" fill="#F59E0B" />
        <path d="M49 85H79L82 93H46L49 85Z" fill="#EC4899" />
        <circle cx="64" cy="53" r="8" stroke="#EC4899" strokeWidth="3" />
        <path d="M68 57L72 61" stroke="#EC4899" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * Golden Crown icon for 1st place in "Tổng điểm" tab.
 */
function WinnerCrownBadge() {
  return (
    <span className="w-8 h-8 rounded-full bg-[#FFF7D6] flex items-center justify-center shrink-0">
      <svg width="18" height="14" viewBox="0 0 18 14" fill="none" aria-hidden="true">
        <path
          d="M1.5 12L0.5 3.5L5.5 7L9 1.5L12.5 7L17.5 3.5L16.5 12H1.5Z"
          fill="#FACC15"
          stroke="#F59E0B"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/**
 * Multi-segment SVG Donut Chart for Tab 3 ("Số liệu nhóm" — Screenshots 4 & 5).
 */
function TermProgressDonut({ total, segments }) {
  const size = 208;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#EDEFF4"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          segments.map((seg) => {
            if (seg.count <= 0) return null;
            const fraction = seg.count / total;
            const dashLength = fraction * circumference;
            const dashOffset = -cumulativeFraction * circumference;
            cumulativeFraction += fraction;
            return (
              <circle
                key={seg.key}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
              />
            );
          })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
        <span className="text-[40px] font-extrabold text-[#282E3E] dark:text-white leading-none tabular-nums">
          {total}
        </span>
        <span className="mt-1.5 text-[14.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
          Thuật ngữ
        </span>
      </div>
    </div>
  );
}

/**
 * Quizlet-faithful 3-Tab Classic Live Results Page:
 * - Host (Screenshots 1–6): Header has (+, Mute, Settings, X) + 2 wide CTA pills ("Chơi lại" | "Hoạt động mới").
 * - Participant (Screenshot 7): Header has only (X), no CTA pills.
 * - Tab 3 ("Số liệu nhóm"): Donut chart + 4 accuracy buckets (0–25%, 25–75%, 75–100%, Chưa bắt đầu)
 *   with expandable 3-column table (Đúng | Thuật ngữ | Định nghĩa) matching Screenshot 6.
 */
export default function ClassicLiveGameResultsView({
  room,
  myParticipantId,
  myTeamName,
  isHost,
  muted,
  onToggleMute,
  onOpenOptions,
  onOpenChooseSet,
  onPlayAgain,
  onNewActivity,
  onRequestQuit,
}) {
  const [activeTab, setActiveTab] = useState('scores'); // 'scores' | 'personal' | 'stats'
  const [cardIdx, setCardIdx] = useState(0);
  const [expandedBuckets, setExpandedBuckets] = useState({});
  const fanfarePlayedRef = useRef(false);

  // Stop dramatic gameplay BGM and play the cheerful celebration fanfare on Results mount
  useEffect(() => {
    liveSoundEngine.stopBgm();
    if (fanfarePlayedRef.current) return;
    fanfarePlayedRef.current = true;
    if (!muted) {
      playMatchVictorySound();
    }
  }, [muted]);

  const isBlastLive = room?.gameMode === 'BLAST_LIVE';
  const isMatchLive = room?.gameMode === 'MATCH_RACE_1V1';
  const isTeamMode = room?.gameMode === 'TEAM_LIVE';
  const participants = room?.participants || [];
  const teamStandings = room?.teamStandings || [];
  const cardStats = room?.cardStats || [];
  const attemptReviews = room?.attemptReviews || [];

  const rankedBlastPlayers = useMemo(() => {
    if (!isBlastLive) return [];
    return [...participants].sort((a, b) => {
      const diff = (b.score ?? 0) - (a.score ?? 0);
      if (diff !== 0) return diff;
      return (a.nickname || '').localeCompare(b.nickname || '');
    });
  }, [isBlastLive, participants]);

  const groupedBlastPlayers = useMemo(() => {
    if (!isBlastLive) return [];
    const map = new Map();
    rankedBlastPlayers.forEach((p) => {
      const gName = p.teamName || 'Group 1';
      if (!map.has(gName)) map.set(gName, []);
      map.get(gName).push(p);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [isBlastLive, rankedBlastPlayers]);

  const winnerTitle = useMemo(() => {
    if (isBlastLive) {
      return 'Bắn thiên thạch tuyệt vời! Dưới đây là điểm cuối cùng.';
    }
    if (isTeamMode) {
      const winTeam = room?.winnerTeamName || teamStandings[0]?.teamName || 'Chiến thắng';
      return `Chúc mừng Đội ${winTeam}!`;
    }
    const winPlayer = room?.winnerName || participants[0]?.nickname || 'Người chiến thắng';
    return `Chúc mừng ${winPlayer}!`;
  }, [isBlastLive, isTeamMode, room?.winnerTeamName, room?.winnerName, teamStandings, participants]);

  const winnerSubtitle = useMemo(() => {
    if (!isTeamMode || isBlastLive) return '';
    const winTeamObj =
      teamStandings.find((t) => t.teamName === room?.winnerTeamName) || teamStandings[0];
    const names = winTeamObj?.memberNicknames || [];
    if (names.length === 0) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} và ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} và ${names[names.length - 1]}`;
  }, [isBlastLive, isTeamMode, room?.winnerTeamName, teamStandings]);

  // Tab 2 ("Kết quả của bạn"): filter initial attempts for user's team (or individual user)
  const myAttemptCards = useMemo(() => {
    const filtered = attemptReviews.filter((r) =>
      isTeamMode && myTeamName
        ? r.teamName === myTeamName
        : r.participantId === myParticipantId
    );
    if (filtered.length > 0) return filtered;

    return cardStats
      .filter((cs) => cs.correctCount > 0 || cs.wrongCount > 0)
      .map((cs) => ({
        cardId: cs.cardId,
        term: cs.term,
        definition: cs.definition,
        prompt: cs.prompt,
        correctAnswer: cs.correctAnswer,
        selectedAnswer: '',
        correct: cs.wrongCount === 0,
      }));
  }, [attemptReviews, cardStats, isTeamMode, myTeamName, myParticipantId]);

  useEffect(() => {
    if (cardIdx >= myAttemptCards.length) {
      setCardIdx(0);
    }
  }, [cardIdx, myAttemptCards.length]);

  useEffect(() => {
    if (activeTab !== 'personal' || myAttemptCards.length <= 1) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft') {
        setCardIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setCardIdx((i) => Math.min(myAttemptCards.length - 1, i + 1));
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [activeTab, myAttemptCards.length]);

  // Tab 3 ("Số liệu nhóm" — Screenshots 4, 5, 6):
  // Exact Quizlet accuracy thresholds: 0–25% (Often missed), 25–75% (Sometimes missed), 75–100% (Rarely missed), Not started
  const statsData = useMemo(() => {
    const buckets = {
      oftenWrong: [],
      sometimesWrong: [],
      rarelyWrong: [],
      notStarted: [],
    };

    cardStats.forEach((c) => {
      const rightCnt = c.correctCount || 0;
      const wrongCnt = c.wrongCount || 0;
      const total = rightCnt + wrongCnt;
      if (total === 0) {
        buckets.notStarted.push({ ...c, accuracyPct: null });
        return;
      }
      const accuracyPct = Math.round((rightCnt * 100) / total);
      const enriched = { ...c, accuracyPct };
      if (accuracyPct < 25) {
        buckets.oftenWrong.push(enriched);
      } else if (accuracyPct < 75) {
        buckets.sometimesWrong.push(enriched);
      } else {
        buckets.rarelyWrong.push(enriched);
      }
    });

    const totalCards = cardStats.length;
    const pct = (n) => (totalCards > 0 ? Math.round((n * 100) / totalCards) : 0);

    return {
      totalCards,
      categories: [
        {
          key: 'oftenWrong',
          label: 'Thường sai',
          description: 'Người chơi trả lời đúng các thuật ngữ này 0–25% số lần.',
          count: buckets.oftenWrong.length,
          percent: pct(buckets.oftenWrong.length),
          color: '#FF725E',
          badgeBg: '#FF725E',
          badgeText: '#282E3E',
          showAccuracyCol: true,
          items: buckets.oftenWrong,
        },
        {
          key: 'sometimesWrong',
          label: 'Đôi lúc sai',
          description: 'Người chơi trả lời đúng các thuật ngữ này 25–75% số lần.',
          count: buckets.sometimesWrong.length,
          percent: pct(buckets.sometimesWrong.length),
          color: '#FFD426',
          badgeBg: '#FFD426',
          badgeText: '#282E3E',
          showAccuracyCol: true,
          items: buckets.sometimesWrong,
        },
        {
          key: 'rarelyWrong',
          label: 'Ít khi sai',
          description: 'Người chơi trả lời đúng các thuật ngữ này 75–100% số lần.',
          count: buckets.rarelyWrong.length,
          percent: pct(buckets.rarelyWrong.length),
          color: '#4EE0A3',
          badgeBg: '#4EE0A3',
          badgeText: '#282E3E',
          showAccuracyCol: true,
          items: buckets.rarelyWrong,
        },
        {
          key: 'notStarted',
          label: 'Chưa bắt đầu',
          description: 'Các thuật ngữ này chưa xuất hiện trong lượt chơi vừa rồi.',
          count: buckets.notStarted.length,
          percent: pct(buckets.notStarted.length),
          color: '#939BB4',
          badgeBg: '#939BB4',
          badgeText: '#282E3E',
          showAccuracyCol: false,
          items: buckets.notStarted,
        },
      ],
    };
  }, [cardStats]);

  const toggleBucket = (key) => {
    setExpandedBuckets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeCard = myAttemptCards[cardIdx] || null;

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] flex flex-col">
      <ConfettiCelebration />
      {/* Top Header: Host has (+, Mute, Settings, X) [Screenshots 1–6]; Participant has only (X) [Screenshot 7] */}
      <header className="h-[64px] px-5 sm:px-7 border-b border-[#EDEFF4] dark:border-[#2E3856] grid grid-cols-3 items-center shrink-0 bg-white dark:bg-[#0A082D]">
        <div className="flex items-center">
          <button
            type="button"
            onClick={onRequestQuit}
            aria-label={isMatchLive ? 'Elearn Match Live' : isBlastLive ? 'Elearn Blast Live' : 'Elearn Live'}
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            {isMatchLive ? (
              <MatchLiveIcon className="w-6 h-6 shrink-0" />
            ) : isBlastLive ? (
              <BlastRocketIcon className="w-6 h-6 shrink-0" />
            ) : (
              <LiveBarsIcon className="w-6 h-6 shrink-0" />
            )}
          </button>
        </div>

        <div className="text-center truncate px-2">
          <h1 className="text-[17px] sm:text-[18px] font-bold text-[#282E3E] dark:text-white truncate">
            {room?.setTitle || 'Kết quả Classic Live'}
          </h1>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          {isHost && (
            <>
              <button
                type="button"
                onClick={onOpenChooseSet}
                title="Chọn học phần khác"
                aria-label="Chọn học phần"
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                <Plus className="w-5 h-5" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-[19px] h-[19px]" strokeWidth={2.2} />
                ) : (
                  <Volume2 className="w-[19px] h-[19px]" strokeWidth={2.2} />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenOptions}
                aria-label="Tùy chọn trò chơi"
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                <Settings className="w-[19px] h-[19px]" strokeWidth={2.2} />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onRequestQuit}
            aria-label="Đóng"
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={2.3} />
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[974px] mx-auto px-5 sm:px-8 pt-[47px] pb-16">
        {/* Celebration Hero Banner — visible across all 3 tabs */}
        <div
          className={`flex items-center justify-between gap-6 ${
            isHost ? 'pb-6' : 'pb-[23px]'
          }`}
        >
          <div>
            <h2 className="text-[26px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight">
              {winnerTitle}
            </h2>
            {winnerSubtitle && (
              <p className="mt-2.5 text-[15px] font-normal text-[#586380] dark:text-[#A8B1D1]">
                {winnerSubtitle}
              </p>
            )}
          </div>
          <CelebrationTrophyArt />
        </div>

        {/* Host-only 2-Column Wide Action Pills (Screenshots 1, 2, 4): "Chơi lại" & "Hoạt động mới" */}
        {isHost && (
          <div className="mt-2 mb-[55px] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={onPlayAgain}
              className="h-[50px] w-full rounded-full bg-[#4255FF] hover:bg-[#3142E6] text-white text-[15px] font-bold flex items-center justify-center transition cursor-pointer"
            >
              Chơi lại
            </button>
            <button
              type="button"
              onClick={onNewActivity}
              className="h-[50px] w-full rounded-full bg-[#ECEFFF] hover:bg-[#E0E5FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] text-[15px] font-bold flex items-center justify-center transition cursor-pointer"
            >
              Hoạt động mới
            </button>
          </div>
        )}

        {/* Underline Tabs (3 tabs for Classic Live; 4 tabs with "Điểm theo người chơi" for Blast Live) */}
        <div className="border-b-[3px] border-[#E6E9F2] dark:border-[#2E3856] flex items-center gap-7 overflow-x-auto">
          {[
            { id: 'scores', label: 'Tổng điểm' },
            ...(isBlastLive ? [{ id: 'players', label: 'Điểm theo người chơi' }] : []),
            { id: 'personal', label: 'Kết quả của bạn' },
            { id: 'stats', label: 'Số liệu nhóm' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-3 text-[14.5px] font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'text-[#282E3E] dark:text-white'
                    : 'text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white'
                }`}
              >
                <span>{tab.label}</span>
                {active && (
                  <span className="absolute -bottom-[3px] inset-x-0 h-[3px] rounded-full bg-[#4255FF]" />
                )}
              </button>
            );
          })}
        </div>

        {/* =================================================================== */}
        {/* TAB 1: TỔNG ĐIỂM (Grouped by Group 1... for Blast; Teams/Players for Classic) */}
        {/* =================================================================== */}
        {activeTab === 'scores' &&
          (isBlastLive ? (
            <div className="mt-7 space-y-8">
              {groupedBlastPlayers.map(([groupName, members]) => (
                <div key={groupName}>
                  <h3 className="text-[18px] font-extrabold text-[#282E3E] dark:text-white mb-4">
                    {groupName}
                  </h3>
                  <div className="space-y-3">
                    {members.map((p, idx) => {
                      const scoreVal = p.score ?? 0;
                      const isMine = Boolean(myParticipantId && p.participantId === myParticipantId);
                      const avatarSrc = resolveAvatarSrc(p.avatarUrl);
                      return (
                        <div
                          key={p.participantId}
                          className={`h-[62px] px-5 rounded-[12px] bg-white dark:bg-[#202140] flex items-center justify-between gap-4 transition ${
                            isMine
                              ? 'border-[2px] border-[#FF4D94] shadow-[0_4px_14px_rgba(255,77,148,0.08)]'
                              : 'border border-transparent hover:bg-[#F9FAFD] dark:hover:bg-[#282A4D]'
                          }`}
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            {idx === 0 && scoreVal > 0 ? (
                              <WinnerCrownBadge />
                            ) : scoreVal === 0 ? (
                              <span className="w-8 text-center text-[16px] font-bold text-[#586380] dark:text-[#A8B1D1] shrink-0">
                                -
                              </span>
                            ) : (
                              <span
                                className={`w-7 h-7 rounded-full ${
                                  idx === 1 ? 'bg-[#FF8A3D]' : 'bg-[#6374FF]'
                                } text-white text-[13px] font-extrabold flex items-center justify-center shrink-0`}
                              >
                                {idx + 1}
                              </span>
                            )}
                            {avatarSrc ? (
                              <UserAvatar src={avatarSrc} fullName={p.nickname} username={p.nickname} size="xs" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#939BB4] flex items-center justify-center shrink-0">
                                <UserIcon className="w-4 h-4" />
                              </div>
                            )}
                            <span className="text-[16px] font-bold text-[#282E3E] dark:text-white truncate">
                              {p.nickname}
                            </span>
                          </div>
                          <span className="text-[16px] font-extrabold text-[#282E3E] dark:text-white tabular-nums shrink-0">
                            {scoreVal}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {(isTeamMode ? teamStandings : participants).map((item, idx) => {
                const label = isTeamMode ? item.teamName : item.nickname;
                const progressVal = item.currentProgress ?? 0;
                const isMine = isTeamMode
                  ? Boolean(myTeamName && item.teamName === myTeamName)
                  : Boolean(myParticipantId && item.participantId === myParticipantId);
                const hasCrown = idx === 0 && progressVal > 0;
                const ringColor = getTeamThemeColor(
                  typeof item.teamIndex === 'number' ? item.teamIndex : idx
                );
                const playerAvatarSrc = !isTeamMode ? resolveAvatarSrc(item.avatarUrl) : null;

                return (
                  <div
                    key={isTeamMode ? item.teamName : item.participantId}
                    className={`h-[62px] px-5 rounded-[12px] bg-white dark:bg-[#202140] flex items-center justify-between gap-4 transition ${
                      isMine
                        ? 'border-[2px] border-[#FF4D94] shadow-[0_4px_14px_rgba(255,77,148,0.08)]'
                        : 'border border-transparent hover:bg-[#F9FAFD] dark:hover:bg-[#282A4D]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {hasCrown ? (
                        <WinnerCrownBadge />
                      ) : (
                        <div
                          className="w-8 h-8 rounded-full overflow-hidden shrink-0 flex items-center justify-center"
                          style={{ border: `2.5px solid ${ringColor}` }}
                        >
                          {isTeamMode ? (
                            <TeamMascotIcon teamName={item.teamName} size={28} />
                          ) : playerAvatarSrc ? (
                            <UserAvatar
                              src={playerAvatarSrc}
                              fullName={item.nickname}
                              username={item.nickname}
                              size="xs"
                              className="!w-full !h-full !border-0"
                            />
                          ) : (
                            <div className="w-full h-full bg-[#E5E8F0] text-[#939BB4] flex items-center justify-center">
                              <UserIcon className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                      )}
                      <span className="text-[16px] font-bold text-[#282E3E] dark:text-white truncate">
                        {label}
                      </span>
                    </div>

                    <span className="text-[16px] font-extrabold text-[#282E3E] dark:text-white tabular-nums shrink-0">
                      {progressVal}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}

        {/* TAB 1B (Blast Live only): ĐIỂM THEO NGƯỜI CHƠI */}
        {isBlastLive && activeTab === 'players' && (
          <div className="mt-6 space-y-3">
            {rankedBlastPlayers.map((p, idx) => {
              const scoreVal = p.score ?? 0;
              const isMine = Boolean(myParticipantId && p.participantId === myParticipantId);
              const avatarSrc = resolveAvatarSrc(p.avatarUrl);
              return (
                <div
                  key={p.participantId}
                  className={`h-[62px] px-5 rounded-[12px] bg-white dark:bg-[#202140] flex items-center justify-between gap-4 transition ${
                    isMine
                      ? 'border-[2px] border-[#FF4D94] shadow-[0_4px_14px_rgba(255,77,148,0.08)]'
                      : 'border border-transparent hover:bg-[#F9FAFD] dark:hover:bg-[#282A4D]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {idx === 0 && scoreVal > 0 ? (
                      <WinnerCrownBadge />
                    ) : scoreVal === 0 ? (
                      <span className="w-8 text-center text-[16px] font-bold text-[#586380] dark:text-[#A8B1D1] shrink-0">
                        -
                      </span>
                    ) : (
                      <span
                        className={`w-7 h-7 rounded-full ${
                          idx === 1 ? 'bg-[#FF8A3D]' : 'bg-[#6374FF]'
                        } text-white text-[13px] font-extrabold flex items-center justify-center shrink-0`}
                      >
                        {idx + 1}
                      </span>
                    )}
                    {avatarSrc ? (
                      <UserAvatar src={avatarSrc} fullName={p.nickname} username={p.nickname} size="xs" />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#939BB4] flex items-center justify-center shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                    )}
                    <span className="text-[16px] font-bold text-[#282E3E] dark:text-white truncate">
                      {p.nickname}
                    </span>
                  </div>
                  <span className="text-[16px] font-extrabold text-[#282E3E] dark:text-white tabular-nums shrink-0">
                    {scoreVal}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 2: KẾT QUẢ CỦA BẠN (Screenshots 2 & 3)                          */}
        {/* =================================================================== */}
        {activeTab === 'personal' && (
          <div className="mt-6">
            {!activeCard ? (
              <div className="rounded-[18px] border border-[#EDEFF4] dark:border-[#2E3856] p-10 text-center">
                <p className="text-[15.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                  Chưa có câu trả lời nào được ghi nhận trong lượt chơi này.
                </p>
              </div>
            ) : (
              <>
                {/* Smooth, graceful horizontal sliding card viewport (24px gap between cards, zero peek at rest) */}
                <div className="overflow-hidden w-full">
                  <div
                    className="flex gap-6 transition-transform duration-[540ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                    style={{
                      transform: `translate3d(calc(-${cardIdx} * (100% + 24px)), 0, 0)`,
                    }}
                  >
                    {myAttemptCards.map((card, i) => (
                      <div key={card.cardId ?? i} className="w-full shrink-0 box-border">
                        <div
                          className={`w-full min-h-[430px] flex flex-col rounded-[18px] bg-white dark:bg-[#202140] px-8 sm:px-10 py-8 sm:py-9 box-border transition-colors ${
                            card.correct
                              ? 'border-[2px] border-[#5EEAD4]'
                              : 'border-[2px] border-[#FFB26B]'
                          }`}
                        >
                          <div className="flex-1 flex flex-col justify-start">
                            <h3
                              className={`text-[28px] sm:text-[30px] font-extrabold tracking-tight ${
                                card.correct ? 'text-[#34D399]' : 'text-[#FF8A3D]'
                              }`}
                            >
                              {card.correct ? 'Đúng!' : 'Đang học'}
                            </h3>

                            <p className="mt-5 text-[18px] font-extrabold text-[#282E3E] dark:text-white">
                              {card.prompt || card.term}
                            </p>
                            <p className="mt-2.5 text-[17px] font-normal text-[#282E3E] dark:text-[#EDEFF4] leading-relaxed">
                              {card.correctAnswer || card.definition}
                            </p>
                          </div>

                          {!card.correct && card.selectedAnswer && (
                            <>
                              <hr className="border-0 h-[2px] bg-[#E2E6F0] dark:bg-[#2E3856] my-0" />
                              <div className="flex-1 flex flex-col justify-start pt-6">
                                <p className="text-[13.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                                  Câu trả lời ban đầu
                                </p>
                                <p className="mt-2 text-[17px] font-normal text-[#282E3E] dark:text-[#EDEFF4] leading-relaxed">
                                  {card.selectedAnswer}
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Carousel Pager */}
                <div className="mt-6 flex items-center justify-center gap-[36px]">
                  <button
                    type="button"
                    disabled={cardIdx <= 0}
                    onClick={() => setCardIdx((i) => Math.max(0, i - 1))}
                    aria-label="Thẻ trước"
                    className="w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] disabled:opacity-40 flex items-center justify-center text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="text-[14px] font-bold text-[#282E3E] dark:text-white tabular-nums min-w-[44px] text-center">
                    {cardIdx + 1}/{myAttemptCards.length}
                  </span>
                  <button
                    type="button"
                    disabled={cardIdx >= myAttemptCards.length - 1}
                    onClick={() => setCardIdx((i) => Math.min(myAttemptCards.length - 1, i + 1))}
                    aria-label="Thẻ tiếp theo"
                    className="w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] disabled:opacity-40 flex items-center justify-center text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* =================================================================== */}
        {/* TAB 3: SỐ LIỆU NHÓM (Screenshots 4, 5, 6)                           */}
        {/* =================================================================== */}
        {activeTab === 'stats' && (
          <div className="mt-7">
            <h3 className="text-[19px] font-extrabold text-[#282E3E] dark:text-white">
              Tiến trình thuật ngữ
            </h3>

            {/* Donut Chart + 4 Percentage Bars */}
            <div className="mt-6 flex flex-col sm:flex-row items-center gap-8 sm:gap-12">
              <TermProgressDonut total={statsData.totalCards} segments={statsData.categories} />

              <div className="flex-1 w-full space-y-4">
                {statsData.categories.map((cat) => (
                  <div
                    key={cat.key}
                    className="grid grid-cols-[152px_48px_1fr] sm:grid-cols-[176px_48px_1fr] items-center gap-3"
                  >
                    <span className="text-[14px] font-bold text-[#282E3E] dark:text-white">
                      {cat.label}
                    </span>
                    <span className="text-[14px] font-extrabold text-[#282E3E] dark:text-white text-right tabular-nums">
                      {cat.percent}%
                    </span>
                    <div className="h-[10px] rounded-full bg-[#EDEFF4] dark:bg-[#202140] overflow-hidden">
                      {cat.percent > 0 && (
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(4, cat.percent)}%`,
                            backgroundColor: cat.color,
                          }}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 4 Expandable Category Accordions with Accuracy | Term | Definition Table (Screenshot 6) */}
            <div className="mt-10 divide-y divide-[#EDEFF4] dark:divide-[#2E3856] border-t border-b border-[#EDEFF4] dark:border-[#2E3856]">
              {statsData.categories.map((cat) => {
                const isOpen = Boolean(expandedBuckets[cat.key]);
                return (
                  <div key={cat.key}>
                    <button
                      type="button"
                      onClick={() => toggleBucket(cat.key)}
                      className="w-full py-4 px-1 flex items-center justify-between gap-4 hover:bg-[#F9FAFD] dark:hover:bg-[#171936] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className="w-9 h-9 rounded-[10px] text-[14.5px] font-extrabold flex items-center justify-center shrink-0 tabular-nums"
                          style={{
                            backgroundColor: cat.badgeBg,
                            color: cat.badgeText,
                          }}
                        >
                          {cat.count}
                        </span>
                        <span className="text-[15.5px] font-bold text-[#282E3E] dark:text-white">
                          {cat.label}
                        </span>
                      </div>

                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                          isOpen
                            ? 'bg-white dark:bg-[#202140] border border-[#8E9BFF] text-[#282E3E] dark:text-white'
                            : 'bg-[#F6F7FB] dark:bg-[#202140] text-[#586380] dark:text-[#D9DDE8]'
                        }`}
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    {isOpen && (
                      <div className="pb-6 pt-1 px-1">
                        <p className="text-[14px] text-[#586380] dark:text-[#A8B1D1]">
                          {cat.description}
                        </p>

                        {cat.items.length > 0 && (
                          <div className="mt-5 pl-2 sm:pl-4">
                            {/* Column Headers matching Screenshot 6 */}
                            <div
                              className={`grid ${
                                cat.showAccuracyCol
                                  ? 'grid-cols-[72px_1fr] sm:grid-cols-[84px_230px_1fr]'
                                  : 'grid-cols-1 sm:grid-cols-[250px_1fr]'
                              } gap-x-6 pb-3 text-[12.5px] font-semibold text-[#586380] dark:text-[#A8B1D1]`}
                            >
                              {cat.showAccuracyCol && <span>Đúng</span>}
                              <span>Thuật ngữ</span>
                              <span className="hidden sm:block">Định nghĩa</span>
                            </div>

                            <div className="space-y-5">
                              {cat.items.map((card) => (
                                <div
                                  key={card.cardId}
                                  className={`grid ${
                                    cat.showAccuracyCol
                                      ? 'grid-cols-[72px_1fr] sm:grid-cols-[84px_230px_1fr]'
                                      : 'grid-cols-1 sm:grid-cols-[250px_1fr]'
                                  } gap-x-6 gap-y-1 items-start`}
                                >
                                  {cat.showAccuracyCol && (
                                    <span className="text-[14.5px] font-bold text-[#282E3E] dark:text-white tabular-nums">
                                      {card.accuracyPct ?? 0}%
                                    </span>
                                  )}
                                  <span className="text-[14.5px] font-bold text-[#282E3E] dark:text-white leading-relaxed">
                                    {card.term}
                                  </span>
                                  <span
                                    className={`text-[14.5px] text-[#282E3E] dark:text-[#D9DDE8] leading-relaxed ${
                                      cat.showAccuracyCol ? 'col-start-2 sm:col-start-auto' : ''
                                    }`}
                                  >
                                    {card.definition}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
