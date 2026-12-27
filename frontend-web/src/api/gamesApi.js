import axiosClient from './axiosClient';

export const gamesApi = {
  submitScore: ({
    setId,
    gameType = 'MATCH',
    score = 0,
    timeMs,
    mistakesCount = 0,
    wrongCardIds = [],
    shareToken,
  }) => {
    const payload = {
      setId,
      gameType,
      score,
      timeMs: Math.max(100, Math.round(timeMs)),
      mistakesCount,
      wrongCardIds,
    };
    if (shareToken) {
      payload.shareToken = shareToken;
    }
    return axiosClient.post('/games/scores', payload);
  },

  getLeaderboard: (setId, { gameType = 'MATCH', limit = 10, shareToken } = {}) => {
    const params = { gameType, limit };
    if (shareToken) {
      params.shareToken = shareToken;
    }
    return axiosClient.get(`/games/leaderboard/${setId}`, { params });
  },

  saveProgress: ({ setId, gameType, state }) => {
    return axiosClient.put('/games/progress', {
      setId,
      gameType,
      state,
    });
  },

  getProgress: (setId, gameType) => {
    return axiosClient.get(`/games/progress/${setId}`, {
      params: { gameType },
    });
  },

  deleteProgress: (setId, gameType) => {
    return axiosClient.delete(`/games/progress/${setId}`, {
      params: { gameType },
    });
  },
};

export default gamesApi;
