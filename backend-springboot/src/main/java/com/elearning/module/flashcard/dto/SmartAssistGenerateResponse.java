package com.elearning.module.flashcard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SmartAssistGenerateResponse {
    private String modelUsed;
    private String detectedTermLang;
    private String detectedDefLang;
    private List<SmartAssistCardDto> cards;
}
