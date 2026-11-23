package com.elearning.module.study.fsrs;

import java.time.Instant;
import java.util.Objects;

/**
 * Immutable snapshot of a card's FSRS-4.5 memory and scheduling state.
 * Mirrors the FSRS columns of {@code user_card_progress} in PostgreSQL.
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
    private final Instant lastReviewAt;
    private final Instant nextReviewAt;

    private FsrsCardState(Builder builder) {
        this.state = Objects.requireNonNull(builder.state, "state must not be null");
        this.stability = builder.stability;
        this.difficulty = builder.difficulty;
        this.elapsedDays = builder.elapsedDays;
        this.scheduledDays = builder.scheduledDays;
        this.reps = builder.reps;
        this.lapses = builder.lapses;
        this.lastRating = builder.lastRating;
        this.lastReviewAt = builder.lastReviewAt;
        this.nextReviewAt = Objects.requireNonNull(builder.nextReviewAt, "nextReviewAt must not be null");

        if (!Double.isFinite(this.stability) || this.stability < 0.0) {
            throw new IllegalArgumentException("stability must be finite and >= 0, got " + this.stability);
        }
        if (!Double.isFinite(this.difficulty) || this.difficulty < 0.0 || this.difficulty > FsrsParameters.MAX_DIFFICULTY) {
            throw new IllegalArgumentException(
                    "difficulty must be finite in [0.0, 10.0], got " + this.difficulty
            );
        }
        if (this.elapsedDays < 0 || this.scheduledDays < 0 || this.reps < 0 || this.lapses < 0) {
            throw new IllegalArgumentException("elapsedDays, scheduledDays, reps and lapses must be >= 0");
        }
    }

    /**
     * Creates a brand-new card state ({@code NEW}) ready for its first review at {@code now}.
     */
    public static FsrsCardState newCard(Instant now) {
        Objects.requireNonNull(now, "now must not be null");
        return builder()
                .state(FsrsState.NEW)
                .stability(0.0)
                .difficulty(0.0)
                .elapsedDays(0)
                .scheduledDays(0)
                .reps(0)
                .lapses(0)
                .lastRating(null)
                .lastReviewAt(null)
                .nextReviewAt(now)
                .build();
    }

    public static FsrsCardState newCard() {
        return newCard(Instant.now());
    }

    public static Builder builder() {
        return new Builder();
    }

    public Builder toBuilder() {
        return new Builder()
                .state(state)
                .stability(stability)
                .difficulty(difficulty)
                .elapsedDays(elapsedDays)
                .scheduledDays(scheduledDays)
                .reps(reps)
                .lapses(lapses)
                .lastRating(lastRating)
                .lastReviewAt(lastReviewAt)
                .nextReviewAt(nextReviewAt);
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

    public Instant getLastReviewAt() {
        return lastReviewAt;
    }

    public Instant getNextReviewAt() {
        return nextReviewAt;
    }

    public boolean isDue(Instant at) {
        Objects.requireNonNull(at, "at must not be null");
        return !nextReviewAt.isAfter(at);
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof FsrsCardState that)) return false;
        return Double.compare(that.stability, stability) == 0
                && Double.compare(that.difficulty, difficulty) == 0
                && elapsedDays == that.elapsedDays
                && scheduledDays == that.scheduledDays
                && reps == that.reps
                && lapses == that.lapses
                && state == that.state
                && lastRating == that.lastRating
                && Objects.equals(lastReviewAt, that.lastReviewAt)
                && Objects.equals(nextReviewAt, that.nextReviewAt);
    }

    @Override
    public int hashCode() {
        return Objects.hash(
                state,
                stability,
                difficulty,
                elapsedDays,
                scheduledDays,
                reps,
                lapses,
                lastRating,
                lastReviewAt,
                nextReviewAt
        );
    }

    @Override
    public String toString() {
        return "FsrsCardState{"
                + "state=" + state
                + ", stability=" + stability
                + ", difficulty=" + difficulty
                + ", elapsedDays=" + elapsedDays
                + ", scheduledDays=" + scheduledDays
                + ", reps=" + reps
                + ", lapses=" + lapses
                + ", lastRating=" + lastRating
                + ", lastReviewAt=" + lastReviewAt
                + ", nextReviewAt=" + nextReviewAt
                + '}';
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
        private Instant lastReviewAt;
        private Instant nextReviewAt;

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

        public Builder lastReviewAt(Instant lastReviewAt) {
            this.lastReviewAt = lastReviewAt;
            return this;
        }

        public Builder nextReviewAt(Instant nextReviewAt) {
            this.nextReviewAt = nextReviewAt;
            return this;
        }

        public FsrsCardState build() {
            return new FsrsCardState(this);
        }
    }
}
