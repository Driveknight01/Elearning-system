import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Settings, Volume2, VolumeX, X } from 'lucide-react';
import ClassicLiveGameResultsView from './ClassicLiveGameResultsView';
import {
  AsteroidSvg,
  BlastRocketIcon,
  SHIP_SKINS,
  ShipAvatarSvg,
  SquigglyShockwaveSvg,
} from '../games/BlastSpaceAssets';
import liveGameApi from '../../api/liveGameApi';
import { isPlaceholderCardText, parseCardMedia } from '../../utils/cardMediaHelper';
import {
  playBlastCountdownTickSound,
  playBlastHitSound,
  playBlastTimeUpSound,
  playBlastWrongSound,
} from '../../utils/soundEffects';

// 4 corner ship slots with strict 90° inward rotation quadrants (0° = UP, clockwise)
const CORNER_SLOTS = [
  { corner: 'top-right', xPct: 94.5, yPct: 12, badgePos: '-top-1 -right-1', skin: SHIP_SKINS[0], minAngle: 180, maxAngle: 270, defaultAngle: 225 },
  { corner: 'top-left', xPct: 5.5, yPct: 12, badgePos: '-top-1 -left-1', skin: SHIP_SKINS[2], minAngle: 90, maxAngle: 180, defaultAngle: 135 },
  { corner: 'bottom-left', xPct: 5.5, yPct: 87, badgePos: '-bottom-1 -left-1', skin: SHIP_SKINS[1], minAngle: 0, maxAngle: 90, defaultAngle: 45 },
  { corner: 'bottom-right', xPct: 94.5, yPct: 87, badgePos: '-bottom-1 -right-1', skin: SHIP_SKINS[4], minAngle: 270, maxAngle: 360, defaultAngle: 315 },
];

function clampToCornerQuadrant(rawDeg, minAngle, maxAngle) {
  let norm = ((rawDeg % 360) + 360) % 360;
  if (maxAngle === 360 && norm === 0) norm = 360;
  if (norm >= minAngle && norm <= maxAngle) return norm;
  const distToMin = Math.min(Math.abs(norm - minAngle), 360 - Math.abs(norm - minAngle));
  const distToMax = Math.min(Math.abs(norm - maxAngle), 360 - Math.abs(norm - maxAngle));
  return distToMin <= distToMax ? minAngle : maxAngle;
}

function makeRadialDroplets(count, colors, minDist = 36, maxDist = 76) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = minDist + Math.random() * (maxDist - minDist);
    return {
      dx: Math.round(Math.cos(angle) * dist),
      dy: Math.round(Math.sin(angle) * dist),
      size: 5 + Math.round(Math.random() * 5),
      color: colors[i % colors.length],
    };
  });
}

// Deterministic PRNG so every player in the same group spawns asteroids at identical positions & velocities
function createSeededRandom(seedStr) {
  let h = 2166136261 >>> 0;
  const s = String(seedStr || 'blast');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAR_FIELD = Array.from({ length: 46 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 13) % 96) + 2,
  top: ((i * 53 + 7) % 92) + 4,
  size: i % 5 === 0 ? 3 : i % 3 === 0 ? 2.2 : 1.5,
  opacity: 0.35 + ((i * 19) % 55) / 100,
}));

const INTRO_STEPS = [
  { text: 'Chuẩn bị!', duration: 850, isTick: false },
  { text: '3', duration: 680, isTick: true },
  { text: '2', duration: 680, isTick: true },
  { text: '1', duration: 680, isTick: true },
  { text: 'Bắt đầu!', duration: 550, isTick: false },
];

export default function BlastLiveGameView({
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
  latestPlayerQuestion,
  latestScoreEvent,
  onScoreFeedback,
}) {
  const pinCode = room?.pinCode;
  const participants = room?.participants || [];
  const durationSec = Math.max(15, room?.gameDurationSec || 60);
  const speedMultiplier =
    room?.asteroidSpeed === 'FAST' ? 1.55 : room?.asteroidSpeed === 'SLOW' ? 0.62 : 1.0;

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
  const myGroupName = myPlayer?.teamName || latestPlayerQuestion?.teamName || 'Group 1';

  const groupMembers = useMemo(() => {
    const members = participants.filter((p) => (p.teamName || 'Group 1') === myGroupName);
    return [...members]
      .sort((a, b) => (a.participantId || '').localeCompare(b.participantId || ''))
      .slice(0, 4);
  }, [participants, myGroupName]);

  const shipSlotByPid = useMemo(() => {
    const map = {};
    groupMembers.forEach((m, i) => {
      map[m.participantId] = CORNER_SLOTS[i % CORNER_SLOTS.length];
    });
    return map;
  }, [groupMembers]);

  const [currentQuestion, setCurrentQuestion] = useState(latestPlayerQuestion || null);
  const [asteroids, setAsteroids] = useState([]);
  const [shipAngles, setShipAngles] = useState({});
  const [bullets, setBullets] = useState([]);
  const [hitStates, setHitStates] = useState({});
  const [explosions, setExplosions] = useState([]); // correct hit shockwave + sparks + +1
  const [wrongBursts, setWrongBursts] = useState([]); // wrong hit orange ring + droplets + -1
  const [roundLocked, setRoundLocked] = useState(false);
  const [introText, setIntroText] = useState(null);
  const [elapsedPct, setElapsedPct] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(durationSec);
  const [endingGame, setEndingGame] = useState(false);

  const arenaRef = useRef(null);
  const asteroidsRef = useRef([]);
  const currentRoundRef = useRef(currentQuestion?.roundNumber ?? 0);
  currentRoundRef.current = currentQuestion?.roundNumber ?? 0;

  const submittingRef = useRef(false);
  const roundLockedRef = useRef(false);
  const pendingNextQuestionRef = useRef(null);
  const nextQuestionTimerRef = useRef(null);
  const raceFallbackTimerRef = useRef(null);
  const lastBlastedIdxRef = useRef(null);
  const finishedTriggeredRef = useRef(false);
  const lastHandledEventSeqRef = useRef(null);
  const isPlayingRef = useRef(room?.status === 'IN_PROGRESS');
  isPlayingRef.current = room?.status === 'IN_PROGRESS';

  const introTotalMs = INTRO_STEPS.reduce((sum, s) => sum + s.duration, 0);

  // "Chuẩn bị! -> 3 -> 2 -> 1 -> Bắt đầu!" white text countdown
  useEffect(() => {
    if (room?.status !== 'IN_PROGRESS') {
      setIntroText(null);
      return undefined;
    }
    finishedTriggeredRef.current = false;
    const timers = [];
    let offset = 0;

    INTRO_STEPS.forEach((step) => {
      timers.push(
        setTimeout(() => {
          setIntroText(step.text);
          if (step.isTick && !muted) {
            playBlastCountdownTickSound(Number(step.text));
          }
        }, offset)
      );
      offset += step.duration;
    });

    timers.push(setTimeout(() => setIntroText(null), offset));
    return () => timers.forEach((t) => clearTimeout(t));
  }, [room?.status, room?.startedAt, muted]);

  useEffect(() => {
    if (!pinCode || !effectiveParticipantId || room?.status !== 'IN_PROGRESS') return undefined;
    let active = true;
    liveGameApi
      .getCurrentQuestion(pinCode, effectiveParticipantId)
      .then((res) => {
        if (active && res?.data) setCurrentQuestion(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pinCode, effectiveParticipantId, room?.status]);

  // Buffer incoming QUESTION_ASSIGNED so opponent's SCORE_UPDATE bullet + explosion plays BEFORE swapping asteroids
  useEffect(() => {
    if (!latestPlayerQuestion) return;
    const isNextRound =
      currentRoundRef.current > 0 &&
      latestPlayerQuestion.roundNumber !== currentRoundRef.current;

    if (roundLockedRef.current || submittingRef.current) {
      pendingNextQuestionRef.current = latestPlayerQuestion;
      return;
    }

    if (isNextRound) {
      // Wait briefly (140ms) for SCORE_UPDATE from the opponent who won this round
      // so we can render their bullet + explosion on the CURRENT asteroids first!
      pendingNextQuestionRef.current = latestPlayerQuestion;
      if (raceFallbackTimerRef.current) clearTimeout(raceFallbackTimerRef.current);
      raceFallbackTimerRef.current = setTimeout(() => {
        if (!roundLockedRef.current && pendingNextQuestionRef.current) {
          const q = pendingNextQuestionRef.current;
          pendingNextQuestionRef.current = null;
          setCurrentQuestion(q);
        }
      }, 140);
      return;
    }

    setCurrentQuestion(latestPlayerQuestion);
  }, [latestPlayerQuestion]);

  useEffect(() => () => {
    if (nextQuestionTimerRef.current) clearTimeout(nextQuestionTimerRef.current);
    if (raceFallbackTimerRef.current) clearTimeout(raceFallbackTimerRef.current);
  }, []);

  // Spawn shared asteroids on Round 1; on subsequent rounds keep surviving asteroids in place & spawn ONLY 1 replacement
  useEffect(() => {
    const opts = currentQuestion?.options || [];
    if (opts.length === 0) {
      asteroidsRef.current = [];
      setAsteroids([]);
      return;
    }
    roundLockedRef.current = false;
    setRoundLocked(false);
    submittingRef.current = false;
    setHitStates({});

    const roundNum = currentQuestion?.roundNumber || 1;
    const rand = createSeededRandom(`${pinCode || 'room'}-${myGroupName}-${roundNum}`);
    const prevList = asteroidsRef.current;
    const blastedIdx = lastBlastedIdxRef.current;
    lastBlastedIdxRef.current = null;

    const canPreserveSurvivors = prevList.length === opts.length && roundNum > 1;
    const survivors = [];

    if (canPreserveSurvivors) {
      for (let i = 0; i < opts.length; i += 1) {
        const prev = prevList[i];
        const wasBlasted = blastedIdx !== null ? i === blastedIdx : prev?.text !== opts[i];
        if (prev && !wasBlasted && prev.text === opts[i]) {
          survivors[i] = { ...prev };
        }
      }
    }

    // Pick a clean non-overlapping spawn coordinate for any newly created asteroid(s)
    const pickOpenSpot = (fallbackIdx) => {
      const existing = survivors.filter(Boolean);
      for (let attempt = 0; attempt < 16; attempt += 1) {
        const cx = 24 + rand() * 52;
        const cy = 24 + rand() * 50;
        const tooClose = existing.some((s) => Math.hypot(s.x - cx, s.y - cy) < 19);
        if (!tooClose) return { x: cx, y: cy };
      }
      const cols = Math.min(opts.length, 3);
      const col = fallbackIdx % cols;
      const row = Math.floor(fallbackIdx / cols);
      return {
        x: Math.max(20, Math.min(80, 26 + col * (48 / Math.max(1, cols - 1 || 1)) + (rand() - 0.5) * 6)),
        y: Math.max(22, Math.min(78, opts.length <= 3 ? 48 + (rand() - 0.5) * 14 : 30 + row * 38 + (rand() - 0.5) * 6)),
      };
    };

    const isPromptDef = room?.promptSide === 'DEFINITION';
    const optImages = Array.isArray(currentQuestion?.optionImageUrls)
      ? currentQuestion.optionImageUrls
      : [];
    const nextAsteroids = opts.map((text, idx) => {
      const rawImg = optImages[idx] || '';
      const media = rawImg
        ? parseCardMedia({
            term: isPromptDef ? text : '_',
            definition: isPromptDef ? '_' : text,
            imageUrl: rawImg,
          })
        : null;
      const asteroidImageUrl = isPromptDef
        ? media?.termImageUrl || null
        : media?.defImageUrl || null;
      if (survivors[idx]) {
        return { ...survivors[idx], imageUrl: asteroidImageUrl };
      }
      const spot = canPreserveSurvivors
        ? pickOpenSpot(idx)
        : (() => {
            const cols = Math.min(opts.length, 3);
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            return {
              x: Math.max(20, Math.min(80, 26 + col * (48 / Math.max(1, cols - 1 || 1)) + (rand() - 0.5) * 6)),
              y: Math.max(22, Math.min(78, opts.length <= 3 ? 48 + (rand() - 0.5) * 14 : 30 + row * 38 + (rand() - 0.5) * 6)),
            };
          })();
      const angle = rand() * Math.PI * 2;
      const speed = (0.085 + rand() * 0.045) * speedMultiplier;
      const created = {
        idx,
        spawnKey: `r${roundNum}-${idx}`,
        isFreshSpawn: canPreserveSurvivors,
        text,
        imageUrl: asteroidImageUrl,
        x: spot.x,
        y: spot.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
      };
      survivors[idx] = created;
      return created;
    });

    asteroidsRef.current = nextAsteroids;
    setAsteroids(nextAsteroids);
  }, [currentQuestion?.roundNumber, currentQuestion?.prompt, speedMultiplier, pinCode, myGroupName]);

  // Pixel-accurate elastic asteroid-to-asteroid & corner-ship collision physics (matching BlastGamePage.jsx)
  useEffect(() => {
    if (room?.status !== 'IN_PROGRESS') return undefined;
    let rafId = null;
    let lastTime = performance.now();

    const step = (now) => {
      const dt = Math.min(40, now - lastTime) / 16.67;
      lastTime = now;

      const list = asteroidsRef.current;
      const rect = arenaRef.current?.getBoundingClientRect();
      const W = rect?.width || 1100;
      const H = rect?.height || 540;
      const astRadiusPx = W < 640 ? 57 : 67;
      const minDistPx = astRadiusPx * 2;
      const padXPct = (astRadiusPx / W) * 100;
      const padYPct = ((astRadiusPx + 4) / H) * 100;

      if (list.length > 0 && !introText) {
        // 1. Integrate positions & wall bounces
        for (let i = 0; i < list.length; i += 1) {
          const a = list[i];
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          if (a.x < padXPct) { a.x = padXPct; a.vx = Math.abs(a.vx); }
          else if (a.x > 100 - padXPct) { a.x = 100 - padXPct; a.vx = -Math.abs(a.vx); }
          if (a.y < padYPct) { a.y = padYPct; a.vy = Math.abs(a.vy); }
          else if (a.y > 100 - padYPct) { a.y = 100 - padYPct; a.vy = -Math.abs(a.vy); }
        }

        // 2. True pixel-accurate elastic asteroid-to-asteroid collisions (separate overlap + exchange normal velocity)
        for (let i = 0; i < list.length; i += 1) {
          for (let j = i + 1; j < list.length; j += 1) {
            const a = list[i];
            const b = list[j];
            const dxPx = ((b.x - a.x) / 100) * W;
            const dyPx = ((b.y - a.y) / 100) * H;
            const distPx = Math.hypot(dxPx, dyPx);

            if (distPx > 0.01 && distPx < minDistPx) {
              const nx = dxPx / distPx;
              const ny = dyPx / distPx;
              const overlapPx = (minDistPx - distPx) * 0.5;

              a.x -= ((nx * overlapPx) / W) * 100;
              a.y -= ((ny * overlapPx) / H) * 100;
              b.x += ((nx * overlapPx) / W) * 100;
              b.y += ((ny * overlapPx) / H) * 100;

              // Velocity exchange in pixel space along collision normal
              const dvxPx = ((b.vx - a.vx) / 100) * W;
              const dvyPx = ((b.vy - a.vy) / 100) * H;
              const relVel = dvxPx * nx + dvyPx * ny;
              if (relVel < 0) {
                const impulse = relVel;
                a.vx += ((impulse * nx) / W) * 100;
                a.vy += ((impulse * ny) / H) * 100;
                b.vx -= ((impulse * nx) / W) * 100;
                b.vy -= ((impulse * ny) / H) * 100;
              }
            }
          }
        }

        // 3. Keep asteroids bouncing cleanly off the 4 corner spaceship zones (matching BlastGamePage tightness)
        const shipR = W < 640 ? 38 : 44;
        const shipExclusionPx = astRadiusPx + shipR - 2;
        for (let i = 0; i < list.length; i += 1) {
          const a = list[i];
          for (let c = 0; c < CORNER_SLOTS.length; c += 1) {
            const slot = CORNER_SLOTS[c];
            const dxPx = ((a.x - slot.xPct) / 100) * W;
            const dyPx = ((a.y - slot.yPct) / 100) * H;
            const distPx = Math.hypot(dxPx, dyPx);
            if (distPx > 0.01 && distPx < shipExclusionPx) {
              const nx = dxPx / distPx;
              const ny = dyPx / distPx;
              const pushPx = shipExclusionPx - distPx + 1;
              a.x += ((nx * pushPx) / W) * 100;
              a.y += ((ny * pushPx) / H) * 100;
              const vDotN = ((a.vx / 100) * W) * nx + ((a.vy / 100) * H) * ny;
              if (vDotN < 0) {
                a.vx -= ((2 * vDotN * nx) / W) * 100;
                a.vy -= ((2 * vDotN * ny) / H) * 100;
              }
            }
          }
        }

        setAsteroids(list.map((item) => ({ ...item })));
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [room?.status, introText]);

  // Synchronized left-to-right timer bar (turns bright red at <= 5s)
  useEffect(() => {
    if (room?.status !== 'IN_PROGRESS') return undefined;
    const baseStartMs = room?.startedAt ? new Date(room.startedAt).getTime() : Date.now();
    const effectiveStartMs = baseStartMs + introTotalMs;
    const totalMs = durationSec * 1000;

    const tick = () => {
      const elapsed = Math.max(0, Date.now() - effectiveStartMs);
      const remaining = Math.max(0, totalMs - elapsed);
      setElapsedPct(Math.min(100, (elapsed / totalMs) * 100));
      setSecondsLeft(Math.ceil(remaining / 1000));

      if (remaining <= 0 && !finishedTriggeredRef.current) {
        finishedTriggeredRef.current = true;
        if (!muted) playBlastTimeUpSound();
        if (isHost && pinCode) liveGameApi.finishRoom(pinCode).catch(() => {});
      }
    };

    tick();
    const interval = setInterval(tick, 100);
    return () => clearInterval(interval);
  }, [room?.status, room?.startedAt, durationSec, introTotalMs, isHost, pinCode, muted]);

  // Slower teardrop bullet projectile from corner ship nose, homing onto the live moving asteroid
  const fireCornerBullet = (shooterPid, targetOptionIdx, fallbackX, fallbackY, onImpact) => {
    const slot = shipSlotByPid[shooterPid];
    if (!slot) {
      onImpact?.({ impactX: fallbackX, impactY: fallbackY });
      return;
    }

    const rect = arenaRef.current?.getBoundingClientRect();
    const W = rect?.width || 1100;
    const H = rect?.height || 540;
    const shipPxX = (slot.xPct / 100) * W;
    const shipPxY = (slot.yPct / 100) * H;

    const getLiveTarget = () => {
      const live = asteroidsRef.current.find((a) => a.idx === targetOptionIdx);
      return live ? { x: live.x, y: live.y } : { x: fallbackX, y: fallbackY };
    };

    const initialTarget = getLiveTarget();
    const initDxPx = (initialTarget.x / 100) * W - shipPxX;
    const initDyPx = (initialTarget.y / 100) * H - shipPxY;
    const initRawDeg = (Math.atan2(initDyPx, initDxPx) * 180) / Math.PI + 90;
    const clampedDeg = clampToCornerQuadrant(initRawDeg, slot.minAngle, slot.maxAngle);
    setShipAngles((prev) => ({ ...prev, [shooterPid]: clampedDeg }));

    const initLen = Math.hypot(initDxPx, initDyPx) || 1;
    const ux = initDxPx / initLen;
    const uy = initDyPx / initLen;
    const noseDist = 36;
    const startX = ((shipPxX + ux * noseDist) / W) * 100;
    const startY = ((shipPxY + uy * noseDist) / H) * 100;

    const durationMs = Math.max(460, Math.min(720, (initLen / 650) * 1000));
    const bulletId = `${Date.now()}-${Math.random()}`;
    const isMine = shooterPid === effectiveParticipantId;
    const startTime = performance.now();

    const animateBullet = (now) => {
      if (!isPlayingRef.current) {
        setBullets((prev) => prev.filter((b) => b.id !== bulletId));
        return;
      }
      const liveTarget = getLiveTarget();
      const t = Math.max(0, Math.min(1, (now - startTime) / durationMs));
      const curX = startX + (liveTarget.x - startX) * t;
      const curY = startY + (liveTarget.y - startY) * t;
      const curDxPx = ((liveTarget.x - startX) / 100) * W;
      const curDyPx = ((liveTarget.y - startY) / 100) * H;
      const angleDeg = (Math.atan2(curDyPx, curDxPx) * 180) / Math.PI + 90;

      setBullets((prev) => [
        ...prev.filter((b) => b.id !== bulletId),
        { id: bulletId, x: curX, y: curY, angleDeg, isMine },
      ]);

      if (t < 1) {
        window.requestAnimationFrame(animateBullet);
      } else {
        setBullets((prev) => prev.filter((b) => b.id !== bulletId));
        onImpact?.({ impactX: liveTarget.x, impactY: liveTarget.y });
      }
    };

    window.requestAnimationFrame(animateBullet);
  };

  // Exact BlastGamePage.jsx hit effects (slightly slower for Blast Live): Correct (SquigglyShockwave + 10 sparks + +1) & Wrong (Orange ring + 6 droplets + -1)
  const showImpactVisuals = (optionIndex, targetX, targetY, isCorrect) => {
    const id = `${Date.now()}-${Math.random()}`;
    if (isCorrect) {
      lastBlastedIdxRef.current = optionIndex;
    }
    setHitStates((prev) => ({ ...prev, [optionIndex]: isCorrect ? 'correct' : 'wrong' }));
    if (!isCorrect) {
      setTimeout(() => {
        setHitStates((prev) => {
          const next = { ...prev };
          if (next[optionIndex] === 'wrong') delete next[optionIndex];
          return next;
        });
      }, 760);
    }

    if (isCorrect) {
      const sparks = makeRadialDroplets(10, ['#4ADE80', '#38BDF8'], 42, 76);
      setExplosions((prev) => [...prev, { id, x: targetX, y: targetY, sparks, points: 1 }]);
      setTimeout(() => setExplosions((prev) => prev.filter((e) => e.id !== id)), 1200);
    } else {
      const droplets = makeRadialDroplets(6, ['#FF725B', '#FB923C', '#FDBA74'], 24, 46);
      setWrongBursts((prev) => [...prev, { id, x: targetX, y: targetY, droplets, penalty: 1 }]);
      setTimeout(() => setWrongBursts((prev) => prev.filter((b) => b.id !== id)), 950);
    }
  };

  // Safely unlock round & advance to next question after slower explosion plays visibly (720ms)
  const flushNextRound = (fallbackQuestion = null) => {
    if (nextQuestionTimerRef.current) clearTimeout(nextQuestionTimerRef.current);
    nextQuestionTimerRef.current = setTimeout(() => {
      const nextQ = pendingNextQuestionRef.current || fallbackQuestion;
      pendingNextQuestionRef.current = null;
      roundLockedRef.current = false;
      setRoundLocked(false);
      submittingRef.current = false;
      if (nextQ && nextQ.roundNumber !== currentRoundRef.current) {
        setCurrentQuestion(nextQ);
      }
    }, 720);
  };

  // Real-time opponent bullet & hit sync (all players see opponent's bullet + exact green/orange hit VFX)
  useEffect(() => {
    if (!latestScoreEvent) return;
    const seq = latestScoreEvent._seq || `${latestScoreEvent.participantId}-${latestScoreEvent.answeredCount}`;
    if (lastHandledEventSeqRef.current === seq) return;
    lastHandledEventSeqRef.current = seq;

    const isSameGroup = !latestScoreEvent.teamName || latestScoreEvent.teamName === myGroupName;
    const isOtherPlayer =
      latestScoreEvent.participantId &&
      latestScoreEvent.participantId !== effectiveParticipantId;

    if (isSameGroup && isOtherPlayer) {
      const isCorrect = Boolean(latestScoreEvent.correct);
      if (isCorrect) {
        if (raceFallbackTimerRef.current) {
          clearTimeout(raceFallbackTimerRef.current);
          raceFallbackTimerRef.current = null;
        }
        roundLockedRef.current = true;
        setRoundLocked(true);
        if (latestScoreEvent.nextQuestion) {
          pendingNextQuestionRef.current = latestScoreEvent.nextQuestion;
        }
      }

      let target = null;
      if (typeof latestScoreEvent.selectedOptionIndex === 'number') {
        target = asteroidsRef.current.find((a) => a.idx === latestScoreEvent.selectedOptionIndex) || null;
      }
      if (!target && latestScoreEvent.selectedAnswer) {
        const normAns = String(latestScoreEvent.selectedAnswer).trim().toLowerCase();
        target =
          asteroidsRef.current.find(
            (a) => String(a.text || '').trim().toLowerCase() === normAns
          ) || null;
      }

      if (target) {
        const optIdx = target.idx;
        fireCornerBullet(
          latestScoreEvent.participantId,
          optIdx,
          target.x,
          target.y,
          ({ impactX, impactY }) => {
            showImpactVisuals(optIdx, impactX, impactY, isCorrect);
            if (!muted && room?.playerAudio !== false) {
              if (isCorrect) playBlastHitSound();
              else playBlastWrongSound();
            }
            if (isCorrect) flushNextRound(latestScoreEvent.nextQuestion || null);
          }
        );
      } else if (isCorrect) {
        flushNextRound(latestScoreEvent.nextQuestion || null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestScoreEvent, myGroupName, effectiveParticipantId, muted, room?.playerAudio]);

  // Aim current user's corner ship clamped strictly to its 90° inward quadrant
  const handleArenaMouseMove = (e) => {
    if (!arenaRef.current || !effectiveParticipantId) return;
    const mySlot = shipSlotByPid[effectiveParticipantId];
    if (!mySlot) return;
    const rect = arenaRef.current.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 100;
    const my = ((e.clientY - rect.top) / rect.height) * 100;
    const rawDeg = (Math.atan2(my - mySlot.yPct, mx - mySlot.xPct) * 180) / Math.PI + 90;
    const clampedDeg = clampToCornerQuadrant(rawDeg, mySlot.minAngle, mySlot.maxAngle);
    setShipAngles((prev) => ({ ...prev, [effectiveParticipantId]: clampedDeg }));
  };

  const handleBlastAsteroid = (asteroid) => {
    if (
      introText ||
      submittingRef.current ||
      roundLockedRef.current ||
      !currentQuestion ||
      !pinCode ||
      room?.status !== 'IN_PROGRESS'
    ) {
      return;
    }

    submittingRef.current = true;
    const roundAtShot = currentQuestion.roundNumber;

    let apiResult = null;
    let apiFailed = false;
    const settledPromise = liveGameApi
      .submitAnswer(pinCode, {
        participantId: effectiveParticipantId,
        roundNumber: roundAtShot,
        selectedOptionIndex: asteroid.idx,
        selectedAnswer: asteroid.text,
        responseTimeMs: 1200,
      })
      .then((res) => {
        apiResult = res?.data || null;
        if (apiResult) {
          onScoreFeedback?.(apiResult);
        }
        if (apiResult?.correct) {
          roundLockedRef.current = true;
          setRoundLocked(true);
          if (apiResult.nextQuestion) {
            pendingNextQuestionRef.current = apiResult.nextQuestion;
          }
        }
      })
      .catch((err) => {
        console.error('[BlastLive] submitAnswer failed:', err?.response?.data || err);
        apiFailed = true;
      });

    fireCornerBullet(effectiveParticipantId, asteroid.idx, asteroid.x, asteroid.y, async ({ impactX, impactY }) => {
      try {
        await settledPromise;
        if (apiResult) {
          const isCorrect = Boolean(apiResult.correct);
          showImpactVisuals(asteroid.idx, impactX, impactY, isCorrect);
          if (!muted) {
            if (isCorrect) playBlastHitSound();
            else playBlastWrongSound();
          }
          if (isCorrect) {
            flushNextRound(apiResult.nextQuestion);
            return;
          }
        } else if (apiFailed) {
          // Stale round (opponent shot first) -> refresh latest question & unlock
          const r = await liveGameApi.getCurrentQuestion(pinCode, effectiveParticipantId).catch(() => null);
          if (r?.data) {
            setCurrentQuestion(r.data);
          }
        }
      } finally {
        if (!roundLockedRef.current) {
          submittingRef.current = false;
        }
      }
    });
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

  if (room?.status === 'FINISHED') {
    return (
      <ClassicLiveGameResultsView
        room={room}
        myParticipantId={effectiveParticipantId}
        myTeamName={myGroupName}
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
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#05061B]">
      {/* Top White Header */}
      <header className="h-[60px] px-5 sm:px-7 grid grid-cols-3 items-center shrink-0 bg-white dark:bg-[#0A082D] z-20">
        <div className="flex items-center">
          <button type="button" onClick={onRequestQuit} aria-label="Elearn Blast Live" className="cursor-pointer">
            <BlastRocketIcon className="w-6 h-6 shrink-0" />
          </button>
        </div>

        <div className="text-center truncate px-2">
          <h1 className="text-[17px] sm:text-[18px] font-bold text-[#282E3E] dark:text-white truncate">
            {room?.setTitle || 'Blast Live'}
          </h1>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            {muted ? <VolumeX className="w-[19px] h-[19px]" strokeWidth={2.2} /> : <Volume2 className="w-[19px] h-[19px]" strokeWidth={2.2} />}
          </button>

          {isHost && (
            <>
              <button
                type="button"
                onClick={onOpenOptions}
                aria-label="Cài đặt"
                className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
              >
                <Settings className="w-[19px] h-[19px]" strokeWidth={2.2} />
              </button>
              <button
                type="button"
                disabled={endingGame}
                onClick={handleEndGameClick}
                className="h-10 px-4 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] text-[#454F6B] dark:text-[#D9DDE8] text-[13.5px] font-bold transition cursor-pointer disabled:opacity-60"
              >
                {endingGame ? 'Đang kết thúc...' : 'Kết thúc'}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onRequestQuit}
            aria-label="Thoát trò chơi"
            className="w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            <X className="w-[20px] h-[20px]" strokeWidth={2.3} />
          </button>
        </div>
      </header>

      {/* Deep Space Arena */}
      <main className="flex-1 bg-[radial-gradient(ellipse_at_20%_25%,rgba(67,56,202,0.34),transparent_52%),radial-gradient(ellipse_at_82%_75%,rgba(124,58,237,0.28),transparent_55%),radial-gradient(ellipse_at_50%_50%,rgba(15,23,66,0.92),#05061B)] text-white flex flex-col relative select-none overflow-hidden">
        {/* Prompt Band + 6px Left-to-Right Countdown Bar (turns bright red at <= 5s) */}
        <div className="relative bg-transparent px-6 sm:px-10 py-4 text-center z-20 shrink-0">
          {!introText && (() => {
            const isPromptDef = room?.promptSide === 'DEFINITION';
            const rawPrompt = currentQuestion?.prompt || '';
            const promptMedia = currentQuestion?.imageUrl
              ? parseCardMedia({
                  term: isPromptDef ? '_' : rawPrompt,
                  definition: isPromptDef ? rawPrompt : '_',
                  imageUrl: currentQuestion.imageUrl,
                })
              : null;
            const promptImg = isPromptDef
              ? promptMedia?.defImageUrl || null
              : promptMedia?.termImageUrl || null;
            const showPromptText = promptImg ? !isPlaceholderCardText(rawPrompt) : true;
            return (
              <div className="flex items-center justify-center gap-4 min-h-[36px]">
                {showPromptText && (
                  <h2 className="text-[22px] sm:text-[28px] font-bold text-white tracking-tight drop-shadow-[0_0_14px_rgba(255,255,255,0.45)] line-clamp-2">
                    {rawPrompt || 'Đang tải câu hỏi...'}
                  </h2>
                )}
                {promptImg && (
                  <img
                    src={promptImg}
                    alt=""
                    decoding="async"
                    draggable={false}
                    className="w-[92px] h-[64px] rounded-[10px] object-cover border-2 border-white/25 shadow-[0_6px_16px_rgba(10,8,45,0.5)] shrink-0 select-none"
                  />
                )}
              </div>
            );
          })()}
          {introText && <div className="min-h-[36px]" />}
          <div className="absolute bottom-0 inset-x-0 h-[6px] bg-white/15">
            <div
              className={`h-full transition-all duration-100 ease-linear ${
                secondsLeft <= 5
                  ? 'bg-[#EF4444] shadow-[0_0_12px_rgba(239,68,68,0.95)]'
                  : 'bg-[#A5B4FC]'
              }`}
              style={{ width: `${Math.max(0, Math.min(100, elapsedPct))}%` }}
            />
          </div>
        </div>

        {/* Interactive Space Playfield */}
        <div
          ref={arenaRef}
          onMouseMove={handleArenaMouseMove}
          className="flex-1 relative overflow-hidden bg-transparent cursor-crosshair"
        >
          {/* Deep Space Nebula Arcs, Glow Orbs & Starfield */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -left-28 top-10 w-[520px] h-[520px] rounded-full border-[44px] border-indigo-400/[0.04]" />
            <div className="absolute right-10 -bottom-24 w-[460px] h-[460px] rounded-full border-[48px] border-purple-400/[0.04]" />
            <div className="absolute left-[14%] top-[18%] w-40 h-40 rounded-full bg-indigo-500/10 blur-3xl" />
            <div className="absolute right-[16%] top-[28%] w-52 h-52 rounded-full bg-fuchsia-500/10 blur-3xl" />
            <div className="absolute left-[48%] bottom-[12%] w-64 h-36 rounded-full bg-cyan-500/10 blur-3xl" />
            {STAR_FIELD.map((s, idx) => (
              <span
                key={s.id}
                className={`absolute rounded-full ${
                  idx % 5 === 0
                    ? 'bg-cyan-200 shadow-[0_0_6px_rgba(165,243,252,0.9)]'
                    : idx % 3 === 0
                      ? 'bg-white shadow-[0_0_4px_rgba(255,255,255,0.8)]'
                      : 'bg-indigo-300'
                }`}
                style={{
                  left: `${s.left}%`,
                  top: `${s.top}%`,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  opacity: s.opacity,
                }}
              />
            ))}
          </div>

          {/* Centered Countdown Seconds */}
          <div className="relative z-10 pt-2 text-center pointer-events-none">
            <span
              className={`text-[15px] font-bold tabular-nums ${
                secondsLeft <= 5 ? 'text-[#EF4444] animate-pulse' : 'text-[#7A82B8]'
              }`}
            >
              {secondsLeft}
            </span>
          </div>

          {/* Flying Pure-White Glowing Teardrop Bullets */}
          {bullets.map((b) => (
            <div
              key={b.id}
              style={{
                left: `${b.x}%`,
                top: `${b.y}%`,
                transform: `translate(-50%, -50%) rotate(${b.angleDeg}deg)`,
              }}
              className="pointer-events-none absolute z-30"
            >
              <svg
                viewBox="0 0 28 42"
                fill="none"
                className="w-7 h-11 drop-shadow-[0_0_12px_rgba(255,255,255,0.98)]"
                aria-hidden="true"
              >
                <path
                  d="M14 2 C21 12 24 22 20.5 34 C18.5 40 9.5 40 7.5 34 C4 22 7 12 14 2 Z"
                  fill={b.isMine ? '#86EFAC' : '#7DD3FC'}
                  opacity="0.58"
                />
                <path
                  d="M14 5 C19 13 21 21 18.2 30 C16.6 35 11.4 35 9.8 30 C7 21 9 13 14 5 Z"
                  fill="#FFFFFF"
                />
              </svg>
            </div>
          ))}

          {/* Floating Asteroids */}
          {!introText &&
            asteroids.map((a) => {
              const status = hitStates[a.idx] || 'idle';
              const isDisabled = room?.status !== 'IN_PROGRESS' || roundLocked || Boolean(hitStates[a.idx]);
              const stableKey = a.spawnKey || `r1-${a.idx}`;
              return (
                <div
                  key={stableKey}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  style={{ left: `${a.x}%`, top: `${a.y}%` }}
                >
                  <button
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleBlastAsteroid(a)}
                    className={`relative w-[136px] h-[136px] sm:w-[152px] sm:h-[152px] flex items-center justify-center select-none ${
                      status === 'correct'
                        ? 'scale-[1.12] opacity-0 transition-all duration-500 pointer-events-none'
                        : status === 'wrong'
                        ? 'live-input-shake'
                        : isDisabled
                        ? 'pointer-events-none'
                        : 'hover:scale-105 active:scale-95 transition-transform duration-150 cursor-crosshair'
                    }`}
                  >
                    <AsteroidSvg status={status} uid={`live-${stableKey}`} />
                    {(() => {
                      const showAstText = Boolean(
                        a.text && a.text.trim() && (!a.imageUrl || !isPlaceholderCardText(a.text))
                      );
                      return (
                        <>
                          {a.imageUrl && (
                            <div
                              className="pointer-events-none absolute inset-[11.5%] rounded-full overflow-hidden z-[5] shadow-[0_7px_16px_rgba(8,6,36,0.72),0_2px_5px_rgba(8,6,36,0.55),0_0_0_2.5px_rgba(255,255,255,0.42)]"
                            >
                              <img
                                src={a.imageUrl}
                                alt=""
                                decoding="async"
                                draggable={false}
                                className={`w-full h-full object-cover select-none ${
                                  showAstText ? 'opacity-55' : 'opacity-100'
                                }`}
                              />
                              {showAstText && (
                                <div className="absolute inset-0 bg-[#16124A]/45" />
                              )}
                              {/* Convex 3D dome sheen & bevel rim overlay */}
                              <div
                                className="absolute inset-0 rounded-full"
                                style={{
                                  background:
                                    'radial-gradient(circle at 32% 24%, rgba(255,255,255,0.34) 0%, rgba(255,255,255,0.10) 34%, rgba(255,255,255,0) 60%, rgba(12,10,48,0.42) 100%)',
                                  boxShadow:
                                    'inset 0 2.5px 5px rgba(255,255,255,0.48), inset 0 -6px 12px rgba(10,8,45,0.46)',
                                }}
                              />
                            </div>
                          )}
                          {showAstText && (
                            <span className="relative z-10 px-4 text-center text-[14px] sm:text-[15px] font-bold text-white leading-snug line-clamp-4 drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
                              {a.text}
                            </span>
                          )}
                        </>
                      );
                    })()}
                  </button>
                </div>
              );
            })}

          {/* Correct Hit Explosions (slower SquigglyShockwave + 10 Spark Droplets + +1) */}
          {explosions.map((exp) => (
            <div
              key={exp.id}
              style={{ left: `${exp.x}%`, top: `${exp.y}%` }}
              className="pointer-events-none absolute z-30"
            >
              <div className="animate-blast-live-shockwave absolute left-0 top-0">
                <SquigglyShockwaveSvg />
              </div>
              {exp.sparks.map((s, idx) => (
                <span
                  key={idx}
                  className="animate-blast-live-droplet absolute left-0 top-0 rounded-full"
                  style={{
                    width: `${s.size}px`,
                    height: `${s.size}px`,
                    backgroundColor: s.color,
                    boxShadow: `0 0 10px ${s.color}`,
                    '--dx': `${s.dx}px`,
                    '--dy': `${s.dy}px`,
                  }}
                />
              ))}
              <div className="animate-blast-live-score absolute left-0 top-0 text-[24px] sm:text-[28px] font-extrabold text-[#4ADE80] drop-shadow-[0_2px_10px_rgba(34,197,94,0.75)] whitespace-nowrap">
                +{exp.points}
              </div>
            </div>
          ))}

          {/* Wrong Hit Bursts (slower Orange Impact Ring + 6 Coral Droplets + -1) */}
          {wrongBursts.map((burst) => (
            <div
              key={burst.id}
              style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
              className="pointer-events-none absolute z-30"
            >
              <span className="animate-blast-live-shockwave absolute left-0 top-0 w-24 h-24 rounded-full border-[4px] border-[#FF725B] shadow-[0_0_20px_rgba(255,114,91,0.95)]" />
              {burst.droplets.map((d, i) => (
                <span
                  key={i}
                  className="animate-blast-live-droplet absolute left-0 top-0 rounded-full bg-[#FF725B] shadow-[0_0_10px_rgba(255,114,91,0.95)]"
                  style={{
                    width: `${d.size}px`,
                    height: `${d.size}px`,
                    '--dx': `${d.dx}px`,
                    '--dy': `${d.dy}px`,
                  }}
                />
              ))}
              <div className="animate-blast-live-score absolute left-0 top-0 text-[22px] sm:text-[26px] font-extrabold text-[#FF725B] drop-shadow-[0_2px_10px_rgba(255,114,91,0.9)] whitespace-nowrap">
                -{burst.penalty}
              </div>
            </div>
          ))}

          {/* Up to 4 Corner Spaceships: Silhouette Contour Glow on own ship (NO circle), Score Pill at Corner (NO name label) */}
          {groupMembers.map((member, idx) => {
            const slot = CORNER_SLOTS[idx % CORNER_SLOTS.length];
            const isMe = member.participantId === effectiveParticipantId;
            const angle = shipAngles[member.participantId] ?? slot.defaultAngle;
            const rawScore = member.score ?? 0;
            const scoreLabel = rawScore >= 0 && rawScore < 10 ? `0${rawScore}` : String(rawScore);

            return (
              <div
                key={member.participantId}
                className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none select-none"
                style={{ left: `${slot.xPct}%`, top: `${slot.yPct}%` }}
              >
                <div className="relative w-[86px] h-[86px] sm:w-[96px] sm:h-[96px] flex items-center justify-center">
                  {/* Thin crisp green silhouette contour wrapping every edge & corner of own starfighter */}
                  <div
                    className="transition-transform duration-75"
                    style={{
                      transform: `rotate(${angle}deg)`,
                      filter: isMe
                        ? 'drop-shadow(1.5px 0 0 #22C55E) drop-shadow(-1.5px 0 0 #22C55E) drop-shadow(0 1.5px 0 #22C55E) drop-shadow(0 -1.5px 0 #22C55E) drop-shadow(0 0 4px rgba(74,222,128,0.65))'
                        : `drop-shadow(0 0 4px ${slot.skin.glow}55)`,
                    }}
                  >
                    <ShipAvatarSvg skin={slot.skin} className="w-[78px] h-[78px] sm:w-[88px] sm:h-[88px]" />
                  </div>

                  {/* Score Pill anchored right at the outer corner */}
                  <span
                    className={`absolute ${slot.badgePos} min-w-[36px] h-[26px] px-2 rounded-full text-[13px] font-extrabold tabular-nums inline-flex items-center justify-center shadow-md ${
                      isMe
                        ? 'bg-[#FFF07C] border-2 border-[#1A1D4D] text-[#1A1D4D]'
                        : 'bg-[#2B32A8] border-2 border-[#0A092D] text-white'
                    }`}
                  >
                    {scoreLabel}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Crisp White "Chuẩn bị! -> 3 -> 2 -> 1 -> Bắt đầu!" Intro Countdown */}
          {introText && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-40">
              <div key={introText} className="animate-blast-level text-center px-8 py-3">
                <span className="text-[44px] sm:text-[62px] font-black text-white drop-shadow-[0_0_24px_rgba(255,255,255,0.7)] tracking-tight">
                  {introText}
                </span>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
