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
public class SyncBatchReviewResponse {

    private int totalReceived;
    private int processedCount;
    private int skippedCount;
    private List<Long> affectedSetIds;
    private List<StudyReviewResponse> results;
}
