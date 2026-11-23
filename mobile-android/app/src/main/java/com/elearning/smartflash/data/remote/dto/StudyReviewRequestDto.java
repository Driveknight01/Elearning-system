package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

/**
 * Request body matching Spring Boot {@code StudyReviewRequest}.
 */
public class StudyReviewRequestDto {

    @SerializedName("cardId")
    private Long cardId;

    @SerializedName("rating")
    private Integer rating;

    @SerializedName("responseTimeMs")
    private Integer responseTimeMs;

    @SerializedName("studyMode")
    private String studyMode;

    @SerializedName("reviewedAt")
    private String reviewedAt;

    @SerializedName("shareToken")
    private String shareToken;

    public StudyReviewRequestDto() {
    }

    public StudyReviewRequestDto(
            Long cardId,
            Integer rating,
            Integer responseTimeMs,
            String studyMode,
            String reviewedAt,
            String shareToken
    ) {
        this.cardId = cardId;
        this.rating = rating;
        this.responseTimeMs = responseTimeMs;
        this.studyMode = studyMode;
        this.reviewedAt = reviewedAt;
        this.shareToken = shareToken;
    }

    public Long getCardId() {
        return cardId;
    }

    public void setCardId(Long cardId) {
        this.cardId = cardId;
    }

    public Integer getRating() {
        return rating;
    }

    public void setRating(Integer rating) {
        this.rating = rating;
    }

    public Integer getResponseTimeMs() {
        return responseTimeMs;
    }

    public void setResponseTimeMs(Integer responseTimeMs) {
        this.responseTimeMs = responseTimeMs;
    }

    public String getStudyMode() {
        return studyMode;
    }

    public void setStudyMode(String studyMode) {
        this.studyMode = studyMode;
    }

    public String getReviewedAt() {
        return reviewedAt;
    }

    public void setReviewedAt(String reviewedAt) {
        this.reviewedAt = reviewedAt;
    }

    public String getShareToken() {
        return shareToken;
    }

    public void setShareToken(String shareToken) {
        this.shareToken = shareToken;
    }
}
