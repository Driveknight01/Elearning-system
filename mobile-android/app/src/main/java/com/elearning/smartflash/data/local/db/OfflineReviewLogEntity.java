package com.elearning.smartflash.data.local.db;

import androidx.room.Entity;
import androidx.room.Index;
import androidx.room.PrimaryKey;

/**
 * Queued offline flashcard review interaction waiting to be synced to
 * Spring Boot {@code POST /api/v1/study/sync-batch} by {@code WorkManagerSync}.
 */
@Entity(
        tableName = "offline_review_logs",
        indices = {
                @Index(value = {"syncStatus", "userId", "reviewedAtEpochMs"})
        }
)
public class OfflineReviewLogEntity {

    public static final int SYNC_STATUS_PENDING = 0;
    public static final int SYNC_STATUS_SYNCED = 1;
    public static final int SYNC_STATUS_FAILED = 2;

    @PrimaryKey(autoGenerate = true)
    private long localId;

    private long userId;
    private long cardId;
    private long setId;
    private int rating;
    private int responseTimeMs;
    private String studyMode;
    private long reviewedAtEpochMs;
    private String shareToken;

    private int syncStatus;
    private int retryCount;
    private String lastError;
    private long createdAtEpochMs;

    public long getLocalId() {
        return localId;
    }

    public void setLocalId(long localId) {
        this.localId = localId;
    }

    public long getUserId() {
        return userId;
    }

    public void setUserId(long userId) {
        this.userId = userId;
    }

    public long getCardId() {
        return cardId;
    }

    public void setCardId(long cardId) {
        this.cardId = cardId;
    }

    public long getSetId() {
        return setId;
    }

    public void setSetId(long setId) {
        this.setId = setId;
    }

    public int getRating() {
        return rating;
    }

    public void setRating(int rating) {
        this.rating = rating;
    }

    public int getResponseTimeMs() {
        return responseTimeMs;
    }

    public void setResponseTimeMs(int responseTimeMs) {
        this.responseTimeMs = responseTimeMs;
    }

    public String getStudyMode() {
        return studyMode;
    }

    public void setStudyMode(String studyMode) {
        this.studyMode = studyMode;
    }

    public long getReviewedAtEpochMs() {
        return reviewedAtEpochMs;
    }

    public void setReviewedAtEpochMs(long reviewedAtEpochMs) {
        this.reviewedAtEpochMs = reviewedAtEpochMs;
    }

    public String getShareToken() {
        return shareToken;
    }

    public void setShareToken(String shareToken) {
        this.shareToken = shareToken;
    }

    public int getSyncStatus() {
        return syncStatus;
    }

    public void setSyncStatus(int syncStatus) {
        this.syncStatus = syncStatus;
    }

    public int getRetryCount() {
        return retryCount;
    }

    public void setRetryCount(int retryCount) {
        this.retryCount = retryCount;
    }

    public String getLastError() {
        return lastError;
    }

    public void setLastError(String lastError) {
        this.lastError = lastError;
    }

    public long getCreatedAtEpochMs() {
        return createdAtEpochMs;
    }

    public void setCreatedAtEpochMs(long createdAtEpochMs) {
        this.createdAtEpochMs = createdAtEpochMs;
    }
}
