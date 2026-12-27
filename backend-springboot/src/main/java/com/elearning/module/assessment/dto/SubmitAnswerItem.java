package com.elearning.module.assessment.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Single submitted answer item inside {@link SubmitTestRequest}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitAnswerItem {

    @NotNull(message = "cardId không được để trống")
    private Long cardId;

    @NotNull(message = "questionType không được để trống")
    private QuestionType questionType;

    /**
     * Selected option text, typed written answer, or {@code "true"}/{@code "false"} for {@code TRUE_FALSE}.
     */
    private String userAnswer;

    /**
     * Required for {@code TRUE_FALSE} so the server knows which definition/term was shown.
     */
    private String presentedAnswer;

    /**
     * Used for {@code FLASHCARD_KNOW} (true = Know, false = Don't Know).
     */
    private Boolean isKnown;

    /**
     * Optional client-measured response time in milliseconds.
     */
    private Integer responseTimeMs;
}
