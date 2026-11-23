package com.elearning.module.study.fsrs;

/**
 * Learner self-rating grades for an FSRS-4.5 review.
 * Numeric codes match {@code user_card_progress.last_rating} and {@code learning_logs.fsrs_rating}:
 * {@code 1=AGAIN}, {@code 2=HARD}, {@code 3=GOOD}, {@code 4=EASY}.
 */
public enum FsrsRating {

    AGAIN((short) 1),
    HARD((short) 2),
    GOOD((short) 3),
    EASY((short) 4);

    private final short code;

    FsrsRating(short code) {
        this.code = code;
    }

    public short getCode() {
        return code;
    }

    /**
     * Convention shared with DKT ({@code learning_logs.is_correct}):
     * ratings {@code GOOD (3)} and {@code EASY (4)} count as correct recall.
     */
    public boolean isCorrect() {
        return code >= GOOD.code;
    }

    public static FsrsRating fromCode(int code) {
        for (FsrsRating rating : values()) {
            if (rating.code == code) {
                return rating;
            }
        }
        throw new IllegalArgumentException("Invalid FSRS rating code: " + code + " (expected 1..4)");
    }
}
