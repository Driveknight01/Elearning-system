package com.elearning.module.assessment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Response payload for {@code GET /api/v1/assessments/generate-test}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GeneratedTestResponse {

    private Long setId;
    private String setTitle;
    private AssessmentMode mode;
    private PromptSide promptSide;
    private int totalQuestions;
    private double adaptiveWrittenThreshold;
    private List<AssessmentQuestionDto> questions;
}
