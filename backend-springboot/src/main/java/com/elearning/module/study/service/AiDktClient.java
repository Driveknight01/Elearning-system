package com.elearning.module.study.service;

import com.elearning.config.AiServiceProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.time.Duration;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Non-throwing HTTP client for Python FastAPI {@code ai-ml-service} DKT inference
 * ({@code POST /dkt/predict}) with a tight timeout (default 1500ms) so study flows
 * degrade cleanly to pure-FSRS heuristic fallback whenever AI Service is unreachable.
 */
@Slf4j
@Component
public class AiDktClient {

    private final RestClient restClient;

    @Autowired
    public AiDktClient(AiServiceProperties properties) {
        this(buildDefaultRestClient(properties));
    }

    /**
     * Package-private constructor for unit testing with {@code MockRestServiceServer}.
     */
    AiDktClient(RestClient restClient) {
        this.restClient = restClient;
    }

    private static RestClient buildDefaultRestClient(AiServiceProperties properties) {
        int timeoutMs = Math.max(300, properties.getDktTimeoutMs());
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 1000)));
        requestFactory.setReadTimeout(Duration.ofMillis(timeoutMs));

        String baseUrl = properties.getBaseUrl();
        if (baseUrl != null && baseUrl.endsWith("/")) {
            baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        }

        return RestClient.builder()
                .baseUrl(baseUrl != null ? baseUrl : "http://localhost:8000")
                .requestFactory(requestFactory)
                .build();
    }

    /**
     * Requests DKT mastery prediction from Python FastAPI.
     *
     * @return {@link Optional#empty()} if the AI service times out, is offline, or returns an invalid body.
     */
    public Optional<DktPredictApiResponse> predictMastery(DktPredictApiRequest request) {
        try {
            DktPredictApiResponse response = restClient.post()
                    .uri("/dkt/predict")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(DktPredictApiResponse.class);

            if (response == null || response.getMasteryScores() == null) {
                log.warn("DKT AI service returned empty body for userId={}, setId={}",
                        request.getUserId(), request.getSetId());
                return Optional.empty();
            }
            return Optional.of(response);
        } catch (RestClientException ex) {
            log.warn("DKT AI service unavailable for userId={}, setId={} (falling back to FSRS heuristic): {}",
                    request.getUserId(), request.getSetId(), ex.getMessage());
            return Optional.empty();
        } catch (Exception ex) {
            log.warn("Unexpected error invoking DKT AI service for userId={}, setId={}: {}",
                    request.getUserId(), request.getSetId(), ex.getMessage());
            return Optional.empty();
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DktInteractionPayload {
        @JsonProperty("card_id")
        private Long cardId;

        @JsonProperty("is_correct")
        private boolean correct;

        @JsonProperty("concept_tag")
        private String conceptTag;

        @JsonProperty("response_time_ms")
        private Integer responseTimeMs;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DktPredictApiRequest {
        @JsonProperty("user_id")
        private Long userId;

        @JsonProperty("set_id")
        private Long setId;

        @Builder.Default
        @JsonProperty("history")
        private List<DktInteractionPayload> history = Collections.emptyList();

        @JsonProperty("target_card_ids")
        private List<Long> targetCardIds;

        @Builder.Default
        @JsonProperty("weak_threshold")
        private double weakThreshold = 0.60;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DktPredictApiResponse {
        @JsonProperty("user_id")
        private Long userId;

        @JsonProperty("set_id")
        private Long setId;

        @JsonProperty("mastery_scores")
        private Map<Long, Double> masteryScores;

        @JsonProperty("overall_mastery")
        private double overallMastery;

        @JsonProperty("weak_card_ids")
        private List<Long> weakCardIds;

        @JsonProperty("model_version")
        private String modelVersion;

        @JsonProperty("inference_time_ms")
        private double inferenceTimeMs;
    }
}
