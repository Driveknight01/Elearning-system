import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Settings, Volume2, VolumeX, X } from 'lucide-react';
import TeamMascotIcon, { getTeamThemeColor } from './TeamMascotIcon';
import ClassicLiveGameResultsView from './ClassicLiveGameResultsView';
import liveGameApi from '../../api/liveGameApi';
import { parseCardMedia } from '../../utils/cardMediaHelper';
import { playMatchCorrectSound, playMatchWrongSound } from '../../utils/soundEffects';

const MASCOT_POOLS = {
  ANIMALS: ['Unicorns', 'Rhinos', 'Giraffes', 'Tigers', 'Eagles', 'Wolves', 'Dolphins', 'Pandas', 'Foxes', 'Owls'],
  SPACE: ['Comets', 'Nebulas', 'Novas', 'Pulsars', 'Quasars', 'Rockets', 'Meteors', 'Galaxies', 'Orbiters', 'Stars'],
  NATURE: ['Redwoods', 'Glaciers', 'Canyons', 'Volcanoes', 'Rivers', 'Summits', 'Forests', 'Oceans', 'Meadows', 'Valleys'],
};

/**
 * Clean 2-card overlapping icon for Match Live (matches Quizlet Multiplayer Match top-left badge).
 */
export function MatchLiveIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="4" width="16" height="12" rx="3" fill="#4255FF" />
      <rect x="6" y="8.5" width="8" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.9" />
      <rect x="10" y="12" width="16" height="12" rx="3" fill="#5CCBFF" stroke="#FFFFFF" strokeWidth="1.5" />
      <rect x="14" y="16.8" width="8" height="2.4" rx="1.2" fill="#FFFFFF" opacity="0.95" />
    </svg>
  );
}

/**
 * Subtle geometric card-back emblem for Memory Mode ("Hidden cards") matching Screenshots 4 & 5.
 */
function MemoryCardBackPattern() {
  return (
    <svg viewBox="0 0 120 120" fill="none" className="w-[74px] h-[74px] sm:w-[86px] sm:h-[86px] select-none" aria-hidden="true">
      {/* 4 corner 4-point sparkles */}
      <path d="M22 18 L24 23 L29 25 L24 27 L22 32 L20 27 L15 25 L20 23 Z" stroke="#53C3F5" strokeWidth="2" strokeLinejoin="round" />
      <path d="M98 18 L100 23 L105 25 L100 27 L98 32 L96 27 L91 25 L96 23 Z" stroke="#53C3F5" strokeWidth="2" strokeLinejoin="round" />
      <path d="M22 88 L24 93 L29 95 L24 97 L22 102 L20 97 L15 95 L20 93 Z" stroke="#53C3F5" strokeWidth="2" strokeLinejoin="round" />
      <path d="M98 88 L100 93 L105 95 L100 97 L98 102 L96 97 L91 95 L96 93 Z" stroke="#53C3F5" strokeWidth="2" strokeLinejoin="round" />
      {/* Pixelated stepped diamond frame */}
      <path
        d="M46 28 H74 V38 H84 V48 H92 V72 H84 V82 H74 V92 H46 V82 H36 V72 H28 V48 H36 V38 H46 Z"
        stroke="#53C3F5"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeDasharray="10 6"
      />
      {/* Central stylized ring emblem */}
      <circle cx="60" cy="60" r="13" stroke="#53C3F5" strokeWidth="5.5" />
      <path d="M68 68 L74 74" stroke="#53C3F5" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  );
}

function shuffleCopy(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildRoundTiles(pool, pairCount, roundIdx) {
  if (!pool || pool.length === 0) return [];
  const shuffledPool = shuffleCopy(pool);
  const chosenPairs = shuffledPool.slice(0, Math.min(pairCount, shuffledPool.length));
  const tiles = [];
  chosenPairs.forEach((pair) => {
    const media = parseCardMedia(pair);
    tiles.push({
      uid: `r${roundIdx}-${pair.cardId}-term`,
      cardId: pair.cardId,
      side: 'term',
      text: media.termImageUrl ? media.termText : media.termText || pair.term || '',
      imageUrl: media.termImageUrl || null,
    });
    tiles.push({
      uid: `r${roundIdx}-${pair.cardId}-def`,
      cardId: pair.cardId,
      side: 'definition',
      text: media.defImageUrl ? media.defText : media.defText || pair.definition || '',
      imageUrl: media.defImageUrl || null,
    });
  });
  return shuffleCopy(tiles);
}

/**
 * Multiplayer Match Live gameplay view:
 * - Individual race over 1, 3, or 5 rounds (each round = 6 pairs / 12 tiles in a 4x3 grid).
 * - Supports Normal Mode (face-up tiles) and Memory Mode ("Hidden cards" with smooth 3D Y-axis card flip).
 * - Synchronized real-time race progress track with mascot avatars at the top.
 */
export default function MatchLiveGameView({
  room,
  myParticipantId,
  currentUserId,
  isHost,
  muted,
  onToggleMute,
  onOpenOptions,
  onOpenChooseSet,
  onRequestQuit,
  onEndGame,
  onPlayAgain,
  onNewActivity,
  onScoreFeedback,
}) {
  const pinCode = room?.pinCode;
  const participants = room?.participants || [];
  const hiddenCards = Boolean(room?.hiddenCards);
  const pairsPerRound = Math.max(3, Math.min(6, room?.pairCount || 6));
  const totalRounds = Math.max(1, Math.min(5, room?.numberOfRounds || 3));
  const targetPairs = Math.max(1, room?.targetCorrectCount || pairsPerRound * totalRounds);
  const mascotPool = MASCOT_POOLS[room?.mascotTheme] || MASCOT_POOLS.ANIMALS;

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

  // Deterministic mascot & accent color per participant (matching Classic Live style)
  const playerVisualMap = useMemo(() => {
    const sorted = [...participants].sort((a, b) =>
      (a.participantId || '').localeCompare(b.participantId || '')
    );
    const map = {};
    sorted.forEach((p, idx) => {
      map[p.participantId] = {
        mascotName: mascotPool[idx % mascotPool.length],
        color: getTeamThemeColor(idx),
        idx,
      };
    });
    return map;
  }, [participants, mascotPool]);

  const myVisual = playerVisualMap[effectiveParticipantId] || {
    mascotName: mascotPool[0],
    color: getTeamThemeColor(0),
    idx: 0,
  };

  const [roundIdx, setRoundIdx] = useState(1);
  const [tiles, setTiles] = useState([]);
  const [clearedUids, setClearedUids] = useState(() => new Set());
  const [selectedUids, setSelectedUids] = useState([]);
  const [matchedFlashUids, setMatchedFlashUids] = useState(() => new Set());
  const [wrongFlashUids, setWrongFlashUids] = useState(() => new Set());
  const [localMatchedPairs, setLocalMatchedPairs] = useState(0);
  const [endingGame, setEndingGame] = useState(false);

  const startedAtMsRef = useRef(Date.now());
  const lockInteractionRef = useRef(false);
  const roundInitializedRef = useRef(false);

  // Deal Round 1 when game enters IN_PROGRESS with matchBoard ready
  useEffect(() => {
    if (room?.status !== 'IN_PROGRESS') {
      roundInitializedRef.current = false;
      return;
    }
    if (roundInitializedRef.current) return;
    const pool = room?.matchBoard || [];
    if (pool.length === 0) return;

    roundInitializedRef.current = true;
    startedAtMsRef.current = room?.startedAt ? new Date(room.startedAt).getTime() : Date.now();
    setRoundIdx(1);
    setLocalMatchedPairs(myPlayer?.currentProgress ?? 0);
    setClearedUids(new Set());
    setSelectedUids([]);
    setMatchedFlashUids(new Set());
    setWrongFlashUids(new Set());
    setTiles(buildRoundTiles(pool, pairsPerRound, 1));
  }, [room?.status, room?.matchBoard, room?.startedAt, pairsPerRound, myPlayer?.currentProgress]);

  const dealNextRound = useCallback(
    (nextRoundNum) => {
      const pool = room?.matchBoard || [];
      setRoundIdx(nextRoundNum);
      setClearedUids(new Set());
      setSelectedUids([]);
      setMatchedFlashUids(new Set());
      setWrongFlashUids(new Set());
      setTiles(buildRoundTiles(pool, pairsPerRound, nextRoundNum));
      lockInteractionRef.current = false;
    },
    [room?.matchBoard, pairsPerRound]
  );

  const handleTileClick = (tile) => {
    if (room?.status !== 'IN_PROGRESS') return;
    if (lockInteractionRef.current) return;
    if (clearedUids.has(tile.uid) || matchedFlashUids.has(tile.uid)) return;

    // Clicking the already-selected first tile deselects it (Normal Mode only)
    if (selectedUids.length === 1 && selectedUids[0] === tile.uid) {
      if (!hiddenCards) {
        setSelectedUids([]);
      }
      return;
    }

    if (selectedUids.length === 0) {
      setSelectedUids([tile.uid]);
      return;
    }

    if (selectedUids.length === 1) {
      const firstTile = tiles.find((t) => t.uid === selectedUids[0]);
      if (!firstTile) {
        setSelectedUids([tile.uid]);
        return;
      }

      const pairSelection = [firstTile.uid, tile.uid];
      setSelectedUids(pairSelection);
      lockInteractionRef.current = true;

      const isMatch = firstTile.cardId === tile.cardId && firstTile.side !== tile.side;
      const elapsedMs = Math.max(0, Date.now() - startedAtMsRef.current);

      if (isMatch) {
        if (!muted) playMatchCorrectSound();
        const nextProgress = Math.min(targetPairs, localMatchedPairs + 1);
        setLocalMatchedPairs(nextProgress);
        setMatchedFlashUids(new Set(pairSelection));

        liveGameApi
          .submitAnswer(pinCode, {
            participantId: effectiveParticipantId,
            cardId: tile.cardId,
            matched: true,
            elapsedMs,
          })
          .then((res) => {
            if (res?.data) onScoreFeedback?.(res.data);
          })
          .catch(() => {});

        const holdMs = hiddenCards ? 360 : 280;
        setTimeout(() => {
          setClearedUids((prev) => {
            const next = new Set(prev);
            next.add(firstTile.uid);
            next.add(tile.uid);

            // Check if all tiles on this round board are cleared and more rounds remain
            if (next.size >= tiles.length && nextProgress < targetPairs && roundIdx < totalRounds) {
              setTimeout(() => dealNextRound(roundIdx + 1), 240);
            } else {
              lockInteractionRef.current = false;
            }
            return next;
          });
          setMatchedFlashUids(new Set());
          setSelectedUids([]);
        }, holdMs);
      } else {
        if (!muted) playMatchWrongSound();
        setWrongFlashUids(new Set(pairSelection));

        liveGameApi
          .submitAnswer(pinCode, {
            participantId: effectiveParticipantId,
            cardId: firstTile.cardId,
            matched: false,
            selectedAnswer: tile.text,
            elapsedMs,
          })
          .then((res) => {
            if (res?.data) onScoreFeedback?.(res.data);
          })
          .catch(() => {});

        // Memory Mode holds longer (720ms) so player can memorize both flipped cards before flipping back down
        const resetDelay = hiddenCards ? 720 : 420;
        setTimeout(() => {
          setWrongFlashUids(new Set());
          setSelectedUids([]);
          lockInteractionRef.current = false;
        }, resetDelay);
      }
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

  const displayedProgress = Math.max(localMatchedPairs, myPlayer?.currentProgress ?? 0);

  // Build racers array & descending fill order identically to ClassicLiveGameView.jsx
  // (Must be declared BEFORE any early return to satisfy React Rules of Hooks!)
  const racers = useMemo(() => {
    const sorted = [...participants].sort((a, b) =>
      (a.participantId || '').localeCompare(b.participantId || '')
    );
    return sorted.map((p, idx) => {
      const vis = playerVisualMap[p.participantId] || myVisual;
      const isMe = p.participantId === effectiveParticipantId;
      const progress = isMe ? displayedProgress : p.currentProgress ?? 0;
      const pct = Math.max(0, Math.min(100, (progress / Math.max(1, targetPairs)) * 100));
      return {
        key: p.participantId,
        label: p.nickname,
        mascotName: vis.mascotName,
        ringColor: vis.color,
        progress,
        pct,
        isMine: isMe,
        orderIdx: idx,
      };
    });
  }, [participants, playerVisualMap, myVisual, effectiveParticipantId, displayedProgress, targetPairs]);

  const sortedFillRacers = useMemo(
    () => [...racers].sort((a, b) => b.pct - a.pct || a.orderIdx - b.orderIdx),
    [racers]
  );

  if (room?.status === 'FINISHED') {
    return (
      <ClassicLiveGameResultsView
        room={room}
        myParticipantId={effectiveParticipantId}
        myTeamName={null}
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

  return (
    <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0A082D] flex flex-col select-none">
      {/* Top White Header (matching ClassicLiveGameView.jsx height & spacing so track never clips) */}
      <header className="h-[64px] px-5 sm:px-7 grid grid-cols-3 items-center shrink-0 bg-white dark:bg-[#0A082D] relative z-20">
        <div className="flex items-center">
          <button
            type="button"
            onClick={onRequestQuit}
            aria-label="Multiplayer Match Live"
            className="cursor-pointer"
          >
            <MatchLiveIcon className="w-6 h-6 shrink-0" />
          </button>
        </div>

        <div className="text-center truncate px-2">
          <h1 className="text-[17px] sm:text-[18px] font-bold text-[#282E3E] dark:text-white truncate">
            {myPlayer?.nickname || myVisual.mascotName}
          </h1>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          {/* Progress Fraction + Own Mascot Avatar (exact ClassicLiveGameView sizing) */}
          <div className="flex items-center gap-2.5 mr-1">
            <span className="text-[16.5px] font-semibold text-[#282E3E] dark:text-white tabular-nums">
              {displayedProgress} / {targetPairs}
            </span>
            <div
              className="rounded-full overflow-hidden shrink-0 flex items-center justify-center bg-white"
              style={{
                width: 30,
                height: 30,
                border: `2.5px solid ${myVisual.color}`,
              }}
            >
              <TeamMascotIcon teamName={myVisual.mascotName} size={26} />
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-[19px] h-[19px]" strokeWidth={2.2} /> : <Volume2 className="w-[19px] h-[19px]" strokeWidth={2.2} />}
          </button>

          {isHost && (
            <>
              <button
                type="button"
                onClick={onOpenOptions}
                aria-label="Cài đặt"
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                <Settings className="w-[19px] h-[19px]" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                disabled={endingGame}
                onClick={handleEndGameClick}
                className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#454F6B] dark:text-[#D9DDE8] text-[13.5px] font-bold transition cursor-pointer disabled:opacity-60"
              >
                {endingGame ? 'Đang kết thúc...' : 'Kết thúc'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onRequestQuit}
            aria-label="Thoát trò chơi"
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            <X className="w-[20px] h-[20px]" strokeWidth={2.3} />
          </button>
        </div>
      </header>

      {/* Live Progress Race Track (exact ClassicLiveGameView.jsx 6px bar + layered colored fills + 28px avatars) */}
      <div className="relative w-full h-[6px] shrink-0 z-30 bg-[#E8ECF5] dark:bg-[#1E2442]">
        {sortedFillRacers.map((racer, fillIdx) => {
          const clampedPct = Math.max(0, Math.min(100, racer.pct));
          const widthExpr = `calc(22px + (100% - 44px) * ${clampedPct / 100})`;
          return (
            <div
              key={`bar-${racer.key}`}
              className="absolute inset-y-0 left-0 rounded-r-full transition-all duration-700 ease-in-out"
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
          const avatarZ = racer.isMine ? 120 : 100 - racer.orderIdx;
          return (
            <div
              key={racer.key}
              title={`${racer.label}: ${racer.progress}/${targetPairs}`}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 transition-all duration-700 ease-in-out"
              style={{
                left: leftExpr,
                zIndex: avatarZ,
              }}
            >
              <div
                className="rounded-full overflow-hidden shadow-sm flex items-center justify-center bg-white"
                style={{
                  width: 28,
                  height: 28,
                  border: `2.5px solid ${racer.ringColor}`,
                }}
              >
                <TeamMascotIcon teamName={racer.mascotName} size={24} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main 12-Card Match Grid (exact MatchGamePage.jsx layout, tile dimensions, font & image rendering) */}
      <main className="flex-1 flex items-center justify-center px-[24px] sm:px-[64px] lg:px-[104px] py-3 sm:py-4 overflow-x-hidden">
        <div
          className={`w-full mx-auto flex flex-wrap justify-center ${
            tiles.length <= 4
              ? 'max-w-[458px]'
              : tiles.length <= 6
                ? 'max-w-[693px]'
                : 'max-w-[928px]'
          } gap-[12px]`}
        >
          {tiles.map((tile) => {
            const isCleared = clearedUids.has(tile.uid);
            const isSelected = selectedUids.includes(tile.uid);
            const isMatched = matchedFlashUids.has(tile.uid);
            const isWrong = wrongFlashUids.has(tile.uid);
            const isFlippedUp = !hiddenCards || isSelected || isMatched || isWrong;

            const tileWidthClass =
              tiles.length <= 4
                ? 'w-[calc((100%-12px)/2)]'
                : tiles.length <= 6
                  ? 'w-[calc((100%-12px)/2)] sm:w-[calc((100%-24px)/3)]'
                  : 'w-[calc((100%-12px)/2)] sm:w-[calc((100%-24px)/3)] lg:w-[calc((100%-36px)/4)]';

            if (isCleared) {
              return (
                <div
                  key={tile.uid}
                  className={`${tileWidthClass} h-[calc((100vh-136px)/3)] min-h-[124px] max-h-[167px] invisible pointer-events-none`}
                />
              );
            }

            const textLen = (tile.text || '').length;
            const textSizeClass =
              textLen > 110
                ? 'text-[17px] leading-[24px]'
                : textLen > 65
                  ? 'text-[20px] leading-[28px]'
                  : 'text-[24px] leading-[33.6px]';

            const hasImage = Boolean(tile.imageUrl);
            const hasText = Boolean(tile.text && tile.text.trim());
            const isImageOnly = hasImage && !hasText;
            const isImageWithText = hasImage && hasText;

            let overlayTintClass = '';
            if (isMatched) {
              overlayTintClass = 'bg-[#E8F9F1]/45 dark:bg-[#133A2E]/50';
            } else if (isWrong) {
              overlayTintClass = 'bg-[#FFF3F0]/45 dark:bg-[#3F1F1B]/50';
            } else if (isSelected) {
              overlayTintClass = 'bg-[#4255FF]/15 dark:bg-[#4255FF]/25';
            }

            // Memory Mode (Hidden cards ON): smooth 3D Y-axis card flip with MatchGamePage card styling
            if (hiddenCards) {
              return (
                <button
                  key={tile.uid}
                  type="button"
                  onClick={() => handleTileClick(tile)}
                  className={`perspective-1000 ${tileWidthClass} h-[calc((100vh-136px)/3)] min-h-[124px] max-h-[167px] text-left cursor-pointer focus:outline-none ${
                    isMatched ? 'animate-match-correct pointer-events-none' : isWrong ? 'animate-match-shake' : ''
                  }`}
                >
                  <div
                    className={`relative w-full h-full transform-style-3d transition-transform duration-500 ease-out ${
                      isFlippedUp ? 'rotate-y-180' : ''
                    }`}
                  >
                    {/* Front Face: Face-down Sky Blue Memory Card */}
                    <div className="backface-hidden absolute inset-0 rounded-2xl bg-[#8EE0FF] hover:bg-[#7AD9FF] border-2 border-[#5CCBFF] shadow-[0_2px_8px_rgba(14,165,233,0.16)] flex items-center justify-center transition-colors">
                      <MemoryCardBackPattern />
                    </div>

                    {/* Back Face: Revealed Term / Definition */}
                    <div
                      className={`backface-hidden rotate-y-180 absolute inset-0 overflow-hidden rounded-2xl ${
                        isImageOnly ? 'p-0' : 'p-2'
                      } flex flex-col items-center justify-center text-center border-2 transition-colors ${
                        isMatched
                          ? 'bg-[#E8F9F1] dark:bg-[#133A2E] border-[#18AE79] text-[#18AE79] dark:text-[#34D399]'
                          : isWrong
                            ? 'bg-[#FFF3F0] dark:bg-[#3F1F1B] border-[#FF725B] text-[#E04F33] dark:text-[#FF8A75]'
                            : 'bg-[#EEF1FF] dark:bg-[#2B3068] border-[#4255FF] text-[#282E3E] dark:text-white'
                      }`}
                    >
                      {hasImage && (
                        <img
                          src={tile.imageUrl}
                          alt={isImageOnly ? 'Hình ảnh thẻ' : ''}
                          className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none ${
                            isImageWithText ? 'opacity-30' : ''
                          }`}
                        />
                      )}
                      {isImageWithText && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-white/55 dark:bg-[#202140]/65 pointer-events-none"
                        />
                      )}
                      {isImageWithText && overlayTintClass && (
                        <span
                          aria-hidden="true"
                          className={`absolute inset-0 pointer-events-none ${overlayTintClass}`}
                        />
                      )}
                      {hasText && (
                        <span
                          style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                          className={`relative z-10 w-full ${textSizeClass} font-normal tracking-normal text-center line-clamp-4 break-words`}
                        >
                          {tile.text}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            }

            // Normal Mode (Hidden cards OFF): exact MatchGamePage.jsx card styling & typography
            let cardClasses =
              'border-2 border-[#EDEFF4] dark:border-[#2E3856] bg-white dark:bg-[#202140] text-[#282E3E] dark:text-[#D5DBEF] shadow-[0_2px_8px_rgba(40,46,62,0.05)] hover:bg-[#F6F7FB] hover:border-[#D9DDE8] dark:hover:bg-[#2E3856]/60 transition-colors duration-150';

            if (isMatched) {
              cardClasses =
                'bg-[#E8F9F1] dark:bg-[#133A2E] border-2 border-[#18AE79] text-[#18AE79] dark:text-[#34D399] animate-match-correct pointer-events-none';
            } else if (isWrong) {
              cardClasses =
                'bg-[#FFF3F0] dark:bg-[#3F1F1B] border-2 border-[#FF725B] text-[#E04F33] dark:text-[#FF8A75] animate-match-shake';
            } else if (isSelected) {
              cardClasses =
                'bg-[#EEF1FF] dark:bg-[#2B3068] border-2 border-[#4255FF] text-[#282E3E] dark:text-white transition-colors duration-150';
            }

            return (
              <button
                key={tile.uid}
                type="button"
                onClick={() => handleTileClick(tile)}
                className={`${tileWidthClass} relative overflow-hidden h-[calc((100vh-136px)/3)] min-h-[124px] max-h-[167px] rounded-2xl ${
                  isImageOnly ? 'p-0' : 'p-2'
                } flex flex-col items-center justify-center text-center text-[20px] leading-[28px] select-none cursor-pointer focus:outline-none ${cardClasses}`}
              >
                {hasImage && (
                  <img
                    src={tile.imageUrl}
                    alt={isImageOnly ? 'Hình ảnh thẻ' : ''}
                    className={`absolute inset-0 w-full h-full object-cover pointer-events-none select-none ${
                      isImageWithText ? 'opacity-30' : ''
                    }`}
                  />
                )}
                {isImageWithText && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-white/55 dark:bg-[#202140]/65 pointer-events-none"
                  />
                )}
                {isImageWithText && overlayTintClass && (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-0 pointer-events-none ${overlayTintClass}`}
                  />
                )}
                {hasText && (
                  <span
                    style={{ fontFamily: '"Lucida Grande", Arial, sans-serif' }}
                    className={`relative z-10 w-full ${textSizeClass} font-normal tracking-normal text-center line-clamp-4 break-words`}
                  >
                    {tile.text}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
