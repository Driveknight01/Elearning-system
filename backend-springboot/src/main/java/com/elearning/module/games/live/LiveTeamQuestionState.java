package com.elearning.module.games.live;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Active question state shared by a team in {@code TEAM_LIVE}.
 * Every member sees the same prompt, but {@code correctAnswer} is placed in
 * {@code optionsByParticipantId} of EXACTLY ONE member ({@code correctHolderParticipantId}).
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveTeamQuestionState {

    private int roundNumber;
    private Long cardId;
    private String prompt;
    private String imageUrl;
    private String correctAnswer;
    private String correctHolderParticipantId;

    @Builder.Default
    private Map<String, List<String>> optionsByParticipantId = new HashMap<>();

    @Builder.Default
    private Map<String, List<String>> optionImageUrlsByParticipantId = new HashMap<>();

    private List<String> optionImageUrls;
}
