package com.elearning.module.flashcard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Single vocabulary suggestion item returned during live flashcard typing.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WordSuggestionItemDto {

    private String text;
    private String pairedText;
    private String lang;
    private String source; // "db" | "dictionary" | "datamuse" | "wikipedia"
}
