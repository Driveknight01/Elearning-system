package com.elearning.smartflash.data.remote.dto;

import com.google.gson.annotations.SerializedName;

import java.util.List;

/**
 * Response matching Spring Boot {@code SmartSessionResponse}, with an additional
 * transient {@code offlineFallback} flag for UI status badges.
 */
public class SmartSessionResponseDto {

    @SerializedName("setId")
    private Long setId;

    @SerializedName("setTitle")
    private String setTitle;

    @SerializedName("termLang")
    private String termLang;

    @SerializedName("defLang")
    private String defLang;

    @SerializedName("totalCardsInSet")
    private int totalCardsInSet;

    @SerializedName("dueCount")
    private int dueCount;

    @SerializedName("weakCount")
    private int weakCount;

    @SerializedName("newCount")
    private int newCount;

    @SerializedName("overallMastery")
    private double overallMastery;

    @SerializedName("dktModelVersion")
    private String dktModelVersion;

    @SerializedName("dktFallbackActive")
    private boolean dktFallbackActive;

    @SerializedName("cards")
    private List<StudyCardItemDto> cards;

    private transient boolean offlineFallback;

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

    public String getTermLang() {
        return termLang;
    }

    public void setTermLang(String termLang) {
        this.termLang = termLang;
    }

    public String getDefLang() {
        return defLang;
    }

    public void setDefLang(String defLang) {
        this.defLang = defLang;
    }

    public int getTotalCardsInSet() {
        return totalCardsInSet;
    }

    public void setTotalCardsInSet(int totalCardsInSet) {
        this.totalCardsInSet = totalCardsInSet;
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

    public int getNewCount() {
        return newCount;
    }

    public void setNewCount(int newCount) {
        this.newCount = newCount;
    }

    public double getOverallMastery() {
        return overallMastery;
    }

    public void setOverallMastery(double overallMastery) {
        this.overallMastery = overallMastery;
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

    public List<StudyCardItemDto> getCards() {
        return cards;
    }

    public void setCards(List<StudyCardItemDto> cards) {
        this.cards = cards;
    }

    public boolean isOfflineFallback() {
        return offlineFallback;
    }

    public void setOfflineFallback(boolean offlineFallback) {
        this.offlineFallback = offlineFallback;
    }
}
