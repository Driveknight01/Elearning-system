package com.elearning.smartflash.data.local.db;

import androidx.room.Entity;

/**
 * Cached flashcard set metadata stored in RoomDB for offline study sessions.
 */
@Entity(
        tableName = "offline_flashcard_sets",
        primaryKeys = {"userId", "setId"}
)
public class OfflineFlashcardSetEntity {

    private long userId;
    private long setId;
    private String title;
    private String description;
    private String termLang;
    private String defLang;
    private String shareToken;
    private int totalCards;
    private double overallMastery;
    private String dktModelVersion;
    private boolean dktFallbackActive;
    private long syncedAtEpochMs;

    public long getUserId() {
        return userId;
    }

    public void setUserId(long userId) {
        this.userId = userId;
    }

    public long getSetId() {
        return setId;
    }

    public void setSetId(long setId) {
        this.setId = setId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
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

    public String getShareToken() {
        return shareToken;
    }

    public void setShareToken(String shareToken) {
        this.shareToken = shareToken;
    }

    public int getTotalCards() {
        return totalCards;
    }

    public void setTotalCards(int totalCards) {
        this.totalCards = totalCards;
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

    public long getSyncedAtEpochMs() {
        return syncedAtEpochMs;
    }

    public void setSyncedAtEpochMs(long syncedAtEpochMs) {
        this.syncedAtEpochMs = syncedAtEpochMs;
    }
}
