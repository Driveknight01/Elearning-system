package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Request body matching Spring Boot {@code SyncBatchReviewRequest} (max 200 items).
 */
public class SyncBatchReviewRequestDto {

    @SerializedName("reviews")
    private List<StudyReviewRequestDto> reviews;

    public SyncBatchReviewRequestDto() {
    }

    public SyncBatchReviewRequestDto(List<StudyReviewRequestDto> reviews) {
        this.reviews = reviews;
    }

    public List<StudyReviewRequestDto> getReviews() {
        return reviews;
    }

    public void setReviews(List<StudyReviewRequestDto> reviews) {
        this.reviews = reviews;
    }
}
