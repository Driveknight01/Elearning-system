import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Copy,
  List,
  Pencil,
  Shuffle,
  Star,
  Volume2,
  X,
} from 'lucide-react';

function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
        checked ? 'bg-[#4255FF]' : 'bg-[#939BB4]/60 dark:bg-[#2E3856]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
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
      title: 'Linh hoạt',
      desc: 'Ý nghĩa chung của câu trả lời được chấp nhận là đúng. Từ đồng nghĩa, diễn đạt lại và lỗi gõ nhẹ cũng được chấp nhận.',
    },
    {
      key: 'moderate',
      title: 'Trung bình',
      desc: 'Yêu cầu khớp chính xác, nhưng chấp nhận lỗi chính tả nhẹ (ví dụ: dấu câu, thiếu chữ cái).',
    },
    {
      key: 'strict',
      title: 'Chặt chẽ',
      desc: 'Yêu cầu khớp chính xác tuyệt đối. Chỉ chấp nhận khác biệt rất nhỏ (viết hoa, dấu câu hoặc nội dung trong ngoặc).',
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
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            className={`bg-white dark:bg-[#202140] rounded-2xl max-w-[580px] w-full max-h-[74vh] flex flex-col shadow-[0_20px_60px_rgba(15,23,42,0.25)] overflow-hidden transition-all duration-200 ease-in animate-modal-drop-in ${
              optionsExiting ? '-translate-y-10 opacity-0' : 'translate-y-0 opacity-100'
            }`}
          >
        {/* Scrollable Body */}
        <div className="px-7 pt-5 pb-5 space-y-3.5 overflow-y-auto flex-1">
          <h2 className="text-[24px] font-extrabold text-[#282E3E] dark:text-white pb-0.5">
            Tùy chọn
          </h2>

          {/* Top 3 Pill Buttons: larger, gray text, thicker hover border */}
          <div className="grid grid-cols-3 gap-3.5 pb-1">
            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, shuffle: !p.shuffle }))}
              className={`h-14 px-4 rounded-full border-2 text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 ${
                draft.shuffle
                  ? 'border-[#4255FF] bg-white text-[#4255FF] hover:bg-[#ECEFFF]/50 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'border-transparent bg-[#F6F7FB] text-[#586380] hover:bg-[#ECEFFF]/60 hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
              }`}
            >
              <Shuffle className="w-[18px] h-[18px] shrink-0" />
              <span>Trộn thẻ</span>
            </button>

            <button
              type="button"
              disabled={!hasStarredCards}
              onClick={() => setDraft((p) => ({ ...p, studyStarred: !p.studyStarred }))}
              className={`h-14 px-4 rounded-full border-2 text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 disabled:opacity-45 disabled:cursor-not-allowed ${
                draft.studyStarred
                  ? 'border-[#4255FF] bg-white text-[#4255FF] hover:bg-[#ECEFFF]/50 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'border-transparent bg-[#F6F7FB] text-[#586380] enabled:hover:bg-[#ECEFFF]/60 enabled:hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
              }`}
            >
              <Star className={`w-[18px] h-[18px] shrink-0 ${draft.studyStarred ? 'fill-current' : ''}`} />
              <span className="leading-tight text-left">Thẻ gắn sao</span>
            </button>

            <button
              type="button"
              onClick={() => setDraft((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
              className={`h-14 px-4 rounded-full border-2 text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-all duration-150 ${
                draft.soundEnabled
                  ? 'border-[#4255FF] bg-white text-[#4255FF] hover:bg-[#ECEFFF]/50 dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                  : 'border-transparent bg-[#F6F7FB] text-[#586380] hover:bg-[#ECEFFF]/60 hover:border-[#7B8CFF] dark:bg-[#131432] dark:text-[#A8B1D1]'
              }`}
            >
              <Volume2 className="w-[18px] h-[18px] shrink-0" />
              <span className="leading-tight text-left">Âm thanh</span>
            </button>
          </div>

          {/* Accordion 1: Question types (Image 1) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('questionTypes')}
              className="w-full px-6 py-6 flex items-center justify-between text-[14px] font-bold text-[#282E3E] dark:text-white hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition"
            >
              <span>Loại câu hỏi</span>
              <ChevronDown
                className={`w-4 h-4 text-[#586380] transition-transform duration-200 ${
                  expanded.questionTypes ? 'rotate-180' : ''
                }`}
              />
            </button>
            {expanded.questionTypes && (
              <div className="px-6 pb-7 pt-3 space-y-7">
                {[
                  { key: 'MULTIPLE_CHOICE', label: 'Trắc nghiệm', icon: List },
                  { key: 'WRITTEN', label: 'Tự luận', icon: Pencil },
                  { key: 'FLASHCARD_KNOW', label: 'Thẻ ghi nhớ', icon: Copy },
                ].map(({ key, label, icon: Icon }) => (
                  <div
                    key={key}
                    onClick={() => toggleDraftType(key)}
                    className="flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3 text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      <Icon className="w-4 h-4" />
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
              className="w-full px-6 py-6 flex items-center justify-between text-[14px] font-bold text-[#282E3E] dark:text-white hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition"
            >
              <span>Trả lời bằng</span>
              <ChevronDown
                className={`w-4 h-4 text-[#586380] transition-transform duration-200 ${
                  expanded.answerWith ? 'rotate-180' : ''
                }`}
              />
            </button>
            {expanded.answerWith && (
              <div className="px-6 pb-7 pt-3 space-y-7">
                <div
                  onClick={() => toggleAnswerWith('term')}
                  className="flex items-center justify-between cursor-pointer"
                >
                  <span className="text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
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
                  <span className="text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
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
              className="w-full px-6 py-6 flex items-center justify-between text-[14px] font-bold text-[#282E3E] dark:text-white hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition"
            >
              <span>Hiển thị hình ảnh với</span>
              <ChevronDown
                className={`w-4 h-4 text-[#586380] transition-transform duration-200 ${
                  expanded.images ? 'rotate-180' : ''
                }`}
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
                  <span className="text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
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
                  <span className="text-[14px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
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

          {/* Accordion 4: Grading options (Image 4: Relaxed / Moderate / Strict radios) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleAccordion('grading')}
              className="w-full px-6 py-6 flex items-center justify-between text-[14px] font-bold text-[#282E3E] dark:text-white hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition"
            >
              <span>Tùy chọn chấm điểm</span>
              <ChevronDown
                className={`w-4 h-4 text-[#586380] transition-transform duration-200 ${
                  expanded.grading ? 'rotate-180' : ''
                }`}
              />
            </button>
            {expanded.grading && (
              <div className="px-6 pb-7 pt-3 space-y-7">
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
                      className="w-full flex items-start justify-between gap-4 text-left"
                    >
                      <div className="space-y-1">
                        <p className="text-[14px] font-bold text-[#282E3E] dark:text-white">
                          {opt.title}
                        </p>
                        <p className="text-[12.5px] leading-relaxed text-[#586380] dark:text-[#A8B1D1]">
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
              </div>
            )}
          </div>

          {/* Text to speech (Image 5) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] px-6 py-6 flex items-center justify-between">
            <span className="text-[14px] font-bold text-[#282E3E] dark:text-white">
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
              className="w-full px-6 py-4.5 py-5 flex items-center justify-between text-[14px] font-bold text-[#282E3E] dark:text-white hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition"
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
              className="w-full px-6 py-5 flex items-center justify-between text-[14px] font-bold text-[#282E3E] dark:text-white hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition"
            >
              <span>Chế độ Chính tả</span>
              <span className="text-[#4255FF] dark:text-[#8E9BFF] inline-flex items-center gap-1 font-bold">
                Bắt đầu <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          </div>

          {/* Privacy Policy card (Image 5) */}
          <div className="rounded-xl bg-[#F6F7FB] dark:bg-[#131432] px-6 py-6 hover:bg-[#EDEFF4]/60 dark:hover:bg-[#2E3856]/40 transition cursor-pointer">
            <span className="text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF]">
              Chính sách bảo mật
            </span>
          </div>
        </div>

        {/* Soft fade above footer + Sticky Footer */}
        <div className="relative bg-white dark:bg-[#202140]">
          <div className="h-5 -mt-5 bg-gradient-to-t from-white to-transparent dark:from-[#202140] pointer-events-none" />
          <div className="px-7 py-3.5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleTriggerRestart}
              className="text-[14px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
            >
              Khởi động lại
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#282E3E] dark:text-[#A8B1D1] transition"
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
                className={`px-6 py-2.5 rounded-full text-[14px] font-bold transition ${
                  isDirty
                    ? 'bg-[#4255FF] hover:bg-[#3445E0] text-white'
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

      {/* Restart Learn Confirmation Modal (higher position, wider 660px, reverses back to Options on Cancel) */}
      {showRestartConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-start justify-center pt-16 sm:pt-24 p-4">
          <div
            className={`bg-white dark:bg-[#202140] rounded-2xl max-w-[660px] w-full p-7 sm:p-8 shadow-[0_20px_60px_rgba(15,23,42,0.28)] relative transition-all duration-200 ease-in ${
              restartExiting ? '-translate-y-8 opacity-0' : 'animate-modal-drop-in'
            }`}
          >
            <button
              type="button"
              onClick={handleCancelRestart}
              className="absolute top-5 right-5 w-9 h-9 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition"
              aria-label="Đóng"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-[24px] sm:text-[26px] font-extrabold text-[#282E3E] dark:text-white pr-8">
              Khởi động lại chế độ Học?
            </h3>

            <p className="mt-3.5 text-[15px] leading-[1.6] text-[#282E3E]/85 dark:text-[#A8B1D1]">
              Chế độ Học sử dụng dữ liệu học tập của bạn để nhận diện các thẻ bạn hay nhầm lẫn nhất.
              Khởi động lại sẽ đặt lại mục tiêu và toàn bộ tiến độ hiện tại, nghĩa là bạn sẽ học lại
              tất cả các thuật ngữ từ đầu.
            </p>

            <div className="mt-8 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelRestart}
                className="px-5 py-2.5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#131432] dark:hover:bg-[#2E3856] text-[14px] font-bold text-[#282E3E] dark:text-[#D9DDE8] transition"
              >
                Không, học tiếp
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRestartConfirm(false);
                  setHideOptionsForRestart(false);
                  onClose();
                  onRestartLearn();
                }}
                className="px-6 py-2.5 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[14px] font-bold transition shadow-sm"
              >
                Có, khởi động lại
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
