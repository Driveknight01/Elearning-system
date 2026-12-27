import axios from 'axios';
import { axiosClient } from './axiosClient';

const AI_SERVICE_BASE_URL = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8000';

const aiChatApi = {
  /**
   * Lấy danh sách phiên chat đã lưu trong PostgreSQL của riêng user đang đăng nhập.
   */
  async listMySessions() {
    const res = await axiosClient.get('/ai-chat/sessions');
    return res?.data || [];
  },

  /**
   * Lấy toàn bộ lịch sử tin nhắn của 1 phiên chat thuộc user hiện tại.
   */
  async getSessionMessages(sessionId) {
    const res = await axiosClient.get(`/ai-chat/sessions/${sessionId}/messages`);
    return res?.data || [];
  },

  /**
   * Đổi tên phiên chat trong PostgreSQL.
   */
  async renameSession(sessionId, title) {
    const res = await axiosClient.patch(`/ai-chat/sessions/${sessionId}`, { title });
    return res?.data;
  },

  /**
   * Xóa phiên chat trong PostgreSQL.
   */
  async deleteSession(sessionId) {
    await axiosClient.delete(`/ai-chat/sessions/${sessionId}`);
  },

  /**
   * Gửi tin nhắn qua Spring Boot (lưu DB theo userId + bơm ngữ cảnh bộ thẻ + gọi Gemini).
   */
  async sendAuthenticatedMessage({ sessionId = null, currentSetId = null, userPrompt }) {
    const res = await axiosClient.post(
      '/ai-chat/messages',
      {
        sessionId: typeof sessionId === 'number' ? sessionId : null,
        currentSetId: currentSetId || null,
        userPrompt,
      },
      { timeout: 45000 }
    );
    return res?.data;
  },

  /**
   * Chế độ Guest (chưa đăng nhập): gọi thẳng AI Service mà không lưu DB.
   */
  async sendGuestMessage({
    userPrompt,
    currentSetId = null,
    setTitle = null,
    cards = [],
    history = [],
  }) {
    const payload = {
      session_id: null,
      user_id: null,
      current_set_id: currentSetId,
      user_prompt: userPrompt,
      set_title: setTitle,
      cards: (cards || []).slice(0, 30).map((c) => ({
        term: c.term || '',
        definition: c.definition || '',
      })),
      weak_terms: [],
      history: (history || []).slice(-8).map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content || m.intro || '',
      })),
    };

    const res = await axios.post(`${AI_SERVICE_BASE_URL}/chatbot/chat`, payload, {
      timeout: 35000,
    });
    return res.data;
  },
};

export default aiChatApi;
