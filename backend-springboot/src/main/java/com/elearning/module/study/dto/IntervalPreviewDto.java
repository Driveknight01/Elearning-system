package com.elearning.module.study.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Preview of the scheduled next interval for one FSRS rating button (Again / Hard / Good / Easy).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class IntervalPreviewDto {

    private String rating;
    private int ratingCode;
    private String nextState;
    private int scheduledDays;
    private long scheduledSeconds;
    private String label;
}
