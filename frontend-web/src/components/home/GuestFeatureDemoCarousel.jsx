import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Check,
} from 'lucide-react';
import {
  FlashcardsModeIcon,
  LearnModeIcon,
  TestModeIcon,
} from '../sets/StudyModeSelector';
import { MatchModeIcon } from '../study/StudyModeDropdown';

const FLASHCARD_ITEMS = [
  {
    id: 'photo',
    term: 'Photosynthesis',
    definition: 'How plants turn sunlight into chemical energy',
    art: 'leaf',
  },
  {
    id: 'chloro',
    term: 'Chlorophyll',
    definition: 'Green pigment that absorbs light for photosynthesis',
    art: 'chloroplast',
  },
  {
    id: 'mito',
    term: 'Mitochondria',
    definition: 'Organelle that generates chemical energy (ATP) for the cell',
    art: 'mitochondria',
  },
];

function FlashcardArt({ type }) {
  if (type === 'leaf') {
    return (
      <svg viewBox="0 0 120 96" className="w-[172px] h-[138px]" fill="none">
        <circle cx="78" cy="34" r="11" fill="#FF9F38" />
        <path d="M35 66C35 44 54 27 79 29C77 53 60 69 35 66Z" fill="#3AD29F" />
        <path
          d="M27 73L73 33"
          stroke="#0E9F6E"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (type === 'mitochondria') {
    return (
      <svg viewBox="0 0 120 96" className="w-[174px] h-[140px]" fill="none">
        <rect
          x="22"
          y="26"
          width="76"
          height="44"
          rx="22"
          fill="#FFE4C7"
          stroke="#F97316"
          strokeWidth="3"
        />
        <path
          d="M34 48C38 36 44 36 48 48C52 60 58 60 62 48C66 36 72 36 76 48C80 58 84 58 87 48"
          stroke="#EA580C"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 96" className="w-[176px] h-[142px]" fill="none">
      <circle cx="42" cy="28" r="8" fill="#FF9F38" />
      <path
        d="M51 35L57 41M53 28H61M45 39L49 47"
        stroke="#FF9F38"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <rect
        x="44"
        y="38"
        width="52"
        height="32"
        rx="16"
        fill="#B9F6D8"
        stroke="#18AE79"
        strokeWidth="3"
      />
      <path
        d="M54 49H64M54 55H64M54 61H64M72 49H84M72 55H84M72 61H84"
        stroke="#0E7C54"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ── 1. Mini Demo: Thẻ ghi nhớ (Video-accurate cursor + flip + 2-phase border/swipe) ──
function FlashcardsDemoMini({ isActive, onCycleComplete }) {
  // steps:
  // 0: Card 0 (Photosynthesis) front (2 | 3/24 | 5)
  // 1: Cursor taps center
  // 2: Card 0 flipped to DEFINITION
  // 3: Press "Know it" -> button solid green + card border green (counter unchanged)
  // 4: Card 0 tilts & swipes right fading out, revealing Card 1 underneath
  // 5: Card 1 (Chlorophyll) resting, counter increments (2 | 4/24 | 6)
  // 6: Cursor taps center
  // 7: Card 1 flipped to DEFINITION
  // 8: Press "Still learning" -> button solid orange + card border orange (counter unchanged)
  // 9: Card 1 tilts & swipes left fading out, revealing Card 2 underneath
  // 10: Card 2 (Mitochondria) resting, counter increments (3 | 5/24 | 6)
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setStep(0);
      return undefined;
    }

    const timers = [];
    setStep(0);
    timers.push(setTimeout(() => setStep(1), 950));
    timers.push(setTimeout(() => setStep(2), 1450));
    timers.push(setTimeout(() => setStep(3), 2650));
    timers.push(setTimeout(() => setStep(4), 3250));
    timers.push(setTimeout(() => setStep(5), 4750));
    timers.push(setTimeout(() => setStep(6), 5750));
    timers.push(setTimeout(() => setStep(7), 6250));
    timers.push(setTimeout(() => setStep(8), 7450));
    timers.push(setTimeout(() => setStep(9), 8050));
    timers.push(setTimeout(() => setStep(10), 9550));
    timers.push(setTimeout(() => onCycleComplete?.(), 10900));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [isActive, onCycleComplete]);

  const swipingRight = step === 4;
  const swipingLeft = step === 9;
  const greenBorder = step === 3 || step === 4;
  const orangeBorder = step === 8 || step === 9;
  const isFlipped =
    step === 2 || step === 3 || step === 4 || step === 7 || step === 8 || step === 9;

  // Underlying card vs active top card (card 3 -> card 4 -> card 5)
  const activeCard =
    step >= 10
      ? FLASHCARD_ITEMS[2]
      : step >= 5
      ? FLASHCARD_ITEMS[1]
      : FLASHCARD_ITEMS[0];
  const underCard =
    step === 9 ? FLASHCARD_ITEMS[2] : FLASHCARD_ITEMS[1];

  // Counters only increment AFTER the card finishes swiping out
  const leftCount = step >= 10 ? 3 : 2;
  const rightCount = step >= 5 ? 6 : 5;
  const cardNumber = step >= 10 ? 5 : step >= 5 ? 4 : 3;

  const knowPressed = step === 3 || step === 4;
  const stillPressed = step === 8 || step === 9;

  // Touch circle ONLY for flipping the center of the card — NEVER on buttons or counters
  const showFlipCursor = step === 1 || step === 6;

  return (
    <div className="relative flex flex-col h-full justify-between select-none cursor-default">
      {/* Top counters: matching FlashcardStudyPage sorting pill style, pop subtly on increment */}
      <div className="flex items-center justify-between mb-[8px] cursor-default">
        <span
          className={`inline-flex items-center justify-center min-w-[30px] h-[22px] px-2 rounded-full bg-[#FFF2E5] border border-[#FF9838]/60 text-[#C85A17] text-[11px] font-extrabold tabular-nums transition-transform duration-300 cursor-default ${
            step === 10 ? 'scale-110' : 'scale-100'
          }`}
        >
          {leftCount}
        </span>
        <span className="text-[11.5px] font-semibold text-[#586380] tabular-nums cursor-default">
          {cardNumber} / 24
        </span>
        <span
          className={`inline-flex items-center justify-center min-w-[30px] h-[22px] px-2 rounded-full bg-[#E6FAF4] border border-[#3CCFAF]/60 text-[#118B65] text-[11px] font-extrabold tabular-nums transition-transform duration-300 cursor-default ${
            step === 5 ? 'scale-110' : 'scale-100'
          }`}
        >
          {rightCount}
        </span>
      </div>

      {/* Card Stack Area */}
      <div className="relative flex-1 w-full">
        {/* Underlying next card (visible when top card is swiping out) */}
        {(swipingRight || swipingLeft) && (
          <div className="absolute inset-0 rounded-[14px] border-2 border-[#D9DDE8] bg-white shadow-[0_2px_8px_rgba(10,9,45,0.04)] p-4 flex flex-col items-center justify-center gap-3 text-center">
            <div className="w-full h-[184px] rounded-[12px] bg-[#F2F5FA] flex items-center justify-center">
              <FlashcardArt type={underCard.art} />
            </div>
            <p className="text-[24px] font-bold text-[#0A092D] tracking-[-0.015em]">
              {underCard.term}
            </p>
          </div>
        )}

        {/* Active Front/Back Flippable + Swipeable Card (keyed per card so it never flies/flips back) */}
        <div
          key={`flash-card-${cardNumber}`}
          style={{
            transformStyle: 'preserve-3d',
            transform: `${
              swipingRight
                ? 'translateX(125%) rotate(9deg) '
                : swipingLeft
                ? 'translateX(-125%) rotate(-9deg) '
                : ''
            }${isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'}`,
            opacity: swipingRight || swipingLeft ? 0 : 1,
          }}
          className={`absolute inset-0 rounded-[14px] bg-white shadow-[0_2px_8px_rgba(10,9,45,0.04)] transition-all ${
            swipingRight || swipingLeft
              ? 'duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
              : 'duration-500 ease-out'
          } ${
            greenBorder
              ? 'border-2 border-[#18AE79]'
              : orangeBorder
              ? 'border-2 border-[#FF7A1A]'
              : 'border-2 border-[#D9DDE8]'
          }`}
        >
          {/* Front Face */}
          <div
            style={{ backfaceVisibility: 'hidden' }}
            className="absolute inset-0 p-4 flex flex-col items-center justify-center gap-3 text-center"
          >
            <div className="w-full h-[184px] rounded-[12px] bg-[#F2F5FA] flex items-center justify-center">
              <FlashcardArt type={activeCard.art} />
            </div>
            <p className="text-[24px] font-bold text-[#0A092D] tracking-[-0.015em]">
              {activeCard.term}
            </p>
          </div>

          {/* Back Face */}
          <div
            style={{
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg)',
            }}
            className="absolute inset-0 p-5 flex flex-col items-center justify-center text-center gap-2.5 bg-white rounded-[14px]"
          >
            <span className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#586380]">
              DEFINITION
            </span>
            <p className="text-[19px] font-bold text-[#0A092D] leading-[1.38]">
              {activeCard.definition}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom sorting pills: 9px gap, text 14px, turns solid orange/green + white text when pressed */}
      <div className="grid grid-cols-2 gap-[9px] mt-[12px]">
        <div
          className={`h-[40px] rounded-full text-[14px] font-bold flex items-center justify-center transition-all duration-200 ${
            stillPressed
              ? 'bg-[#FF7A1A] text-white scale-95 shadow-sm'
              : 'bg-[#FFE8D8] text-[#B85400]'
          }`}
        >
          Still learning
        </div>
        <div
          className={`h-[40px] rounded-full text-[14px] font-bold flex items-center justify-center transition-all duration-200 ${
            knowPressed
              ? 'bg-[#18AE79] text-white scale-95 shadow-sm'
              : 'bg-[#C7F9E5] text-[#117A4B]'
          }`}
        >
          Know it
        </div>
      </div>

      {/* Simulated circular flip indicator (center of card only) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-30 w-[28px] h-[28px] rounded-full bg-[#282E3E]/35 border-2 border-white/95 shadow-md transition-all duration-300 top-[52%] left-1/2 -translate-x-1/2 -translate-y-1/2 ${
          showFlipCursor ? 'opacity-100 scale-90' : 'opacity-0 scale-100'
        }`}
      />
    </div>
  );
}

// ── 2. Mini Demo: chế độ Học (Learn — clear gliding path -> option select) ──
function LearnDemoMini({ isActive, onCycleComplete }) {
  // steps:
  // 0: Q1 (3/10) resting
  // 1: Cursor appears at start of path (top-right above options)
  // 2: Cursor glides smoothly onto #2 Mitochondria & presses
  // 3: Q1 answered green ("Nice work. You got it.") + 4/10
  // 4: Q2 (4/10) resting ("Which pigment absorbs light in plant cells?")
  // 5: Cursor appears at start of path
  // 6: Cursor glides smoothly onto #2 Glucose & presses
  // 7: Q2 answered red ("Not quite. You'll see this one again.")
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setStep(0);
      return undefined;
    }

    const timers = [];
    setStep(0);
    timers.push(setTimeout(() => setStep(1), 650));
    timers.push(setTimeout(() => setStep(2), 1150));
    timers.push(setTimeout(() => setStep(3), 1850));
    timers.push(setTimeout(() => setStep(4), 3700));
    timers.push(setTimeout(() => setStep(5), 4350));
    timers.push(setTimeout(() => setStep(6), 4850));
    timers.push(setTimeout(() => setStep(7), 5550));
    timers.push(setTimeout(() => onCycleComplete?.(), 7100));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [isActive, onCycleComplete]);

  const isQ2 = step >= 4;
  const isAnswered = step === 3 || step === 7;
  const filledCount = step >= 3 ? 4 : 3;

  const questionText = isQ2
    ? 'Which pigment absorbs light in plant cells?'
    : 'Which organelle produces energy for the cell?';

  const options = isQ2
    ? ['Chlorophyll', 'Glucose', 'Keratin', 'Hemoglobin']
    : ['Ribosome', 'Mitochondria', 'Nucleus', 'Golgi apparatus'];

  let promptText = 'Choose an answer';
  let promptColor = 'text-[#586380]';
  if (step === 3) {
    promptText = 'Nice work. You got it.';
    promptColor = 'text-[#18AE79]';
  } else if (step === 7) {
    promptText = "Not quite. You'll see this one again.";
    promptColor = 'text-[#C45500]';
  }

  // Gliding cursor path: starts above-right -> glides to Option 2 -> fades out on answer
  let cursorClass = 'top-[42%] left-[80%] opacity-0 scale-100';
  if (step === 1 || step === 5) {
    cursorClass = 'top-[42%] left-[80%] opacity-100 scale-100';
  } else if (step === 2 || step === 6) {
    cursorClass = 'top-[60%] left-[64%] opacity-100 scale-90';
  } else if (step === 3 || step === 7) {
    cursorClass = 'top-[60%] left-[64%] opacity-0 scale-100';
  }

  return (
    <div className="relative flex flex-col h-full justify-between select-none cursor-default">
      <div>
        {/* 10 progress segments (19px x 7px) + counter */}
        <div className="flex items-center justify-between gap-2 pt-[6px] mb-[18px]">
          <div className="flex items-center gap-[4px]">
            {Array.from({ length: 10 }).map((_, idx) => (
              <span
                key={idx}
                className={`w-[19px] h-[7px] rounded-full transition-colors duration-300 ${
                  idx < filledCount ? 'bg-[#18AE79]' : 'bg-[#EDEFF4]'
                }`}
              />
            ))}
          </div>
          <span className="text-[12px] font-semibold text-[#586380] shrink-0">
            {filledCount} / 10
          </span>
        </div>

        <h4 className="text-[18px] font-bold text-[#0A092D] leading-[1.35]">
          {questionText}
        </h4>

        <p className={`text-[13.5px] font-semibold mt-3 transition-colors duration-300 ${promptColor}`}>
          {promptText}
        </p>
      </div>

      {/* 4 option rows: 44px height, 10px gap, 23x23 number badge, 15px text */}
      <div className="space-y-[10px] mt-2">
        {options.map((opt, idx) => {
          const isSelected = isAnswered && idx === 1;
          const isCorrect = step === 3 && isSelected;
          const isWrong = step === 7 && isSelected;

          return (
            <div
              key={opt}
              className={`w-full h-[44px] px-3 rounded-[10px] border-2 text-left flex items-center gap-3 text-[15px] font-semibold transition-all duration-300 ${
                isCorrect
                  ? 'bg-[#C7F9E5]/85 border-[#18AE79] text-[#117A4B]'
                  : isWrong
                  ? 'bg-[#FFE5EA] border-[#F04461] text-[#B81D38]'
                  : 'bg-white border-[#E2E6F0] text-[#282E3E]'
              }`}
            >
              <span
                className={`w-[23px] h-[23px] rounded-full text-[12px] font-bold flex items-center justify-center shrink-0 transition-colors duration-300 ${
                  isCorrect
                    ? 'bg-[#18AE79] text-white'
                    : isWrong
                    ? 'bg-[#F04461] text-white'
                    : 'bg-[#EDEFF4] text-[#586380]'
                }`}
              >
                {idx + 1}
              </span>
              <span className="truncate">{opt}</span>
            </div>
          );
        })}
      </div>

      {/* Gliding circular touch indicator */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-30 w-[26px] h-[26px] rounded-full bg-[#282E3E]/30 border-2 border-white/95 shadow-md -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${cursorClass}`}
      />
    </div>
  );
}

// ── 3. Mini Demo: Kiểm tra (Test — typing "chemical" + Check answer -> Correct. Nice work.) ──
function TestDemoMini({ isActive, onCycleComplete }) {
  // phase:
  // 0: resting ("Type the answer...")
  // 1: cursor taps input -> focused blue border
  // 2..9: typing "c", "ch", ..., "chemical"
  // 10: cursor glides to "Check answer" & presses
  // 11: checked! green input + underlined "chemical" in prompt + "Correct. Nice work." + "Next question"
  // 12: cursor taps "Next question"
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!isActive) {
      setPhase(0);
      return undefined;
    }

    const timers = [];
    setPhase(0);
    timers.push(setTimeout(() => setPhase(1), 650));
    const word = 'chemical';
    for (let i = 1; i <= word.length; i += 1) {
      timers.push(setTimeout(() => setPhase(1 + i), 950 + i * 110));
    }
    timers.push(setTimeout(() => setPhase(10), 2200));
    timers.push(setTimeout(() => setPhase(11), 2700));
    timers.push(setTimeout(() => setPhase(12), 4500));
    timers.push(setTimeout(() => onCycleComplete?.(), 5300));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [isActive, onCycleComplete]);

  const word = 'chemical';
  const typedLen = phase >= 2 && phase <= 9 ? phase - 1 : phase >= 10 ? word.length : 0;
  const typedText = word.slice(0, typedLen);
  const isFocused = phase >= 1 && phase <= 10;
  const isChecked = phase >= 11;
  const questionNum = isChecked ? 4 : 3;

  // Touch indicator position
  let cursorClass = 'top-[62%] left-1/2 opacity-0 scale-100';
  if (phase === 1) {
    cursorClass = 'top-[62%] left-1/2 opacity-100 scale-90';
  } else if (phase === 10) {
    cursorClass = 'top-[88%] left-[56%] opacity-100 scale-90';
  } else if (phase === 12) {
    cursorClass = 'top-[88%] left-[60%] opacity-100 scale-90';
  }

  return (
    <div className="relative flex flex-col h-full justify-between select-none cursor-default">
      <div>
        {/* Header bar: QUESTION 3 OF 10 + progress bar */}
        <div className="flex items-center justify-between gap-3 pt-[6px] mb-[20px]">
          <span className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#586380]">
            QUESTION {questionNum} OF 10
          </span>
          <div className="w-[90px] h-[7px] rounded-full bg-[#EDEFF4] overflow-hidden">
            <div
              className={`h-full rounded-full bg-[#4255FF] transition-all duration-500 ${
                isChecked ? 'w-[42%]' : 'w-[30%]'
              }`}
            />
          </div>
        </div>

        <p className="text-[11.5px] font-bold tracking-[0.06em] uppercase text-[#586380] mb-2.5">
          FILL IN THE BLANK
        </p>

        <h4 className="text-[18px] font-bold text-[#0A092D] leading-[1.38]">
          During photosynthesis, plants turn sunlight into{' '}
          {isChecked ? (
            <span className="text-[#12815A] underline decoration-2 underline-offset-4">
              chemical
            </span>
          ) : (
            <span className="inline-block w-[66px] border-b-2 border-[#0A092D] align-baseline translate-y-[2px]" />
          )}{' '}
          energy.
        </h4>
      </div>

      <div className="mt-2">
        {/* 54px tall input box */}
        <div
          className={`h-[54px] rounded-[12px] border-2 px-[18px] flex items-center justify-between text-[16px] font-semibold transition-all duration-300 ${
            isChecked
              ? 'border-[#18AE79] bg-[#C7F9E5]/70 text-[#12815A]'
              : isFocused
              ? 'border-[#4255FF] ring-2 ring-[#4255FF]/15 bg-white text-[#0A092D]'
              : 'border-[#D9DDE8] bg-white text-[#939BB4]'
          }`}
        >
          <span className="flex items-center">
            {typedLen > 0 ? typedText : isFocused ? '' : 'Type the answer...'}
            {isFocused && (
              <span className="inline-block w-[1.5px] h-[18px] bg-[#0A092D] ml-0.5 animate-pulse" />
            )}
          </span>
          {isChecked && <Check className="w-5 h-5 text-[#12815A] stroke-[2.5]" />}
        </div>

        {/* Feedback row */}
        <div className="h-[24px] mt-2 flex items-center">
          {isChecked && (
            <span className="text-[13.5px] font-bold text-[#12815A]">
              Correct. Nice work.
            </span>
          )}
        </div>

        {/* Bottom 48px pill button */}
        <div
          className={`h-[48px] mt-2 rounded-full font-bold text-[15px] flex items-center justify-center transition-all duration-300 ${
            isChecked
              ? 'bg-[#EDEFF4] text-[#586380]'
              : 'bg-[#4255FF] text-white'
          }`}
        >
          {isChecked ? 'Next question' : 'Check answer'}
        </div>
      </div>

      {/* Simulated circular touch indicator */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute z-30 w-[26px] h-[26px] rounded-full bg-[#282E3E]/30 border-2 border-white/95 shadow-md -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${cursorClass}`}
      />
    </div>
  );
}

// ── 4. Mini Demo: Trò chơi (Match: 1st blue -> 2nd blue -> green fade / red -> 6.8s) ──
function MatchGamesDemoMini({ isActive, onCycleComplete }) {
  // phases:
  // 0: resting 6 tiles (2.5s)
  // 1: "Ribosome" blue
  // 2: "Makes proteins" + "Ribosome" BOTH blue
  // 3: "Makes proteins" + "Ribosome" green -> fade out
  // 4: "Mitochondria" blue
  // 5: "Mitochondria" + "Site of photosynthesis" BOTH blue
  // 6: "Mitochondria" + "Site of photosynthesis" red (wrong)
  // 7: "Produces energy" blue
  // 8: "Produces energy" + "Mitochondria" BOTH blue
  // 9: "Produces energy" + "Mitochondria" green -> fade out
  // 10: "Chloroplast" blue
  // 11: "Chloroplast" + "Site of photosynthesis" BOTH blue
  // 12: "Chloroplast" + "Site of photosynthesis" green -> fade out
  // 13: Celebration 6.8s / Nice work.
  const [phase, setPhase] = useState(0);
  const [elapsedTenths, setElapsedTenths] = useState(25); // 2.5s -> 6.8s

  useEffect(() => {
    if (!isActive) {
      setPhase(0);
      setElapsedTenths(25);
      return undefined;
    }

    const timers = [];
    setPhase(0);
    setElapsedTenths(25);

    timers.push(setTimeout(() => setPhase(1), 450));
    timers.push(setTimeout(() => setPhase(2), 850));
    timers.push(setTimeout(() => setPhase(3), 1200));
    timers.push(setTimeout(() => setPhase(4), 1950));
    timers.push(setTimeout(() => setPhase(5), 2350));
    timers.push(setTimeout(() => setPhase(6), 2700));
    timers.push(setTimeout(() => setPhase(7), 3400));
    timers.push(setTimeout(() => setPhase(8), 3800));
    timers.push(setTimeout(() => setPhase(9), 4150));
    timers.push(setTimeout(() => setPhase(10), 4850));
    timers.push(setTimeout(() => setPhase(11), 5250));
    timers.push(setTimeout(() => setPhase(12), 5600));
    timers.push(setTimeout(() => setPhase(13), 6300));
    timers.push(setTimeout(() => onCycleComplete?.(), 8000));

    // Smooth 0.1s timer tick from 2.5s -> 6.8s over ~6.0s
    const startTs = performance.now();
    const tick = setInterval(() => {
      const progress = Math.min((performance.now() - startTs) / 6000, 1);
      setElapsedTenths(Math.round(25 + progress * 43));
    }, 80);

    return () => {
      clearInterval(tick);
      timers.forEach(clearTimeout);
    };
  }, [isActive, onCycleComplete]);

  const timeLabel = `${(elapsedTenths / 10).toFixed(1)} sec`;

  if (phase === 13) {
    return (
      <div className="flex flex-col h-full justify-between select-none cursor-default">
        <div className="flex items-center justify-between pt-[6px]">
          <span className="text-[12px] font-bold uppercase tracking-wider text-[#586380]">
            MATCH
          </span>
          <span className="text-[15px] font-bold text-[#0A092D] font-mono tabular-nums">
            6.8 sec
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
          <p className="text-[44px] font-extrabold text-[#4255FF] leading-none tracking-tight">
            6.8s
          </p>
          <p className="text-[18px] font-bold text-[#0A092D] mt-2">
            Nice work.
          </p>
          <p className="text-[13px] text-[#586380] mt-1">
            All 4 pairs matched. Can you beat it?
          </p>
        </div>

        <div className="h-[6px]" />
      </div>
    );
  }

  // 8-slot (2x4) grid matching exact positions in screenshots
  const slots = [
    { id: 'empty-1', empty: true },
    { id: 'makes', text: 'Makes proteins' },
    { id: 'produces', text: 'Produces energy' },
    { id: 'chloro', text: 'Chloroplast' },
    { id: 'empty-2', empty: true },
    { id: 'mito', text: 'Mitochondria' },
    { id: 'site', text: 'Site of photosynthesis' },
    { id: 'ribo', text: 'Ribosome' },
  ];

  const getTileStyle = (id) => {
    const hidden =
      (phase >= 4 && (id === 'makes' || id === 'ribo')) ||
      (phase >= 10 && (id === 'produces' || id === 'mito')) ||
      (phase >= 13 && (id === 'chloro' || id === 'site'));

    if (hidden) {
      return 'opacity-0 scale-95 pointer-events-none border-transparent bg-transparent';
    }

    // Green matched state -> smooth fade out
    const isMatched =
      (phase === 3 && (id === 'makes' || id === 'ribo')) ||
      (phase === 9 && (id === 'produces' || id === 'mito')) ||
      (phase === 12 && (id === 'chloro' || id === 'site'));

    if (isMatched) {
      return 'bg-[#E6FAF4] border-[#18AE79] text-[#12815A] opacity-0 scale-95';
    }

    // Red wrong state
    const isWrong = phase === 6 && (id === 'mito' || id === 'site');
    if (isWrong) {
      return 'bg-[#FFE5EA] border-[#F04461] text-[#B81D38]';
    }

    // Blue selected state (1st tile blue, then BOTH 1st & 2nd tiles blue)
    const isSelected =
      (phase === 1 && id === 'ribo') ||
      (phase === 2 && (id === 'ribo' || id === 'makes')) ||
      (phase === 4 && id === 'mito') ||
      (phase === 5 && (id === 'mito' || id === 'site')) ||
      (phase === 7 && id === 'produces') ||
      (phase === 8 && (id === 'produces' || id === 'mito')) ||
      (phase === 10 && id === 'chloro') ||
      (phase === 11 && (id === 'chloro' || id === 'site'));

    if (isSelected) {
      return 'bg-[#EDEFFF] border-[#4255FF] text-[#4255FF]';
    }

    return 'bg-white border-[#D9DDE8] text-[#282E3E]';
  };

  return (
    <div className="flex flex-col h-full justify-between select-none cursor-default">
      <div className="flex items-center justify-between pt-[6px] mb-3">
        <span className="text-[12px] font-bold uppercase tracking-wider text-[#586380]">
          MATCH
        </span>
        <span className="text-[15px] font-bold text-[#0A092D] font-mono tabular-nums">
          {timeLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 grid-rows-4 gap-[10px] flex-1">
        {slots.map((slot) =>
          slot.empty ? (
            <div key={slot.id} />
          ) : (
            <div
              key={slot.id}
              className={`rounded-[12px] border-2 px-2 flex items-center justify-center text-center text-[13px] font-semibold leading-snug transition-all duration-500 ease-out ${getTileStyle(
                slot.id
              )}`}
            >
              {slot.text}
            </div>
          )
        )}
      </div>
    </div>
  );
}

// ── Icon Badges: 36px white square (+2 sizes) with 26px SVG ─────────
function FeatureIcon({ type }) {
  const IconComp =
    type === 'flashcards'
      ? FlashcardsModeIcon
      : type === 'learn'
      ? LearnModeIcon
      : type === 'test'
      ? TestModeIcon
      : MatchModeIcon;

  return (
    <div className="w-[36px] h-[36px] rounded-[10px] bg-white flex items-center justify-center shadow-[0_1px_2px_rgba(10,9,45,0.08)] shrink-0">
      <IconComp className="w-[26px] h-[26px]" />
    </div>
  );
}

const DEMO_CARDS = [
  {
    id: 'flashcards',
    title: 'Thẻ ghi nhớ',
    ctaText: 'Dùng thử ngay',
    ctaTo: '/explore',
    description: 'Lật qua các thuật ngữ và theo dõi xem đã biết những thuật ngữ nào',
    renderDemo: (isActive, onCycleComplete) => (
      <FlashcardsDemoMini isActive={isActive} onCycleComplete={onCycleComplete} />
    ),
  },
  {
    id: 'learn',
    title: 'chế độ Học',
    ctaText: 'Dùng thử ngay',
    ctaTo: '/explore',
    description: 'Các câu hỏi thích ứng tập trung vào những nội dung vẫn cần học',
    renderDemo: (isActive, onCycleComplete) => (
      <LearnDemoMini isActive={isActive} onCycleComplete={onCycleComplete} />
    ),
  },
  {
    id: 'test',
    title: 'Kiểm tra',
    ctaText: 'Dùng thử ngay',
    ctaTo: '/explore',
    description: 'Các kỳ thi ôn luyện được xây dựng từ các học phần của bạn',
    renderDemo: (isActive, onCycleComplete) => (
      <TestDemoMini isActive={isActive} onCycleComplete={onCycleComplete} />
    ),
  },
  {
    id: 'games',
    title: 'Trò chơi',
    ctaText: 'Đăng ký',
    ctaTo: '/register',
    description: 'Đua với thời gian, vượt qua bạn bè và thực sự ghi nhớ kiến thức',
    renderDemo: (isActive, onCycleComplete) => (
      <MatchGamesDemoMini isActive={isActive} onCycleComplete={onCycleComplete} />
    ),
  },
];

const EXTENDED_CARDS = [
  ...DEMO_CARDS.map((card, index) => ({ ...card, originalIndex: index, key: card.id })),
  ...DEMO_CARDS.slice(0, 3).map((card, idx) => ({
    ...card,
    originalIndex: idx,
    key: `${card.id}-clone-${idx}`,
  })),
];

export default function GuestFeatureDemoCarousel() {
  const [trackIndex, setTrackIndex] = useState(0);
  const [noTransition, setNoTransition] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const activeIndex = trackIndex % DEMO_CARDS.length;

  const handlePrev = () => {
    if (trackIndex === 0) {
      setNoTransition(true);
      setTrackIndex(DEMO_CARDS.length);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setNoTransition(false);
          setTrackIndex(DEMO_CARDS.length - 1);
        });
      });
      return;
    }
    setTrackIndex((prev) => prev - 1);
  };

  const handleNext = useCallback(() => {
    setTrackIndex((prev) => {
      if (prev >= DEMO_CARDS.length) return prev;
      const next = prev + 1;
      if (next === DEMO_CARDS.length) {
        setTimeout(() => {
          setNoTransition(true);
          setTrackIndex(0);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              setNoTransition(false);
            });
          });
        }, 500);
      }
      return next;
    });
  }, []);

  const cardStep = isMobile ? 315 + 24 : 341 + 24;

  return (
    <section
      style={{
        backgroundImage:
          'radial-gradient(120% 60% at 50% 0px, #252A4B 0%, #151836 62%, #0D0F29 100%)',
      }}
      className="relative w-full pt-[48px] pb-[32px] overflow-hidden"
    >
      {/* Left Arrow */}
      <button
        type="button"
        onClick={handlePrev}
        aria-label="Tính năng trước"
        className="w-[42px] h-[42px] rounded-full bg-white text-[#282E3E] shadow-[0_4px_14px_rgba(10,9,45,0.22)] hover:bg-[#F6F7FB] flex items-center justify-center transition-all absolute left-3 sm:left-[45px] top-[288px] z-20"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      {/* Right Arrow */}
      <button
        type="button"
        onClick={handleNext}
        aria-label="Tính năng tiếp theo"
        className="w-[42px] h-[42px] rounded-full bg-white text-[#282E3E] shadow-[0_4px_14px_rgba(10,9,45,0.22)] hover:bg-[#F6F7FB] flex items-center justify-center transition-all absolute right-3 sm:right-[45px] top-[288px] z-20"
      >
        <ChevronRight className="w-5 h-5" />
      </button>

      {/* Viewport: 3 cards wide on desktop (341*3 + 24*2 = 1071px) */}
      <div className="max-w-[1071px] mx-auto px-4 sm:px-0 overflow-hidden">
        <div
          style={{
            transform: `translateX(-${trackIndex * cardStep}px)`,
          }}
          className={`flex items-stretch gap-[24px] ${
            noTransition ? '' : 'transition-transform duration-500 ease-out'
          }`}
        >
          {EXTENDED_CARDS.map((card, idx) => {
            const isLeftmostActive = idx === trackIndex;
            return (
              <div
                key={card.key}
                onClick={() => setTrackIndex(card.originalIndex)}
                className="w-[315px] sm:w-[341px] h-[528px] shrink-0 rounded-[20px] bg-[#EDEFFF] pt-[18px] px-[16px] pb-[16px] shadow-[0_1px_1px_0_rgba(10,9,45,0.08)] flex flex-col cursor-pointer"
              >
                {/* Header row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FeatureIcon type={card.id} />
                    <h3 className="text-[16px] font-bold leading-[24px] text-[#0A092D] tracking-[-0.01em] truncate">
                      {card.title}
                    </h3>
                  </div>

                  <Link
                    to={card.ctaTo}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-0.5 text-[14px] font-semibold leading-[20px] text-[#4255FF] hover:text-[#2F41E8] shrink-0"
                  >
                    <span>{card.ctaText}</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>

                {/* Description: 24px line-height, 48px height, 14px top/bottom spacing */}
                <p className="text-[14px] leading-[24px] text-[#282E3E] mt-[14px] mb-[14px] min-h-[48px] px-[4px]">
                  {card.description}
                </p>

                {/* Inner white demo panel — 16px padding, flex-1, default cursor */}
                <div className="flex-1 bg-white rounded-[16px] p-[16px] flex flex-col overflow-hidden cursor-default">
                  {card.renderDemo(isLeftmostActive, handleNext)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Pagination dots */}
      <div className="flex items-center justify-center gap-2 mt-[22px]">
        {DEMO_CARDS.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            onClick={() => setTrackIndex(idx)}
            aria-label={`Xem ${card.title}`}
            className={`h-2 rounded-full transition-all duration-300 ${
              idx === activeIndex
                ? 'w-6 bg-white'
                : 'w-2 bg-white/35 hover:bg-white/60'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
