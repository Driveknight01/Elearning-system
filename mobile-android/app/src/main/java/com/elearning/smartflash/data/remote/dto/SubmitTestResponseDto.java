package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

/**
 * Summary response for {@code POST /api/v1/assessments/submit-test}.
 */
public class SubmitTestResponseDto {

    @SerializedName("attemptId")
    private Long attemptId;

    @SerializedName("setId")
    private Long setId;

    @SerializedName("totalQuestions")
    private int totalQuestions;

    @SerializedName("correctCount")
    private int correctCount;

    @SerializedName("scorePercent")
    private double scorePercent;

    public Long getAttemptId() { return attemptId; }
    public Long getSetId() { return setId; }
    public int getTotalQuestions() { return totalQuestions; }
    public int getCorrectCount() { return correctCount; }
    public double getScorePercent() { return scorePercent; }
}
