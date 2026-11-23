package com.elearning.module.study.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.StarredCard;
import com.elearning.module.flashcard.entity.StudyMode;
import com.elearning.module.flashcard.entity.UserSetInteraction;
import com.elearning.module.flashcard.entity.UserSetInteractionId;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.flashcard.repository.StarredCardRepository;
import com.elearning.module.flashcard.repository.UserSetInteractionRepository;
import com.elearning.module.study.dto.DueCardsResponse;
import com.elearning.module.study.dto.IntervalPreviewDto;
import com.elearning.module.study.dto.SetMasterySummaryResponse;
import com.elearning.module.study.dto.SmartSessionResponse;
import com.elearning.module.study.dto.StudyCardItemResponse;
import com.elearning.module.study.dto.StudyReviewRequest;
import com.elearning.module.study.dto.StudyReviewResponse;
import com.elearning.module.study.dto.SyncBatchReviewRequest;
import com.elearning.module.study.dto.SyncBatchReviewResponse;
import com.elearning.module.study.entity.DktKnowledgeState;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.entity.UserCardProgress;
import com.elearning.module.study.fsrs.FsrsCardState;
import com.elearning.module.study.fsrs.FsrsRating;
import com.elearning.module.study.fsrs.FsrsReviewResult;
import com.elearning.module.study.fsrs.FsrsScheduler;
import com.elearning.module.study.fsrs.FsrsState;
import com.elearning.module.study.repository.DktKnowledgeStateRepository;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.repository.UserCardProgressRepository;
import com.elearning.module.user.entity.Role;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Core study orchestration service combining synchronous FSRS-4.5 scheduling (< 5ms)
 * with asynchronous DKT mastery updates and pure-FSRS heuristic fallback.
 */
@Service
@RequiredArgsConstructor
public class StudyService {

    private static final int DEFAULT_LIMIT = 20;
    private static final int MAX_LIMIT = 100;
    private static final String DEFAULT_STUDY_MODE = "FLASHCARD_FSRS";

    private final FsrsScheduler fsrsScheduler;
    private final AsyncDktService asyncDktService;
    private final UserRepository userRepository;
    private final FlashcardSetRepository flashcardSetRepository;
    private final FlashcardRepository flashcardRepository;
    private final UserCardProgressRepository progressRepository;
    private final LearningLogRepository learningLogRepository;
    private final DktKnowledgeStateRepository knowledgeStateRepository;
    private final StarredCardRepository starredCardRepository;
    private final UserSetInteractionRepository interactionRepository;

    @Transactional(readOnly = true)
    public DueCardsResponse getDueCards(
            UserPrincipal currentUser,
            Long setId,
            Integer limit,
            Boolean includeNew,
            String shareToken
    ) {
        int safeLimit = normalizeLimit(limit);
        Instant now = Instant.now();

        if (setId != null) {
            FlashcardSet set = loadAccessibleSet(setId, shareToken, currentUser);
            boolean shouldIncludeNew = includeNew == null || includeNew;
            List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(setId);
            Map<Long, UserCardProgress> progressByCard = loadProgressMap(currentUser.getId(), setId);
            Set<Long> starredCardIds = loadStarredCardIds(currentUser.getId(), setId);

            List<StudyCardItemResponse> dueItems = new ArrayList<>();
            List<StudyCardItemResponse> newItems = new ArrayList<>();

            for (Flashcard card : cards) {
                UserCardProgress progress = progressByCard.get(card.getId());
                if (progress == null) {
                    if (shouldIncludeNew) {
                        newItems.add(toStudyCardItem(
                                card, set, null, starredCardIds.contains(card.getId()), now, "NEW_CARD"
                        ));
                    }
                } else if (!progress.getNextReviewAt().isAfter(now)) {
                    boolean weak = progress.getDktMasteryProb() < AsyncDktService.WEAK_MASTERY_THRESHOLD;
                    dueItems.add(toStudyCardItem(
                            card, set, progress, starredCardIds.contains(card.getId()), now,
                            weak ? "DUE_AND_WEAK" : "DUE_FSRS"
                    ));
                }
            }

            dueItems.sort(Comparator
                    .comparing(StudyCardItemResponse::getNextReviewAt)
                    .thenComparingDouble(StudyCardItemResponse::getDktMasteryProb));

            List<StudyCardItemResponse> combined = new ArrayList<>(dueItems);
            combined.addAll(newItems);
            List<StudyCardItemResponse> sliced = combined.size() > safeLimit
                    ? combined.subList(0, safeLimit)
                    : combined;

            return DueCardsResponse.builder()
                    .totalDueCount(dueItems.size())
                    .returnedCount(sliced.size())
                    .cards(sliced)
                    .build();
        }

        // Cross-set global due cards for learner's daily queue
        long totalDue = progressRepository.countDueByUserId(currentUser.getId(), now);
        List<UserCardProgress> dueProgresses = progressRepository.findDueByUserId(
                currentUser.getId(), now, PageRequest.of(0, safeLimit)
        );
        List<StudyCardItemResponse> items = dueProgresses.stream()
                .map(p -> {
                    boolean starred = starredCardRepository.existsByIdUserIdAndIdCardId(
                            currentUser.getId(), p.getCard().getId()
                    );
                    boolean weak = p.getDktMasteryProb() < AsyncDktService.WEAK_MASTERY_THRESHOLD;
                    return toStudyCardItem(
                            p.getCard(), p.getFlashcardSet(), p, starred, now,
                            weak ? "DUE_AND_WEAK" : "DUE_FSRS"
                    );
                })
                .toList();

        return DueCardsResponse.builder()
                .totalDueCount(totalDue)
                .returnedCount(items.size())
                .cards(items)
                .build();
    }

    @Transactional(readOnly = true)
    public SmartSessionResponse getSmartSession(
            UserPrincipal currentUser,
            Long setId,
            Integer limit,
            boolean starredOnly,
            String shareToken
    ) {
        int safeLimit = normalizeLimit(limit);
        Instant now = Instant.now();

        if (setId == null) {
            return buildGlobalSmartSession(currentUser, safeLimit, now);
        }

        FlashcardSet set = loadAccessibleSet(setId, shareToken, currentUser);
        List<Flashcard> allCards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(setId);
        Map<Long, UserCardProgress> progressByCard = loadProgressMap(currentUser.getId(), setId);
        Set<Long> starredCardIds = loadStarredCardIds(currentUser.getId(), setId);
        Optional<DktKnowledgeState> cachedDkt = knowledgeStateRepository
                .findByIdUserIdAndIdSetId(currentUser.getId(), setId);

        List<Flashcard> candidateCards = starredOnly
                ? allCards.stream().filter(c -> starredCardIds.contains(c.getId())).toList()
                : allCards;

        List<StudyCardItemResponse> dueAndWeak = new ArrayList<>();
        List<StudyCardItemResponse> dueOnly = new ArrayList<>();
        List<StudyCardItemResponse> weakNotDue = new ArrayList<>();
        List<StudyCardItemResponse> newCards = new ArrayList<>();
        List<StudyCardItemResponse> extraCards = new ArrayList<>();

        int dueCount = 0;
        int weakCount = 0;
        int newCount = 0;

        for (Flashcard card : candidateCards) {
            UserCardProgress progress = progressByCard.get(card.getId());
            boolean starred = starredCardIds.contains(card.getId());

            if (progress == null) {
                newCount++;
                newCards.add(toStudyCardItem(card, set, null, starred, now, "NEW_CARD"));
                continue;
            }

            boolean isDue = !progress.getNextReviewAt().isAfter(now);
            boolean isWeak = progress.getDktMasteryProb() < AsyncDktService.WEAK_MASTERY_THRESHOLD;
            if (isDue) {
                dueCount++;
            }
            if (isWeak) {
                weakCount++;
            }

            if (isDue && isWeak) {
                dueAndWeak.add(toStudyCardItem(card, set, progress, starred, now, "DUE_AND_WEAK"));
            } else if (isDue) {
                dueOnly.add(toStudyCardItem(card, set, progress, starred, now, "DUE_FSRS"));
            } else if (isWeak) {
                weakNotDue.add(toStudyCardItem(card, set, progress, starred, now, "WEAK_DKT"));
            } else {
                extraCards.add(toStudyCardItem(card, set, progress, starred, now, "REVIEW_EXTRA"));
            }
        }

        dueAndWeak.sort(Comparator
                .comparingDouble(StudyCardItemResponse::getDktMasteryProb)
                .thenComparing(StudyCardItemResponse::getNextReviewAt));
        dueOnly.sort(Comparator.comparing(StudyCardItemResponse::getNextReviewAt));
        weakNotDue.sort(Comparator.comparingDouble(StudyCardItemResponse::getDktMasteryProb));
        extraCards.sort(Comparator.comparingDouble(StudyCardItemResponse::getRetrievability));

        List<StudyCardItemResponse> prioritized = new ArrayList<>(candidateCards.size());
        prioritized.addAll(dueAndWeak);
        prioritized.addAll(dueOnly);
        prioritized.addAll(weakNotDue);
        prioritized.addAll(newCards);
        prioritized.addAll(extraCards);

        List<StudyCardItemResponse> selected = prioritized.size() > safeLimit
                ? prioritized.subList(0, safeLimit)
                : prioritized;

        double overallMastery = cachedDkt
                .map(s -> s.getOverallMastery().doubleValue())
                .orElseGet(() -> computeAverageMastery(allCards, progressByCard));
        String modelVersion = cachedDkt
                .map(s -> s.getModelVersion() != null
                        ? s.getModelVersion().getVersionTag()
                        : AsyncDktService.FALLBACK_MODEL_TAG)
                .orElse(AsyncDktService.FALLBACK_MODEL_TAG);
        boolean fallbackActive = cachedDkt.map(s -> s.getModelVersion() == null).orElse(true);

        return SmartSessionResponse.builder()
                .setId(set.getId())
                .setTitle(set.getTitle())
                .termLang(set.getTermLang())
                .defLang(set.getDefLang())
                .totalCardsInSet(allCards.size())
                .dueCount(dueCount)
                .weakCount(weakCount)
                .newCount(newCount)
                .overallMastery(round4(overallMastery))
                .dktModelVersion(modelVersion)
                .dktFallbackActive(fallbackActive)
                .cards(selected)
                .build();
    }

    @Transactional
    public StudyReviewResponse recordReview(UserPrincipal currentUser, StudyReviewRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(currentUser.getId())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        ReviewExecution exec = executeSingleReview(user, currentUser, request, false);
        triggerAsyncDktAfterCommit(user.getId(), exec.setId());
        return exec.response();
    }

    @Transactional
    public SyncBatchReviewResponse syncBatchReviews(UserPrincipal currentUser, SyncBatchReviewRequest request) {
        User user = userRepository.findByIdAndDeletedAtIsNull(currentUser.getId())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        List<StudyReviewRequest> sorted = new ArrayList<>(request.getReviews());
        sorted.sort(Comparator.comparing(
                r -> r.getReviewedAt() != null ? r.getReviewedAt() : Instant.now()
        ));

        List<StudyReviewResponse> results = new ArrayList<>();
        Set<Long> affectedSetIds = new LinkedHashSet<>();
        int skippedCount = 0;

        for (StudyReviewRequest item : sorted) {
            ReviewExecution exec = executeSingleReview(user, currentUser, item, true);
            if (exec.skipped()) {
                skippedCount++;
            } else {
                results.add(exec.response());
                affectedSetIds.add(exec.setId());
            }
        }

        for (Long setId : affectedSetIds) {
            triggerAsyncDktAfterCommit(user.getId(), setId);
        }

        return SyncBatchReviewResponse.builder()
                .totalReceived(sorted.size())
                .processedCount(results.size())
                .skippedCount(skippedCount)
                .affectedSetIds(new ArrayList<>(affectedSetIds))
                .results(results)
                .build();
    }

    @Transactional(readOnly = true)
    public SetMasterySummaryResponse getSetMasterySummary(
            UserPrincipal currentUser,
            Long setId,
            String shareToken
    ) {
        FlashcardSet set = loadAccessibleSet(setId, shareToken, currentUser);
        List<Flashcard> cards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(setId);
        Map<Long, UserCardProgress> progressByCard = loadProgressMap(currentUser.getId(), setId);
        Optional<DktKnowledgeState> cachedDkt = knowledgeStateRepository
                .findByIdUserIdAndIdSetId(currentUser.getId(), setId);

        Instant now = Instant.now();
        int masteredCount = 0;
        int learningCount = 0;
        int newCount = 0;
        int dueCount = 0;
        int weakCount = 0;

        Map<Long, Double> cardMasteries = new LinkedHashMap<>();
        List<Long> weakCardIds = new ArrayList<>();

        for (Flashcard card : cards) {
            UserCardProgress progress = progressByCard.get(card.getId());
            double mastery = resolveCardMastery(card.getId(), progress, cachedDkt.orElse(null));
            cardMasteries.put(card.getId(), round4(mastery));

            if (mastery < AsyncDktService.WEAK_MASTERY_THRESHOLD) {
                weakCount++;
                weakCardIds.add(card.getId());
            }

            if (progress == null || progress.getState() == FsrsState.NEW.getCode()) {
                newCount++;
            } else {
                if (!progress.getNextReviewAt().isAfter(now)) {
                    dueCount++;
                }
                if (progress.getState() == FsrsState.REVIEW.getCode() && mastery >= 0.75) {
                    masteredCount++;
                } else {
                    learningCount++;
                }
            }
        }

        weakCardIds.sort(Comparator.comparingDouble(cid -> cardMasteries.getOrDefault(cid, 0.5)));

        double overallMastery = cachedDkt
                .map(s -> s.getOverallMastery().doubleValue())
                .orElseGet(() -> cardMasteries.values().stream()
                        .mapToDouble(Double::doubleValue)
                        .average()
                        .orElse(0.5));

        String modelVersion = cachedDkt
                .map(s -> s.getModelVersion() != null
                        ? s.getModelVersion().getVersionTag()
                        : AsyncDktService.FALLBACK_MODEL_TAG)
                .orElse(AsyncDktService.FALLBACK_MODEL_TAG);

        return SetMasterySummaryResponse.builder()
                .setId(set.getId())
                .setTitle(set.getTitle())
                .totalCards(cards.size())
                .masteredCount(masteredCount)
                .learningCount(learningCount)
                .newCount(newCount)
                .dueCount(dueCount)
                .weakCount(weakCount)
                .overallMastery(round4(overallMastery))
                .weakCardIds(weakCardIds)
                .cardMasteries(cardMasteries)
                .dktModelVersion(modelVersion)
                .dktFallbackActive(cachedDkt.map(s -> s.getModelVersion() == null).orElse(true))
                .updatedAt(cachedDkt.map(DktKnowledgeState::getUpdatedAt).orElse(now))
                .build();
    }

    private ReviewExecution executeSingleReview(
            User user,
            UserPrincipal currentUser,
            StudyReviewRequest request,
            boolean skipIfStale
    ) {
        Flashcard card = flashcardRepository.findById(request.getCardId())
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy thẻ flashcard"));
        FlashcardSet set = card.getFlashcardSet();
        if (set.getDeletedAt() != null) {
            throw new AppException(ErrorCode.SET_NOT_FOUND);
        }
        assertCanStudy(set, request.getShareToken(), currentUser);

        Instant reviewTime = request.getReviewedAt() != null ? request.getReviewedAt() : Instant.now();
        FsrsRating rating = FsrsRating.fromCode(request.getRating());

        UserCardProgress progress = progressRepository
                .findByUserIdAndCardId(user.getId(), card.getId())
                .orElseGet(() -> UserCardProgress.builder()
                        .user(user)
                        .card(card)
                        .flashcardSet(set)
                        .state(FsrsState.NEW.getCode())
                        .nextReviewAt(reviewTime)
                        .dktMasteryProb(0.5)
                        .build());

        if (skipIfStale && progress.getLastReviewAt() != null
                && !reviewTime.isAfter(progress.getLastReviewAt())) {
            return new ReviewExecution(set.getId(), null, true);
        }

        FsrsCardState currentState = progress.getId() == null
                ? FsrsCardState.newCard(reviewTime)
                : progress.toFsrsCardState();

        FsrsReviewResult fsrsResult = fsrsScheduler.review(currentState, rating, reviewTime);
        FsrsCardState nextState = fsrsResult.getNextState();

        progress.applyFsrsCardState(nextState);
        progressRepository.save(progress);

        String studyMode = (request.getStudyMode() != null && !request.getStudyMode().isBlank())
                ? request.getStudyMode().trim().toUpperCase(Locale.ROOT)
                : DEFAULT_STUDY_MODE;

        LearningLog logEntry = LearningLog.builder()
                .user(user)
                .card(card)
                .flashcardSet(set)
                .studyMode(studyMode)
                .fsrsRating(rating.getCode())
                .correct(rating.isCorrect())
                .responseTimeMs(request.getResponseTimeMs())
                .stateBefore(fsrsResult.getStateBefore().getCode())
                .stabilityBefore(fsrsResult.getStabilityBefore())
                .difficultyBefore(fsrsResult.getDifficultyBefore())
                .reviewedAt(reviewTime)
                .build();
        learningLogRepository.save(logEntry);

        touchUserSetInteraction(user, set, reviewTime);

        Map<Integer, IntervalPreviewDto> nextPreviews = buildIntervalPreviews(nextState, reviewTime);

        StudyReviewResponse response = StudyReviewResponse.builder()
                .cardId(card.getId())
                .setId(set.getId())
                .rating(rating.name())
                .ratingCode(rating.getCode())
                .state(nextState.getState().name())
                .stateCode(nextState.getState().getCode())
                .stability(round4(nextState.getStability()))
                .difficulty(round4(nextState.getDifficulty()))
                .retrievabilityBeforeReview(round4(fsrsResult.getRetrievabilityBeforeReview()))
                .elapsedDays(nextState.getElapsedDays())
                .scheduledDays(nextState.getScheduledDays())
                .scheduledSeconds(fsrsResult.getScheduledDuration().getSeconds())
                .scheduledLabel(formatDurationLabel(fsrsResult.getScheduledDuration()))
                .reps(nextState.getReps())
                .lapses(nextState.getLapses())
                .lastReviewAt(nextState.getLastReviewAt())
                .nextReviewAt(nextState.getNextReviewAt())
                .dktMasteryProb(round4(progress.getDktMasteryProb()))
                .dktAsyncTriggered(true)
                .nextIntervalPreviews(nextPreviews)
                .build();

        return new ReviewExecution(set.getId(), response, false);
    }

    private SmartSessionResponse buildGlobalSmartSession(UserPrincipal currentUser, int limit, Instant now) {
        List<UserCardProgress> activeProgresses = progressRepository.findAllActiveByUserIdOrderByWeakest(
                currentUser.getId(), PageRequest.of(0, Math.min(limit * 3, 200))
        );

        List<StudyCardItemResponse> dueAndWeak = new ArrayList<>();
        List<StudyCardItemResponse> dueOnly = new ArrayList<>();
        List<StudyCardItemResponse> weakOnly = new ArrayList<>();
        List<StudyCardItemResponse> others = new ArrayList<>();

        int dueCount = 0;
        int weakCount = 0;

        for (UserCardProgress progress : activeProgresses) {
            boolean starred = starredCardRepository.existsByIdUserIdAndIdCardId(
                    currentUser.getId(), progress.getCard().getId()
            );
            boolean isDue = !progress.getNextReviewAt().isAfter(now);
            boolean isWeak = progress.getDktMasteryProb() < AsyncDktService.WEAK_MASTERY_THRESHOLD;
            if (isDue) dueCount++;
            if (isWeak) weakCount++;

            if (isDue && isWeak) {
                dueAndWeak.add(toStudyCardItem(progress.getCard(), progress.getFlashcardSet(), progress, starred, now, "DUE_AND_WEAK"));
            } else if (isDue) {
                dueOnly.add(toStudyCardItem(progress.getCard(), progress.getFlashcardSet(), progress, starred, now, "DUE_FSRS"));
            } else if (isWeak) {
                weakOnly.add(toStudyCardItem(progress.getCard(), progress.getFlashcardSet(), progress, starred, now, "WEAK_DKT"));
            } else {
                others.add(toStudyCardItem(progress.getCard(), progress.getFlashcardSet(), progress, starred, now, "REVIEW_EXTRA"));
            }
        }

        List<StudyCardItemResponse> prioritized = new ArrayList<>();
        prioritized.addAll(dueAndWeak);
        prioritized.addAll(dueOnly);
        prioritized.addAll(weakOnly);
        prioritized.addAll(others);
        List<StudyCardItemResponse> selected = prioritized.size() > limit
                ? prioritized.subList(0, limit)
                : prioritized;

        double avgMastery = activeProgresses.stream()
                .mapToDouble(UserCardProgress::getDktMasteryProb)
                .average()
                .orElse(0.5);

        return SmartSessionResponse.builder()
                .setId(null)
                .setTitle("Ôn tập thông minh hôm nay")
                .totalCardsInSet(activeProgresses.size())
                .dueCount(dueCount)
                .weakCount(weakCount)
                .newCount(0)
                .overallMastery(round4(avgMastery))
                .dktModelVersion("mixed")
                .dktFallbackActive(false)
                .cards(selected)
                .build();
    }

    private void triggerAsyncDktAfterCommit(Long userId, Long setId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    asyncDktService.refreshKnowledgeStateAsync(userId, setId);
                }
            });
        } else {
            asyncDktService.refreshKnowledgeStateAsync(userId, setId);
        }
    }

    private void touchUserSetInteraction(User user, FlashcardSet set, Instant now) {
        UserSetInteraction interaction = interactionRepository
                .findByIdUserIdAndIdSetId(user.getId(), set.getId())
                .orElseGet(() -> UserSetInteraction.builder()
                        .id(new UserSetInteractionId(user.getId(), set.getId()))
                        .user(user)
                        .flashcardSet(set)
                        .saved(false)
                        .resumeStateJson(new HashMap<>())
                        .newEntity(true)
                        .build());

        interaction.setLastAccessedAt(now);
        interaction.setLastStudyMode(StudyMode.FLASHCARDS);
        interactionRepository.save(interaction);
    }

    private FlashcardSet loadAccessibleSet(Long setId, String shareToken, UserPrincipal currentUser) {
        FlashcardSet set = flashcardSetRepository.findByIdAndDeletedAtIsNull(setId)
                .orElseThrow(() -> new AppException(ErrorCode.SET_NOT_FOUND));
        assertCanStudy(set, shareToken, currentUser);
        return set;
    }

    private void assertCanStudy(FlashcardSet set, String shareToken, UserPrincipal currentUser) {
        boolean isOwnerOrAdmin = currentUser != null && (
                set.getOwner().getId().equals(currentUser.getId())
                        || currentUser.getRole() == Role.ADMIN
        );
        if (isOwnerOrAdmin) {
            return;
        }
        if (set.getVisibility() == Visibility.PUBLIC) {
            return;
        }
        if (set.getVisibility() == Visibility.LINK_ONLY
                && shareToken != null
                && shareToken.equals(set.getShareToken())) {
            return;
        }
        throw new AppException(ErrorCode.FORBIDDEN, "Bạn không có quyền truy cập học bộ thẻ này");
    }

    private Map<Long, UserCardProgress> loadProgressMap(Long userId, Long setId) {
        return progressRepository.findAllByUserIdAndFlashcardSetId(userId, setId).stream()
                .collect(Collectors.toMap(p -> p.getCard().getId(), Function.identity(), (a, b) -> a));
    }

    private Set<Long> loadStarredCardIds(Long userId, Long setId) {
        return starredCardRepository.findAllByIdUserIdAndFlashcardFlashcardSetId(userId, setId).stream()
                .map(StarredCard::getFlashcard)
                .map(Flashcard::getId)
                .collect(Collectors.toCollection(HashSet::new));
    }

    private StudyCardItemResponse toStudyCardItem(
            Flashcard card,
            FlashcardSet set,
            UserCardProgress progress,
            boolean starred,
            Instant now,
            String priorityReason
    ) {
        FsrsCardState cardState = progress != null
                ? progress.toFsrsCardState()
                : FsrsCardState.newCard(now);
        double retrievability = fsrsScheduler.calculateRetrievability(cardState, now);
        double dktProb = progress != null ? progress.getDktMasteryProb() : 0.5;
        boolean due = progress != null && !progress.getNextReviewAt().isAfter(now);

        return StudyCardItemResponse.builder()
                .cardId(card.getId())
                .setId(set.getId())
                .setTitle(set.getTitle())
                .term(card.getTerm())
                .definition(card.getDefinition())
                .hint(card.getHint())
                .imageUrl(card.getImageUrl())
                .audioUrl(card.getAudioUrl())
                .conceptTag(card.getConceptTag())
                .orderIndex(card.getOrderIndex())
                .starred(starred)
                .state(cardState.getState().name())
                .stateCode(cardState.getState().getCode())
                .stability(round4(cardState.getStability()))
                .difficulty(round4(cardState.getDifficulty()))
                .retrievability(round4(retrievability))
                .reps(cardState.getReps())
                .lapses(cardState.getLapses())
                .lastReviewAt(cardState.getLastReviewAt())
                .nextReviewAt(cardState.getNextReviewAt())
                .due(due)
                .dktMasteryProb(round4(dktProb))
                .weak(dktProb < AsyncDktService.WEAK_MASTERY_THRESHOLD)
                .priorityReason(priorityReason)
                .intervalPreviews(buildIntervalPreviews(cardState, now))
                .build();
    }

    private Map<Integer, IntervalPreviewDto> buildIntervalPreviews(FsrsCardState state, Instant now) {
        Map<FsrsRating, FsrsReviewResult> preview = fsrsScheduler.previewAllRatings(state, now);
        Map<Integer, IntervalPreviewDto> out = new LinkedHashMap<>();
        for (FsrsRating rating : FsrsRating.values()) {
            FsrsReviewResult res = preview.get(rating);
            out.put((int) rating.getCode(), IntervalPreviewDto.builder()
                    .rating(rating.name())
                    .ratingCode(rating.getCode())
                    .nextState(res.getNextState().getState().name())
                    .scheduledDays(res.getNextState().getScheduledDays())
                    .scheduledSeconds(res.getScheduledDuration().getSeconds())
                    .label(formatDurationLabel(res.getScheduledDuration()))
                    .build());
        }
        return out;
    }

    static String formatDurationLabel(Duration duration) {
        long seconds = Math.max(duration.getSeconds(), 60L);
        long minutes = seconds / 60L;
        if (minutes < 60L) {
            return minutes + " phút";
        }
        long hours = minutes / 60L;
        if (hours < 24L) {
            return hours + " giờ";
        }
        long days = hours / 24L;
        if (days < 30L) {
            return days + " ngày";
        }
        if (days < 365L) {
            return String.format(Locale.US, "%.1f tháng", days / 30.0);
        }
        return String.format(Locale.US, "%.1f năm", days / 365.0);
    }

    private double resolveCardMastery(Long cardId, UserCardProgress progress, DktKnowledgeState cached) {
        if (cached != null && cached.getCardMasteryMap() != null) {
            Double fromMap = cached.getCardMasteryMap().get(String.valueOf(cardId));
            if (fromMap != null) {
                return fromMap;
            }
        }
        return progress != null ? progress.getDktMasteryProb() : 0.5;
    }

    private double computeAverageMastery(List<Flashcard> cards, Map<Long, UserCardProgress> progressByCard) {
        if (cards.isEmpty()) {
            return 0.5;
        }
        double sum = 0.0;
        for (Flashcard card : cards) {
            UserCardProgress p = progressByCard.get(card.getId());
            sum += (p != null ? p.getDktMasteryProb() : 0.5);
        }
        return sum / cards.size();
    }

    private int normalizeLimit(Integer limit) {
        if (limit == null || limit < 1) {
            return DEFAULT_LIMIT;
        }
        return Math.min(limit, MAX_LIMIT);
    }

    private static double round4(double value) {
        if (!Double.isFinite(value)) {
            return 0.0;
        }
        return Math.round(value * 10_000.0) / 10_000.0;
    }

    private record ReviewExecution(Long setId, StudyReviewResponse response, boolean skipped) {
    }
}
