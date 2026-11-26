import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  Loader2,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import WriteOptionsModal from '../components/study/WriteOptionsModal';
import assessmentApi from '../api/assessmentApi';
import flashcardApi from '../api/flashcardApi';
import { useAuthStore } from '../store/useAuthStore';
import { useTextToSpeech } from '../hooks/useTextToSpeech';
import { extractApiErrorMessage } from '../utils/userHelpers';
import {
  playCorrectSound,
  playIncorrectSound,
  playRoundCompleteSound,
} from '../utils/soundEffects';

function normalizeBasic(value) {
  return (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export default function WriteModePage() {
  const { id, shareToken } = useParams();
  const [searchParams] = useSearchParams();
  const queryToken = searchParams.get('token') || undefined;

  const { isAuthenticated } = useAuthStore();
  const { speak } = useTextToSpeech();

  const [setDetail, setSetDetail] = useState(null);
  const [resolvedSetId, setResolvedSetId] = useState(id ? Number(id) : null);
  const [starredCardIds, setStarredCardIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [settings, setSettings] = useState({
    studyStarred: false,
    promptSide: 'DEFINITION',
    gradingMode: 'moderate',
    smartGrading: true,
    autoTts: false,
    soundEnabled: true,
  });

  // Write Deck State
  const [totalUniqueCards, setTotalUniqueCards] = useState(0);
  const [totalRoundCards, setTotalRoundCards] = useState(0);
  const [remainingQueue, setRemainingQueue] = useState([]);
  const [incorrectPile, setIncorrectPile] = useState([]);
  const [correctPile, setCorrectPile] = useState([]);
  const [currentRoundItems, setCurrentRoundItems] = useState([]);
  const [roundHistory, setRoundHistory] = useState([]);
  const [masteredTotalCount, setMasteredTotalCount] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundCheckpoint, setRoundCheckpoint] = useState(false);
  const [completedAll, setCompletedAll] = useState(false);

  // Current Card Input, Copy Input & Feedback
  const [userInput, setUserInput] = useState('');
  const [copyInput, setCopyInput] = useState('');
  const [isGrading, setIsGrading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [correctOverlayKey, setCorrectOverlayKey] = useState(0);
  const [showCorrectOverlay, setShowCorrectOverlay] = useState(false);
  const [prefsToastVisible, setPrefsToastVisible] = useState(false);
  const [prefsToastKey, setPrefsToastKey] = useState(0);

  const startedAtRef = useRef(Date.now());
  const cardStartedAtRef = useRef(Date.now());
  const allAttemptLogsRef = useRef([]);
  const lastSpokenKeyRef = useRef('');
  const hasMountedSettingsRef = useRef(false);

  const backToSetUrl = shareToken
    ? `/sets/share/${encodeURIComponent(shareToken)}`
    : `/sets/${resolvedSetId || id}${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`;

  const loadWriteSession = useCallback(async () => {
    setLoading(true);
    setError('');
    setCompletedAll(false);
    setRoundCheckpoint(false);
    setRoundNumber(1);
    setFeedback(null);
    setShowCorrectOverlay(false);
    setUserInput('');
    setCopyInput('');
    setIncorrectPile([]);
    setCorrectPile([]);
    setCurrentRoundItems([]);
    setRoundHistory([]);
    setMasteredTotalCount(0);
    setTotalUniqueCards(0);
    allAttemptLogsRef.current = [];
    lastSpokenKeyRef.current = '';

    try {
      let targetSetId = id ? Number(id) : null;
      let detail = setDetail;

      if (!detail || (targetSetId && detail.id !== targetSetId)) {
        const setRes = shareToken
          ? await flashcardApi.getSetByShareToken(shareToken)
          : await flashcardApi.getSetById(targetSetId, queryToken);
        detail = setRes.data;
        setSetDetail(detail);
        targetSetId = detail.id;
        setResolvedSetId(targetSetId);

        if (isAuthenticated) {
          flashcardApi
            .getStarredCards(targetSetId, queryToken)
            .then((s) => setStarredCardIds(s.data?.cardIds || []))
            .catch(() => {});
        }
      }

      const effectiveShareToken = queryToken || (shareToken ? detail?.shareToken : undefined);
      const res = await assessmentApi.generateTest({
        setId: targetSetId,
        mode: 'ADAPTIVE_LEARN',
        questionTypes: ['WRITTEN'],
        promptSide: settings.promptSide,
        starredOnly: settings.studyStarred,
        shareToken: effectiveShareToken,
      });

      const raw = (res.data?.questions || []).map((q) => ({
        ...q,
        questionType: 'WRITTEN',
      }));
      setRemainingQueue(raw);
      setTotalRoundCards(raw.length);
      setTotalUniqueCards(raw.length);
      startedAtRef.current = Date.now();
      cardStartedAtRef.current = Date.now();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể tải chế độ Viết.'));
    } finally {
      setLoading(false);
    }
  }, [id, shareToken, queryToken, isAuthenticated, settings.promptSide, settings.studyStarred]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadWriteSession();
  }, [loadWriteSession]);

  // Preferences updated toast
  useEffect(() => {
    if (!hasMountedSettingsRef.current) {
      hasMountedSettingsRef.current = true;
      return;
    }
    setPrefsToastVisible(true);
    setPrefsToastKey((k) => k + 1);
  }, [settings]);

  useEffect(() => {
    if (!prefsToastVisible) return undefined;
    const timer = setTimeout(() => setPrefsToastVisible(false), 3800);
    return () => clearTimeout(timer);
  }, [prefsToastVisible, prefsToastKey]);

  const currentCard = remainingQueue[0] || null;
  // Reflect immediate Remaining/Incorrect/Correct updates while viewing feedback (matching Quizlet screenshots)
  const pendingWrong = Boolean(feedback && !feedback.isCorrect);
  const pendingRight = Boolean(showCorrectOverlay || (feedback && feedback.isCorrect));
  const remainingCount = completedAll
    ? 0
    : Math.max(0, remainingQueue.length - (pendingWrong || pendingRight ? 1 : 0));
  const incorrectCount = completedAll ? 0 : incorrectPile.length + (pendingWrong ? 1 : 0);
  const correctCount = completedAll
    ? totalUniqueCards
    : correctPile.length + (pendingRight ? 1 : 0);
  const barTotal = Math.max(1, completedAll ? totalUniqueCards : totalRoundCards);

  const promptLang = settings.promptSide === 'TERM' ? setDetail?.termLang : setDetail?.defLang;
  const answerLang = settings.promptSide === 'TERM' ? setDetail?.defLang : setDetail?.termLang;

  // Auto TTS: read prompt ONLY ONCE per card
  useEffect(() => {
    if (!currentCard || loading || completedAll || roundCheckpoint || optionsOpen) return;
    if (!settings.autoTts) return;
    const key = `${roundNumber}-${remainingQueue.length}-${currentCard.cardId}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;
    speak(currentCard.prompt, promptLang);
  }, [
    currentCard,
    roundNumber,
    remainingQueue.length,
    loading,
    completedAll,
    roundCheckpoint,
    optionsOpen,
    settings.autoTts,
    promptLang,
    speak,
  ]);

  const submitFinalAttempt = useCallback(
    async (logs) => {
      if (!isAuthenticated || !resolvedSetId || logs.length === 0) return;
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      try {
        await assessmentApi.submitTest({
          setId: resolvedSetId,
          mode: 'ADAPTIVE_LEARN',
          promptSide: settings.promptSide,
          durationSeconds,
          shareToken: queryToken || (shareToken ? setDetail?.shareToken : undefined),
          answers: logs,
        });
      } catch {
        // Ignore non-critical submission error
      }
    },
    [isAuthenticated, resolvedSetId, settings.promptSide, queryToken, shareToken, setDetail?.shareToken]
  );

  const commitCardOutcome = useCallback(
    (card, isCorrect, typedText) => {
      const responseTimeMs = Math.max(100, Date.now() - cardStartedAtRef.current);
      allAttemptLogsRef.current.push({
        cardId: card.cardId,
        questionType: 'WRITTEN',
        userAnswer: typedText,
        responseTimeMs,
      });

      const nextRemaining = remainingQueue.slice(1);
      const nextIncorrect = isCorrect ? incorrectPile : [...incorrectPile, card];
      const nextCorrect = isCorrect ? [...correctPile, card] : correctPile;
      const nextMasteredTotal = isCorrect ? masteredTotalCount + 1 : masteredTotalCount;
      const nextRoundItems = [
        ...currentRoundItems,
        {
          cardId: card.cardId,
          prompt: card.prompt,
          expectedAnswer: card.expectedAnswer,
          correct: isCorrect,
        },
      ];

      setRemainingQueue(nextRemaining);
      setIncorrectPile(nextIncorrect);
      setCorrectPile(nextCorrect);
      setCurrentRoundItems(nextRoundItems);
      if (isCorrect) {
        setMasteredTotalCount(nextMasteredTotal);
      }
      setFeedback(null);
      setShowCorrectOverlay(false);
      setUserInput('');
      setCopyInput('');
      cardStartedAtRef.current = Date.now();

      if (nextRemaining.length === 0) {
        const roundTotal = Math.max(1, nextRoundItems.length);
        const roundCorrect = nextCorrect.length;
        const roundEntry = {
          roundNumber,
          correctCount: roundCorrect,
          totalCount: roundTotal,
          pct: Math.round((roundCorrect / roundTotal) * 100),
          items: nextRoundItems,
        };
        setRoundHistory((prev) => [...prev, roundEntry]);

        if (nextIncorrect.length > 0) {
          if (settings.soundEnabled) playRoundCompleteSound();
          setRoundCheckpoint(true);
        } else {
          if (settings.soundEnabled) playRoundCompleteSound();
          setCompletedAll(true);
          submitFinalAttempt(allAttemptLogsRef.current);
        }
      }
    },
    [
      remainingQueue,
      incorrectPile,
      correctPile,
      currentRoundItems,
      masteredTotalCount,
      roundNumber,
      settings.soundEnabled,
      submitFinalAttempt,
    ]
  );

  const triggerCorrectOverlayAndAdvance = useCallback(
    (card, typedText) => {
      if (settings.soundEnabled) playCorrectSound();
      setCorrectOverlayKey((k) => k + 1);
      setShowCorrectOverlay(true);
      setTimeout(() => {
        commitCardOutcome(card, true, typedText);
      }, 2000);
    },
    [settings.soundEnabled, commitCardOutcome]
  );

  const handleAnswerSubmit = async (e) => {
    e?.preventDefault();
    if (!currentCard || feedback || showCorrectOverlay || isGrading) return;
    const trimmed = userInput.trim();
    if (!trimmed) return;

    const expected = currentCard.expectedAnswer || '';
    const mode = settings.gradingMode || 'moderate';

    if (normalizeBasic(trimmed) === normalizeBasic(expected)) {
      triggerCorrectOverlayAndAdvance(currentCard, trimmed);
      return;
    }

    if (mode === 'strict') {
      if (settings.soundEnabled) playIncorrectSound();
      setFeedback({
        verdict: 'WRONG',
        isCorrect: false,
        isSkipped: false,
        userAnswer: trimmed,
        expectedAnswer: expected,
      });
      return;
    }

    setIsGrading(true);
    try {
      const res = await assessmentApi.gradeSemanticAnswer({
        userAnswer: trimmed,
        expectedAnswer: expected,
        gradingMode: mode,
      });
      const verdict = res?.verdict || 'WRONG';
      if (verdict === 'EXACT') {
        triggerCorrectOverlayAndAdvance(currentCard, trimmed);
      } else if (verdict === 'CLOSE_ENOUGH') {
        triggerCorrectOverlayAndAdvance(currentCard, trimmed);
      } else {
        if (settings.soundEnabled) playIncorrectSound();
        setFeedback({
          verdict: 'WRONG',
          isCorrect: false,
          isSkipped: false,
          userAnswer: trimmed,
          expectedAnswer: expected,
        });
      }
    } catch {
      if (settings.soundEnabled) playIncorrectSound();
      setFeedback({
        verdict: 'WRONG',
        isCorrect: false,
        isSkipped: false,
        userAnswer: trimmed,
        expectedAnswer: expected,
      });
    } finally {
      setIsGrading(false);
    }
  };

  const handleDontKnow = () => {
    if (!currentCard || feedback || showCorrectOverlay || isGrading) return;
    if (settings.soundEnabled) playIncorrectSound();
    setCopyInput('');
    setFeedback({
      verdict: 'WRONG',
      isCorrect: false,
      isSkipped: true,
      userAnswer: '',
      expectedAnswer: currentCard.expectedAnswer || '',
    });
  };

  const handleCopyInputChange = (e) => {
    const val = e.target.value;
    setCopyInput(val);
    if (
      currentCard &&
      feedback?.isSkipped &&
      normalizeBasic(val) === normalizeBasic(feedback.expectedAnswer)
    ) {
      if (settings.soundEnabled) playCorrectSound();
      setTimeout(() => {
        commitCardOutcome(currentCard, false, '');
      }, 220);
    }
  };

  const handleCopySubmit = (e) => {
    e.preventDefault();
    if (!currentCard || !feedback?.isSkipped) return;
    if (normalizeBasic(copyInput) === normalizeBasic(feedback.expectedAnswer)) {
      if (settings.soundEnabled) playCorrectSound();
      commitCardOutcome(currentCard, false, '');
    }
  };

  const handleContinueNextRound = () => {
    setRemainingQueue(incorrectPile);
    setTotalRoundCards(incorrectPile.length);
    setIncorrectPile([]);
    setCorrectPile([]);
    setCurrentRoundItems([]);
    setRoundNumber((r) => r + 1);
    setRoundCheckpoint(false);
    lastSpokenKeyRef.current = '';
    cardStartedAtRef.current = Date.now();
  };

  // "Press any key to continue" when typed answer is wrong OR on Round Summary screen (Image 1)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (optionsOpen || loading || completedAll || showCorrectOverlay) return;
      if (
        roundCheckpoint &&
        !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)
      ) {
        e.preventDefault();
        handleContinueNextRound();
        return;
      }
      if (
        feedback &&
        !feedback.isSkipped &&
        !feedback.isCorrect &&
        currentCard &&
        !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)
      ) {
        e.preventDefault();
        commitCardOutcome(currentCard, false, feedback.userAnswer);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    optionsOpen,
    loading,
    completedAll,
    showCorrectOverlay,
    roundCheckpoint,
    feedback,
    currentCard,
    commitCardOutcome,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MainLayout defaultCollapsed>
      <div className="min-h-[calc(100vh-64px)] flex flex-col md:flex-row bg-[#F6F7FB]/65 dark:bg-[#0A092D]">
        {/* Left Gray Panel */}
        <aside className="w-full md:w-[215px] shrink-0 bg-[#F6F7FB] dark:bg-[#161736] border-b md:border-b-0 md:border-r border-[#E6EAF2] dark:border-[#2E3856] shadow-[4px_0_18px_rgba(40,46,62,0.06)] px-5 py-6 flex flex-col justify-between z-10">
          <div>
            <Link
              to={backToSetUrl}
              className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#282E3E] dark:text-white hover:text-[#4255FF] dark:hover:text-[#8E9BFF] transition"
            >
              <ChevronLeft className="w-4 h-4 text-[#14B8A6]" strokeWidth={2.8} />
              <span>Quay lại</span>
            </Link>

            <div className="mt-9 flex items-center gap-3">
              <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" fill="none">
                <path
                  d="M23.5 6.5 L29.5 12.5 L15.5 26.5 L7 29 L9.5 20.5 Z"
                  fill="#C7D2FE"
                  stroke="#4255FF"
                  strokeWidth="2.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M19.5 10.5 L25.5 16.5"
                  stroke="#4255FF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M7 29 L12.5 23.5"
                  stroke="#4255FF"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-[15px] font-extrabold tracking-[0.16em] text-[#282E3E] dark:text-white">
                Write
              </span>
            </div>

            <div className="mt-8 space-y-5">
              <div>
                <div className="h-3 rounded-full bg-[#D9DDE8] dark:bg-[#2E3856] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#4255FF] transition-all duration-300"
                    style={{ width: `${Math.min(100, (remainingCount / barTotal) * 100)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[12.5px] font-bold text-[#282E3E] dark:text-[#D9DDE8]">
                  <span>Còn lại</span>
                  <span>{remainingCount}</span>
                </div>
              </div>

              <div>
                <div className="h-3 rounded-full bg-[#E5B8BE] dark:bg-rose-950/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#B91C1C] transition-all duration-300"
                    style={{ width: `${Math.min(100, (incorrectCount / barTotal) * 100)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[12.5px] font-bold text-[#282E3E] dark:text-[#D9DDE8]">
                  <span>Sai</span>
                  <span>{incorrectCount}</span>
                </div>
              </div>

              <div>
                <div className="h-3 rounded-full bg-[#BCE3D6] dark:bg-emerald-950/60 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#18AE79] transition-all duration-300"
                    style={{ width: `${Math.min(100, (correctCount / barTotal) * 100)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[12.5px] font-bold text-[#282E3E] dark:text-[#D9DDE8]">
                  <span>Đúng</span>
                  <span>{correctCount}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10">
            <button
              type="button"
              onClick={() => setOptionsOpen(true)}
              className="w-full py-2.5 px-5 rounded-full border-2 border-[#D9DDE8] dark:border-[#2E3856] bg-white hover:bg-[#EDEFF4]/80 dark:bg-[#202140] dark:hover:bg-[#2E3856] inline-flex items-center justify-center gap-2 text-[14px] font-bold text-[#586380] dark:text-[#A8B1D1] transition"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Tùy chọn</span>
            </button>
          </div>
        </aside>

        {/* Right Main Window */}
        <div className="flex-1 px-[15px] pt-[15px] pb-5 sm:px-[27px] sm:pt-[27px] sm:pb-8 lg:px-[35px] lg:pt-[35px] lg:pb-10 flex items-start justify-center">
          {loading ? (
            <div className="w-full max-w-[880px] min-h-[340px] bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.06)] border border-[#EDEFF4] dark:border-[#2E3856] flex flex-col items-center justify-center p-12">
              <Loader2 className="w-8 h-8 animate-spin text-[#4255FF]" />
              <p className="mt-3 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                Đang chuẩn bị chế độ Viết...
              </p>
            </div>
          ) : error ? (
            <div className="w-full max-w-xl bg-white dark:bg-[#202140] rounded-xl border border-rose-200 dark:border-rose-800 p-8 text-center">
              <p className="text-rose-600 dark:text-rose-400 font-bold">{error}</p>
              <button
                type="button"
                onClick={loadWriteSession}
                className="mt-4 px-6 py-2.5 rounded-full bg-[#4255FF] text-white text-sm font-bold"
              >
                Thử lại
              </button>
            </div>
          ) : completedAll ? (
            /* Image 2: Multi-round History Summary on Completion */
            <div className="w-full max-w-[890px] pb-12 space-y-3">
              {roundHistory.map((roundEntry, idx) => {
                const isFirstRound = idx === 0;
                return (
                  <div
                    key={roundEntry.roundNumber}
                    className="bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.06)] border border-[#EDEFF4] dark:border-[#2E3856] px-8 sm:px-11 py-8"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-6">
                      <div>
                        <h2 className="text-[26px] font-extrabold text-[#282E3E] dark:text-white">
                          Vòng {roundEntry.roundNumber}
                        </h2>
                        <p className="mt-1 text-[14px] font-bold text-[#939BB4]">
                          {roundEntry.correctCount}/{roundEntry.totalCount} - {roundEntry.pct}%
                        </p>
                      </div>

                      {isFirstRound && (
                        <button
                          type="button"
                          onClick={loadWriteSession}
                          className="px-7 py-3 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-[13.5px] font-bold transition shadow-sm"
                        >
                          Bắt đầu lại
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
                      {roundEntry.items.map((item, itemIdx) => (
                        <div
                          key={`${roundEntry.roundNumber}-${item.cardId}-${itemIdx}`}
                          className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center"
                        >
                          <div className="sm:col-span-6 flex items-start gap-3">
                            {item.correct ? (
                              <Check className="w-4 h-4 mt-1.5 text-[#23B26D] shrink-0" strokeWidth={2.8} />
                            ) : (
                              <X className="w-4 h-4 mt-1.5 text-[#FF725B] shrink-0" strokeWidth={2.8} />
                            )}
                            <span
                              className={`text-[18px] sm:text-[20px] font-normal break-words ${
                                item.correct
                                  ? 'text-[#23B26D] dark:text-[#18C57B]'
                                  : 'text-[#FF725B]'
                              }`}
                            >
                              {item.expectedAnswer}
                            </span>
                          </div>
                          <div className="sm:col-span-6">
                            <span className="text-[18px] sm:text-[20px] font-normal text-[#282E3E] dark:text-[#D9DDE8] break-words">
                              {item.prompt}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : roundCheckpoint ? (
            /* Image 1: Round N Summary Card */
            (() => {
              const rTotal = Math.max(1, totalRoundCards);
              const rCorrectPct = Math.round((correctCount / rTotal) * 100);
              const rIncorrectPct = Math.round((incorrectCount / rTotal) * 100);
              const overallTotal = Math.max(1, totalUniqueCards);
              const overallPct = Math.round((masteredTotalCount / overallTotal) * 100);
              return (
                <div className="w-full max-w-[890px] bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.06)] border border-[#EDEFF4] dark:border-[#2E3856] px-8 sm:px-11 py-9">
                  <h2 className="text-[26px] sm:text-[28px] font-extrabold text-[#282E3E] dark:text-white pb-6">
                    Vòng {roundNumber}
                  </h2>

                  <div className="divide-y divide-[#EDEFF4] dark:divide-[#2E3856]">
                    {/* Correct Row */}
                    <div className="py-5 flex items-center justify-between gap-4">
                      <span className="text-[16px] font-bold text-[#23B26D]">Đúng</span>
                      <div className="flex items-center gap-10 text-[16px] font-bold text-[#23B26D] tabular-nums">
                        <span>{correctCount}</span>
                        <span className="w-12 text-right">{rCorrectPct}%</span>
                      </div>
                    </div>

                    {/* Incorrect Row */}
                    <div className="py-5 flex items-center justify-between gap-4">
                      <span className="text-[16px] font-bold text-[#FF725B]">Sai</span>
                      <div className="flex items-center gap-10 text-[16px] font-bold text-[#FF725B] tabular-nums">
                        <span>{incorrectCount}</span>
                        <span className="w-12 text-right">{rIncorrectPct}%</span>
                      </div>
                    </div>

                    {/* Overall Progress Row */}
                    <div className="py-5 flex items-center justify-between gap-4">
                      <span className="text-[16px] font-bold text-[#282E3E] dark:text-white">
                        Tiến độ chung
                      </span>
                      <div className="flex items-center gap-10 text-[16px] font-bold text-[#282E3E] dark:text-white tabular-nums">
                        <span>
                          {masteredTotalCount} / {overallTotal}
                        </span>
                        <span className="w-12 text-right">{overallPct}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-8 flex justify-center">
                    <button
                      type="button"
                      onClick={handleContinueNextRound}
                      className="px-8 py-3.5 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-[14px] font-bold transition shadow-sm"
                    >
                      Nhấn phím bất kỳ để tiếp tục
                    </button>
                  </div>
                </div>
              );
            })()
          ) : currentCard ? (
            <div className="w-full max-w-[890px] bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.06)] border border-[#EDEFF4] dark:border-[#2E3856] px-[37px] sm:px-[53px] pt-[37px] sm:pt-[45px] pb-8 sm:pb-10">
              {!feedback ? (
                <>
                  {/* Active Typing View */}
                  <div className="flex items-start justify-between gap-6 min-h-[115px]">
                    <div className="space-y-4 flex-1 min-w-0">
                      <div className="flex items-start gap-3">
                        <h2 className="text-[22px] sm:text-[26px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                          {currentCard.prompt}
                        </h2>
                        <button
                          type="button"
                          onClick={() => speak(currentCard.prompt, promptLang)}
                          className="mt-1.5 p-1.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition shrink-0"
                          title="Phát âm"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>

                      {currentCard.imageUrl && (
                        <img
                          src={currentCard.imageUrl}
                          alt="Card visual"
                          className="max-h-40 rounded-lg object-contain border border-[#EDEFF4] dark:border-[#2E3856]"
                        />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleDontKnow}
                      className="text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline shrink-0 pt-1"
                    >
                      Chưa biết
                    </button>
                  </div>

                  <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] my-7" />

                  <form
                    onSubmit={handleAnswerSubmit}
                    className="flex flex-col sm:flex-row sm:items-start gap-5"
                  >
                    <div className="flex-1">
                      <input
                        type="text"
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        autoFocus
                        disabled={isGrading || showCorrectOverlay}
                        className="w-full pb-2.5 bg-transparent border-0 border-b-2 border-[#282E3E] focus:border-[#FFCD1F] dark:border-[#A8B1D1] dark:focus:border-[#FFCD1F] outline-none text-[17px] text-[#282E3E] dark:text-white transition-colors"
                      />
                      <p className="mt-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#939BB4] dark:text-[#A8B1D1]">
                        NHẬP ĐÁP ÁN
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={isGrading || showCorrectOverlay}
                      className="px-7 py-3 rounded-lg bg-[#4255FF] hover:bg-[#3445E0] disabled:opacity-60 text-white text-[14.5px] font-bold transition shrink-0"
                    >
                      {isGrading ? 'Đang chấm...' : 'Trả lời'}
                    </button>
                  </form>
                </>
              ) : feedback.isSkipped ? (
                /* Image 2: "Copy answer" view when Don't know is clicked */
                <div className="space-y-6">
                  <h3 className="text-[26px] font-extrabold text-[#FF725B]">
                    Chép lại đáp án
                  </h3>

                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#939BB4]">
                      ĐỀ BÀI
                    </p>
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-[21px] sm:text-[25px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                        {currentCard.prompt}
                      </p>
                      <button
                        type="button"
                        onClick={() => speak(currentCard.prompt, promptLang)}
                        className="mt-1.5 p-1.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition shrink-0"
                        title="Phát âm đề bài"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 pt-3">
                    <p className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#939BB4]">
                      ĐÁP ÁN ĐÚNG
                    </p>
                    <div className="flex items-start justify-between gap-4">
                      <p className="text-[21px] sm:text-[25px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                        {feedback.expectedAnswer}
                      </p>
                      <button
                        type="button"
                        onClick={() => speak(feedback.expectedAnswer, answerLang)}
                        className="mt-1.5 p-1.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition shrink-0"
                        title="Phát âm đáp án"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-[#EDEFF4]/80 dark:border-[#2E3856] pt-6">
                    <form onSubmit={handleCopySubmit}>
                      <input
                        type="text"
                        value={copyInput}
                        onChange={handleCopyInputChange}
                        autoFocus
                        className="w-full pb-2.5 bg-transparent border-0 border-b-2 border-[#FFCD1F] outline-none text-[17px] text-[#282E3E] dark:text-white"
                      />
                      <p className="mt-2 text-[11px] font-bold tracking-[0.08em] uppercase text-[#939BB4] dark:text-[#A8B1D1]">
                        {settings.promptSide === 'DEFINITION'
                          ? 'NHẬP LẠI THUẬT NGỮ'
                          : 'NHẬP LẠI ĐỊNH NGHĨA'}
                      </p>
                    </form>
                  </div>
                </div>
              ) : (
                /* Image 1: "Study this one!" view when typed answer is wrong */
                <div>
                  <div className="flex items-center gap-3.5 pb-6">
                    {/* Sad face SVG matching Quizlet screenshot */}
                    <svg viewBox="0 0 36 36" className="w-9 h-9 shrink-0">
                      <circle cx="18" cy="18" r="16" fill="#FFCD1F" />
                      <circle cx="13" cy="14.5" r="1.9" fill="#282E3E" />
                      <circle cx="23" cy="14.5" r="1.9" fill="#282E3E" />
                      <path
                        d="M12.5 24 C15.2 21.2 20.8 21.8 23.5 23.2"
                        fill="none"
                        stroke="#282E3E"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <h3 className="text-[26px] font-extrabold text-[#FF725B]">
                      Hãy học câu này!
                    </h3>
                  </div>

                  {/* Definition / Term section */}
                  <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] py-5 space-y-2">
                    <p className="text-[13.5px] font-bold text-[#939BB4]">
                      {settings.promptSide === 'DEFINITION' ? 'Định nghĩa' : 'Thuật ngữ'}
                    </p>
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-[15px] text-[#282E3E] dark:text-white break-words">
                        {currentCard.prompt}
                      </p>
                      <button
                        type="button"
                        onClick={() => speak(currentCard.prompt, promptLang)}
                        className="p-1.5 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#586380] dark:text-[#A8B1D1] transition shrink-0"
                        title="Phát âm"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* YOU SAID section */}
                  <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] py-5 space-y-2">
                    <p className="text-[13px] font-bold uppercase tracking-wide text-[#939BB4]">
                      BẠN ĐÃ TRẢ LỜI
                    </p>
                    <p className="text-[15px] text-[#FF725B] break-words">
                      {feedback.userAnswer}
                    </p>
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => commitCardOutcome(currentCard, true, feedback.userAnswer)}
                        className="text-[13.5px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:underline"
                      >
                        Tôi đã trả lời đúng
                      </button>
                    </div>
                  </div>

                  {/* Correct answer section */}
                  <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] py-5 space-y-2">
                    <p className="text-[13.5px] font-bold text-[#939BB4]">
                      Đáp án đúng
                    </p>
                    <p className="text-[15px] font-medium text-[#23B26D] dark:text-[#18C57B] break-words">
                      {feedback.expectedAnswer}
                    </p>
                  </div>

                  {/* Bottom Centered "Press any key to continue" button */}
                  <div className="pt-5 flex justify-center">
                    <button
                      type="button"
                      onClick={() => commitCardOutcome(currentCard, false, feedback.userAnswer)}
                      className="px-8 py-3.5 rounded-lg bg-[#4255FF] hover:bg-[#3445E0] text-white text-[14px] font-bold transition shadow-sm"
                    >
                      Nhấn phím bất kỳ để tiếp tục
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="w-full max-w-xl bg-white dark:bg-[#202140] rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 text-center">
              <p className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                Không có thẻ nào trong bộ này để luyện Viết.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Floating Circular Progress Ring + Green Checkmark Overlay on Correct Answer */}
      {showCorrectOverlay && (
        <div
          key={correctOverlayKey}
          className="fixed inset-0 z-40 bg-[#0A092D]/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none"
        >
          <div className="bg-white dark:bg-[#202140] rounded-2xl shadow-[0_18px_50px_rgba(15,23,42,0.22)] border border-[#EDEFF4] dark:border-[#2E3856] px-12 py-9 flex flex-col items-center gap-3.5 animate-modal-drop-in">
            <div className="relative w-20 h-20 flex items-center justify-center">
              <svg viewBox="0 0 72 72" className="w-20 h-20 -rotate-90">
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="#E2E6F0"
                  strokeWidth="6"
                />
                <circle
                  cx="36"
                  cy="36"
                  r="30"
                  fill="none"
                  stroke="#18AE79"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="animate-circle-ring-sweep"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <Check className="w-9 h-9 text-[#18AE79] animate-write-check-pop" strokeWidth={3} />
              </div>
            </div>
            <span className="text-[16px] font-extrabold text-[#0B6E4F] dark:text-[#18C57B]">
              Chính xác!
            </span>
          </div>
        </div>
      )}

      {/* Write Options Modal */}
      <WriteOptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        initialSettings={settings}
        hasStarredCards={starredCardIds.length > 0}
        onSave={(newSettings) => setSettings(newSettings)}
        onRestartWrite={loadWriteSession}
      />

      {/* Bottom-left slide-in preferences toast */}
      {prefsToastVisible && (
        <div
          key={prefsToastKey}
          role="status"
          aria-live="polite"
          className="fixed bottom-10 left-10 z-50 animate-toast-slide-left"
        >
          <div className="min-w-[320px] sm:min-w-[360px] bg-[#1C1E33] dark:bg-[#141529] text-white rounded-2xl shadow-[0_14px_36px_rgba(15,23,42,0.34)] border border-white/10 px-6 py-5 flex items-center justify-between gap-8">
            <span className="text-[15px] font-medium">
              Đã cập nhật tùy chọn của bạn!
            </span>
            <button
              type="button"
              onClick={() => setPrefsToastVisible(false)}
              className="text-[15px] font-bold text-[#A8B1D1] hover:text-white transition shrink-0"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
