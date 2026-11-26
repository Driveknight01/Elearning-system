package com.elearning.module.assessment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Per-question graded outcome persisted in {@code test_attempts.details_json} and returned to clients.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TestQuestionResultDto {

    private Long cardId;
    private String term;
    private String definition;
    private QuestionType questionType;
    private String prompt;
    private String userAnswer;
    private String correctAnswer;
    private boolean correct;
}
