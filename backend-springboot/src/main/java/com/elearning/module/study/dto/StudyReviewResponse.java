package com.elearning.module.study.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudyReviewResponse {

    private Long cardId;
    private Long setId;
    private String rating;
    private int ratingCode;

    private String state;
    private int stateCode;
    private double stability;
    private double difficulty;
    private double retrievabilityBeforeReview;
    private int elapsedDays;
    private int scheduledDays;
    private long scheduledSeconds;
    private String scheduledLabel;
    private int reps;
    private int lapses;
    private Instant lastReviewAt;
    private Instant nextReviewAt;

    private double dktMasteryProb;
    private boolean dktAsyncTriggered;
    private Map<Integer, IntervalPreviewDto> nextIntervalPreviews;
}
