package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.Map;

/**
 * Study card item payload matching Spring Boot {@code StudyCardItemResponse},
 * populated from either remote API or local RoomDB + {@code LocalFsrsCalculator}.
 */
public class StudyCardItemDto {

    @SerializedName("cardId")
    private Long cardId;

    @SerializedName("setId")
    private Long setId;

    @SerializedName("setTitle")
    private String setTitle;

    @SerializedName("term")
    private String term;

    @SerializedName("definition")
    private String definition;

    @SerializedName("hint")
    private String hint;

    @SerializedName("imageUrl")
    private String imageUrl;

    @SerializedName("audioUrl")
    private String audioUrl;

    @SerializedName("conceptTag")
    private String conceptTag;

    @SerializedName("orderIndex")
    private Integer orderIndex;

    @SerializedName("starred")
    private boolean starred;

    @SerializedName("state")
    private String state;

    @SerializedName("stateCode")
    private int stateCode;

    @SerializedName("stability")
    private double stability;

    @SerializedName("difficulty")
    private double difficulty;

    @SerializedName("retrievability")
    private double retrievability;

    @SerializedName("reps")
    private int reps;

    @SerializedName("lapses")
    private int lapses;

    @SerializedName("lastReviewAt")
    private String lastReviewAt;

    @SerializedName("nextReviewAt")
    private String nextReviewAt;

    @SerializedName("due")
    private boolean due;

    @SerializedName("dktMasteryProb")
    private double dktMasteryProb;

    @SerializedName("weak")
    private boolean weak;

    @SerializedName("priorityReason")
    private String priorityReason;

    @SerializedName("intervalPreviews")
    private Map<Integer, IntervalPreviewDto> intervalPreviews;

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

    public String getSetTitle() {
        return setTitle;
    }

    public void setSetTitle(String setTitle) {
        this.setTitle = setTitle;
    }

    public String getTerm() {
        return term;
    }

    public void setTerm(String term) {
        this.term = term;
    }

    public String getDefinition() {
        return definition;
    }

    public void setDefinition(String definition) {
        this.definition = definition;
    }

    public String getHint() {
        return hint;
    }

    public void setHint(String hint) {
        this.hint = hint;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public String getAudioUrl() {
        return audioUrl;
    }

    public void setAudioUrl(String audioUrl) {
        this.audioUrl = audioUrl;
    }

    public String getConceptTag() {
        return conceptTag;
    }

    public void setConceptTag(String conceptTag) {
        this.conceptTag = conceptTag;
    }

    public Integer getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(Integer orderIndex) {
        this.orderIndex = orderIndex;
    }

    public boolean isStarred() {
        return starred;
    }

    public void setStarred(boolean starred) {
        this.starred = starred;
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

    public double getRetrievability() {
        return retrievability;
    }

    public void setRetrievability(double retrievability) {
        this.retrievability = retrievability;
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

    public boolean isDue() {
        return due;
    }

    public void setDue(boolean due) {
        this.due = due;
    }

    public double getDktMasteryProb() {
        return dktMasteryProb;
    }

    public void setDktMasteryProb(double dktMasteryProb) {
        this.dktMasteryProb = dktMasteryProb;
    }

    public boolean isWeak() {
        return weak;
    }

    public void setWeak(boolean weak) {
        this.weak = weak;
    }

    public String getPriorityReason() {
        return priorityReason;
    }

    public void setPriorityReason(String priorityReason) {
        this.priorityReason = priorityReason;
    }

    public Map<Integer, IntervalPreviewDto> getIntervalPreviews() {
        return intervalPreviews;
    }

    public void setIntervalPreviews(Map<Integer, IntervalPreviewDto> intervalPreviews) {
        this.intervalPreviews = intervalPreviews;
    }
}
