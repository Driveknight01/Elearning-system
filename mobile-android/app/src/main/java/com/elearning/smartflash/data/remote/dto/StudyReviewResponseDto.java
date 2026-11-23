package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.Map;

/**
 * Response matching Spring Boot {@code StudyReviewResponse}, with a transient flag
 * indicating whether the review was queued offline in RoomDB.
 */
public class StudyReviewResponseDto {

    @SerializedName("cardId")
    private Long cardId;

    @SerializedName("setId")
    private Long setId;

    @SerializedName("rating")
    private String rating;

    @SerializedName("ratingCode")
    private int ratingCode;

    @SerializedName("state")
    private String state;

    @SerializedName("stateCode")
    private int stateCode;

    @SerializedName("stability")
    private double stability;

    @SerializedName("difficulty")
    private double difficulty;

    @SerializedName("retrievabilityBeforeReview")
    private double retrievabilityBeforeReview;

    @SerializedName("elapsedDays")
    private int elapsedDays;

    @SerializedName("scheduledDays")
    private int scheduledDays;

    @SerializedName("scheduledSeconds")
    private long scheduledSeconds;

    @SerializedName("scheduledLabel")
    private String scheduledLabel;

    @SerializedName("reps")
    private int reps;

    @SerializedName("lapses")
    private int lapses;

    @SerializedName("lastReviewAt")
    private String lastReviewAt;

    @SerializedName("nextReviewAt")
    private String nextReviewAt;

    @SerializedName("dktMasteryProb")
    private double dktMasteryProb;

    @SerializedName("dktAsyncTriggered")
    private boolean dktAsyncTriggered;

    @SerializedName("nextIntervalPreviews")
    private Map<Integer, IntervalPreviewDto> nextIntervalPreviews;

    private transient boolean queuedOffline;

    public Long getCardId() {
        return cardId;
    }

    public void setCardId(Long cardId) {
        this.cardId = cardId;
    }

    public Long getSetId() {
        return setId;
    }

    public void setSetId(Long setId) {
        this.setId = setId;
    }

    public String getRating() {
        return rating;
    }

    public void setRating(String rating) {
        this.rating = rating;
    }

    public int getRatingCode() {
        return ratingCode;
    }

    public void setRatingCode(int ratingCode) {
        this.ratingCode = ratingCode;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public int getStateCode() {
        return stateCode;
    }

    public void setStateCode(int stateCode) {
        this.stateCode = stateCode;
    }

    public double getStability() {
        return stability;
    }

    public void setStability(double stability) {
        this.stability = stability;
    }

    public double getDifficulty() {
        return difficulty;
    }

    public void setDifficulty(double difficulty) {
        this.difficulty = difficulty;
    }

    public double getRetrievabilityBeforeReview() {
        return retrievabilityBeforeReview;
    }

    public void setRetrievabilityBeforeReview(double retrievabilityBeforeReview) {
        this.retrievabilityBeforeReview = retrievabilityBeforeReview;
    }

    public int getElapsedDays() {
        return elapsedDays;
    }

    public void setElapsedDays(int elapsedDays) {
        this.elapsedDays = elapsedDays;
    }

    public int getScheduledDays() {
        return scheduledDays;
    }

    public void setScheduledDays(int scheduledDays) {
        this.scheduledDays = scheduledDays;
    }

    public long getScheduledSeconds() {
        return scheduledSeconds;
    }

    public void setScheduledSeconds(long scheduledSeconds) {
        this.scheduledSeconds = scheduledSeconds;
    }

    public String getScheduledLabel() {
        return scheduledLabel;
    }

    public void setScheduledLabel(String scheduledLabel) {
        this.scheduledLabel = scheduledLabel;
    }

    public int getReps() {
        return reps;
    }

    public void setReps(int reps) {
        this.reps = reps;
    }

    public int getLapses() {
        return lapses;
    }

    public void setLapses(int lapses) {
        this.lapses = lapses;
    }

    public String getLastReviewAt() {
        return lastReviewAt;
    }

    public void setLastReviewAt(String lastReviewAt) {
        this.lastReviewAt = lastReviewAt;
    }

    public String getNextReviewAt() {
        return nextReviewAt;
    }

    public void setNextReviewAt(String nextReviewAt) {
        this.nextReviewAt = nextReviewAt;
    }

    public double getDktMasteryProb() {
        return dktMasteryProb;
    }

    public void setDktMasteryProb(double dktMasteryProb) {
        this.dktMasteryProb = dktMasteryProb;
    }

    public boolean isDktAsyncTriggered() {
        return dktAsyncTriggered;
    }

    public void setDktAsyncTriggered(boolean dktAsyncTriggered) {
        this.dktAsyncTriggered = dktAsyncTriggered;
    }

    public Map<Integer, IntervalPreviewDto> getNextIntervalPreviews() {
        return nextIntervalPreviews;
    }

    public void setNextIntervalPreviews(Map<Integer, IntervalPreviewDto> nextIntervalPreviews) {
        this.nextIntervalPreviews = nextIntervalPreviews;
    }

    public boolean isQueuedOffline() {
        return queuedOffline;
    }

    public void setQueuedOffline(boolean queuedOffline) {
        this.queuedOffline = queuedOffline;
    }
}
