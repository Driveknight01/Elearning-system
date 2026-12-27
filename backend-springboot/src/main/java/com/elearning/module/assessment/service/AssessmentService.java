package com.elearning.module.assessment.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.assessment.dto.AssessmentMode;
import com.elearning.module.assessment.dto.AssessmentQuestionDto;
import com.elearning.module.assessment.dto.GeneratedTestResponse;
import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.assessment.dto.QuestionType;
import com.elearning.module.assessment.dto.SubmitAnswerItem;
import com.elearning.module.assessment.dto.SubmitTestRequest;
import com.elearning.module.assessment.dto.SubmitTestResponse;
import com.elearning.module.assessment.dto.TestAttemptSummaryResponse;
import com.elearning.module.assessment.dto.TestQuestionResultDto;
import com.elearning.module.assessment.entity.TestAttempt;
import com.elearning.module.assessment.repository.TestAttemptRepository;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.flashcard.repository.StarredCardRepository;
import com.elearning.module.study.entity.DktKnowledgeState;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.entity.UserCardProgress;
import com.elearning.module.study.repository.DktKnowledgeStateRepository;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.repository.UserCardProgressRepository;
import com.elearning.module.study.service.AsyncDktService;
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

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Orchestrates Test generation, DKT-driven Adaptive Learn question selection,
 * and test grading with learning-log + async DKT synchronization.
 */
@Service
@RequiredArgsConstructor
public class AssessmentService {

    public static final double ADAPTIVE_WRITTEN_THRESHOLD = 0.75;
    private static final int DEFAULT_MAX_QUESTIONS = 50;

    private final DistractorGenerator distractorGenerator;
    private final FlashcardSetRepository flashcardSetRepository;
    private final FlashcardRepository flashcardRepository;
    private final UserCardProgressRepository progressRepository;
    private final DktKnowledgeStateRepository knowledgeStateRepository;
    private final StarredCardRepository starredCardRepository;
    private final LearningLogRepository learningLogRepository;
    private final TestAttemptRepository testAttemptRepository;
    private final UserRepository userRepository;
    private final AsyncDktService asyncDktService;

    @Transactional(readOnly = true)
    public GeneratedTestResponse generateTest(
            UserPrincipal currentUser,
            Long setId,
            AssessmentMode mode,
            Integer questionCount,
            List<QuestionType> questionTypes,
            PromptSide promptSide,
            boolean starredOnly,
            String shareToken
    ) {
        if (setId == null) {
            throw new AppException(ErrorCode.MISSING_PARAMETER, "Thiếu setId");
        }

        FlashcardSet set = loadAccessibleSet(setId, shareToken, currentUser);
        List<Flashcard> allCards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(setId);
        if (allCards.isEmpty()) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Bộ thẻ chưa có thẻ nào để tạo bài kiểm tra");
        }

        AssessmentMode safeMode = mode != null ? mode : AssessmentMode.TEST;
        PromptSide safePromptSide = promptSide != null ? promptSide : PromptSide.TERM;
        Random random = ThreadLocalRandom.current();

        Set<Long> starredIds = currentUser != null
                ? starredCardRepository.findAllByIdUserIdAndFlashcardFlashcardSetId(currentUser.getId(), setId)
                        .stream()
                        .map(sc -> sc.getId().getCardId())
                        .collect(Collectors.toSet())
                : Set.of();

        List<Flashcard> pool = new ArrayList<>(allCards);
        if (starredOnly) {
            pool = pool.stream().filter(c -> starredIds.contains(c.getId())).collect(Collectors.toCollection(ArrayList::new));
            if (pool.isEmpty()) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Bạn chưa gắn sao thẻ nào trong bộ thẻ này");
            }
        }

        Map<Long, UserCardProgress> progressByCard = currentUser != null
                ? progressRepository.findAllByUserIdAndFlashcardSetId(currentUser.getId(), setId).stream()
                        .collect(Collectors.toMap(p -> p.getCard().getId(), Function.identity(), (a, b) -> a))
                : Map.of();

        DktKnowledgeState cachedDkt = currentUser != null
                ? knowledgeStateRepository.findByIdUserIdAndIdSetId(currentUser.getId(), setId).orElse(null)
                : null;

        if (safeMode == AssessmentMode.ADAPTIVE_LEARN) {
            // Prioritize new cards and lowest DKT mastery cards first.
            pool.sort(Comparator
                    .comparingDouble((Flashcard c) -> resolveMastery(c.getId(), progressByCard.get(c.getId()), cachedDkt))
                    .thenComparingInt(Flashcard::getOrderIndex));
        } else {
            Collections.shuffle(pool, random);
        }

        int targetCount = questionCount != null && questionCount > 0
                ? Math.min(questionCount, Math.min(pool.size(), DEFAULT_MAX_QUESTIONS))
                : Math.min(pool.size(), DEFAULT_MAX_QUESTIONS);

        Set<QuestionType> allowedTypes = normalizeAllowedTypes(questionTypes, safeMode);
        List<QuestionType> testRotation = new ArrayList<>(allowedTypes);

        List<AssessmentQuestionDto> questions = new ArrayList<>(targetCount);
        for (int i = 0; i < targetCount; i++) {
            Flashcard card = pool.get(i);
            UserCardProgress progress = progressByCard.get(card.getId());
            boolean isNewCard = progress == null;
            double mastery = resolveMastery(card.getId(), progress, cachedDkt);

            QuestionType chosenType = safeMode == AssessmentMode.ADAPTIVE_LEARN
                    ? chooseAdaptiveQuestionType(isNewCard, mastery, allowedTypes)
                    : testRotation.get(i % testRotation.size());

            AssessmentQuestionDto question = buildQuestion(
                    card, allCards, i + 1, chosenType, safePromptSide, safeMode,
                    mastery, isNewCard, starredIds.contains(card.getId()), random
            );
            questions.add(question);
        }

        return GeneratedTestResponse.builder()
                .setId(set.getId())
                .setTitle(set.getTitle())
                .mode(safeMode)
                .promptSide(safePromptSide)
                .totalQuestions(questions.size())
                .adaptiveWrittenThreshold(ADAPTIVE_WRITTEN_THRESHOLD)
                .questions(questions)
                .build();
    }

    @Transactional
    public SubmitTestResponse submitTest(UserPrincipal currentUser, SubmitTestRequest request) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }

        FlashcardSet set = loadAccessibleSet(request.getSetId(), request.getShareToken(), currentUser);
        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new AppException(ErrorCode.USER_NOT_FOUND));

        AssessmentMode safeMode = request.getMode() != null ? request.getMode() : AssessmentMode.TEST;
        PromptSide safePromptSide = request.getPromptSide() != null ? request.getPromptSide() : PromptSide.TERM;
        int safeDuration = request.getDurationSeconds() != null ? Math.max(0, request.getDurationSeconds()) : 0;

        List<Flashcard> setCards = flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(set.getId());
        Map<Long, Flashcard> cardById = setCards.stream()
                .collect(Collectors.toMap(Flashcard::getId, Function.identity()));

        Instant now = Instant.now();
        int correctCount = 0;
        List<TestQuestionResultDto> results = new ArrayList<>(request.getAnswers().size());
        List<LearningLog> logsToSave = new ArrayList<>(request.getAnswers().size());

        for (SubmitAnswerItem item : request.getAnswers()) {
            Flashcard card = cardById.get(item.getCardId());
            if (card == null) {
                throw new AppException(ErrorCode.INVALID_REQUEST, "Thẻ không thuộc bộ thẻ này: cardId=" + item.getCardId());
            }

            String prompt = DistractorGenerator.extractPrompt(card, safePromptSide);
            String expectedAnswer = DistractorGenerator.extractAnswer(card, safePromptSide);
            boolean isCorrect = gradeAnswer(item, expectedAnswer);
            if (isCorrect) {
                correctCount++;
            }

            String displayUserAnswer = resolveDisplayUserAnswer(item);
            results.add(TestQuestionResultDto.builder()
                    .cardId(card.getId())
                    .term(card.getTerm())
                    .definition(card.getDefinition())
                    .questionType(item.getQuestionType())
                    .prompt(prompt)
                    .userAnswer(displayUserAnswer)
                    .correctAnswer(expectedAnswer)
                    .correct(isCorrect)
                    .build());

            logsToSave.add(LearningLog.builder()
                    .user(user)
                    .card(card)
                    .flashcardSet(set)
                    .studyMode(safeMode.name())
                    .fsrsRating(null)
                    .correct(isCorrect)
                    .responseTimeMs(item.getResponseTimeMs())
                    .reviewedAt(now)
                    .build());
        }

        int total = results.size();
        BigDecimal scorePercent = total > 0
                ? BigDecimal.valueOf(correctCount * 100.0 / total).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

        TestAttempt attempt = TestAttempt.builder()
                .user(user)
                .flashcardSet(set)
                .totalQuestions(total)
                .correctAnswers(correctCount)
                .scorePercent(scorePercent)
                .durationSeconds(safeDuration)
                .detailsJson(results)
                .createdAt(now)
                .build();

        TestAttempt savedAttempt = testAttemptRepository.save(attempt);
        learningLogRepository.saveAll(logsToSave);
        scheduleAsyncDktRefresh(user.getId(), set.getId());

        return SubmitTestResponse.builder()
                .attemptId(savedAttempt.getId())
                .setId(set.getId())
                .setTitle(set.getTitle())
                .mode(safeMode)
                .totalQuestions(total)
                .correctAnswers(correctCount)
                .scorePercent(scorePercent)
                .durationSeconds(safeDuration)
                .submittedAt(savedAttempt.getCreatedAt())
                .results(results)
                .build();
    }

    @Transactional(readOnly = true)
    public List<TestAttemptSummaryResponse> getAttemptHistory(
            UserPrincipal currentUser,
            Long setId,
            Integer limit,
            String shareToken
    ) {
        if (currentUser == null) {
            throw new AppException(ErrorCode.UNAUTHORIZED);
        }
        loadAccessibleSet(setId, shareToken, currentUser);
        int safeLimit = limit != null && limit > 0 ? Math.min(limit, 50) : 10;

        return testAttemptRepository
                .findByUserIdAndFlashcardSetIdOrderByCreatedAtDesc(currentUser.getId(), setId, PageRequest.of(0, safeLimit))
                .stream()
                .map(a -> TestAttemptSummaryResponse.builder()
                        .attemptId(a.getId())
                        .setId(setId)
                        .totalQuestions(a.getTotalQuestions())
                        .correctAnswers(a.getCorrectAnswers())
                        .scorePercent(a.getScorePercent())
                        .durationSeconds(a.getDurationSeconds())
                        .createdAt(a.getCreatedAt())
                        .build())
                .toList();
    }

    QuestionType chooseAdaptiveQuestionType(
            boolean isNewCard,
            double dktMasteryProb,
            Set<QuestionType> allowedTypes
    ) {
        if (dktMasteryProb >= ADAPTIVE_WRITTEN_THRESHOLD && allowedTypes.contains(QuestionType.WRITTEN)) {
            return QuestionType.WRITTEN;
        }
        if (isNewCard && allowedTypes.contains(QuestionType.FLASHCARD_KNOW)) {
            return QuestionType.FLASHCARD_KNOW;
        }
        if (allowedTypes.contains(QuestionType.MULTIPLE_CHOICE)) {
            return QuestionType.MULTIPLE_CHOICE;
        }
        if (allowedTypes.contains(QuestionType.WRITTEN)) {
            return QuestionType.WRITTEN;
        }
        if (allowedTypes.contains(QuestionType.FLASHCARD_KNOW)) {
            return QuestionType.FLASHCARD_KNOW;
        }
        return allowedTypes.iterator().next();
    }

    private AssessmentQuestionDto buildQuestion(
            Flashcard card,
            List<Flashcard> allCards,
            int questionIndex,
            QuestionType requestedType,
            PromptSide promptSide,
            AssessmentMode mode,
            double mastery,
            boolean isNewCard,
            boolean starred,
            Random random
    ) {
        QuestionType effectiveType = requestedType;
        List<String> options = null;
        String presentedAnswer = null;

        if (effectiveType == QuestionType.MULTIPLE_CHOICE) {
            List<String> generated = distractorGenerator.generateOptions(card, allCards, promptSide, random);
            if (generated.size() < 2) {
                // Only 1 unique card/definition exists in the set: fall back cleanly to WRITTEN.
                effectiveType = QuestionType.WRITTEN;
            } else {
                options = generated;
            }
        } else if (effectiveType == QuestionType.TRUE_FALSE) {
            boolean showTrue = random.nextBoolean();
            if (showTrue) {
                presentedAnswer = DistractorGenerator.extractAnswer(card, promptSide);
            } else {
                Optional<String> wrongOpt = distractorGenerator.pickWrongAnswer(card, allCards, promptSide, random);
                if (wrongOpt.isPresent()) {
                    presentedAnswer = wrongOpt.get();
                } else {
                    presentedAnswer = DistractorGenerator.extractAnswer(card, promptSide);
                }
            }
        }

        String expectedAnswer = mode == AssessmentMode.ADAPTIVE_LEARN
                ? DistractorGenerator.extractAnswer(card, promptSide)
                : null;

        return AssessmentQuestionDto.builder()
                .cardId(card.getId())
                .questionIndex(questionIndex)
                .questionType(effectiveType)
                .promptSide(promptSide)
                .prompt(DistractorGenerator.extractPrompt(card, promptSide))
                .hint(card.getHint())
                .imageUrl(card.getImageUrl())
                .audioUrl(card.getAudioUrl())
                .options(options)
                .presentedAnswer(presentedAnswer)
                .expectedAnswer(expectedAnswer)
                .dktMasteryProb(round4(mastery))
                .newCard(isNewCard)
                .starred(starred)
                .build();
    }

    private boolean gradeAnswer(SubmitAnswerItem item, String expectedAnswer) {
        return switch (item.getQuestionType()) {
            case FLASHCARD_KNOW -> Boolean.TRUE.equals(item.getIsKnown());
            case MULTIPLE_CHOICE, WRITTEN -> {
                String normalizedExpected = DistractorGenerator.normalizeText(expectedAnswer);
                String normalizedUser = DistractorGenerator.normalizeText(item.getUserAnswer());
                yield !normalizedExpected.isEmpty() && normalizedExpected.equals(normalizedUser);
            }
            case TRUE_FALSE -> {
                String normalizedExpected = DistractorGenerator.normalizeText(expectedAnswer);
                String normalizedPresented = DistractorGenerator.normalizeText(item.getPresentedAnswer());
                boolean statementIsTrue = !normalizedExpected.isEmpty() && normalizedExpected.equals(normalizedPresented);
                boolean userClaimsTrue = "true".equalsIgnoreCase(item.getUserAnswer() != null ? item.getUserAnswer().trim() : "");
                yield statementIsTrue == userClaimsTrue;
            }
        };
    }

    private String resolveDisplayUserAnswer(SubmitAnswerItem item) {
        if (item.getQuestionType() == QuestionType.FLASHCARD_KNOW) {
            return Boolean.TRUE.equals(item.getIsKnown()) ? "KNOW" : "DONT_KNOW";
        }
        return item.getUserAnswer() != null ? item.getUserAnswer().trim() : "";
    }

    private Set<QuestionType> normalizeAllowedTypes(List<QuestionType> requested, AssessmentMode mode) {
        if (requested != null && !requested.isEmpty()) {
            return new LinkedHashSet<>(requested);
        }
        if (mode == AssessmentMode.ADAPTIVE_LEARN) {
            return new LinkedHashSet<>(List.of(
                    QuestionType.FLASHCARD_KNOW,
                    QuestionType.MULTIPLE_CHOICE,
                    QuestionType.WRITTEN
            ));
        }
        return new LinkedHashSet<>(List.of(
                QuestionType.MULTIPLE_CHOICE,
                QuestionType.WRITTEN
        ));
    }

    private double resolveMastery(Long cardId, UserCardProgress progress, DktKnowledgeState cached) {
        if (cached != null && cached.getCardMasteryMap() != null) {
            Double fromMap = cached.getCardMasteryMap().get(String.valueOf(cardId));
            if (fromMap != null) {
                return fromMap;
            }
        }
        if (progress != null) {
            return progress.getDktMasteryProb();
        }
        return 0.0;
    }

    private FlashcardSet loadAccessibleSet(Long setId, String shareToken, UserPrincipal currentUser) {
        FlashcardSet set = flashcardSetRepository.findByIdAndDeletedAtIsNull(setId)
                .orElseThrow(() -> new AppException(ErrorCode.SET_NOT_FOUND));

        if (set.getVisibility() == Visibility.PUBLIC) {
            return set;
        }

        if (currentUser != null) {
            boolean isOwner = set.getOwner().getId().equals(currentUser.getId());
            boolean isAdmin = currentUser.getRole() == Role.ADMIN;
            if (isOwner || isAdmin) {
                return set;
            }
        }

        if (set.getVisibility() == Visibility.LINK_ONLY
                && shareToken != null
                && shareToken.equals(set.getShareToken())) {
            return set;
        }

        throw new AppException(ErrorCode.FORBIDDEN, "Bạn không có quyền truy cập bộ thẻ này");
    }

    private void scheduleAsyncDktRefresh(Long userId, Long setId) {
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

    private static double round4(double value) {
        return Math.round(value * 10000.0) / 10000.0;
    }
}
