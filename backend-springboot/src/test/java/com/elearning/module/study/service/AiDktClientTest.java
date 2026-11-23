package com.elearning.module.study.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class AiDktClientTest {

    private MockRestServiceServer mockServer;
    private AiDktClient aiDktClient;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl("http://localhost:8000");
        mockServer = MockRestServiceServer.bindTo(builder).build();
        aiDktClient = new AiDktClient(builder.build());
    }

    @Test
    void predictMastery_success_parsesFastApiDktResponse() {
        String fastApiJson = """
                {
                  "user_id": 1,
                  "set_id": 10,
                  "mastery_scores": {
                    "101": 0.9207,
                    "102": 0.1426,
                    "103": 0.578
                  },
                  "overall_mastery": 0.5471,
                  "weak_card_ids": [102, 103],
                  "model_version": "dkt-lstm-v1.0",
                  "inference_time_ms": 4.581
                }
                """;

        mockServer.expect(requestTo("http://localhost:8000/dkt/predict"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess(fastApiJson, MediaType.APPLICATION_JSON));

        AiDktClient.DktPredictApiRequest req = AiDktClient.DktPredictApiRequest.builder()
                .userId(1L)
                .setId(10L)
                .history(List.of(
                        AiDktClient.DktInteractionPayload.builder().cardId(101L).correct(true).build(),
                        AiDktClient.DktInteractionPayload.builder().cardId(102L).correct(false).build()
                ))
                .targetCardIds(List.of(101L, 102L, 103L))
                .build();

        Optional<AiDktClient.DktPredictApiResponse> result = aiDktClient.predictMastery(req);

        assertThat(result).isPresent();
        AiDktClient.DktPredictApiResponse resp = result.get();
        assertThat(resp.getModelVersion()).isEqualTo("dkt-lstm-v1.0");
        assertThat(resp.getOverallMastery()).isEqualTo(0.5471);
        assertThat(resp.getMasteryScores()).containsEntry(101L, 0.9207).containsEntry(102L, 0.1426);
        assertThat(resp.getWeakCardIds()).containsExactly(102L, 103L);
        mockServer.verify();
    }

    @Test
    void predictMastery_serverError_returnsEmptyGracefullyForFallback() {
        mockServer.expect(requestTo("http://localhost:8000/dkt/predict"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withServerError());

        AiDktClient.DktPredictApiRequest req = AiDktClient.DktPredictApiRequest.builder()
                .userId(1L)
                .setId(10L)
                .build();

        assertThat(aiDktClient.predictMastery(req)).isEmpty();
        mockServer.verify();
    }

    @Test
    void predictMastery_connectionTimeout_returnsEmptyGracefullyForFallback() {
        mockServer.expect(requestTo("http://localhost:8000/dkt/predict"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(request -> {
                    throw new ResourceAccessException("Read timed out");
                });

        AiDktClient.DktPredictApiRequest req = AiDktClient.DktPredictApiRequest.builder()
                .userId(1L)
                .setId(10L)
                .build();

        assertThat(aiDktClient.predictMastery(req)).isEmpty();
        mockServer.verify();
    }
}
