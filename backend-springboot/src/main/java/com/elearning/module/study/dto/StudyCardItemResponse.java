package com.elearning.module.study.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

/**
 * Card payload returned by {@code /due-cards} and {@code /smart-session},
 * combining card content, FSRS memory parameters, DKT mastery probability, and 4-button interval previews.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudyCardItemResponse {

    private Long cardId;
    private Long setId;
    private String setTitle;
    private String term;
    private String definition;
    private String hint;
    private String imageUrl;
    private String audioUrl;
    private String conceptTag;
    private Integer orderIndex;
    private boolean starred;

    private String state;
    private int stateCode;
    private double stability;
    private double difficulty;
    private double retrievability;
    private int reps;
    private int lapses;
    private Instant lastReviewAt;
    private Instant nextReviewAt;
    private boolean due;

    private double dktMasteryProb;
    private boolean weak;
    private String priorityReason;

    /**
     * Map keyed by rating code string ("1"=AGAIN, "2"=HARD, "3"=GOOD, "4"=EASY).
     */
    private Map<Integer, IntervalPreviewDto> intervalPreviews;
}
