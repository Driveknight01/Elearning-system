package com.elearning.module.assessment.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Request payload for {@code POST /api/v1/assessments/submit-test}.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SubmitTestRequest {

    @NotNull(message = "setId không được để trống")
    private Long setId;

    private AssessmentMode mode;

    private PromptSide promptSide;

    @Min(value = 0, message = "durationSeconds phải >= 0")
    private Integer durationSeconds;

    private String shareToken;

    @NotEmpty(message = "Danh sách câu trả lời không được rỗng")
    @Valid
    private List<SubmitAnswerItem> answers;
}
