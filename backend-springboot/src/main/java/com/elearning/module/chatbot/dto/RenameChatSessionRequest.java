package com.elearning.module.chatbot.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class RenameChatSessionRequest {

    @NotBlank(message = "Tên cuộc trò chuyện không được để trống")
    @Size(max = 150, message = "Tên cuộc trò chuyện tối đa 150 ký tự")
    private String title;
}
