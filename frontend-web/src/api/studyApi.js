import axiosClient from './axiosClient';

export const studyApi = {
  getDueCards: ({ setId, limit = 20, includeNew = true, shareToken } = {}) => {
    const params = { limit, includeNew };
    if (setId !== undefined && setId !== null) params.setId = setId;
    if (shareToken) params.shareToken = shareToken;
    return axiosClient.get('/study/due-cards', { params });
  },

  getSmartSession: ({ setId, limit = 100, starredOnly = false, shareToken } = {}) => {
    const params = { limit, starredOnly };
    if (setId !== undefined && setId !== null) params.setId = setId;
    if (shareToken) params.shareToken = shareToken;
    return axiosClient.get('/study/smart-session', { params });
  },

  recordReview: ({ cardId, rating, responseTimeMs, studyMode = 'FLASHCARD_FSRS', shareToken }) => {
    const payload = { cardId, rating, studyMode };
    if (typeof responseTimeMs === 'number' && responseTimeMs >= 0) {
      payload.responseTimeMs = Math.round(responseTimeMs);
    }
    if (shareToken) {
      payload.shareToken = shareToken;
    }
    return axiosClient.post('/study/review', payload);
  },

  syncBatchReviews: (reviews) =>
    axiosClient.post('/study/sync-batch', { reviews }),

  getSetMastery: (setId, shareToken) =>
    axiosClient.get(`/study/sets/${setId}/mastery`, {
      params: shareToken ? { shareToken } : undefined,
    }),
};

export default studyApi;
