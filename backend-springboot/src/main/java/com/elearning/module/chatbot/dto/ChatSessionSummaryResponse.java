package com.elearning.module.chatbot.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatSessionSummaryResponse {

    private Long id;
    private Long contextSetId;
    private String title;
    private Instant createdAt;
    private Instant updatedAt;
}
