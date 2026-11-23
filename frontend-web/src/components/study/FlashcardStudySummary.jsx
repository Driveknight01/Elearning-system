import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
} from 'lucide-react';

const CONFETTI_PIECES = [
  { left: 6, color: '#4255FF', w: 9, h: 9, drift: 22, rot: 460, delay: 40, dur: 2900, round: false },
  { left: 11, color: '#FFD166', w: 11, h: 6, drift: -18, rot: 540, delay: 140, dur: 3200, round: false },
  { left: 16, color: '#3CCFAF', w: 8, h: 8, drift: 28, rot: 390, delay: 90, dur: 2700, round: true },
  { left: 21, color: '#FF7828', w: 10, h: 7, drift: -24, rot: 610, delay: 220, dur: 3400, round: false },
  { left: 26, color: '#A855F7', w: 9, h: 9, drift: 16, rot: 480, delay: 60, dur: 3000, round: false },
  { left: 31, color: '#38BDF8', w: 11, h: 6, drift: -20, rot: 520, delay: 320, dur: 3100, round: false },
  { left: 36, color: '#F472B6', w: 8, h: 8, drift: 25, rot: 440, delay: 180, dur: 2800, round: true },
  { left: 41, color: '#FFD166', w: 10, h: 10, drift: -15, rot: 580, delay: 50, dur: 3300, round: false },
  { left: 46, color: '#4255FF', w: 12, h: 6, drift: 20, rot: 490, delay: 280, dur: 2950, round: false },
  { left: 51, color: '#3CCFAF', w: 9, h: 9, drift: -26, rot: 510, delay: 110, dur: 3150, round: false },
  { left: 56, color: '#FF7828', w: 8, h: 8, drift: 18, rot: 430, delay: 380, dur: 2850, round: true },
  { left: 61, color: '#A855F7', w: 11, h: 7, drift: -22, rot: 600, delay: 160, dur: 3450, round: false },
  { left: 66, color: '#38BDF8', w: 9, h: 9, drift: 26, rot: 470, delay: 70, dur: 3050, round: false },
  { left: 71, color: '#FFD166', w: 10, h: 6, drift: -16, rot: 530, delay: 260, dur: 2900, round: false },
  { left: 76, color: '#F472B6', w: 9, h: 9, drift: 22, rot: 450, delay: 130, dur: 3250, round: false },
  { left: 81, color: '#4255FF', w: 10, h: 7, drift: -28, rot: 590, delay: 340, dur: 3100, round: false },
  { left: 86, color: '#3CCFAF', w: 8, h: 8, drift: 18, rot: 420, delay: 190, dur: 2750, round: true },
  { left: 91, color: '#FF7828', w: 11, h: 6, drift: -20, rot: 550, delay: 80, dur: 3350, round: false },
  { left: 14, color: '#4255FF', w: 10, h: 6, drift: 30, rot: 500, delay: 480, dur: 3200, round: false },
  { left: 28, color: '#3CCFAF', w: 9, h: 9, drift: -25, rot: 460, delay: 540, dur: 3000, round: false },
  { left: 43, color: '#FF7828', w: 11, h: 7, drift: 22, rot: 620, delay: 440, dur: 3300, round: false },
  { left: 58, color: '#FFD166', w: 8, h: 8, drift: -18, rot: 480, delay: 600, dur: 2950, round: true },
  { left: 73, color: '#A855F7', w: 10, h: 6, drift: 24, rot: 560, delay: 510, dur: 3150, round: false },
  { left: 88, color: '#38BDF8', w: 9, h: 9, drift: -22, rot: 490, delay: 650, dur: 3400, round: false },
];

function ConfettiCelebration() {
  const [visible, setVisible] = React.useState(true);

  React.useEffect(() => {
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

function PartyPopperSvg({ className = 'w-24 h-24 sm:w-[112px] sm:h-[112px]' }) {
  return (
    <svg
      viewBox="0 0 112 112"
      fill="none"
      className={`${className} animate-party-popper`}
      aria-hidden="true"
    >
      {/* Yellow cone pointing bottom-right up-left matching Quizlet style */}
      <path d="M56 34 94 76c3 3.3.3 8.5-4.1 7.8L38 66 56 34Z" fill="#FFE066" />
      <path d="M56 34 38 66l8.5 1.5L62.5 41.2 56 34Z" fill="#F6C445" />
      {/* Ribbons & curly streamers */}
      <path
        d="M36 47c-6-2-10-8-8-14 1.4-4.2 6.8-3.8 7.4.3.7 4.4-5.4 6.5-10 4.2"
        stroke="#4255FF"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M44 37c-2-7 1-14 7-17"
        stroke="#3CCFAF"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M35 61c-7 1-12 5-14 11"
        stroke="#A855F7"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M52 29c4-5 10-7 16-5"
        stroke="#FF7828"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      {/* Floating confetti particles */}
      <rect x="20" y="20" width="7" height="7" rx="1.5" transform="rotate(-22 20 20)" fill="#38BDF8" />
      <rect x="40" y="13" width="6.5" height="6.5" rx="1.5" transform="rotate(18 40 13)" fill="#FF4D4F" />
      <rect x="14" y="47" width="6" height="6" rx="1.5" transform="rotate(15 14 47)" fill="#FF9838" />
      <rect x="64" y="16" width="6.5" height="6.5" rx="1.5" transform="rotate(28 64 16)" fill="#4255FF" />
      <circle cx="52" cy="52" r="3" fill="#3CCFAF" />
      <circle cx="29" cy="76" r="3" fill="#FFD166" />
      <circle cx="77" cy="30" r="2.8" fill="#A855F7" />
    </svg>
  );
}

function PracticeQuestionsWhiteSvg({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4a8 8 0 0 0-8 8c0 2.7 1.33 5.08 3.37 6.53"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M12 4a8 8 0 0 1 8 8c0 2.7-1.33 5.08-3.37 6.53"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="2.5 3.8"
      />
      <circle cx="12" cy="4" r="1.9" fill="currentColor" />
      <circle cx="17.2" cy="18.2" r="1.9" fill="currentColor" />
    </svg>
  );
}

function FsrsReminderSvg({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#F1F3F8" />
      <rect x="11.5" y="13" width="17" height="15" rx="3" fill="#C4B5FD" />
      <rect x="11.5" y="13" width="17" height="5" rx="2" fill="#6366F1" />
      <path d="M16 11v3M24 11v3" stroke="#4255FF" strokeWidth="2" strokeLinecap="round" />
      <path d="M16 22.5h8" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function FsrsLearnCircleSvg({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="#F1F3F8" />
      <circle
        cx="20"
        cy="20"
        r="7.2"
        stroke="#4255FF"
        strokeWidth="2.2"
        strokeDasharray="2.5 3"
      />
      <path
        d="M20 12.8A7.2 7.2 0 0 1 27.2 20"
        stroke="#38BDF8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="12.8" r="1.9" fill="#4255FF" />
      <circle cx="25.2" cy="25" r="1.9" fill="#4255FF" />
    </svg>
  );
}

function DktBrainSvg({ className = 'w-10 h-10' }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#EEF2FF" />
      <rect x="11" y="21" width="4" height="8" rx="1.5" fill="#FF9838" />
      <rect x="18" y="16" width="4" height="13" rx="1.5" fill="#4255FF" />
      <rect x="25" y="11" width="4" height="18" rx="1.5" fill="#18AE79" />
    </svg>
  );
}

export default function FlashcardStudySummary({
  sortingMode,
  setTitle = '',
  knowCount = 0,
  stillLearningCount = 0,
  totalCards = 0,
  starredCount = 0,
  onFocusStillLearning,
  onStudyStarredOnly,
  onRestart,
  onSwitchToFsrs,
  onSwitchToLearnQuestions,
  onOpenOptions,
  onUndoLast,
  canUndo = false,
  masterySummary = null,
  cards = [],
}) {
  const safeTotal = Math.max(knowCount + stillLearningCount, totalCards, 1);
  const percent = Math.round((knowCount / safeTotal) * 100);
  const allMastered = stillLearningCount === 0;

  // Trigger progress circle animation on enter: glides smoothly and slowly from orange-amber to teal-green
  const [ringAnimated, setRingAnimated] = React.useState(false);

  React.useEffect(() => {
    setRingAnimated(false);
    const timer = window.setTimeout(() => setRingAnimated(true), 120);
    return () => window.clearTimeout(timer);
  }, [sortingMode, knowCount, stillLearningCount, totalCards]);

  const ringSize = 104;
  const ringStroke = 10;
  const ringRadius = (ringSize - ringStroke) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;

  const dktCardRows = React.useMemo(() => {
    if (!masterySummary?.cardMasteries) return [];
    const cardMap = new Map(cards.map((c) => [String(c.cardId || c.id), c]));
    return Object.entries(masterySummary.cardMasteries)
      .map(([cid, prob]) => {
        const card = cardMap.get(String(cid));
        return {
          cardId: cid,
          term: card?.term || `Thẻ #${cid}`,
          prob: Number(prob) || 0,
        };
      })
      .sort((a, b) => a.prob - b.prob);
  }, [masterySummary, cards]);

  // 1. SPACED REPETITION COMPLETION SCREEN (narrow centered layout matching Image 6)
  if (sortingMode === 'fsrs') {
    const completedTotal = knowCount + stillLearningCount;
    return (
      <>
        <ConfettiCelebration />
        <div className="w-full max-w-[540px] mx-auto px-4 pt-8 pb-36 min-h-[calc(100vh+12px)] animate-slide-next">
        <div className="text-center">
          <h1 className="text-2xl sm:text-[32px] leading-tight font-extrabold text-[#282E3E] dark:text-white tracking-tight">
            Hoàn thành! Bạn đã học xong các thẻ hôm nay
            {setTitle ? ` cho ${setTitle}` : ''}
          </h1>
          <p className="mt-2.5 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
            Vào{' '}
            <button
              type="button"
              onClick={onOpenOptions}
              className="text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
            >
              Tùy chọn
            </button>{' '}
            để đặt giới hạn thẻ mỗi ngày
          </p>
        </div>

        {/* Two large pastel stat cards side-by-side */}
        <div className="mt-8 grid grid-cols-2 rounded-3xl overflow-hidden border border-[#EDEFF4] dark:border-[#2E3856] shadow-xs">
          <div className="bg-[#FAF0FF] dark:bg-[#291B3A] px-6 py-7 text-center">
            <div className="text-sm font-extrabold text-[#9333EA] dark:text-[#C084FC]">
              Thẻ còn lại
            </div>
            <div className="mt-2 text-4xl sm:text-[44px] font-extrabold text-[#9333EA] dark:text-[#C084FC] tabular-nums">
              0
            </div>
          </div>
          <div className="bg-[#E8FBF3] dark:bg-[#12332A] px-6 py-7 text-center border-l border-white/60 dark:border-[#2E3856]">
            <div className="text-sm font-extrabold text-[#15803D] dark:text-[#3CCFAF]">
              Đã hoàn thành
            </div>
            <div className="mt-2 text-4xl sm:text-[44px] font-extrabold text-[#15803D] dark:text-[#3CCFAF] tabular-nums">
              {completedTotal}
            </div>
          </div>
        </div>

        {/* Stacked rounded suggestion cards matching uploaded screenshot */}
        <div className="mt-7 space-y-3.5">
          <div
            onClick={onOpenOptions}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onOpenOptions();
            }}
            className="w-full bg-white dark:bg-[#202140] hover:bg-[#FAFBFD] dark:hover:bg-[#26294D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_16px_rgba(40,46,62,0.06)] px-5 py-4 flex items-center justify-between gap-4 transition cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <FsrsReminderSvg className="w-10 h-10 shrink-0" />
              <div>
                <div className="text-[15px] font-extrabold text-[#282E3E] dark:text-white">
                  Nhận nhắc nhở ôn tập
                </div>
                <div className="text-xs text-[#586380] dark:text-[#A8B1D1] mt-0.5">
                  Lịch ôn FSRS-4.5 đã cập nhật · Nhớ tốt: {knowCount} thẻ · Cần ôn sớm: {stillLearningCount} thẻ
                </div>
              </div>
            </div>
            <span className="w-12 h-9 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white flex items-center justify-center shrink-0 transition">
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>

          <button
            type="button"
            onClick={onSwitchToLearnQuestions}
            className="w-full text-left bg-white dark:bg-[#202140] hover:bg-[#FAFBFD] dark:hover:bg-[#26294D] rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_4px_16px_rgba(40,46,62,0.06)] px-5 py-4 flex items-center justify-between gap-4 transition cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <FsrsLearnCircleSvg className="w-10 h-10 shrink-0" />
              <div className="text-[15px] font-extrabold text-[#282E3E] dark:text-white">
                Thực hành với câu hỏi
              </div>
            </div>
            <span className="w-12 h-9 rounded-full bg-[#EEF1FB] dark:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF] flex items-center justify-center shrink-0">
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={onRestart}
              className="text-xs font-bold text-[#586380] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:text-[#8E9BFF] hover:underline transition cursor-pointer"
            >
              Ôn tập lại từ đầu ({setTitle || 'bộ thẻ này'})
            </button>
          </div>
        </div>

        {/* Full-height DKT Mastery Progress Chart (scrolls smoothly with the summary pane, no inner box scrollbar) */}
        {dktCardRows.length > 0 && (
          <div className="mt-7 rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] p-5 shadow-[0_4px_16px_rgba(40,46,62,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <DktBrainSvg className="w-10 h-10 shrink-0" />
                <div>
                  <h3 className="text-sm font-extrabold text-[#282E3E] dark:text-white">
                    Biểu đồ tiến độ nắm vững kiến thức (DKT Mastery)
                  </h3>
                  <p className="text-xs text-[#586380] dark:text-[#A8B1D1] mt-0.5">
                    Mô hình {masterySummary.dktModelVersion} · Thẻ yếu (&lt; 60%) xếp lên đầu
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#ECEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]">
                Trung bình: {Math.round((masterySummary.overallMastery || 0) * 100)}%
              </span>
            </div>

            <div className="space-y-3">
              {dktCardRows.map((row) => {
                const pct = Math.round(row.prob * 100);
                const barColor =
                  pct >= 75 ? 'bg-[#18AE79]' : pct >= 60 ? 'bg-[#4255FF]' : 'bg-[#FF7828]';
                return (
                  <div key={row.cardId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#282E3E] dark:text-white truncate max-w-[75%]">
                        {row.term}
                      </span>
                      <span className="font-mono font-bold text-[#586380] dark:text-[#A8B1D1] tabular-nums">
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </div>
      </>
    );
  }

  // 2. BROWSING COMPLETION SCREEN (matching Quizlet Browsing summary screenshot)
  if (sortingMode === 'browsing') {
    return (
      <>
        <ConfettiCelebration />
        <div className="w-full max-w-[980px] mx-auto px-4 sm:px-6 pt-8 pb-36 min-h-[calc(100vh+12px)] animate-slide-next">
          <div className="flex items-center justify-between gap-6 mb-9">
            <h1 className="text-2xl sm:text-[32px] leading-tight font-extrabold text-[#282E3E] dark:text-white tracking-tight max-w-xl">
              Làm tốt lắm! Bạn đã xem qua tất cả các thẻ.
            </h1>
            <PartyPopperSvg className="w-24 h-24 sm:w-[112px] sm:h-[112px] shrink-0" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="md:col-span-6 space-y-4">
              <h2 className="text-sm font-extrabold text-[#586380] dark:text-[#A8B1D1]">
                Tiến độ của bạn
              </h2>

              <div className="flex items-center gap-5">
                <div className="relative w-[104px] h-[104px] shrink-0">
                  <svg width={ringSize} height={ringSize} className="-rotate-90">
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={ringStroke}
                      className="text-[#EDEFF4] dark:text-[#2E3856]"
                    />
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke={ringAnimated ? '#3CCFAF' : '#FF9838'}
                      strokeWidth={ringStroke}
                      strokeDasharray={
                        ringAnimated
                          ? `${ringCircumference} ${ringCircumference}`
                          : `0 ${ringCircumference}`
                      }
                      strokeLinecap="round"
                      style={{
                        transition:
                          'stroke-dasharray 1600ms cubic-bezier(0.25, 0.85, 0.35, 1), stroke 1750ms ease-in-out',
                      }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Check className="w-9 h-9 text-[#3CCFAF] stroke-[3] animate-check-pop" />
                  </div>
                </div>

              <div className="flex-1 space-y-2.5">
                <div className="flex items-center justify-between px-4 py-2 rounded-full bg-[#E6FAF4] dark:bg-[#133A33] text-[#118B65] dark:text-[#3CCFAF] text-xs font-extrabold">
                  <span>Đã hoàn thành</span>
                  <span className="tabular-nums">{totalCards}</span>
                </div>
                <div className="flex items-center justify-between px-4 py-2 rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-xs font-extrabold">
                  <span>Thẻ còn lại</span>
                  <span className="tabular-nums">0</span>
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-6 space-y-3">
            <h2 className="text-sm font-extrabold text-[#586380] dark:text-[#A8B1D1]">
              Bước tiếp theo
            </h2>

            <button
              type="button"
              onClick={onSwitchToLearnQuestions}
              className="w-full h-12 sm:h-[52px] px-6 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer"
            >
              <PracticeQuestionsWhiteSvg className="w-5 h-5 text-white shrink-0" />
              <span>Thực hành với câu hỏi</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="w-full h-12 sm:h-[52px] px-6 rounded-full bg-[#F1F3F8] hover:bg-[#E4E7F2] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#282E3E] dark:text-white font-bold text-sm inline-flex items-center justify-center transition cursor-pointer"
            >
              <span>Học lại Thẻ ghi nhớ</span>
            </button>

            {starredCount > 0 && (
              <div className="pt-1 flex items-center justify-center text-xs font-bold">
                <button
                  type="button"
                  onClick={onStudyStarredOnly}
                  className="text-[#4255FF] dark:text-[#8E9BFF] hover:underline cursor-pointer"
                >
                  Ôn {starredCount} thẻ gắn sao
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-12 pt-2 flex items-center justify-between text-xs font-bold text-[#586380] dark:text-[#A8B1D1]">
          <button
            type="button"
            onClick={onUndoLast}
            className="inline-flex items-center gap-1.5 hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại thẻ trước</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
          >
            <span>Nhấn phím bất kỳ để tiếp tục</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      </>
    );
  }

  // 3. BASIC SORTING COMPLETION SCREEN (matching Browsing style & Image 1)
  const knowArc = (knowCount / safeTotal) * ringCircumference;
  const learningArc = (stillLearningCount / safeTotal) * ringCircumference;

  return (
    <>
      <ConfettiCelebration />
      <div className="w-full max-w-[980px] mx-auto px-4 sm:px-6 pt-8 pb-36 min-h-[calc(100vh+12px)] animate-slide-next">
        <div className="flex items-center justify-between gap-6 mb-9">
          <h1 className="text-2xl sm:text-[32px] leading-tight font-extrabold text-[#282E3E] dark:text-white tracking-tight max-w-xl">
            {allMastered
              ? 'Tuyệt vời! Bạn đã nắm vững tất cả các thẻ.'
              : 'Bạn sắp đạt được rồi! Hãy tiếp tục để ghi nhớ thật chắc.'}
          </h1>
          <PartyPopperSvg className="w-24 h-24 sm:w-[112px] sm:h-[112px] shrink-0" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="md:col-span-6 space-y-4">
            <h2 className="text-sm font-extrabold text-[#586380] dark:text-[#A8B1D1]">
              Tiến độ của bạn
            </h2>

            <div className="flex items-center gap-5">
              <div className="relative w-[104px] h-[104px] shrink-0">
                <svg width={ringSize} height={ringSize} className="-rotate-90">
                  <circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={ringStroke}
                    className="text-[#EDEFF4] dark:text-[#2E3856]"
                  />
                  {stillLearningCount > 0 && (
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke="#FF9838"
                      strokeWidth={ringStroke}
                      strokeDasharray={
                        ringAnimated
                          ? `${learningArc} ${ringCircumference}`
                          : `0 ${ringCircumference}`
                      }
                      strokeDashoffset={-knowArc}
                      strokeLinecap="round"
                      style={{
                        transition:
                          'stroke-dasharray 1450ms cubic-bezier(0.25, 0.85, 0.35, 1) 240ms',
                      }}
                    />
                  )}
                  {knowCount > 0 && (
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke={ringAnimated ? '#3CCFAF' : '#FF9838'}
                      strokeWidth={ringStroke}
                      strokeDasharray={
                        ringAnimated
                          ? `${knowArc} ${ringCircumference}`
                          : `0 ${ringCircumference}`
                      }
                      strokeLinecap="round"
                      style={{
                        transition:
                          'stroke-dasharray 1600ms cubic-bezier(0.25, 0.85, 0.35, 1), stroke 1750ms ease-in-out',
                      }}
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-lg font-extrabold text-[#586380] dark:text-white tabular-nums">
                    {percent}%
                  </span>
                </div>
              </div>

            <div className="flex-1 space-y-2">
              <div className="flex items-center justify-between px-3.5 py-2 rounded-full bg-[#E6FAF4] dark:bg-[#133A33] text-[#118B65] dark:text-[#3CCFAF] text-xs font-extrabold">
                <span>Đã biết</span>
                <span className="tabular-nums">{knowCount}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2 rounded-full bg-[#FFF2E5] dark:bg-[#3B2618] text-[#C85A17] dark:text-[#FF9838] text-xs font-extrabold">
                <span>Đang học</span>
                <span className="tabular-nums">{stillLearningCount}</span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2 rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#A8B1D1] text-xs font-extrabold">
                <span>Thẻ còn lại</span>
                <span className="tabular-nums">0</span>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-6 space-y-3">
          <h2 className="text-sm font-extrabold text-[#586380] dark:text-[#A8B1D1]">
            Bước tiếp theo
          </h2>

          <button
            type="button"
            onClick={onSwitchToLearnQuestions}
            className="w-full h-12 sm:h-[52px] px-6 rounded-full bg-[#4255FF] hover:bg-[#3446E1] text-white font-bold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm transition cursor-pointer"
          >
            <PracticeQuestionsWhiteSvg className="w-5 h-5 text-white shrink-0" />
            <span>Thực hành với câu hỏi</span>
          </button>

          {stillLearningCount > 0 && onFocusStillLearning ? (
            <button
              type="button"
              onClick={onFocusStillLearning}
              className="w-full h-12 sm:h-[52px] px-6 rounded-full bg-[#F1F3F8] hover:bg-[#E4E7F2] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#282E3E] dark:text-white font-bold text-sm inline-flex items-center justify-center transition cursor-pointer"
            >
              Tập trung vào {stillLearningCount} thẻ Đang học
            </button>
          ) : (
            <button
              type="button"
              onClick={onRestart}
              className="w-full h-12 sm:h-[52px] px-6 rounded-full bg-[#F1F3F8] hover:bg-[#E4E7F2] dark:bg-[#2E3856] dark:hover:bg-[#3A4366] text-[#282E3E] dark:text-white font-bold text-sm inline-flex items-center justify-center transition cursor-pointer"
            >
              Học lại Thẻ ghi nhớ
            </button>
          )}

          <div className="pt-1 flex items-center justify-center gap-4 flex-wrap text-xs sm:text-sm font-bold">
            {stillLearningCount > 0 && (
              <button
                type="button"
                onClick={onRestart}
                className="text-[#282E3E] hover:text-[#4255FF] dark:text-[#A8B1D1] dark:hover:text-white transition cursor-pointer"
              >
                Học lại Thẻ ghi nhớ
              </button>
            )}
            {starredCount > 0 && (
              <button
                type="button"
                onClick={onStudyStarredOnly}
                className="text-[#4255FF] dark:text-[#8E9BFF] hover:underline transition cursor-pointer"
              >
                Ôn {starredCount} thẻ gắn sao
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-12 pt-2 flex items-center justify-between text-xs font-bold text-[#586380] dark:text-[#A8B1D1]">
        {canUndo ? (
          <button
            type="button"
            onClick={onUndoLast}
            className="inline-flex items-center gap-1.5 hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại thẻ trước</span>
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={stillLearningCount > 0 && onFocusStillLearning ? onFocusStillLearning : onRestart}
          className="inline-flex items-center gap-1.5 hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
        >
          <span>{stillLearningCount > 0 ? 'Tiếp tục ôn thẻ Đang học' : 'Nhấn phím bất kỳ để tiếp tục'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
      </div>
    </>
  );
}
