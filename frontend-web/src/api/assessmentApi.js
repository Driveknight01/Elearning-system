import axios from 'axios';
import axiosClient from './axiosClient';

const AI_SERVICE_BASE_URL = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000';

export const assessmentApi = {
  generateTest: ({
    setId,
    mode = 'TEST',
    questionCount,
    questionTypes,
    promptSide = 'TERM',
    starredOnly = false,
    shareToken,
  } = {}) => {
    const params = { setId, mode, promptSide, starredOnly };
    if (questionCount !== undefined && questionCount !== null) {
      params.questionCount = questionCount;
    }
    if (Array.isArray(questionTypes) && questionTypes.length > 0) {
      params.questionTypes = questionTypes.join(',');
    }
    if (shareToken) {
      params.shareToken = shareToken;
    }
    return axiosClient.get('/assessments/generate-test', { params });
  },

  gradeSemanticAnswer: async ({ userAnswer, expectedAnswer, gradingMode = 'moderate' }) => {
    const response = await axios.post(
      `${AI_SERVICE_BASE_URL}/api/ai/grading/semantic`,
      {
        user_answer: userAnswer,
        expected_answer: expectedAnswer,
        grading_mode: gradingMode,
      },
      { timeout: 6000 }
    );
    return response.data;
  },

  submitTest: ({ setId, mode = 'TEST', promptSide = 'TERM', durationSeconds = 0, shareToken, answers }) => {
    const payload = {
      setId,
      mode,
      promptSide,
      durationSeconds: Math.max(0, Math.round(durationSeconds)),
      answers,
    };
    if (shareToken) {
      payload.shareToken = shareToken;
    }
    return axiosClient.post('/assessments/submit-test', payload);
  },

  getAttemptHistory: (setId, { limit = 10, shareToken } = {}) => {
    const params = { limit };
    if (shareToken) params.shareToken = shareToken;
    return axiosClient.get(`/assessments/history/${setId}`, { params });
  },
};

export default assessmentApi;
