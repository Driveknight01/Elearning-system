package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Response matching Spring Boot {@code SyncBatchReviewResponse}.
 */
public class SyncBatchReviewResponseDto {

    @SerializedName("totalReceived")
    private int totalReceived;

    @SerializedName("processedCount")
    private int processedCount;

    @SerializedName("skippedCount")
    private int skippedCount;

    @SerializedName("affectedSetIds")
    private List<Long> affectedSetIds;

    @SerializedName("results")
    private List<StudyReviewResponseDto> results;

    public int getTotalReceived() {
        return totalReceived;
    }

    public int getProcessedCount() {
        return processedCount;
    }

    public int getSkippedCount() {
        return skippedCount;
    }

    public List<Long> getAffectedSetIds() {
        return affectedSetIds;
    }

    public List<StudyReviewResponseDto> getResults() {
        return results;
    }
}
