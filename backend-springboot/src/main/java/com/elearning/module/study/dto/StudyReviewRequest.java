package com.elearning.module.study.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudyReviewRequest {

    @NotNull(message = "cardId không được để trống")
    private Long cardId;

    @NotNull(message = "rating không được để trống")
    @Min(value = 1, message = "rating phải từ 1 (Again) đến 4 (Easy)")
    @Max(value = 4, message = "rating phải từ 1 (Again) đến 4 (Easy)")
    private Integer rating;

    @Min(value = 0, message = "responseTimeMs phải >= 0")
    private Integer responseTimeMs;

    @Size(max = 30, message = "studyMode tối đa 30 ký tự")
    private String studyMode;

    /**
     * Optional review timestamp (used primarily by Android offline batch sync).
     * Defaults to server {@link Instant#now()} when omitted.
     */
    private Instant reviewedAt;

    /**
     * Optional share token when studying a {@code LINK_ONLY} flashcard set.
     */
    private String shareToken;
}
