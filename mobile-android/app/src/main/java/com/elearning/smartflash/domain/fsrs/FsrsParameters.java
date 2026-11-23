package com.elearning.smartflash.domain.fsrs;

import java.util.Arrays;
import java.util.Objects;

/**
 * Immutable parameter set for the FSRS-4.5 algorithm, matching the Spring Boot backend weights.
 */
public final class FsrsParameters {

    public static final int WEIGHT_COUNT = 17;

    public static final double DECAY = -0.5;
    public static final double FACTOR = 19.0 / 81.0;

    public static final double DEFAULT_REQUEST_RETENTION = 0.9;
    public static final int DEFAULT_MAXIMUM_INTERVAL = 36_500;

    public static final double MIN_DIFFICULTY = 1.0;
    public static final double MAX_DIFFICULTY = 10.0;
    public static final double MIN_STABILITY = 0.1;

    public static final int DEFAULT_NEW_AGAIN_MINUTES = 1;
    public static final int DEFAULT_NEW_HARD_MINUTES = 5;
    public static final int DEFAULT_NEW_GOOD_MINUTES = 10;
    public static final int DEFAULT_LEARNING_AGAIN_MINUTES = 5;
    public static final int DEFAULT_LEARNING_HARD_MINUTES = 10;
    public static final int DEFAULT_RELEARNING_AGAIN_MINUTES = 5;

    private static final double[] DEFAULT_WEIGHTS = {
            0.4872, 1.4003, 3.7145, 13.8206,
            5.1618, 1.2298, 0.8975, 0.031,
            1.6474, 0.1367, 1.0461,
            2.1072, 0.0793, 0.3246, 1.587,
            0.2272, 2.8755
    };

    private static final FsrsParameters DEFAULTS = new FsrsParameters(
            DEFAULT_WEIGHTS,
            DEFAULT_REQUEST_RETENTION,
            DEFAULT_MAXIMUM_INTERVAL,
            DEFAULT_NEW_AGAIN_MINUTES,
            DEFAULT_NEW_HARD_MINUTES,
            DEFAULT_NEW_GOOD_MINUTES,
            DEFAULT_LEARNING_AGAIN_MINUTES,
            DEFAULT_LEARNING_HARD_MINUTES,
            DEFAULT_RELEARNING_AGAIN_MINUTES
    );

    private final double[] weights;
    private final double requestRetention;
    private final int maximumInterval;
    private final int newAgainStepMinutes;
    private final int newHardStepMinutes;
    private final int newGoodStepMinutes;
    private final int learningAgainStepMinutes;
    private final int learningHardStepMinutes;
    private final int relearningAgainStepMinutes;

    private FsrsParameters(
            double[] weights,
            double requestRetention,
            int maximumInterval,
            int newAgainStepMinutes,
            int newHardStepMinutes,
            int newGoodStepMinutes,
            int learningAgainStepMinutes,
            int learningHardStepMinutes,
            int relearningAgainStepMinutes
    ) {
        Objects.requireNonNull(weights, "FSRS weights must not be null");
        if (weights.length != WEIGHT_COUNT) {
            throw new IllegalArgumentException(
                    "FSRS-4.5 requires exactly " + WEIGHT_COUNT + " weights, got " + weights.length
            );
        }
        for (int i = 0; i < weights.length; i++) {
            if (!Double.isFinite(weights[i])) {
                throw new IllegalArgumentException("FSRS weight w[" + i + "] must be finite");
            }
        }
        if (!Double.isFinite(requestRetention) || requestRetention <= 0.0 || requestRetention >= 1.0) {
            throw new IllegalArgumentException(
                    "requestRetention must be strictly between 0 and 1, got " + requestRetention
            );
        }
        if (maximumInterval < 1) {
            throw new IllegalArgumentException("maximumInterval must be >= 1 day");
        }
        this.weights = Arrays.copyOf(weights, weights.length);
        this.requestRetention = requestRetention;
        this.maximumInterval = maximumInterval;
        this.newAgainStepMinutes = newAgainStepMinutes;
        this.newHardStepMinutes = newHardStepMinutes;
        this.newGoodStepMinutes = newGoodStepMinutes;
        this.learningAgainStepMinutes = learningAgainStepMinutes;
        this.learningHardStepMinutes = learningHardStepMinutes;
        this.relearningAgainStepMinutes = relearningAgainStepMinutes;
    }

    public static FsrsParameters defaults() {
        return DEFAULTS;
    }

    public static FsrsParameters of(double[] weights, double requestRetention, int maximumInterval) {
        return new FsrsParameters(
                weights,
                requestRetention,
                maximumInterval,
                DEFAULT_NEW_AGAIN_MINUTES,
                DEFAULT_NEW_HARD_MINUTES,
                DEFAULT_NEW_GOOD_MINUTES,
                DEFAULT_LEARNING_AGAIN_MINUTES,
                DEFAULT_LEARNING_HARD_MINUTES,
                DEFAULT_RELEARNING_AGAIN_MINUTES
        );
    }

    public double weight(int index) {
        return weights[index];
    }

    public double[] getWeights() {
        return Arrays.copyOf(weights, weights.length);
    }

    public double getRequestRetention() {
        return requestRetention;
    }

    public int getMaximumInterval() {
        return maximumInterval;
    }

    public int getNewAgainStepMinutes() {
        return newAgainStepMinutes;
    }

    public int getNewHardStepMinutes() {
        return newHardStepMinutes;
    }

    public int getNewGoodStepMinutes() {
        return newGoodStepMinutes;
    }

    public int getLearningAgainStepMinutes() {
        return learningAgainStepMinutes;
    }

    public int getLearningHardStepMinutes() {
        return learningHardStepMinutes;
    }

    public int getRelearningAgainStepMinutes() {
        return relearningAgainStepMinutes;
    }
}
