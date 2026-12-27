import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  QuizletFlashcardsIcon,
  QuizletMultipleChoiceIcon,
  QuizletShuffleIcon,
  QuizletWrittenIcon,
} from './LearnOptionsPopover';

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

/**
 * Full Quizlet-style "Options" modal matching all 5 reference screenshots.
 */
export default function LearnOptionsModal({
  open,
  onClose,
  initialSettings,
  hasStarredCards,
  onSave,
  onRestartLearn,
  onStartQuickMode,
}) {
  const [draft, setDraft] = useState(initialSettings);
  const [optionsExiting, setOptionsExiting] = useState(false);
  const [hideOptionsForRestart, setHideOptionsForRestart] = useState(false);
  const [showRestartConfirm, setShowRestartConfirm] = useState(false);
  const [restartExiting, setRestartExiting] = useState(false);
  const [expanded, setExpanded] = useState({
    questionTypes: false,
    answerWith: false,
    images: false,
    grading: false,
  });

  useEffect(() => {
    if (open) {
      setOptionsExiting(false);
      setHideOptionsForRestart(false);
      setShowRestartConfirm(false);
      setRestartExiting(false);
      setDraft({
        answerWithTerm: initialSettings.promptSide === 'DEFINITION',
        answerWithDef: initialSettings.promptSide !== 'DEFINITION',
        showImagesQuestions: initialSettings.showImagesQuestions ?? true,
        showImagesChoices: initialSettings.showImagesChoices ?? false,
        gradingMode: initialSettings.gradingMode || (initialSettings.smartGrading ? 'moderate' : 'strict'),
        retypeCorrectAnswer: initialSettings.retypeCorrectAnswer ?? false,
        acceptSingleAnswer: initialSettings.acceptSingleAnswer ?? false,
        ...initialSettings,
      });
    }
  }, [open, initialSettings]);

  if (!open) return null;

  const isDirty = JSON.stringify(draft) !== JSON.stringify({
    answerWithTerm: initialSettings.promptSide === 'DEFINITION',
    answerWithDef: initialSettings.promptSide !== 'DEFINITION',
    showImagesQuestions: initialSettings.showImagesQuestions ?? true,
    showImagesChoices: initialSettings.showImagesChoices ?? false,
    gradingMode: initialSettings.gradingMode || (initialSettings.smartGrading ? 'moderate' : 'strict'),
    retypeCorrectAnswer: initialSettings.retypeCorrectAnswer ?? false,
    acceptSingleAnswer: initialSettings.acceptSingleAnswer ?? false,
    ...initialSettings,
  });

  const toggleDraftType = (type) => {
    setDraft((prev) => {
      const exists = prev.enabledTypes.includes(type);
      if (exists) {
        if (prev.enabledTypes.length <= 1) return prev;
        return { ...prev, enabledTypes: prev.enabledTypes.filter((t) => t !== type) };
      }
      return { ...prev, enabledTypes: [...prev.enabledTypes, type] };
    });
  };

  const toggleAnswerWith = (which) => {
    setDraft((prev) => {
      if (which === 'term') {
        const nextTerm = !prev.answerWithTerm;
        if (!nextTerm && !prev.answerWithDef) return prev;
        return {
          ...prev,
          answerWithTerm: nextTerm,
          promptSide: nextTerm && !prev.answerWithDef ? 'DEFINITION' : 'TERM',
        };
      }
      const nextDef = !prev.answerWithDef;
      if (!nextDef && !prev.answerWithTerm) return prev;
      return {
        ...prev,
        answerWithDef: nextDef,
        promptSide: prev.answerWithTerm && !nextDef ? 'DEFINITION' : 'TERM',
      };
    });
  };

  const toggleAccordion = (key) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const gradingChoices = [
    {
      key: 'relaxed',
      title: 'Nới lỏng',
      desc: 'Chấp nhận đáp án với đại ý đúng. Từ đồng nghĩa, cách diễn đạt lại và lỗi chính tả cũng được chấp nhận.',
    },
    {
      key: 'moderate',
      title: 'Vừa phải',
      desc: 'Câu trả lời phải khớp, nhưng chấp nhận lỗi chính tả (ví dụ: sai dấu, thiếu chữ cái).',
    },
    {
      key: 'strict',
      title: 'Chặt chẽ',
      desc: 'Yêu cầu câu trả lời hoàn toàn trùng khớp. Chỉ chấp nhận lỗi nhỏ về kiểu cách (viết hoa, chấm câu hoặc chữ trong ngoặc đơn).',
    },
  ];

  const handleTriggerRestart = () => {
    setOptionsExiting(true);
    setTimeout(() => {
      setOptionsExiting(false);
      setHideOptionsForRestart(true);
      setShowRestartConfirm(true);
    }, 220);
  };

  const handleCancelRestart = () => {
    setRestartExiting(true);
    setTimeout(() => {
      setRestartExiting(false);
      setShowRestartConfirm(false);
      setHideOptionsForRestart(false);
    }, 220);
  };

  return (
    <>
      {!hideOptionsForRestart && (
        <div
          style={{ backgroundColor: 'rgba(40, 46, 62, 0.56)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 quizlet-popup-backdrop"
        >
          <div
            className={`bg-white dark:bg-[#202140] rounded-2xl max-w-[620px] w-full max-h-[calc(78vh-12px)] flex flex-col shadow-[0_20px_60px_rgba(15,23,42,0.28)] overflow-hidden transition-all duration-200 ease-in quizlet-popup-drop-in ${
              optionsExiting ? '-translate-y-10 opacity-0' : 'translate-y-0 opacity-100'
            }`}
          >
        {/* Scrollable Body */}
        <div className="px-[25px] pt-6 pb-8 space-y-3.5 overflow-y-auto quizlet-modal-scroll flex-1">
          <h2 className="font-hurme text-[30px] font-bold tracking-tight text-[#282E3E] dark:text-white pt-[5px] pb-1">
            Tùy chọn
          </h2>

          {/* Top 3 Pill Buttons matching compact popover border/color + +2px height */}
          <div className="grid grid-cols-3 gap-3 pb-1">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, shuffle: !p.shuffle }))}
              className={`h-[56px] px-3.5 rounded-full border-[2px] font-hurme text-[15.5px] font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer ${
                draft.shuffle
                  ? 'border-[#7B8CFF] bg-[#F2F4FF] text-[#4255FF] hover:bg-[#E7EBFF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'border-transparent bg-[#F6F7FB] text-[#586380] hover:bg-[#EDEFF4] hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
              }`}
            >
              <QuizletShuffleIcon className="w-[21px] h-[21px] shrink-0" />
              <span>Trộn thẻ</span>
            </button>

            <button
              type="button"
              disabled={!hasStarredCards}
              onClick={() => setDraft((p) => ({ ...p, studyStarred: !p.studyStarred }))}
              className={`h-[56px] px-3.5 rounded-full border-[2px] font-hurme text-[15px] font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${
                draft.studyStarred
                  ? 'border-[#7B8CFF] bg-[#F2F4FF] text-[#4255FF] hover:bg-[#E7EBFF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'border-transparent bg-[#F6F7FB] text-[#586380] enabled:hover:bg-[#EDEFF4] enabled:hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
              }`}
            >
              <Star className={`w-[20px] h-[20px] shrink-0 ${draft.studyStarred ? 'fill-current' : ''}`} strokeWidth={2} />
              <span className="leading-tight text-center">Học thuật ngữ có gắn sao</span>
            </button>

            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
              className={`h-[56px] px-3.5 rounded-full border-[2px] font-hurme text-[15px] font-bold inline-flex items-center justify-center gap-2.5 transition-all duration-150 cursor-pointer ${
                draft.soundEnabled
                  ? 'border-[#7B8CFF] bg-[#F2F4FF] text-[#4255FF] hover:bg-[#E7EBFF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'border-transparent bg-[#F6F7FB] text-[#586380] hover:bg-[#EDEFF4] hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
              }`}
            >
              <Volume2 className="w-[20px] h-[20px] shrink-0 self-center" strokeWidth={2.1} />
              <span className="leading-[1.2] text-center">Hiệu ứng<br />âm thanh</span>
            </button>
          </div>

          {/* Accordion 1: Question types (Image 1) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('questionTypes')}
              className="w-full px-6 py-[25px] flex items-center justify-between text-[15px] font-bold text-[#282E3E] dark:text-white cursor-pointer"
            >
              <span>Loại câu hỏi</span>
              <ChevronDown
                className={`w-[22px] h-[22px] text-[#586380] transition-transform duration-200 ${
                  expanded.questionTypes ? 'rotate-180' : ''
                }`}
                strokeWidth={2.6}
              />
            </button>
            {expanded.questionTypes && (
              <div className="px-6 pb-7 pt-3 space-y-7">
                {[
                  { key: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm', icon: QuizletMultipleChoiceIcon },
                  { key: 'WRITTEN', label: 'Tự luận', icon: QuizletWrittenIcon },
                  { key: 'FLASHCARD_KNOW', label: 'Thẻ ghi nhớ', icon: QuizletFlashcardsIcon },
                ].map(({ key, label, icon: Icon }) => (
                  <div
                    key={key}
                    onClick={() => toggleDraftType(key)}
                    className="flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3 text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      <Icon className="w-[20px] h-[20px] shrink-0" />
                      <span>{label}</span>
                    </div>
                    <div onClick={(e) => e.stopPropagation()}>
                      <ToggleSwitch
                        checked={draft.enabledTypes.includes(key)}
                        onChange={() => toggleDraftType(key)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Accordion 2: Answer with (Image 2: Term / Definition switches) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('answerWith')}
              className="w-full px-6 py-[25px] flex items-center justify-between text-[15px] font-bold text-[#282E3E] dark:text-white cursor-pointer"
            >
              <span>Trả lời bằng</span>
              <ChevronDown
                className={`w-[22px] h-[22px] text-[#586380] transition-transform duration-200 ${
                  expanded.answerWith ? 'rotate-180' : ''
                }`}
                strokeWidth={2.6}
              />
            </button>
            {expanded.answerWith && (
              <div className="px-6 pb-7 pt-3 space-y-7">
                <div
                  onClick={() => toggleAnswerWith('term')}
                  className="flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Thuật ngữ
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <ToggleSwitch
                      checked={Boolean(draft.answerWithTerm)}
                      onChange={() => toggleAnswerWith('term')}
                    />
                  </div>
                </div>

                <div
                  onClick={() => toggleAnswerWith('def')}
                  className="flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Định nghĩa
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <ToggleSwitch
                      checked={Boolean(draft.answerWithDef)}
                      onChange={() => toggleAnswerWith('def')}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Accordion 3: See images with (Image 3: Questions / Answer choices switches) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('images')}
              className="w-full px-6 py-[25px] flex items-center justify-between text-[15px] font-bold text-[#282E3E] dark:text-white cursor-pointer"
            >
              <span>Hiển thị hình ảnh với</span>
              <ChevronDown
                className={`w-[22px] h-[22px] text-[#586380] transition-transform duration-200 ${
                  expanded.images ? 'rotate-180' : ''
                }`}
                strokeWidth={2.6}
              />
            </button>
            {expanded.images && (
              <div className="px-6 pb-7 pt-3 space-y-7">
                <div
                  onClick={() =>
                    setDraft((p) => ({ ...p, showImagesQuestions: !p.showImagesQuestions }))
                  }
                  className="flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Câu hỏi
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <ToggleSwitch
                      checked={Boolean(draft.showImagesQuestions)}
                      onChange={() =>
                        setDraft((p) => ({ ...p, showImagesQuestions: !p.showImagesQuestions }))
                      }
                    />
                  </div>
                </div>

                <div
                  onClick={() =>
                    setDraft((p) => ({ ...p, showImagesChoices: !p.showImagesChoices }))
                  }
                  className="flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                    Lựa chọn đáp án
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <ToggleSwitch
                      checked={Boolean(draft.showImagesChoices)}
                      onChange={() =>
                        setDraft((p) => ({ ...p, showImagesChoices: !p.showImagesChoices }))
                      }
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Accordion 4: Grading options (Tùy chọn sửa sai - matches reference images 2 & 3) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('grading')}
              className="w-full px-6 py-[25px] flex items-center justify-between text-[15px] font-bold text-[#282E3E] dark:text-white cursor-pointer"
            >
              <span>Tùy chọn sửa sai</span>
              <ChevronDown
                className={`w-[22px] h-[22px] text-[#586380] transition-transform duration-200 ${
                  expanded.grading ? 'rotate-180' : ''
                }`}
                strokeWidth={2.6}
              />
            </button>
            {expanded.grading && (
              <div className="px-6 pb-7 pt-3 space-y-6">
                {gradingChoices.map((opt) => {
                  const selected = draft.gradingMode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          gradingMode: opt.key,
                          smartGrading: opt.key !== 'strict',
                        }))
                      }
                      className="w-full flex items-start justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="space-y-1">
                        <p className="text-[15px] font-bold text-[#586380] dark:text-[#CBD5E1]">
                          {opt.title}
                        </p>
                        <p className="font-hurme text-[13.5px] leading-relaxed text-[#586380] dark:text-[#A8B1D1]">
                          {opt.desc}
                        </p>
                      </div>
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition ${
                          selected
                            ? 'border-[#282E3E] dark:border-white'
                            : 'border-[#586380] dark:border-[#A8B1D1]'
                        }`}
                      >
                        {selected && (
                          <span className="w-2.5 h-2.5 rounded-full bg-[#282E3E] dark:bg-white" />
                        )}
                      </span>
                    </button>
                  );
                })}

                <div className="border-t border-[#E6E9F2] dark:border-[#2E3856] pt-6 space-y-6">
                  <div
                    onClick={() => {
                      if (!draft.enabledTypes.includes('WRITTEN')) return;
                      setDraft((p) => ({ ...p, retypeCorrectAnswer: !p.retypeCorrectAnswer }));
                    }}
                    className={`flex items-start justify-between gap-4 ${
                      draft.enabledTypes.includes('WRITTEN')
                        ? 'cursor-pointer'
                        : 'opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-[15px] font-bold text-[#586380] dark:text-[#CBD5E1]">
                        Nhập lại câu trả lời đúng
                      </p>
                      <p className="font-hurme text-[13.5px] leading-relaxed text-[#586380] dark:text-[#A8B1D1]">
                        Nếu bạn trả lời sai một câu hỏi tự luận, bạn sẽ nhìn thấy câu trả lời đúng và được yêu cầu nhập câu trả lời đó vào trước khi chuyển sang câu hỏi tiếp theo. Tính năng này chỉ khả dụng khi bật câu hỏi tự luận.
                      </p>
                    </div>
                    <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                      <ToggleSwitch
                        checked={Boolean(draft.retypeCorrectAnswer && draft.enabledTypes.includes('WRITTEN'))}
                        onChange={() => {
                          if (!draft.enabledTypes.includes('WRITTEN')) return;
                          setDraft((p) => ({ ...p, retypeCorrectAnswer: !p.retypeCorrectAnswer }));
                        }}
                      />
                    </div>
                  </div>

                  <div
                    onClick={() =>
                      setDraft((p) => ({ ...p, acceptSingleAnswer: !p.acceptSingleAnswer }))
                    }
                    className="flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div className="space-y-1">
                      <p className="text-[15px] font-bold text-[#586380] dark:text-[#CBD5E1]">
                        Chỉ cần 1 đáp án
                      </p>
                      <p className="font-hurme text-[13.5px] leading-relaxed text-[#586380] dark:text-[#A8B1D1]">
                        Đánh dấu câu trả lời là chính xác khi cung cấp ít nhất một đáp án đúng. Câu trả lời phải được phân tách bằng dấu gạch chéo ( / ), dấu phẩy ( , ) hoặc dấu chấm phẩy ( ; ).
                      </p>
                    </div>
                    <div className="pt-1" onClick={(e) => e.stopPropagation()}>
                      <ToggleSwitch
                        checked={Boolean(draft.acceptSingleAnswer)}
                        onChange={() =>
                          setDraft((p) => ({ ...p, acceptSingleAnswer: !p.acceptSingleAnswer }))
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Text to speech (Image 5) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] px-6 py-[25px] flex items-center justify-between">
            <span className="text-[15px] font-bold text-[#282E3E] dark:text-white">
              Tự động đọc văn bản
            </span>
            <ToggleSwitch
              checked={draft.autoTts}
              onChange={() => setDraft((p) => ({ ...p, autoTts: !p.autoTts }))}
            />
          </div>

          {/* Write mode & Spell mode (Image 5) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] py-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartQuickMode('WRITE');
              }}
              className="w-full px-6 py-[21px] flex items-center justify-between text-[15px] font-bold text-[#282E3E] dark:text-white cursor-pointer"
            >
              <span>Chế độ Viết</span>
              <span className="text-[#4255FF] dark:text-[#8E9BFF] inline-flex items-center gap-1 font-bold">
                Bắt đầu <ChevronRight className="w-4 h-4" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onStartQuickMode('SPELL');
              }}
              className="w-full px-6 py-[21px] flex items-center justify-between text-[15px] font-bold text-[#282E3E] dark:text-white cursor-pointer"
            >
              <span>Chế độ Chính tả</span>
              <span className="text-[#4255FF] dark:text-[#8E9BFF] inline-flex items-center gap-1 font-bold">
                Bắt đầu <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>

          {/* Privacy Policy card (Image 5) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] px-6 py-[25px] cursor-pointer">
            <span className="text-[15px] font-bold text-[#4255FF] dark:text-[#8E9BFF]">
              Chính sách bảo mật
            </span>
          </div>
        </div>

        {/* Soft fade + clearer divider above Sticky Footer (vertically centered buttons) */}
        <div className="relative bg-white dark:bg-[#202140] border-t border-[#E6E9F2] dark:border-[#2E3856] shadow-[0_-8px_20px_rgba(255,255,255,0.92)] dark:shadow-[0_-8px_20px_rgba(32,33,64,0.92)]">
          <div className="h-9 -mt-9 bg-gradient-to-t from-white via-white/85 to-transparent dark:from-[#202140] dark:via-[#202140]/85 pointer-events-none" />
          <div className="px-[25px] py-[22px] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleTriggerRestart}
              className="ml-[5px] font-hurme text-[15px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              Khởi động lại Học
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-[21.5px] py-[11.5px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] font-hurme text-[15px] font-bold text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!isDirty}
                onClick={() => {
                  onSave(draft);
                  onClose();
                }}
                className={`px-[25.5px] py-[11.5px] rounded-full font-hurme text-[15px] font-bold transition ${
                  isDirty
                    ? 'bg-[#4255FF] hover:bg-[#3445E0] text-white cursor-pointer'
                    : 'bg-[#F6F7FB] dark:bg-[#131432] text-[#939BB4] cursor-not-allowed'
                }`}
              >
                Lưu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
      )}

      {/* Restart Learn Confirmation Modal (matched reference screenshot) */}
      {showRestartConfirm && (
        <div
          style={{ backgroundColor: 'rgba(40, 46, 62, 0.56)' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 quizlet-popup-backdrop"
        >
          <div
            className={`-mt-[175px] bg-white dark:bg-[#202140] rounded-2xl max-w-[767px] w-full shadow-[0_20px_60px_rgba(15,23,42,0.28)] relative overflow-hidden transition-all duration-200 ease-in quizlet-popup-drop-in ${
              restartExiting ? '-translate-y-8 opacity-0' : 'translate-y-0 opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={handleCancelRestart}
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
                onClick={handleCancelRestart}
                className="px-6 py-[8.5px] rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14.5px] font-bold text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                Không, tiếp tục
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRestartConfirm(false);
                  setHideOptionsForRestart(false);
                  onClose();
                  onRestartLearn();
                }}
                className="px-7 py-[8.5px] rounded-full bg-[#B90024] hover:bg-[#9E001E] text-white text-[14.5px] font-bold transition shadow-sm cursor-pointer"
              >
                Có, khởi động lại chế độ Học
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
