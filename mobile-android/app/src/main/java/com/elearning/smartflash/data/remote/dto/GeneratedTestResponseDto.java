package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Response payload for {@code GET /api/v1/assessments/generate-test}.
 */
public class GeneratedTestResponseDto {

    @SerializedName("setId")
    private Long setId;

    @SerializedName("setTitle")
    private String setTitle;

    @SerializedName("mode")
    private String mode;

    @SerializedName("promptSide")
    private String promptSide;

    @SerializedName("totalQuestions")
    private int totalQuestions;

    @SerializedName("adaptiveWrittenThreshold")
    private double adaptiveWrittenThreshold;

    @SerializedName("questions")
    private List<AssessmentQuestionDto> questions;

    public Long getSetId() { return setId; }
    public String getSetTitle() { return setTitle; }
    public String getMode() { return mode; }
    public String getPromptSide() { return promptSide; }
    public int getTotalQuestions() { return totalQuestions; }
    public double getAdaptiveWrittenThreshold() { return adaptiveWrittenThreshold; }
    public List<AssessmentQuestionDto> getQuestions() { return questions; }
}
