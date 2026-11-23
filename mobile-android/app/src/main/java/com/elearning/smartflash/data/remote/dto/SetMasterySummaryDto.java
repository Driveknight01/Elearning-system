package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;
import java.util.Map;

/**
 * Response matching Spring Boot {@code SetMasterySummaryResponse}.
 */
public class SetMasterySummaryDto {

    @SerializedName("setId")
    private Long setId;

    @SerializedName("setTitle")
    private String setTitle;

    @SerializedName("totalCards")
    private int totalCards;

    @SerializedName("masteredCount")
    private int masteredCount;

    @SerializedName("learningCount")
    private int learningCount;

    @SerializedName("newCount")
    private int newCount;

    @SerializedName("dueCount")
    private int dueCount;

    @SerializedName("weakCount")
    private int weakCount;

    @SerializedName("overallMastery")
    private double overallMastery;

    @SerializedName("weakCardIds")
    private List<Long> weakCardIds;

    @SerializedName("cardMasteries")
    private Map<Long, Double> cardMasteries;

    @SerializedName("dktModelVersion")
    private String dktModelVersion;

    @SerializedName("dktFallbackActive")
    private boolean dktFallbackActive;

    @SerializedName("updatedAt")
    private String updatedAt;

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

    public int getTotalCards() {
        return totalCards;
    }

    public void setTotalCards(int totalCards) {
        this.totalCards = totalCards;
    }

    public int getMasteredCount() {
        return masteredCount;
    }

    public void setMasteredCount(int masteredCount) {
        this.masteredCount = masteredCount;
    }

    public int getLearningCount() {
        return learningCount;
    }

    public void setLearningCount(int learningCount) {
        this.learningCount = learningCount;
    }

    public int getNewCount() {
        return newCount;
    }

    public void setNewCount(int newCount) {
        this.newCount = newCount;
    }

    public int getDueCount() {
        return dueCount;
    }

    public void setDueCount(int dueCount) {
        this.dueCount = dueCount;
    }

    public int getWeakCount() {
        return weakCount;
    }

    public void setWeakCount(int weakCount) {
        this.weakCount = weakCount;
    }

    public double getOverallMastery() {
        return overallMastery;
    }

    public void setOverallMastery(double overallMastery) {
        this.overallMastery = overallMastery;
    }

    public List<Long> getWeakCardIds() {
        return weakCardIds;
    }

    public void setWeakCardIds(List<Long> weakCardIds) {
        this.weakCardIds = weakCardIds;
    }

    public Map<Long, Double> getCardMasteries() {
        return cardMasteries;
    }

    public void setCardMasteries(Map<Long, Double> cardMasteries) {
        this.cardMasteries = cardMasteries;
    }

    public String getDktModelVersion() {
        return dktModelVersion;
    }

    public void setDktModelVersion(String dktModelVersion) {
        this.dktModelVersion = dktModelVersion;
    }

    public boolean isDktFallbackActive() {
        return dktFallbackActive;
    }

    public void setDktFallbackActive(boolean dktFallbackActive) {
        this.dktFallbackActive = dktFallbackActive;
    }

    public String getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }
}
