package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveTeamStandingResponse {

    private int rank;
    private int teamIndex;
    private String teamName;
    private int currentProgress;
    private int targetCorrectCount;
    private int totalScore;
    private int totalCorrect;
    private int memberCount;
    private int maxSlots;
    private double progressPercent;
    private boolean finished;
    private List<String> memberNicknames;
}
