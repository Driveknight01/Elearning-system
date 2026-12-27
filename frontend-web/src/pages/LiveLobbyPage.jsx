import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  LayoutGrid,
  Link2,
  Play,
  Plus,
  Settings,
  Shuffle,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import LiveBarsIcon from '../components/live/LiveBarsIcon';
import modeMatchIcon from '../assets/modes/mode-match.png';
import modeBlastIcon from '../assets/modes/mode-blast.png';
import switchBlastIcon from '../assets/live/switch-blast-icon.png';
import switchMatchIcon from '../assets/live/switch-match-icon.png';
import dropdownSwitchGameIcon from '../assets/live/dropdown-switch-game.png';
import dropdownViewGridIcon from '../assets/live/dropdown-view-grid.png';
import TeamMascotIcon, { getTeamThemeColor } from '../components/live/TeamMascotIcon';
import ClassicLiveGameView from '../components/live/ClassicLiveGameView';
import BlastLiveGameView from '../components/live/BlastLiveGameView';
import BlastLiveOptionsModal, {
  DEFAULT_BLAST_LIVE_OPTIONS,
} from '../components/live/BlastLiveOptionsModal';
import MatchLiveGameView, { MatchLiveIcon } from '../components/live/MatchLiveGameView';
import MatchLiveOptionsModal, {
  DEFAULT_MATCH_LIVE_OPTIONS,
} from '../components/live/MatchLiveOptionsModal';
import UserAvatar from '../components/common/UserAvatar';
import liveGameApi, {
  formatPinDisplay,
  loadLiveSession,
  saveLiveSession,
} from '../api/liveGameApi';
import createLiveStompClient from '../utils/liveStompClient';
import liveSoundEngine from '../utils/liveSoundEngine';
import { unlockAudio } from '../utils/soundEffects';
import { useAuthStore } from '../store/useAuthStore';
import flashcardApi from '../api/flashcardApi';

const TEAM_CARD_COLORS = [
  '#008BB9', // Quizlet Teal Blue
  '#FF725E', // Coral Red
  '#FF9F43', // Warm Orange
  '#7C3AED', // Violet
  '#10B981', // Emerald
  '#E11D48', // Rose
];

function getTeamCardColor(index) {
  return TEAM_CARD_COLORS[index % TEAM_CARD_COLORS.length];
}

function getTeamColor(index) {
  return getTeamThemeColor(index);
}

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
 * Quizlet-style broadcast radar icon emitting continuous waves outward from center dot.
 */
function PulsingRadarIcon({ className = 'w-[30px] h-[30px]' }) {
  return (
    <svg viewBox="0 0 28 24" fill="none" className={className} aria-hidden="true">
      <circle cx="14" cy="12" r="2.6" fill="currentColor" />
      <g className="live-radar-inner" style={{ transformOrigin: '14px 12px' }}>
        <path
          d="M9.7 8.4a5.3 5.3 0 0 0 0 7.2M18.3 8.4a5.3 5.3 0 0 1 0 7.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>
      <g className="live-radar-outer" style={{ transformOrigin: '14px 12px' }}>
        <path
          d="M6.2 5.4a9.6 9.6 0 0 0 0 13.2M21.8 5.4a9.6 9.6 0 0 1 0 13.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

function BlastRocketIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      {/* Exhaust flame */}
      <path
        d="M8.8 23.2c-1.8.4-3.3 1.7-3.8 3.6 1.9-.5 3.2-2 3.6-3.8l.2.2z"
        fill="#38BDF8"
      />
      <path
        d="M10.4 21.6c-1.1.3-2 1.1-2.4 2.3 1.2-.4 2-1.3 2.3-2.4l.1.1z"
        fill="#7CE8FF"
      />
      {/* Left & bottom sleek rocket fins */}
      <path
        d="M11.6 11.4 6.2 12.6c-.8.2-1.2 1.1-.7 1.8l3.3 4.1 2.8-7.1z"
        fill="#6D7EFF"
      />
      <path
        d="M20.6 20.4 19.4 25.8c-.2.8-1.1 1.2-1.8.7l-4.1-3.3 7.1-2.8z"
        fill="#6D7EFF"
      />
      {/* Plump curved rocket fuselage */}
      <path
        d="M27.6 4.4c-5.4-.3-11.2 2.1-15.6 6.5l-3.4 3.4c-.5.5-.5 1.3 0 1.8l7.3 7.3c.5.5 1.3.5 1.8 0l3.4-3.4c4.4-4.4 6.8-10.2 6.5-15.6z"
        fill="#4255FF"
      />
      {/* Subtle nose highlight */}
      <path
        d="M27.6 4.4c-2.6-.1-5.4.5-8 1.9l6.1 6.1c1.4-2.6 2-5.4 1.9-8z"
        fill="#2F3FE0"
      />
      {/* Bright sky-cyan circular window */}
      <circle cx="19.2" cy="12.8" r="3.4" fill="#9AE8FF" />
      <circle cx="19.2" cy="12.8" r="2.1" fill="#E0F7FF" />
      {/* Tail collar */}
      <path
        d="M8.8 17.5 14.5 23.2c-.8.8-2.1.8-2.9 0l-2.8-2.8c-.8-.8-.8-2.1 0-2.9z"
        fill="#2D3AE0"
      />
    </svg>
  );
}

export default function LiveLobbyPage() {
  const { id, shareToken, pinCode: routePinCode } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user, accessToken } = useAuthStore();

  const queryToken = searchParams.get('token') || undefined;
  const isHostRoute = Boolean(id || shareToken);
  const isBlastRoute = location.pathname.endsWith('/live/blast');
  const isMatchRoute = location.pathname.endsWith('/live/match');

  const [room, setRoom] = useState(location.state?.initialRoom || null);
  const [myParticipantId, setMyParticipantId] = useState(location.state?.participantId || null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [pinHidden, setPinHidden] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(65);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [viewAsGrid, setViewAsGrid] = useState(false);
  const [chooseSetOpen, setChooseSetOpen] = useState(false);
  const [switchGameOpen, setSwitchGameOpen] = useState(false);
  const [switchingGame, setSwitchingGame] = useState(false);
  const [quitConfirmOpen, setQuitConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [toast, setToast] = useState(null);
  const [latestPlayerQuestion, setLatestPlayerQuestion] = useState(null);
  const [latestScoreEvent, setLatestScoreEvent] = useState(null);
  const optionsMenuRef = useRef(null);

  // Configurable Live options (Host) — defaults to MATCH_RACE_1V1 on /live/match, BLAST_LIVE on /live/blast, TEAM_LIVE on /live/classic
  const [liveOptions, setLiveOptions] = useState({
    gameMode: isMatchRoute ? 'MATCH_RACE_1V1' : isBlastRoute ? 'BLAST_LIVE' : 'TEAM_LIVE',
    mascotTheme: 'ANIMALS',
    resetOnWrong: true, // false = Fast mode ON
    promptSide: isBlastRoute ? DEFAULT_BLAST_LIVE_OPTIONS.promptSide : 'TERM', // 'TERM' | 'DEFINITION'
    numberOfWinners: DEFAULT_MATCH_LIVE_OPTIONS.numberOfWinners,
    targetCorrectCount: 12,
    asteroidSpeed: DEFAULT_BLAST_LIVE_OPTIONS.asteroidSpeed,
    numberOfAnswers: DEFAULT_BLAST_LIVE_OPTIONS.numberOfAnswers,
    gameDurationSec: DEFAULT_BLAST_LIVE_OPTIONS.gameDurationSec,
    playerAudio: isMatchRoute ? DEFAULT_MATCH_LIVE_OPTIONS.playerAudio : DEFAULT_BLAST_LIVE_OPTIONS.playerAudio,
    hiddenCards: DEFAULT_MATCH_LIVE_OPTIONS.hiddenCards,
    numberOfRounds: DEFAULT_MATCH_LIVE_OPTIONS.numberOfRounds,
  });

  const isBlastLive = room?.gameMode === 'BLAST_LIVE' || (!room && isBlastRoute);
  const isMatchLive = room?.gameMode === 'MATCH_RACE_1V1' || (!room && isMatchRoute);

  const stompRef = useRef(null);
  const resolvedSetIdRef = useRef(id ? Number(id) : null);

  const showToast = useCallback((msg) => {
    setToast(msg);
  }, []);

  // Keep liveOptions synced with server room state so Options modal & Play Again always match
  useEffect(() => {
    if (!room) return;
    setLiveOptions((prev) => ({
      ...prev,
      gameMode: room.gameMode || prev.gameMode,
      mascotTheme: room.mascotTheme || prev.mascotTheme,
      promptSide: room.promptSide || prev.promptSide,
      resetOnWrong: typeof room.resetOnWrong === 'boolean' ? room.resetOnWrong : prev.resetOnWrong,
      targetCorrectCount: room.targetCorrectCount || prev.targetCorrectCount,
      asteroidSpeed: room.asteroidSpeed || prev.asteroidSpeed,
      numberOfAnswers: room.numberOfAnswers || prev.numberOfAnswers,
      gameDurationSec: room.gameDurationSec || prev.gameDurationSec,
      playerAudio: typeof room.playerAudio === 'boolean' ? room.playerAudio : prev.playerAudio,
      hiddenCards: typeof room.hiddenCards === 'boolean' ? room.hiddenCards : prev.hiddenCards,
      numberOfRounds: room.numberOfRounds || prev.numberOfRounds,
      numberOfWinners: room.numberOfWinners || prev.numberOfWinners,
    }));
  }, [
    room?.gameMode,
    room?.mascotTheme,
    room?.promptSide,
    room?.resetOnWrong,
    room?.targetCorrectCount,
    room?.asteroidSpeed,
    room?.numberOfAnswers,
    room?.gameDurationSec,
    room?.playerAudio,
    room?.hiddenCards,
    room?.numberOfRounds,
    room?.numberOfWinners,
  ]);

  useEffect(() => {
    liveSoundEngine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    liveSoundEngine.setMuted(muted);
  }, [muted]);

  // Unlock both Web Audio engines on first user gesture so BGM & SFX play reliably
  useEffect(() => {
    const handleUnlock = () => {
      unlockAudio();
      liveSoundEngine.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Play chill waiting-room music in lobby (WAITING), upbeat groove in gameplay (IN_PROGRESS), silent in Results
  useEffect(() => {
    if (muted) {
      liveSoundEngine.stopBgm();
      return;
    }
    if (room?.status === 'WAITING') {
      liveSoundEngine.startLobbyBgm();
    } else if (room?.status === 'IN_PROGRESS') {
      liveSoundEngine.startBgm();
    } else {
      liveSoundEngine.stopBgm();
    }
  }, [room?.status, muted]);

  useEffect(() => {
    return () => {
      liveSoundEngine.stopBgm();
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!optionsMenuOpen) return undefined;
    const onDocMouseDown = (e) => {
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target)) {
        setOptionsMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOptionsMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [optionsMenuOpen]);

  const createAndJoinHostRoom = useCallback(
    async (opts, overrideSetId = null) => {
      if (!isAuthenticated) {
        navigate('/login', { state: { from: location } });
        return;
      }

      setLoading(true);
      setErrorMsg('');
      try {
        let targetSetId = overrideSetId || resolvedSetIdRef.current;
        if (!targetSetId && shareToken) {
          const setRes = await flashcardApi.getSetByShareToken(shareToken);
          targetSetId = setRes?.data?.id;
        }
        if (!targetSetId) {
          throw new Error('Không xác định được học phần để tạo phòng.');
        }
        resolvedSetIdRef.current = targetSetId;

        const createRes = await liveGameApi.createRoom({
          setId: targetSetId,
          gameMode: opts.gameMode,
          promptSide: opts.promptSide,
          targetCorrectCount: opts.targetCorrectCount,
          resetOnWrong: opts.resetOnWrong,
          mascotTheme: opts.mascotTheme,
          asteroidSpeed: opts.asteroidSpeed,
          numberOfAnswers: opts.numberOfAnswers,
          gameDurationSec: opts.gameDurationSec,
          playerAudio: opts.playerAudio,
          hiddenCards: opts.hiddenCards,
          numberOfRounds: opts.gameMode === 'MATCH_RACE_1V1' ? opts.numberOfRounds : undefined,
          numberOfWinners: opts.gameMode === 'MATCH_RACE_1V1' ? opts.numberOfWinners : undefined,
          pairCount: opts.gameMode === 'MATCH_RACE_1V1' ? 6 : undefined,
          maxPlayers: opts.gameMode === 'MATCH_RACE_1V1' ? 50 : undefined,
          shareToken: overrideSetId ? undefined : queryToken || shareToken,
        });

        const createdRoom = createRes?.data;
        if (!createdRoom?.pinCode) {
          throw new Error('Không thể khởi tạo phòng chơi Live.');
        }

        const hostName = user?.username || user?.fullName || 'Chủ phòng';
        const joinRes = await liveGameApi.joinRoom(createdRoom.pinCode, { nickname: hostName });
        const joined = joinRes?.data;

        setRoom(joined?.room || createdRoom);
        setMyParticipantId(joined?.participantId || null);
        setInviteCopied(false);

        saveLiveSession({
          pinCode: createdRoom.pinCode,
          participantId: joined?.participantId || null,
          nickname: joined?.nickname || hostName,
          isHost: true,
        });
      } catch (err) {
        setErrorMsg(
          err?.response?.data?.message ||
            err?.message ||
            'Không thể tạo phòng chơi Live. Hãy đảm bảo học phần có ít nhất 4 thẻ.'
        );
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, navigate, location, shareToken, queryToken, user?.username, user?.fullName]
  );

  // Initial load: either create host room or fetch existing room for joined player.
  // If host reloads the browser while in the waiting room, return them to the Live Game Select page.
  useEffect(() => {
    const navEntry =
      typeof performance !== 'undefined' && performance.getEntriesByType
        ? performance.getEntriesByType('navigation')[0]
        : null;
    const isPageReload =
      navEntry?.type === 'reload' && !location.state?.fromSelect;

    if (isHostRoute) {
      if (isPageReload) {
        const backToSelect = shareToken
          ? `/sets/share/${encodeURIComponent(shareToken)}/live`
          : `/sets/${id}/live`;
        navigate(queryToken ? `${backToSelect}?token=${encodeURIComponent(queryToken)}` : backToSelect, {
          replace: true,
        });
        return;
      }
      createAndJoinHostRoom(liveOptions);
      return;
    }

    if (routePinCode) {
      let active = true;
      setLoading(true);
      const saved = loadLiveSession();
      if (!myParticipantId && saved?.pinCode === routePinCode && saved?.participantId) {
        setMyParticipantId(saved.participantId);
      }
      liveGameApi
        .getRoomState(routePinCode)
        .then((res) => {
          if (!active || !res?.data) return;
          const roomData = res.data;
          const reloadedAsHost =
            isPageReload &&
            roomData.status === 'WAITING' &&
            (saved?.isHost || (user?.id && roomData.hostUserId === user.id));
          if (reloadedAsHost && roomData.setId) {
            navigate(`/sets/${roomData.setId}/live`, { replace: true });
            return;
          }
          setRoom(roomData);
        })
        .catch((err) => {
          if (active) {
            setErrorMsg(err?.response?.data?.message || 'Không tìm thấy phòng chơi.');
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHostRoute, routePinCode]);

  // Connect STOMP WebSocket whenever room.pinCode is ready
  const activePinCode = room?.pinCode || routePinCode;

  useEffect(() => {
    if (!activePinCode) return undefined;

    const conn = createLiveStompClient({
      pinCode: activePinCode,
      participantId: myParticipantId,
      accessToken,
      onRoomEvent: (event) => {
        if (!event) return;
        if (
          event.type === 'PLAYER_JOINED' ||
          event.type === 'PLAYER_LEFT' ||
          event.type === 'ROOM_UPDATED' ||
          event.type === 'TEAMS_SHUFFLED'
        ) {
          if (event.type === 'PLAYER_JOINED') {
            liveSoundEngine.playPlayerJoined();
          } else if (event.type === 'PLAYER_LEFT') {
            liveSoundEngine.playPlayerLeft();
          }
          if (event.payload) {
            setRoom(event.payload);
            if (event.payload.status === 'WAITING') {
              setLatestPlayerQuestion(null);
              setLatestScoreEvent(null);
            }
          }
        } else if (event.type === 'SCORE_UPDATE' || event.type === 'PROGRESS_UPDATE') {
          if (event.payload) {
            setLatestScoreEvent({ ...event.payload, _seq: Date.now() + Math.random() });
            setRoom((prev) =>
              prev
                ? {
                    ...prev,
                    participants: event.payload.leaderboard || prev.participants,
                    teamStandings:
                      event.payload.teamStandings?.length > 0
                        ? event.payload.teamStandings
                        : prev.teamStandings,
                  }
                : prev
            );
          }
        } else if (event.type === 'GAME_START') {
          if (event.payload) {
            setRoom(event.payload);
          }
          liveSoundEngine.playGameStart();
          showToast('Trận đấu đã bắt đầu!');
        } else if (event.type === 'GAME_OVER') {
          if (event.payload) {
            setRoom(event.payload);
          }
        } else if (event.type === 'ROOM_ERROR' && event.payload?.message) {
          showToast(event.payload.message);
        }
      },
      onPlayerEvent: (event) => {
        if (event?.type === 'QUESTION_ASSIGNED' && event.payload) {
          setLatestPlayerQuestion({ ...event.payload, _seq: Date.now() + Math.random() });
        }
      },
    });

    stompRef.current = conn;
    return () => {
      conn.disconnect();
      stompRef.current = null;
    };
  }, [activePinCode, myParticipantId, accessToken, showToast]);

  const isHost = useMemo(() => {
    if (isHostRoute) return true;
    return Boolean(user?.id && room?.hostId && Number(user.id) === Number(room.hostId));
  }, [isHostRoute, user?.id, room?.hostId]);

  const participants = room?.participants || [];
  const teamStandings = room?.teamStandings || [];
  const playerCount = participants.length;
  const minPlayersRequired = room?.gameMode === 'TEAM_LIVE' ? 3 : 2;
  const isGroupBasedMode = room?.gameMode === 'TEAM_LIVE' || room?.gameMode === 'BLAST_LIVE';
  const isTeamFormationStage =
    isGroupBasedMode && Boolean(room?.teamLobbyOpen) && room?.status === 'WAITING';
  const allPlayersAssigned =
    playerCount >= minPlayersRequired &&
    participants.every((p) => Boolean(p.teamName));
  const canCreateOrStart = isHost && room?.status === 'WAITING' && (
    isTeamFormationStage ? allPlayersAssigned : playerCount >= minPlayersRequired
  );
  const myPlayer = useMemo(
    () => participants.find((p) => p.participantId === myParticipantId) || null,
    [participants, myParticipantId]
  );

  const inviteLink = useMemo(() => {
    if (!activePinCode) return '';
    return `${window.location.origin}/live/join/${activePinCode}`;
  }, [activePinCode]);

  const qrCodeUrl = useMemo(() => {
    if (!inviteLink) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=6&data=${encodeURIComponent(
      inviteLink
    )}`;
  }, [inviteLink]);

  const handleCopyInvite = async () => {
    if (!inviteLink) return;
    setInviteCopied(true);
    try {
      await navigator.clipboard.writeText(inviteLink);
      showToast('Đã sao chép liên kết mời bạn bè!');
    } catch {
      showToast(`Mã phòng: ${activePinCode}`);
    }
  };

  const handleKickPlayer = (targetParticipantId) => {
    if (!isHost || !targetParticipantId) return;
    stompRef.current?.sendLeave(targetParticipantId);
  };

  const handleShuffleTeams = async () => {
    if (!isHost || !activePinCode) return;
    setShuffling(true);
    try {
      const res = await liveGameApi.shuffleTeams(activePinCode);
      if (res?.data) setRoom(res.data);
      showToast('Đã xáo đội ngẫu nhiên!');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Cần tối thiểu 3 người chơi để chia đội.');
    } finally {
      setShuffling(false);
    }
  };

  const handleSetTeamMode = async (mode) => {
    if (!isHost || !activePinCode) return;
    setShuffling(true);
    try {
      const res = await liveGameApi.setTeamMode(activePinCode, mode);
      if (res?.data) setRoom(res.data);
      showToast(mode === 'CUSTOM' ? 'Đã mở chế độ tự chọn đội!' : 'Đã chia đội ngẫu nhiên!');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Cần tối thiểu 3 người chơi để chia đội.');
    } finally {
      setShuffling(false);
    }
  };

  const handleSelectTeam = async (teamName) => {
    if (!activePinCode || !myParticipantId) return;
    try {
      const res = await liveGameApi.selectTeam(activePinCode, myParticipantId, teamName);
      if (res?.data) setRoom(res.data);
    } catch (err) {
      showToast(err?.response?.data?.message || 'Không thể chọn đội này.');
    }
  };

  const handlePrimaryHostAction = async () => {
    if (!canCreateOrStart || !activePinCode) return;

    // Step 1 for TEAM_LIVE & BLAST_LIVE: "Tạo trò chơi" opens team/group formation lobby
    if ((room?.gameMode === 'TEAM_LIVE' || room?.gameMode === 'BLAST_LIVE') && !room?.teamLobbyOpen) {
      setShuffling(true);
      try {
        const res = await liveGameApi.shuffleTeams(activePinCode);
        if (res?.data) setRoom(res.data);
      } catch (err) {
        showToast(
          err?.response?.data?.message ||
            (room?.gameMode === 'BLAST_LIVE'
              ? 'Cần tối thiểu 2 người chơi để ghép nhóm.'
              : 'Cần tối thiểu 3 người chơi để ghép đội.')
        );
      } finally {
        setShuffling(false);
      }
      return;
    }

    // Step 2 (or direct start for CLASSIC_LIVE): launch the match!
    setStarting(true);
    try {
      const res = await liveGameApi.startRoom(activePinCode);
      if (res?.data) setRoom(res.data);
      showToast('Trận đấu Classic Live đã bắt đầu!');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Không thể bắt đầu trận đấu.');
    } finally {
      setStarting(false);
    }
  };

  const handleApplyOptions = async (nextOpts, nextVolume) => {
    const mergedOpts = { ...liveOptions, ...nextOpts };
    setLiveOptions(mergedOpts);
    if (typeof nextVolume === 'number') {
      setVolume(nextVolume);
      setMuted(nextVolume === 0);
    }
    setOptionsOpen(false);
    if (isHost && activePinCode) {
      try {
        const res = await liveGameApi.updateRoomOptions(activePinCode, {
          gameMode: mergedOpts.gameMode,
          promptSide: mergedOpts.promptSide,
          targetCorrectCount: mergedOpts.targetCorrectCount,
          resetOnWrong: mergedOpts.resetOnWrong,
          mascotTheme: mergedOpts.mascotTheme,
          asteroidSpeed: mergedOpts.asteroidSpeed,
          numberOfAnswers: mergedOpts.numberOfAnswers,
          gameDurationSec: mergedOpts.gameDurationSec,
          playerAudio: mergedOpts.playerAudio,
          hiddenCards: mergedOpts.hiddenCards,
          numberOfRounds: mergedOpts.numberOfRounds,
          numberOfWinners: mergedOpts.numberOfWinners,
        });
        if (res?.data) {
          setRoom(res.data);
        }
        showToast('Đã lưu tùy chọn trò chơi.');
      } catch (err) {
        showToast(err?.response?.data?.message || 'Không thể cập nhật tùy chọn trò chơi.');
      }
    }
  };

  const handleSwitchSet = async (selectedSet) => {
    if (!selectedSet?.id) return;
    setChooseSetOpen(false);
    if (isHost && activePinCode) {
      try {
        const res = await liveGameApi.updateRoomOptions(activePinCode, {
          setId: selectedSet.id,
        });
        if (res?.data) {
          setRoom(res.data);
          resolvedSetIdRef.current = selectedSet.id;
        }
        showToast(`Đã chuyển sang học phần "${selectedSet.title}".`);
      } catch (err) {
        showToast(err?.response?.data?.message || 'Không thể đổi học phần cho phòng chơi.');
      }
      return;
    }
    await createAndJoinHostRoom(liveOptions, selectedSet.id);
    showToast(`Đã chuyển sang học phần "${selectedSet.title}".`);
  };

  const handleConfirmQuit = () => {
    setQuitConfirmOpen(false);
    const goBack = () => {
      if (room?.setId && isHost) {
        navigate(`/sets/${room.setId}`);
      } else if (!isHost) {
        navigate('/live/join');
      } else {
        navigate(-1);
      }
    };
    if (myParticipantId && !isHost) {
      stompRef.current?.sendLeave(myParticipantId);
      setTimeout(goBack, 120);
      return;
    }
    goBack();
  };

  const handleClose = () => {
    if (loading || errorMsg) {
      handleConfirmQuit();
      return;
    }
    setQuitConfirmOpen(true);
  };

  const handleReturnAllToLobby = async () => {
    if (!isHost || !activePinCode) return;
    try {
      const res = await liveGameApi.resetRoom(activePinCode);
      setLatestPlayerQuestion(null);
      setLatestScoreEvent(null);
      if (res?.data) {
        // Guarantee teamLobbyOpen is false so Host returns to Room Lobby first,
        // clicks "Tạo trò chơi" to form teams, and clicks a 2nd time ("Bắt đầu trò chơi") to start!
        setRoom({
          ...res.data,
          status: 'WAITING',
          teamLobbyOpen: false,
          teamStandings: [],
        });
      }
      showToast('Đã đưa cả phòng quay lại sảnh chờ.');
    } catch (err) {
      showToast(err?.response?.data?.message || 'Không thể quay lại sảnh chờ.');
    }
  };

  const handleEndGame = handleReturnAllToLobby;
  const handlePlayAgain = handleReturnAllToLobby;

  const handleNewActivity = () => {
    if (room?.setId) {
      navigate(`/sets/${room.setId}/live`);
    } else if (shareToken) {
      navigate(`/sets/share/${shareToken}/live`);
    } else {
      navigate(-1);
    }
  };

  const formattedPin = activePinCode ? formatPinDisplay(activePinCode) : '• • • - • • •';
  const displayedPin = pinHidden ? '* * * _ * * *' : formattedPin;

  // Render active Gameplay or Game Over view when room transitions out of WAITING
  if (!loading && !errorMsg && room && (room.status === 'IN_PROGRESS' || room.status === 'FINISHED')) {
    const ActiveGameComponent = isMatchLive
      ? MatchLiveGameView
      : isBlastLive
      ? BlastLiveGameView
      : ClassicLiveGameView;
    return (
      <>
        <ActiveGameComponent
          room={room}
          myParticipantId={myParticipantId}
          currentUserId={user?.id}
          isHost={isHost}
          userAvatarUrl={user?.avatarUrl}
          muted={muted}
          onToggleMute={() => setMuted((prev) => !prev)}
          onOpenOptions={() => setOptionsOpen(true)}
          onOpenChooseSet={() => setChooseSetOpen(true)}
          onRequestQuit={handleClose}
          onEndGame={handleEndGame}
          onPlayAgain={handlePlayAgain}
          onNewActivity={handleNewActivity}
          latestPlayerQuestion={latestPlayerQuestion}
          latestScoreEvent={latestScoreEvent}
          onScoreFeedback={(feedback) => {
            if (!feedback) return;
            setRoom((prev) =>
              prev
                ? {
                    ...prev,
                    participants: feedback.leaderboard || prev.participants,
                    teamStandings:
                      feedback.teamStandings?.length > 0
                        ? feedback.teamStandings
                        : prev.teamStandings,
                  }
                : prev
            );
          }}
        />

        {chooseSetOpen && isHost && (
          <ChooseSetModal
            currentSetId={room?.setId}
            minCardsRequired={isBlastLive || isMatchLive ? 6 : 12}
            onClose={() => setChooseSetOpen(false)}
            onSelectSet={async (selectedSet) => {
              await handleSwitchSet(selectedSet);
              await handleReturnAllToLobby();
            }}
          />
        )}

        {optionsOpen && isHost &&
          (isMatchLive ? (
            <MatchLiveOptionsModal
              initialOptions={liveOptions}
              initialVolume={muted ? 0 : volume}
              onClose={() => setOptionsOpen(false)}
              onApply={handleApplyOptions}
            />
          ) : isBlastLive ? (
            <BlastLiveOptionsModal
              initialOptions={liveOptions}
              initialVolume={muted ? 0 : volume}
              onClose={() => setOptionsOpen(false)}
              onApply={handleApplyOptions}
            />
          ) : (
            <LiveOptionsModal
              initialOptions={liveOptions}
              initialVolume={muted ? 0 : volume}
              onClose={() => setOptionsOpen(false)}
              onApply={handleApplyOptions}
            />
          ))}

        {quitConfirmOpen && (
          <LiveQuitConfirmModal
            onCancel={() => setQuitConfirmOpen(false)}
            onConfirm={handleConfirmQuit}
          />
        )}

        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
            {toast}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-[#0A082D] flex flex-col">
      {/* Header */}
      <header className="h-[68px] px-5 sm:px-7 border-b border-[#EDEFF4] dark:border-[#2E3856] grid grid-cols-3 items-center shrink-0 bg-white dark:bg-[#0A082D]">
        <div className="flex items-center">
          <button
            type="button"
            onClick={handleClose}
            aria-label={isMatchLive ? 'Elearn Match Live' : isBlastLive ? 'Elearn Blast Live' : 'Elearn Live'}
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            {isMatchLive ? (
              <img src={modeMatchIcon} alt="Match Live" className="w-6 h-6 object-contain shrink-0" />
            ) : isBlastLive ? (
              <img src={modeBlastIcon} alt="Blast Live" className="w-6 h-6 object-contain shrink-0" />
            ) : (
              <LiveBarsIcon className="w-6 h-6 shrink-0" />
            )}
          </button>
        </div>

        <div className="text-center truncate px-2">
          <h1 className="text-[17px] sm:text-[18px] font-bold text-[#282E3E] dark:text-white truncate">
            {room?.setTitle || 'Elearn Live'}
          </h1>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setMuted((prev) => !prev)}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="w-11 h-11 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-[21px] h-[21px]" strokeWidth={2.35} />
            ) : (
              <Volume2 className="w-[21px] h-[21px]" strokeWidth={2.35} />
            )}
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => setOptionsOpen(true)}
              aria-label="Cài đặt phòng chơi"
              className="w-11 h-11 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
            >
              <Settings className="w-[21px] h-[21px]" strokeWidth={2.35} />
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="Thoát sảnh chờ"
            className="w-11 h-11 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#202140] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#454F6B] dark:text-[#D9DDE8] transition cursor-pointer"
          >
            <X className="w-[22px] h-[22px]" strokeWidth={2.35} />
          </button>
        </div>
      </header>

      {/* Main Lobby Content — shifted up 2px more (pt-[25px]) */}
      <main className="flex-1 flex flex-col items-center px-5 sm:px-8 pt-[25px] pb-28">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20">
            <div className="w-10 h-10 rounded-full border-4 border-[#ECEFFF] border-t-[#4255FF] animate-spin" />
            <p className="mt-4 text-[15px] font-semibold text-[#586380] dark:text-[#A8B1D1]">
              Đang khởi tạo sảnh chờ trực tiếp...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="max-w-md w-full mt-16 p-7 rounded-2xl border border-[#EDEFF4] dark:border-[#2E3856] text-center">
            <p className="text-[16px] font-bold text-[#D93025]">{errorMsg}</p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-5 px-6 py-2.5 rounded-full bg-[#4255FF] hover:bg-[#3142E6] text-white text-sm font-bold cursor-pointer"
            >
              Quay lại
            </button>
          </div>
        ) : !isHost && isTeamFormationStage ? (
          /* PLAYER TEAM SELECTION / ASSIGNED TEAM SCREEN (Screenshots 5 & 6) */
          <PlayerTeamLobbyView
            room={room}
            myPlayer={myPlayer}
            participants={participants}
            teamStandings={teamStandings}
            userAvatarUrl={user?.avatarUrl}
            onSelectTeam={handleSelectTeam}
          />
        ) : (
          <div className="w-full max-w-[980px] mx-auto">
            {/* Top Banner: PIN Card + Invite Button (Left) & QR Code Box (Right) */}
            <div className="flex flex-col sm:flex-row items-stretch gap-5">
              <div className="flex-1 flex flex-col gap-[20px] min-w-0">
                {/* Ice-blue PIN box — shortened 3px from bottom edge */}
                <div className="rounded-[24px] bg-[#EAF8FF] dark:bg-[#162347] px-7 pt-[20px] pb-[17px] sm:pt-[24px] sm:pb-[21px] flex items-center gap-6">
                  {isMatchLive ? (
                    <img src={modeMatchIcon} alt="Match Live" className="w-[54px] h-[54px] object-contain shrink-0" />
                  ) : isBlastLive ? (
                    <img src={modeBlastIcon} alt="Blast Live" className="w-[56px] h-[56px] object-contain shrink-0" />
                  ) : (
                    <LiveBarsIcon className="w-[54px] h-[54px] shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-3.5 flex-wrap">
                      <span className="text-[28px] sm:text-[34px] font-extrabold tracking-[0.08em] text-[#282E3E] dark:text-white leading-none">
                        {displayedPin}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPinHidden((prev) => !prev)}
                        aria-label={pinHidden ? 'Hiện mã PIN' : 'Ẩn mã PIN'}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                          pinHidden
                            ? 'bg-[#ECEFFF] border border-[#8E9BFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-[#8E9BFF]'
                            : 'bg-white/80 hover:bg-white dark:bg-[#2E3856] text-[#586380] dark:text-[#D9DDE8]'
                        }`}
                      >
                        {pinHidden ? (
                          <EyeOff className="w-4 h-4" strokeWidth={2.2} />
                        ) : (
                          <Eye className="w-4 h-4" strokeWidth={2.2} />
                        )}
                      </button>
                    </div>
                    <p className="mt-2.5 text-[14px] font-bold text-[#282E3E]/85 dark:text-[#C4CBE0]">
                      {isMatchLive
                        ? 'Match • Elearn Live'
                        : isBlastLive
                        ? 'Blast • Elearn Live'
                        : 'Elearn Live'}
                    </p>
                  </div>
                </div>

                {/* Invite friends pill button — solid blue until clicked, then soft lavender */}
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className={`w-full h-[52px] rounded-full font-bold text-[15px] inline-flex items-center justify-center gap-2 transition cursor-pointer ${
                    inviteCopied
                      ? 'bg-[#ECEFFF] hover:bg-[#E0E5FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#4255FF] dark:text-[#8E9BFF]'
                      : 'bg-[#4255FF] hover:bg-[#3142E6] text-white'
                  }`}
                >
                  <Link2 className="w-[18px] h-[18px]" strokeWidth={2.2} />
                  <span>Mời bạn bè</span>
                </button>
              </div>

              {/* QR Code Square Card */}
              <div
                className={`w-[184px] h-[184px] sm:w-[192px] sm:h-[192px] mx-auto sm:mx-0 rounded-[12px] bg-white p-3 flex items-center justify-center shrink-0 overflow-hidden transition ${
                  pinHidden
                    ? 'border border-transparent'
                    : 'border border-[#EDEFF4] dark:border-[#2E3856]'
                }`}
              >
                {qrCodeUrl && (
                  <img
                    src={qrCodeUrl}
                    alt={`Mã QR phòng ${activePinCode}`}
                    className={`w-full h-full object-contain rounded-[4px] transition-all duration-300 ${
                      pinHidden ? 'blur-[10px] scale-95 opacity-85 select-none pointer-events-none' : ''
                    }`}
                  />
                )}
              </div>
            </div>

            {/* Status row + Host action pills */}
            <div className="mt-[42px] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 pl-4">
                <PulsingRadarIcon className="w-[30px] h-[26px] text-[#586380] dark:text-[#9AA3BE] shrink-0" />
                <span className="text-[18px] font-bold text-[#282E3E] dark:text-white">
                  {isTeamFormationStage
                    ? isBlastLive
                      ? 'Gặp gỡ các nhóm của bạn'
                      : 'Gặp gỡ các đội của bạn'
                    : playerCount < minPlayersRequired
                    ? `Đang chờ ${minPlayersRequired} người chơi tham gia...`
                    : `${playerCount} người chơi đã tham gia`}
                </span>
              </div>

              {isHost && (
                <div className="flex items-center gap-2.5">
                  {isTeamFormationStage ? (
                    !isBlastLive && (
                      <button
                        type="button"
                        disabled={shuffling}
                        onClick={() =>
                          handleSetTeamMode(
                            room?.teamAssignmentMode === 'CUSTOM' ? 'RANDOM' : 'CUSTOM'
                          )
                        }
                        className="h-[38px] px-4 rounded-full bg-[#ECEFFF] hover:bg-[#E0E5FF] dark:bg-[#202140] text-[#4255FF] dark:text-[#8E9BFF] text-[13.5px] font-bold inline-flex items-center gap-2 transition cursor-pointer"
                      >
                        {room?.teamAssignmentMode === 'CUSTOM' ? (
                          <>
                            <Shuffle className="w-4 h-4" />
                            <span>Đội ngẫu nhiên</span>
                          </>
                        ) : (
                          <>
                            <Users className="w-4 h-4" />
                            <span>Đội tùy chỉnh</span>
                          </>
                        )}
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => setChooseSetOpen(true)}
                      className="h-[38px] px-4 rounded-full bg-[#ECEFFF] hover:bg-[#E0E5FF] dark:bg-[#202140] text-[#4255FF] dark:text-[#8E9BFF] text-[13.5px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Chọn học phần</span>
                    </button>
                  )}

                  {/* Options dropdown popover — sidebar gray text & larger crisp icons */}
                  <div ref={optionsMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setOptionsMenuOpen((prev) => !prev)}
                      className={`h-[38px] px-4 rounded-full text-[13.5px] font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                        optionsMenuOpen
                          ? 'bg-[#DCE2FF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
                          : 'bg-[#ECEFFF] hover:bg-[#E0E5FF] dark:bg-[#202140] text-[#4255FF] dark:text-[#8E9BFF]'
                      }`}
                    >
                      <span>Tùy chọn</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-150 ${
                          optionsMenuOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {optionsMenuOpen && (
                      <div className="absolute right-0 mt-2.5 w-[231px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.14)] py-2 z-30">
                        {!isTeamFormationStage ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOptionsMenuOpen(false);
                                setSwitchGameOpen(true);
                              }}
                              className="font-hurme w-full pl-[21px] pr-4 py-2.5 text-left text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3.5 transition cursor-pointer"
                            >
                              <img
                                src={dropdownSwitchGameIcon}
                                alt=""
                                className="w-[20px] h-[20px] object-contain shrink-0"
                              />
                              <span>Chuyển trò chơi</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setViewAsGrid((prev) => !prev);
                                setOptionsMenuOpen(false);
                              }}
                              className="font-hurme w-full pl-[21px] pr-4 py-2.5 text-left text-[14px] font-semibold leading-[20px] text-[#586380] dark:text-[#A8B1D1] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3.5 transition cursor-pointer"
                            >
                              <img
                                src={dropdownViewGridIcon}
                                alt=""
                                className="w-[20px] h-[20px] object-contain shrink-0"
                              />
                              <span>{viewAsGrid ? 'Xem dạng danh sách' : 'Xem dạng lưới'}</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOptionsMenuOpen(false);
                                handleShuffleTeams();
                              }}
                              className="w-full px-4 py-2.5 text-left text-[14.5px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3.5 transition cursor-pointer"
                            >
                              <Shuffle className="w-[20px] h-[20px] shrink-0" strokeWidth={2} />
                              <span>{isBlastLive ? 'Xáo lại nhóm' : 'Xáo lại đội'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setViewAsGrid((prev) => !prev);
                                setOptionsMenuOpen(false);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[14.5px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3.5 transition cursor-pointer"
                            >
                              <UserIcon className="w-[20px] h-[20px] shrink-0" strokeWidth={2} />
                              <span>{viewAsGrid ? 'Xem dạng danh sách' : 'Xem dạng lưới'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setOptionsMenuOpen(false);
                                handleReturnAllToLobby();
                              }}
                              className="w-full px-4 py-2.5 text-left text-[14.5px] font-semibold text-[#586380] hover:text-[#282E3E] dark:text-[#A8B1D1] dark:hover:text-white hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856] flex items-center gap-3.5 transition cursor-pointer"
                            >
                              <PulsingRadarIcon className="w-[20px] h-[20px] shrink-0" />
                              <span>Quay lại sảnh chờ</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Host Team Cards (Screenshots 3 & 4) OR Standard Player List (Screenshots 1 & 2) */}
            {isTeamFormationStage ? (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
                {teamStandings.map((team, tIdx) => {
                  const accent = getTeamColor(typeof team.teamIndex === 'number' ? team.teamIndex : tIdx);
                  const teamMembers = participants
                    .filter((p) => p.teamName === team.teamName)
                    .sort((a, b) => {
                      const aHost = room?.hostId && Number(a.userId) === Number(room.hostId) ? 0 : 1;
                      const bHost = room?.hostId && Number(b.userId) === Number(room.hostId) ? 0 : 1;
                      return aHost - bHost;
                    });
                  const emptySlotCount = Math.max(0, (team.maxSlots || 0) - teamMembers.length);
                  return (
                    <div key={team.teamName}>
                      <h3 className="text-[17px] font-bold text-[#586380] dark:text-[#C4CBE0] mb-2.5 pl-1">
                        {team.teamName}
                      </h3>
                      <div className="flex items-stretch rounded-xl overflow-hidden bg-white dark:bg-[#171936]">
                        <div
                          className="w-[16px] shrink-0 rounded-l-xl"
                          style={{ backgroundColor: accent }}
                        />
                        <div className="flex-1 flex flex-col pl-2">
                          {teamMembers.map((m, mIdx) => {
                            const isMe = m.participantId === myParticipantId;
                            const resolvedAvatar = resolveAvatarSrc(
                              m.avatarUrl || (isMe ? user?.avatarUrl : null)
                            );
                            const isGuest = !m.userId && !resolvedAvatar;
                            return (
                              <div
                                key={m.participantId}
                                className={`px-4 py-3.5 rounded-lg flex items-center gap-3 ${
                                  mIdx % 2 === 1 ? 'bg-[#F9FAFD] dark:bg-[#202140]' : 'bg-white dark:bg-[#171936]'
                                }`}
                              >
                                {isGuest ? (
                                  <div className="w-9 h-9 rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#939BB4] flex items-center justify-center shrink-0">
                                    <UserIcon className="w-5 h-5" />
                                  </div>
                                ) : (
                                  <UserAvatar
                                    src={resolvedAvatar}
                                    fullName={m.nickname}
                                    username={m.nickname}
                                    size="sm"
                                  />
                                )}
                                <span className="text-[15px] font-semibold text-[#282E3E] dark:text-white truncate">
                                  {m.nickname}
                                </span>
                              </div>
                            );
                          })}

                          {/* Empty slots shown in Custom Teams mode (Screenshot 4) */}
                          {Array.from({ length: emptySlotCount }).map((_, eIdx) => {
                            const rowIdx = teamMembers.length + eIdx;
                            return (
                              <div
                                key={`empty-${eIdx}`}
                                className={`px-4 py-3.5 rounded-lg flex items-center gap-3 ${
                                  rowIdx % 2 === 1 ? 'bg-[#F9FAFD] dark:bg-[#202140]' : 'bg-white dark:bg-[#171936]'
                                }`}
                              >
                                <div className="w-9 h-9 rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#A8B0C2] flex items-center justify-center shrink-0">
                                  <UserIcon className="w-5 h-5" />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Joined Players Grid: 2 columns list OR 3 equal cards per row in Grid View (Screenshot 2) */
              <div
                className={`mt-5 grid ${
                  viewAsGrid
                    ? 'grid-cols-1 sm:grid-cols-3 gap-4'
                    : 'grid-cols-1 sm:grid-cols-2 gap-3'
                }`}
              >
                {participants.map((p) => {
                  const isMe = p.participantId === myParticipantId;
                  const resolvedAvatar = resolveAvatarSrc(
                    p.avatarUrl || (isMe ? user?.avatarUrl : null)
                  );
                  const isGuest = !p.userId && !resolvedAvatar;
                  return (
                    <div
                      key={p.participantId}
                      className="rounded-xl bg-[#F9FAFD] dark:bg-[#171936] px-4 py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isGuest ? (
                          <div className="w-9 h-9 rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#939BB4] flex items-center justify-center shrink-0">
                            <UserIcon className="w-5 h-5" />
                          </div>
                        ) : (
                          <UserAvatar
                            src={resolvedAvatar}
                            fullName={p.nickname}
                            username={p.nickname}
                            size="sm"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[14.5px] font-semibold text-[#282E3E] dark:text-white truncate">
                              {p.nickname}
                            </span>
                            {p.teamName && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#ECEFFF] dark:bg-[#2E3856] text-[#4255FF] dark:text-[#98F5FF]">
                                {p.teamName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isHost && !isMe && (
                        <button
                          type="button"
                          onClick={() => handleKickPlayer(p.participantId)}
                          aria-label={`Xóa ${p.nickname} khỏi phòng`}
                          className="w-7 h-7 rounded-full hover:bg-[#EDEFF4] dark:hover:bg-[#2E3856] flex items-center justify-center text-[#586380] dark:text-[#A8B1D1] transition cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Fixed Start Game CTA (Host only) */}
      {!loading && !errorMsg && isHost && (
        <div className="fixed bottom-0 inset-x-0 py-5 bg-gradient-to-t from-white via-white/95 to-transparent dark:from-[#0A082D] dark:via-[#0A082D]/95 flex items-center justify-center pointer-events-none">
          <div className="pointer-events-auto">
            <button
              type="button"
              disabled={!canCreateOrStart || starting || shuffling}
              onClick={handlePrimaryHostAction}
              className={`h-[48px] px-10 rounded-full font-bold text-[15px] inline-flex items-center justify-center gap-2 transition ${
                canCreateOrStart && !starting && !shuffling
                  ? 'bg-[#4255FF] hover:bg-[#3142E6] text-white shadow-[0_6px_18px_rgba(66,85,255,0.28)] cursor-pointer'
                  : 'bg-[#F6F7FB] dark:bg-[#202140] text-[#C4CBE0] dark:text-[#586380] cursor-not-allowed'
              }`}
            >
              {!isTeamFormationStage && <Play className="w-4 h-4 fill-current" />}
              <span>
                {starting
                  ? 'Đang bắt đầu...'
                  : shuffling
                  ? isBlastLive
                    ? 'Đang ghép nhóm...'
                    : 'Đang ghép đội...'
                  : isTeamFormationStage
                  ? 'Bắt đầu trò chơi'
                  : isGroupBasedMode
                  ? 'Tạo trò chơi'
                  : 'Bắt đầu trò chơi'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Choose Set Modal (Screenshots 2 & 3) */}
      {chooseSetOpen && isHost && (
        <ChooseSetModal
          currentSetId={room?.setId}
          minCardsRequired={isBlastLive || isMatchLive ? 6 : 12}
          onClose={() => setChooseSetOpen(false)}
          onSelectSet={handleSwitchSet}
        />
      )}

      {/* Game Options Modal (Classic Live, Blast Live, OR Match Live) */}
      {optionsOpen && isHost &&
        (isMatchLive ? (
          <MatchLiveOptionsModal
            initialOptions={liveOptions}
            initialVolume={muted ? 0 : volume}
            onClose={() => setOptionsOpen(false)}
            onApply={handleApplyOptions}
          />
        ) : isBlastLive ? (
          <BlastLiveOptionsModal
            initialOptions={liveOptions}
            initialVolume={muted ? 0 : volume}
            onClose={() => setOptionsOpen(false)}
            onApply={handleApplyOptions}
          />
        ) : (
          <LiveOptionsModal
            initialOptions={liveOptions}
            initialVolume={muted ? 0 : volume}
            onClose={() => setOptionsOpen(false)}
            onApply={handleApplyOptions}
          />
        ))}

      {/* Switch Game Modal (exact specs from reference screenshots) */}
      {switchGameOpen && (
        <div
          className="quizlet-popup-backdrop fixed inset-0 z-50 bg-[#282E3E]/60 flex items-start justify-center pt-[80px] pb-[80px] px-4"
          onClick={() => setSwitchGameOpen(false)}
        >
          <div
            className="quizlet-popup-drop-in font-hurme relative max-w-[784px] w-full rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] px-[24px] pt-[48px] pb-[32px]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSwitchGameOpen(false)}
              aria-label="Đóng"
              className="absolute top-5 right-6 z-10 w-10 h-10 rounded-full bg-[#F6F7FB]/90 hover:bg-[#EDEFF4] dark:bg-[#2E3856]/80 dark:hover:bg-[#3A466B] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-6 h-6" strokeWidth={2.05} />
            </button>

            <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-center">
              Chuyển sang trò chơi khác
            </h2>
            <p className="mt-[16px] pb-[16px] font-hurme text-[20px] font-normal leading-[28px] text-[#282E3E] dark:text-[#D9DDE8] text-center">
              Giờ đây bạn có thể chuyển trò chơi nhanh chóng mà không mất người chơi nào!
              <br />
              Chỉ cần chọn trò chơi bạn muốn.
            </p>

            <div className="mt-[16px] grid grid-cols-1 sm:grid-cols-3 gap-[16px]">
              {[
                {
                  key: 'classic',
                  mode: 'TEAM_LIVE',
                  label: 'ELearnX Live',
                  active: !isBlastLive && !isMatchLive,
                  icon: <LiveBarsIcon className="w-[64px] h-[64px] shrink-0" />,
                },
                {
                  key: 'blast',
                  mode: 'BLAST_LIVE',
                  label: 'Blast',
                  active: isBlastLive,
                  icon: (
                    <img
                      src={switchBlastIcon}
                      alt="Blast"
                      className="w-[64px] h-[64px] object-contain shrink-0"
                    />
                  ),
                },
                {
                  key: 'match',
                  mode: 'MATCH_RACE_1V1',
                  label: 'Chơi nhóm Ghép thẻ',
                  active: isMatchLive,
                  icon: (
                    <img
                      src={switchMatchIcon}
                      alt="Chơi nhóm Ghép thẻ"
                      className="w-[64px] h-[64px] object-contain shrink-0"
                    />
                  ),
                },
              ].map((card) => (
                <button
                  key={card.key}
                  type="button"
                  disabled={switchingGame}
                  onClick={async () => {
                    if (card.active) {
                      setSwitchGameOpen(false);
                      return;
                    }
                    if (!activePinCode) return;
                    setSwitchingGame(true);
                    try {
                      const nextOpts = {
                        ...liveOptions,
                        gameMode: card.mode,
                      };
                      const res = await liveGameApi.updateRoomOptions(activePinCode, {
                        gameMode: card.mode,
                      });
                      setLiveOptions(nextOpts);
                      if (res?.data) {
                        setRoom(res.data);
                      } else {
                        setRoom((prev) => (prev ? { ...prev, gameMode: card.mode } : prev));
                      }
                      setSwitchGameOpen(false);
                    } catch {
                      setLiveOptions((prev) => ({ ...prev, gameMode: card.mode }));
                      setRoom((prev) => (prev ? { ...prev, gameMode: card.mode } : prev));
                      setSwitchGameOpen(false);
                    } finally {
                      setSwitchingGame(false);
                    }
                  }}
                  className={`relative h-[154px] rounded-[8px] bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#171936] dark:hover:bg-[#2E3856] p-[24px] flex flex-col items-center justify-center gap-[16px] shadow-[0_4px_32px_0_#D9DDE8] dark:shadow-none transition cursor-pointer disabled:opacity-60 ${
                    card.active ? 'ring-2 ring-[#4255FF]/40' : ''
                  }`}
                >
                  {card.icon}
                  <span className="font-hurme text-[16px] font-normal leading-[26px] text-[#282E3E] dark:text-white text-center whitespace-nowrap">
                    {card.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quit Game Confirmation Modal */}
      {quitConfirmOpen && (
        <LiveQuitConfirmModal
          onCancel={() => setQuitConfirmOpen(false)}
          onConfirm={handleConfirmQuit}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl bg-[#282E3E] text-white text-sm font-semibold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}

/**
 * Player-side Team Selection (Screenshot 5) & Assigned Team Card (Screenshot 6).
 */
function PlayerTeamLobbyView({
  room,
  myPlayer,
  participants,
  teamStandings,
  userAvatarUrl,
  onSelectTeam,
}) {
  const isBlastLive = room?.gameMode === 'BLAST_LIVE';
  const myTeamName = myPlayer?.teamName || null;
  const myTeamIdx = teamStandings.findIndex((t) => t.teamName === myTeamName);
  const myTeamCardBg = getTeamCardColor(myTeamIdx >= 0 ? myTeamIdx : 0);
  const myAvatar = resolveAvatarSrc(myPlayer?.avatarUrl || userAvatarUrl);
  const isCustomMode = room?.teamAssignmentMode === 'CUSTOM';

  // Screenshot 5: Custom mode & player hasn't chosen a team/group yet
  if (!myTeamName) {
    return (
      <div className="flex-1 w-full max-w-[820px] mx-auto flex items-center justify-center py-12">
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 items-center gap-10">
          <div className="flex flex-col items-center text-center">
            {myAvatar ? (
              <UserAvatar
                src={myAvatar}
                fullName={myPlayer?.nickname}
                username={myPlayer?.nickname}
                size="lg"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#939BB4] flex items-center justify-center">
                <UserIcon className="w-11 h-11" />
              </div>
            )}
            <h2 className="mt-5 text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
              {isBlastLive ? 'Chọn nhóm của bạn' : 'Chọn đội của bạn'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            {teamStandings.map((team) => {
              const isFull = team.maxSlots > 0 && team.memberCount >= team.maxSlots;
              return (
                <button
                  key={team.teamName}
                  type="button"
                  disabled={isFull}
                  onClick={() => onSelectTeam(team.teamName)}
                  className={`h-[44px] ${
                    isBlastLive ? 'px-5' : 'pl-3.5 pr-5'
                  } rounded-full font-bold text-[14.5px] inline-flex items-center gap-2 transition ${
                    isFull
                      ? 'bg-[#F6F7FB] dark:bg-[#202140] text-[#B8C0D4] cursor-not-allowed opacity-60'
                      : 'bg-[#F6F7FB] hover:bg-[#ECEFFF] hover:text-[#4255FF] dark:bg-[#202140] dark:hover:bg-[#2E3856] text-[#282E3E] dark:text-white cursor-pointer'
                  }`}
                >
                  {!isBlastLive && <TeamMascotIcon teamName={team.teamName} size={22} />}
                  <span>{team.teamName}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Team / Blast Group Result screen: compact card, pink border around user avatar & user row
  const teammates = participants.filter((p) => p.teamName === myTeamName);

  return (
    <div className="flex-1 w-full max-w-[790px] mx-auto flex items-center justify-center py-12">
      <div className="w-full grid grid-cols-1 sm:grid-cols-2 items-center gap-10">
        <div className="flex flex-col items-center text-center">
          <div className="p-[2.5px] rounded-full border-[2.5px] border-[#FF4D94] shadow-[0_4px_14px_rgba(255,77,148,0.22)]">
            {myAvatar ? (
              <UserAvatar
                src={myAvatar}
                fullName={myPlayer?.nickname}
                username={myPlayer?.nickname}
                size="md"
                className="!w-[58px] !h-[58px] !text-lg !border-0"
              />
            ) : (
              <div className="w-[58px] h-[58px] rounded-full bg-[#E5E8F0] dark:bg-[#2E3856] text-[#939BB4] flex items-center justify-center">
                <UserIcon className="w-8 h-8" />
              </div>
            )}
          </div>
          <h2 className="mt-4 text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
            {isBlastLive ? 'Gặp gỡ đối thủ của bạn!' : 'Đây là nhóm của bạn!'}
          </h2>
          {isCustomMode && (
            <button
              type="button"
              onClick={() => onSelectTeam(null)}
              className="mt-3 text-[14px] font-bold text-[#4255FF] dark:text-[#8E9BFF] hover:text-[#282E3E] dark:hover:text-white transition cursor-pointer"
            >
              {isBlastLive ? 'Rời nhóm' : 'Rời đội'}
            </button>
          )}
        </div>

        {/* Compact Colored Team / Group Card (no team mascot icon in Blast Live, displays "Group 1") */}
        <div className="flex justify-center sm:justify-start">
          <div
            className="w-full max-w-[307px] rounded-[16px] px-[17px] pt-[17px] pb-[19px] shadow-[0_10px_28px_rgba(40,46,62,0.14)]"
            style={{ backgroundColor: myTeamCardBg }}
          >
            <div className="flex items-center justify-center gap-2.5 pb-3.5">
              {!isBlastLive && <TeamMascotIcon teamName={myTeamName} size={28} />}
              <span className="text-[18.5px] font-extrabold text-white tracking-tight">
                {myTeamName}
              </span>
            </div>

            <div className="space-y-2.5">
              {teammates.map((m) => {
                const isMe = m.participantId === myPlayer?.participantId;
                const av = resolveAvatarSrc(m.avatarUrl || (isMe ? userAvatarUrl : null));
                const isGuest = !m.userId && !av;
                return (
                  <div
                    key={m.participantId}
                    className={`rounded-[10px] bg-white px-3.5 py-[10px] flex items-center gap-2.5 ${
                      isMe ? 'border-[2.5px] border-[#FF4D94] shadow-sm' : 'border-[2.5px] border-transparent'
                    }`}
                  >
                    {isGuest ? (
                      <div className="w-7 h-7 rounded-full bg-[#E5E8F0] text-[#939BB4] flex items-center justify-center shrink-0">
                        <UserIcon className="w-4 h-4" />
                      </div>
                    ) : (
                      <UserAvatar
                        src={av}
                        fullName={m.nickname}
                        username={m.nickname}
                        size="xs"
                      />
                    )}
                    <span className="text-[14px] font-bold text-[#282E3E] truncate">
                      {m.nickname}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Choose Set modal matching Screenshots 2 & 3 ("Your sets / Recent sets / Class sets").
 */
function ChooseSetModal({ currentSetId, minCardsRequired = 12, onClose, onSelectSet }) {
  const [activeTab, setActiveTab] = useState('recent'); // 'my' | 'recent' | 'class'
  const [mySets, setMySets] = useState([]);
  const [recentSets, setRecentSets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      flashcardApi.getMySets({ page: 0, size: 30 }),
      flashcardApi.getRecentSets({ page: 0, size: 30 }),
    ])
      .then(([myRes, recRes]) => {
        if (!active) return;
        const extractList = (res) => {
          if (res.status !== 'fulfilled') return [];
          const raw = res.value?.data?.items || res.value?.data?.content || res.value?.data || [];
          if (!Array.isArray(raw)) return [];
          return raw
            .map((entry) => (entry?.set && typeof entry.set === 'object' ? entry.set : entry))
            .filter((s) => s && s.id);
        };
        setMySets(extractList(myRes));
        setRecentSets(extractList(recRes));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const tabs = [
    { key: 'my', label: 'Học phần của bạn' },
    { key: 'recent', label: 'Học phần gần đây' },
    { key: 'class', label: 'Học phần của lớp' },
  ];

  const visibleList =
    activeTab === 'my' ? mySets : activeTab === 'recent' ? recentSets : [];

  return (
    <div
      className="quizlet-popup-backdrop fixed inset-0 z-50 bg-[#282E3E]/60 flex items-start justify-center pt-[80px] pb-[80px] px-4"
      onClick={onClose}
    >
      <div
        className="quizlet-popup-drop-in font-hurme relative max-w-[784px] w-full max-h-[calc(100vh-160px)] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_24px_60px_rgba(10,8,45,0.28)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-5 right-6 z-10 w-10 h-10 rounded-full bg-[#F6F7FB]/90 hover:bg-[#EDEFF4] dark:bg-[#2E3856]/80 dark:hover:bg-[#3A466B] text-[#586380] hover:text-[#2E3856] dark:text-[#A8B1D1] dark:hover:text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-6 h-6" strokeWidth={2.05} />
        </button>

        <div className="px-[32px] pt-[48px] pb-0 shrink-0">
          <h2 className="font-hurme text-[32px] font-bold leading-[40px] text-[#282E3E] dark:text-white text-left">
            Chọn học phần
          </h2>

          {/* Tabs matching exact reference measurements */}
          <div className="mt-[16px] flex items-center gap-[32px] border-b border-[#EDEFF4] dark:border-[#2E3856]">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`font-hurme h-[40px] flex items-center text-[14px] font-semibold leading-[20px] transition relative cursor-pointer ${
                    isActive
                      ? 'text-[#423ED8] dark:text-white after:content-[""] after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#423ED8] after:rounded-full'
                      : 'text-[#586380] dark:text-[#9AA3BE] hover:text-[#423ED8] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Set List */}
        <div className="px-[32px] pt-[24px] pb-[40px] overflow-y-auto modal-soft-scrollbar">
          {loading ? (
            <div className="py-8 flex justify-center">
              <div className="w-7 h-7 rounded-full border-3 border-[#ECEFFF] border-t-[#4255FF] animate-spin" />
            </div>
          ) : visibleList.length === 0 ? (
            <p className="pl-[16px] text-left font-hurme text-[16px] font-normal leading-[24px] text-[#282E3E] dark:text-[#A8B1D1]">
              {activeTab === 'my'
                ? 'Bạn chưa tạo học phần nào.'
                : activeTab === 'class'
                  ? 'Chưa có học phần nào trong lớp học.'
                  : 'Chưa có học phần gần đây.'}
            </p>
          ) : (
            <div className="pt-[16px] space-y-[32px]">
              {visibleList.map((item) => {
                const count = item.cardCount ?? item.cards?.length ?? 0;
                const eligible = count >= minCardsRequired;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!eligible}
                    onClick={() => eligible && onSelectSet(item)}
                    title={
                      eligible
                        ? `${count} thuật ngữ`
                        : `Cần tối thiểu ${minCardsRequired} thẻ để chơi`
                    }
                    className={`w-full text-left pl-[16px] pr-3 flex items-center justify-between gap-3 transition ${
                      eligible
                        ? 'text-[#282E3E] dark:text-white hover:opacity-75 cursor-pointer'
                        : 'text-[#A8B0C2] dark:text-[#586380] cursor-not-allowed'
                    }`}
                  >
                    <span className="font-hurme text-[20px] font-semibold leading-[28px] truncate">
                      {item.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Custom Quizlet-style pill dropdown matching the homepage Create (+) menu popup.
 */
function OptionPillDropdown({ value, options, openKey, id, setOpenKey, onChange, alignUp = false }) {
  const isOpen = openKey === id;
  const selected = options.find((opt) => String(opt.value) === String(value)) || options[0];

  return (
    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpenKey(isOpen ? null : id)}
        className={`h-[42px] px-4 rounded-full text-[14px] font-bold inline-flex items-center gap-2 transition cursor-pointer ${
          isOpen
            ? 'bg-[#ECEFFF] text-[#4255FF] dark:bg-[#2E3856] dark:text-white'
            : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#171936] text-[#454F6B] dark:text-[#D9DDE8]'
        }`}
      >
        <span>{selected?.label}</span>
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#4255FF]' : 'text-[#586380] dark:text-[#A8B1D1]'
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute right-0 ${
            alignUp ? 'bottom-full mb-2' : 'top-full mt-2'
          } min-w-[165px] rounded-2xl bg-white dark:bg-[#202140] border border-[#EDEFF4] dark:border-[#2E3856] shadow-[0_12px_32px_rgba(40,46,62,0.14)] py-2 z-40`}
        >
          {options.map((opt) => {
            const active = String(opt.value) === String(value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpenKey(null);
                }}
                className={`w-full px-4 py-2.5 text-left text-[14px] font-bold flex items-center justify-between gap-3 transition cursor-pointer ${
                  active
                    ? 'text-[#4255FF] bg-[#ECEFFF]/60 dark:bg-[#2E3856] dark:text-white'
                    : 'text-[#454F6B] dark:text-[#D9DDE8] hover:bg-[#F6F7FB] dark:hover:bg-[#2E3856]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="w-4 h-4 shrink-0" strokeWidth={2.6} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Quizlet-style Game Options modal matching uploaded screenshot.
 */
function LiveOptionsModal({ initialOptions, initialVolume, onClose, onApply }) {
  const [draft, setDraft] = useState(initialOptions);
  const [vol, setVol] = useState(initialVolume);
  const [openDropdown, setOpenDropdown] = useState(null);

  const fastModeEnabled = !draft.resetOnWrong;
  const answerSideValue = draft.promptSide === 'TERM' ? 'DEFINITION' : 'TERM';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative max-w-[764px] w-full max-h-[490px] h-[490px] rounded-[20px] bg-white dark:bg-[#202140] shadow-[0_24px_60px_rgba(10,8,45,0.28)] overflow-hidden flex flex-col animate-modal-drop-in"
        onClick={(e) => {
          e.stopPropagation();
          if (openDropdown) setOpenDropdown(null);
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-5 z-20 w-10 h-10 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#D9DDE8] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={2.2} />
        </button>

        {/* Scrollable Options Body — title pushed down 10px */}
        <div className="relative flex-1 overflow-y-auto modal-soft-scrollbar px-8 pt-[34px] pb-8">
          <h2 className="text-[28px] font-extrabold text-[#282E3E] dark:text-white tracking-tight">
            Tùy chọn trò chơi
          </h2>

          {/* 2-Pill Mode Toggle (Teams vs Individuals) — thicker blue border & larger check */}
          <div className="mt-5 grid grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, gameMode: 'TEAM_LIVE' }))}
              className={`h-[48px] rounded-full font-bold text-[15px] inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                draft.gameMode === 'TEAM_LIVE'
                  ? 'bg-[#ECEFFF] border-2 border-[#5D6EFF] text-[#4255FF] dark:bg-[#2E3856] dark:border-[#8E9BFF] dark:text-white'
                  : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] border-2 border-transparent dark:bg-[#171936] text-[#454F6B] dark:text-[#A8B1D1]'
              }`}
            >
              {draft.gameMode === 'TEAM_LIVE' ? (
                <Check className="w-[21px] h-[21px]" strokeWidth={2.8} />
              ) : (
                <Users className="w-[19px] h-[19px]" strokeWidth={2} />
              )}
              <span>Chia đội</span>
            </button>

            <button
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, gameMode: 'CLASSIC_LIVE' }))}
              className={`h-[48px] rounded-full font-bold text-[15px] inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
                draft.gameMode === 'CLASSIC_LIVE'
                  ? 'bg-[#ECEFFF] border-2 border-[#5D6EFF] text-[#4255FF] dark:bg-[#2E3856] dark:border-[#8E9BFF] dark:text-white'
                  : 'bg-[#F6F7FB] hover:bg-[#EDEFF4] border-2 border-transparent dark:bg-[#171936] text-[#454F6B] dark:text-[#A8B1D1]'
              }`}
            >
              {draft.gameMode === 'CLASSIC_LIVE' ? (
                <Check className="w-[21px] h-[21px]" strokeWidth={2.8} />
              ) : (
                <UserIcon className="w-[19px] h-[19px]" strokeWidth={2} />
              )}
              <span>Cá nhân</span>
            </button>
          </div>

          {/* Options Rows — unified font for title & description, +4px spacing (space-y-9) */}
          <div className="mt-7 space-y-9">
            {/* Mascot theme */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                  Chủ đề linh vật
                </p>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Khi bắt đầu trò chơi, chọn phong cách linh vật cho các đội
                </p>
              </div>
              <OptionPillDropdown
                id="mascot"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={draft.mascotTheme}
                options={[
                  { value: 'ANIMALS', label: 'Động vật' },
                  { value: 'SPACE', label: 'Không gian' },
                  { value: 'NATURE', label: 'Thiên nhiên' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, mascotTheme: val }))}
              />
            </div>

            {/* Fast mode */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                  Chế độ nhanh
                </p>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Ở chế độ nhanh, bạn vẫn giữ nguyên thanh tiến trình ngay cả khi trả lời sai
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={fastModeEnabled}
                onClick={() =>
                  setDraft((prev) => ({ ...prev, resetOnWrong: !prev.resetOnWrong }))
                }
                className={`relative w-[34px] h-[16px] rounded-full transition-colors inline-flex items-center shrink-0 cursor-pointer focus:outline-none ${
                  fastModeEnabled ? 'bg-[#C8CEFF] dark:bg-[#3A466B]' : 'bg-[#D9DDE8] dark:bg-[#2E3856]'
                }`}
              >
                <span
                  className={`pointer-events-none w-[22px] h-[22px] rounded-full transition-all duration-200 ${
                    fastModeEnabled
                      ? 'translate-x-[15px] bg-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.45)]'
                      : '-translate-x-[3px] bg-white border border-[#C8CEDE] shadow-[0_1px_4px_rgba(40,46,62,0.18)]'
                  }`}
                />
              </button>
            </div>

            {/* Prompt with */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                Đặt câu hỏi bằng
              </p>
              <OptionPillDropdown
                id="promptSide"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={draft.promptSide}
                options={[
                  { value: 'TERM', label: 'Thuật ngữ' },
                  { value: 'DEFINITION', label: 'Định nghĩa' },
                ]}
                onChange={(val) => setDraft((prev) => ({ ...prev, promptSide: val }))}
              />
            </div>

            {/* Answer with */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                Trả lời bằng
              </p>
              <OptionPillDropdown
                id="answerSide"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                value={answerSideValue}
                options={[
                  { value: 'DEFINITION', label: 'Định nghĩa' },
                  { value: 'TERM', label: 'Thuật ngữ' },
                ]}
                onChange={(val) =>
                  setDraft((prev) => ({
                    ...prev,
                    promptSide: val === 'DEFINITION' ? 'TERM' : 'DEFINITION',
                  }))
                }
              />
            </div>

            {/* Audio custom sleek volume slider */}
            <div className="flex items-center justify-between gap-4">
              <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                Âm thanh
              </p>
              <div className="flex items-center gap-3.5 w-[184px]">
                <button
                  type="button"
                  onClick={() => setVol((prev) => (prev === 0 ? 65 : 0))}
                  aria-label={vol === 0 ? 'Bật âm thanh' : 'Tắt âm thanh'}
                  className="text-[#586380] hover:text-[#4255FF] dark:text-[#A8B1D1] transition cursor-pointer shrink-0"
                >
                  {vol === 0 ? (
                    <VolumeX className="w-[18px] h-[18px]" strokeWidth={2.2} />
                  ) : (
                    <Volume2 className="w-[18px] h-[18px] text-[#4255FF]" strokeWidth={2.2} />
                  )}
                </button>
                <div className="relative flex-1 h-6 flex items-center">
                  <div className="w-full h-[6px] rounded-full bg-[#DCE2FF] dark:bg-[#2E3856] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#4255FF] transition-all duration-75"
                      style={{ width: `${vol}%` }}
                    />
                  </div>
                  <div
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[18px] h-[18px] rounded-full bg-white border-2 border-[#4255FF] shadow-[0_2px_6px_rgba(66,85,255,0.28)] transition-all duration-75"
                    style={{ left: `${vol}%` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vol}
                    onChange={(e) => setVol(Number(e.target.value))}
                    aria-label="Âm lượng"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Number of winners */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                  Số người chiến thắng
                </p>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Số người chiến thắng trước khi kết thúc trò chơi
                </p>
              </div>
              <OptionPillDropdown
                id="winners"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                alignUp
                value={draft.numberOfWinners}
                options={[
                  { value: 1, label: '1' },
                  { value: 2, label: '2' },
                  { value: 3, label: '3' },
                ]}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, numberOfWinners: Number(val) }))
                }
              />
            </div>

            {/* Max questions */}
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[15.5px] font-normal text-[#282E3E] dark:text-white leading-snug">
                    Số câu hỏi tối đa
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#6CE5FF] text-[#0D2B45]">
                    Mới
                  </span>
                </div>
                <p className="mt-1 text-[13.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-snug">
                  Số câu hỏi cần trả lời đúng trong trò chơi
                </p>
              </div>
              <OptionPillDropdown
                id="maxQuestions"
                openKey={openDropdown}
                setOpenKey={setOpenDropdown}
                alignUp
                value={draft.targetCorrectCount}
                options={[6, 8, 10, 12, 15, 20].map((n) => ({ value: n, label: String(n) }))}
                onChange={(val) =>
                  setDraft((prev) => ({ ...prev, targetCorrectCount: Number(val) }))
                }
              />
            </div>
          </div>
        </div>

        {/* Sticky Bottom Footer with soft top fade */}
        <div className="relative px-8 py-3.5 bg-white dark:bg-[#202140] flex items-center justify-end shrink-0 before:content-[''] before:pointer-events-none before:absolute before:-top-7 before:inset-x-0 before:h-7 before:bg-gradient-to-t before:from-white before:to-transparent dark:before:from-[#202140]">
          <button
            type="button"
            onClick={() => onApply(draft, vol)}
            className="h-[42px] px-7 rounded-full bg-[#4255FF] hover:bg-[#3142E6] text-white text-[15px] font-bold transition cursor-pointer"
          >
            Lưu
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Quizlet-style Quit Confirmation Modal ("Bạn có chắc chắn muốn thoát không?").
 */
function LiveQuitConfirmModal({ onCancel, onConfirm }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A082D]/45 backdrop-blur-[1px] flex items-start justify-center px-4 pb-4 pt-[max(16px,calc((100vh-490px)/2))]"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="live-quit-title"
        className="relative max-w-[700px] w-full rounded-[20px] bg-white dark:bg-[#202140] shadow-[0_24px_60px_rgba(10,8,45,0.28)] px-8 pt-12 pb-6 animate-modal-drop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onCancel}
          aria-label="Đóng"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] text-[#586380] dark:text-[#D9DDE8] flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-[18px] h-[18px]" strokeWidth={2.2} />
        </button>

        <h2
          id="live-quit-title"
          className="text-[28px] sm:text-[30px] font-extrabold text-[#282E3E] dark:text-white tracking-tight leading-tight"
        >
          Bạn có chắc chắn muốn thoát không?
        </h2>

        <p className="mt-3 text-[15.5px] font-normal text-[#454F6B] dark:text-[#B4BCD6] leading-relaxed">
          Tiến trình trò chơi của bạn sẽ không được lưu.
        </p>

        <div className="mt-14 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-[42px] px-5 rounded-full bg-[#F6F7FB] hover:bg-[#EDEFF4] dark:bg-[#2E3856] dark:hover:bg-[#3A466B] text-[#454F6B] dark:text-[#D9DDE8] text-[14.5px] font-bold transition cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-[42px] px-6 rounded-full bg-[#B00020] hover:bg-[#93001A] text-white text-[14.5px] font-bold transition cursor-pointer"
          >
            Thoát trò chơi
          </button>
        </div>
      </div>
    </div>
  );
}
