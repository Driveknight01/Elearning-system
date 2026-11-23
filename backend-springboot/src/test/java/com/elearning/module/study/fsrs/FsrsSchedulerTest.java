package com.elearning.module.study.fsrs;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

class FsrsSchedulerTest {

    private static final Instant BASE_TIME = Instant.parse("2026-11-23T08:00:00Z");

    private FsrsScheduler scheduler;

    @BeforeEach
    void setUp() {
        scheduler = new FsrsScheduler();
    }

    @Test
    @DisplayName("Forgetting curve satisfies FSRS-4.5 identities: R(0, S)=1.0 and R(S, S)=0.9")
    void forgettingCurve_shouldSatisfyPowerLawIdentities() {
        assertThat(scheduler.forgettingCurve(0.0, 5.0)).isCloseTo(1.0, within(1e-12));
        assertThat(scheduler.forgettingCurve(-2.0, 5.0)).isCloseTo(1.0, within(1e-12));
        assertThat(scheduler.forgettingCurve(5.0, 0.0)).isCloseTo(0.0, within(1e-12));

        // Fundamental FSRS-4.5 definition: at t = S, retrievability equals exactly 0.9
        for (double stability : new double[]{0.5, 1.0, 3.7145, 14.0, 100.0, 365.0}) {
            assertThat(scheduler.forgettingCurve(stability, stability))
                    .isCloseTo(0.9, within(1e-12));
        }

        // Monotonic decay over elapsed time
        double r1 = scheduler.forgettingCurve(1.0, 10.0);
        double r5 = scheduler.forgettingCurve(5.0, 10.0);
        double r20 = scheduler.forgettingCurve(20.0, 10.0);
        assertThat(r1).isGreaterThan(r5);
        assertThat(r5).isGreaterThan(r20);
        assertThat(r20).isGreaterThan(0.0);
    }

    @Test
    @DisplayName("nextInterval matches round(S) at 0.9 retention and responds to retention & maxInterval")
    void nextInterval_shouldMatchRetentionFormulaAndRespectBounds() {
        assertThat(scheduler.nextInterval(3.7145)).isEqualTo(4);
        assertThat(scheduler.nextInterval(13.8206)).isEqualTo(14);
        assertThat(scheduler.nextInterval(0.1)).isEqualTo(1); // minimum 1 day

        // Higher target retention -> shorter interval; lower retention -> longer interval
        FsrsScheduler highRetention = new FsrsScheduler(FsrsParameters.withRetention(0.95));
        FsrsScheduler lowRetention = new FsrsScheduler(FsrsParameters.withRetention(0.80));
        int intervalHigh = highRetention.nextInterval(30.0);
        int intervalDefault = scheduler.nextInterval(30.0);
        int intervalLow = lowRetention.nextInterval(30.0);

        assertThat(intervalHigh).isLessThan(intervalDefault);
        assertThat(intervalDefault).isLessThan(intervalLow);

        // Maximum interval cap
        FsrsScheduler capped = new FsrsScheduler(
                FsrsParameters.of(FsrsParameters.defaultWeights(), 0.9, 180)
        );
        assertThat(capped.nextInterval(500.0)).isEqualTo(180);
    }

    @Test
    @DisplayName("Initial stability S0(G) and difficulty D0(G) match FSRS-4.5 default formulas")
    void initialStabilityAndDifficulty_shouldMatchDefaultWeights() {
        assertThat(scheduler.initStability(FsrsRating.AGAIN)).isCloseTo(0.4872, within(1e-6));
        assertThat(scheduler.initStability(FsrsRating.HARD)).isCloseTo(1.4003, within(1e-6));
        assertThat(scheduler.initStability(FsrsRating.GOOD)).isCloseTo(3.7145, within(1e-6));
        assertThat(scheduler.initStability(FsrsRating.EASY)).isCloseTo(13.8206, within(1e-6));

        // D0(G) = w[4] - w[5] * (G - 3) with w[4]=5.1618, w[5]=1.2298
        assertThat(scheduler.initDifficulty(FsrsRating.AGAIN)).isCloseTo(7.6214, within(1e-6));
        assertThat(scheduler.initDifficulty(FsrsRating.HARD)).isCloseTo(6.3916, within(1e-6));
        assertThat(scheduler.initDifficulty(FsrsRating.GOOD)).isCloseTo(5.1618, within(1e-6));
        assertThat(scheduler.initDifficulty(FsrsRating.EASY)).isCloseTo(3.9320, within(1e-6));
    }

    @Test
    @DisplayName("Difficulty update applies mean reversion toward D0(GOOD) and stays within [1, 10]")
    void nextDifficulty_shouldApplyMeanReversionAndClampBounds() {
        double d0Good = scheduler.initDifficulty(FsrsRating.GOOD); // 5.1618

        // Rating GOOD from D0(GOOD) stays at D0(GOOD)
        assertThat(scheduler.nextDifficulty(d0Good, FsrsRating.GOOD)).isCloseTo(d0Good, within(1e-6));

        // Rating HARD increases difficulty: 0.031 * 5.1618 + 0.969 * (5.1618 + 0.8975) = 6.0314775
        assertThat(scheduler.nextDifficulty(d0Good, FsrsRating.HARD)).isCloseTo(6.0314775, within(1e-6));

        // Rating EASY decreases difficulty: 0.031 * 5.1618 + 0.969 * (5.1618 - 0.8975) = 4.2921225
        assertThat(scheduler.nextDifficulty(d0Good, FsrsRating.EASY)).isCloseTo(4.2921225, within(1e-6));

        // Mean reversion pulls high difficulty slightly down even on GOOD
        double highD = 9.5;
        assertThat(scheduler.nextDifficulty(highD, FsrsRating.GOOD)).isLessThan(highD);

        // Repeated AGAIN clamps at 10.0; repeated EASY clamps at 1.0
        double dHigh = d0Good;
        double dLow = d0Good;
        for (int i = 0; i < 30; i++) {
            dHigh = scheduler.nextDifficulty(dHigh, FsrsRating.AGAIN);
            dLow = scheduler.nextDifficulty(dLow, FsrsRating.EASY);
        }
        assertThat(dHigh).isLessThanOrEqualTo(10.0).isGreaterThan(9.5);
        assertThat(dLow).isGreaterThanOrEqualTo(1.0).isLessThan(1.5);
    }

    @Test
    @DisplayName("Recall stability S'_r and forget stability S'_f match exact FSRS-4.5 equations")
    void recallAndForgetStability_shouldMatchExactReferenceValues() {
        double d = 5.1618;
        double s = 3.7145;
        double r = scheduler.forgettingCurve(4.0, s); // (1 + (19/81)*(4/3.7145))^(-0.5) = 0.89349950065...

        assertThat(r).isCloseTo(0.89349950, within(1e-6));

        double sAgain = scheduler.nextForgetStability(d, s, r);
        double sHard = scheduler.nextRecallStability(d, s, r, FsrsRating.HARD);
        double sGood = scheduler.nextRecallStability(d, s, r, FsrsRating.GOOD);
        double sEasy = scheduler.nextRecallStability(d, s, r, FsrsRating.EASY);

        assertThat(sAgain).isCloseTo(1.4332344898, within(1e-6));
        assertThat(sHard).isCloseTo(6.2349660351, within(1e-6));
        assertThat(sGood).isCloseTo(14.8081005065, within(1e-6));
        assertThat(sEasy).isCloseTo(35.6141482564, within(1e-6));

        // Strict ordering: S'_f < S < S'_r(Hard) < S'_r(Good) < S'_r(Easy)
        assertThat(sAgain).isLessThan(s);
        assertThat(s).isLessThan(sHard);
        assertThat(sHard).isLessThan(sGood);
        assertThat(sGood).isLessThan(sEasy);

        // Spacing effect: lower retrievability produces larger recall stability growth
        double sGoodEarly = scheduler.nextRecallStability(d, s, 0.98, FsrsRating.GOOD);
        double sGoodOnTime = scheduler.nextRecallStability(d, s, 0.90, FsrsRating.GOOD);
        double sGoodOverdue = scheduler.nextRecallStability(d, s, 0.70, FsrsRating.GOOD);
        assertThat(sGoodEarly).isLessThan(sGoodOnTime);
        assertThat(sGoodOnTime).isLessThan(sGoodOverdue);

        // Post-lapse stability never exceeds prior stability even at low S and very low R
        double cappedForget = scheduler.nextForgetStability(1.0, 0.5, 0.1);
        assertThat(cappedForget).isLessThanOrEqualTo(0.5).isGreaterThanOrEqualTo(FsrsParameters.MIN_STABILITY);

        assertThatThrownBy(() -> scheduler.nextRecallStability(d, s, r, FsrsRating.AGAIN))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    @DisplayName("NEW card scheduling produces expected LEARNING/REVIEW transitions for all 4 ratings")
    void previewAllRatings_forNewCard_shouldScheduleAllFourOutcomes() {
        FsrsCardState newCard = FsrsCardState.newCard(BASE_TIME);
        Map<FsrsRating, FsrsReviewResult> preview = scheduler.previewAllRatings(newCard, BASE_TIME);

        assertThat(preview).containsOnlyKeys(
                FsrsRating.AGAIN, FsrsRating.HARD, FsrsRating.GOOD, FsrsRating.EASY
        );

        // AGAIN -> LEARNING (+1 min)
        FsrsReviewResult again = preview.get(FsrsRating.AGAIN);
        assertThat(again.getNextState().getState()).isEqualTo(FsrsState.LEARNING);
        assertThat(again.getNextState().getScheduledDays()).isEqualTo(0);
        assertThat(again.getScheduledDuration()).isEqualTo(Duration.ofMinutes(1));
        assertThat(again.getNextState().getNextReviewAt()).isEqualTo(BASE_TIME.plus(1, ChronoUnit.MINUTES));
        assertThat(again.getNextState().getReps()).isEqualTo(1);
        assertThat(again.getNextState().getLapses()).isEqualTo(0);

        // HARD -> LEARNING (+5 min)
        FsrsReviewResult hard = preview.get(FsrsRating.HARD);
        assertThat(hard.getNextState().getState()).isEqualTo(FsrsState.LEARNING);
        assertThat(hard.getScheduledDuration()).isEqualTo(Duration.ofMinutes(5));

        // GOOD -> LEARNING (+10 min)
        FsrsReviewResult good = preview.get(FsrsRating.GOOD);
        assertThat(good.getNextState().getState()).isEqualTo(FsrsState.LEARNING);
        assertThat(good.getScheduledDuration()).isEqualTo(Duration.ofMinutes(10));
        assertThat(good.getStateBefore()).isEqualTo(FsrsState.NEW);
        assertThat(good.getRetrievabilityBeforeReview()).isEqualTo(0.0);

        // EASY -> directly graduates to REVIEW (+14 days)
        FsrsReviewResult easy = preview.get(FsrsRating.EASY);
        assertThat(easy.getNextState().getState()).isEqualTo(FsrsState.REVIEW);
        assertThat(easy.getNextState().getScheduledDays()).isEqualTo(14);
        assertThat(easy.getScheduledDuration()).isEqualTo(Duration.ofDays(14));
        assertThat(easy.getNextState().getNextReviewAt()).isEqualTo(BASE_TIME.plus(14, ChronoUnit.DAYS));

        // review() must match previewAllRatings() exactly
        assertThat(scheduler.review(newCard, FsrsRating.GOOD, BASE_TIME)).isEqualTo(good);
    }

    @Test
    @DisplayName("Full lifecycle simulation: NEW -> LEARNING -> REVIEW -> LAPSE (RELEARNING) -> REVIEW")
    void fullCardLifecycle_shouldTransitionAccuratelyAcrossStates() {
        FsrsCardState card = FsrsCardState.newCard(BASE_TIME);

        // 1. NEW -> GOOD => LEARNING (+10 min), S=3.7145, D=5.1618
        Instant t1 = BASE_TIME;
        FsrsReviewResult r1 = scheduler.review(card, FsrsRating.GOOD, t1);
        card = r1.getNextState();
        assertThat(card.getState()).isEqualTo(FsrsState.LEARNING);
        assertThat(card.getReps()).isEqualTo(1);
        assertThat(card.getLapses()).isEqualTo(0);

        // 2. LEARNING (+10 min) -> GOOD => REVIEW (+4 days), S and D preserved
        Instant t2 = card.getNextReviewAt();
        FsrsReviewResult r2 = scheduler.review(card, FsrsRating.GOOD, t2);
        card = r2.getNextState();
        assertThat(card.getState()).isEqualTo(FsrsState.REVIEW);
        assertThat(card.getScheduledDays()).isEqualTo(4);
        assertThat(card.getStability()).isCloseTo(3.7145, within(1e-6));
        assertThat(card.getDifficulty()).isCloseTo(5.1618, within(1e-6));
        assertThat(card.getReps()).isEqualTo(2);

        // 3. REVIEW (+4 days) -> preview all 4 ratings
        Instant t3 = card.getNextReviewAt();
        Map<FsrsRating, FsrsReviewResult> reviewPreview = scheduler.previewAllRatings(card, t3);
        assertThat(reviewPreview.get(FsrsRating.AGAIN).getNextState().getState()).isEqualTo(FsrsState.RELEARNING);
        assertThat(reviewPreview.get(FsrsRating.AGAIN).getNextState().getLapses()).isEqualTo(1);
        assertThat(reviewPreview.get(FsrsRating.HARD).getNextState().getScheduledDays()).isEqualTo(6);
        assertThat(reviewPreview.get(FsrsRating.GOOD).getNextState().getScheduledDays()).isEqualTo(15);
        assertThat(reviewPreview.get(FsrsRating.EASY).getNextState().getScheduledDays()).isEqualTo(36);

        // Choose GOOD (+15 days)
        FsrsReviewResult r3 = reviewPreview.get(FsrsRating.GOOD);
        assertThat(r3.getStateBefore()).isEqualTo(FsrsState.REVIEW);
        assertThat(r3.getStabilityBefore()).isCloseTo(3.7145, within(1e-6));
        assertThat(r3.getDifficultyBefore()).isCloseTo(5.1618, within(1e-6));
        card = r3.getNextState();
        assertThat(card.getState()).isEqualTo(FsrsState.REVIEW);
        assertThat(card.getElapsedDays()).isEqualTo(4);
        assertThat(card.getScheduledDays()).isEqualTo(15);
        assertThat(card.getReps()).isEqualTo(3);

        // 4. REVIEW (+15 days) -> AGAIN (Lapse!) => RELEARNING (+5 min), lapses=1, S drops
        Instant t4 = card.getNextReviewAt();
        double stabilityBeforeLapse = card.getStability();
        FsrsReviewResult r4 = scheduler.review(card, FsrsRating.AGAIN, t4);
        card = r4.getNextState();
        assertThat(card.getState()).isEqualTo(FsrsState.RELEARNING);
        assertThat(card.getLapses()).isEqualTo(1);
        assertThat(card.getScheduledDays()).isEqualTo(0);
        assertThat(card.getStability()).isLessThan(stabilityBeforeLapse);
        assertThat(card.getDifficulty()).isGreaterThan(5.1618);
        assertThat(r4.getScheduledDuration()).isEqualTo(Duration.ofMinutes(5));

        // 5. RELEARNING (+5 min) -> AGAIN stays RELEARNING without incrementing lapses again
        Instant t5 = card.getNextReviewAt();
        FsrsReviewResult r5 = scheduler.review(card, FsrsRating.AGAIN, t5);
        card = r5.getNextState();
        assertThat(card.getState()).isEqualTo(FsrsState.RELEARNING);
        assertThat(card.getLapses()).isEqualTo(1);

        // 6. RELEARNING (+5 min) -> GOOD graduates back to REVIEW
        Instant t6 = card.getNextReviewAt();
        FsrsReviewResult r6 = scheduler.review(card, FsrsRating.GOOD, t6);
        card = r6.getNextState();
        assertThat(card.getState()).isEqualTo(FsrsState.REVIEW);
        assertThat(card.getScheduledDays()).isGreaterThanOrEqualTo(1);
        assertThat(card.getLapses()).isEqualTo(1);
        assertThat(card.getReps()).isEqualTo(6);
    }

    @Test
    @DisplayName("Same-day REVIEW card keeps strictly increasing intervals (HARD < GOOD < EASY) and handles clock skew")
    void reviewCardSameDayAndClockSkew_shouldStayMonotonicAndSafe() {
        FsrsCardState reviewCard = FsrsCardState.builder()
                .state(FsrsState.REVIEW)
                .stability(10.0)
                .difficulty(5.0)
                .elapsedDays(4)
                .scheduledDays(10)
                .reps(3)
                .lapses(0)
                .lastRating(FsrsRating.GOOD)
                .lastReviewAt(BASE_TIME)
                .nextReviewAt(BASE_TIME.plus(10, ChronoUnit.DAYS))
                .build();

        // Same-day early review (2 hours later => elapsedDays = 0)
        Map<FsrsRating, FsrsReviewResult> sameDay =
                scheduler.previewAllRatings(reviewCard, BASE_TIME.plus(2, ChronoUnit.HOURS));
        int hardDays = sameDay.get(FsrsRating.HARD).getNextState().getScheduledDays();
        int goodDays = sameDay.get(FsrsRating.GOOD).getNextState().getScheduledDays();
        int easyDays = sameDay.get(FsrsRating.EASY).getNextState().getScheduledDays();

        assertThat(hardDays).isLessThan(goodDays);
        assertThat(goodDays).isLessThan(easyDays);

        // Clock skew: review timestamp earlier than lastReviewAt must not produce NaN or negative elapsedDays
        Instant skewedNow = BASE_TIME.minus(1, ChronoUnit.DAYS);
        FsrsReviewResult skewedResult = scheduler.review(reviewCard, FsrsRating.GOOD, skewedNow);
        assertThat(skewedResult.getNextState().getElapsedDays()).isEqualTo(0);
        assertThat(skewedResult.getNextState().getStability()).isFinite().isGreaterThan(0.0);
        assertThat(skewedResult.getRetrievabilityBeforeReview()).isCloseTo(1.0, within(1e-12));
    }

    @Test
    @DisplayName("Parameter validation and enum codes match PostgreSQL schema constraints")
    void parametersAndEnums_shouldValidateInputsAndMatchSchemaCodes() {
        assertThat(FsrsState.fromCode(0)).isEqualTo(FsrsState.NEW);
        assertThat(FsrsState.fromCode(1)).isEqualTo(FsrsState.LEARNING);
        assertThat(FsrsState.fromCode(2)).isEqualTo(FsrsState.REVIEW);
        assertThat(FsrsState.fromCode(3)).isEqualTo(FsrsState.RELEARNING);
        assertThatThrownBy(() -> FsrsState.fromCode(99)).isInstanceOf(IllegalArgumentException.class);

        assertThat(FsrsRating.fromCode(1)).isEqualTo(FsrsRating.AGAIN);
        assertThat(FsrsRating.fromCode(2)).isEqualTo(FsrsRating.HARD);
        assertThat(FsrsRating.fromCode(3)).isEqualTo(FsrsRating.GOOD);
        assertThat(FsrsRating.fromCode(4)).isEqualTo(FsrsRating.EASY);
        assertThat(FsrsRating.AGAIN.isCorrect()).isFalse();
        assertThat(FsrsRating.HARD.isCorrect()).isFalse();
        assertThat(FsrsRating.GOOD.isCorrect()).isTrue();
        assertThat(FsrsRating.EASY.isCorrect()).isTrue();
        assertThatThrownBy(() -> FsrsRating.fromCode(0)).isInstanceOf(IllegalArgumentException.class);

        // Invalid weights length
        assertThatThrownBy(() -> FsrsParameters.of(new double[]{1.0, 2.0}, 0.9, 36500))
                .isInstanceOf(IllegalArgumentException.class);
        // Invalid retention
        assertThatThrownBy(() -> FsrsParameters.withRetention(1.0))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> FsrsParameters.withRetention(0.0))
                .isInstanceOf(IllegalArgumentException.class);
        // Invalid max interval
        assertThatThrownBy(() -> FsrsParameters.of(FsrsParameters.defaultWeights(), 0.9, 0))
                .isInstanceOf(IllegalArgumentException.class);

        // Defensive copy check
        double[] copy = FsrsParameters.defaults().getWeights();
        copy[0] = 999.0;
        assertThat(FsrsParameters.defaults().weight(0)).isCloseTo(0.4872, within(1e-6));
    }
}
