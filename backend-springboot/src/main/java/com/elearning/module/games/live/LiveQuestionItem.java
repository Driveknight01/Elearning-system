package com.elearning.module.games.live;

import com.elearning.module.games.dto.LiveQuestionPublicDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Server-side multiple-choice question with ground-truth answer retained in RAM only.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveQuestionItem {

    private int questionIndex;
    private Long cardId;
    private String prompt;
    private String imageUrl;
    private List<String> options;
    private List<String> optionImageUrls;
    private String correctAnswer;
    private int correctOptionIndex;
    private int timeLimitSec;

    public LiveQuestionPublicDto toPublicDto() {
        return LiveQuestionPublicDto.builder()
                .questionIndex(questionIndex)
                .cardId(cardId)
                .prompt(prompt)
                .imageUrl(imageUrl)
                .options(options)
                .timeLimitSec(timeLimitSec)
                .build();
    }
}
