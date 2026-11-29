package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveMissedCardResponse {

    private Long cardId;
    private String term;
    private String definition;
    private int missCount;
}
