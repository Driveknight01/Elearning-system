package com.elearning.smartflash.domain.fsrs;

import java.util.Objects;

/**
 * Immutable snapshot of a card's FSRS-4.5 memory and scheduling state for offline computation.
 */
public final class FsrsCardState {

    private final FsrsState state;
    private final double stability;
    private final double difficulty;
    private final int elapsedDays;
    private final int scheduledDays;
    private final int reps;
    private final int lapses;
    private final FsrsRating lastRating;
    private final Long lastReviewAtEpochMs;
    private final long nextReviewAtEpochMs;

    private FsrsCardState(Builder builder) {
        this.state = Objects.requireNonNull(builder.state, "state must not be null");
        this.stability = builder.stability;
        this.difficulty = builder.difficulty;
        this.elapsedDays = builder.elapsedDays;
        this.scheduledDays = builder.scheduledDays;
        this.reps = builder.reps;
        this.lapses = builder.lapses;
        this.lastRating = builder.lastRating;
        this.lastReviewAtEpochMs = builder.lastReviewAtEpochMs;
        this.nextReviewAtEpochMs = builder.nextReviewAtEpochMs;
    }

    public static FsrsCardState newCard(long nowEpochMs) {
        return builder()
                .state(FsrsState.NEW)
                .stability(0.0)
                .difficulty(0.0)
                .elapsedDays(0)
                .scheduledDays(0)
                .reps(0)
                .lapses(0)
                .lastRating(null)
                .lastReviewAtEpochMs(null)
                .nextReviewAtEpochMs(nowEpochMs)
                .build();
    }

    public static Builder builder() {
        return new Builder();
    }

    public FsrsState getState() {
        return state;
    }

    public double getStability() {
        return stability;
    }

    public double getDifficulty() {
        return difficulty;
    }

    public int getElapsedDays() {
        return elapsedDays;
    }

    public int getScheduledDays() {
        return scheduledDays;
    }

    public int getReps() {
        return reps;
    }

    public int getLapses() {
        return lapses;
    }

    public FsrsRating getLastRating() {
        return lastRating;
    }

    public Long getLastReviewAtEpochMs() {
        return lastReviewAtEpochMs;
    }

    public long getNextReviewAtEpochMs() {
        return nextReviewAtEpochMs;
    }

    public boolean isDue(long atEpochMs) {
        return nextReviewAtEpochMs <= atEpochMs;
    }

    public static final class Builder {
        private FsrsState state = FsrsState.NEW;
        private double stability = 0.0;
        private double difficulty = 0.0;
        private int elapsedDays = 0;
        private int scheduledDays = 0;
        private int reps = 0;
        private int lapses = 0;
        private FsrsRating lastRating;
        private Long lastReviewAtEpochMs;
        private long nextReviewAtEpochMs;

        private Builder() {
        }

        public Builder state(FsrsState state) {
            this.state = state;
            return this;
        }

        public Builder stability(double stability) {
            this.stability = stability;
            return this;
        }

        public Builder difficulty(double difficulty) {
            this.difficulty = difficulty;
            return this;
        }

        public Builder elapsedDays(int elapsedDays) {
            this.elapsedDays = elapsedDays;
            return this;
        }

        public Builder scheduledDays(int scheduledDays) {
            this.scheduledDays = scheduledDays;
            return this;
        }

        public Builder reps(int reps) {
            this.reps = reps;
            return this;
        }

        public Builder lapses(int lapses) {
            this.lapses = lapses;
            return this;
        }

        public Builder lastRating(FsrsRating lastRating) {
            this.lastRating = lastRating;
            return this;
        }

        public Builder lastReviewAtEpochMs(Long lastReviewAtEpochMs) {
            this.lastReviewAtEpochMs = lastReviewAtEpochMs;
            return this;
        }

        public Builder nextReviewAtEpochMs(long nextReviewAtEpochMs) {
            this.nextReviewAtEpochMs = nextReviewAtEpochMs;
            return this;
        }

        public FsrsCardState build() {
            return new FsrsCardState(this);
        }
    }
}
