package com.elearning.module.assessment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Graded test submission summary returned by {@code POST /api/v1/assessments/submit-test}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitTestResponse {

    private Long attemptId;
    private Long setId;
    private String setTitle;
    private AssessmentMode mode;
    private int totalQuestions;
    private int correctAnswers;
    private BigDecimal scorePercent;
    private int durationSeconds;
    private Instant submittedAt;
    private List<TestQuestionResultDto> results;
}
