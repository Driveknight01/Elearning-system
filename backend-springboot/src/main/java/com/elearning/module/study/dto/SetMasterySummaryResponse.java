package com.elearning.module.study.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SetMasterySummaryResponse {

    private Long setId;
    private String setTitle;
    private int totalCards;
    private int masteredCount;
    private int learningCount;
    private int newCount;
    private int dueCount;
    private int weakCount;
    private double overallMastery;
    private List<Long> weakCardIds;
    private Map<Long, Double> cardMasteries;
    private String dktModelVersion;
    private boolean dktFallbackActive;
    private Instant updatedAt;
}
