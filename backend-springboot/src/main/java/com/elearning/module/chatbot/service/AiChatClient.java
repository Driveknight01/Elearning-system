package com.elearning.module.chatbot.service;

import com.elearning.config.AiServiceProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * HTTP client bridging Spring Boot to the FastAPI AI/ML microservice ({@code POST /chatbot/chat}).
 */
@Slf4j
@Component
public class AiChatClient {

    private final RestClient restClient;

    public AiChatClient(AiServiceProperties aiServiceProperties) {
        int timeoutMs = Math.max(aiServiceProperties.getChatTimeoutMs(), 35_000);
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(10));
        requestFactory.setReadTimeout(Duration.ofMillis(timeoutMs));

        this.restClient = RestClient.builder()
                .baseUrl(aiServiceProperties.getBaseUrl())
                .requestFactory(requestFactory)
                .build();
    }

    @SuppressWarnings("unchecked")
    public AiChatReplyResult requestReply(
            Long sessionId,
            Long userId,
            Long currentSetId,
            String userPrompt,
            String setTitle,
            List<Map<String, String>> cards,
            List<String> weakTerms,
            List<Map<String, String>> history
    ) {
        Map<String, Object> body = new HashMap<>();
        body.put("session_id", sessionId != null ? String.valueOf(sessionId) : null);
        body.put("user_id", userId);
        body.put("current_set_id", currentSetId);
        body.put("user_prompt", userPrompt);
        body.put("set_title", setTitle);
        body.put("cards", cards != null ? cards : List.of());
        body.put("weak_terms", weakTerms != null ? weakTerms : List.of());
        body.put("history", history != null ? history : List.of());

        try {
            Map<String, Object> response = restClient.post()
                    .uri("/chatbot/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(Map.class);

            if (response != null) {
                String reply = response.get("reply") != null
                        ? String.valueOf(response.get("reply"))
                        : "Chào bạn! Mình sẵn sàng hỗ trợ bạn học tập trên ELearner ngay bây giờ.";
                String intent = response.get("intent") != null
                        ? String.valueOf(response.get("intent"))
                        : "GENERAL_CHAT";
                Map<String, Object> suggestedSet = response.get("suggested_set") instanceof Map<?, ?> map
                        ? (Map<String, Object>) map
                        : null;
                String sessionTitle = response.get("session_title") != null
                        ? String.valueOf(response.get("session_title")).trim()
                        : null;
                if (sessionTitle != null && sessionTitle.isEmpty()) {
                    sessionTitle = null;
                }
                return AiChatReplyResult.builder()
                        .reply(reply)
                        .intent(intent)
                        .suggestedSet(suggestedSet)
                        .sessionTitle(sessionTitle)
                        .build();
            }
        } catch (Exception ex) {
            log.warn("Failed calling ai-ml-service /chatbot/chat: {}", ex.getMessage());
        }

        return AiChatReplyResult.builder()
                .reply("Chào bạn! Hiện tại trợ lý AI đang tạm thời bận hoặc gián đoạn kết nối. Bạn vui lòng thử gửi lại câu hỏi sau vài giây nhé!")
                .intent("GENERAL_CHAT")
                .suggestedSet(null)
                .sessionTitle(null)
                .build();
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AiChatReplyResult {
        private String reply;
        private String intent;
        private Map<String, Object> suggestedSet;
        private String sessionTitle;
    }
}
