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
public class SmartSessionResponse {

    private Long setId;
    private String setTitle;
    private String termLang;
    private String defLang;
    private int totalCardsInSet;
    private int dueCount;
    private int weakCount;
    private int newCount;
    private double overallMastery;
    private String dktModelVersion;
    private boolean dktFallbackActive;
    private List<StudyCardItemResponse> cards;
}
