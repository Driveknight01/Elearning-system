package com.elearning.module.chatbot.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.chatbot.dto.ChatMessageItemResponse;
import com.elearning.module.chatbot.dto.ChatSessionSummaryResponse;
import com.elearning.module.chatbot.dto.SendChatMessageRequest;
import com.elearning.module.chatbot.dto.SendChatMessageResponse;
import com.elearning.module.chatbot.entity.AiChatMessage;
import com.elearning.module.chatbot.entity.AiChatSession;
import com.elearning.module.chatbot.repository.AiChatMessageRepository;
import com.elearning.module.chatbot.repository.AiChatSessionRepository;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Manages per-user persistent AI chat sessions, messages, and context injection.
 * Every operation enforces strict {@code userId} ownership isolation.
 */
@Service
@RequiredArgsConstructor
public class AiChatService {

    private static final int MAX_HISTORY_MESSAGES = 8;
    private static final int MAX_CONTEXT_CARDS = 30;

    private final AiChatSessionRepository sessionRepository;
    private final AiChatMessageRepository messageRepository;
    private final FlashcardSetRepository flashcardSetRepository;
    private final FlashcardRepository flashcardRepository;
    private final AiChatClient aiChatClient;

    @Transactional(readOnly = true)
    public List<ChatSessionSummaryResponse> listMySessions(Long userId) {
        return sessionRepository.findByUserIdOrderByUpdatedAtDesc(userId)
                .stream()
                .map(this::toSessionSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ChatMessageItemResponse> getSessionMessages(Long userId, Long sessionId) {
        AiChatSession session = requireOwnedSession(userId, sessionId);
        return messageRepository.findBySessionIdOrderByCreatedAtAscIdAsc(session.getId())
                .stream()
                .map(this::toMessageItem)
                .toList();
    }

    @Transactional
    public ChatSessionSummaryResponse renameSession(Long userId, Long sessionId, String newTitle) {
        AiChatSession session = requireOwnedSession(userId, sessionId);
        String trimmed = newTitle != null ? newTitle.trim() : "";
        if (trimmed.isEmpty()) {
            throw new AppException(ErrorCode.VALIDATION_ERROR, "Tên cuộc trò chuyện không được để trống");
        }
        session.setTitle(trimmed.length() > 150 ? trimmed.substring(0, 150) : trimmed);
        session.setUpdatedAt(Instant.now());
        AiChatSession saved = sessionRepository.save(session);
        return toSessionSummary(saved);
    }

    @Transactional
    public void deleteSession(Long userId, Long sessionId) {
        AiChatSession session = requireOwnedSession(userId, sessionId);
        sessionRepository.delete(session);
    }

    @Transactional
    public SendChatMessageResponse sendMessage(Long userId, SendChatMessageRequest request) {
        String prompt = request.getUserPrompt() != null ? request.getUserPrompt().trim() : "";
        if (prompt.isEmpty()) {
            throw new AppException(ErrorCode.VALIDATION_ERROR, "Nội dung câu hỏi không được để trống");
        }

        AiChatSession session;
        boolean isNewSession = request.getSessionId() == null;
        List<Map<String, String>> historyPayload = new ArrayList<>();

        if (!isNewSession) {
            session = requireOwnedSession(userId, request.getSessionId());
            List<AiChatMessage> existingMessages =
                    messageRepository.findBySessionIdOrderByCreatedAtAscIdAsc(session.getId());
            int start = Math.max(0, existingMessages.size() - MAX_HISTORY_MESSAGES);
            for (int i = start; i < existingMessages.size(); i++) {
                AiChatMessage m = existingMessages.get(i);
                historyPayload.add(Map.of(
                        "role", "AI".equalsIgnoreCase(m.getSender()) ? "assistant" : "user",
                        "content", m.getContent()
                ));
            }
            if (request.getCurrentSetId() != null && session.getContextSetId() == null) {
                session.setContextSetId(request.getCurrentSetId());
            }
        } else {
            String autoTitle = buildFallbackSessionTitle(prompt);
            session = sessionRepository.save(AiChatSession.builder()
                    .userId(userId)
                    .contextSetId(request.getCurrentSetId())
                    .title(autoTitle)
                    .build());
        }

        AiChatMessage userMessage = messageRepository.save(AiChatMessage.builder()
                .session(session)
                .sender("USER")
                .content(prompt)
                .intent("GENERAL_CHAT")
                .build());

        Long effectiveSetId = request.getCurrentSetId() != null
                ? request.getCurrentSetId()
                : session.getContextSetId();
        String setTitle = null;
        List<Map<String, String>> cardContext = new ArrayList<>();

        if (effectiveSetId != null) {
            FlashcardSet set = flashcardSetRepository.findByIdAndDeletedAtIsNull(effectiveSetId).orElse(null);
            if (set != null && canUserReadSet(set, userId)) {
                setTitle = set.getTitle();
                List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(set.getId());
                int limit = Math.min(cards.size(), MAX_CONTEXT_CARDS);
                for (int i = 0; i < limit; i++) {
                    Flashcard c = cards.get(i);
                    cardContext.add(Map.of(
                            "term", c.getTerm() != null ? c.getTerm() : "",
                            "definition", c.getDefinition() != null ? c.getDefinition() : ""
                    ));
                }
            }
        }

        AiChatClient.AiChatReplyResult replyResult = aiChatClient.requestReply(
                session.getId(),
                userId,
                effectiveSetId,
                prompt,
                setTitle,
                cardContext,
                List.of(),
                historyPayload
        );

        AiChatMessage aiMessage = messageRepository.save(AiChatMessage.builder()
                .session(session)
                .sender("AI")
                .content(replyResult.getReply())
                .intent(replyResult.getIntent())
                .generatedSetJson(replyResult.getSuggestedSet())
                .build());

        if (isNewSession && replyResult.getSessionTitle() != null && !replyResult.getSessionTitle().isBlank()) {
            String summarizedTitle = replyResult.getSessionTitle().trim();
            if (!summarizedTitle.equalsIgnoreCase(prompt.replaceAll("[.?!…]+$", "").trim())) {
                session.setTitle(summarizedTitle.length() > 150 ? summarizedTitle.substring(0, 150) : summarizedTitle);
            }
        }

        session.setUpdatedAt(Instant.now());
        session = sessionRepository.save(session);

        return SendChatMessageResponse.builder()
                .session(toSessionSummary(session))
                .userMessage(toMessageItem(userMessage))
                .aiMessage(toMessageItem(aiMessage))
                .build();
    }

    private String buildFallbackSessionTitle(String prompt) {
        if (prompt == null || prompt.isBlank()) {
            return "Cuộc Trò Chuyện Mới";
        }
        String cleaned = prompt.trim().replaceAll("\\s+", " ");
        cleaned = cleaned.replaceFirst(
                "(?i)^(xin chào|chào bạn|chào|bạn ơi|ơi|emind ơi)[\\s,]*",
                ""
        );
        cleaned = cleaned.replaceFirst(
                "(?i)^(làm ơn|vui lòng|hãy|có thể|viết cho (t|tôi|mình|mk|em)|tìm cho (t|tôi|mình|mk|em)|"
                        + "liệt kê cho (t|tôi|mình|mk|em)|cho (t|tôi|mình|mk|em)|giải thích giúp (t|tôi|mình|mk|em)|"
                        + "giải thích cho (t|tôi|mình|mk|em)|giải thích|liệt kê|viết|tìm)\\s+",
                ""
        );
        cleaned = cleaned.replaceFirst("(?i)^((1|một)\\s+số|vài|một\\s+vài|các|những)\\s+", "");
        cleaned = cleaned.replaceFirst("(?i)\\s+(nhé|nha|với|đi|ạ|giúp (t|tôi|mình|mk)|cho (t|tôi|mình|mk))[.?!…]*$", "");
        cleaned = cleaned.replaceAll("^[\\s.,?!;:\"'“”]+|[\\s.,?!;:\"'“”]+$", "");
        if (cleaned.isBlank()) {
            return "Cuộc Trò Chuyện Mới";
        }
        String[] words = cleaned.split("\\s+");
        int maxWords = Math.min(words.length, 7);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < maxWords; i++) {
            if (i > 0) sb.append(' ');
            String w = words[i];
            if (w.matches("[A-Z0-9]{2,}") || w.matches("[A-Z]\\d+")) {
                sb.append(w);
            } else {
                sb.append(Character.toUpperCase(w.charAt(0)));
                if (w.length() > 1) sb.append(w.substring(1));
            }
        }
        String result = sb.toString().trim();
        return result.length() > 150 ? result.substring(0, 150) : result;
    }

    private AiChatSession requireOwnedSession(Long userId, Long sessionId) {
        return sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy cuộc trò chuyện"));
    }

    private boolean canUserReadSet(FlashcardSet set, Long userId) {
        if (set.getVisibility() == Visibility.PUBLIC || set.getVisibility() == Visibility.LINK_ONLY) {
            return true;
        }
        return set.getOwner() != null && set.getOwner().getId().equals(userId);
    }

    private ChatSessionSummaryResponse toSessionSummary(AiChatSession session) {
        return ChatSessionSummaryResponse.builder()
                .id(session.getId())
                .contextSetId(session.getContextSetId())
                .title(session.getTitle())
                .createdAt(session.getCreatedAt())
                .updatedAt(session.getUpdatedAt())
                .build();
    }

    private ChatMessageItemResponse toMessageItem(AiChatMessage message) {
        return ChatMessageItemResponse.builder()
                .id(message.getId())
                .sender(message.getSender())
                .content(message.getContent())
                .intent(message.getIntent())
                .generatedSet(message.getGeneratedSetJson())
                .createdAt(message.getCreatedAt())
                .build();
    }
}
