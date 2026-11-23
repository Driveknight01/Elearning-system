package com.elearning.module.study.fsrs;

/**
 * Memory state of a flashcard in the FSRS-4.5 algorithm.
 * Numeric codes match {@code user_card_progress.state} (SMALLINT) in PostgreSQL:
 * {@code 0=NEW}, {@code 1=LEARNING}, {@code 2=REVIEW}, {@code 3=RELEARNING}.
 */
public enum FsrsState {

    NEW((short) 0),
    LEARNING((short) 1),
    REVIEW((short) 2),
    RELEARNING((short) 3);

    private final short code;

    FsrsState(short code) {
        this.code = code;
    }

    public short getCode() {
        return code;
    }

    public static FsrsState fromCode(int code) {
        for (FsrsState state : values()) {
            if (state.code == code) {
                return state;
            }
        }
        throw new IllegalArgumentException("Invalid FSRS state code: " + code);
    }
}
