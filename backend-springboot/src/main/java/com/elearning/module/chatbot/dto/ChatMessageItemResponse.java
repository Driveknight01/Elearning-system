package com.elearning.module.chatbot.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageItemResponse {

    private Long id;
    private String sender;
    private String content;
    private String intent;
    private Map<String, Object> generatedSet;
    private Instant createdAt;
}
