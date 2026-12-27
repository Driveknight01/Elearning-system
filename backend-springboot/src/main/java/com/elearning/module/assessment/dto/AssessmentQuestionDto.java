package com.elearning.module.assessment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Single generated question item for Test or Adaptive Learn mode.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AssessmentQuestionDto {

    private Long cardId;
    private int questionIndex;
    private QuestionType questionType;
    private PromptSide promptSide;
    private String prompt;
    private String hint;
    private String imageUrl;
    private String audioUrl;

    /**
     * Choice list for {@code MULTIPLE_CHOICE} (up to 4 options). Null for other types.
     */
    private List<String> options;

    /**
     * Candidate answer displayed for {@code TRUE_FALSE} ("Đúng hay Sai?").
     */
    private String presentedAnswer;

    /**
     * Reference answer returned in {@code ADAPTIVE_LEARN} mode for immediate client-side feedback.
     */
    private String expectedAnswer;

    /**
     * Current DKT mastery probability [0, 1] used to select the adaptive question type.
     */
    private Double dktMasteryProb;

    private boolean newCard;
    private boolean starred;
}
