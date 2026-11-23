package com.elearning.module.study.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DueCardsResponse {

    private long totalDueCount;
    private int returnedCount;
    private List<StudyCardItemResponse> cards;
}
