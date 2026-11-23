package com.elearning.smartflash.domain.fsrs;

/**
 * Memory lifecycle state of a flashcard in FSRS-4.5.
 */
public enum FsrsState {
    NEW(0),
    LEARNING(1),
    REVIEW(2),
    RELEARNING(3);

    private final int code;

    FsrsState(int code) {
        this.code = code;
    }

    public int getCode() {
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

    public static FsrsState fromNameOrCode(String stateName, int stateCode) {
        if (stateName != null && !stateName.trim().isEmpty()) {
            try {
                return valueOf(stateName.trim().toUpperCase());
            } catch (IllegalArgumentException ignored) {
                // Fall back to numeric stateCode
            }
        }
        return fromCode(stateCode);
    }
}
