package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Request body for {@code POST /api/v1/games/scores}.
 */
public class SubmitGameScoreRequestDto {

    @SerializedName("setId")
    private Long setId;

    @SerializedName("gameType")
    private String gameType;

    @SerializedName("score")
    private int score;

    @SerializedName("timeMs")
    private int timeMs;

    @SerializedName("mistakesCount")
    private int mistakesCount;

    @SerializedName("wrongCardIds")
    private List<Long> wrongCardIds;

    @SerializedName("shareToken")
    private String shareToken;

    public SubmitGameScoreRequestDto(Long setId, String gameType, int score, int timeMs,
                                     int mistakesCount, List<Long> wrongCardIds, String shareToken) {
        this.setId = setId;
        this.gameType = gameType;
        this.score = score;
        this.timeMs = Math.max(100, timeMs);
        this.mistakesCount = Math.max(0, mistakesCount);
        this.wrongCardIds = wrongCardIds;
        this.shareToken = shareToken;
    }
}
