package com.elearning.module.flashcard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Response payload for multilingual flashcard typing suggestions.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WordSuggestionResponse {

    private String query;
    private String lang;
    private String side;
    private List<WordSuggestionItemDto> items;
}
