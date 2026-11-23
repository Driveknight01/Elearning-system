package com.elearning.smartflash.domain.fsrs;

/**
 * User self-assessment rating for an FSRS-4.5 review.
 */
public enum FsrsRating {
    AGAIN(1),
    HARD(2),
    GOOD(3),
    EASY(4);

    private final int code;

    FsrsRating(int code) {
        this.code = code;
    }

    public int getCode() {
        return code;
    }

    public boolean isCorrect() {
        return this != AGAIN;
    }

    public static FsrsRating fromCode(int code) {
        for (FsrsRating rating : values()) {
            if (rating.code == code) {
                return rating;
            }
        }
        throw new IllegalArgumentException("Invalid FSRS rating code (expected 1..4): " + code);
    }
}
