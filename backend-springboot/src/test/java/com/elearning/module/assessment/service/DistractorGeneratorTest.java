package com.elearning.module.assessment.service;

import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.flashcard.entity.Flashcard;
import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class DistractorGeneratorTest {

    private final DistractorGenerator generator = new DistractorGenerator();

    @Test
    void generateOptions_returns4UniqueOptions_whenSetHas5DistinctCards() {
        List<Flashcard> cards = List.of(
                card(1L, "apple", "quả táo"),
                card(2L, "banana", "quả chuối"),
                card(3L, "orange", "quả cam"),
                card(4L, "grape", "quả nho"),
                card(5L, "mango", "quả xoài")
        );

        List<String> options = generator.generateOptions(cards.get(0), cards, PromptSide.TERM, new Random(42));

        assertThat(options).hasSize(4);
        assertThat(options).contains("quả táo");
        assertThat(new HashSet<>(options)).hasSize(4);
    }

    @Test
    void generateOptions_returns2Options_whenSetOnlyHas2Cards() {
        List<Flashcard> cards = List.of(
                card(1L, "hello", "xin chào"),
                card(2L, "goodbye", "tạm biệt")
        );

        List<String> options = generator.generateOptions(cards.get(0), cards, PromptSide.TERM, new Random(1));

        assertThat(options).hasSize(2);
        assertThat(options).containsExactlyInAnyOrder("xin chào", "tạm biệt");
    }

    @Test
    void generateOptions_deduplicatesIdenticalDefinitions() {
        List<Flashcard> cards = List.of(
                card(1L, "fast", "nhanh"),
                card(2L, "quick", "  NHANH  "),
                card(3L, "slow", "chậm"),
                card(4L, "big", "to lớn")
        );

        List<String> options = generator.generateOptions(cards.get(0), cards, PromptSide.TERM, new Random(7));

        assertThat(options).hasSize(3);
        Set<String> normalized = new HashSet<>();
        options.forEach(o -> normalized.add(DistractorGenerator.normalizeText(o)));
        assertThat(normalized).containsExactlyInAnyOrder("nhanh", "chậm", "to lớn");
    }

    @Test
    void generateOptions_supportsDefinitionPromptSide() {
        List<Flashcard> cards = List.of(
                card(1L, "CPU", "Central Processing Unit"),
                card(2L, "RAM", "Random Access Memory"),
                card(3L, "GPU", "Graphics Processing Unit"),
                card(4L, "SSD", "Solid State Drive")
        );

        List<String> options = generator.generateOptions(cards.get(0), cards, PromptSide.DEFINITION, new Random(3));

        assertThat(options).hasSize(4);
        assertThat(options).contains("CPU");
    }

    private Flashcard card(Long id, String term, String definition) {
        return Flashcard.builder()
                .id(id)
                .term(term)
                .definition(definition)
                .build();
    }
}
