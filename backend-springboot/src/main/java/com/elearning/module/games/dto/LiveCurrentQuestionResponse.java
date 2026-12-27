package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Active question assigned to a specific player (used for both {@code CLASSIC_LIVE}
 * and per-teammate distributed options in {@code TEAM_LIVE}).
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveCurrentQuestionResponse {

    private String participantId;
    private String teamName;
    private int roundNumber;
    private Long cardId;
    private String prompt;
    private String imageUrl;
    private List<String> options;
    private List<String> optionImageUrls;
    private int currentProgress;
    private int targetCorrectCount;
    private boolean resetOnWrong;
}
