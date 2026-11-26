import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  Loader2,
  SlidersHorizontal,
  Trophy,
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

const ROUND_SIZE = 7;

function normalizeBasic(value) {
  return (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Character-level LCS diff between `typed` and `expected`:
 * returns merged chunks of `{ type: 'equal' | 'delete' | 'insert', text }`.
 */
function computeCharDiff(typed, expected) {
  const a = Array.from((typed || '').trim());
  const b = Array.from((expected || '').trim());
  const m = a.length;
  const n = b.length;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i].toLowerCase() === b[j].toLowerCase()) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const rawOps = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i].toLowerCase() === b[j].toLowerCase()) {
      rawOps.push({ type: 'equal', ch: b[j] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawOps.push({ type: 'delete', ch: a[i] });
      i += 1;
    } else {
      rawOps.push({ type: 'insert', ch: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    rawOps.push({ type: 'delete', ch: a[i] });
    i += 1;
  }
  while (j < n) {
    rawOps.push({ type: 'insert', ch: b[j] });
    j += 1;
  }

  // Merge adjacent ops of the same type so delete precedes insert cleanly in each changed span
  const merged = [];
  for (const op of rawOps) {
    const last = merged[merged.length - 1];
    if (last && last.type === op.type) {
      last.text += op.ch;
    } else {
      merged.push({ type: op.type, text: op.ch });
    }
  }
  return merged;
}

export default function SpellModePage() {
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
    // promptSide === 'DEFINITION': clue below is Definition, spoken target to spell is Term
    promptSide: 'DEFINITION',
    gradingMode: 'strict',
    smartGrading: false,
    autoTts: true,
    soundEnabled: true,
  });

  // Spell Deck & Round State (each card needs 2 correct spellings -> 2 circles on the right)
  const [allCards, setAllCards] = useState([]);
  const [masteryMap, setMasteryMap] = useState({}); // cardId -> 0 | 1 | 2
  const [roundQueue, setRoundQueue] = useState([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundCompletedCount, setRoundCompletedCount] = useState(0);
  const [roundResults, setRoundResults] = useState([]);
  const [roundAccuracies, setRoundAccuracies] = useState([]);
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundCheckpoint, setRoundCheckpoint] = useState(false);
  const [completedAll, setCompletedAll] = useState(false);

  // Input & Wrong/Diff State
  const [userInput, setUserInput] = useState('');
  const [wrongFlash, setWrongFlash] = useState(false); // yellow -> red underline + "INCORRECT"
  const [diffChunks, setDiffChunks] = useState(null); // Screenshot 1 diff correction view
  const [practiceRetry, setPracticeRetry] = useState(false); // "TYPE AGAIN FOR PRACTICE"
  const [showCorrectOverlay, setShowCorrectOverlay] = useState(false);
  const [correctOverlayKey, setCorrectOverlayKey] = useState(0);
  const [prefsToastVisible, setPrefsToastVisible] = useState(false);
  const [prefsToastKey, setPrefsToastKey] = useState(0);

  const startedAtRef = useRef(Date.now());
  const cardStartedAtRef = useRef(Date.now());
  const allAttemptLogsRef = useRef([]);
  const everMissedRef = useRef(new Set());
  const roundFirstTryCorrectRef = useRef(0);
  const lastSpokenKeyRef = useRef('');
  const hasMountedSettingsRef = useRef(false);
  const inputRef = useRef(null);

  const backToSetUrl = shareToken
    ? `/sets/share/${encodeURIComponent(shareToken)}`
    : `/sets/${resolvedSetId || id}${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`;

  const backToLearnUrl = shareToken
    ? `/sets/share/${encodeURIComponent(shareToken)}/learn`
    : `/sets/${resolvedSetId || id}/learn${queryToken ? `?token=${encodeURIComponent(queryToken)}` : ''}`;

  const buildNextRound = useCallback((cardsSource, nextMasteryMap) => {
    const unmastered = cardsSource.filter((c) => (nextMasteryMap[c.cardId] || 0) < 2);
    return unmastered.slice(0, ROUND_SIZE);
  }, []);

  const loadSpellSession = useCallback(async () => {
    setLoading(true);
    setError('');
    setCompletedAll(false);
    setRoundCheckpoint(false);
    setRoundNumber(1);
    setRoundIndex(0);
    setRoundCompletedCount(0);
    setRoundResults([]);
    setRoundAccuracies([]);
    setUserInput('');
    setWrongFlash(false);
    setDiffChunks(null);
    setPracticeRetry(false);
    setShowCorrectOverlay(false);
    allAttemptLogsRef.current = [];
    everMissedRef.current = new Set();
    roundFirstTryCorrectRef.current = 0;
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
      const initMastery = {};
      raw.forEach((c) => {
        initMastery[c.cardId] = 0;
      });
      setAllCards(raw);
      setMasteryMap(initMastery);
      setRoundQueue(raw.slice(0, ROUND_SIZE));
      startedAtRef.current = Date.now();
      cardStartedAtRef.current = Date.now();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Không thể tải chế độ Chính tả.'));
    } finally {
      setLoading(false);
    }
  }, [id, shareToken, queryToken, isAuthenticated, settings.promptSide, settings.studyStarred]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadSpellSession();
  }, [loadSpellSession]);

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

  const currentCard = roundQueue[roundIndex] || null;
  const answerLang = settings.promptSide === 'TERM' ? setDetail?.defLang : setDetail?.termLang;

  // Progress % = Mastered cards (2/2) over total cards
  const unknownCount = allCards.filter((c) => (masteryMap[c.cardId] || 0) === 0).length;
  const learnedCount = allCards.filter((c) => (masteryMap[c.cardId] || 0) === 1).length;
  const masteredCount = allCards.filter((c) => (masteryMap[c.cardId] || 0) >= 2).length;
  const progressPct = allCards.length > 0 ? Math.round((masteredCount / allCards.length) * 100) : 0;
  const roundTotal = Math.max(1, roundQueue.length);

  // Auto-speak the target word to spell ONCE when card appears (or when returning for practice retry)
  useEffect(() => {
    if (
      !currentCard ||
      loading ||
      completedAll ||
      roundCheckpoint ||
      optionsOpen ||
      diffChunks ||
      wrongFlash
    ) {
      return;
    }
    if (!settings.autoTts) return;
    const key = `${roundNumber}-${roundIndex}-${currentCard.cardId}-${practiceRetry ? 'retry' : 'init'}`;
    if (lastSpokenKeyRef.current === key) return;
    lastSpokenKeyRef.current = key;
    speak(currentCard.expectedAnswer, answerLang);
  }, [
    currentCard,
    roundNumber,
    roundIndex,
    practiceRetry,
    diffChunks,
    wrongFlash,
    loading,
    completedAll,
    roundCheckpoint,
    optionsOpen,
    settings.autoTts,
    answerLang,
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

  const advanceInRound = useCallback(
    (nextMasteryMap) => {
      const nextIdx = roundIndex + 1;
      setUserInput('');
      setWrongFlash(false);
      setDiffChunks(null);
      setPracticeRetry(false);
      setShowCorrectOverlay(false);
      cardStartedAtRef.current = Date.now();

      if (nextIdx < roundQueue.length) {
        setRoundIndex(nextIdx);
      } else {
        const roundPct =
          roundQueue.length > 0
            ? Math.round((roundFirstTryCorrectRef.current / roundQueue.length) * 100)
            : 100;
        setRoundAccuracies((prev) => [...prev, roundPct]);

        const remainingUnmastered = allCards.filter((c) => (nextMasteryMap[c.cardId] || 0) < 2);
        if (remainingUnmastered.length === 0) {
          if (settings.soundEnabled) playRoundCompleteSound();
          setCompletedAll(true);
          submitFinalAttempt(allAttemptLogsRef.current);
        } else {
          if (settings.soundEnabled) playRoundCompleteSound();
          setRoundCheckpoint(true);
        }
      }
    },
    [roundIndex, roundQueue.length, allCards, settings.soundEnabled, submitFinalAttempt]
  );

  const handleSpellSubmit = (e) => {
    e?.preventDefault();
    if (!currentCard || wrongFlash || diffChunks || showCorrectOverlay) return;
    const trimmed = userInput.trim();
    const expected = (currentCard.expectedAnswer || '').trim();

    const isMatch = normalizeBasic(trimmed) === normalizeBasic(expected);

    if (isMatch) {
      const responseTimeMs = Math.max(100, Date.now() - cardStartedAtRef.current);
      allAttemptLogsRef.current.push({
        cardId: currentCard.cardId,
        questionType: 'WRITTEN',
        userAnswer: trimmed,
        responseTimeMs,
      });

      if (practiceRetry) {
        // Completed the practice re-type after an error -> show 2s green ring + check & advance
        setRoundCompletedCount((c) => c + 1);
        setRoundResults((prev) =>
          prev.some((r) => r.cardId === currentCard.cardId)
            ? prev
            : [
                ...prev,
                {
                  cardId: currentCard.cardId,
                  expectedAnswer: currentCard.expectedAnswer,
                  prompt: currentCard.prompt,
                  firstTryCorrect: false,
                },
              ]
        );
        if (settings.soundEnabled) playCorrectSound();
        setCorrectOverlayKey((k) => k + 1);
        setShowCorrectOverlay(true);
        setTimeout(() => {
          advanceInRound(masteryMap);
        }, 2000);
        return;
      }

      // First-try correct spelling! Award +1 mastery circle & show 2s green ring + check
      roundFirstTryCorrectRef.current += 1;
      const prevCount = masteryMap[currentCard.cardId] || 0;
      const nextMasteryMap = {
        ...masteryMap,
        [currentCard.cardId]: Math.min(2, prevCount + 1),
      };
      setMasteryMap(nextMasteryMap);
      setRoundCompletedCount((c) => c + 1);
      setRoundResults((prev) =>
        prev.some((r) => r.cardId === currentCard.cardId)
          ? prev
          : [
              ...prev,
              {
                cardId: currentCard.cardId,
                expectedAnswer: currentCard.expectedAnswer,
                prompt: currentCard.prompt,
                firstTryCorrect: true,
              },
            ]
      );

      if (settings.soundEnabled) playCorrectSound();
      setCorrectOverlayKey((k) => k + 1);
      setShowCorrectOverlay(true);
      setTimeout(() => {
        advanceInRound(nextMasteryMap);
      }, 2000);
    } else {
      // Wrong spelling! Reset card's mastery dots to 0 & mark everMissed
      if (!practiceRetry) {
        everMissedRef.current.add(currentCard.cardId);
        setMasteryMap((prev) => ({ ...prev, [currentCard.cardId]: 0 }));
      }
      // Step 1: Turn underline yellow -> red & show "CHƯA CHÍNH XÁC" (INCORRECT)
      if (settings.soundEnabled) playIncorrectSound();
      const responseTimeMs = Math.max(100, Date.now() - cardStartedAtRef.current);
      allAttemptLogsRef.current.push({
        cardId: currentCard.cardId,
        questionType: 'WRITTEN',
        userAnswer: trimmed,
        responseTimeMs,
      });
      setWrongFlash(true);

      // Step 2: Transition to Screenshot 1 animated diff correction view
      setTimeout(() => {
        setWrongFlash(false);
        setDiffChunks(computeCharDiff(trimmed, expected));
        if (settings.autoTts) {
          speak(expected, answerLang);
        }
      }, 820);
    }
  };

  const handleContinueAfterDiff = useCallback(() => {
    setDiffChunks(null);
    setUserInput('');
    setPracticeRetry(true);
    lastSpokenKeyRef.current = '';
    setTimeout(() => inputRef.current?.focus(), 30);
  }, []);

  const handleStartNextRound = () => {
    const nextBatch = buildNextRound(allCards, masteryMap);
    setRoundQueue(nextBatch);
    setRoundIndex(0);
    setRoundCompletedCount(0);
    setRoundResults([]);
    roundFirstTryCorrectRef.current = 0;
    setRoundNumber((r) => r + 1);
    setRoundCheckpoint(false);
    lastSpokenKeyRef.current = '';
    cardStartedAtRef.current = Date.now();
  };

  // Enter key continues from Diff View; any non-modifier key continues from Round Checkpoint
  useEffect(() => {
    const onKeyDown = (e) => {
      if (optionsOpen || loading || completedAll || showCorrectOverlay) return;
      if (diffChunks && e.key === 'Enter') {
        e.preventDefault();
        handleContinueAfterDiff();
      } else if (
        roundCheckpoint &&
        !['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)
      ) {
        e.preventDefault();
        handleStartNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [optionsOpen, loading, completedAll, showCorrectOverlay, diffChunks, roundCheckpoint, handleContinueAfterDiff]); // eslint-disable-line react-hooks/exhaustive-deps

  const cardMasteryCount = currentCard ? masteryMap[currentCard.cardId] || 0 : 0;
  const sortedRoundResults = [...roundResults].sort(
    (a, b) => Number(a.firstTryCorrect) - Number(b.firstTryCorrect)
  );
  const neverMissedCards = allCards.filter((c) => !everMissedRef.current.has(c.cardId));
  const missedEarlierCards = allCards.filter((c) => everMissedRef.current.has(c.cardId));

  return (
    <MainLayout defaultCollapsed>
      <div className="min-h-[calc(100vh-64px)] flex flex-col md:flex-row bg-[#F6F7FB]/65 dark:bg-[#0A092D]">
        {/* Left Gray Panel (Quizlet Spell Sidebar) */}
        <aside className="w-full md:w-[215px] shrink-0 bg-[#F6F7FB] dark:bg-[#161736] border-b md:border-b-0 md:border-r border-[#E6EAF2] dark:border-[#2E3856] shadow-[4px_0_18px_rgba(40,46,62,0.06)] px-5 py-6 flex flex-col justify-between z-10">
          <div>
            <Link
              to={backToSetUrl}
              className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#282E3E] dark:text-white hover:text-[#4255FF] dark:hover:text-[#8E9BFF] transition"
            >
              <ChevronLeft className="w-4 h-4 text-[#14B8A6]" strokeWidth={2.8} />
              <span>Quay lại</span>
            </Link>

            {/* Blue Speaker + Cyan Waves Spell Icon + Title */}
            <div className="mt-9 flex items-center gap-3">
              <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" fill="none">
                <path
                  d="M6 14.5 H11.5 L19 8.5 V27.5 L11.5 21.5 H6 Z"
                  fill="#4255FF"
                />
                <path
                  d="M23.5 13 C25.5 15.2 25.5 20.8 23.5 23"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M27.5 9.5 C31 13.8 31 22.2 27.5 26.5"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-[15px] font-extrabold tracking-[0.16em] text-[#282E3E] dark:text-white">
                Spell
              </span>
            </div>

            {/* PROGRESS & THIS ROUND Bars (matching Spell screenshots) */}
            <div className="mt-8 space-y-6">
              <div>
                <div className="h-3.5 bg-[#C7D2FE]/75 dark:bg-[#2E3856] overflow-hidden">
                  <div
                    className="h-full bg-[#4255FF] transition-all duration-300"
                    style={{ width: `${Math.min(100, progressPct)}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11.5px] font-bold tracking-wider uppercase text-[#282E3E] dark:text-[#D9DDE8]">
                  <span>TIẾN ĐỘ</span>
                  <span>{progressPct}%</span>
                </div>
              </div>

              <div>
                <div className="h-3.5 bg-[#BCE3D6] dark:bg-emerald-950/60 overflow-hidden">
                  <div
                    className="h-full bg-[#18AE79] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, (roundCompletedCount / roundTotal) * 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11.5px] font-bold tracking-wider uppercase text-[#282E3E] dark:text-[#D9DDE8]">
                  <span>VÒNG NÀY</span>
                  <span>
                    {roundCompletedCount}/{roundTotal}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Pill-shaped Gray Options Button */}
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
            <div className="w-full max-w-[890px] min-h-[300px] bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.06)] border border-[#EDEFF4] dark:border-[#2E3856] flex flex-col items-center justify-center p-12">
              <Loader2 className="w-8 h-8 animate-spin text-[#4255FF]" />
              <p className="mt-3 text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                Đang chuẩn bị chế độ Chính tả...
              </p>
            </div>
          ) : error ? (
            <div className="w-full max-w-xl bg-white dark:bg-[#202140] rounded-xl border border-rose-200 dark:border-rose-800 p-8 text-center">
              <p className="text-rose-600 dark:text-rose-400 font-bold">{error}</p>
              <button
                type="button"
                onClick={loadSpellSession}
                className="mt-4 px-6 py-2.5 rounded-full bg-[#4255FF] text-white text-sm font-bold"
              >
                Thử lại
              </button>
            </div>
          ) : completedAll ? (
            /* Quizlet Spell Final Results Screen with Animated Round Bar Chart + Never Missed List */
            <div className="w-full max-w-[890px] pb-16 space-y-10">
              {/* Top Centered Header + Start Over Button */}
              <div className="pt-4 text-center space-y-3">
                <h2 className="text-[30px] sm:text-[36px] font-extrabold text-[#282E3E] dark:text-white">
                  Chúc mừng, bạn đã hoàn thành!
                </h2>
                <p className="text-[17px] font-normal text-[#282E3E] dark:text-[#D9DDE8]">
                  {neverMissedCards.length} trên {allCards.length} thuật ngữ chưa từng sai!
                </p>
                <div className="pt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={loadSpellSession}
                    className="min-w-[260px] sm:min-w-[300px] px-10 py-4 rounded-lg bg-[#4255FF] hover:bg-[#3445E0] text-white text-[15px] font-bold transition shadow-sm"
                  >
                    Bắt đầu lại
                  </button>
                </div>
              </div>

              {/* Animated Bar Chart: Percent Correct in Each Round */}
              <div className="bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.05)] border border-[#EDEFF4] dark:border-[#2E3856] px-6 sm:px-10 py-8">
                <div className="flex items-stretch gap-3 sm:gap-4">
                  {/* Y-Axis Labels */}
                  <div className="h-[210px] flex flex-col justify-between text-[11px] font-bold text-[#939BB4] text-right pr-1 select-none">
                    <span>100%</span>
                    <span>75%</span>
                    <span>50%</span>
                    <span>25%</span>
                    <span>0%</span>
                  </div>

                  {/* Round Columns */}
                  <div className="flex-1 h-[210px] flex items-stretch gap-2 sm:gap-2.5">
                    {(roundAccuracies.length > 0 ? roundAccuracies : [100]).map((pct, idx) => (
                      <div
                        key={idx}
                        title={`Vòng ${idx + 1}: ${pct}%`}
                        className="flex-1 bg-[#B3E5D1] dark:bg-emerald-950/60 relative overflow-hidden flex items-end"
                      >
                        <div
                          className="w-full bg-[#10A368] animate-spell-bar-grow"
                          style={{
                            '--bar-h': `${Math.max(0, Math.min(100, pct))}%`,
                            animationDelay: `${idx * 90}ms`,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mt-3.5 text-right text-[11px] font-bold tracking-[0.08em] uppercase text-[#939BB4]">
                  TỶ LỆ ĐÚNG TRONG MỖI VÒNG
                </p>
              </div>

              {/* Never Missed Section (matching Screenshot 1) */}
              {neverMissedCards.length > 0 && (
                <div className="space-y-3.5">
                  <h3 className="text-[16px] font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                    Chưa từng sai
                  </h3>
                  <div className="space-y-3">
                    {neverMissedCards.map((card) => (
                      <div
                        key={card.cardId}
                        className="rounded-lg bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_2px_10px_rgba(40,46,62,0.04)] px-6 py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start"
                      >
                        <div className="sm:col-span-5 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#23B26D] shrink-0" strokeWidth={2.8} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                              <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                            </div>
                          </div>
                          <p className="text-[16px] font-normal text-[#282E3E] dark:text-white break-words">
                            {card.expectedAnswer}
                          </p>
                        </div>

                        <div className="sm:col-span-7 sm:border-l sm:border-[#EDEFF4] sm:dark:border-[#2E3856] sm:pl-6">
                          <p className="text-[16px] font-normal leading-relaxed text-[#282E3E] dark:text-[#D9DDE8] break-words">
                            {card.prompt}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Missed Earlier Section (if any cards needed extra rounds to reach Mastered) */}
              {missedEarlierCards.length > 0 && (
                <div className="space-y-3.5">
                  <h3 className="text-[16px] font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                    Đã khắc phục sau khi sai
                  </h3>
                  <div className="space-y-3">
                    {missedEarlierCards.map((card) => (
                      <div
                        key={card.cardId}
                        className="rounded-lg bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_2px_10px_rgba(40,46,62,0.04)] px-6 py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start"
                      >
                        <div className="sm:col-span-5 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-[#23B26D] shrink-0" strokeWidth={2.8} />
                            <div className="flex items-center gap-1.5">
                              <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                              <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                            </div>
                          </div>
                          <p className="text-[16px] font-normal text-[#282E3E] dark:text-white break-words">
                            {card.expectedAnswer}
                          </p>
                        </div>

                        <div className="sm:col-span-7 sm:border-l sm:border-[#EDEFF4] sm:dark:border-[#2E3856] sm:pl-6">
                          <p className="text-[16px] font-normal leading-relaxed text-[#282E3E] dark:text-[#D9DDE8] break-words">
                            {card.prompt}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : roundCheckpoint ? (
            <div className="w-full max-w-[890px] pb-28 space-y-7">
              <h2 className="pb-[7px] text-[28px] sm:text-[32px] font-extrabold text-[#282E3E] dark:text-white">
                Điểm kiểm tra tiến độ
              </h2>

              {/* 3-Column Mastery Summary Card (Unknown / Learned / Mastered) */}
              <div className="bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.05)] border border-[#EDEFF4] dark:border-[#2E3856] px-6 py-8 grid grid-cols-3 gap-4 text-center">
                {/* Unknown (0/2) */}
                <div className="flex flex-col items-center">
                  <span className="text-[36px] sm:text-[42px] font-extrabold text-[#282E3E] dark:text-white leading-none">
                    {unknownCount}
                  </span>
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-[#D9DDE8] dark:border-[#4B5578]" />
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-[#D9DDE8] dark:border-[#4B5578]" />
                  </div>
                  <span className="mt-2 text-xs font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                    Chưa thuộc
                  </span>
                </div>

                {/* Learned (1/2) */}
                <div className="flex flex-col items-center">
                  <span className="text-[36px] sm:text-[42px] font-extrabold text-[#282E3E] dark:text-white leading-none">
                    {learnedCount}
                  </span>
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-[#D9DDE8] dark:border-[#4B5578]" />
                  </div>
                  <span className="mt-2 text-xs font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                    Đã học
                  </span>
                </div>

                {/* Mastered (2/2) */}
                <div className="flex flex-col items-center">
                  <span className="text-[36px] sm:text-[42px] font-extrabold text-[#282E3E] dark:text-white leading-none">
                    {masteredCount}
                  </span>
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                    <span className="w-3.5 h-3.5 rounded-full bg-[#23B26D]" />
                  </div>
                  <span className="mt-2 text-xs font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                    Thành thạo
                  </span>
                </div>
              </div>

              {/* Just seen cards list (Wrong in coral-orange, Correct in dark + green check) */}
              <div className="space-y-3.5">
                <h3 className="text-[15px] font-bold text-[#939BB4] dark:text-[#A8B1D1]">
                  Vừa học xong
                </h3>
                <div className="space-y-3">
                  {sortedRoundResults.map((item) => {
                    const isMissed = !item.firstTryCorrect;
                    const displayDots = isMissed ? 0 : masteryMap[item.cardId] || 0;
                    return (
                      <div
                        key={item.cardId}
                        className="rounded-lg bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_2px_10px_rgba(40,46,62,0.04)] px-6 py-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start"
                      >
                        <div className="sm:col-span-5 space-y-1.5">
                          <div className="flex items-center gap-2">
                            {isMissed ? (
                              <X className="w-4 h-4 text-[#FF725B] shrink-0" strokeWidth={2.6} />
                            ) : (
                              <Check className="w-4 h-4 text-[#23B26D] shrink-0" strokeWidth={2.8} />
                            )}
                            <div className="flex items-center gap-1.5">
                              {[1, 2].map((step) => (
                                <span
                                  key={step}
                                  className={`w-3.5 h-3.5 rounded-full ${
                                    displayDots >= step
                                      ? 'bg-[#23B26D]'
                                      : 'border-2 border-[#D9DDE8] dark:border-[#4B5578]'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                          <p
                            className={`text-[16px] font-normal break-words ${
                              isMissed
                                ? 'text-[#FF725B]'
                                : 'text-[#282E3E] dark:text-white'
                            }`}
                          >
                            {item.expectedAnswer}
                          </p>
                        </div>

                        <div className="sm:col-span-7 sm:border-l sm:border-[#EDEFF4] sm:dark:border-[#2E3856] sm:pl-6">
                          <p
                            className={`text-[16px] font-normal leading-relaxed break-words ${
                              isMissed
                                ? 'text-[#FF725B]'
                                : 'text-[#282E3E] dark:text-[#D9DDE8]'
                            }`}
                          >
                            {item.prompt}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Pill Continue Bar (matching Learn mode Round Break) */}
              <div className="fixed bottom-0 right-0 left-0 md:left-[283px] z-30 pointer-events-none animate-bottom-slide-up">
                <div className="h-10 bg-gradient-to-t from-[#F6F7FB] to-transparent dark:from-[#0A092D]" />
                <div className="bg-[#F6F7FB]/95 dark:bg-[#0A092D]/95 backdrop-blur pb-5 pt-1 px-5 sm:px-8 lg:px-10 pointer-events-auto">
                  <div className="max-w-[890px] mx-auto flex items-center justify-between gap-4">
                    <span className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                      Nhấn phím bất kỳ để tiếp tục
                    </span>
                    <button
                      type="button"
                      onClick={handleStartNextRound}
                      className="px-8 py-3 rounded-full bg-[#4255FF] hover:bg-[#3445E0] text-white text-sm font-bold transition shadow-sm"
                    >
                      Tiếp tục
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : currentCard ? (
            <div className="w-full max-w-[890px] bg-white dark:bg-[#202140] rounded-xl shadow-[0_4px_20px_rgba(40,46,62,0.06)] border border-[#EDEFF4] dark:border-[#2E3856] px-5 sm:px-7 pt-[37px] sm:pt-[45px] pb-8 sm:pb-10">
              {diffChunks ? (
                /* Image 1: Animated Character-Level Diff Correction View */
                <div className="py-2 space-y-8">
                  <div className="text-[26px] sm:text-[32px] font-normal leading-relaxed text-[#282E3E] dark:text-white break-words">
                    {diffChunks.map((chunk, idx) => {
                      const charWidth = `${Math.max(1.2, chunk.text.length + 0.6)}ch`;
                      if (chunk.type === 'delete') {
                        return (
                          <span
                            key={idx}
                            style={{ '--char-w': charWidth }}
                            className="animate-spell-char-remove"
                          >
                            {chunk.text}
                          </span>
                        );
                      }
                      if (chunk.type === 'insert') {
                        return (
                          <span
                            key={idx}
                            style={{ '--char-w': charWidth }}
                            className="animate-spell-char-insert font-medium"
                          >
                            {chunk.text}
                          </span>
                        );
                      }
                      return <span key={idx}>{chunk.text}</span>;
                    })}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={handleContinueAfterDiff}
                      className="px-7 py-3 rounded-lg bg-[#4255FF] hover:bg-[#3445E0] text-white text-[14px] font-bold transition shadow-sm"
                    >
                      Tiếp tục
                    </button>
                  </div>
                </div>
              ) : (
                /* Image 2: Main Spell Typing View */
                <>
                  <form onSubmit={handleSpellSubmit}>
                    <div className="flex items-center gap-3.5">
                      <button
                        type="button"
                        onClick={() => speak(currentCard.expectedAnswer, answerLang)}
                        className="p-1.5 -mt-1 rounded-full hover:bg-[#F6F7FB] dark:hover:bg-[#131432] text-[#282E3E] dark:text-white transition shrink-0"
                        title="Nghe lại từ cần gõ"
                      >
                        <Volume2 className="w-6 h-6" />
                      </button>

                      <div
                        className={`flex-1 min-w-0 flex items-center gap-3 pb-2 border-b-[3px] transition-colors duration-200 ${
                          wrongFlash
                            ? 'border-[#EF4444]'
                            : 'border-[#FFCD1F]'
                        }`}
                      >
                        <input
                          ref={inputRef}
                          type="text"
                          value={userInput}
                          onChange={(e) => setUserInput(e.target.value)}
                          placeholder="Nhập những gì bạn nghe thấy"
                          autoFocus
                          disabled={wrongFlash || showCorrectOverlay}
                          className="flex-1 bg-transparent border-0 outline-none text-[20px] sm:text-[25px] font-light text-[#282E3E] dark:text-white placeholder-[#D1D5DB] dark:placeholder-[#4B5578]"
                        />

                        {/* 2 Mastery Circles on the right (matching Screenshot 2) */}
                        <div className="flex items-center gap-2 shrink-0">
                          {[1, 2].map((step) => {
                            const filled = cardMasteryCount >= step;
                            return (
                              <span
                                key={step}
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition ${
                                  filled
                                    ? 'border-[#18AE79] bg-[#18AE79] text-white'
                                    : 'border-[#D9DDE8] dark:border-[#4B5578]'
                                }`}
                              >
                                {filled && <Check className="w-3 h-3" strokeWidth={3} />}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <p
                      className={`mt-2 pl-[46px] text-[11px] font-bold tracking-[0.08em] uppercase transition-colors ${
                        wrongFlash
                          ? 'text-[#EF4444]'
                          : 'text-[#939BB4] dark:text-[#A8B1D1]'
                      }`}
                    >
                      {wrongFlash
                        ? 'CHƯA CHÍNH XÁC'
                        : practiceRetry
                        ? 'NHẬP LẠI ĐỂ LUYỆN TẬP'
                        : 'TRẢ LỜI'}
                    </p>
                  </form>

                  <div className="border-t border-[#EDEFF4] dark:border-[#2E3856] my-8" />

                  {/* Clue / Prompt below divider */}
                  <div className="space-y-4">
                    <p className="text-[18px] sm:text-[20px] font-normal text-[#282E3E] dark:text-white leading-relaxed break-words">
                      {currentCard.prompt}
                    </p>
                    {currentCard.imageUrl && (
                      <img
                        src={currentCard.imageUrl}
                        alt="Card visual"
                        className="max-h-40 rounded-lg object-contain border border-[#EDEFF4] dark:border-[#2E3856]"
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="w-full max-w-xl bg-white dark:bg-[#202140] rounded-xl border border-[#EDEFF4] dark:border-[#2E3856] p-8 text-center">
              <p className="text-sm font-semibold text-[#586380] dark:text-[#A8B1D1]">
                Không có thẻ nào trong bộ này để luyện Chính tả.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Floating 2s Circular Progress Ring + Green Checkmark on Correct */}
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

      {/* Spell Options Modal */}
      <WriteOptionsModal
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        initialSettings={settings}
        hasStarredCards={starredCardIds.length > 0}
        onSave={(newSettings) => setSettings(newSettings)}
        onRestartWrite={loadSpellSession}
        modeLabel="Chính tả"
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
