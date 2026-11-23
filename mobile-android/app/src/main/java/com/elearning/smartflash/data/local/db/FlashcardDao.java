package com.elearning.smartflash.data.local.db;

import androidx.room.Dao;
import androidx.room.Insert;
import androidx.room.OnConflictStrategy;
import androidx.room.Query;

import java.util.List;

/**
 * Room DAO for cached flashcard sets, cards, and local FSRS memory states.
 */
@Dao
public interface FlashcardDao {

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    void upsertSet(OfflineFlashcardSetEntity setEntity);

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    void upsertCards(List<OfflineFlashcardEntity> cards);

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    void upsertCard(OfflineFlashcardEntity card);

    @Query("SELECT * FROM offline_flashcard_sets WHERE userId = :userId AND setId = :setId LIMIT 1")
    OfflineFlashcardSetEntity getSet(long userId, long setId);

    @Query("SELECT * FROM offline_flashcard_sets WHERE userId = :userId ORDER BY syncedAtEpochMs DESC")
    List<OfflineFlashcardSetEntity> getDownloadedSets(long userId);

    @Query("SELECT * FROM offline_flashcards WHERE userId = :userId AND setId = :setId ORDER BY orderIndex ASC, cardId ASC")
    List<OfflineFlashcardEntity> getCardsBySet(long userId, long setId);

    @Query("SELECT * FROM offline_flashcards WHERE userId = :userId AND setId = :setId " +
            "AND (stateCode = 0 OR nextReviewAtEpochMs <= :nowEpochMs) " +
            "ORDER BY CASE WHEN stateCode = 0 THEN 1 ELSE 0 END ASC, nextReviewAtEpochMs ASC, dktMasteryProb ASC " +
            "LIMIT :limit")
    List<OfflineFlashcardEntity> getDueOrNewCardsForSet(long userId, long setId, long nowEpochMs, int limit);

    @Query("SELECT * FROM offline_flashcards WHERE userId = :userId " +
            "AND stateCode != 0 AND nextReviewAtEpochMs <= :nowEpochMs " +
            "ORDER BY nextReviewAtEpochMs ASC, dktMasteryProb ASC LIMIT :limit")
    List<OfflineFlashcardEntity> getAllDueCards(long userId, long nowEpochMs, int limit);

    @Query("SELECT * FROM offline_flashcards WHERE userId = :userId AND cardId = :cardId LIMIT 1")
    OfflineFlashcardEntity getCard(long userId, long cardId);

    @Query("UPDATE offline_flashcards SET " +
            "stateCode = :stateCode, stability = :stability, difficulty = :difficulty, " +
            "retrievability = :retrievability, elapsedDays = :elapsedDays, scheduledDays = :scheduledDays, " +
            "reps = :reps, lapses = :lapses, lastRatingCode = :lastRatingCode, " +
            "lastReviewAtEpochMs = :lastReviewAtEpochMs, nextReviewAtEpochMs = :nextReviewAtEpochMs, " +
            "dktMasteryProb = :dktMasteryProb, updatedAtEpochMs = :updatedAtEpochMs " +
            "WHERE userId = :userId AND cardId = :cardId")
    void updateCardProgress(
            long userId,
            long cardId,
            int stateCode,
            double stability,
            double difficulty,
            double retrievability,
            int elapsedDays,
            int scheduledDays,
            int reps,
            int lapses,
            Integer lastRatingCode,
            Long lastReviewAtEpochMs,
            long nextReviewAtEpochMs,
            double dktMasteryProb,
            long updatedAtEpochMs
    );

    @Query("SELECT COUNT(*) FROM offline_flashcards WHERE userId = :userId AND setId = :setId")
    int countCardsInSet(long userId, long setId);

    @Query("SELECT COUNT(*) FROM offline_flashcards WHERE userId = :userId AND setId = :setId " +
            "AND stateCode != 0 AND nextReviewAtEpochMs <= :nowEpochMs")
    int countDueCardsInSet(long userId, long setId, long nowEpochMs);

    @Query("DELETE FROM offline_flashcards WHERE userId = :userId AND setId = :setId")
    void deleteCardsBySet(long userId, long setId);

    @Query("DELETE FROM offline_flashcard_sets WHERE userId = :userId AND setId = :setId")
    void deleteSet(long userId, long setId);
}
