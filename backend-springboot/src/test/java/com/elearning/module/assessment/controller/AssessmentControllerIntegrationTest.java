package com.elearning.module.assessment.controller;

import com.elearning.module.assessment.dto.AssessmentMode;
import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.assessment.dto.QuestionType;
import com.elearning.module.assessment.dto.SubmitAnswerItem;
import com.elearning.module.assessment.dto.SubmitTestRequest;
import com.elearning.module.assessment.repository.TestAttemptRepository;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.ModerationStatus;
import com.elearning.module.flashcard.entity.SourceType;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.study.entity.UserCardProgress;
import com.elearning.module.study.fsrs.FsrsState;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.repository.UserCardProgressRepository;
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
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AssessmentControllerIntegrationTest {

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
    private TestAttemptRepository testAttemptRepository;

    @Autowired
    private LearningLogRepository learningLogRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockBean
    private AsyncDktService asyncDktService;

    private User learner;
    private String learnerToken;
    private FlashcardSet publicSet;
    private Flashcard card1;
    private Flashcard card2;
    private Flashcard card3;
    private Flashcard card4;

    @BeforeEach
    void setUp() {
        testAttemptRepository.deleteAll();
        learningLogRepository.deleteAll();
        progressRepository.deleteAll();
        flashcardSetRepository.deleteAll();
        userRepository.deleteAll();

        learner = userRepository.save(User.builder()
                .email("assessment-learner@smartflash.io")
                .username("assessment_learner")
                .passwordHash("hashed")
                .fullName("Assessment Learner")
                .role(Role.USER)
                .status(UserStatus.ACTIVE)
                .build());

        learnerToken = jwtTokenProvider.generateAccessToken(UserPrincipal.from(learner));

        publicSet = FlashcardSet.builder()
                .owner(learner)
                .title("Networking Protocols")
                .description("Core networking acronyms")
                .visibility(Visibility.PUBLIC)
                .moderationStatus(ModerationStatus.APPROVED)
                .sourceType(SourceType.MANUAL)
                .shareToken("net-share-01")
                .cardCount(4)
                .build();

        publicSet.addCard(Flashcard.builder().term("HTTP").definition("Hypertext Transfer Protocol").orderIndex(0).build());
        publicSet.addCard(Flashcard.builder().term("TCP").definition("Transmission Control Protocol").orderIndex(1).build());
        publicSet.addCard(Flashcard.builder().term("DNS").definition("Domain Name System").orderIndex(2).build());
        publicSet.addCard(Flashcard.builder().term("SSH").definition("Secure Shell").orderIndex(3).build());

        publicSet = flashcardSetRepository.saveAndFlush(publicSet);
        card1 = publicSet.getCards().get(0);
        card2 = publicSet.getCards().get(1);
        card3 = publicSet.getCards().get(2);
        card4 = publicSet.getCards().get(3);
    }

    @Test
    void generateTest_returns4OptionsForMultipleChoice_andAllowsGuestOnPublicSet() throws Exception {
        mockMvc.perform(get("/api/v1/assessments/generate-test")
                        .param("setId", publicSet.getId().toString())
                        .param("mode", "TEST")
                        .param("questionTypes", "MULTIPLE_CHOICE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalQuestions").value(4))
                .andExpect(jsonPath("$.data.questions[0].questionType").value("MULTIPLE_CHOICE"))
                .andExpect(jsonPath("$.data.questions[0].options", hasSize(4)));
    }

    @Test
    void generateTest_adaptiveLearn_switchesToWrittenWhenDktAtLeast075() throws Exception {
        // card1: new (no progress) -> FLASHCARD_KNOW
        // card2: DKT 0.40 (< 0.75) -> MULTIPLE_CHOICE
        // card3: DKT 0.85 (>= 0.75) -> WRITTEN
        // card4: DKT 0.75 (>= 0.75) -> WRITTEN
        progressRepository.saveAll(List.of(
                UserCardProgress.builder()
                        .user(learner).card(card2).flashcardSet(publicSet)
                        .state(FsrsState.LEARNING.getCode()).stability(1.2).difficulty(5.0)
                        .reps(1).lapses(0).nextReviewAt(Instant.now())
                        .dktMasteryProb(0.40).build(),
                UserCardProgress.builder()
                        .user(learner).card(card3).flashcardSet(publicSet)
                        .state(FsrsState.REVIEW.getCode()).stability(8.0).difficulty(4.0)
                        .reps(4).lapses(0).nextReviewAt(Instant.now())
                        .dktMasteryProb(0.85).build(),
                UserCardProgress.builder()
                        .user(learner).card(card4).flashcardSet(publicSet)
                        .state(FsrsState.REVIEW.getCode()).stability(6.0).difficulty(4.2)
                        .reps(3).lapses(0).nextReviewAt(Instant.now())
                        .dktMasteryProb(0.75).build()
        ));

        mockMvc.perform(get("/api/v1/assessments/generate-test")
                        .header("Authorization", "Bearer " + learnerToken)
                        .param("setId", publicSet.getId().toString())
                        .param("mode", "ADAPTIVE_LEARN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.adaptiveWrittenThreshold").value(0.75))
                .andExpect(jsonPath("$.data.questions[?(@.cardId==" + card1.getId() + ")].questionType", hasItem("FLASHCARD_KNOW")))
                .andExpect(jsonPath("$.data.questions[?(@.cardId==" + card2.getId() + ")].questionType", hasItem("MULTIPLE_CHOICE")))
                .andExpect(jsonPath("$.data.questions[?(@.cardId==" + card3.getId() + ")].questionType", hasItem("WRITTEN")))
                .andExpect(jsonPath("$.data.questions[?(@.cardId==" + card4.getId() + ")].questionType", hasItem("WRITTEN")));
    }

    @Test
    void generateTest_tinyOneCardSet_fallsBackFromMultipleChoiceToWritten() throws Exception {
        FlashcardSet singleSet = FlashcardSet.builder()
                .owner(learner)
                .title("Single Card Set")
                .visibility(Visibility.PUBLIC)
                .moderationStatus(ModerationStatus.APPROVED)
                .sourceType(SourceType.MANUAL)
                .shareToken("single-01")
                .cardCount(1)
                .build();
        singleSet.addCard(Flashcard.builder()
                .term("JWT").definition("JSON Web Token").orderIndex(0).build());
        singleSet = flashcardSetRepository.saveAndFlush(singleSet);

        mockMvc.perform(get("/api/v1/assessments/generate-test")
                        .param("setId", singleSet.getId().toString())
                        .param("questionTypes", "MULTIPLE_CHOICE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.questions[0].questionType").value("WRITTEN"));
    }

    @Test
    void submitTest_gradesAllQuestionTypes_persistsAttemptAndLogs_andFetchesHistory() throws Exception {
        SubmitTestRequest request = SubmitTestRequest.builder()
                .setId(publicSet.getId())
                .mode(AssessmentMode.TEST)
                .promptSide(PromptSide.TERM)
                .durationSeconds(42)
                .answers(List.of(
                        SubmitAnswerItem.builder()
                                .cardId(card1.getId())
                                .questionType(QuestionType.MULTIPLE_CHOICE)
                                .userAnswer("Hypertext Transfer Protocol")
                                .responseTimeMs(1200)
                                .build(),
                        SubmitAnswerItem.builder()
                                .cardId(card2.getId())
                                .questionType(QuestionType.WRITTEN)
                                .userAnswer("  transmission   control protocol ")
                                .responseTimeMs(2400)
                                .build(),
                        SubmitAnswerItem.builder()
                                .cardId(card3.getId())
                                .questionType(QuestionType.TRUE_FALSE)
                                .presentedAnswer("Secure Shell")
                                .userAnswer("false")
                                .responseTimeMs(900)
                                .build(),
                        SubmitAnswerItem.builder()
                                .cardId(card4.getId())
                                .questionType(QuestionType.FLASHCARD_KNOW)
                                .isKnown(false)
                                .responseTimeMs(800)
                                .build()
                ))
                .build();

        mockMvc.perform(post("/api/v1/assessments/submit-test")
                        .header("Authorization", "Bearer " + learnerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.totalQuestions").value(4))
                .andExpect(jsonPath("$.data.correctAnswers").value(3))
                .andExpect(jsonPath("$.data.scorePercent").value(75.0))
                .andExpect(jsonPath("$.data.results", hasSize(4)));

        assertThat(testAttemptRepository.count()).isEqualTo(1);
        assertThat(learningLogRepository.count()).isEqualTo(4);
        verify(asyncDktService).refreshKnowledgeStateAsync(anyLong(), anyLong());

        mockMvc.perform(get("/api/v1/assessments/history/" + publicSet.getId())
                        .header("Authorization", "Bearer " + learnerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].scorePercent").value(75.0));
    }
}
