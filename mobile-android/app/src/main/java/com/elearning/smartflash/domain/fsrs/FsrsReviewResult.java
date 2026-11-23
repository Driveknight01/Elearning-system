package com.elearning.smartflash.domain.fsrs;

/**
 * Output of scheduling a single FSRS-4.5 review on Android.
 */
public final class FsrsReviewResult {

    private final FsrsRating rating;
    private final FsrsCardState nextState;
    private final double retrievabilityBeforeReview;
    private final long scheduledSeconds;
    private final String formattedLabel;

    public FsrsReviewResult(
            FsrsRating rating,
            FsrsCardState nextState,
            double retrievabilityBeforeReview,
            long scheduledSeconds,
            String formattedLabel
    ) {
        this.rating = rating;
        this.nextState = nextState;
        this.retrievabilityBeforeReview = retrievabilityBeforeReview;
        this.scheduledSeconds = scheduledSeconds;
        this.formattedLabel = formattedLabel;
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

    public long getScheduledSeconds() {
        return scheduledSeconds;
    }

    public String getFormattedLabel() {
        return formattedLabel;
    }
}
