package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

/**
 * Preview of the next scheduled interval for one FSRS rating button.
 */
public class IntervalPreviewDto {

    @SerializedName("rating")
    private String rating;

    @SerializedName("ratingCode")
    private int ratingCode;

    @SerializedName("nextState")
    private String nextState;

    @SerializedName("scheduledDays")
    private int scheduledDays;

    @SerializedName("scheduledSeconds")
    private long scheduledSeconds;

    @SerializedName("label")
    private String label;

    public IntervalPreviewDto() {
    }

    public IntervalPreviewDto(
            String rating,
            int ratingCode,
            String nextState,
            int scheduledDays,
            long scheduledSeconds,
            String label
    ) {
        this.rating = rating;
        this.ratingCode = ratingCode;
        this.nextState = nextState;
        this.scheduledDays = scheduledDays;
        this.scheduledSeconds = scheduledSeconds;
        this.label = label;
    }

    public String getRating() {
        return rating;
    }

    public int getRatingCode() {
        return ratingCode;
    }

    public String getNextState() {
        return nextState;
    }

    public int getScheduledDays() {
        return scheduledDays;
    }

    public long getScheduledSeconds() {
        return scheduledSeconds;
    }

    public String getLabel() {
        return label;
    }
}
