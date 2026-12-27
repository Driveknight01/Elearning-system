package com.elearning.module.chatbot.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SendChatMessageRequest {

    private Long sessionId;

    private Long currentSetId;

    @NotBlank(message = "Nội dung câu hỏi không được để trống")
    @Size(max = 4000, message = "Nội dung câu hỏi tối đa 4000 ký tự")
    private String userPrompt;
}
