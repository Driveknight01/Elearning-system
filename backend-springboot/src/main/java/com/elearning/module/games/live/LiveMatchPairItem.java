package com.elearning.module.games.live;

import com.elearning.module.games.dto.LiveMatchPairDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Shared board pair for {@code MATCH_RACE_1V1} so both competitors receive identical cards.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LiveMatchPairItem {

    private int pairIndex;
    private Long cardId;
    private String term;
    private String definition;
    private String imageUrl;

    public LiveMatchPairDto toDto() {
        return LiveMatchPairDto.builder()
                .pairIndex(pairIndex)
                .cardId(cardId)
                .term(term)
                .definition(definition)
                .imageUrl(imageUrl)
                .build();
    }
}
