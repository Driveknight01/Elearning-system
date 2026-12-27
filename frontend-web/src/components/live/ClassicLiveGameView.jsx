import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Settings,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import LiveBarsIcon from './LiveBarsIcon';
import TeamMascotIcon, { getTeamThemeColor } from './TeamMascotIcon';
import ClassicLiveGameResultsView from './ClassicLiveGameResultsView';
import UserAvatar from '../common/UserAvatar';
import liveGameApi from '../../api/liveGameApi';
import iconOptionsGear from '../../assets/modes/icon-options-gear.jpg';
import { isPlaceholderCardText, parseCardMedia } from '../../utils/cardMediaHelper';
import liveSoundEngine from '../../utils/liveSoundEngine';

const ELIMINATED_OPTION_TOKEN = '__ELIMINATED__';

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
 * Active Classic Live Gameplay (Screenshots 1, 2, 3, 4) & Game Over Results screen.
 * Supports both CLASSIC_LIVE (Individuals) and TEAM_LIVE (Teams — shared prompt, 1 teammate holds correct answer).
 */
export default function ClassicLiveGameView({
  room,
  myParticipantId,
  currentUserId,
  isHost,
  userAvatarUrl,
  muted,
  onToggleMute,
  onOpenOptions,
  onOpenChooseSet,
  onRequestQuit,
  onEndGame,
  onPlayAgain,
  onNewActivity,
  latestPlayerQuestion,
  latestScoreEvent,
}) {
  const pinCode = room?.pinCode;
  const isTeamMode = room?.gameMode === 'TEAM_LIVE';
  const targetCount = Math.max(1, room?.targetCorrectCount || 12);
  const participants = room?.participants || [];
  const teamStandings = room?.teamStandings || [];

  const myPlayer = useMemo(() => {
    if (myParticipantId) {
      const byPid = participants.find((p) => p.participantId === myParticipantId);
      if (byPid) return byPid;
    }
    if (currentUserId) {
      const byUid = participants.find((p) => Number(p.userId) === Number(currentUserId));
      if (byUid) return byUid;
    }
    return null;
  }, [participants, myParticipantId, currentUserId]);

  const effectiveParticipantId = myPlayer?.participantId || myParticipantId;
  const myTeamName = myPlayer?.teamName || latestPlayerQuestion?.teamName || null;
  const myTeamStanding = useMemo(
    () => (isTeamMode && myTeamName ? teamStandings.find((t) => t.teamName === myTeamName) : null),
    [isTeamMode, myTeamName, teamStandings]
  );

  const myProgress = isTeamMode
    ? myTeamStanding?.currentProgress ?? myPlayer?.currentProgress ?? 0
    : myPlayer?.currentProgress ?? 0;

  const headerTitle = isTeamMode
    ? myTeamName || room?.setTitle || 'Classic Live'
    : myPlayer?.nickname || room?.setTitle || 'Classic Live';

  const myAvatarUrl = resolveAvatarSrc(myPlayer?.avatarUrl || userAvatarUrl);

  const [currentQuestion, setCurrentQuestion] = useState(latestPlayerQuestion || null);
  const [submitting, setSubmitting] = useState(false);
  const [correctAnimIdx, setCorrectAnimIdx] = useState(null);
  const [wrongOverlay, setWrongOverlay] = useState(null);
  const [wrongCountdown, setWrongCountdown] = useState(0);
  const [teammateCorrectBanner, setTeammateCorrectBanner] = useState(null);
  const [frozenProgress, setFrozenProgress] = useState(null);
  const [isRetreating, setIsRetreating] = useState(false);
  const [wrongStartedKey, setWrongStartedKey] = useState(0);
  const [showCompleteRing, setShowCompleteRing] = useState(false);
  const [resultsReady, setResultsReady] = useState(false);
  const [endingGame, setEndingGame] = useState(false);

  const questionShownAtRef = useRef(Date.now());
  const pendingNextQuestionRef = useRef(null);
  const correctTimerRef = useRef(null);
  const bannerTimerRef = useRef(null);
  const unfreezeTimerRef = useRef(null);
  const retreatEndTimerRef = useRef(null);
  const completeRingTimerRef = useRef(null);
  const prevStatusRef = useRef(room?.status === 'FINISHED' ? 'IN_PROGRESS' : room?.status);
  const lastHandledEventSeqRef = useRef(null);
  const submittingRef = useRef(false);
  const isAnimatingRef = useRef(false);
  const stableColorMapRef = useRef({});
  const stableOrderMapRef = useRef({});
  const latestProgressSnapshotRef = useRef({});

  // Assign deterministic theme colors & team order index using backend teamIndex (Team 0 = 0, Team 1 = 1...)
  useMemo(() => {
    const colorMap = stableColorMapRef.current;
    const orderMap = stableOrderMapRef.current;
    if (isTeamMode) {
      teamStandings.forEach((t, idx) => {
        if (t?.teamName) {
          const tIndex = typeof t.teamIndex === 'number' ? t.teamIndex : idx;
          colorMap[t.teamName] = getTeamThemeColor(tIndex);
          orderMap[t.teamName] = tIndex;
        }
      });
    } else {
      participants.forEach((p, idx) => {
        if (p?.participantId && colorMap[p.participantId] === undefined) {
          const nextIdx = Object.keys(colorMap).length || idx;
          colorMap[p.participantId] = getTeamThemeColor(nextIdx);
          orderMap[p.participantId] = nextIdx;
        }
      });
    }
  }, [isTeamMode, teamStandings, participants]);

  // Keep a live map of the latest progress values so we can freeze them right before a wrong-answer reset
  const liveProgressMap = useMemo(() => {
    const map = {};
    if (isTeamMode) {
      teamStandings.forEach((t) => {
        map[t.teamName] = t.currentProgress ?? 0;
      });
    } else {
      participants.forEach((p) => {
        map[p.participantId] = p.currentProgress ?? 0;
      });
    }
    return map;
  }, [isTeamMode, teamStandings, participants]);

  useEffect(() => {
    if (!wrongOverlay) {
      latestProgressSnapshotRef.current = liveProgressMap;
    }
  }, [liveProgressMap, wrongOverlay]);

  const displayedProgressMap = frozenProgress || liveProgressMap;
  const myColorKey = isTeamMode ? myTeamName : effectiveParticipantId;
  const myRingColor = useMemo(() => {
    if (isTeamMode && myTeamStanding && typeof myTeamStanding.teamIndex === 'number') {
      return getTeamThemeColor(myTeamStanding.teamIndex);
    }
    if (myColorKey && stableColorMapRef.current[myColorKey]) {
      return stableColorMapRef.current[myColorKey];
    }
    return getTeamThemeColor(0);
  }, [isTeamMode, myTeamStanding, myColorKey]);
  const displayedMyProgress =
    (myColorKey && displayedProgressMap[myColorKey] !== undefined
      ? displayedProgressMap[myColorKey]
      : myProgress);

  // Fetch current question on mount / reconnect if not yet received via STOMP
  useEffect(() => {
    if (!pinCode || !effectiveParticipantId || room?.status !== 'IN_PROGRESS') return undefined;
    let active = true;
    liveGameApi
      .getCurrentQuestion(pinCode, effectiveParticipantId)
      .then((res) => {
        if (active && res?.data) {
          setCurrentQuestion((prev) => {
            if (prev && prev.roundNumber >= res.data.roundNumber) return prev;
            questionShownAtRef.current = Date.now();
            return res.data;
          });
        }
      })
      .catch(() => {
        // Ignore if game already ended or spectator
      });
    return () => {
      active = false;
    };
  }, [pinCode, effectiveParticipantId, room?.status]);

  const resolveSideMedia = (rawText, rawImageUrl, isDefSide) => {
    const cleanText = rawText || '';
    const parsed = rawImageUrl
      ? parseCardMedia({
          term: isDefSide ? '_' : cleanText,
          definition: isDefSide ? cleanText : '_',
          imageUrl: rawImageUrl,
        })
      : null;
    const imageUrl = isDefSide ? parsed?.defImageUrl || null : parsed?.termImageUrl || null;
    const showText = Boolean(cleanText && (!imageUrl || !isPlaceholderCardText(cleanText)));
    return {
      text: showText ? cleanText : '',
      imageUrl,
    };
  };

  // React to teammate's answer in TEAM_LIVE FIRST (wrong -> red screen, correct -> green banner)
  useEffect(() => {
    if (!latestScoreEvent || !isTeamMode || !myTeamName) return;
    const seq = latestScoreEvent._seq || `${latestScoreEvent.participantId}-${latestScoreEvent.answeredCount}`;
    if (lastHandledEventSeqRef.current === seq) return;
    lastHandledEventSeqRef.current = seq;

    if (
      latestScoreEvent.teamName === myTeamName &&
      latestScoreEvent.participantId !== effectiveParticipantId
    ) {
      if (latestScoreEvent.correct === false) {
        isAnimatingRef.current = true;
        liveSoundEngine.playWrong();
        setCorrectAnimIdx(null);
        setTeammateCorrectBanner(null);
        setFrozenProgress({ ...latestProgressSnapshotRef.current });
        setWrongStartedKey((k) => k + 1);
        const isPromptDef = room?.promptSide === 'DEFINITION';
        const promptRawText = latestScoreEvent.prompt || currentQuestion?.prompt || '';
        const selectedRawText = latestScoreEvent.selectedAnswer || '';
        const correctRawText = latestScoreEvent.correctAnswer || '';
        const promptResolved = resolveSideMedia(
          promptRawText,
          currentQuestion?.imageUrl,
          isPromptDef
        );
        const correctResolved = resolveSideMedia(
          correctRawText,
          currentQuestion?.imageUrl,
          !isPromptDef
        );
        const matchedOptIdx = Array.isArray(currentQuestion?.options)
          ? currentQuestion.options.findIndex((o) => o === selectedRawText)
          : -1;
        const selectedRawImg =
          matchedOptIdx >= 0 && Array.isArray(currentQuestion?.optionImageUrls)
            ? currentQuestion.optionImageUrls[matchedOptIdx] || ''
            : '';
        const selectedResolved = resolveSideMedia(selectedRawText, selectedRawImg, !isPromptDef);
        setWrongOverlay({
          prompt: promptResolved.text,
          promptImageUrl: promptResolved.imageUrl,
          selectedAnswer: selectedResolved.text,
          selectedAnswerImageUrl: selectedResolved.imageUrl,
          correctAnswer: correctResolved.text,
          correctAnswerImageUrl: correctResolved.imageUrl,
          answeredByNickname: latestScoreEvent.answeredByNickname || 'Đồng đội',
          isMyClick: false,
        });
        setWrongCountdown(3);
      } else if (latestScoreEvent.correct === true) {
        liveSoundEngine.playCorrect();
        setTeammateCorrectBanner(
          `${latestScoreEvent.answeredByNickname || 'Đồng đội'} đã trả lời đúng!`
        );
        if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = setTimeout(() => {
          setTeammateCorrectBanner(null);
        }, 1600);
      }
    }
  }, [latestScoreEvent, isTeamMode, myTeamName, myParticipantId, currentQuestion, room?.promptSide]);

  // Sync incoming private QUESTION_ASSIGNED event from STOMP
  useEffect(() => {
    if (!latestPlayerQuestion) return;
    if (submittingRef.current || isAnimatingRef.current) {
      pendingNextQuestionRef.current = latestPlayerQuestion;
      return;
    }
    setCurrentQuestion(latestPlayerQuestion);
    questionShownAtRef.current = Date.now();
  }, [latestPlayerQuestion]);

  // 3-second countdown timer for Wrong Answer screen (Screenshot 3)
  // Holds pre-wrong progress briefly on gameplay screen, then plays a clear retreat animation back to 0!
  useEffect(() => {
    if (!wrongOverlay) return undefined;
    if (wrongCountdown <= 0) {
      isAnimatingRef.current = false;
      setWrongOverlay(null);
      if (pendingNextQuestionRef.current) {
        setCurrentQuestion(pendingNextQuestionRef.current);
        pendingNextQuestionRef.current = null;
        questionShownAtRef.current = Date.now();
      }
      if (unfreezeTimerRef.current) clearTimeout(unfreezeTimerRef.current);
      if (retreatEndTimerRef.current) clearTimeout(retreatEndTimerRef.current);
      unfreezeTimerRef.current = setTimeout(() => {
        setIsRetreating(true);
        setFrozenProgress(null);
        retreatEndTimerRef.current = setTimeout(() => {
          setIsRetreating(false);
        }, 1200);
      }, 380);
      return undefined;
    }
    const timer = setTimeout(() => {
      setWrongCountdown((c) => c - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [wrongOverlay, wrongCountdown]);

  // Match-Game-style Circular Green Progress Ring + Checkmark when room transitions to FINISHED
  useEffect(() => {
    if (room?.status === 'FINISHED') {
      if (prevStatusRef.current !== 'FINISHED' && !resultsReady) {
        setShowCompleteRing(true);
        if (completeRingTimerRef.current) clearTimeout(completeRingTimerRef.current);
        completeRingTimerRef.current = setTimeout(() => {
          setShowCompleteRing(false);
          setResultsReady(true);
        }, 1150);
      } else if (!showCompleteRing) {
        setResultsReady(true);
      }
    } else {
      setShowCompleteRing(false);
      setResultsReady(false);
    }
    prevStatusRef.current = room?.status;
  }, [room?.status, resultsReady, showCompleteRing]);

  useEffect(() => {
    return () => {
      if (correctTimerRef.current) clearTimeout(correctTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      if (unfreezeTimerRef.current) clearTimeout(unfreezeTimerRef.current);
      if (retreatEndTimerRef.current) clearTimeout(retreatEndTimerRef.current);
      if (completeRingTimerRef.current) clearTimeout(completeRingTimerRef.current);
    };
  }, []);

  const handleSelectOption = async (optionText, optionIndex) => {
    if (
      optionText === ELIMINATED_OPTION_TOKEN ||
      submittingRef.current ||
      submitting ||
      correctAnimIdx !== null ||
      wrongOverlay ||
      !currentQuestion ||
      !pinCode
    ) {
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    const elapsedMs = Math.max(150, Date.now() - questionShownAtRef.current);
    const answeredPrompt = currentQuestion.prompt;

    try {
      const res = await liveGameApi.submitAnswer(pinCode, {
        participantId: effectiveParticipantId,
        roundNumber: currentQuestion.roundNumber,
        selectedOptionIndex: optionIndex,
        selectedAnswer: optionText,
        responseTimeMs: elapsedMs,
      });
      const fb = res?.data;
      if (!fb) {
        submittingRef.current = false;
        return;
      }

      if (fb.nextQuestion) {
        pendingNextQuestionRef.current = fb.nextQuestion;
      }

      if (fb.correct) {
        // Screenshot 2: Mint-green tilted card with centered white checkmark
        isAnimatingRef.current = true;
        liveSoundEngine.playCorrect();
        setCorrectAnimIdx(optionIndex);
        if (correctTimerRef.current) clearTimeout(correctTimerRef.current);
        correctTimerRef.current = setTimeout(() => {
          isAnimatingRef.current = false;
          setCorrectAnimIdx(null);
          if (pendingNextQuestionRef.current) {
            setCurrentQuestion(pendingNextQuestionRef.current);
            pendingNextQuestionRef.current = null;
            questionShownAtRef.current = Date.now();
          }
        }, 700);
      } else {
        // Screenshot 3: Red "Chưa đúng!" banner + 3s countdown + comparison
        // Freeze displayed progress so reset animation plays AFTER returning to gameplay screen
        isAnimatingRef.current = true;
        liveSoundEngine.playWrong();
        setTeammateCorrectBanner(null);
        setFrozenProgress({ ...latestProgressSnapshotRef.current });
        setWrongStartedKey((k) => k + 1);
        const isPromptDef = room?.promptSide === 'DEFINITION';
        const selectedRawImg = Array.isArray(currentQuestion.optionImageUrls)
          ? currentQuestion.optionImageUrls[optionIndex] || ''
          : '';
        const promptResolved = resolveSideMedia(
          fb.prompt || answeredPrompt,
          currentQuestion.imageUrl,
          isPromptDef
        );
        const selectedResolved = resolveSideMedia(
          fb.selectedAnswer || optionText,
          selectedRawImg,
          !isPromptDef
        );
        const correctResolved = resolveSideMedia(
          fb.correctAnswer || '',
          currentQuestion.imageUrl,
          !isPromptDef
        );
        setWrongOverlay({
          prompt: promptResolved.text,
          promptImageUrl: promptResolved.imageUrl,
          selectedAnswer: selectedResolved.text,
          selectedAnswerImageUrl: selectedResolved.imageUrl,
          correctAnswer: correctResolved.text,
          correctAnswerImageUrl: correctResolved.imageUrl,
          answeredByNickname: myPlayer?.nickname || 'Bạn',
          isMyClick: true,
        });
        setWrongCountdown(3);
      }
    } catch {
      // If teammate already answered this round, refresh current question silently
      if (!isAnimatingRef.current) {
        liveGameApi
          .getCurrentQuestion(pinCode, myParticipantId)
          .then((r) => {
            if (r?.data && !isAnimatingRef.current) {
              setCurrentQuestion(r.data);
              questionShownAtRef.current = Date.now();
            }
          })
          .catch(() => {});
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleEndGameClick = async () => {
    if (!isHost || endingGame) return;
    setEndingGame(true);
    try {
      await onEndGame?.();
    } finally {
      setEndingGame(false);
    }
  };

  // Race track racers: teams in TEAM_LIVE, players in CLASSIC_LIVE (using stable colors & order)
  const racers = useMemo(() => {
    const colorMap = stableColorMapRef.current;
    const orderMap = stableOrderMapRef.current;
    if (isTeamMode) {
      return teamStandings.map((t, idx) => {
        const prog = displayedProgressMap[t.teamName] ?? t.currentProgress ?? 0;
        const orderIdx = orderMap[t.teamName] ?? idx;
        return {
          key: t.teamName,
          label: t.teamName,
          progress: prog,
          pct: Math.min(100, Math.max(0, (prog / targetCount) * 100)),
          ringColor: colorMap[t.teamName] || getTeamThemeColor(orderIdx),
          orderIdx,
          isTeam: true,
          isMine: t.teamName === myTeamName,
        };
      });
    }
    return participants.map((p, idx) => {
      const prog = displayedProgressMap[p.participantId] ?? p.currentProgress ?? 0;
      const orderIdx = orderMap[p.participantId] ?? idx;
      return {
        key: p.participantId,
        label: p.nickname,
        progress: prog,
        pct: Math.min(100, Math.max(0, (prog / targetCount) * 100)),
        ringColor: colorMap[p.participantId] || getTeamThemeColor(orderIdx),
        orderIdx,
        isTeam: false,
        avatarUrl: resolveAvatarSrc(
          p.avatarUrl || (p.participantId === myParticipantId ? userAvatarUrl : null)
        ),
        isMine: p.participantId === myParticipantId,
      };
    });
  }, [
    isTeamMode,
    teamStandings,
    participants,
    displayedProgressMap,
    targetCount,
    myTeamName,
    myParticipantId,
    userAvatarUrl,
  ]);

  // Sort fill bars so longer bars render underneath shorter bars,
  // and on exact ties Team 1 (lower orderIdx) renders ON TOP of Team 2!
  const sortedFillRacers = useMemo(() => {
    return [...racers].sort((a, b) => {
      if (b.pct !== a.pct) return b.pct - a.pct;
      return b.orderIdx - a.orderIdx; // lower orderIdx rendered later -> on top!
    });
  }, [racers]);

  // =========================================================================
  // GAME OVER 3-TAB RESULTS VIEW (after Match-style green completion ring finishes)
  // =========================================================================
  if (room?.status === 'FINISHED' && resultsReady) {
    return (
      <ClassicLiveGameResultsView
        room={room}
        myParticipantId={effectiveParticipantId}
        myTeamName={myTeamName}
        isHost={isHost}
        muted={muted}
        onToggleMute={onToggleMute}
        onOpenOptions={onOpenOptions}
        onOpenChooseSet={onOpenChooseSet}
        onPlayAgain={onPlayAgain}
        onNewActivity={onNewActivity}
        onRequestQuit={onRequestQuit}
      />
    );
  }

  // =========================================================================
  // ACTIVE CLASSIC LIVE GAMEPLAY VIEW (Screenshots 1, 2, 3, 4)
  // =========================================================================
  return (
    <div
      className={`min-h-screen flex flex-col ${
        wrongOverlay ? 'bg-white dark:bg-[#0A082D]' : 'bg-[#F6F7FB] dark:bg-[#0A082D]'
      }`}
    >
      {/* Gameplay Header — z-10 so riding progress avatars (z-30) cleanly overlap the header bottom edge */}
      <header className="h-[64px] px-5 sm:px-7 grid grid-cols-3 items-center shrink-0 bg-white dark:bg-[#0A082D] relative z-10">
        <div className="flex items-center">
          <button
            type="button"
            onClick={onRequestQuit}
            aria-label="Elearn Live"
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            <LiveBarsIcon className="w-6 h-6 shrink-0" />
          </button>
        </div>

        <div className="text-center truncate px-2">
          <h1 className="text-[17px] sm:text-[18px] font-bold text-[#282E3E] dark:text-white truncate">
            {headerTitle}
          </h1>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          {/* Score progress counter + circular avatar with tight colored border (zero white gap) */}
          <div className="flex items-center gap-2.5 mr-1">
            <span className="font-hurme text-[20px] leading-[28px] font-normal text-[#282E3E] dark:text-white tabular-nums">
              {displayedMyProgress} / {targetCount}
            </span>
            <div
              className="rounded-full overflow-hidden shrink-0 flex items-center justify-center"
              style={{
                width: 30,
                height: 30,
                border: `2.5px solid ${myRingColor}`,
              }}
            >
              {isTeamMode && myTeamName ? (
                <TeamMascotIcon teamName={myTeamName} size={26} />
              ) : myAvatarUrl ? (
                <UserAvatar
                  src={myAvatarUrl}
                  fullName={myPlayer?.nickname}
                  username={myPlayer?.nickname}
                  size="xs"
                  className="!w-full !h-full !border-0"
                />
              ) : (
                <div className="w-full h-full bg-[#E5E8F0] text-[#939BB4] flex items-center justify-center">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
            </div>
          </div>

          {/* Host-only controls (Screenshot 1): Sound, Options, End game, Quit */}
          {isHost && (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-[20px] h-[20px]" strokeWidth={2.1} />
                ) : (
                  <Volume2 className="w-[20px] h-[20px]" strokeWidth={2.1} />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenOptions}
                aria-label="Cài đặt"
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                <img
                  src={iconOptionsGear}
                  alt="Cài đặt"
                  className="w-[20px] h-[20px] object-contain mix-blend-multiply dark:invert"
                />
              </button>

              <button
                type="button"
                disabled={endingGame}
                onClick={handleEndGameClick}
                className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#454F6B] dark:text-[#D9DDE8] text-[13.5px] font-bold transition cursor-pointer disabled:opacity-60"
              >
                {endingGame ? 'Đang kết thúc...' : 'Kết thúc'}
              </button>

              <button
                type="button"
                onClick={onRequestQuit}
                aria-label="Thoát trò chơi"
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                <X className="w-[20px] h-[20px]" strokeWidth={2.3} />
              </button>
            </>
          )}
        </div>
      </header>

      {/* Strip directly under header: Red Wrong Banner (with circular progress arc) OR Live Progress Race Track */}
      {wrongOverlay ? (
        <div className="w-full bg-[#E54D42] text-white h-[48px] flex items-center shrink-0 relative z-30">
          <div className="w-full max-w-[964px] mx-auto px-6 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="text-[19px] leading-none" aria-hidden="true">
                😣
              </span>
              <span className="text-[16.5px] font-extrabold tracking-tight">
                Chưa đúng!
              </span>
            </div>

            {/* Quizlet-style Circular Progress Ring Countdown (3 -> 2 -> 1) */}
            <div key={wrongStartedKey} className="relative w-8 h-8 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 36 36" className="w-8 h-8 -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="rgba(255,255,255,0.32)"
                  strokeWidth="3"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="94.25"
                  strokeDashoffset={94.25 * (1 - Math.max(0, wrongCountdown) / 3)}
                  className="transition-[stroke-dashoffset] duration-1000 ease-linear"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-[13.5px] font-extrabold tabular-nums">
                {Math.max(1, wrongCountdown)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`relative w-full h-[6px] shrink-0 z-30 ${
            teammateCorrectBanner ? 'bg-transparent' : 'bg-[#E8ECF5] dark:bg-[#1E2442]'
          }`}
        >
          {/* Temporarily hide progress bars & riding avatars while Green Teammate-Correct Banner is shown */}
          {!teammateCorrectBanner && (
            <>
              {sortedFillRacers.map((racer, fillIdx) => {
                const clampedPct = Math.max(0, Math.min(100, racer.pct));
                const widthExpr = `calc(22px + (100% - 44px) * ${clampedPct / 100})`;
                return (
                  <div
                    key={`bar-${racer.key}`}
                    className={`absolute inset-y-0 left-0 rounded-r-full transition-all ${
                      isRetreating && racer.isMine
                        ? 'duration-[1150ms] ease-[cubic-bezier(0.22,1,0.36,1)]'
                        : 'duration-700 ease-in-out'
                    }`}
                    style={{
                      width: widthExpr,
                      backgroundColor: racer.ringColor,
                      zIndex: 10 + fillIdx,
                    }}
                  />
                );
              })}

              {racers.map((racer) => {
                const clampedPct = Math.max(0, Math.min(100, racer.pct));
                const leftExpr = `calc(22px + (100% - 44px) * ${clampedPct / 100})`;
                const avatarZ = 100 - racer.orderIdx;
                const retreatingMine = isRetreating && racer.isMine;
                return (
                  <div
                    key={racer.key}
                    title={`${racer.label}: ${racer.progress}/${targetCount}`}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all ${
                      retreatingMine
                        ? 'duration-[1150ms] ease-[cubic-bezier(0.22,1,0.36,1)] scale-110'
                        : 'duration-700 ease-in-out'
                    }`}
                    style={{
                      left: leftExpr,
                      zIndex: avatarZ,
                    }}
                  >
                    <div
                      className="rounded-full overflow-hidden shadow-sm flex items-center justify-center transition-shadow"
                      style={{
                        width: 28,
                        height: 28,
                        border: `2.5px solid ${retreatingMine ? '#EF4444' : racer.ringColor}`,
                        boxShadow: retreatingMine ? '0 0 0 4px rgba(239,68,68,0.28)' : undefined,
                      }}
                    >
                      {racer.isTeam ? (
                        <TeamMascotIcon teamName={racer.label} size={24} />
                      ) : racer.avatarUrl ? (
                        <UserAvatar
                          src={racer.avatarUrl}
                          fullName={racer.label}
                          username={racer.label}
                          size="xs"
                          className="!w-full !h-full !border-0"
                        />
                      ) : (
                        <div className="w-full h-full bg-[#E5E8F0] text-[#939BB4] flex items-center justify-center">
                          <UserIcon className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {/* Overlay Green Teammate-Correct Banner — zero layout shift, progress bar hidden cleanly */}
          {teammateCorrectBanner && (
            <div className="absolute top-0 inset-x-0 z-40 bg-[#18AE79] text-white h-[46px] flex items-center shadow-sm pointer-events-none">
              <div className="w-full max-w-[964px] mx-auto px-6 flex items-center gap-2.5">
                <span className="text-[18px] leading-none" aria-hidden="true">
                  😀
                </span>
                <span className="text-[15.5px] font-extrabold tracking-tight">
                  {teammateCorrectBanner}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {wrongOverlay ? (
        /* Wrong Answer Learning Review — supports text-only, image-only, and image+text for both prompt and answers */
        <main className="flex-1 w-full max-w-[1048px] mx-auto px-5 sm:px-6 pt-[6px] pb-16 flex flex-col items-center">
          <div className="w-full max-w-[1000px] min-h-[154px] p-[16px] flex items-center justify-center gap-[24px]">
            {wrongOverlay.promptImageUrl && wrongOverlay.prompt ? (
              <>
                <div className="w-[171px] h-[122px] shrink-0 overflow-hidden">
                  <img
                    src={wrongOverlay.promptImageUrl}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
                <h2
                  style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                  className="flex-1 text-[36px] sm:text-[48px] font-semibold text-[#282E3E] dark:text-white text-center leading-[48px] sm:leading-[72px] tracking-normal break-words"
                >
                  {wrongOverlay.prompt}
                </h2>
              </>
            ) : wrongOverlay.promptImageUrl ? (
              <div className="w-[171px] h-[122px] shrink-0 overflow-hidden">
                <img
                  src={wrongOverlay.promptImageUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <h2
                style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                className="w-full text-[36px] sm:text-[48px] font-semibold text-[#282E3E] dark:text-white text-center leading-[48px] sm:leading-[72px] tracking-normal break-words"
              >
                {wrongOverlay.prompt}
              </h2>
            )}
          </div>

          <div className="mt-[28px] space-y-8 w-full max-w-[968px]">
            <div>
              <p className="font-hurme text-[15px] font-normal text-[#586380] dark:text-[#A8B1D1]">
                {wrongOverlay.isMyClick
                  ? 'Bạn cho rằng:'
                  : `${wrongOverlay.answeredByNickname} đã chọn:`}
              </p>
              <div className="mt-3 flex items-center gap-6">
                {wrongOverlay.selectedAnswerImageUrl && (
                  <div className="w-[168px] h-[120px] shrink-0 overflow-hidden">
                    <img
                      src={wrongOverlay.selectedAnswerImageUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {(wrongOverlay.selectedAnswer || !wrongOverlay.selectedAnswerImageUrl) && (
                  <p className="font-hurme text-[16px] leading-[26px] text-[#282E3E] dark:text-white break-words">
                    {wrongOverlay.selectedAnswer || '(Không có đáp án)'}
                  </p>
                )}
              </div>
            </div>

            <div>
              <p className="font-hurme text-[15px] font-semibold text-[#23B26D]">Đáp án đúng:</p>
              <div className="mt-3 flex items-center gap-6">
                {wrongOverlay.correctAnswerImageUrl && (
                  <div className="w-[168px] h-[120px] shrink-0 overflow-hidden">
                    <img
                      src={wrongOverlay.correctAnswerImageUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {(wrongOverlay.correctAnswer || !wrongOverlay.correctAnswerImageUrl) && (
                  <p className="font-hurme text-[16px] leading-[26px] text-[#282E3E] dark:text-white break-words">
                    {wrongOverlay.correctAnswer}
                  </p>
                )}
              </div>
            </div>
          </div>
        </main>
      ) : (
        /* Exact specs from reference screenshots: 1000x154 prompt band (p-16px, 194x122 left image + 48px/72px semibold text), 968px 2x2 grid (128px height, 16px padding/gap, fixed 132x96 image box for image+text), Hurme answer text */
        <main className="flex-1 w-full max-w-[1048px] mx-auto px-5 sm:px-6 pt-[6px] pb-16 flex flex-col items-center">
          {!currentQuestion ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20">
              <div className="w-10 h-10 rounded-full border-4 border-[#ECEFFF] border-t-[#4255FF] animate-spin" />
              <p className="mt-4 text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
                Đang tải câu hỏi...
              </p>
            </div>
          ) : (
            <>
              {(() => {
                const isPromptDef = room?.promptSide === 'DEFINITION';
                const { text: promptText, imageUrl: promptImg } = resolveSideMedia(
                  currentQuestion.prompt,
                  currentQuestion.imageUrl,
                  isPromptDef
                );
                return (
                  <div className="w-full max-w-[1000px] min-h-[154px] p-[16px] flex items-center justify-center gap-[24px]">
                    {promptImg && promptText ? (
                      <>
                        <div className="w-[171px] h-[122px] shrink-0 overflow-hidden">
                          <img
                            src={promptImg}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <h2
                          style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                          className="flex-1 text-[36px] sm:text-[48px] font-semibold text-[#282E3E] dark:text-white text-center leading-[48px] sm:leading-[72px] tracking-normal break-words"
                        >
                          {promptText}
                        </h2>
                      </>
                    ) : promptImg ? (
                      <div className="w-[171px] h-[122px] shrink-0 overflow-hidden">
                        <img
                          src={promptImg}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <h2
                        style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                        className="w-full text-[36px] sm:text-[48px] font-semibold text-[#282E3E] dark:text-white text-center leading-[48px] sm:leading-[72px] tracking-normal break-words"
                      >
                        {promptText}
                      </h2>
                    )}
                  </div>
                );
              })()}

              <div className="mt-[24px] w-full max-w-[952px] grid grid-cols-1 sm:grid-cols-2 gap-[16px]">
                {(currentQuestion.options || []).map((optText, idx) => {
                  const isEliminatedSlot = optText === ELIMINATED_OPTION_TOKEN;
                  const isCorrectCard = correctAnimIdx === idx;
                  const isPromptDef = room?.promptSide === 'DEFINITION';
                  const rawOptImg = Array.isArray(currentQuestion.optionImageUrls)
                    ? currentQuestion.optionImageUrls[idx] || ''
                    : '';
                  const { text: cleanOptText, imageUrl: optImg } = resolveSideMedia(
                    optText,
                    rawOptImg,
                    !isPromptDef
                  );
                  const showOptText = Boolean(cleanOptText);

                  if (isEliminatedSlot) {
                    return (
                      <div
                        key={`${currentQuestion.roundNumber}-${idx}`}
                        aria-label="Đã trả lời"
                        className="h-[128px] rounded-[16px] bg-white dark:bg-[#202140] p-[16px] flex items-center justify-center select-none"
                      >
                        <Check className="w-7 h-7 text-[#282E3E] dark:text-[#D9DDE8]" strokeWidth={2.5} />
                      </div>
                    );
                  }

                  return (
                    <button
                      key={`${currentQuestion.roundNumber}-${idx}`}
                      type="button"
                      disabled={submitting || correctAnimIdx !== null}
                      onClick={() => handleSelectOption(optText, idx)}
                      className={`font-hurme h-[128px] rounded-[16px] p-[16px] transition-all duration-200 flex items-center cursor-pointer ${
                        isCorrectCard
                          ? 'justify-center bg-[#94F2C5] border-[2.5px] border-[#94F2C5] text-white live-correct-sway shadow-[0_12px_30px_rgba(35,178,109,0.28)] z-10'
                          : optImg && showOptText
                            ? 'justify-start bg-white dark:bg-[#202140] border-[2.5px] border-transparent hover:border-[#FFB26B] overflow-hidden'
                            : optImg
                              ? 'justify-center bg-white dark:bg-[#202140] border-[2.5px] border-transparent hover:border-[#FFB26B] overflow-hidden'
                              : 'justify-center bg-white dark:bg-[#202140] border-[2.5px] border-transparent hover:border-[#FFB26B] overflow-y-auto modal-soft-scrollbar'
                      }`}
                    >
                      {isCorrectCard ? (
                        <Check className="w-9 h-9 text-white" strokeWidth={3.2} />
                      ) : optImg && showOptText ? (
                        <>
                          <div className="w-[134px] h-[96px] shrink-0 overflow-hidden">
                            <img
                              src={optImg}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <span className="font-hurme flex-1 text-[16px] leading-[26px] font-normal text-[#282E3E] dark:text-[#EDEFF4] text-center line-clamp-3 break-words">
                            {cleanOptText}
                          </span>
                        </>
                      ) : optImg ? (
                        <div className="w-[134px] h-[96px] shrink-0 overflow-hidden">
                          <img
                            src={optImg}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <span className="font-hurme w-full text-[16px] leading-[26px] font-normal text-[#282E3E] dark:text-[#EDEFF4] text-center line-clamp-3 break-words">
                          {cleanOptText}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </main>
      )}

      {/* Match-Game-style Circular Green Progress Ring + Checkmark on Completion */}
      {showCompleteRing && (
        <div className="fixed inset-0 z-50 bg-[#0A092D]/15 backdrop-blur-[1px] flex items-center justify-center pointer-events-none">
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
              Hoàn thành!
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
