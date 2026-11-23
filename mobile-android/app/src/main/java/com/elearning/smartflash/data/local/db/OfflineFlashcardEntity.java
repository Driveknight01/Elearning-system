package com.elearning.smartflash.data.local.db;

import androidx.room.Entity;
import androidx.room.Index;

import com.elearning.smartflash.domain.fsrs.FsrsCardState;
import com.elearning.smartflash.domain.fsrs.FsrsRating;
import com.elearning.smartflash.domain.fsrs.FsrsState;

/**
 * Cached flashcard content and local FSRS-4.5 scheduling state stored in RoomDB.
 */
@Entity(
        tableName = "offline_flashcards",
        primaryKeys = {"userId", "cardId"},
        indices = {
                @Index(value = {"userId", "setId"}),
                @Index(value = {"userId", "nextReviewAtEpochMs"})
        }
)
public class OfflineFlashcardEntity {

    private long userId;
    private long cardId;
    private long setId;
    private String setTitle;
    private String term;
    private String definition;
    private String hint;
    private String imageUrl;
    private String audioUrl;
    private String conceptTag;
    private int orderIndex;
    private boolean starred;

    private int stateCode;
    private double stability;
    private double difficulty;
    private double retrievability;
    private int elapsedDays;
    private int scheduledDays;
    private int reps;
    private int lapses;
    private Integer lastRatingCode;
    private Long lastReviewAtEpochMs;
    private long nextReviewAtEpochMs;
    private double dktMasteryProb;
    private long updatedAtEpochMs;

    public FsrsCardState toFsrsCardState() {
        FsrsRating lastRating = lastRatingCode != null ? FsrsRating.fromCode(lastRatingCode) : null;
        return FsrsCardState.builder()
                .state(FsrsState.fromCode(stateCode))
                .stability(stability)
                .difficulty(difficulty)
                .elapsedDays(elapsedDays)
                .scheduledDays(scheduledDays)
                .reps(reps)
                .lapses(lapses)
                .lastRating(lastRating)
                .lastReviewAtEpochMs(lastReviewAtEpochMs)
                .nextReviewAtEpochMs(nextReviewAtEpochMs)
                .build();
    }

    public void applyFsrsState(FsrsCardState fsrsState, double retrievabilityValue, long updatedAtMs) {
        this.stateCode = fsrsState.getState().getCode();
        this.stability = fsrsState.getStability();
        this.difficulty = fsrsState.getDifficulty();
        this.retrievability = retrievabilityValue;
        this.elapsedDays = fsrsState.getElapsedDays();
        this.scheduledDays = fsrsState.getScheduledDays();
        this.reps = fsrsState.getReps();
        this.lapses = fsrsState.getLapses();
        this.lastRatingCode = fsrsState.getLastRating() != null ? fsrsState.getLastRating().getCode() : null;
        this.lastReviewAtEpochMs = fsrsState.getLastReviewAtEpochMs();
        this.nextReviewAtEpochMs = fsrsState.getNextReviewAtEpochMs();
        this.updatedAtEpochMs = updatedAtMs;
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

    public int getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(int orderIndex) {
        this.orderIndex = orderIndex;
    }

    public boolean isStarred() {
        return starred;
    }

    public void setStarred(boolean starred) {
        this.starred = starred;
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

    public Integer getLastRatingCode() {
        return lastRatingCode;
    }

    public void setLastRatingCode(Integer lastRatingCode) {
        this.lastRatingCode = lastRatingCode;
    }

    public Long getLastReviewAtEpochMs() {
        return lastReviewAtEpochMs;
    }

    public void setLastReviewAtEpochMs(Long lastReviewAtEpochMs) {
        this.lastReviewAtEpochMs = lastReviewAtEpochMs;
    }

    public long getNextReviewAtEpochMs() {
        return nextReviewAtEpochMs;
    }

    public void setNextReviewAtEpochMs(long nextReviewAtEpochMs) {
        this.nextReviewAtEpochMs = nextReviewAtEpochMs;
    }

    public double getDktMasteryProb() {
        return dktMasteryProb;
    }

    public void setDktMasteryProb(double dktMasteryProb) {
        this.dktMasteryProb = dktMasteryProb;
    }

    public long getUpdatedAtEpochMs() {
        return updatedAtEpochMs;
    }

    public void setUpdatedAtEpochMs(long updatedAtEpochMs) {
        this.updatedAtEpochMs = updatedAtEpochMs;
    }
}
