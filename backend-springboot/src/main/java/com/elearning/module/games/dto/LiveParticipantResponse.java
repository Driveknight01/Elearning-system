package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveParticipantResponse {

    private int rank;
    private String participantId;
    private Long userId;
    private String nickname;
    private String avatarUrl;
    private String teamName;
    private int score;
    private int currentProgress;
    private int correctCount;
    private int answeredCount;
    private int totalItems;
    private double progressPercent;
    private int streak;
    private int effectiveTimeMs;
    private int penaltyMs;
    private boolean finished;
    private boolean connected;
}
