package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveCardStatResponse {

    private Long cardId;
    private String term;
    private String definition;
    private String prompt;
    private String correctAnswer;
    private int correctCount;
    private int wrongCount;
}
