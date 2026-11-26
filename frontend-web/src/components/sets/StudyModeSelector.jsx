import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import matchArt from '../../assets/game-match-art.png';
import blocksArt from '../../assets/game-blocks-art.png';
import gemsArt from '../../assets/game-gems-art.png';
import blastArt from '../../assets/game-blast-art.png';

function StudyFriendsIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.5 18.5v-1.2c0-1.7 1.4-2.8 3.2-2.8h1.6c1.5 0 2.7.9 3 2.3l.3 1.7"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="9.2" cy="9.2" r="2.7" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M15.2 6.8c1.4 1.1 2.2 2.7 2.2 4.5s-.8 3.4-2.2 4.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M17.8 4.8c2 1.6 3.2 4 3.2 6.5s-1.2 4.9-3.2 6.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}

function LiveGamesIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="2.3" stroke="currentColor" strokeWidth="2" />
      <path
        d="M8.3 8.8a4.9 4.9 0 0 0 0 6.4M15.7 8.8a4.9 4.9 0 0 1 0 6.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M5.5 6.3a8.5 8.5 0 0 0 0 11.4M18.5 6.3a8.5 8.5 0 0 1 0 11.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FlashcardsModeIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="7" y="9" width="16" height="12" rx="2.8" fill="#73E5FF" />
      <rect x="4.5" y="6" width="16" height="12" rx="2.8" fill="#4255FF" />
    </svg>
  );
}

export function LearnModeIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 5.5a8.5 8.5 0 0 1 8.5 8.5"
        stroke="#73E5FF"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="2.5 3.2"
      />
      <path
        d="M22.5 14a8.5 8.5 0 1 1-8.5-8.5"
        stroke="#4255FF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="14" cy="5.5" r="2.4" fill="#4255FF" />
      <circle cx="21.5" cy="18.2" r="2.1" fill="#4255FF" />
      <circle cx="7.4" cy="19.5" r="1.8" fill="#73E5FF" />
    </svg>
  );
}

export function TestModeIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="9.5" y="4.5" width="12.5" height="15.5" rx="2.6" fill="#73E5FF" />
      <rect x="6" y="7.5" width="12.5" height="15.5" rx="2.6" fill="#4255FF" />
      <path
        d="M9.2 12.2h6.1M9.2 15.6h6.1M9.2 19h3.8"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export const PRIMARY_STUDY_MODES = [
  {
    key: 'flashcards',
    label: 'Thẻ ghi nhớ',
    isNew: false,
    icon: FlashcardsModeIcon,
    iconColor: '',
    phaseNote: 'Phase 5 (T5.4)',
  },
  {
    key: 'learn',
    label: 'Học',
    isNew: false,
    icon: LearnModeIcon,
    iconColor: '',
    phaseNote: 'Phase 6 (T6.4)',
  },
  {
    key: 'test',
    label: 'Kiểm tra',
    isNew: false,
    icon: TestModeIcon,
    iconColor: '',
    phaseNote: 'Phase 6 (T6.4)',
  },
];

export const FUN_GAMES = [
  {
    key: 'match',
    label: 'Ghép thẻ',
    isNew: false,
    artwork: matchArt,
    phaseNote: 'Phase 6 (T6.5)',
  },
  {
    key: 'blocks',
    label: 'Khối hộp',
    isNew: false,
    artwork: blocksArt,
    phaseNote: 'Phase 6 (T6.6)',
  },
  {
    key: 'gems',
    label: 'Đá quý',
    isNew: true,
    artwork: gemsArt,
    phaseNote: 'Phase 6 (T6.6)',
  },
  {
    key: 'blast',
    label: 'Bắn thiên thạch',
    isNew: false,
    artwork: blastArt,
    phaseNote: 'Phase 6 (T6.5)',
  },
];

export function SocialAndStudyModeBar({ cardCount = 0, onSelectMode }) {
  const disabled = cardCount === 0;

  return (
    <div className="space-y-[26px]">
      {/* Row 1: 2 soft lavender pill buttons (Học cùng bạn bè / Chơi trò chơi trực tiếp) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onSelectMode?.({
              key: 'study-friends',
              label: 'Học cùng bạn bè',
              phaseNote: 'Phase 6 (T6.3 / T6.7)',
            })
          }
          className="h-[47px] px-5 rounded-full bg-[#ECEFFF] hover:bg-[#E0E4FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] disabled:opacity-50 text-[#4255FF] dark:text-[#8E9BFF] font-bold text-[15px] inline-flex items-center justify-center gap-2 transition"
        >
          <StudyFriendsIcon className="w-8 h-8 shrink-0" />
          <span>Học cùng bạn bè</span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#6CE5FF] text-[#0D2B45]">
            Mới
          </span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onSelectMode?.({
              key: 'live',
              label: 'Chơi trò chơi trực tiếp',
              phaseNote: 'Phase 6 (T6.7)',
            })
          }
          className="h-[47px] px-5 rounded-full bg-[#ECEFFF] hover:bg-[#E0E4FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] disabled:opacity-50 text-[#4255FF] dark:text-[#8E9BFF] font-bold text-[15px] inline-flex items-center justify-center gap-2 transition"
        >
          <LiveGamesIcon className="w-8 h-8 shrink-0" />
          <span>Chơi trò chơi trực tiếp</span>
        </button>
      </div>

      {/* Row 2: 3 Quizlet-style primary mode cards with custom duo-tone icons + bottom blue hover bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {PRIMARY_STUDY_MODES.map((mode) => {
          const Icon = mode.icon;
          return (
            <button
              key={mode.key}
              type="button"
              disabled={disabled}
              onClick={() => onSelectMode?.(mode)}
              className="relative overflow-hidden h-[51px] px-5 rounded-lg bg-[#F6F7FB] hover:bg-[#F1F3FA] dark:bg-[#202140] dark:hover:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#2E3856] disabled:opacity-50 flex items-center justify-center gap-2.5 transition shadow-[0_2px_6px_rgba(40,46,62,0.03)] after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-[4px] after:bg-[#A8B1FF] after:opacity-0 hover:after:opacity-100 after:transition-opacity"
            >
              <Icon className="w-9 h-9 shrink-0" />
              <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
                {mode.label}
              </span>
              {mode.isNew && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-[#98F5FF] text-[#0D2B45]">
                  Mới
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function FunGamesSection({ cardCount = 0, onSelectMode }) {
  const disabled = cardCount === 0;
  const trackRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const updateScrollButtons = () => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  };

  const scrollTrack = (direction) => {
    const el = trackRef.current;
    if (!el) return;
    const step = 260;
    el.scrollBy({ left: direction === 'right' ? step : -step, behavior: 'smooth' });
  };

  return (
    <section className="space-y-[19px]">
      <h2 className="text-[20px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
        Nắm vững nội dung học qua những trò chơi vui nhộn.
      </h2>

      <div className="relative">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollTrack('left')}
            aria-label="Trò chơi trước"
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white dark:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3D4870] shadow-md items-center justify-center text-[#282E3E] dark:text-white hover:scale-105 transition"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollTrack('right')}
            aria-label="Trò chơi tiếp theo"
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-white dark:bg-[#2E3856] border border-[#EDEFF4] dark:border-[#3D4870] shadow-md items-center justify-center text-[#282E3E] dark:text-white hover:scale-105 transition"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        )}

        {/* Right-edge soft fade like HomePage horizontal carousel */}
        {canScrollRight && (
          <div className="pointer-events-none hidden sm:block absolute top-0 right-0 bottom-1 w-14 z-10 bg-gradient-to-l from-white dark:from-[#0A082D] to-transparent" />
        )}

        <div
          ref={trackRef}
          onScroll={updateScrollButtons}
          className="flex gap-[18px] overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FUN_GAMES.map((game) => (
            <button
              key={game.key}
              type="button"
              disabled={disabled}
              onClick={() => onSelectMode?.(game)}
              className="snap-start shrink-0 w-[235px] sm:w-[245px] group text-left bg-[#DCE2FF]/75 hover:bg-[#D0D8FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] border border-transparent dark:border-[#2E3856] rounded-2xl p-3.5 flex flex-col gap-3 transition-all disabled:opacity-50"
            >
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-extrabold text-[#282E3E] dark:text-white">
                  {game.label}
                </span>
                {game.isNew && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#98F5FF] text-[#0D2B45] uppercase tracking-wide">
                    Mới
                  </span>
                )}
              </div>

              <div className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-white/40 dark:bg-[#171936]">
                <img
                  src={game.artwork}
                  alt={game.label}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default SocialAndStudyModeBar;
