package com.elearning.module.study.controller;

import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.ModerationStatus;
import com.elearning.module.flashcard.entity.SourceType;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.flashcard.repository.UserSetInteractionRepository;
import com.elearning.module.study.dto.StudyReviewRequest;
import com.elearning.module.study.dto.SyncBatchReviewRequest;
import com.elearning.module.study.entity.DktKnowledgeState;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.entity.UserCardProgress;
import com.elearning.module.study.fsrs.FsrsState;
import com.elearning.module.study.repository.AiModelVersionRepository;
import com.elearning.module.study.repository.DktKnowledgeStateRepository;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.repository.UserCardProgressRepository;
import com.elearning.module.study.service.AiDktClient;
import com.elearning.module.study.service.AsyncDktService;
import com.elearning.module.user.entity.Role;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.entity.UserStatus;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.JwtTokenProvider;
import com.elearning.security.UserPrincipal;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StudyControllerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private FlashcardSetRepository flashcardSetRepository;

    @Autowired
    private UserCardProgressRepository progressRepository;

    @Autowired
    private LearningLogRepository learningLogRepository;

    @Autowired
    private DktKnowledgeStateRepository knowledgeStateRepository;

    @Autowired
    private AiModelVersionRepository aiModelVersionRepository;

    @Autowired
    private UserSetInteractionRepository interactionRepository;

    @Autowired
    private AsyncDktService asyncDktService;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockBean
    private AiDktClient aiDktClient;

    private User learner;
    private User otherUser;
    private String learnerJwt;
    private String otherJwt;
    private FlashcardSet publicSet;
    private Flashcard card1;
    private Flashcard card2;
    private Flashcard card3;

    @BeforeEach
    void setUp() {
        knowledgeStateRepository.deleteAll();
        learningLogRepository.deleteAll();
        progressRepository.deleteAll();
        interactionRepository.deleteAll();
        flashcardSetRepository.deleteAll();
        aiModelVersionRepository.deleteAll();
        userRepository.deleteAll();

        when(aiDktClient.predictMastery(any())).thenReturn(Optional.empty());

        learner = userRepository.save(User.builder()
                .username("study_learner")
                .email("study_learner@smartflash.vn")
                .fullName("Study Learner")
                .role(Role.USER)
                .status(UserStatus.ACTIVE)
                .build());

        otherUser = userRepository.save(User.builder()
                .username("other_learner")
                .email("other_learner@smartflash.vn")
                .fullName("Other Learner")
                .role(Role.USER)
                .status(UserStatus.ACTIVE)
                .build());

        learnerJwt = jwtTokenProvider.generateAccessToken(UserPrincipal.from(learner));
        otherJwt = jwtTokenProvider.generateAccessToken(UserPrincipal.from(otherUser));

        FlashcardSet set = FlashcardSet.builder()
                .owner(learner)
                .title("Computer Networks Core")
                .visibility(Visibility.PUBLIC)
                .moderationStatus(ModerationStatus.APPROVED)
                .shareToken("studyToken01")
                .sourceType(SourceType.MANUAL)
                .termLang("en")
                .defLang("vi")
                .build();

        set.addCard(Flashcard.builder().term("TCP").definition("Transmission Control Protocol").conceptTag("transport").orderIndex(0).build());
        set.addCard(Flashcard.builder().term("UDP").definition("User Datagram Protocol").conceptTag("transport").orderIndex(1).build());
        set.addCard(Flashcard.builder().term("DNS").definition("Domain Name System").conceptTag("application").orderIndex(2).build());
        set.setCardCount(3);

        publicSet = flashcardSetRepository.saveAndFlush(set);
        card1 = publicSet.getCards().get(0);
        card2 = publicSet.getCards().get(1);
        card3 = publicSet.getCards().get(2);
    }

    @Test
    void dueCards_unauthenticated_returns401() throws Exception {
        mockMvc.perform(get("/api/v1/study/due-cards"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void review_recordsFsrsStateLearningLogAndInteraction() throws Exception {
        StudyReviewRequest request = StudyReviewRequest.builder()
                .cardId(card1.getId())
                .rating(4) // EASY -> graduates directly to REVIEW (14 days)
                .responseTimeMs(1450)
                .build();

        mockMvc.perform(post("/api/v1/study/review")
                        .header("Authorization", "Bearer " + learnerJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.cardId").value(card1.getId()))
                .andExpect(jsonPath("$.data.rating").value("EASY"))
                .andExpect(jsonPath("$.data.state").value("REVIEW"))
                .andExpect(jsonPath("$.data.scheduledDays").value(14))
                .andExpect(jsonPath("$.data.scheduledLabel").value("14 ngày"))
                .andExpect(jsonPath("$.data.reps").value(1))
                .andExpect(jsonPath("$.data.lapses").value(0))
                .andExpect(jsonPath("$.data.dktAsyncTriggered").value(true))
                .andExpect(jsonPath("$.data.nextIntervalPreviews.1.rating").value("AGAIN"))
                .andExpect(jsonPath("$.data.nextIntervalPreviews.3.rating").value("GOOD"));

        UserCardProgress savedProgress = progressRepository
                .findByUserIdAndCardId(learner.getId(), card1.getId())
                .orElseThrow();
        assertThat(savedProgress.getState()).isEqualTo(FsrsState.REVIEW.getCode());
        assertThat(savedProgress.getScheduledDays()).isEqualTo(14);

        List<LearningLog> logs = learningLogRepository.findAll();
        assertThat(logs).hasSize(1);
        assertThat(logs.get(0).isCorrect()).isTrue();
        assertThat(logs.get(0).getFsrsRating()).isEqualTo((short) 4);
        assertThat(logs.get(0).getStateBefore()).isEqualTo(FsrsState.NEW.getCode());
        assertThat(logs.get(0).getResponseTimeMs()).isEqualTo(1450);

        assertThat(interactionRepository.findByIdUserIdAndIdSetId(learner.getId(), publicSet.getId()))
                .isPresent();
    }

    @Test
    void asyncDktRefresh_updatesKnowledgeStateWithAiResponseAndFallsBackWhenAiOffline() {
        // Seed progress for card1 (easy/mastered) and card2 (hard/lapsed)
        Instant now = Instant.now();
        progressRepository.save(UserCardProgress.builder()
                .user(learner).card(card1).flashcardSet(publicSet)
                .state(FsrsState.REVIEW.getCode()).stability(14.0).difficulty(3.9)
                .reps(3).lapses(0).lastReviewAt(now.minus(1, ChronoUnit.DAYS))
                .nextReviewAt(now.plus(13, ChronoUnit.DAYS)).dktMasteryProb(0.5)
                .build());
        progressRepository.save(UserCardProgress.builder()
                .user(learner).card(card2).flashcardSet(publicSet)
                .state(FsrsState.RELEARNING.getCode()).stability(1.2).difficulty(8.5)
                .reps(3).lapses(2).lastReviewAt(now.minus(2, ChronoUnit.DAYS))
                .nextReviewAt(now.minus(1, ChronoUnit.HOURS)).dktMasteryProb(0.5)
                .build());

        // Case 1: AI Service ONLINE -> persists real PyTorch DKT mastery scores
        when(aiDktClient.predictMastery(any())).thenReturn(Optional.of(
                AiDktClient.DktPredictApiResponse.builder()
                        .userId(learner.getId())
                        .setId(publicSet.getId())
                        .masteryScores(Map.of(card1.getId(), 0.912, card2.getId(), 0.185, card3.getId(), 0.54))
                        .overallMastery(0.5457)
                        .weakCardIds(List.of(card2.getId(), card3.getId()))
                        .modelVersion("dkt-lstm-v1.0")
                        .inferenceTimeMs(4.2)
                        .build()
        ));

        AsyncDktService.DktRefreshOutcome aiOutcome =
                asyncDktService.refreshKnowledgeState(learner.getId(), publicSet.getId());
        assertThat(aiOutcome.usedFallback()).isFalse();
        assertThat(aiOutcome.modelVersion()).isEqualTo("dkt-lstm-v1.0");
        assertThat(aiOutcome.weakCardIds()).containsExactly(card2.getId(), card3.getId());

        DktKnowledgeState savedState = knowledgeStateRepository
                .findByIdUserIdAndIdSetId(learner.getId(), publicSet.getId())
                .orElseThrow();
        assertThat(savedState.getOverallMastery().doubleValue()).isEqualTo(0.5457);
        assertThat(savedState.getModelVersion()).isNotNull();
        assertThat(savedState.getModelVersion().getVersionTag()).isEqualTo("dkt-lstm-v1.0");
        assertThat(progressRepository.findByUserIdAndCardId(learner.getId(), card2.getId())
                .orElseThrow().getDktMasteryProb()).isEqualTo(0.185);

        // Case 2: AI Service OFFLINE -> graceful FSRS heuristic fallback
        when(aiDktClient.predictMastery(any())).thenReturn(Optional.empty());

        AsyncDktService.DktRefreshOutcome fallbackOutcome =
                asyncDktService.refreshKnowledgeState(learner.getId(), publicSet.getId());
        assertThat(fallbackOutcome.usedFallback()).isTrue();
        assertThat(fallbackOutcome.modelVersion()).isEqualTo(AsyncDktService.FALLBACK_MODEL_TAG);
        assertThat(fallbackOutcome.masteryScores().get(card1.getId()))
                .isGreaterThan(fallbackOutcome.masteryScores().get(card2.getId()));
        assertThat(fallbackOutcome.weakCardIds()).contains(card2.getId());
    }

    @Test
    void smartSession_prioritizesDueAndWeakThenWeakThenNewCards() throws Exception {
        Instant now = Instant.now();

        // card1: NOT due, strong mastery (0.92) -> lowest priority (REVIEW_EXTRA)
        progressRepository.save(UserCardProgress.builder()
                .user(learner).card(card1).flashcardSet(publicSet)
                .state(FsrsState.REVIEW.getCode()).stability(20.0).difficulty(3.5)
                .reps(4).lapses(0).lastReviewAt(now.minus(1, ChronoUnit.DAYS))
                .nextReviewAt(now.plus(19, ChronoUnit.DAYS)).dktMasteryProb(0.92)
                .build());

        // card2: DUE + WEAK (0.20) -> highest priority (DUE_AND_WEAK)
        progressRepository.save(UserCardProgress.builder()
                .user(learner).card(card2).flashcardSet(publicSet)
                .state(FsrsState.RELEARNING.getCode()).stability(1.1).difficulty(8.0)
                .reps(2).lapses(1).lastReviewAt(now.minus(2, ChronoUnit.DAYS))
                .nextReviewAt(now.minus(2, ChronoUnit.HOURS)).dktMasteryProb(0.20)
                .build());

        // card3: unstudied -> NEW_CARD (between DUE_AND_WEAK and REVIEW_EXTRA)

        mockMvc.perform(get("/api/v1/study/smart-session")
                        .param("setId", String.valueOf(publicSet.getId()))
                        .header("Authorization", "Bearer " + learnerJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.dueCount").value(1))
                .andExpect(jsonPath("$.data.weakCount").value(1))
                .andExpect(jsonPath("$.data.newCount").value(1))
                .andExpect(jsonPath("$.data.cards", hasSize(3)))
                .andExpect(jsonPath("$.data.cards[0].cardId").value(card2.getId()))
                .andExpect(jsonPath("$.data.cards[0].priorityReason").value("DUE_AND_WEAK"))
                .andExpect(jsonPath("$.data.cards[1].cardId").value(card3.getId()))
                .andExpect(jsonPath("$.data.cards[1].priorityReason").value("NEW_CARD"))
                .andExpect(jsonPath("$.data.cards[2].cardId").value(card1.getId()))
                .andExpect(jsonPath("$.data.cards[2].priorityReason").value("REVIEW_EXTRA"));

        // Mastery summary endpoint check
        mockMvc.perform(get("/api/v1/study/sets/{setId}/mastery", publicSet.getId())
                        .header("Authorization", "Bearer " + learnerJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.totalCards").value(3))
                .andExpect(jsonPath("$.data.masteredCount").value(1))
                .andExpect(jsonPath("$.data.learningCount").value(1))
                .andExpect(jsonPath("$.data.newCount").value(1))
                .andExpect(jsonPath("$.data.weakCardIds[0]").value(card2.getId()));
    }

    @Test
    void syncBatchReviews_processesChronologicallyAndSkipsStaleOfflineDuplicates() throws Exception {
        Instant t1 = Instant.now().minus(2, ChronoUnit.HOURS);
        Instant t2 = t1.plus(15, ChronoUnit.MINUTES);

        // Send out-of-order + duplicate stale review for card1
        SyncBatchReviewRequest batch = SyncBatchReviewRequest.builder()
                .reviews(List.of(
                        StudyReviewRequest.builder().cardId(card1.getId()).rating(3).reviewedAt(t2).build(),
                        StudyReviewRequest.builder().cardId(card1.getId()).rating(3).reviewedAt(t1).build(),
                        StudyReviewRequest.builder().cardId(card1.getId()).rating(2).reviewedAt(t1).build() // duplicate timestamp -> skipped
                ))
                .build();

        mockMvc.perform(post("/api/v1/study/sync-batch")
                        .header("Authorization", "Bearer " + learnerJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(batch)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalReceived").value(3))
                .andExpect(jsonPath("$.data.processedCount").value(2))
                .andExpect(jsonPath("$.data.skippedCount").value(1))
                .andExpect(jsonPath("$.data.affectedSetIds[0]").value(publicSet.getId()));

        UserCardProgress progress = progressRepository
                .findByUserIdAndCardId(learner.getId(), card1.getId())
                .orElseThrow();
        // NEW(GOOD) -> LEARNING -> GOOD -> REVIEW (4 days)
        assertThat(progress.getState()).isEqualTo(FsrsState.REVIEW.getCode());
        assertThat(progress.getReps()).isEqualTo(2);
        assertThat(progress.getScheduledDays()).isEqualTo(4);
    }

    @Test
    void studyAccessControl_blocksPrivateAndRequiresShareTokenForLinkOnly() throws Exception {
        FlashcardSet privateSet = FlashcardSet.builder()
                .owner(learner)
                .title("Private Notes")
                .visibility(Visibility.PRIVATE)
                .moderationStatus(ModerationStatus.APPROVED)
                .shareToken("privToken99")
                .sourceType(SourceType.MANUAL)
                .build();
        privateSet.addCard(Flashcard.builder().term("Secret").definition("Value").orderIndex(0).build());
        privateSet.setCardCount(1);
        privateSet = flashcardSetRepository.saveAndFlush(privateSet);

        FlashcardSet linkOnlySet = FlashcardSet.builder()
                .owner(learner)
                .title("Link Only Deck")
                .visibility(Visibility.LINK_ONLY)
                .moderationStatus(ModerationStatus.APPROVED)
                .shareToken("linkSecret123")
                .sourceType(SourceType.MANUAL)
                .build();
        linkOnlySet.addCard(Flashcard.builder().term("Shared").definition("Card").orderIndex(0).build());
        linkOnlySet.setCardCount(1);
        linkOnlySet = flashcardSetRepository.saveAndFlush(linkOnlySet);

        // Other user cannot access PRIVATE set
        mockMvc.perform(get("/api/v1/study/smart-session")
                        .param("setId", String.valueOf(privateSet.getId()))
                        .header("Authorization", "Bearer " + otherJwt))
                .andExpect(status().isForbidden());

        // Other user cannot access LINK_ONLY without token
        mockMvc.perform(get("/api/v1/study/smart-session")
                        .param("setId", String.valueOf(linkOnlySet.getId()))
                        .header("Authorization", "Bearer " + otherJwt))
                .andExpect(status().isForbidden());

        // Other user CAN access LINK_ONLY with valid shareToken
        mockMvc.perform(get("/api/v1/study/smart-session")
                        .param("setId", String.valueOf(linkOnlySet.getId()))
                        .param("shareToken", "linkSecret123")
                        .header("Authorization", "Bearer " + otherJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.cards", hasSize(1)));
    }
}
