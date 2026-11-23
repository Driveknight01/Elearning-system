package com.elearning.smartflash.data.local.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.Query;

import java.util.List;

/**
 * Room DAO managing queued offline flashcard review logs for batch synchronization.
 */
@Dao
public interface OfflineReviewLogDao {

    @Insert
    long insertLog(OfflineReviewLogEntity log);

    @Query("SELECT * FROM offline_review_logs " +
            "WHERE userId = :userId AND syncStatus IN (0, 2) " +
            "ORDER BY reviewedAtEpochMs ASC, localId ASC LIMIT :limit")
    List<OfflineReviewLogEntity> getPendingLogs(long userId, int limit);

    @Query("SELECT COUNT(*) FROM offline_review_logs WHERE userId = :userId AND syncStatus IN (0, 2)")
    int countPendingLogs(long userId);

    @Query("UPDATE offline_review_logs SET syncStatus = 1, lastError = NULL WHERE localId IN (:localIds)")
    void markLogsSynced(List<Long> localIds);

    @Query("UPDATE offline_review_logs SET syncStatus = 2, retryCount = retryCount + 1, lastError = :error " +
            "WHERE localId IN (:localIds)")
    void markLogsFailed(List<Long> localIds, String error);

    @Query("DELETE FROM offline_review_logs WHERE syncStatus = 1 AND createdAtEpochMs < :olderThanEpochMs")
    void deleteOldSyncedLogs(long olderThanEpochMs);
}
