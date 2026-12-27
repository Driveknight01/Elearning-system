import axiosClient from './axiosClient';

const LIVE_SESSION_STORAGE_KEY = 'smartflash_live_session_v1';

export const liveGameApi = {
  createRoom: ({
    setId,
    gameMode = 'CLASSIC_LIVE',
    promptSide = 'TERM',
    targetCorrectCount = 12,
    resetOnWrong = true,
    timePerQuestionSec = 20,
    mascotTheme = 'ANIMALS',
    asteroidSpeed,
    numberOfAnswers,
    gameDurationSec,
    playerAudio,
    hiddenCards,
    numberOfRounds,
    numberOfWinners,
    pairCount,
    maxPlayers,
    shareToken,
    classId,
  }) => {
    const payload = {
      setId: Number(setId),
      gameMode,
      promptSide,
      targetCorrectCount,
      questionCount: targetCorrectCount,
      resetOnWrong,
      timePerQuestionSec,
      mascotTheme,
    };
    if (asteroidSpeed) payload.asteroidSpeed = asteroidSpeed;
    if (numberOfAnswers != null) payload.numberOfAnswers = Number(numberOfAnswers);
    if (gameDurationSec != null) payload.gameDurationSec = Number(gameDurationSec);
    if (typeof playerAudio === 'boolean') payload.playerAudio = playerAudio;
    if (typeof hiddenCards === 'boolean') payload.hiddenCards = hiddenCards;
    if (numberOfRounds != null) payload.numberOfRounds = Number(numberOfRounds);
    if (numberOfWinners != null) payload.numberOfWinners = Number(numberOfWinners);
    if (pairCount != null) payload.pairCount = Number(pairCount);
    if (maxPlayers != null) payload.maxPlayers = Number(maxPlayers);
    if (shareToken) payload.shareToken = shareToken;
    if (classId) payload.classId = classId;
    return axiosClient.post('/games/live-rooms', payload);
  },

  getRoomState: (pinCode) =>
    axiosClient.get(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}`),

  joinRoom: (pinCode, { nickname, participantId } = {}) => {
    const payload = {};
    if (nickname && nickname.trim()) payload.nickname = nickname.trim();
    if (participantId) payload.participantId = participantId;
    return axiosClient.post(
      `/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/join`,
      payload
    );
  },

  shuffleTeams: (pinCode) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/shuffle-teams`),

  updateRoomOptions: (pinCode, payload) =>
    axiosClient.patch(
      `/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/options`,
      payload
    ),

  setTeamMode: (pinCode, mode) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/team-mode`, {
      mode,
    }),

  selectTeam: (pinCode, participantId, teamName) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/select-team`, {
      participantId,
      teamName: teamName || null,
    }),

  startRoom: (pinCode) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/start`),

  submitAnswer: (pinCode, payload) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/submit`, payload),

  finishRoom: (pinCode) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/finish`),

  resetRoom: (pinCode) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/reset`),

  debugFinishHalf: (pinCode) =>
    axiosClient.post(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/debug-finish-half`),

  getCurrentQuestion: (pinCode, participantId) =>
    axiosClient.get(`/games/live-rooms/${encodeURIComponent(String(pinCode).trim())}/current-question`, {
      params: participantId ? { participantId } : undefined,
    }),

  getHistory: (limit = 20) =>
    axiosClient.get('/games/live-rooms/history', { params: { limit } }),
};

export function saveLiveSession(session) {
  try {
    if (!session) {
      window.sessionStorage.removeItem(LIVE_SESSION_STORAGE_KEY);
      window.localStorage.removeItem(LIVE_SESSION_STORAGE_KEY);
      return;
    }
    const serialized = JSON.stringify({ ...session, savedAt: Date.now() });
    // Store per-tab in sessionStorage first so two tabs in the same browser never collide
    window.sessionStorage.setItem(LIVE_SESSION_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage errors
  }
}

export function loadLiveSession() {
  try {
    const raw =
      window.sessionStorage.getItem(LIVE_SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(LIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.pinCode) return null;
    // Expire saved session after 4 hours
    if (parsed.savedAt && Date.now() - parsed.savedAt > 4 * 60 * 60 * 1000) {
      window.sessionStorage.removeItem(LIVE_SESSION_STORAGE_KEY);
      window.localStorage.removeItem(LIVE_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function formatPinDisplay(pinCode) {
  const clean = String(pinCode || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase();
  if (clean.length === 6) {
    return `${clean.slice(0, 3).split('').join(' ')} - ${clean.slice(3).split('').join(' ')}`;
  }
  return clean;
}

export default liveGameApi;
