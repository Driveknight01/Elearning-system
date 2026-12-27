package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

/**
 * Response payload for {@code POST /api/v1/games/scores}.
 */
public class SubmitGameScoreResponseDto {

    @SerializedName("scoreId")
    private Long scoreId;

    @SerializedName("personalBest")
    private boolean personalBest;

    @SerializedName("bestScore")
    private Integer bestScore;

    @SerializedName("bestTimeMs")
    private Integer bestTimeMs;

    public Long getScoreId() { return scoreId; }
    public boolean isPersonalBest() { return personalBest; }
    public Integer getBestScore() { return bestScore; }
    public Integer getBestTimeMs() { return bestTimeMs; }
}
