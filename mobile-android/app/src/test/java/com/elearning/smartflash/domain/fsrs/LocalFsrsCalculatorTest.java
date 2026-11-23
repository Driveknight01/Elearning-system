package com.elearning.smartflash.domain.fsrs;

import org.junit.Before;
import org.junit.Test;

import java.util.Map;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

/**
 * Unit tests verifying that Android {@link LocalFsrsCalculator} produces identical
 * FSRS-4.5 results to the Spring Boot {@code FsrsScheduler}.
 */
public class LocalFsrsCalculatorTest {

    private static final long DAY_MS = 86_400_000L;
    private static final long BASE_NOW = 1_760_000_000_000L;

    private LocalFsrsCalculator calculator;

    @Before
    public void setUp() {
        calculator = new LocalFsrsCalculator();
    }

    @Test
    public void previewNewCard_matchesDefaultFsrs45Weights() {
        FsrsCardState card = FsrsCardState.newCard(BASE_NOW);
        Map<FsrsRating, FsrsReviewResult> preview = calculator.previewAllRatings(card, BASE_NOW);

        assertEquals(4, preview.size());

        FsrsReviewResult again = preview.get(FsrsRating.AGAIN);
        assertEquals(FsrsState.LEARNING, again.getNextState().getState());
        assertEquals(0.4872, again.getNextState().getStability(), 1e-6);
        assertEquals(60L, again.getScheduledSeconds());
        assertEquals("1 phút", again.getFormattedLabel());

        FsrsReviewResult good = preview.get(FsrsRating.GOOD);
        assertEquals(FsrsState.LEARNING, good.getNextState().getState());
        assertEquals(3.7145, good.getNextState().getStability(), 1e-6);
        assertEquals(5.1618, good.getNextState().getDifficulty(), 1e-6);
        assertEquals(600L, good.getScheduledSeconds());
        assertEquals("10 phút", good.getFormattedLabel());

        FsrsReviewResult easy = preview.get(FsrsRating.EASY);
        assertEquals(FsrsState.REVIEW, easy.getNextState().getState());
        assertEquals(13.8206, easy.getNextState().getStability(), 1e-6);
        assertEquals(14, easy.getNextState().getScheduledDays());
        assertEquals("14 ngày", easy.getFormattedLabel());
    }

    @Test
    public void learningCardGraduatesToReviewOnGood_andIncreasesStabilityAfterElapsedDays() {
        FsrsCardState newCard = FsrsCardState.newCard(BASE_NOW);
        FsrsReviewResult firstGood = calculator.review(newCard, FsrsRating.GOOD, BASE_NOW);

        long afterTenMinutes = BASE_NOW + 600_000L;
        FsrsReviewResult graduated = calculator.review(firstGood.getNextState(), FsrsRating.GOOD, afterTenMinutes);

        assertEquals(FsrsState.REVIEW, graduated.getNextState().getState());
        assertEquals(4, graduated.getNextState().getScheduledDays());
        assertEquals(2, graduated.getNextState().getReps());

        long fourDaysLater = afterTenMinutes + 4 * DAY_MS;
        FsrsReviewResult recall = calculator.review(graduated.getNextState(), FsrsRating.GOOD, fourDaysLater);

        assertEquals(FsrsState.REVIEW, recall.getNextState().getState());
        assertTrue(recall.getNextState().getStability() > graduated.getNextState().getStability());
        assertTrue(recall.getNextState().getScheduledDays() > 4);
    }

    @Test
    public void reviewCardAgain_transitionsToRelearningAndDecreasesStability() {
        FsrsCardState reviewCard = FsrsCardState.builder()
                .state(FsrsState.REVIEW)
                .stability(12.0)
                .difficulty(5.0)
                .elapsedDays(12)
                .scheduledDays(12)
                .reps(4)
                .lapses(0)
                .lastRating(FsrsRating.GOOD)
                .lastReviewAtEpochMs(BASE_NOW)
                .nextReviewAtEpochMs(BASE_NOW + 12 * DAY_MS)
                .build();

        long reviewAt = BASE_NOW + 12 * DAY_MS;
        FsrsReviewResult lapsed = calculator.review(reviewCard, FsrsRating.AGAIN, reviewAt);

        assertEquals(FsrsState.RELEARNING, lapsed.getNextState().getState());
        assertEquals(1, lapsed.getNextState().getLapses());
        assertEquals(0, lapsed.getNextState().getScheduledDays());
        assertTrue(lapsed.getNextState().getStability() <= 12.0);
        assertEquals(0.9, lapsed.getRetrievabilityBeforeReview(), 1e-3);
    }

    @Test
    public void forgettingCurve_matchesPowerLawAtStabilityBoundary() {
        assertEquals(0.9, calculator.forgettingCurve(10.0, 10.0), 1e-9);
        assertEquals(1.0, calculator.forgettingCurve(0.0, 10.0), 1e-9);
        assertEquals(0.0, calculator.forgettingCurve(5.0, 0.0), 1e-9);
    }
}
