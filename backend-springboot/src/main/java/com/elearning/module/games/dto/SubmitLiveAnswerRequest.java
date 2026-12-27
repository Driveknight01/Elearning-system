package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitLiveAnswerRequest {

    private String participantId;

    // --- CLASSIC_LIVE & TEAM_LIVE fields ---
    private Integer roundNumber;
    private Integer questionIndex;
    private Integer selectedOptionIndex;
    private String selectedAnswer;
    private Integer responseTimeMs;

    // --- MATCH_RACE_1V1 fields ---
    private Long cardId;
    private Boolean matched;
    private Integer elapsedMs;
}
