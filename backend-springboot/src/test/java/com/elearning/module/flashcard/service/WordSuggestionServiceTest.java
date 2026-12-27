package com.elearning.module.flashcard.service;

import com.elearning.module.flashcard.dto.WordSuggestionResponse;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WordSuggestionServiceTest {

    @Mock
    private FlashcardRepository flashcardRepository;

    @Test
    void suggest_englishDictionaryMatchesPrefix() {
        when(flashcardRepository.findTopPublicTermSuggestions(anyString(), anyString(), any())).thenReturn(List.of());
        WordSuggestionService service = new WordSuggestionService(flashcardRepository, RestClient.builder().build());

        WordSuggestionResponse res = service.suggest("com", "en", "term", 3);

        assertThat(res.getLang()).isEqualTo("en");
        assertThat(res.getItems()).hasSize(3);
        assertThat(res.getItems().get(0).getText().toLowerCase()).startsWith("com");
    }

    @Test
    void suggest_vietnameseSupportsAccentFoldedPrefix() {
        when(flashcardRepository.findTopPublicDefinitionSuggestions(anyString(), anyString(), any())).thenReturn(List.of());
        WordSuggestionService service = new WordSuggestionService(flashcardRepository, RestClient.builder().build());

        WordSuggestionResponse res = service.suggest("bo cu", "vi", "definition", 3);

        assertThat(res.getItems()).isNotEmpty();
        assertThat(res.getItems().get(0).getText()).isEqualTo("bỏ cuộc");
    }

    @Test
    void suggest_chineseAndJapaneseSupportPinyinAndRomaji() {
        when(flashcardRepository.findTopPublicTermSuggestions(anyString(), anyString(), any())).thenReturn(List.of());
        WordSuggestionService service = new WordSuggestionService(flashcardRepository, RestClient.builder().build());

        WordSuggestionResponse zhRes = service.suggest("fang", "zh", "term", 3);
        assertThat(zhRes.getItems()).isNotEmpty();
        assertThat(zhRes.getItems().get(0).getText()).isEqualTo("放弃");

        WordSuggestionResponse jaRes = service.suggest("benk", "ja", "term", 3);
        assertThat(jaRes.getItems()).isNotEmpty();
        assertThat(jaRes.getItems().get(0).getText()).isEqualTo("勉強");
    }

    @Test
    void suggest_japaneseToEnglishReturnsCleanEnglishNotRomaji() {
        when(flashcardRepository.findTopDefinitionsForExactTerm(anyString(), anyString(), anyString(), any())).thenReturn(List.of());
        WordSuggestionService service = new WordSuggestionService(flashcardRepository, RestClient.builder().build());

        WordSuggestionResponse res = service.suggest("", "en", "definition", "先生", "ja", 3);
        assertThat(res.getItems()).isNotEmpty();
        assertThat(res.getItems().get(0).getText()).isEqualTo("teacher");
        assertThat(res.getItems()).noneMatch((i) -> i.getText().equalsIgnoreCase("sensei"));
    }

    @Test
    void suggest_symbolsReturnEmpty() {
        WordSuggestionService service = new WordSuggestionService(flashcardRepository, RestClient.builder().build());

        assertThat(service.suggest("x+", "math", "term", 3).getItems()).isEmpty();
        assertThat(service.suggest("H2", "chem", "term", 3).getItems()).isEmpty();
    }
}
