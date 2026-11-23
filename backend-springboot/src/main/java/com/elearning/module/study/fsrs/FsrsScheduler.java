package com.elearning.module.study.fsrs;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.EnumMap;
import java.util.Map;
import java.util.Objects;

/**
 * Pure Java implementation of the <b>FSRS-4.5</b> (Free Spaced Repetition Scheduler v4.5) algorithm.
 *
 * <p>Thread-safe and stateless. Computes Difficulty (D), Stability (S), Retrievability (R),
 * and next review timestamps for all four ratings ({@code AGAIN=1}, {@code HARD=2},
 * {@code GOOD=3}, {@code EASY=4}) in &lt; 1ms without external dependencies.</p>
 *
 * <h3>Core FSRS-4.5 Equations</h3>
 * <ul>
 *   <li>Forgetting curve: {@code R(t, S) = (1 + (19/81) * t / S)^(-0.5)}</li>
 *   <li>Interval: {@code I(r, S) = (S / (19/81)) * (r^(-2) - 1)}</li>
 *   <li>Initial stability: {@code S0(G) = max(w[G - 1], 0.1)}</li>
 *   <li>Initial difficulty: {@code D0(G) = clamp(w[4] - w[5] * (G - 3), 1, 10)}</li>
 *   <li>Next difficulty: {@code D'(D, G) = clamp(w[7] * D0(3) + (1 - w[7]) * (D - w[6] * (G - 3)), 1, 10)}</li>
 *   <li>Recall stability: {@code S'_r = S * (1 + e^w[8] * (11 - D) * S^(-w[9]) * (e^((1 - R)*w[10]) - 1) * hardPenalty * easyBonus)}</li>
 *   <li>Forget stability: {@code S'_f = min(w[11] * D^(-w[12]) * ((S + 1)^w[13] - 1) * e^((1 - R)*w[14]), S)}</li>
 * </ul>
 */
public final class FsrsScheduler {

    private final FsrsParameters parameters;

    public FsrsScheduler() {
        this(FsrsParameters.defaults());
    }

    public FsrsScheduler(FsrsParameters parameters) {
        this.parameters = Objects.requireNonNull(parameters, "parameters must not be null");
    }

    public FsrsParameters getParameters() {
        return parameters;
    }

    public FsrsScheduler withParameters(FsrsParameters customParameters) {
        return new FsrsScheduler(customParameters);
    }

    /**
     * Schedules a single review of {@code card} with the given {@code rating} at {@code now}.
     * Guarantees identical calculation to {@link #previewAllRatings(FsrsCardState, Instant)}.
     */
    public FsrsReviewResult review(FsrsCardState card, FsrsRating rating, Instant now) {
        Objects.requireNonNull(card, "card must not be null");
        Objects.requireNonNull(rating, "rating must not be null");
        Objects.requireNonNull(now, "now must not be null");
        return previewAllRatings(card, now).get(rating);
    }

    /**
     * Computes next states and scheduled intervals for all 4 ratings ({@code AGAIN}, {@code HARD},
     * {@code GOOD}, {@code EASY}) simultaneously, enabling both review persistence and UI interval previews.
     */
    public Map<FsrsRating, FsrsReviewResult> previewAllRatings(FsrsCardState card, Instant now) {
        Objects.requireNonNull(card, "card must not be null");
        Objects.requireNonNull(now, "now must not be null");

        int elapsedDays = calculateElapsedDays(card, now);
        double retrievability = calculateRetrievability(card, elapsedDays);

        Map<FsrsRating, FsrsReviewResult> results = new EnumMap<>(FsrsRating.class);
        switch (card.getState()) {
            case NEW -> scheduleNewCard(card, now, retrievability, results);
            case LEARNING, RELEARNING -> scheduleLearningOrRelearningCard(card, now, elapsedDays, retrievability, results);
            case REVIEW -> scheduleReviewCard(card, now, elapsedDays, retrievability, results);
        }
        return Collections.unmodifiableMap(results);
    }

    /**
     * Calculates current memory Retrievability {@code R(t, S) ∈ [0, 1]} at instant {@code now}.
     */
    public double calculateRetrievability(FsrsCardState card, Instant now) {
        Objects.requireNonNull(card, "card must not be null");
        Objects.requireNonNull(now, "now must not be null");
        int elapsedDays = calculateElapsedDays(card, now);
        return calculateRetrievability(card, elapsedDays);
    }

    /**
     * FSRS-4.5 power-law forgetting curve: {@code R(t, S) = (1 + FACTOR * t / S)^DECAY}.
     */
    public double forgettingCurve(double elapsedDays, double stability) {
        if (stability <= 0.0) {
            return 0.0;
        }
        if (elapsedDays <= 0.0) {
            return 1.0;
        }
        return Math.pow(1.0 + FsrsParameters.FACTOR * elapsedDays / stability, FsrsParameters.DECAY);
    }

    /**
     * Computes initial stability {@code S0(G) = max(w[G - 1], MIN_STABILITY)} for a {@code NEW} card.
     */
    public double initStability(FsrsRating rating) {
        Objects.requireNonNull(rating, "rating must not be null");
        return Math.max(parameters.weight(rating.getCode() - 1), FsrsParameters.MIN_STABILITY);
    }

    /**
     * Computes initial difficulty {@code D0(G) = clamp(w[4] - w[5] * (G - 3), 1, 10)} for a {@code NEW} card.
     */
    public double initDifficulty(FsrsRating rating) {
        Objects.requireNonNull(rating, "rating must not be null");
        double d0 = parameters.weight(4) - parameters.weight(5) * (rating.getCode() - 3);
        return constrainDifficulty(d0);
    }

    /**
     * Computes updated difficulty with mean reversion toward {@code D0(GOOD)}:
     * {@code D'(D, G) = clamp(w[7] * D0(3) + (1 - w[7]) * (D - w[6] * (G - 3)), 1, 10)}.
     */
    public double nextDifficulty(double currentDifficulty, FsrsRating rating) {
        Objects.requireNonNull(rating, "rating must not be null");
        double nextD = currentDifficulty - parameters.weight(6) * (rating.getCode() - 3);
        double reverted = meanReversion(initDifficulty(FsrsRating.GOOD), nextD);
        return constrainDifficulty(reverted);
    }

    /**
     * Linear mean reversion: {@code w[7] * init + (1 - w[7]) * current}.
     */
    public double meanReversion(double init, double current) {
        double w7 = parameters.weight(7);
        return w7 * init + (1.0 - w7) * current;
    }

    /**
     * Computes new stability after a successful recall ({@code HARD}, {@code GOOD}, or {@code EASY}).
     */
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

    /**
     * Computes new stability after a lapse ({@code AGAIN} in {@code REVIEW} state).
     * Clamped to {@code [MIN_STABILITY, stability]} so a lapse never increases stability.
     */
    public double nextForgetStability(double difficulty, double stability, double retrievability) {
        double safeStability = Math.max(stability, FsrsParameters.MIN_STABILITY);
        double safeDifficulty = constrainDifficulty(difficulty);

        double postLapse = parameters.weight(11)
                * Math.pow(safeDifficulty, -parameters.weight(12))
                * (Math.pow(safeStability + 1.0, parameters.weight(13)) - 1.0)
                * Math.exp((1.0 - retrievability) * parameters.weight(14));

        return Math.max(Math.min(postLapse, safeStability), FsrsParameters.MIN_STABILITY);
    }

    /**
     * Calculates next review interval in whole days for a given stability {@code S}
     * and configured {@code requestRetention}, clamped to {@code [1, maximumInterval]}.
     */
    public int nextInterval(double stability) {
        double safeStability = Math.max(stability, FsrsParameters.MIN_STABILITY);
        double rawInterval = (safeStability / FsrsParameters.FACTOR)
                * (Math.pow(parameters.getRequestRetention(), 1.0 / FsrsParameters.DECAY) - 1.0);
        long rounded = Math.round(rawInterval);
        return (int) Math.min(Math.max(rounded, 1L), parameters.getMaximumInterval());
    }

    private void scheduleNewCard(
            FsrsCardState card,
            Instant now,
            double retrievability,
            Map<FsrsRating, FsrsReviewResult> out
    ) {
        int nextReps = card.getReps() + 1;

        double againS = initStability(FsrsRating.AGAIN);
        double againD = initDifficulty(FsrsRating.AGAIN);
        Duration againDuration = Duration.ofMinutes(parameters.getNewAgainStepMinutes());
        out.put(FsrsRating.AGAIN, buildResult(
                card, FsrsRating.AGAIN, retrievability, againDuration,
                FsrsCardState.builder()
                        .state(FsrsState.LEARNING)
                        .stability(againS)
                        .difficulty(againD)
                        .elapsedDays(0)
                        .scheduledDays(0)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.AGAIN)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(againDuration))
                        .build()
        ));

        double hardS = initStability(FsrsRating.HARD);
        double hardD = initDifficulty(FsrsRating.HARD);
        Duration hardDuration = Duration.ofMinutes(parameters.getNewHardStepMinutes());
        out.put(FsrsRating.HARD, buildResult(
                card, FsrsRating.HARD, retrievability, hardDuration,
                FsrsCardState.builder()
                        .state(FsrsState.LEARNING)
                        .stability(hardS)
                        .difficulty(hardD)
                        .elapsedDays(0)
                        .scheduledDays(0)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.HARD)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(hardDuration))
                        .build()
        ));

        double goodS = initStability(FsrsRating.GOOD);
        double goodD = initDifficulty(FsrsRating.GOOD);
        Duration goodDuration = Duration.ofMinutes(parameters.getNewGoodStepMinutes());
        out.put(FsrsRating.GOOD, buildResult(
                card, FsrsRating.GOOD, retrievability, goodDuration,
                FsrsCardState.builder()
                        .state(FsrsState.LEARNING)
                        .stability(goodS)
                        .difficulty(goodD)
                        .elapsedDays(0)
                        .scheduledDays(0)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.GOOD)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(goodDuration))
                        .build()
        ));

        double easyS = initStability(FsrsRating.EASY);
        double easyD = initDifficulty(FsrsRating.EASY);
        int easyInterval = nextInterval(easyS);
        Duration easyDuration = Duration.ofDays(easyInterval);
        out.put(FsrsRating.EASY, buildResult(
                card, FsrsRating.EASY, retrievability, easyDuration,
                FsrsCardState.builder()
                        .state(FsrsState.REVIEW)
                        .stability(easyS)
                        .difficulty(easyD)
                        .elapsedDays(0)
                        .scheduledDays(easyInterval)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.EASY)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(easyInterval, ChronoUnit.DAYS))
                        .build()
        ));
    }

    private void scheduleLearningOrRelearningCard(
            FsrsCardState card,
            Instant now,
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

        Duration againDuration = Duration.ofMinutes(
                card.getState() == FsrsState.RELEARNING
                        ? parameters.getRelearningAgainStepMinutes()
                        : parameters.getLearningAgainStepMinutes()
        );
        out.put(FsrsRating.AGAIN, buildResult(
                card, FsrsRating.AGAIN, retrievability, againDuration,
                FsrsCardState.builder()
                        .state(card.getState())
                        .stability(stability)
                        .difficulty(difficulty)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(0)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.AGAIN)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(againDuration))
                        .build()
        ));

        Duration hardDuration = Duration.ofMinutes(parameters.getLearningHardStepMinutes());
        out.put(FsrsRating.HARD, buildResult(
                card, FsrsRating.HARD, retrievability, hardDuration,
                FsrsCardState.builder()
                        .state(card.getState())
                        .stability(stability)
                        .difficulty(difficulty)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(0)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.HARD)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(hardDuration))
                        .build()
        ));

        Duration goodDuration = Duration.ofDays(goodInterval);
        out.put(FsrsRating.GOOD, buildResult(
                card, FsrsRating.GOOD, retrievability, goodDuration,
                FsrsCardState.builder()
                        .state(FsrsState.REVIEW)
                        .stability(stability)
                        .difficulty(difficulty)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(goodInterval)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.GOOD)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(goodInterval, ChronoUnit.DAYS))
                        .build()
        ));

        Duration easyDuration = Duration.ofDays(easyInterval);
        out.put(FsrsRating.EASY, buildResult(
                card, FsrsRating.EASY, retrievability, easyDuration,
                FsrsCardState.builder()
                        .state(FsrsState.REVIEW)
                        .stability(stability)
                        .difficulty(difficulty)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(easyInterval)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.EASY)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(easyInterval, ChronoUnit.DAYS))
                        .build()
        ));
    }

    private void scheduleReviewCard(
            FsrsCardState card,
            Instant now,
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

        Duration againDuration = Duration.ofMinutes(parameters.getRelearningAgainStepMinutes());
        out.put(FsrsRating.AGAIN, buildResult(
                card, FsrsRating.AGAIN, retrievability, againDuration,
                FsrsCardState.builder()
                        .state(FsrsState.RELEARNING)
                        .stability(againS)
                        .difficulty(againD)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(0)
                        .reps(nextReps)
                        .lapses(card.getLapses() + 1)
                        .lastRating(FsrsRating.AGAIN)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(againDuration))
                        .build()
        ));

        Duration hardDuration = Duration.ofDays(hardInterval);
        out.put(FsrsRating.HARD, buildResult(
                card, FsrsRating.HARD, retrievability, hardDuration,
                FsrsCardState.builder()
                        .state(FsrsState.REVIEW)
                        .stability(hardS)
                        .difficulty(hardD)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(hardInterval)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.HARD)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(hardInterval, ChronoUnit.DAYS))
                        .build()
        ));

        Duration goodDuration = Duration.ofDays(goodInterval);
        out.put(FsrsRating.GOOD, buildResult(
                card, FsrsRating.GOOD, retrievability, goodDuration,
                FsrsCardState.builder()
                        .state(FsrsState.REVIEW)
                        .stability(goodS)
                        .difficulty(goodD)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(goodInterval)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.GOOD)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(goodInterval, ChronoUnit.DAYS))
                        .build()
        ));

        Duration easyDuration = Duration.ofDays(easyInterval);
        out.put(FsrsRating.EASY, buildResult(
                card, FsrsRating.EASY, retrievability, easyDuration,
                FsrsCardState.builder()
                        .state(FsrsState.REVIEW)
                        .stability(easyS)
                        .difficulty(easyD)
                        .elapsedDays(elapsedDays)
                        .scheduledDays(easyInterval)
                        .reps(nextReps)
                        .lapses(card.getLapses())
                        .lastRating(FsrsRating.EASY)
                        .lastReviewAt(now)
                        .nextReviewAt(now.plus(easyInterval, ChronoUnit.DAYS))
                        .build()
        ));
    }

    private int calculateElapsedDays(FsrsCardState card, Instant now) {
        if (card.getState() == FsrsState.NEW || card.getLastReviewAt() == null) {
            return 0;
        }
        long days = Duration.between(card.getLastReviewAt(), now).toDays();
        return (int) Math.max(0L, days);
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

    private FsrsReviewResult buildResult(
            FsrsCardState previous,
            FsrsRating rating,
            double retrievability,
            Duration scheduledDuration,
            FsrsCardState nextState
    ) {
        return new FsrsReviewResult(
                rating,
                nextState,
                retrievability,
                scheduledDuration,
                previous.getState(),
                previous.getStability(),
                previous.getDifficulty()
        );
    }
}
