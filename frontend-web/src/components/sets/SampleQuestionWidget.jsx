import React, { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { playCorrectSound, playIncorrectSound } from '../../utils/soundEffects';

function LearnModeBadgeIcon({ className = 'w-6 h-6' }) {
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

/**
 * Interactive Quizlet-style "Câu hỏi mẫu cho học phần này" widget (matches reference Image 1).
 */
export default function SampleQuestionWidget({ cards = [], onOpenLearnMode }) {
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [revealed, setRevealed] = useState(false);

  const sampleQuestions = useMemo(() => {
    if (!Array.isArray(cards) || cards.length < 2) return [];
    const limit = Math.min(cards.length, 7);
    return cards.slice(0, limit).map((targetCard, idx) => {
      const distractors = cards
        .filter((c) => c.id !== targetCard.id && c.term)
        .slice(0, 3)
        .map((c) => c.term);

      const rawOptions = [targetCard.term, ...distractors];
      const shift = idx % rawOptions.length;
      const options = [...rawOptions.slice(shift), ...rawOptions.slice(0, shift)];

      return {
        id: targetCard.id,
        prompt: targetCard.definition,
        correctTerm: targetCard.term,
        options,
      };
    });
  }, [cards]);

  const safeIdx = sampleQuestions.length > 0 ? Math.min(questionIdx, sampleQuestions.length - 1) : 0;
  const activeQuestion = sampleQuestions[safeIdx] || null;
  const showResult = selectedOption !== null || revealed;
  const isUserCorrect = selectedOption === activeQuestion?.correctTerm;

  const handleNextQuestion = () => {
    if (sampleQuestions.length === 0) return;
    setQuestionIdx((prev) => (prev + 1 < sampleQuestions.length ? prev + 1 : 0));
    setSelectedOption(null);
    setRevealed(false);
  };

  // Press any key to continue when answered
  useEffect(() => {
    if (!showResult) return undefined;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Escape') return;
      handleNextQuestion();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showResult, sampleQuestions.length]);

  if (!activeQuestion) return null;

  const handleSelectOption = (opt) => {
    if (showResult) return;
    setSelectedOption(opt);
    if (opt === activeQuestion?.correctTerm) {
      playCorrectSound();
    } else {
      playIncorrectSound();
    }
  };

  const handleRevealSkip = () => {
    if (showResult) return;
    setRevealed(true);
    playIncorrectSound();
  };

  return (
    <section className="space-y-[19px]">
      <h2 className="font-hurme text-[20px] font-bold tracking-normal text-[#282E3E] dark:text-white">
        Câu hỏi mẫu cho học phần này
      </h2>

      <div className="bg-white dark:bg-[#202140] rounded-2xl border border-[#EDEFF4]/80 dark:border-[#2E3856] shadow-[0_4px_20px_rgba(40,46,62,0.06)] overflow-hidden">
        {/* Soft Top Bar (+3px vertical height -> min-h-[68px], larger Learn icon, pill hover on Study with Learn) */}
        <div className="min-h-[68px] px-6 py-[16px] bg-[#F6F7FB] dark:bg-[#1A1C3A] grid grid-cols-3 items-center">
          <div className="flex items-center gap-2.5 text-[15px] font-bold text-[#282E3E] dark:text-white">
            <LearnModeBadgeIcon className="w-[31px] h-[31px] shrink-0" />
            <span>Học</span>
          </div>

          <span className="text-center text-[15px] font-bold text-[#282E3E] dark:text-white tabular-nums">
            {safeIdx + 1} / {sampleQuestions.length}
          </span>

          <div className="text-right">
            <button
              type="button"
              onClick={onOpenLearnMode}
              className="px-4 py-2 -mr-2 rounded-full bg-transparent hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] text-sm font-bold text-[#586380] dark:text-[#A8B1D1] transition-colors"
            >
              Dùng chế độ Học
            </button>
          </div>
        </div>

        {/* Question Body (options shifted down +4px, "Bạn không biết?" shifted down +2px & 1 size smaller) */}
        <div className="px-6 sm:px-8 pt-[35px] sm:pt-[39px] pb-[33px] sm:pb-[37px]">
          <p className="text-[19px] font-normal text-[#282E3E] dark:text-white leading-relaxed">
            {activeQuestion.prompt}
          </p>

          <div className="mt-[66px]">
            <p
              className={`text-sm font-bold ${
                showResult
                  ? isUserCorrect
                    ? 'text-[#0B6E4F] dark:text-[#18C57B]'
                    : 'text-[#B45309] dark:text-amber-400'
                  : 'text-[#586380] dark:text-[#A8B1D1]'
              }`}
            >
              {showResult
                ? isUserCorrect
                  ? 'Tuyệt vời!'
                  : 'Đừng lo, bạn vẫn đang học mà!'
                : 'Chọn đáp án đúng'}
            </p>

            <div className="mt-[33px] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {activeQuestion.options.map((opt, idx) => {
                const isSelected = selectedOption === opt;
                const isCorrectOpt = opt === activeQuestion.correctTerm;

                let btnClass =
                  'bg-white dark:bg-[#131432] border-2 border-[#E2E6F0] dark:border-[#2E3856] hover:bg-[#F6F7FB] hover:border-[#C5CCD9] dark:hover:bg-[#2E3856]/60 text-[#282E3E] dark:text-[#E2E8F0]';
                if (showResult) {
                  if (isCorrectOpt) {
                    btnClass = isUserCorrect
                      ? 'bg-white dark:bg-emerald-950/20 border-2 border-[#18AE79] text-[#282E3E] dark:text-white'
                      : 'bg-white dark:bg-emerald-950/20 border-2 border-dashed border-[#18AE79] cursor-pointer hover:bg-emerald-50/40 text-[#282E3E] dark:text-white';
                  } else if (isSelected && !isCorrectOpt) {
                    btnClass =
                      'bg-white dark:bg-amber-950/20 border-2 border-[#F59E0B]/70 text-[#282E3E] dark:text-white';
                  } else {
                    btnClass =
                      'bg-white dark:bg-[#171936] border-2 border-[#EDEFF4] dark:border-[#2E3856] text-[#939BB4] opacity-45';
                  }
                }

                return (
                  <button
                    key={`${activeQuestion.id}-${idx}-${opt}`}
                    type="button"
                    disabled={showResult && !(!isUserCorrect && isCorrectOpt)}
                    onClick={() => {
                      if (showResult && !isUserCorrect && isCorrectOpt) {
                        handleNextQuestion();
                      } else {
                        handleSelectOption(opt);
                      }
                    }}
                    className={`min-h-[58px] px-4 py-3.5 rounded-lg text-left flex items-center gap-3.5 transition ${btnClass}`}
                  >
                    {showResult && isCorrectOpt ? (
                      <Check className="w-5 h-5 text-[#18AE79] shrink-0" strokeWidth={2.6} />
                    ) : showResult && isSelected && !isCorrectOpt ? (
                      <X className="w-5 h-5 text-[#D9531E] shrink-0" strokeWidth={2.6} />
                    ) : (
                      <span className="w-7 h-7 rounded-full bg-[#EDEFF4] dark:bg-[#2E3856] text-[13px] font-bold text-[#586380] dark:text-[#A8B1D1] flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                    )}
                    <span className="text-[15.5px] font-normal tracking-[-0.01em] truncate">
                      {opt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom Bar */}
          {!showResult ? (
            <div className="mt-[34px] flex items-center justify-center pt-2">
              <button
                type="button"
                onClick={handleRevealSkip}
                className="text-[13px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline"
              >
                Bạn không biết?
              </button>
            </div>
          ) : (
            <div className="mt-[34px] flex items-center justify-between gap-4 pt-2">
              <span className="text-sm font-bold text-[#586380] dark:text-[#A8B1D1]">
                Nhấn phím bất kỳ để tiếp tục
              </span>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="h-10 px-6 rounded-full bg-[#4255FF] hover:bg-[#3545E0] text-white text-[15px] font-bold transition"
              >
                Tiếp tục
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
