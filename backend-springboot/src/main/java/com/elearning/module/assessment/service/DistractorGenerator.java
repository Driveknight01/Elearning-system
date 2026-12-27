package com.elearning.module.assessment.service;

import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.flashcard.entity.Flashcard;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Random;
import java.util.Set;

/**
 * Generates plausible multiple-choice distractors from sibling cards in the same flashcard set.
 */
@Component
public class DistractorGenerator {

    private static final int MAX_DISTRACTORS = 3;

    /**
     * Generates up to 4 shuffled options (1 correct answer + up to 3 smart distractors).
     * For tiny sets (e.g., 2 or 3 unique cards), returns {@code min(4, uniqueCount)} options
     * instead of fabricating synthetic answers.
     */
    public List<String> generateOptions(
            Flashcard targetCard,
            List<Flashcard> allCardsInSet,
            PromptSide promptSide,
            Random random
    ) {
        String correctAnswer = extractAnswer(targetCard, promptSide);
        if (correctAnswer.isEmpty()) {
            return List.of();
        }

        String normalizedCorrect = normalizeText(correctAnswer);
        Set<String> seenNormalized = new HashSet<>();
        seenNormalized.add(normalizedCorrect);

        List<String> uniqueCandidates = new ArrayList<>();
        for (Flashcard candidate : allCardsInSet) {
            if (Objects.equals(candidate.getId(), targetCard.getId())) {
                continue;
            }
            String candidateText = extractAnswer(candidate, promptSide);
            if (candidateText.isEmpty()) {
                continue;
            }
            String normalizedCandidate = normalizeText(candidateText);
            if (seenNormalized.add(normalizedCandidate)) {
                uniqueCandidates.add(candidateText);
            }
        }

        if (uniqueCandidates.isEmpty()) {
            return List.of(correctAnswer);
        }

        // Prefer distractors with similar length to the correct answer, plus slight randomness
        // among top candidates so repeated tests vary naturally.
        int targetLength = correctAnswer.length();
        List<ScoredCandidate> scored = new ArrayList<>(uniqueCandidates.size());
        for (String candidate : uniqueCandidates) {
            int lengthDiff = Math.abs(candidate.length() - targetLength);
            double jitter = random.nextDouble() * 4.0;
            scored.add(new ScoredCandidate(candidate, lengthDiff + jitter));
        }
        scored.sort(Comparator.comparingDouble(ScoredCandidate::score));

        int distractorCount = Math.min(MAX_DISTRACTORS, scored.size());
        List<String> options = new ArrayList<>(1 + distractorCount);
        options.add(correctAnswer);
        for (int i = 0; i < distractorCount; i++) {
            options.add(scored.get(i).text());
        }

        Collections.shuffle(options, random);
        return options;
    }

    /**
     * Picks a distinct wrong answer from another card for {@code TRUE_FALSE} questions.
     */
    public Optional<String> pickWrongAnswer(
            Flashcard targetCard,
            List<Flashcard> allCardsInSet,
            PromptSide promptSide,
            Random random
    ) {
        String correctAnswer = extractAnswer(targetCard, promptSide);
        String normalizedCorrect = normalizeText(correctAnswer);

        List<String> candidates = new ArrayList<>();
        for (Flashcard candidate : allCardsInSet) {
            if (Objects.equals(candidate.getId(), targetCard.getId())) {
                continue;
            }
            String text = extractAnswer(candidate, promptSide);
            if (!text.isEmpty() && !normalizeText(text).equals(normalizedCorrect)) {
                candidates.add(text);
            }
        }
        if (candidates.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(candidates.get(random.nextInt(candidates.size())));
    }

    public static String extractPrompt(Flashcard card, PromptSide promptSide) {
        String raw = promptSide == PromptSide.DEFINITION ? card.getDefinition() : card.getTerm();
        return raw == null ? "" : raw.trim();
    }

    public static String extractAnswer(Flashcard card, PromptSide promptSide) {
        String raw = promptSide == PromptSide.DEFINITION ? card.getTerm() : card.getDefinition();
        return raw == null ? "" : raw.trim();
    }

    public static String normalizeText(String input) {
        if (input == null) {
            return "";
        }
        return input.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private record ScoredCandidate(String text, double score) {
    }
}
