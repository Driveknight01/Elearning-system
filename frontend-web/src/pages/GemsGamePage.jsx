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
  Settings,
  Share,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import flashcardApi from '../api/flashcardApi';
import gamesApi from '../api/gamesApi';
import charmsStep1Swap from '../assets/charms-step-1-swap.png';
import charmsStep2Moves from '../assets/charms-step-2-moves.png';
import charmsStep3Numbered from '../assets/charms-step-3-numbered.jpg';
import charmsStep4Question from '../assets/charms-step-4-question.png';
import charmsStep5Bomb from '../assets/charms-step-5-bomb.jpg';
import charmsStep6Rocks from '../assets/charms-step-6-rocks.png';
import charmsStep7ClearRocks from '../assets/charms-step-7-clear-rocks.jpg';
import charmsStep8Overload from '../assets/charms-step-8-overload.jpg';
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
  playBlocksWrongSound,
  playMatchVictorySound,
  playRockThudSound,
  unlockAudio,
} from '../utils/soundEffects';

const ROWS = 9;
const COLS = 6;
const INITIAL_MOVES = 10;
const MAX_MOVES = 30;
const OVERLOAD_TARGET = 10; // extra moves needed beyond 30 to unleash board surge

const GEM_TYPES = ['cyan', 'indigo', 'pink', 'green', 'yellow', 'orange'];

const HOW_TO_PLAY_STEPS = [
  {
    key: 'swap',
    title: 'Hoán đổi để ghép cặp',
    body: 'Hoán đổi hai viên đá liền kề bằng cách kéo. Xếp thẳng hàng 3 viên cùng loại để xóa chúng và ghi điểm!',
    image: charmsStep1Swap,
    bg: 'bg-[#121258]',
  },
  {
    key: 'moves',
    title: 'Mỗi lượt đổi đều quan trọng',
    body: 'Mỗi lần hoán đổi sẽ giảm bộ đếm lượt đi 1. Khi về 0, trò chơi kết thúc — vì vậy hãy tính toán kỹ từng nước đi.',
    image: charmsStep2Moves,
    bg: 'bg-[#080736]',
  },
  {
    key: 'numbered',
    title: 'Nhận thêm lượt đi',
    body: 'Ghép các viên đá có đánh số để nhận thêm lượt. Con số trên viên đá chính là số lượt bạn có thể nhận được.',
    image: charmsStep3Numbered,
    bg: 'bg-[#121258]',
  },
  {
    key: 'question',
    title: 'Trả lời để chơi tiếp',
    body: 'Các viên đá có số sẽ mở ra một câu hỏi. Trả lời đúng để nhận cả lượt đi thưởng và điểm thưởng.',
    image: charmsStep4Question,
    bg: 'bg-[#121258]',
  },
  {
    key: 'bomb',
    title: 'Tạo viên đá bom',
    body: 'Nối 4 viên đá giống nhau trở lên để tạo ra viên đá bom cực mạnh. Ghép viên bom để nổ tung cả một vùng và ghi điểm lớn!',
    image: charmsStep5Bomb,
    bg: 'bg-[#121258]',
  },
  {
    key: 'rocks',
    title: 'Cẩn thận với tảng đá',
    body: 'Khi bạn tiến sâu hơn, các tảng đá sẽ bắt đầu xuất hiện. Chúng bị khóa chặt tại chỗ và không thể hoán đổi.',
    image: charmsStep6Rocks,
    bg: 'bg-[#121258]',
  },
  {
    key: 'clear-rocks',
    title: 'Phá hủy tảng đá',
    body: 'Phá hủy tảng đá bằng cách kích nổ viên đá bom ngay bên cạnh chúng. Lên kế hoạch ghép để mở đường!',
    image: charmsStep7ClearRocks,
    bg: 'bg-[#121258]',
  },
  {
    key: 'overload',
    title: 'Kích hoạt quá tải',
    body: 'Khi chạm giới hạn lượt tối đa, bạn sẽ bắt đầu tích đầy thanh quá tải. Tích đầy thanh để giải phóng luồng năng lượng quét sạch bàn chơi!',
    image: charmsStep8Overload,
    bg: 'bg-[#080736]',
  },
];

let uidCounter = 1;
function nextGemUid() {
  uidCounter += 1;
  return `g-${Date.now()}-${uidCounter}`;
}

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createRandomGem(allowNumbered = true, allowRock = false) {
  if (allowRock && Math.random() < 0.05) {
    return {
      uid: nextGemUid(),
      type: 'rock',
      isRock: true,
      isBomb: false,
      bonusMoves: 0,
    };
  }
  const type = GEM_TYPES[Math.floor(Math.random() * GEM_TYPES.length)];
  const hasBonus = allowNumbered && Math.random() < 0.16;
  const bonusChoices = [2, 3, 4, 4, 5];
  return {
    uid: nextGemUid(),
    type,
    isRock: false,
    isBomb: false,
    bonusMoves: hasBonus ? bonusChoices[Math.floor(Math.random() * bonusChoices.length)] : 0,
  };
}

function createInitialBoard() {
  const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      let gem = createRandomGem(true, false);
      let guard = 0;
      while (
        guard < 25 &&
        ((c >= 2 &&
          board[r][c - 1]?.type === gem.type &&
          board[r][c - 2]?.type === gem.type) ||
          (r >= 2 &&
            board[r - 1][c]?.type === gem.type &&
            board[r - 2][c]?.type === gem.type))
      ) {
        gem = createRandomGem(true, false);
        guard += 1;
      }
      board[r][c] = gem;
    }
  }
  // Ensure at least 5 numbered gems exist on starting board (matches screenshot)
  let numberedCount = 0;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (board[r][c].bonusMoves > 0) numberedCount += 1;
    }
  }
  while (numberedCount < 5) {
    const rr = Math.floor(Math.random() * ROWS);
    const cc = Math.floor(Math.random() * COLS);
    if (board[rr][cc].bonusMoves === 0) {
      board[rr][cc].bonusMoves = [2, 3, 4, 5][Math.floor(Math.random() * 4)];
      numberedCount += 1;
    }
  }
  return board;
}

function findMatchGroups(board) {
  const groups = [];
  // Horizontal runs
  for (let r = 0; r < ROWS; r += 1) {
    let c = 0;
    while (c < COLS) {
      const cell = board[r][c];
      if (!cell || cell.isRock) {
        c += 1;
        continue;
      }
      let end = c + 1;
      while (end < COLS && board[r][end] && !board[r][end].isRock && board[r][end].type === cell.type) {
        end += 1;
      }
      const len = end - c;
      if (len >= 3) {
        const coords = [];
        for (let k = c; k < end; k += 1) coords.push([r, k]);
        groups.push({ type: cell.type, coords, length: len });
      }
      c = end;
    }
  }
  // Vertical runs
  for (let c = 0; c < COLS; c += 1) {
    let r = 0;
    while (r < ROWS) {
      const cell = board[r][c];
      if (!cell || cell.isRock) {
        r += 1;
        continue;
      }
      let end = r + 1;
      while (end < ROWS && board[end][c] && !board[end][c].isRock && board[end][c].type === cell.type) {
        end += 1;
      }
      const len = end - r;
      if (len >= 3) {
        const coords = [];
        for (let k = r; k < end; k += 1) coords.push([k, c]);
        groups.push({ type: cell.type, coords, length: len });
      }
      r = end;
    }
  }
  return groups;
}

function hasAnyValidSwap(board) {
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const curr = board[r][c];
      if (!curr || curr.isRock) continue;
      if (curr.isBomb) return true;
      const dirs = [
        [0, 1],
        [1, 0],
      ];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= ROWS || nc >= COLS) continue;
        const other = board[nr][nc];
        if (!other || other.isRock) continue;
        if (other.isBomb) return true;
        // Simulate swap
        const test = board.map((row) => [...row]);
        test[r][c] = other;
        test[nr][nc] = curr;
        if (findMatchGroups(test).length > 0) return true;
      }
    }
  }
  return false;
}

function applyGravityAndRefill(board, allowRocks) {
  const dropWave = Date.now() + Math.random();
  const next = board.map((row) =>
    row.map((cell) => (cell ? { ...cell, dropRows: 0 } : null))
  );
  let rockCount = 0;
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (next[r][c]?.isRock) rockCount += 1;
    }
  }

  for (let c = 0; c < COLS; c += 1) {
    let writeR = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r -= 1) {
      if (next[r][c] !== null) {
        if (writeR !== r) {
          next[writeR][c] = {
            ...next[r][c],
            dropRows: writeR - r,
            dropWave,
          };
          next[r][c] = null;
        }
        writeR -= 1;
      }
    }
    const spawnCount = writeR + 1;
    for (let r = writeR; r >= 0; r -= 1) {
      const canSpawnRock = allowRocks && rockCount < 3;
      const gem = createRandomGem(true, canSpawnRock);
      if (gem.isRock) rockCount += 1;
      next[r][c] = {
        ...gem,
        dropRows: Math.max(1, spawnCount),
        dropWave,
      };
    }
  }
  return next;
}

function getComboTheme(comboCount) {
  if (comboCount >= 6) {
    return {
      border: '#6B127A',
      color: '#6B127A',
      glow: 'rgba(107, 18, 122, 0.35)',
    };
  }
  if (comboCount >= 4) {
    return {
      border: '#1E1B5E',
      color: '#1E1B5E',
      glow: 'rgba(30, 27, 94, 0.32)',
    };
  }
  if (comboCount >= 2) {
    return {
      border: '#4F5DFF',
      color: '#4F5DFF',
      glow: 'rgba(79, 93, 255, 0.35)',
    };
  }
  return {
    border: null,
    color: '#5B65F5',
    glow: null,
  };
}

function ClassicFacetedCharmSvg({ className = 'w-[73px] h-[81px]' }) {
  return (
    <svg
      viewBox="0 0 73 81"
      fill="none"
      shapeRendering="geometricPrecision"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <clipPath id="gemsReadyClip">
          <rect x="0" y="0" width="73" height="81" rx="14" />
        </clipPath>
      </defs>
      <g clipPath="url(#gemsReadyClip)">
        {/* Base royal blue corners */}
        <rect x="0" y="0" width="73" height="81" fill="#4255FF" />

        {/* Left & Right bright cyan facets */}
        <polygon points="0,24 10.5,14 10.5,67 0,57" fill="#4ECBFF" />
        <polygon points="73,24 62.5,14 62.5,67 73,57" fill="#4ECBFF" />

        {/* Top & Bottom soft periwinkle facets */}
        <polygon points="24,0 49,0 62.5,14 10.5,14" fill="#9BA6FF" />
        <polygon points="10.5,67 62.5,67 49,81 24,81" fill="#9BA6FF" />

        {/* Inner ice-cyan square table */}
        <rect x="10.5" y="14" width="52" height="53" fill="#C9F3FF" />

        {/* Crisp white top-left highlight triangle */}
        <polygon points="10.5,14 36.5,14 10.5,41" fill="#FFFFFF" />

        {/* Subtle pale bottom-right highlight triangle */}
        <polygon points="62.5,47 62.5,67 45,67" fill="#EEFCFF" />
      </g>
    </svg>
  );
}

function GemSvg({ gem }) {
  if (!gem) return null;

  if (gem.isRock) {
    return (
      <svg viewBox="0 0 56 56" fill="none" className="w-full h-full drop-shadow-[0_2px_3px_rgba(15,23,42,0.18)]">
        <polygon points="28,5 45,12 50,29 42,46 25,51 10,42 6,24 14,10" fill="#94A3B8" />
        <polygon points="28,5 45,12 36,24 18,22 14,10" fill="#A3E635" />
        <polygon points="14,10 18,22 11,29 6,24" fill="#84CC16" />
        <polygon points="45,12 50,29 40,30 36,24" fill="#65A30D" />
        <polygon points="18,22 36,24 40,30 29,40 12,35" fill="#CBD5E1" />
        <polygon points="29,40 40,30 50,29 42,46 25,51" fill="#64748B" />
        <polygon points="12,35 29,40 25,51 10,42" fill="#475569" />
      </svg>
    );
  }

  const strokeTextColor = {
    cyan: '#0284C7',
    indigo: '#4338CA',
    pink: '#A21CAF',
    green: '#047857',
    yellow: '#A16207',
    orange: '#C2410C',
  }[gem.type] || '#282E3E';

  const bombRingColor = {
    cyan: '#0095D9',
    indigo: '#4255FF',
    pink: '#D91CD1',
    green: '#0F9F6E',
    yellow: '#CA8A04',
    orange: '#E8590C',
  }[gem.type] || '#4255FF';

  const renderShape = () => {
    const bombStroke = gem.isBomb ? bombRingColor : 'none';
    const bombStrokeW = gem.isBomb ? 3.2 : 0;

    switch (gem.type) {
      case 'cyan':
        // Quizlet exact: soft pillowed cushion square; bomb keeps exact interior + pulsing colored rim
        return (
          <svg viewBox="0 0 60 60" fill="none" className="w-full h-full">
            <path
              d="M11 8.5C20 5.5 40 5.5 49 8.5C53.5 16 55 23 55 30C55 37 53.5 44 49 51.5C40 54.5 20 54.5 11 51.5C6.5 44 5 37 5 30C5 23 6.5 16 11 8.5Z"
              fill="url(#qzCyanBase)"
              stroke={bombStroke}
              strokeWidth={bombStrokeW}
            />
            <polygon points="11,8.5 30,6 49,8.5 30,30" fill="#DDFBFF" fillOpacity="0.45" />
            <polygon points="49,8.5 55,30 49,51.5 30,30" fill="#32D4F7" fillOpacity="0.24" />
            <polygon points="11,51.5 30,54 49,51.5 30,30" fill="#0CA8DC" fillOpacity="0.28" />
            <ellipse cx="35" cy="24" rx="16" ry="15" fill="url(#qzWhiteSheen)" opacity="0.72" />
            <defs>
              <radialGradient id="qzCyanBase" cx="58%" cy="38%" r="65%">
                <stop offset="0%" stopColor="#D6FBFF" />
                <stop offset="48%" stopColor="#6CEBFC" />
                <stop offset="82%" stopColor="#26CAEE" />
                <stop offset="100%" stopColor="#13AEE0" />
              </radialGradient>
              <radialGradient id="qzWhiteSheen" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>
          </svg>
        );
      case 'indigo':
        // Quizlet exact: soft rounded beveled square; bomb keeps exact interior + pulsing colored rim
        return (
          <svg viewBox="0 0 60 60" fill="none" className="w-full h-full">
            <rect
              x="6.5"
              y="6.5"
              width="47"
              height="47"
              rx="11"
              fill="url(#qzIndigoBase)"
              stroke={bombStroke}
              strokeWidth={bombStrokeW}
            />
            <polygon points="14,6.5 46,6.5 42,13 18,13" fill="#B9C1FF" fillOpacity="0.65" />
            <polygon points="6.5,14 13,18 13,42 6.5,46" fill="#909BFF" fillOpacity="0.55" />
            <polygon points="53.5,14 47,18 47,42 53.5,46" fill="#7680F7" fillOpacity="0.55" />
            <polygon points="14,53.5 46,53.5 42,47 18,47" fill="#636DF2" fillOpacity="0.6" />
            <rect x="13" y="13" width="34" height="34" rx="5.5" fill="url(#qzIndigoInner)" />
            <defs>
              <linearGradient id="qzIndigoBase" x1="8" y1="6" x2="52" y2="54" gradientUnits="userSpaceOnUse">
                <stop stopColor="#9CA6FF" />
                <stop offset="0.55" stopColor="#808AF8" />
                <stop offset="1" stopColor="#636CF0" />
              </linearGradient>
              <radialGradient id="qzIndigoInner" cx="58%" cy="40%" r="65%">
                <stop offset="0%" stopColor="#F5F7FF" />
                <stop offset="55%" stopColor="#DAE1FD" />
                <stop offset="100%" stopColor="#ABB4FF" />
              </radialGradient>
            </defs>
          </svg>
        );
      case 'pink':
        // Quizlet exact: luminous round magenta jewel; bomb keeps exact interior + pulsing colored rim
        return (
          <svg viewBox="0 0 60 60" fill="none" className="w-full h-full">
            <circle
              cx="30"
              cy="30"
              r="23.5"
              fill="url(#qzPinkBase)"
              stroke={bombStroke}
              strokeWidth={bombStrokeW}
            />
            <polygon points="30,6.5 47,14 53.5,30 47,46 30,53.5 13,46 6.5,30 13,14" fill="#FFFFFF" fillOpacity="0.12" />
            <polygon points="30,13 43,21 43,39 30,47 17,39 17,21" fill="#FDE6FD" fillOpacity="0.32" />
            <ellipse cx="35" cy="24" rx="14" ry="13" fill="url(#qzPinkSheen)" />
            <defs>
              <radialGradient id="qzPinkBase" cx="58%" cy="38%" r="64%">
                <stop offset="0%" stopColor="#FFE6FE" />
                <stop offset="38%" stopColor="#F99BFF" />
                <stop offset="76%" stopColor="#E63BE8" />
                <stop offset="100%" stopColor="#BD15C9" />
              </radialGradient>
              <radialGradient id="qzPinkSheen" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>
          </svg>
        );
      case 'green':
        // Quizlet exact: soft rounded emerald shield triangle; bomb keeps exact interior + pulsing colored rim
        return (
          <svg viewBox="0 0 60 60" fill="none" className="w-full h-full">
            <path
              d="M7 13.5C18.5 7.5 41.5 7.5 53 13.5C50.8 29.5 41 44.5 30 54.5C19 44.5 9.2 29.5 7 13.5Z"
              fill="url(#qzGreenBase)"
              stroke={bombStroke}
              strokeWidth={bombStrokeW}
            />
            <path d="M13 16.5C21 12.5 39 12.5 47 16.5C44 28 37 39 30 46.5C23 39 16 28 13 16.5Z" fill="#D5FFF2" fillOpacity="0.34" />
            <path d="M15 15L39 15L27 38L15 15Z" fill="#FFFFFF" fillOpacity="0.22" />
            <ellipse cx="34" cy="23" rx="13" ry="11" fill="url(#qzGreenSheen)" />
            <defs>
              <radialGradient id="qzGreenBase" cx="56%" cy="35%" r="68%">
                <stop offset="0%" stopColor="#D7FFF3" />
                <stop offset="44%" stopColor="#6BE8BE" />
                <stop offset="80%" stopColor="#2CC490" />
                <stop offset="100%" stopColor="#169D70" />
              </radialGradient>
              <radialGradient id="qzGreenSheen" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.68" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>
          </svg>
        );
      case 'yellow':
        // Quizlet exact: soft vertical almond marquise; bomb keeps exact interior + pulsing colored rim
        return (
          <svg viewBox="0 0 60 60" fill="none" className="w-full h-full">
            <path
              d="M30 4.5C42 12 48.5 21.5 48.5 30C48.5 38.5 42 48 30 55.5C18 48 11.5 38.5 11.5 30C11.5 21.5 18 12 30 4.5Z"
              fill="url(#qzYellowBase)"
              stroke={bombStroke}
              strokeWidth={bombStrokeW}
            />
            <polygon points="30,4.5 44,20 30,30 16,20" fill="#FFFDE0" fillOpacity="0.4" />
            <polygon points="30,55.5 44,40 30,30 16,40" fill="#A8891E" fillOpacity="0.26" />
            <path d="M30 12C36.5 17 40 23 40 30C40 37 36.5 43 30 48C23.5 43 20 37 20 30C20 23 23.5 17 30 12Z" fill="#FFFCE0" fillOpacity="0.34" />
            <ellipse cx="33" cy="24" rx="10" ry="12" fill="url(#qzYellowSheen)" />
            <defs>
              <radialGradient id="qzYellowBase" cx="56%" cy="38%" r="65%">
                <stop offset="0%" stopColor="#FFFDE0" />
                <stop offset="48%" stopColor="#F7EA78" />
                <stop offset="82%" stopColor="#DFC73B" />
                <stop offset="100%" stopColor="#B49322" />
              </radialGradient>
              <radialGradient id="qzYellowSheen" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>
          </svg>
        );
      case 'orange':
      default:
        // Quizlet exact: tall chamfered octagon; bomb keeps exact interior + pulsing colored rim
        return (
          <svg viewBox="0 0 60 60" fill="none" className="w-full h-full">
            <polygon
              points="18,5.5 42,5.5 49.5,13 49.5,47 42,54.5 18,54.5 10.5,47 10.5,13"
              fill="url(#qzOrangeBase)"
              stroke={bombStroke}
              strokeWidth={bombStrokeW}
            />
            <polygon points="18,5.5 42,5.5 38,13 22,13" fill="#FFF1DF" fillOpacity="0.62" />
            <polygon points="10.5,13 18,17 18,43 10.5,47" fill="#F8AD4B" fillOpacity="0.45" />
            <polygon points="49.5,13 42,17 42,43 49.5,47" fill="#E37F1C" fillOpacity="0.48" />
            <polygon points="18,54.5 42,54.5 38,47 22,47" fill="#D96E11" fillOpacity="0.52" />
            <rect x="18" y="13" width="24" height="34" rx="4" fill="url(#qzOrangeInner)" />
            <defs>
              <linearGradient id="qzOrangeBase" x1="10" y1="6" x2="50" y2="54" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFCA7A" />
                <stop offset="0.5" stopColor="#F99F38" />
                <stop offset="1" stopColor="#DF7214" />
              </linearGradient>
              <radialGradient id="qzOrangeInner" cx="58%" cy="38%" r="68%">
                <stop offset="0%" stopColor="#FFF8EE" />
                <stop offset="52%" stopColor="#FDE2C2" />
                <stop offset="100%" stopColor="#FBB862" />
              </radialGradient>
            </defs>
          </svg>
        );
    }
  };

  return (
    <div
      style={gem.isBomb ? { '--bomb-glow': bombRingColor } : undefined}
      className={`relative w-full h-full flex items-center justify-center ${
        gem.isBomb ? 'animate-bomb-charm' : ''
      }`}
    >
      <div className="relative z-10 w-full h-full">{renderShape()}</div>
      {gem.bonusMoves > 0 && (
        <span
          style={{
            WebkitTextStroke: `2px ${strokeTextColor}`,
            paintOrder: 'stroke fill',
          }}
          className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[17px] sm:text-[18px] font-black text-white drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.28)]"
        >
          {gem.bonusMoves}
        </span>
      )}
    </div>
  );
}

function ClassicGeometricBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg
        viewBox="0 0 420 340"
        fill="none"
        className="absolute -top-6 -left-6 w-[280px] sm:w-[400px] h-auto text-[#F3F4FF] dark:text-[#141748]"
      >
        <path
          d="M0 0H295C275 56 260 110 245 148C298 158 318 190 315 245C312 298 265 316 205 294C135 268 70 250 0 264V0Z"
          fill="currentColor"
        />
      </svg>

      <svg
        viewBox="0 0 480 420"
        fill="none"
        className="absolute -bottom-10 -right-10 w-[300px] sm:w-[440px] h-auto text-[#F3F4FF] dark:text-[#141748]"
      >
        <circle cx="340" cy="340" r="245" stroke="currentColor" strokeWidth="92" />
      </svg>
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
      <ellipse cx="63" cy="63" rx="7.5" ry="22" transform="rotate(30 63 63)" fill="#F4B427" />
      <path d="M46 60c-8-2.5-13-10-10-18 1.8-5.2 8.5-4.6 9.2.6.8 5.2-6.8 7.8-12.5 5" stroke="#2563EB" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M58 46c-3-9 2-18 10-22 4.5-2.2 9 .5 7.5 4.8-1.2 3.4-6.2 3.2-7-.4" stroke="#38BDF8" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M45 79c-9 1.5-15 6.5-18 14" stroke="#C084FC" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M68 38c5-6 13-8.5 21-6" stroke="#FB923C" strokeWidth="3.8" strokeLinecap="round" />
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
      <span className="w-7 h-7 rounded-full bg-[#F1F5F9] text-[#475569] font-extrabold text-xs flex items-center justify-center shrink-0">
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
    <span className="w-7 text-center text-sm font-bold text-[#586380] dark:text-[#A8B1D1] tabular-nums shrink-0">
      {rank}
    </span>
  );
}

function ToggleSwitch({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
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

export default function GemsGamePage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { speak } = useTextToSpeech();

  const queryToken = searchParams.get('token') || '';
  const effectiveToken = shareToken || queryToken;

  const [setDetail, setSetDetail] = useState(null);
  const friends = useStudyFriends({
    setId: setDetail?.id || (id ? Number(id) : null),
    shareToken,
    queryToken,
    setTitle: setDetail?.title || '',
    cardCount: setDetail?.cards?.length || 0,
    modeKey: 'gems',
    modeLabel: 'Đá quý',
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Phase: 'ready' | 'playing' | 'finished'
  const [phase, setPhase] = useState('ready');

  // Options State (Mirrored 100% from BlocksGamePage)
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

  // Active Match-3 Gameplay State
  const [board, setBoard] = useState(createInitialBoard);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [moves, setMoves] = useState(INITIAL_MOVES);
  const [overloadMeter, setOverloadMeter] = useState(0);
  const [selectedCell, setSelectedCell] = useState(null); // { r, c }
  const [tappedCell, setTappedCell] = useState(null); // { r, c, id }
  const [swappingAnim, setSwappingAnim] = useState(null); // { r1, c1, r2, c2 }
  const [rockNudge, setRockNudge] = useState(null); // { r1, c1, r2, c2, reverting: false }
  const [clearingSet, setClearingSet] = useState(new Set());
  const [clearEffects, setClearEffects] = useState([]); // [{ id, r, c, points, color }]
  const [comboOverlay, setComboOverlay] = useState(null); // { id, count }
  const [isAnimating, setIsAnimating] = useState(false);
  const [outOfMovesBanner, setOutOfMovesBanner] = useState(false);
  const [scoreBanner, setScoreBanner] = useState(null); // { id, text }
  const [moveStarBurst, setMoveStarBurst] = useState(null); // { id } — rising golden stars around move counter

  // Drag-to-swap & flying star animation refs
  const dragStartRef = useRef(null); // { r, c, x, y }
  const movesPillRef = useRef(null);
  const questionGemRef = useRef(null);

  // Triggered Question Queue & Active Question Card (from numbered gems)
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [writtenInput, setWrittenInput] = useState('');
  const writtenInputRef = useRef(null);
  const pendingQuestionGemsRef = useRef([]); // [{ type, bonusMoves }]
  const questionBatchTotalRef = useRef(1);

  // Tracking refs
  const questionQueueRef = useRef([]);
  const questionTypeBagRef = useRef([]);
  const startTimeRef = useRef(0);
  const scoreRef = useRef(0);
  const movesRef = useRef(INITIAL_MOVES);
  const overloadRef = useRef(0);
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

  const showToast = useCallback((message) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const clearPendingTimeouts = useCallback(() => {
    pendingTimeoutsRef.current.forEach((tid) => window.clearTimeout(tid));
    pendingTimeoutsRef.current = [];
  }, []);

  const showScoreBanner = useCallback((text) => {
    const bid = Date.now() + Math.random();
    setScoreBanner({ id: bid, text });
    const tid = window.setTimeout(() => {
      setScoreBanner((prev) => (prev?.id === bid ? null : prev));
    }, 1050);
    pendingTimeoutsRef.current.push(tid);
  }, []);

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

  const backToDetailUrl = useMemo(() => {
    if (shareToken) return `/sets/share/${encodeURIComponent(shareToken)}`;
    const base = `/sets/${setDetail?.id || id}`;
    return queryToken ? `${base}?token=${encodeURIComponent(queryToken)}` : base;
  }, [shareToken, setDetail?.id, id, queryToken]);

  const storageKey = useMemo(() => {
    const key = setDetail?.id || shareToken || id;
    return key ? `smartflash_gems_progress_${key}` : null;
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
          const res = await gamesApi.getProgress(setDetail.id, 'GEMS');
          const saved = res?.data?.state;
          if (
            active &&
            saved &&
            Array.isArray(saved.board) &&
            saved.board.length === ROWS &&
            Number(saved.moves) > 0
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
          Array.isArray(parsed.board) &&
          parsed.board.length === ROWS &&
          Number(parsed.moves) > 0;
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
    if (movesRef.current <= 0) return undefined;
    const payload = {
      board,
      score: scoreRef.current,
      bestScore: Math.max(bestScore, scoreRef.current),
      moves: movesRef.current,
      overloadMeter: overloadRef.current,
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
            gameType: 'GEMS',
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
  }, [storageKey, friends.isFriendsMode, phase, board, score, bestScore, moves, overloadMeter, options, isAuthenticated, setDetail?.id]);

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

        if (res.data?.id) {
          try {
            const lbRes = await gamesApi.getLeaderboard(res.data.id, {
              gameType: 'GEMS',
              limit: 10,
              shareToken: shareToken || queryToken || res.data.shareToken || undefined,
            });
            if (active && lbRes?.data?.entries?.[0]?.score) {
              setBestScore(lbRes.data.entries[0].score);
            }
          } catch {
            // ignore pre-fetch error
          }
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(err?.message || 'Không thể tải bộ thẻ để chơi Đá quý.');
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

  const buildNextQuestion = useCallback(
    (cardsPool, gemMeta, optsOverride = null) => {
      if (!cardsPool || cardsPool.length < 2) return null;
      const activeOpts = optsOverride || options;
      if (questionQueueRef.current.length === 0) {
        questionQueueRef.current = shuffleArray(cardsPool);
      }
      const targetCard = questionQueueRef.current.shift();
      const targetMedia = parseCardMedia(targetCard);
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
        uid: `gq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: questionType,
        gemType: gemMeta?.type || 'indigo',
        bonusMoves: gemMeta?.bonusMoves || 3,
        index: gemMeta?.index || 1,
        total: gemMeta?.total || 1,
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

  useEffect(() => {
    if (activeQuestion?.type === 'written' && activeQuestion.status === 'idle') {
      setWrittenInput('');
      const tid = window.setTimeout(() => {
        writtenInputRef.current?.focus();
      }, 80);
      return () => window.clearTimeout(tid);
    }
    return undefined;
  }, [activeQuestion?.uid, activeQuestion?.type, activeQuestion?.status]);

  const finishGemsGame = useCallback(async () => {
    clearPendingTimeouts();
    setActiveQuestion(null);
    setOutOfMovesBanner(false);
    setIsAnimating(false);
    if (storageKey && !friends.isFriendsMode) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      if (isAuthenticated && setDetail?.id) {
        gamesApi.deleteProgress(setDetail.id, 'GEMS').catch(() => {});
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
          gameType: 'GEMS',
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
        gameType: 'GEMS',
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

  const triggerOutOfMoves = useCallback(() => {
    setOutOfMovesBanner(true);
    if (options.soundEffects) {
      playBlocksNoMoreMovesSound();
    }
    const tid = window.setTimeout(() => {
      finishGemsGame();
    }, 2600);
    pendingTimeoutsRef.current.push(tid);
  }, [finishGemsGame, options.soundEffects]);

  const handleStartCharms = useCallback((forceFresh = false) => {
    if (playableCards.length < 2) {
      showToast('Bộ thẻ cần ít nhất 2 thẻ để chơi Đá quý.');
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
            Array.isArray(saved.board) &&
            saved.board.length === ROWS &&
            Number(saved.moves) > 0
          ) {
            const restoredScore = Number(saved.score) || 0;
            const restoredBest = Math.max(restoredScore, Number(saved.bestScore) || 0);
            const restoredMoves = Math.max(1, Number(saved.moves) || INITIAL_MOVES);
            const restoredOverload = Number(saved.overloadMeter) || 0;
            const restoredOpts = saved.options ? { ...options, ...saved.options } : options;

            scoreRef.current = restoredScore;
            movesRef.current = restoredMoves;
            overloadRef.current = restoredOverload;
            mistakesCountRef.current = Number(saved.mistakesCount) || 0;
            wrongCardIdsRef.current = Array.isArray(saved.wrongCardIds) ? saved.wrongCardIds : [];
            knownCardIdsRef.current = Array.isArray(saved.knownCardIds) ? saved.knownCardIds : [];
            pendingQuestionGemsRef.current = [];
            questionBatchTotalRef.current = 1;
            questionQueueRef.current = shuffleArray(playableCards);
            questionTypeBagRef.current = [];
            startTimeRef.current = Date.now();

            setOptions(restoredOpts);
            setBoard(saved.board);
            setScore(restoredScore);
            setBestScore((prev) => Math.max(prev, restoredBest));
            setMoves(restoredMoves);
            setOverloadMeter(restoredOverload);
            setSelectedCell(null);
            setTappedCell(null);
            setSwappingAnim(null);
            setRockNudge(null);
            setClearingSet(new Set());
            setClearEffects([]);
            setComboOverlay(null);
            setIsAnimating(false);
            setOutOfMovesBanner(false);
            setScoreBanner(null);
            setActiveQuestion(null);
            setLeaderboard(null);
            setLeaderboardError('');
            setPhase('playing');
            return;
          }
        }
      } catch {
        // fallback to fresh board
      }
    }

    if (storageKey && !friends.isFriendsMode) {
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      if (isAuthenticated && setDetail?.id) {
        gamesApi.deleteProgress(setDetail.id, 'GEMS').catch(() => {});
      }
      setHasSavedProgress(false);
    }

    const freshBoard = createInitialBoard();
    scoreRef.current = 0;
    movesRef.current = INITIAL_MOVES;
    overloadRef.current = 0;
    mistakesCountRef.current = 0;
    wrongCardIdsRef.current = [];
    knownCardIdsRef.current = [];
    pendingQuestionGemsRef.current = [];
    questionBatchTotalRef.current = 1;
    questionQueueRef.current = shuffleArray(playableCards);
    questionTypeBagRef.current = [];
    startTimeRef.current = Date.now();

    setBoard(freshBoard);
    setScore(0);
    setMoves(INITIAL_MOVES);
    setOverloadMeter(0);
    setSelectedCell(null);
    setTappedCell(null);
    setSwappingAnim(null);
    setRockNudge(null);
    setClearingSet(new Set());
    setClearEffects([]);
    setComboOverlay(null);
    setIsAnimating(false);
    setOutOfMovesBanner(false);
    setScoreBanner(null);
    setActiveQuestion(null);
    setLeaderboard(null);
    setLeaderboardError('');
    setPhase('playing');
  }, [playableCards, clearPendingTimeouts, showToast, storageKey, friends.isFriendsMode, options]);

  const triggerOverloadSurge = useCallback(
    (currentBoard) => {
      if (options.soundEffects) playBlocksLineClearSound(3, 12);
      showScoreBanner('QUÁ TẢI! +250');

      const surgeSet = new Set();
      // Clear 3 middle rows + all rocks on board!
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          if (r === 2 || r === 4 || r === 6 || currentBoard[r][c]?.isRock) {
            surgeSet.add(`${r}-${c}`);
          }
        }
      }

      const nextScore = scoreRef.current + 250;
      scoreRef.current = nextScore;
      setScore(nextScore);
      setBestScore((prev) => Math.max(prev, nextScore));

      setClearingSet(surgeSet);
      setIsAnimating(true);

      const tid = window.setTimeout(() => {
        const cleared = currentBoard.map((row, r) =>
          row.map((cell, c) => (surgeSet.has(`${r}-${c}`) ? null : cell))
        );
        const refilled = applyGravityAndRefill(cleared, scoreRef.current >= 400);
        setBoard(refilled);
        setClearingSet(new Set());
        setIsAnimating(false);
      }, 380);
      pendingTimeoutsRef.current.push(tid);
    },
    [options.soundEffects, showScoreBanner]
  );

  // Cascade resolver after a valid swap or bomb detonation
  const resolveBoardMatches = useCallback(
    (workingBoard, focusCell, cascadeDepth = 1, forcedBombCoords = null) => {
      const groups = findMatchGroups(workingBoard);
      if (groups.length === 0 && !forcedBombCoords) {
        // Done cascading
        setComboOverlay(null);
        let finalBoard = workingBoard;
        if (!hasAnyValidSwap(finalBoard)) {
          finalBoard = createInitialBoard();
          setBoard(finalBoard);
          showToast('Đã xáo trộn lại bàn đá quý!');
        }
        setIsAnimating(false);

        if (pendingQuestionGemsRef.current.length > 0) {
          const total = pendingQuestionGemsRef.current.length;
          questionBatchTotalRef.current = total;
          const nextGem = pendingQuestionGemsRef.current.shift();
          setActiveQuestion(
            buildNextQuestion(playableCards, {
              type: nextGem.type,
              bonusMoves: nextGem.bonusMoves,
              index: 1,
              total,
            })
          );
          return;
        }

        if (movesRef.current <= 0) {
          triggerOutOfMoves();
        }
        return;
      }

      const toClear = new Set();
      const bombsToSpawn = [];
      let bombExplosions = 0;
      let rocksDestroyed = 0;

      // Merge intersecting same-color groups (detects 4-in-a-row, 5-in-a-row, L-shapes & T-shapes!)
      const clusters = [];
      groups.forEach((g) => {
        const gKeys = new Set(g.coords.map(([r, c]) => `${r}-${c}`));
        const matchingClusters = clusters.filter(
          (cl) => cl.type === g.type && cl.coords.some(([r, c]) => gKeys.has(`${r}-${c}`))
        );
        if (matchingClusters.length === 0) {
          clusters.push({ type: g.type, coordMap: new Map(g.coords.map(([r, c]) => [`${r}-${c}`, [r, c]])), coords: [...g.coords] });
        } else {
          const primary = matchingClusters[0];
          g.coords.forEach(([r, c]) => primary.coordMap.set(`${r}-${c}`, [r, c]));
          for (let i = 1; i < matchingClusters.length; i += 1) {
            matchingClusters[i].coords.forEach(([r, c]) => primary.coordMap.set(`${r}-${c}`, [r, c]));
            const idx = clusters.indexOf(matchingClusters[i]);
            if (idx >= 0) clusters.splice(idx, 1);
          }
          primary.coords = Array.from(primary.coordMap.values());
        }
      });

      clusters.forEach((cl) => {
        cl.coords.forEach(([r, c]) => toClear.add(`${r}-${c}`));
        if (cl.coords.length >= 4) {
          const spawnTarget =
            focusCell && cl.coords.some(([r, c]) => r === focusCell.r && c === focusCell.c)
              ? focusCell
              : { r: cl.coords[0][0], c: cl.coords[0][1] };
          bombsToSpawn.push({ ...spawnTarget, type: cl.type });
        }
      });

      // Forced bomb detonation (if triggered)
      if (forcedBombCoords) {
        toClear.add(`${forcedBombCoords.r}-${forcedBombCoords.c}`);
      }

      // Expand any bomb charms inside toClear into 3x3 blast radius (destroys rocks too!)
      const expandedBombs = new Set();
      let foundNewBomb = true;
      while (foundNewBomb) {
        foundNewBomb = false;
        Array.from(toClear).forEach((key) => {
          const [r, c] = key.split('-').map(Number);
          const cell = workingBoard[r]?.[c];
          if (cell?.isBomb && !expandedBombs.has(key)) {
            expandedBombs.add(key);
            bombExplosions += 1;
            foundNewBomb = true;
            for (let dr = -1; dr <= 1; dr += 1) {
              for (let dc = -1; dc <= 1; dc += 1) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS) {
                  toClear.add(`${nr}-${nc}`);
                }
              }
            }
          }
        });
      }

      // Tally numbered gems & rocks destroyed
      toClear.forEach((key) => {
        const [r, c] = key.split('-').map(Number);
        const cell = workingBoard[r]?.[c];
        if (!cell) return;
        if (cell.isRock) rocksDestroyed += 1;
        if (cell.bonusMoves > 0) {
          pendingQuestionGemsRef.current.push({
            type: cell.type,
            bonusMoves: cell.bonusMoves,
          });
        }
      });

      const perCellPts = 10 * cascadeDepth;
      const comboTheme = getComboTheme(cascadeDepth);
      const gained = toClear.size * perCellPts + bombExplosions * 50 + rocksDestroyed * 30;
      const nextScore = scoreRef.current + gained;
      scoreRef.current = nextScore;
      setScore(nextScore);
      setBestScore((prev) => Math.max(prev, nextScore));

      if (options.soundEffects) {
        playBlocksLineClearSound(
          bombExplosions > 0 ? Math.max(2, cascadeDepth) : cascadeDepth,
          toClear.size
        );
      }

      if (cascadeDepth >= 2) {
        setComboOverlay({ id: Date.now() + Math.random(), count: cascadeDepth });
      } else if (bombExplosions > 0) {
        showScoreBanner(`BOM NỔ! +${gained}`);
      }

      setClearingSet(toClear);

      // Spawn fluffy white mist clouds & per-cell colored "+10 / +20 / +40 / +60" popups on every cleared gem
      const waveTs = Date.now();
      const newEffects = Array.from(toClear).map((key) => {
        const [r, c] = key.split('-').map(Number);
        return { id: `${waveTs}-${r}-${c}`, r, c, points: perCellPts, color: comboTheme.color };
      });
      const effectIds = new Set(newEffects.map((ef) => ef.id));
      setClearEffects((prev) => [...prev, ...newEffects]);
      const cleanEffTid = window.setTimeout(() => {
        setClearEffects((prev) => prev.filter((ef) => !effectIds.has(ef.id)));
      }, 960);
      pendingTimeoutsRef.current.push(cleanEffTid);

      const tid = window.setTimeout(() => {
        const clearedBoard = workingBoard.map((row, r) =>
          row.map((cell, c) => (toClear.has(`${r}-${c}`) ? null : cell))
        );

        // Place newly created Bomb charms from 4+ matches
        bombsToSpawn.forEach((b) => {
          clearedBoard[b.r][b.c] = {
            uid: nextGemUid(),
            type: b.type,
            isRock: false,
            isBomb: true,
            bonusMoves: 0,
          };
        });

        const refilledBoard = applyGravityAndRefill(clearedBoard, scoreRef.current >= 400);
        setBoard(refilledBoard);
        setClearingSet(new Set());

        const nextTid = window.setTimeout(() => {
          resolveBoardMatches(refilledBoard, null, cascadeDepth + 1, null);
        }, 390);
        pendingTimeoutsRef.current.push(nextTid);
      }, 280);
      pendingTimeoutsRef.current.push(tid);
    },
    [options.soundEffects, playableCards, buildNextQuestion, triggerOutOfMoves, showScoreBanner, showToast]
  );

  const attemptSwap = useCallback(
    (r1, c1, r2, c2) => {
      if (isAnimating || activeQuestion || outOfMovesBanner || movesRef.current <= 0) return;
      if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

      const g1 = board[r1][c1];
      const g2 = board[r2][c2];
      if (!g1 || !g2) return;

      unlockAudio();
      setSelectedCell(null);

      // If either cell is a locked Rock: nudge slightly toward target, play stony thud, and spring back (0 moves lost)
      if (g1.isRock || g2.isRock) {
        if (options.soundEffects) playRockThudSound();
        setIsAnimating(true);
        setRockNudge({ r1, c1, r2, c2, reverting: false });
        const backTid = window.setTimeout(() => {
          setRockNudge({ r1, c1, r2, c2, reverting: true });
        }, 120);
        const endTid = window.setTimeout(() => {
          setRockNudge(null);
          setIsAnimating(false);
        }, 260);
        pendingTimeoutsRef.current.push(backTid, endTid);
        return;
      }

      const swapped = board.map((row) => [...row]);
      swapped[r1][c1] = g2;
      swapped[r2][c2] = g1;

      const groups = findMatchGroups(swapped);

      // Quizlet Charms logic:
      // 1. Any two adjacent non-rock gems (including Bomb charms!) can be freely moved/positioned (-1 move).
      // 2. Bomb charms detonate when MATCHED in a 3+ line of their color (destroying a 3x3 area including adjacent Rocks!).
      setIsAnimating(true);
      setSwappingAnim({ r1, c1, r2, c2 });

      const commitTimer = window.setTimeout(() => {
        const nextMoves = Math.max(0, movesRef.current - 1);
        movesRef.current = nextMoves;
        setMoves(nextMoves);

        setSwappingAnim(null);
        setBoard(swapped);

        if (groups.length > 0) {
          resolveBoardMatches(swapped, { r: r2, c: c2 }, 1, null);
        } else {
          setIsAnimating(false);
          if (nextMoves <= 0) {
            triggerOutOfMoves();
          }
        }
      }, 205);
      pendingTimeoutsRef.current.push(commitTimer);
    },
    [board, isAnimating, activeQuestion, outOfMovesBanner, resolveBoardMatches, triggerOutOfMoves]
  );

  const handleCellPointerDown = (r, c, e) => {
    if (isAnimating || activeQuestion || outOfMovesBanner || movesRef.current <= 0) return;
    const cell = board[r][c];
    if (!cell) return;
    unlockAudio();
    if (options.soundEffects) {
      if (cell.isRock) {
        playRockThudSound();
      } else {
        playBlocksPickupSound();
      }
    }
    setTappedCell({ r, c, id: Date.now() });
    dragStartRef.current = { r, c, x: e.clientX, y: e.clientY };
  };

  const handleCellPointerMove = (e) => {
    if (!dragStartRef.current) return;
    const { r, c, x, y } = dragStartRef.current;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    const threshold = 18;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    dragStartRef.current = null;
    if (Math.abs(dx) > Math.abs(dy)) {
      attemptSwap(r, c, r, c + (dx > 0 ? 1 : -1));
    } else {
      attemptSwap(r, c, r + (dy > 0 ? 1 : -1), c);
    }
  };

  const handleCellPointerUp = (r, c) => {
    if (!dragStartRef.current) return;
    dragStartRef.current = null;

    const cell = board[r][c];
    if (!cell) return;

    if (!selectedCell) {
      setSelectedCell({ r, c });
      return;
    }
    if (selectedCell.r === r && selectedCell.c === c) {
      setSelectedCell(null);
      return;
    }
    if (Math.abs(selectedCell.r - r) + Math.abs(selectedCell.c - c) === 1) {
      attemptSwap(selectedCell.r, selectedCell.c, r, c);
    } else {
      setSelectedCell({ r, c });
    }
  };

  // Question Modal Answer Handlers
  const completeQuestionAndResume = useCallback(
    (wasCorrect, bonusMoves, cardId) => {
      let shouldSurge = false;
      if (wasCorrect) {
        if (options.soundEffects) playBlocksCorrectSound();
        if (cardId) knownCardIdsRef.current.push(cardId);

        const nextScore = scoreRef.current + 100;
        scoreRef.current = nextScore;
        setScore(nextScore);
        setBestScore((prev) => Math.max(prev, nextScore));

        // Add bonus moves up to MAX_MOVES (30); excess fills Overload Meter!
        const rawMoves = movesRef.current + bonusMoves;
        if (rawMoves > MAX_MOVES) {
          const overflow = rawMoves - MAX_MOVES;
          movesRef.current = MAX_MOVES;
          setMoves(MAX_MOVES);
          const nextOverload = overloadRef.current + overflow;
          if (nextOverload >= OVERLOAD_TARGET) {
            overloadRef.current = 0;
            setOverloadMeter(0);
            shouldSurge = true;
          } else {
            overloadRef.current = nextOverload;
            setOverloadMeter(nextOverload);
          }
        } else {
          movesRef.current = rawMoves;
          setMoves(rawMoves);
        }

        // Trigger golden vertical diamond stars flying from the question's gem icon up to the move counter pill
        const fromEl = questionGemRef.current;
        const toEl = movesPillRef.current;
        const fromRect = fromEl?.getBoundingClientRect();
        const toRect = toEl?.getBoundingClientRect();
        const startX = fromRect ? fromRect.left + fromRect.width / 2 : window.innerWidth / 2;
        const startY = fromRect ? fromRect.top + fromRect.height / 2 : window.innerHeight * 0.35;
        const endX = toRect ? toRect.left + toRect.width / 2 : window.innerWidth / 2;
        const endY = toRect ? toRect.top + toRect.height / 2 : 112;
        const burstId = Date.now() + Math.random();
        setMoveStarBurst({
          id: burstId,
          startX,
          startY,
          dx: endX - startX,
          dy: endY - startY,
        });
        const starTid = window.setTimeout(() => {
          setMoveStarBurst((prev) => (prev?.id === burstId ? null : prev));
        }, 1550);
        pendingTimeoutsRef.current.push(starTid);
      } else {
        if (options.soundEffects) playBlocksWrongSound();
        mistakesCountRef.current += 1;
        if (cardId) wrongCardIdsRef.current.push(cardId);
      }

      const tid = window.setTimeout(() => {
        if (pendingQuestionGemsRef.current.length > 0) {
          const nextGem = pendingQuestionGemsRef.current.shift();
          const total = questionBatchTotalRef.current;
          const nextIdx = total - pendingQuestionGemsRef.current.length;
          setWrittenInput('');
          setActiveQuestion(
            buildNextQuestion(playableCards, {
              type: nextGem.type,
              bonusMoves: nextGem.bonusMoves,
              index: nextIdx,
              total,
            })
          );
          return;
        }
        setActiveQuestion(null);
        if (shouldSurge) {
          triggerOverloadSurge(board);
        } else if (movesRef.current <= 0) {
          triggerOutOfMoves();
        }
      }, wasCorrect ? 620 : 1200);
      pendingTimeoutsRef.current.push(tid);
    },
    [
      board,
      options.soundEffects,
      playableCards,
      buildNextQuestion,
      showScoreBanner,
      triggerOverloadSurge,
      triggerOutOfMoves,
    ]
  );

  const handleContinueAfterDontKnow = useCallback(() => {
    if (pendingQuestionGemsRef.current.length > 0) {
      const nextGem = pendingQuestionGemsRef.current.shift();
      const total = questionBatchTotalRef.current;
      const nextIdx = total - pendingQuestionGemsRef.current.length;
      setWrittenInput('');
      setActiveQuestion(
        buildNextQuestion(playableCards, {
          type: nextGem.type,
          bonusMoves: nextGem.bonusMoves,
          index: nextIdx,
          total,
        })
      );
      return;
    }
    setActiveQuestion(null);
    if (movesRef.current <= 0) {
      triggerOutOfMoves();
    }
  }, [playableCards, buildNextQuestion, triggerOutOfMoves]);

  const handleSelectChoice = (idx) => {
    if (!activeQuestion || activeQuestion.status !== 'idle') return;
    unlockAudio();
    const chosen = activeQuestion.choices[idx];
    const isCorrect = Boolean(chosen?.isCorrect);
    setActiveQuestion((prev) =>
      prev ? { ...prev, status: isCorrect ? 'correct' : 'wrong', selectedIndex: idx } : null
    );
    completeQuestionAndResume(isCorrect, activeQuestion.bonusMoves, activeQuestion.card?.id);
  };

  const handleWrittenSubmit = (e) => {
    e?.preventDefault();
    if (!activeQuestion || activeQuestion.type !== 'written') return;
    if (activeQuestion.dontKnow && !activeQuestion.retyping) {
      handleContinueAfterDontKnow();
      return;
    }
    if (activeQuestion.status !== 'idle' && !activeQuestion.retyping) return;
    unlockAudio();
    const normalize = (s) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const userNorm = normalize(writtenInput);
    const correctNorm = normalize(activeQuestion.correctAnswer);

    let isMatch = userNorm.length > 0 && userNorm === correctNorm;
    if (!isMatch && userNorm.length > 0 && options.requireOneAnswer) {
      const parts = (activeQuestion.correctAnswer || '')
        .split(/[,;/]+/)
        .map((p) => normalize(p))
        .filter(Boolean);
      isMatch = parts.includes(userNorm);
    }

    if (activeQuestion.retyping) {
      if (isMatch) {
        if (options.soundEffects) playBlocksCorrectSound();
        setActiveQuestion((prev) =>
          prev ? { ...prev, status: 'correct', retyping: false } : null
        );
        const tid = window.setTimeout(() => {
          handleContinueAfterDontKnow();
        }, 650);
        pendingTimeoutsRef.current.push(tid);
      } else {
        if (options.soundEffects) playBlocksWrongSound();
      }
      return;
    }

    if (isMatch) {
      setActiveQuestion((prev) => (prev ? { ...prev, status: 'correct' } : null));
      completeQuestionAndResume(true, activeQuestion.bonusMoves, activeQuestion.card?.id);
    } else {
      if (options.soundEffects) playBlocksWrongSound();
      mistakesCountRef.current += 1;
      if (activeQuestion.card?.id) wrongCardIdsRef.current.push(activeQuestion.card.id);
      if (options.retypeCorrect) {
        setWrittenInput('');
        setActiveQuestion((prev) =>
          prev ? { ...prev, status: 'wrong', retyping: true, dontKnow: false } : null
        );
        window.setTimeout(() => writtenInputRef.current?.focus(), 60);
      } else {
        setActiveQuestion((prev) => (prev ? { ...prev, status: 'wrong' } : null));
        const tid = window.setTimeout(() => {
          handleContinueAfterDontKnow();
        }, 1250);
        pendingTimeoutsRef.current.push(tid);
      }
    }
  };

  const handleDontKnow = () => {
    if (!activeQuestion || activeQuestion.status !== 'idle') return;
    unlockAudio();
    if (options.soundEffects) playBlocksWrongSound();
    mistakesCountRef.current += 1;
    if (activeQuestion.card?.id) wrongCardIdsRef.current.push(activeQuestion.card.id);

    if (activeQuestion.type === 'written') {
      setWrittenInput('');
      if (options.retypeCorrect) {
        setActiveQuestion((prev) =>
          prev ? { ...prev, status: 'wrong', retyping: true, dontKnow: true } : null
        );
        window.setTimeout(() => writtenInputRef.current?.focus(), 60);
      } else {
        setActiveQuestion((prev) =>
          prev ? { ...prev, status: 'wrong', dontKnow: true, retyping: false } : null
        );
      }
      return;
    }

    // Multiple-choice "Không biết": show right answer, gray gem icon, wait for user to click "Tiếp"
    setActiveQuestion((prev) =>
      prev ? { ...prev, status: 'wrong', selectedIndex: -1, dontKnow: true } : null
    );
  };

  const handleModeMenuNavigate = (item) => {
    if (item.key === 'gems') return;
    if (
      item.key === 'flashcards' ||
      item.key === 'learn' ||
      item.key === 'test' ||
      item.key === 'match' ||
      item.key === 'blast' ||
      item.key === 'blocks'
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

    if (phase === 'playing' && activeQuestion && activeQuestion.status === 'idle') {
      setWrittenInput('');
      setActiveQuestion(
        buildNextQuestion(
          playableCards,
          {
            type: activeQuestion.gemType,
            bonusMoves: activeQuestion.bonusMoves,
            index: activeQuestion.index,
            total: activeQuestion.total,
          },
          normalized
        )
      );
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
          <div className="w-10 h-10 rounded-full border-4 border-[#4255FF]/30 border-t-[#4255FF] animate-spin" />
        </div>
      </div>
    );
  }

  if (errorMessage || !setDetail) {
    return (
      <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] flex flex-col items-center justify-center px-4 text-center">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] p-8 shadow-sm">
          <h1 className="text-xl font-bold text-[#282E3E] dark:text-white">
            Không thể mở trò chơi Đá quý
          </h1>
          <p className="mt-2 text-sm text-[#586380] dark:text-[#A8B1D1]">
            {errorMessage || 'Bộ thẻ không tồn tại hoặc bạn không có quyền truy cập.'}
          </p>
          <Link
            to={backToDetailUrl}
            className="mt-6 inline-flex items-center justify-center h-11 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-sm font-bold transition"
          >
            Quay lại bộ thẻ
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
  const isOverloadActive = moves >= MAX_MOVES;
  const overloadPct = Math.min(100, Math.round((overloadMeter / OVERLOAD_TARGET) * 100));

  return (
    <div
      className="min-h-screen bg-white dark:bg-[#0A082D] text-[#282E3E] dark:text-white flex flex-col relative overflow-x-hidden select-none"
      onPointerMove={handleCellPointerMove}
      onPointerUp={() => {
        dragStartRef.current = null;
      }}
    >
      {/* Top Header */}
      <header className="relative z-30 bg-white dark:bg-[#0A082D] border-b border-[#EDEFF4] dark:border-[#2E3856]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 grid grid-cols-3 items-center gap-3">
          <StudyModeDropdown currentMode="gems" onSelectMode={handleModeMenuNavigate} />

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

      {/* SCREEN 1: Pure-White Ready Screen (Quizlet pixel-exact 500px centered layout) */}
      {phase === 'ready' && (
        <main className="font-hurme flex-1 bg-white dark:bg-[#0A082D] relative flex flex-col items-center justify-start px-4 pt-[65px] pb-12 overflow-hidden">
          <div className="relative z-10 max-w-[500px] w-full flex flex-col items-center text-center">
            {/* Crisp vector Gems icon matching dropdown design (73px x 81px) */}
            <ClassicFacetedCharmSvg className="w-[73px] h-[81px]" />

            <h1 className="font-hurme mt-[51px] text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-center">
              Chơi trò chơi Đá quý
            </h1>

            <p className="font-hurme mt-[16px] max-w-[500px] w-full text-[16px] font-normal leading-[24px] text-[#586380] dark:text-[#A8B1D1] text-center">
              Dọn dẹp các nhóm đá quý và kích hoạt câu hỏi từ học phần của bạn. Trả lời đúng để nhận thêm nước đi, mở khóa các viên đá đặc biệt và phá kỷ lục của bạn!
            </p>

            <button
              type="button"
              onClick={() => handleStartCharms(false)}
              className="font-hurme mt-[16px] h-[48px] w-full rounded-full bg-[#4255FF] hover:bg-[#3545E0] active:scale-[0.99] text-white text-[16px] font-semibold leading-[19.2px] transition cursor-pointer"
            >
              {hasSavedProgress ? 'Tiếp tục' : 'Bắt đầu'}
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

      {/* SCREEN 2: Charms 6x9 Match-3 Gameplay (Pure-White, Fits 100% Within Viewport Without Scroll) */}
      {phase === 'playing' && (
        <main className="h-[calc(100vh-64px)] bg-white dark:bg-[#0A082D] relative flex flex-col items-center justify-center px-4 py-2 overflow-hidden">
          <div
            style={{ width: 'min(324px, calc((100vh - 154px) * 6 / 9))' }}
            className="relative z-10 flex flex-col items-center"
          >
            {/* Top HUD: Score | Move Counter Pill | Trophy Best Score (Exact specs from reference images) */}
            <div className="font-hurme w-full flex items-center justify-between pt-[8px] pb-[14px]">
              <div className="text-[20px] font-bold leading-[28px] text-[#282E3E] dark:text-white tabular-nums min-w-[60px] text-left">
                {score}
              </div>

              {/* Center Move Counter Pill (66x44px, #EDEFFF, 24px radius, 20px/28px bold) */}
              <div className="relative flex flex-col items-center">
                <div
                  ref={movesPillRef}
                  key={moveStarBurst ? `bump-${moveStarBurst.id}` : 'moves-pill'}
                  className={`min-w-[66px] h-[44px] px-[24px] py-[8px] rounded-[24px] flex items-center justify-center text-[20px] font-bold leading-[28px] tabular-nums transition-all ${
                    moveStarBurst ? 'animate-moves-bump' : ''
                  } ${
                    isOverloadActive
                      ? 'bg-[#171654] text-[#FB923C] ring-[3px] ring-[#FB923C] shadow-[0_0_14px_rgba(251,146,60,0.45)]'
                      : moves <= 3
                        ? 'bg-[#FEF2F2] dark:bg-[#5B1A1A] text-[#EF4444]'
                        : 'bg-[#EDEFFF] dark:bg-[#222558] text-[#282E3E] dark:text-white'
                  }`}
                >
                  {moves}
                </div>
                {isOverloadActive && (
                  <div className="mt-1 w-14 h-1.5 rounded-full bg-[#FED7AA]/60 overflow-hidden">
                    <div
                      className="h-full bg-[#F97316] transition-all duration-300"
                      style={{ width: `${overloadPct}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="inline-flex items-center justify-end min-w-[60px]">
                <Trophy className="w-[22px] h-[22px] text-[#FF983A] shrink-0" strokeWidth={2.2} />
                <span className="ml-[8px] text-[20px] font-bold leading-[28px] text-[#FF983A] tabular-nums">
                  {Math.max(score, bestScore)}
                </span>
              </div>
            </div>

            {/* Floating Score / Combo Banner */}
            {scoreBanner && (
              <div
                key={scoreBanner.id}
                className="pointer-events-none absolute top-9 left-1/2 -translate-x-1/2 z-30 animate-blast-score"
              >
                <div className="px-3.5 py-1 rounded-full bg-[#4255FF] text-white text-xs font-extrabold shadow-md whitespace-nowrap">
                  {scoreBanner.text}
                </div>
              </div>
            )}

            {/* 6 Columns × 9 Rows Compact Rounded Board (with Quizlet Combo Chain Colored Border & Center ×N) */}
            {(() => {
              const activeComboTheme = comboOverlay ? getComboTheme(comboOverlay.count) : null;
              return (
                <div
                  style={
                    activeComboTheme?.border
                      ? {
                          borderColor: activeComboTheme.border,
                          boxShadow: `0 0 0 1px ${activeComboTheme.border}, 0 0 22px ${activeComboTheme.glow}`,
                        }
                      : undefined
                  }
                  className={`relative w-full rounded-[20px] bg-[#F1F2FA] dark:bg-[#161942] p-2 transition-all duration-200 ${
                    activeComboTheme?.border
                      ? 'border-[2.5px]'
                      : 'border border-[#E7E9F6] dark:border-[#262B5C] shadow-[0_2px_10px_rgba(15,23,42,0.04)]'
                  }`}
                >
                  <div className="grid grid-cols-6 gap-1 overflow-hidden rounded-[14px]">
                    {board.map((row, r) =>
                      row.map((gem, c) => {
                        const key = `${r}-${c}`;
                        const isClearing = clearingSet.has(key);
                        const isTapped = tappedCell?.r === r && tappedCell?.c === c;

                        // Compute smooth physical slide-swap OR rock nudge-bounce transform
                        let swapStyle;
                        let swapZ = '';
                        if (swappingAnim) {
                          const isFirst = swappingAnim.r1 === r && swappingAnim.c1 === c;
                          const isSecond = swappingAnim.r2 === r && swappingAnim.c2 === c;
                          if (isFirst || isSecond) {
                            const dx = isFirst
                              ? swappingAnim.c2 - swappingAnim.c1
                              : swappingAnim.c1 - swappingAnim.c2;
                            const dy = isFirst
                              ? swappingAnim.r2 - swappingAnim.r1
                              : swappingAnim.r1 - swappingAnim.r2;
                            swapStyle = {
                              transform: `translate3d(${dx * 108}%, ${dy * 108}%, 0)`,
                              transition: 'transform 195ms cubic-bezier(0.22, 1, 0.36, 1)',
                            };
                            swapZ = isFirst ? 'z-20' : 'z-10';
                          }
                        } else if (rockNudge) {
                          const isFirst = rockNudge.r1 === r && rockNudge.c1 === c;
                          const isSecond = rockNudge.r2 === r && rockNudge.c2 === c;
                          if (isFirst || isSecond) {
                            const dx = isFirst
                              ? rockNudge.c2 - rockNudge.c1
                              : rockNudge.c1 - rockNudge.c2;
                            const dy = isFirst
                              ? rockNudge.r2 - rockNudge.r1
                              : rockNudge.r1 - rockNudge.r2;
                            const tx = rockNudge.reverting ? 0 : dx * 22;
                            const ty = rockNudge.reverting ? 0 : dy * 22;
                            swapStyle = {
                              transform: `translate3d(${tx}%, ${ty}%, 0)`,
                              transition: 'transform 120ms cubic-bezier(0.36, 0.07, 0.19, 0.97)',
                            };
                            swapZ = isFirst ? 'z-20' : 'z-10';
                          }
                        }

                        const dropRows = gem?.dropRows || 0;
                        const dropStyle =
                          dropRows > 0 && !swapStyle
                            ? {
                                '--drop-rows': dropRows,
                                '--drop-ms': `${270 + Math.min(6, dropRows) * 38}ms`,
                              }
                            : undefined;

                        return (
                          <div
                            key={gem?.uid || key}
                            style={swapStyle}
                            onPointerDown={(e) => handleCellPointerDown(r, c, e)}
                            onPointerUp={() => handleCellPointerUp(r, c)}
                            className={`relative aspect-square rounded-xl p-0.5 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing ${swapZ} ${
                              isClearing ? 'scale-0 opacity-0 transition-all duration-200' : 'opacity-100'
                            }`}
                          >
                            <div
                              key={
                                dropRows > 0 && !isTapped
                                  ? `drop-${gem.dropWave}`
                                  : isTapped
                                    ? `tap-${tappedCell.id}`
                                    : 'rest'
                              }
                              style={dropStyle}
                              className={`w-full h-full ${
                                dropRows > 0 && !swapStyle && !isTapped
                                  ? 'animate-gem-drop'
                                  : isTapped && !swapStyle
                                    ? 'animate-gem-tap-pop'
                                    : ''
                              }`}
                            >
                              <GemSvg gem={gem} />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Fluffy White Mist Band + Per-Cell Colored "+10 / +20 / +40 / +60" Floating Popups */}
                  {clearEffects.length > 0 && (
                    <div className="pointer-events-none absolute inset-2 z-30 overflow-visible">
                      {clearEffects.map((ef) => (
                        <React.Fragment key={ef.id}>
                          <div
                            style={{
                              left: `${((ef.c + 0.5) / COLS) * 100}%`,
                              top: `${((ef.r + 0.5) / ROWS) * 100}%`,
                              width: `${(100 / COLS) * 1.15}%`,
                              height: `${(100 / ROWS) * 1.15}%`,
                              background:
                                'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.92) 48%, rgba(255,255,255,0.45) 72%, rgba(255,255,255,0) 90%)',
                            }}
                            className="animate-gem-clear-cloud absolute rounded-full blur-[2px]"
                          />
                          <div
                            style={{
                              left: `${((ef.c + 0.5) / COLS) * 100}%`,
                              top: `${((ef.r + 0.5) / ROWS) * 100}%`,
                            }}
                            className="animate-gem-score-pop absolute whitespace-nowrap"
                          >
                            <span
                              style={{ color: ef.color || '#5B65F5' }}
                              className="text-[15px] sm:text-[16px] font-extrabold tracking-tight drop-shadow-[0_1px_2px_rgba(255,255,255,0.95)]"
                            >
                              +{ef.points}
                            </span>
                          </div>
                        </React.Fragment>
                      ))}
                    </div>
                  )}

                  {/* Giant Center Combo Multiplier Overlay (×2/×3 blue, ×4/×5 deep indigo, ×6/×7+ deep plum purple) */}
                  {comboOverlay && activeComboTheme && (
                    <div
                      key={comboOverlay.id}
                      style={{
                        color: activeComboTheme.color,
                        textShadow: `0 0 24px rgba(255,255,255,0.95), 0 6px 18px ${activeComboTheme.glow}`,
                      }}
                      className="animate-gem-combo-pop pointer-events-none absolute top-1/2 left-1/2 z-40 flex items-baseline font-black leading-none select-none"
                    >
                      <span className="text-[44px] sm:text-[52px] mr-0.5">×</span>
                      <span className="text-[64px] sm:text-[74px] tracking-tighter tabular-nums">
                        {comboOverlay.count}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Flying pale-gold Emind sparkle stars (parallel upward into move counter pill box) */}
          {moveStarBurst && (
            <div
              key={moveStarBurst.id}
              className="pointer-events-none fixed inset-0 z-50 overflow-visible"
            >
              {[
                { x: -24, delay: 0, size: 14 },
                { x: -12, delay: 55, size: 18 },
                { x: 0, delay: 110, size: 15 },
                { x: 12, delay: 165, size: 17 },
                { x: 24, delay: 220, size: 13 },
              ].map((s, idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 24 24"
                  fill="#FDE68A"
                  style={{
                    position: 'fixed',
                    left: `${moveStarBurst.startX - s.size / 2}px`,
                    top: `${moveStarBurst.startY - s.size / 2}px`,
                    width: `${s.size}px`,
                    height: `${s.size}px`,
                    '--star-x': `${s.x}px`,
                    '--star-dy': `${moveStarBurst.dy}px`,
                    '--star-delay': `${s.delay}ms`,
                  }}
                  className="animate-gem-star-rise drop-shadow-[0_0_5px_rgba(253,230,138,0.85)]"
                  aria-hidden="true"
                >
                  <path d="M12 1C12.9 7.2 16.8 11.1 23 12C16.8 12.9 12.9 16.8 12 23C11.1 16.8 7.2 12.9 1 12C7.2 11.1 11.1 7.2 12 1Z" />
                </svg>
              ))}
            </div>
          )}

          {/* Out of Moves Blurred Overlay */}
          {outOfMovesBanner && (
            <div className="fixed inset-0 z-40 bg-white/65 dark:bg-[#0A082D]/70 backdrop-blur-[5px] flex items-center justify-center animate-fade-in">
              <div className="text-center px-6">
                <div className="text-[40px] sm:text-[56px] font-extrabold tracking-tight text-[#4255FF] drop-shadow-sm">
                  Hết lượt đi
                </div>
              </div>
            </div>
          )}

          {/* Wide Floating White Question Card Over Board (subtle dim around outside) */}
          {activeQuestion && (
            <>
              <div className="fixed inset-0 z-30 bg-[#0A082D]/14 dark:bg-black/35 transition-opacity" />
              <div
                className={`absolute left-1/2 -translate-x-1/2 z-40 ${
                  activeQuestion.type === 'written'
                    ? 'top-[80px] w-[min(94vw,800px)]'
                    : 'top-[56px] sm:top-[60px] w-[min(96vw,768px)]'
                }`}
              >
                <div
                  className={`relative rounded-[16px] bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_16px_0_rgba(40,46,62,0.10)] overflow-y-auto modal-soft-scrollbar animate-modal-drop-in ${
                    activeQuestion.type === 'written'
                      ? 'p-[24px] max-h-[calc(100vh-140px)]'
                      : 'px-4 sm:px-[28px] py-6 h-[465px] max-h-[calc(100vh-126px)]'
                  }`}
                >
                  {/* Header row: Center Numbered Gem (turns gray on wrong/dontKnow) + Right Counter aligned vertically with number */}
                  <div className="grid grid-cols-[1fr_auto_1fr] items-center mb-[16px]">
                    <div />
                    <div
                      ref={questionGemRef}
                      className={`w-12 h-12 transition-all ${
                        activeQuestion.status === 'wrong' || activeQuestion.retyping
                          ? 'grayscale opacity-75'
                          : ''
                      }`}
                    >
                      <GemSvg
                        gem={{
                          type: activeQuestion.gemType,
                          bonusMoves: activeQuestion.bonusMoves,
                          isRock: false,
                          isBomb: false,
                        }}
                      />
                    </div>
                    <div className="justify-self-end font-hurme text-[18px] sm:text-[20px] font-bold text-[#282E3E] dark:text-[#C4CBE0] tabular-nums leading-none">
                      <span>{activeQuestion.index}</span>
                      <span className="text-[16px] text-[#939BB4] font-semibold">
                        /{activeQuestion.total}
                      </span>
                    </div>
                  </div>

                  {/* Prompt + Right Speaker (Hurme 24px/36px, 87x64 prompt image, 16px above / 24px below) */}
                  <div className="relative flex items-center justify-center px-8 mb-[24px] text-center">
                    <div className="max-w-[540px] flex flex-col items-center leading-none">
                      {activeQuestion.imageUrl && (
                        <img
                          src={activeQuestion.imageUrl}
                          alt=""
                          className={`block w-[87px] h-[64px] object-cover mx-auto pointer-events-none select-none ${
                            activeQuestion.prompt ? 'mb-3' : ''
                          }`}
                        />
                      )}
                      {activeQuestion.prompt && (
                        <div className="inline-flex items-center justify-center gap-2">
                          <h2
                            style={{
                              fontFamily:
                                "'Hurme Geometric Sans 2', -apple-system, BlinkMacSystemFont, sans-serif",
                            }}
                            className="font-hurme text-[24px] font-semibold leading-[36px] text-[#282E3E] dark:text-white text-center break-words"
                          >
                            {activeQuestion.prompt}
                          </h2>
                          <button
                            type="button"
                            onClick={() => speak(activeQuestion.prompt, activeQuestion.promptLang)}
                            aria-label="Đọc câu hỏi"
                            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-[18px] h-[18px]" strokeWidth={2} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {activeQuestion.type === 'written' ? (
                    <form onSubmit={handleWrittenSubmit} className="flex flex-col">
                      <div className="relative">
                        <input
                          ref={writtenInputRef}
                          type="text"
                          value={writtenInput}
                          disabled={activeQuestion.status !== 'idle' && !activeQuestion.retyping}
                          onChange={(e) => setWrittenInput(e.target.value)}
                          placeholder={
                            activeQuestion.retyping
                              ? 'Nhập lại câu trả lời đúng'
                              : activeQuestion.dontKnow
                                ? 'Không biết'
                                : 'Nhập câu trả lời của bạn'
                          }
                          style={{ fontFamily: "'Hurme Geometric Sans 2', sans-serif" }}
                          className={`font-hurme w-full min-h-[59px] p-[16px] pr-10 rounded-[8px] border-2 text-[16px] leading-[24px] font-semibold bg-white dark:bg-[#17193B] text-[#2E3856] dark:text-white placeholder:text-[16px] placeholder:leading-[24px] placeholder:font-semibold placeholder-[#939BB4] outline-none transition-all ${
                            activeQuestion.status === 'correct'
                              ? 'border-[#0F8A5F]'
                              : activeQuestion.retyping
                                ? 'border-[#94A1FF] focus:border-[#94A1FF]'
                                : activeQuestion.status === 'wrong' && !activeQuestion.dontKnow
                                  ? 'border-[#D94A00]'
                                  : 'border-[#D9DDE8] focus:border-[#94A1FF] dark:border-[#394270] dark:focus:border-[#94A1FF]'
                          }`}
                        />
                        {activeQuestion.status === 'correct' && (
                          <span className="pointer-events-none absolute right-3.5 inset-y-0 flex items-center">
                            <Check
                              className="animate-check-draw-fade w-5 h-5 text-[#0F8A5F]"
                              strokeWidth={2.6}
                            />
                          </span>
                        )}
                        {activeQuestion.status === 'wrong' &&
                          !activeQuestion.dontKnow &&
                          !activeQuestion.retyping && (
                            <span className="pointer-events-none absolute right-3.5 inset-y-0 flex items-center">
                              <X
                                className="animate-check-draw-fade w-5 h-5 text-[#D94A00]"
                                strokeWidth={2.6}
                              />
                            </span>
                          )}
                      </div>

                      {(activeQuestion.status === 'wrong' || activeQuestion.retyping) && (
                        <p className="font-hurme mt-[16px] text-[16px] font-bold leading-[24px] text-[#12815A] dark:text-[#34D399] text-left break-words">
                          Câu trả lời đúng: {activeQuestion.correctAnswer}
                        </p>
                      )}

                      <div className="mt-[24px] flex items-center justify-end gap-[16px]">
                        {activeQuestion.retyping ? (
                          <>
                            <button
                              type="button"
                              onClick={handleContinueAfterDontKnow}
                              className="font-hurme h-[40px] px-[16px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[14px] font-semibold leading-[21px] transition cursor-pointer"
                            >
                              Bỏ qua
                            </button>
                            <button
                              type="submit"
                              className="font-hurme h-[40px] px-[16px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold leading-[20px] transition cursor-pointer"
                            >
                              Gửi
                            </button>
                          </>
                        ) : activeQuestion.dontKnow ? (
                          <button
                            type="button"
                            autoFocus
                            onClick={handleContinueAfterDontKnow}
                            className="font-hurme h-[40px] px-[16px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold leading-[20px] transition cursor-pointer"
                          >
                            Tiếp
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={activeQuestion.status !== 'idle'}
                              onClick={handleDontKnow}
                              className="font-hurme h-[40px] px-[16px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#C4CBE0] text-[14px] font-semibold leading-[21px] transition cursor-pointer disabled:opacity-50"
                            >
                              Không biết
                            </button>
                            <button
                              type="submit"
                              disabled={activeQuestion.status !== 'idle'}
                              className="font-hurme h-[40px] px-[16px] rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold leading-[20px] transition cursor-pointer disabled:opacity-50"
                            >
                              Gửi
                            </button>
                          </>
                        )}
                      </div>
                    </form>
                  ) : (
                    <div className="pb-2">
                      <div className="space-y-[14px]">
                        {activeQuestion.choices.map((choice, idx) => {
                          const isAnswered = activeQuestion.status !== 'idle';
                          const isSelected = activeQuestion.selectedIndex === idx;
                          const isWrongStatus = activeQuestion.status === 'wrong';
                          const hasImg = Boolean(choice.imageUrl);
                          const hasTxt = Boolean(choice.text && choice.text.trim());

                          let btnCls =
                            'bg-white dark:bg-[#17193B] border-[#D9DDE8] dark:border-[#2E3856] hover:border-[#939BB4] dark:hover:border-[#6C7BFF] text-[#2E3856] dark:text-white';
                          let rightIcon = null;

                          if (isAnswered) {
                            if (choice.isCorrect) {
                              btnCls = isWrongStatus
                                ? 'bg-white dark:bg-[#17193B] border-[#0F8A5F] border-dashed text-[#2E3856] dark:text-white'
                                : 'bg-white dark:bg-[#17193B] border-[#0F8A5F] text-[#2E3856] dark:text-white';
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
                                'bg-white dark:bg-[#17193B] border-[#D94A00] text-[#2E3856] dark:text-white';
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
                                'bg-white dark:bg-[#17193B] border-[#EDEFF4] dark:border-[#2E3856] text-[#939BB4]';
                            }
                          }

                          return (
                            <button
                              key={`${choice.cardId}-${idx}`}
                              type="button"
                              disabled={isAnswered}
                              onClick={() => handleSelectChoice(idx)}
                              className={`relative w-full rounded-[8px] border-2 flex items-center transition cursor-pointer ${
                                hasImg && hasTxt
                                  ? 'min-h-[106px] pt-[16px] pb-[23px] pl-[78px] pr-11 gap-[79px] justify-start text-left'
                                  : hasImg
                                    ? 'min-h-[106px] pt-[16px] pb-[23px] px-6 justify-center text-center'
                                    : 'min-h-[67px] pl-5 pr-11 py-4 justify-start text-left'
                              } ${btnCls}`}
                            >
                              {hasImg && (
                                <img
                                  src={choice.imageUrl}
                                  alt=""
                                  className={`block h-[64px] object-cover shrink-0 pointer-events-none select-none ${
                                    hasTxt ? 'w-[86px]' : 'w-[75px]'
                                  }`}
                                />
                              )}
                              {hasTxt && (
                                <span
                                  style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                                  className="text-[16px] leading-[18.4px] font-normal tracking-normal text-left break-words flex-1 min-w-0"
                                >
                                  {choice.text}
                                </span>
                              )}
                              {rightIcon}
                            </button>
                          );
                        })}
                      </div>

                      <div className="mt-4 flex justify-end">
                        {activeQuestion.dontKnow ? (
                          <button
                            type="button"
                            autoFocus
                            onClick={handleContinueAfterDontKnow}
                            className="font-hurme h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer"
                          >
                            Tiếp
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={activeQuestion.status !== 'idle'}
                            onClick={handleDontKnow}
                            className="font-hurme h-10 px-5 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[14px] font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            Không biết
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </main>
      )}

      {/* SCREEN 3: Blast/Blocks-Style Animated Result Screen & Top 10 Leaderboard */}
      {phase === 'finished' && friends.isFriendsMode && (
        <StudyFriendsSummary
          friends={friends}
          modeKey="gems"
          setTitle={setDetail?.title || ''}
          cards={setDetail?.cards || []}
          yourScore={score}
          yourMissedCardIds={Array.from(new Set(wrongCardIdsRef.current))}
          onStudyAgain={handleStartCharms}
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
              <div className="flex items-center justify-between gap-4">
                <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
                  Làm tốt lắm!
                </h1>
                <PartyPopperSvg className="w-20 h-20 sm:w-24 sm:h-24 -my-2" />
              </div>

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
                    onClick={() => handleStartCharms(true)}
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

              {/* Term Progress Donut */}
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
                    const txt = `Mình vừa đạt ${score} điểm trong Đá quý "${setDetail.title}"!`;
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

      {/* Options Modal (Exact copy of BlocksGamePage Options modal) */}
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
                      finishGemsGame();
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

      {/* How-to-Play 8-Step Guide Modal (+2px spacing between title & body) */}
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
                <p className="mt-[22px] text-[15px] text-[#586380] dark:text-[#C4CBE0] leading-relaxed">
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
          {toast}
        </div>
      )}

      <StudyFriendsOverlay
        friends={friends}
        modeLabel="Đá quý"
        cardCount={setDetail?.cards?.length || 0}
        setTitle={setDetail?.title || ''}
        cards={setDetail?.cards || []}
      />
    </div>
  );
}
