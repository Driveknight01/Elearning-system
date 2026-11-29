package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveAttemptReviewResponse {

    private Long cardId;
    private String term;
    private String definition;
    private String prompt;
    private String correctAnswer;
    private String selectedAnswer;
    private boolean correct;
    private String participantId;
    private String teamName;
}
