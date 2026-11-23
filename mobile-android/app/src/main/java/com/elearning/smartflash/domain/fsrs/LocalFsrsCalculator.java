package com.elearning.smartflash.domain.fsrs;

import java.util.Collections;
import java.util.EnumMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

/**
 * Pure Java FSRS-4.5 calculator running locally on Android for zero-latency offline scheduling.
 * Matches the mathematical equations and parameters of the Spring Boot {@code FsrsScheduler}.
 */
public final class LocalFsrsCalculator {

    private static final long MILLIS_PER_SECOND = 1_000L;
    private static final long SECONDS_PER_MINUTE = 60L;
    private static final long MILLIS_PER_MINUTE = SECONDS_PER_MINUTE * MILLIS_PER_SECOND;
    private static final long SECONDS_PER_DAY = 86_400L;
    private static final long MILLIS_PER_DAY = SECONDS_PER_DAY * MILLIS_PER_SECOND;

    private final FsrsParameters parameters;

    public LocalFsrsCalculator() {
        this(FsrsParameters.defaults());
    }

    public LocalFsrsCalculator(FsrsParameters parameters) {
        this.parameters = Objects.requireNonNull(parameters, "parameters must not be null");
    }

    public FsrsParameters getParameters() {
        return parameters;
    }

    public FsrsReviewResult review(FsrsCardState card, int ratingCode, long nowEpochMs) {
        return review(card, FsrsRating.fromCode(ratingCode), nowEpochMs);
    }

    public FsrsReviewResult review(FsrsCardState card, FsrsRating rating, long nowEpochMs) {
        Objects.requireNonNull(card, "card must not be null");
        Objects.requireNonNull(rating, "rating must not be null");
        return previewAllRatings(card, nowEpochMs).get(rating);
    }

    public Map<FsrsRating, FsrsReviewResult> previewAllRatings(FsrsCardState card, long nowEpochMs) {
        Objects.requireNonNull(card, "card must not be null");

        int elapsedDays = calculateElapsedDays(card, nowEpochMs);
        double retrievability = calculateRetrievability(card, elapsedDays);

        Map<FsrsRating, FsrsReviewResult> results = new EnumMap<>(FsrsRating.class);
        switch (card.getState()) {
            case NEW:
                scheduleNewCard(card, nowEpochMs, retrievability, results);
                break;
            case LEARNING:
            case RELEARNING:
                scheduleLearningOrRelearningCard(card, nowEpochMs, elapsedDays, retrievability, results);
                break;
            case REVIEW:
                scheduleReviewCard(card, nowEpochMs, elapsedDays, retrievability, results);
                break;
        }
        return Collections.unmodifiableMap(results);
    }

    public double calculateRetrievability(FsrsCardState card, long nowEpochMs) {
        Objects.requireNonNull(card, "card must not be null");
        return calculateRetrievability(card, calculateElapsedDays(card, nowEpochMs));
    }

    public double forgettingCurve(double elapsedDays, double stability) {
        if (stability <= 0.0) {
            return 0.0;
        }
        if (elapsedDays <= 0.0) {
            return 1.0;
        }
        return Math.pow(1.0 + FsrsParameters.FACTOR * elapsedDays / stability, FsrsParameters.DECAY);
    }

    public double initStability(FsrsRating rating) {
        Objects.requireNonNull(rating, "rating must not be null");
        return Math.max(parameters.weight(rating.getCode() - 1), FsrsParameters.MIN_STABILITY);
    }

    public double initDifficulty(FsrsRating rating) {
        Objects.requireNonNull(rating, "rating must not be null");
        double d0 = parameters.weight(4) - parameters.weight(5) * (rating.getCode() - 3);
        return constrainDifficulty(d0);
    }

    public double nextDifficulty(double currentDifficulty, FsrsRating rating) {
        Objects.requireNonNull(rating, "rating must not be null");
        double nextD = currentDifficulty - parameters.weight(6) * (rating.getCode() - 3);
        double reverted = meanReversion(initDifficulty(FsrsRating.GOOD), nextD);
        return constrainDifficulty(reverted);
    }

    public double meanReversion(double init, double current) {
        double w7 = parameters.weight(7);
        return w7 * init + (1.0 - w7) * current;
    }

    public double nextRecallStability(
            double difficulty,
            double stability,
            double retrievability,
            FsrsRating rating
    ) {
        Objects.requireNonNull(rating, "rating must not be null");
        if (rating == FsrsRating.AGAIN) {
            throw new IllegalArgumentException("Use nextForgetStability() for rating AGAIN");
        }
        double safeStability = Math.max(stability, FsrsParameters.MIN_STABILITY);
        double safeDifficulty = constrainDifficulty(difficulty);
        double hardPenalty = (rating == FsrsRating.HARD) ? parameters.weight(15) : 1.0;
        double easyBonus = (rating == FsrsRating.EASY) ? parameters.weight(16) : 1.0;

        double growth = Math.exp(parameters.weight(8))
                * (11.0 - safeDifficulty)
                * Math.pow(safeStability, -parameters.weight(9))
                * (Math.exp((1.0 - retrievability) * parameters.weight(10)) - 1.0)
                * hardPenalty
                * easyBonus;

        return Math.max(safeStability * (1.0 + growth), FsrsParameters.MIN_STABILITY);
    }

    public double nextForgetStability(double difficulty, double stability, double retrievability) {
        double safeStability = Math.max(stability, FsrsParameters.MIN_STABILITY);
        double safeDifficulty = constrainDifficulty(difficulty);

        double postLapse = parameters.weight(11)
                * Math.pow(safeDifficulty, -parameters.weight(12))
                * (Math.pow(safeStability + 1.0, parameters.weight(13)) - 1.0)
                * Math.exp((1.0 - retrievability) * parameters.weight(14));

        return Math.max(Math.min(postLapse, safeStability), FsrsParameters.MIN_STABILITY);
    }

    public int nextInterval(double stability) {
        double safeStability = Math.max(stability, FsrsParameters.MIN_STABILITY);
        double rawInterval = (safeStability / FsrsParameters.FACTOR)
                * (Math.pow(parameters.getRequestRetention(), 1.0 / FsrsParameters.DECAY) - 1.0);
        long rounded = Math.round(rawInterval);
        return (int) Math.min(Math.max(rounded, 1L), parameters.getMaximumInterval());
    }

    public static String formatDurationLabel(long scheduledSeconds) {
        long seconds = Math.max(scheduledSeconds, 60L);
        long minutes = seconds / 60L;
        if (minutes < 60L) {
            return minutes + " phút";
        }
        long hours = minutes / 60L;
        if (hours < 24L) {
            return hours + " giờ";
        }
        long days = hours / 24L;
        if (days < 30L) {
            return days + " ngày";
        }
        if (days < 365L) {
            return String.format(Locale.US, "%.1f tháng", days / 30.0);
        }
        return String.format(Locale.US, "%.1f năm", days / 365.0);
    }

    private void scheduleNewCard(
            FsrsCardState card,
            long nowEpochMs,
            double retrievability,
            Map<FsrsRating, FsrsReviewResult> out
    ) {
        int nextReps = card.getReps() + 1;
        putStepResult(out, FsrsRating.AGAIN, FsrsState.LEARNING,
                initStability(FsrsRating.AGAIN), initDifficulty(FsrsRating.AGAIN),
                0, parameters.getNewAgainStepMinutes() * SECONDS_PER_MINUTE,
                nextReps, card.getLapses(), nowEpochMs, retrievability);

        putStepResult(out, FsrsRating.HARD, FsrsState.LEARNING,
                initStability(FsrsRating.HARD), initDifficulty(FsrsRating.HARD),
                0, parameters.getNewHardStepMinutes() * SECONDS_PER_MINUTE,
                nextReps, card.getLapses(), nowEpochMs, retrievability);

        putStepResult(out, FsrsRating.GOOD, FsrsState.LEARNING,
                initStability(FsrsRating.GOOD), initDifficulty(FsrsRating.GOOD),
                0, parameters.getNewGoodStepMinutes() * SECONDS_PER_MINUTE,
                nextReps, card.getLapses(), nowEpochMs, retrievability);

        double easyS = initStability(FsrsRating.EASY);
        int easyInterval = nextInterval(easyS);
        putDayResult(out, FsrsRating.EASY, FsrsState.REVIEW,
                easyS, initDifficulty(FsrsRating.EASY),
                0, easyInterval, nextReps, card.getLapses(), nowEpochMs, retrievability);
    }

    private void scheduleLearningOrRelearningCard(
            FsrsCardState card,
            long nowEpochMs,
            int elapsedDays,
            double retrievability,
            Map<FsrsRating, FsrsReviewResult> out
    ) {
        int nextReps = card.getReps() + 1;
        double stability = Math.max(card.getStability(), FsrsParameters.MIN_STABILITY);
        double difficulty = card.getDifficulty() > 0.0
                ? constrainDifficulty(card.getDifficulty())
                : initDifficulty(FsrsRating.GOOD);

        int goodInterval = nextInterval(stability);
        int easyInterval = Math.min(
                Math.max(nextInterval(stability), goodInterval + 1),
                parameters.getMaximumInterval()
        );

        int againMinutes = card.getState() == FsrsState.RELEARNING
                ? parameters.getRelearningAgainStepMinutes()
                : parameters.getLearningAgainStepMinutes();

        putStepResult(out, FsrsRating.AGAIN, card.getState(), stability, difficulty,
                elapsedDays, againMinutes * SECONDS_PER_MINUTE,
                nextReps, card.getLapses(), nowEpochMs, retrievability);

        putStepResult(out, FsrsRating.HARD, card.getState(), stability, difficulty,
                elapsedDays, parameters.getLearningHardStepMinutes() * SECONDS_PER_MINUTE,
                nextReps, card.getLapses(), nowEpochMs, retrievability);

        putDayResult(out, FsrsRating.GOOD, FsrsState.REVIEW, stability, difficulty,
                elapsedDays, goodInterval, nextReps, card.getLapses(), nowEpochMs, retrievability);

        putDayResult(out, FsrsRating.EASY, FsrsState.REVIEW, stability, difficulty,
                elapsedDays, easyInterval, nextReps, card.getLapses(), nowEpochMs, retrievability);
    }

    private void scheduleReviewCard(
            FsrsCardState card,
            long nowEpochMs,
            int elapsedDays,
            double retrievability,
            Map<FsrsRating, FsrsReviewResult> out
    ) {
        int nextReps = card.getReps() + 1;
        double lastDifficulty = card.getDifficulty() > 0.0
                ? constrainDifficulty(card.getDifficulty())
                : initDifficulty(FsrsRating.GOOD);
        double lastStability = Math.max(card.getStability(), FsrsParameters.MIN_STABILITY);

        double againD = nextDifficulty(lastDifficulty, FsrsRating.AGAIN);
        double againS = nextForgetStability(lastDifficulty, lastStability, retrievability);

        double hardD = nextDifficulty(lastDifficulty, FsrsRating.HARD);
        double hardS = nextRecallStability(lastDifficulty, lastStability, retrievability, FsrsRating.HARD);

        double goodD = nextDifficulty(lastDifficulty, FsrsRating.GOOD);
        double goodS = nextRecallStability(lastDifficulty, lastStability, retrievability, FsrsRating.GOOD);

        double easyD = nextDifficulty(lastDifficulty, FsrsRating.EASY);
        double easyS = nextRecallStability(lastDifficulty, lastStability, retrievability, FsrsRating.EASY);

        int hardInterval = nextInterval(hardS);
        int goodInterval = nextInterval(goodS);
        hardInterval = Math.min(hardInterval, goodInterval);
        goodInterval = Math.min(Math.max(goodInterval, hardInterval + 1), parameters.getMaximumInterval());
        int easyInterval = Math.min(
                Math.max(nextInterval(easyS), goodInterval + 1),
                parameters.getMaximumInterval()
        );

        putStepResult(out, FsrsRating.AGAIN, FsrsState.RELEARNING, againS, againD,
                elapsedDays, parameters.getRelearningAgainStepMinutes() * SECONDS_PER_MINUTE,
                nextReps, card.getLapses() + 1, nowEpochMs, retrievability);

        putDayResult(out, FsrsRating.HARD, FsrsState.REVIEW, hardS, hardD,
                elapsedDays, hardInterval, nextReps, card.getLapses(), nowEpochMs, retrievability);

        putDayResult(out, FsrsRating.GOOD, FsrsState.REVIEW, goodS, goodD,
                elapsedDays, goodInterval, nextReps, card.getLapses(), nowEpochMs, retrievability);

        putDayResult(out, FsrsRating.EASY, FsrsState.REVIEW, easyS, easyD,
                elapsedDays, easyInterval, nextReps, card.getLapses(), nowEpochMs, retrievability);
    }

    private void putStepResult(
            Map<FsrsRating, FsrsReviewResult> out,
            FsrsRating rating,
            FsrsState nextStateEnum,
            double stability,
            double difficulty,
            int elapsedDays,
            long scheduledSeconds,
            int reps,
            int lapses,
            long nowEpochMs,
            double retrievability
    ) {
        long nextReviewAt = nowEpochMs + (scheduledSeconds * MILLIS_PER_SECOND);
        FsrsCardState nextState = FsrsCardState.builder()
                .state(nextStateEnum)
                .stability(stability)
                .difficulty(difficulty)
                .elapsedDays(elapsedDays)
                .scheduledDays(0)
                .reps(reps)
                .lapses(lapses)
                .lastRating(rating)
                .lastReviewAtEpochMs(nowEpochMs)
                .nextReviewAtEpochMs(nextReviewAt)
                .build();
        out.put(rating, new FsrsReviewResult(
                rating,
                nextState,
                retrievability,
                scheduledSeconds,
                formatDurationLabel(scheduledSeconds)
        ));
    }

    private void putDayResult(
            Map<FsrsRating, FsrsReviewResult> out,
            FsrsRating rating,
            FsrsState nextStateEnum,
            double stability,
            double difficulty,
            int elapsedDays,
            int scheduledDays,
            int reps,
            int lapses,
            long nowEpochMs,
            double retrievability
    ) {
        long scheduledSeconds = scheduledDays * SECONDS_PER_DAY;
        long nextReviewAt = nowEpochMs + (scheduledDays * MILLIS_PER_DAY);
        FsrsCardState nextState = FsrsCardState.builder()
                .state(nextStateEnum)
                .stability(stability)
                .difficulty(difficulty)
                .elapsedDays(elapsedDays)
                .scheduledDays(scheduledDays)
                .reps(reps)
                .lapses(lapses)
                .lastRating(rating)
                .lastReviewAtEpochMs(nowEpochMs)
                .nextReviewAtEpochMs(nextReviewAt)
                .build();
        out.put(rating, new FsrsReviewResult(
                rating,
                nextState,
                retrievability,
                scheduledSeconds,
                formatDurationLabel(scheduledSeconds)
        ));
    }

    private int calculateElapsedDays(FsrsCardState card, long nowEpochMs) {
        if (card.getState() == FsrsState.NEW || card.getLastReviewAtEpochMs() == null) {
            return 0;
        }
        long diffMs = nowEpochMs - card.getLastReviewAtEpochMs();
        if (diffMs <= 0L) {
            return 0;
        }
        return (int) (diffMs / MILLIS_PER_DAY);
    }

    private double calculateRetrievability(FsrsCardState card, int elapsedDays) {
        if (card.getState() == FsrsState.NEW || card.getStability() <= 0.0) {
            return 0.0;
        }
        return forgettingCurve(elapsedDays, card.getStability());
    }

    private double constrainDifficulty(double difficulty) {
        return Math.min(Math.max(difficulty, FsrsParameters.MIN_DIFFICULTY), FsrsParameters.MAX_DIFFICULTY);
    }
}
