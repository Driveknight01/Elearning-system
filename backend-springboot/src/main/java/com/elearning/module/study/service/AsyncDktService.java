package com.elearning.module.study.service;

import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.study.entity.AiModelVersion;
import com.elearning.module.study.entity.DktKnowledgeState;
import com.elearning.module.study.entity.DktKnowledgeStateId;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.entity.UserCardProgress;
import com.elearning.module.study.fsrs.FsrsScheduler;
import com.elearning.module.study.repository.AiModelVersionRepository;
import com.elearning.module.study.repository.DktKnowledgeStateRepository;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.repository.UserCardProgressRepository;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Asynchronous DKT knowledge-state synchronization service with FSRS-heuristic fallback.
 *
 * <p>Kept as a dedicated Spring bean so {@code @Async} invocations from {@link StudyService}
 * execute on a background thread without adding latency to synchronous FSRS card flips.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AsyncDktService {

    public static final double WEAK_MASTERY_THRESHOLD = 0.60;
    public static final String FALLBACK_MODEL_TAG = "fsrs-heuristic-fallback";
    private static final int MAX_HISTORY_FOR_DKT = 200;

    private final AiDktClient aiDktClient;
    private final FsrsScheduler fsrsScheduler;
    private final UserRepository userRepository;
    private final FlashcardSetRepository flashcardSetRepository;
    private final FlashcardRepository flashcardRepository;
    private final UserCardProgressRepository progressRepository;
    private final LearningLogRepository learningLogRepository;
    private final DktKnowledgeStateRepository knowledgeStateRepository;
    private final AiModelVersionRepository aiModelVersionRepository;

    /**
     * Background entry point triggered after a review transaction commits.
     */
    @Async
    @Transactional
    public void refreshKnowledgeStateAsync(Long userId, Long setId) {
        try {
            refreshKnowledgeState(userId, setId);
        } catch (Exception ex) {
            log.warn("Async DKT refresh failed for userId={}, setId={}: {}", userId, setId, ex.getMessage());
        }
    }

    /**
     * Synchronous core implementation (directly callable in tests and by {@link #refreshKnowledgeStateAsync}).
     */
    @Transactional
    public DktRefreshOutcome refreshKnowledgeState(Long userId, Long setId) {
        Optional<User> userOpt = userRepository.findByIdAndDeletedAtIsNull(userId);
        Optional<FlashcardSet> setOpt = flashcardSetRepository.findByIdAndDeletedAtIsNull(setId);
        if (userOpt.isEmpty() || setOpt.isEmpty()) {
            return DktRefreshOutcome.empty();
        }

        List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(setId);
        if (cards.isEmpty()) {
            return DktRefreshOutcome.empty();
        }

        List<Long> targetCardIds = cards.stream().map(Flashcard::getId).toList();
        List<LearningLog> recentLogsDesc = learningLogRepository.findRecentByUserIdAndSetId(
                userId, setId, PageRequest.of(0, MAX_HISTORY_FOR_DKT)
        );
        List<LearningLog> chronologicalLogs = new ArrayList<>(recentLogsDesc);
        Collections.reverse(chronologicalLogs);

        List<AiDktClient.DktInteractionPayload> historyPayloads = chronologicalLogs.stream()
                .map(entry -> AiDktClient.DktInteractionPayload.builder()
                        .cardId(entry.getCard().getId())
                        .correct(entry.isCorrect())
                        .conceptTag(entry.getCard().getConceptTag())
                        .responseTimeMs(entry.getResponseTimeMs())
                        .build())
                .toList();

        AiDktClient.DktPredictApiRequest apiRequest = AiDktClient.DktPredictApiRequest.builder()
                .userId(userId)
                .setId(setId)
                .history(historyPayloads)
                .targetCardIds(targetCardIds)
                .weakThreshold(WEAK_MASTERY_THRESHOLD)
                .build();

        List<UserCardProgress> progresses = progressRepository.findAllByUserIdAndFlashcardSetId(userId, setId);
        Map<Long, UserCardProgress> progressByCardId = progresses.stream()
                .collect(Collectors.toMap(p -> p.getCard().getId(), Function.identity(), (a, b) -> a));

        Optional<AiDktClient.DktPredictApiResponse> aiResponseOpt = aiDktClient.predictMastery(apiRequest);

        boolean usedFallback;
        String modelVersionTag;
        Map<Long, Double> masteryScores;
        double overallMastery;
        List<Long> weakCardIds;

        if (aiResponseOpt.isPresent()) {
            AiDktClient.DktPredictApiResponse aiResp = aiResponseOpt.get();
            usedFallback = false;
            modelVersionTag = (aiResp.getModelVersion() != null && !aiResp.getModelVersion().isBlank())
                    ? aiResp.getModelVersion()
                    : "dkt-lstm-v1.0";
            masteryScores = new LinkedHashMap<>();
            for (Long cardId : targetCardIds) {
                double score = clampScore(aiResp.getMasteryScores().getOrDefault(cardId, 0.5));
                masteryScores.put(cardId, round4(score));
            }
            overallMastery = round4(clampScore(aiResp.getOverallMastery()));
            weakCardIds = aiResp.getWeakCardIds() != null
                    ? new ArrayList<>(aiResp.getWeakCardIds())
                    : computeWeakCardIds(masteryScores);
        } else {
            usedFallback = true;
            modelVersionTag = FALLBACK_MODEL_TAG;
            Instant now = Instant.now();
            masteryScores = computeFsrsHeuristicMastery(targetCardIds, progressByCardId, now);
            overallMastery = round4(masteryScores.values().stream()
                    .mapToDouble(Double::doubleValue)
                    .average()
                    .orElse(0.5));
            weakCardIds = computeWeakCardIds(masteryScores);
        }

        // 1. Update cached dkt_mastery_prob on existing user_card_progress rows
        List<UserCardProgress> updatedProgresses = new ArrayList<>();
        for (Map.Entry<Long, Double> entry : masteryScores.entrySet()) {
            UserCardProgress progress = progressByCardId.get(entry.getKey());
            if (progress != null) {
                progress.setDktMasteryProb(entry.getValue());
                updatedProgresses.add(progress);
            }
        }
        if (!updatedProgresses.isEmpty()) {
            progressRepository.saveAll(updatedProgresses);
        }

        // 2. Resolve or persist model version record (only for real AI model tags)
        AiModelVersion modelVersion = usedFallback
                ? null
                : resolveOrCreateModelVersion(modelVersionTag);

        // 3. Upsert dkt_knowledge_states
        Map<String, Double> jsonCardMastery = new HashMap<>();
        masteryScores.forEach((cid, prob) -> jsonCardMastery.put(String.valueOf(cid), prob));

        DktKnowledgeState state = knowledgeStateRepository
                .findByIdUserIdAndIdSetId(userId, setId)
                .orElseGet(() -> DktKnowledgeState.builder()
                        .id(new DktKnowledgeStateId(userId, setId))
                        .user(userOpt.get())
                        .flashcardSet(setOpt.get())
                        .newEntity(true)
                        .build());

        state.setModelVersion(modelVersion);
        state.setOverallMastery(BigDecimal.valueOf(overallMastery).setScale(4, RoundingMode.HALF_UP));
        state.setCardMasteryMap(jsonCardMastery);
        state.setWeakCardIds(weakCardIds);
        state.setUpdatedAt(Instant.now());
        knowledgeStateRepository.save(state);

        return new DktRefreshOutcome(usedFallback, modelVersionTag, overallMastery, masteryScores, weakCardIds);
    }

    /**
     * Pure-FSRS heuristic mastery score used seamlessly whenever Python {@code ai-ml-service} is offline.
     */
    Map<Long, Double> computeFsrsHeuristicMastery(
            List<Long> cardIds,
            Map<Long, UserCardProgress> progressByCardId,
            Instant now
    ) {
        Map<Long, Double> scores = new LinkedHashMap<>();
        for (Long cardId : cardIds) {
            UserCardProgress progress = progressByCardId.get(cardId);
            if (progress == null || progress.getReps() == 0) {
                scores.put(cardId, 0.5000);
                continue;
            }
            double retrievability = fsrsScheduler.calculateRetrievability(progress.toFsrsCardState(), now);
            double easiness = clampScore((10.0 - progress.getDifficulty()) / 9.0);
            double lapseFactor = Math.exp(-0.5 * Math.max(progress.getLapses(), 0));
            double heuristic = 0.55 * retrievability + 0.30 * easiness + 0.15 * lapseFactor;
            scores.put(cardId, round4(Math.min(Math.max(heuristic, 0.05), 0.98)));
        }
        return scores;
    }

    private AiModelVersion resolveOrCreateModelVersion(String versionTag) {
        return aiModelVersionRepository.findByVersionTag(versionTag)
                .orElseGet(() -> aiModelVersionRepository.save(
                        AiModelVersion.builder()
                                .modelType("DKT_LSTM")
                                .versionTag(versionTag)
                                .weightsPath("app/dkt/weights/" + versionTag + ".pt")
                                .active(true)
                                .trainedAt(Instant.now())
                                .build()
                ));
    }

    private static List<Long> computeWeakCardIds(Map<Long, Double> scores) {
        return scores.entrySet().stream()
                .filter(e -> e.getValue() < WEAK_MASTERY_THRESHOLD)
                .sorted(Comparator.<Map.Entry<Long, Double>>comparingDouble(Map.Entry::getValue)
                        .thenComparingLong(Map.Entry::getKey))
                .map(Map.Entry::getKey)
                .toList();
    }

    private static double clampScore(double val) {
        if (!Double.isFinite(val)) {
            return 0.5;
        }
        return Math.min(Math.max(val, 0.0), 1.0);
    }

    private static double round4(double val) {
        return Math.round(val * 10_000.0) / 10_000.0;
    }

    public record DktRefreshOutcome(
            boolean usedFallback,
            String modelVersion,
            double overallMastery,
            Map<Long, Double> masteryScores,
            List<Long> weakCardIds
    ) {
        public static DktRefreshOutcome empty() {
            return new DktRefreshOutcome(true, FALLBACK_MODEL_TAG, 0.5, Collections.emptyMap(), Collections.emptyList());
        }
    }
}
