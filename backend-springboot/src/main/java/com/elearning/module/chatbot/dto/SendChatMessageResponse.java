package com.elearning.module.chatbot.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SendChatMessageResponse {

    private ChatSessionSummaryResponse session;
    private ChatMessageItemResponse userMessage;
    private ChatMessageItemResponse aiMessage;
}
