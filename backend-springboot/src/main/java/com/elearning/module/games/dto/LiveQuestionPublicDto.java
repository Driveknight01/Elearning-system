package com.elearning.module.games.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveQuestionPublicDto {

    private int questionIndex;
    private Long cardId;
    private String prompt;
    private String imageUrl;
    private List<String> options;
    private int timeLimitSec;
}
