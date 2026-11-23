package com.elearning.module.study.fsrs;

import java.time.Duration;
import java.util.Objects;

/**
 * Output of scheduling a flashcard review for a specific {@link FsrsRating}.
 * Carries both the updated {@link FsrsCardState} and the pre-review snapshot needed
 * to persist {@code learning_logs} and render interval previews on UI rating buttons.
 */
public final class FsrsReviewResult {

    private final FsrsRating rating;
    private final FsrsCardState nextState;
    private final double retrievabilityBeforeReview;
    private final Duration scheduledDuration;
    private final FsrsState stateBefore;
    private final double stabilityBefore;
    private final double difficultyBefore;

    public FsrsReviewResult(
            FsrsRating rating,
            FsrsCardState nextState,
            double retrievabilityBeforeReview,
            Duration scheduledDuration,
            FsrsState stateBefore,
            double stabilityBefore,
            double difficultyBefore
    ) {
        this.rating = Objects.requireNonNull(rating, "rating must not be null");
        this.nextState = Objects.requireNonNull(nextState, "nextState must not be null");
        this.retrievabilityBeforeReview = retrievabilityBeforeReview;
        this.scheduledDuration = Objects.requireNonNull(scheduledDuration, "scheduledDuration must not be null");
        this.stateBefore = Objects.requireNonNull(stateBefore, "stateBefore must not be null");
        this.stabilityBefore = stabilityBefore;
        this.difficultyBefore = difficultyBefore;
    }

    public FsrsRating getRating() {
        return rating;
    }

    public FsrsCardState getNextState() {
        return nextState;
    }

    public double getRetrievabilityBeforeReview() {
        return retrievabilityBeforeReview;
    }

    public Duration getScheduledDuration() {
        return scheduledDuration;
    }

    public FsrsState getStateBefore() {
        return stateBefore;
    }

    public double getStabilityBefore() {
        return stabilityBefore;
    }

    public double getDifficultyBefore() {
        return difficultyBefore;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof FsrsReviewResult that)) return false;
        return Double.compare(that.retrievabilityBeforeReview, retrievabilityBeforeReview) == 0
                && Double.compare(that.stabilityBefore, stabilityBefore) == 0
                && Double.compare(that.difficultyBefore, difficultyBefore) == 0
                && rating == that.rating
                && Objects.equals(nextState, that.nextState)
                && Objects.equals(scheduledDuration, that.scheduledDuration)
                && stateBefore == that.stateBefore;
    }

    @Override
    public int hashCode() {
        return Objects.hash(
                rating,
                nextState,
                retrievabilityBeforeReview,
                scheduledDuration,
                stateBefore,
                stabilityBefore,
                difficultyBefore
        );
    }

    @Override
    public String toString() {
        return "FsrsReviewResult{"
                + "rating=" + rating
                + ", nextState=" + nextState
                + ", retrievabilityBeforeReview=" + retrievabilityBeforeReview
                + ", scheduledDuration=" + scheduledDuration
                + '}';
    }
}
