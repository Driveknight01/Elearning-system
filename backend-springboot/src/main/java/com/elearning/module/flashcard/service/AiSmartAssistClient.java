package com.elearning.module.flashcard.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.config.AiServiceProperties;
import com.elearning.module.flashcard.dto.SmartAssistCardDto;
import com.elearning.module.flashcard.dto.SmartAssistGenerateResponse;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.Duration;
import java.util.Collections;
import java.util.List;

/**
 * HTTP client forwarding Smart Assist requests (prompt + optional DOCX/PDF/TXT/image attachments)
 * to Python FastAPI {@code ai-ml-service /chatbot/smart-assist/generate} powered by Gemini 2.5.
 */
@Slf4j
@Component
public class AiSmartAssistClient {

    private final RestClient restClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public AiSmartAssistClient(AiServiceProperties properties) {
        this(buildDefaultRestClient(properties));
    }

    AiSmartAssistClient(RestClient restClient) {
        this.restClient = restClient;
    }

    private static RestClient buildDefaultRestClient(AiServiceProperties properties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        int timeoutMs = Math.max(45_000, properties.getChatTimeoutMs());
        requestFactory.setConnectTimeout(Duration.ofSeconds(5));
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

    public SmartAssistGenerateResponse generateCards(
            String prompt,
            String modelTier,
            String title,
            String termLang,
            String defLang,
            String existingTermsJson,
            String selectedCardsJson,
            List<MultipartFile> files
    ) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("prompt", prompt != null ? prompt : "");
        body.add("model_tier", StringUtils.hasText(modelTier) ? modelTier : "standard");
        body.add("title", title != null ? title : "");
        body.add("term_lang", termLang != null ? termLang : "");
        body.add("def_lang", defLang != null ? defLang : "");
        body.add("existing_terms_json", StringUtils.hasText(existingTermsJson) ? existingTermsJson : "[]");
        body.add("selected_cards_json", StringUtils.hasText(selectedCardsJson) ? selectedCardsJson : "[]");

        if (files != null) {
            for (MultipartFile file : files) {
                if (file == null || file.isEmpty()) continue;
                byte[] bytes;
                try {
                    bytes = file.getBytes();
                } catch (IOException ex) {
                    throw new AppException(ErrorCode.INVALID_REQUEST, "Không thể đọc tệp đính kèm: " + file.getOriginalFilename());
                }
                String filename = StringUtils.hasText(file.getOriginalFilename()) ? file.getOriginalFilename() : "document";
                HttpHeaders headers = new HttpHeaders();
                headers.setContentType(resolveMediaType(file.getContentType()));
                ByteArrayResource resource = new ByteArrayResource(bytes) {
                    @Override
                    public String getFilename() {
                        return filename;
                    }
                };
                body.add("files", new HttpEntity<>(resource, headers));
            }
        }

        try {
            FastApiSmartAssistResponse raw = restClient.post()
                    .uri("/chatbot/smart-assist/generate")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(FastApiSmartAssistResponse.class);

            if (raw == null) {
                throw new AppException(ErrorCode.AI_SERVICE_UNAVAILABLE, "AI Service không trả về dữ liệu thẻ.");
            }

            List<SmartAssistCardDto> cards = raw.getCards() == null
                    ? Collections.emptyList()
                    : raw.getCards().stream()
                    .map(item -> SmartAssistCardDto.builder()
                            .term(item.getTerm())
                            .definition(item.getDefinition())
                            .imageUrl(item.getImageUrl())
                            .targetIndex(item.getTargetIndex())
                            .build())
                    .toList();

            return SmartAssistGenerateResponse.builder()
                    .modelUsed(raw.getModelUsed())
                    .detectedTermLang(raw.getDetectedTermLang())
                    .detectedDefLang(raw.getDetectedDefLang())
                    .cards(cards)
                    .build();
        } catch (RestClientResponseException ex) {
            String detail = extractDetailMessage(ex.getResponseBodyAsString());
            log.warn("Smart Assist AI returned {}: {}", ex.getStatusCode(), detail);
            throw new AppException(
                    ErrorCode.AI_SERVICE_UNAVAILABLE,
                    StringUtils.hasText(detail) ? detail : "Trợ lý AI gặp lỗi khi tạo thẻ. Vui lòng thử lại."
            );
        } catch (RestClientException ex) {
            log.warn("Smart Assist AI unreachable: {}", ex.getMessage());
            throw new AppException(
                    ErrorCode.AI_SERVICE_UNAVAILABLE,
                    "Không thể kết nối tới AI Service (localhost:8000). Hãy kiểm tra ai-ml-service đang chạy."
            );
        }
    }

    private MediaType resolveMediaType(String contentType) {
        if (!StringUtils.hasText(contentType)) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
        try {
            return MediaType.parseMediaType(contentType);
        } catch (Exception ex) {
            return MediaType.APPLICATION_OCTET_STREAM;
        }
    }

    private String extractDetailMessage(String responseBody) {
        if (!StringUtils.hasText(responseBody)) return "";
        try {
            JsonNode node = objectMapper.readTree(responseBody);
            if (node.has("detail")) {
                return node.get("detail").asText("");
            }
        } catch (Exception ignored) {
            // Fall through
        }
        return responseBody.length() > 200 ? responseBody.substring(0, 200) : responseBody;
    }

    @Data
    private static class FastApiSmartAssistResponse {
        @JsonProperty("model_used")
        private String modelUsed;
        @JsonProperty("detected_term_lang")
        private String detectedTermLang;
        @JsonProperty("detected_def_lang")
        private String detectedDefLang;
        private List<FastApiSmartAssistCard> cards;
    }

    @Data
    private static class FastApiSmartAssistCard {
        private String term;
        private String definition;
        @JsonProperty("image_url")
        private String imageUrl;
        @JsonProperty("target_index")
        private Integer targetIndex;
    }
}
