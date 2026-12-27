package com.elearning.module.assessment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Compact history item for past test attempts on a flashcard set.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TestAttemptSummaryResponse {

    private Long attemptId;
    private Long setId;
    private int totalQuestions;
    private int correctAnswers;
    private BigDecimal scorePercent;
    private int durationSeconds;
    private Instant createdAt;
}
