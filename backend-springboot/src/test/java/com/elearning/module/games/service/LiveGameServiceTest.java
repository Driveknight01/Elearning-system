package com.elearning.module.games.service;

import com.elearning.common.exception.AppException;
import com.elearning.module.assessment.dto.PromptSide;
import com.elearning.module.assessment.service.DistractorGenerator;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.games.dto.CreateLiveRoomRequest;
import com.elearning.module.games.dto.JoinLiveRoomRequest;
import com.elearning.module.games.dto.JoinLiveRoomResponse;
import com.elearning.module.games.dto.LiveAnswerFeedbackResponse;
import com.elearning.module.games.dto.LiveCurrentQuestionResponse;
import com.elearning.module.games.dto.LiveGameEvent;
import com.elearning.module.games.dto.LiveRoomStateResponse;
import com.elearning.module.games.dto.SubmitLiveAnswerRequest;
import com.elearning.module.games.dto.UpdateLiveRoomOptionsRequest;
import com.elearning.module.games.entity.LiveGameMode;
import com.elearning.module.games.entity.LiveGameRoom;
import com.elearning.module.games.entity.LiveRoomStatus;
import com.elearning.module.games.live.LiveEventType;
import com.elearning.module.games.live.LivePlayerState;
import com.elearning.module.games.live.LiveRoomManager;
import com.elearning.module.games.live.LiveRoomState;
import com.elearning.module.games.live.LiveTeamQuestionState;
import com.elearning.module.games.live.LiveTeamState;
import com.elearning.module.games.repository.LiveGameParticipantRepository;
import com.elearning.module.games.repository.LiveGameRoomRepository;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.service.AsyncDktService;
import com.elearning.module.user.entity.Role;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.entity.UserStatus;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LiveGameServiceTest {

    @Mock
    private LiveGameRoomRepository liveGameRoomRepository;
    @Mock
    private LiveGameParticipantRepository liveGameParticipantRepository;
    @Mock
    private FlashcardSetRepository flashcardSetRepository;
    @Mock
    private FlashcardRepository flashcardRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private LearningLogRepository learningLogRepository;
    @Mock
    private AsyncDktService asyncDktService;
    @Mock
    private SimpMessagingTemplate messagingTemplate;

    private LiveRoomManager roomManager;
    private LiveGameService liveGameService;

    private User hostUser;
    private User studentUser;
    private UserPrincipal hostPrincipal;
    private UserPrincipal studentPrincipal;
    private FlashcardSet sampleSet;
    private List<Flashcard> sampleCards;

    @BeforeEach
    void setUp() {
        roomManager = new LiveRoomManager();
        DistractorGenerator distractorGenerator = new DistractorGenerator();
        liveGameService = new LiveGameService(
                roomManager,
                liveGameRoomRepository,
                liveGameParticipantRepository,
                flashcardSetRepository,
                flashcardRepository,
                userRepository,
                learningLogRepository,
                asyncDktService,
                distractorGenerator,
                messagingTemplate
        );

        hostUser = User.builder()
                .id(10L)
                .username("teacher_host")
                .email("teacher@smartflash.local")
                .fullName("Cô Minh Anh")
                .role(Role.TEACHER)
                .status(UserStatus.ACTIVE)
                .build();
        studentUser = User.builder()
                .id(20L)
                .username("student_a")
                .email("student@smartflash.local")
                .fullName("Nguyễn An")
                .role(Role.USER)
                .status(UserStatus.ACTIVE)
                .build();

        hostPrincipal = UserPrincipal.from(hostUser);
        studentPrincipal = UserPrincipal.from(studentUser);

        sampleSet = FlashcardSet.builder()
                .id(100L)
                .owner(hostUser)
                .title("IELTS Core Vocabulary")
                .visibility(Visibility.PUBLIC)
                .shareToken("abc123token")
                .build();

        sampleCards = List.of(
                Flashcard.builder().id(1L).flashcardSet(sampleSet).term("Ubiquitous").definition("Có mặt khắp nơi").orderIndex(0).build(),
                Flashcard.builder().id(2L).flashcardSet(sampleSet).term("Ephemeral").definition("Ngắn ngủi, chóng tàn").orderIndex(1).build(),
                Flashcard.builder().id(3L).flashcardSet(sampleSet).term("Pragmatic").definition("Thực tế, thực dụng").orderIndex(2).build(),
                Flashcard.builder().id(4L).flashcardSet(sampleSet).term("Resilient").definition("Kiên cường, mau phục hồi").orderIndex(3).build(),
                Flashcard.builder().id(5L).flashcardSet(sampleSet).term("Meticulous").definition("Tỉ mỉ, kỹ lưỡng").orderIndex(4).build(),
                Flashcard.builder().id(6L).flashcardSet(sampleSet).term("Lucid").definition("Rõ ràng, dễ hiểu").orderIndex(5).build(),
                Flashcard.builder().id(7L).flashcardSet(sampleSet).term("Candid").definition("Thẳng thắn, thật thà").orderIndex(6).build(),
                Flashcard.builder().id(8L).flashcardSet(sampleSet).term("Altruistic").definition("Vị tha, vì người khác").orderIndex(7).build()
        );
    }

    @Test
    void classicLive_resetOnWrongTrue_shouldResetProgressAndEndImmediatelyOnWinner() {
        stubCommonCreationMocks(501L, LiveGameMode.CLASSIC_LIVE);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.CLASSIC_LIVE)
                .promptSide(PromptSide.TERM)
                .targetCorrectCount(2)
                .resetOnWrong(true)
                .timePerQuestionSec(20)
                .build());

        assertThat(created.getPinCode()).matches("^\\d{6}$");
        assertThat(created.getTargetCorrectCount()).isEqualTo(2);
        assertThat(created.isResetOnWrong()).isTrue();

        when(userRepository.findById(20L)).thenReturn(Optional.of(studentUser));
        JoinLiveRoomResponse studentJoin = liveGameService.joinRoom(created.getPinCode(), studentPrincipal, new JoinLiveRoomRequest(null, null), "ws-1");

        // Starting with only 1 player must fail for CLASSIC_LIVE (requires >= 2)
        assertThatThrownBy(() -> liveGameService.startRoom(created.getPinCode(), hostPrincipal))
                .isInstanceOf(AppException.class);

        JoinLiveRoomResponse guestJoin = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Khách B", null), "ws-2");

        // Host starts
        LiveRoomStateResponse started = liveGameService.startRoom(created.getPinCode(), hostPrincipal);
        assertThat(started.getStatus()).isEqualTo(LiveRoomStatus.IN_PROGRESS);

        LiveRoomState roomState = roomManager.requireRoom(created.getPinCode());
        LivePlayerState studentState = roomState.getPlayers().get(studentJoin.getParticipantId());
        LivePlayerState guestState = roomState.getPlayers().get(guestJoin.getParticipantId());

        // Student answers round 1 CORRECT -> progress = 1
        int sR1Correct = studentState.getCurrentQuestion().getCorrectOptionIndex();
        LiveAnswerFeedbackResponse s1 = liveGameService.submitAnswer(created.getPinCode(), studentPrincipal,
                SubmitLiveAnswerRequest.builder()
                        .participantId(studentJoin.getParticipantId())
                        .roundNumber(1)
                        .selectedOptionIndex(sR1Correct)
                        .responseTimeMs(2000)
                        .build(), "ws-1");
        assertThat(s1.isCorrect()).isTrue();
        assertThat(s1.getCurrentProgress()).isEqualTo(1);
        assertThat(s1.getNextQuestion()).isNotNull();

        // Student answers round 2 WRONG -> resetOnWrong=true resets progress to 0!
        int sR2Wrong = (studentState.getCurrentQuestion().getCorrectOptionIndex() + 1) % studentState.getCurrentQuestion().getOptions().size();
        LiveAnswerFeedbackResponse s2 = liveGameService.submitAnswer(created.getPinCode(), studentPrincipal,
                SubmitLiveAnswerRequest.builder()
                        .participantId(studentJoin.getParticipantId())
                        .roundNumber(2)
                        .selectedOptionIndex(sR2Wrong)
                        .responseTimeMs(3000)
                        .build(), "ws-1");
        assertThat(s2.isCorrect()).isFalse();
        assertThat(s2.isProgressReset()).isTrue();
        assertThat(s2.getCurrentProgress()).isZero();

        // Guest answers 2 in a row CORRECT -> reaches target=2 and WINS immediately!
        int gR1Correct = guestState.getCurrentQuestion().getCorrectOptionIndex();
        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(guestJoin.getParticipantId())
                        .roundNumber(1)
                        .selectedOptionIndex(gR1Correct)
                        .responseTimeMs(2500)
                        .build(), "ws-2");

        int gR2Correct = guestState.getCurrentQuestion().getCorrectOptionIndex();
        LiveAnswerFeedbackResponse g2 = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(guestJoin.getParticipantId())
                        .roundNumber(2)
                        .selectedOptionIndex(gR2Correct)
                        .responseTimeMs(2500)
                        .build(), "ws-2");

        assertThat(g2.isFinished()).isTrue();
        assertThat(roomState.getStatus()).isEqualTo(LiveRoomStatus.FINISHED);
        assertThat(roomState.getWinnerName()).isEqualTo("Khách B");
        assertThat(g2.getLeaderboard().get(0).getNickname()).isEqualTo("Khách B");

        LiveRoomStateResponse finalState = liveGameService.getRoomState(created.getPinCode());
        assertThat(finalState.getMostMissedCards()).isNotEmpty();

        verify(liveGameParticipantRepository).saveAll(anyList());
        verify(learningLogRepository).saveAll(anyList());
        verify(asyncDktService).refreshKnowledgeStateAsync(20L, 100L);

        ArgumentCaptor<LiveGameEvent<?>> eventCaptor = ArgumentCaptor.forClass(LiveGameEvent.class);
        verify(messagingTemplate, atLeastOnce()).convertAndSend(eq("/topic/room/" + created.getPinCode()), eventCaptor.capture());
        List<LiveEventType> emittedTypes = eventCaptor.getAllValues().stream().map(LiveGameEvent::getType).toList();
        assertThat(emittedTypes).contains(LiveEventType.PLAYER_JOINED, LiveEventType.GAME_START, LiveEventType.SCORE_UPDATE, LiveEventType.GAME_OVER);
    }

    @Test
    void classicLive_resetOnWrongFalse_shouldKeepProgressIntactOnWrongAnswer() {
        stubCommonCreationMocks(504L, LiveGameMode.CLASSIC_LIVE);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.CLASSIC_LIVE)
                .targetCorrectCount(3)
                .resetOnWrong(false)
                .build());

        JoinLiveRoomResponse p1 = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Player 1", null), "ws-1");
        liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Player 2", null), "ws-2");
        liveGameService.startRoom(created.getPinCode(), hostPrincipal);

        LiveRoomState roomState = roomManager.requireRoom(created.getPinCode());
        LivePlayerState p1State = roomState.getPlayers().get(p1.getParticipantId());

        // Round 1 correct -> progress = 1
        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(p1.getParticipantId())
                        .roundNumber(1)
                        .selectedOptionIndex(p1State.getCurrentQuestion().getCorrectOptionIndex())
                        .responseTimeMs(2000)
                        .build(), "ws-1");

        // Round 2 wrong -> progress STAYS at 1 because resetOnWrong=false
        int wrongIdx = (p1State.getCurrentQuestion().getCorrectOptionIndex() + 1) % p1State.getCurrentQuestion().getOptions().size();
        LiveAnswerFeedbackResponse wrongRes = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(p1.getParticipantId())
                        .roundNumber(2)
                        .selectedOptionIndex(wrongIdx)
                        .responseTimeMs(2000)
                        .build(), "ws-1");

        assertThat(wrongRes.isCorrect()).isFalse();
        assertThat(wrongRes.isProgressReset()).isFalse();
        assertThat(wrongRes.getCurrentProgress()).isEqualTo(1);
    }

    @Test
    void teamLive_threePlayersSingleTeam_onlyOneTeammateHoldsCorrectAnswerAndTeamResetsOnWrong() {
        stubCommonCreationMocks(503L, LiveGameMode.TEAM_LIVE);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.TEAM_LIVE)
                .targetCorrectCount(2)
                .resetOnWrong(true)
                .build());

        JoinLiveRoomResponse alice = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Alice", null), "ws-a");
        JoinLiveRoomResponse bob = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Bob", null), "ws-b");

        // 2 players cannot start TEAM_LIVE (requires >= 3)
        assertThatThrownBy(() -> liveGameService.startRoom(created.getPinCode(), hostPrincipal))
                .isInstanceOf(AppException.class);

        JoinLiveRoomResponse charlie = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Charlie", null), "ws-c");

        LiveRoomStateResponse started = liveGameService.startRoom(created.getPinCode(), hostPrincipal);
        assertThat(started.getStatus()).isEqualTo(LiveRoomStatus.IN_PROGRESS);
        // 3 players -> 1 single team of 3!
        assertThat(started.getTeamStandings()).hasSize(1);
        assertThat(started.getTeamStandings().get(0).getMemberCount()).isEqualTo(3);

        LiveRoomState roomState = roomManager.requireRoom(created.getPinCode());
        LiveTeamState onlyTeam = roomState.getTeams().values().iterator().next();
        LiveTeamQuestionState q1 = onlyTeam.getCurrentQuestion();

        // IRONCLAD INVARIANT: Same prompt for all 3, correctAnswer appears on EXACTLY ONE teammate's screen!
        List<String> memberIds = List.of(alice.getParticipantId(), bob.getParticipantId(), charlie.getParticipantId());
        int holdersCount = 0;
        String nonHolderId = null;
        for (String mid : memberIds) {
            LiveCurrentQuestionResponse view = liveGameService.getCurrentQuestion(created.getPinCode(), mid, null);
            assertThat(view.getPrompt()).isEqualTo(q1.getPrompt());
            assertThat(view.getOptions()).isNotEmpty();
            boolean hasCorrect = view.getOptions().contains(q1.getCorrectAnswer());
            if (hasCorrect) {
                holdersCount++;
            } else {
                nonHolderId = mid;
            }
        }
        assertThat(holdersCount).isEqualTo(1);
        assertThat(nonHolderId).isNotNull();

        // Correct holder answers right -> team progress = 1
        LiveAnswerFeedbackResponse correctRes = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(q1.getCorrectHolderParticipantId())
                        .roundNumber(1)
                        .selectedAnswer(q1.getCorrectAnswer())
                        .responseTimeMs(2000)
                        .build(), null);
        assertThat(correctRes.isCorrect()).isTrue();
        assertThat(correctRes.getCurrentProgress()).isEqualTo(1);

        // Next round: a NON-holder clicks their first option -> guaranteed wrong -> whole team resets to 0!
        LiveTeamQuestionState q2 = onlyTeam.getCurrentQuestion();
        String round2NonHolder = memberIds.stream()
                .filter(id -> !id.equals(q2.getCorrectHolderParticipantId()))
                .findFirst()
                .orElseThrow();

        LiveAnswerFeedbackResponse wrongRes = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(round2NonHolder)
                        .roundNumber(2)
                        .selectedOptionIndex(0)
                        .responseTimeMs(3000)
                        .build(), null);
        assertThat(wrongRes.isCorrect()).isFalse();
        assertThat(wrongRes.isProgressReset()).isTrue();
        assertThat(wrongRes.getCurrentProgress()).isZero();

        // Now answer 2 rounds right in a row -> team wins immediately!
        LiveTeamQuestionState q3 = onlyTeam.getCurrentQuestion();
        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(q3.getCorrectHolderParticipantId())
                        .roundNumber(3)
                        .selectedAnswer(q3.getCorrectAnswer())
                        .responseTimeMs(1500)
                        .build(), null);

        LiveTeamQuestionState q4 = onlyTeam.getCurrentQuestion();
        LiveAnswerFeedbackResponse winRes = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(q4.getCorrectHolderParticipantId())
                        .roundNumber(4)
                        .selectedAnswer(q4.getCorrectAnswer())
                        .responseTimeMs(1500)
                        .build(), null);

        assertThat(winRes.isFinished()).isTrue();
        assertThat(roomState.getStatus()).isEqualTo(LiveRoomStatus.FINISHED);
        assertThat(roomState.getWinnerTeamName()).isEqualTo(onlyTeam.getTeamName());
    }

    @Test
    void matchRace1v1_shouldEnforceTwoPlayersApplyPenaltyAndAutoFinish() {
        stubCommonCreationMocks(502L, LiveGameMode.MATCH_RACE_1V1);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.MATCH_RACE_1V1)
                .pairCount(3)
                .build());

        assertThat(created.getMaxPlayers()).isEqualTo(2);

        JoinLiveRoomResponse p1 = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Racer 1", null), "ws-r1");
        JoinLiveRoomResponse p2 = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Racer 2", null), "ws-r2");

        assertThatThrownBy(() -> liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Racer 3", null), "ws-r3"))
                .isInstanceOf(AppException.class);

        LiveRoomStateResponse started = liveGameService.startRoom(created.getPinCode(), hostPrincipal);
        assertThat(started.getMatchBoard()).hasSize(3);

        List<Long> boardCardIds = started.getMatchBoard().stream().map(p -> p.getCardId()).toList();

        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p1.getParticipantId()).cardId(boardCardIds.get(0)).matched(true).elapsedMs(2000).build(), "ws-r1");
        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p1.getParticipantId()).cardId(boardCardIds.get(1)).matched(true).elapsedMs(4000).build(), "ws-r1");
        LiveAnswerFeedbackResponse r1Done = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p1.getParticipantId()).cardId(boardCardIds.get(2)).matched(true).elapsedMs(6000).build(), "ws-r1");
        assertThat(r1Done.isFinished()).isTrue();
        assertThat(r1Done.getEffectiveTimeMs()).isEqualTo(6000);

        LiveAnswerFeedbackResponse r2Miss = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p2.getParticipantId()).cardId(boardCardIds.get(0)).matched(false).elapsedMs(1500).build(), "ws-r2");
        assertThat(r2Miss.getPenaltyMs()).isEqualTo(1000);

        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p2.getParticipantId()).cardId(boardCardIds.get(0)).matched(true).elapsedMs(2500).build(), "ws-r2");
        liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p2.getParticipantId()).cardId(boardCardIds.get(1)).matched(true).elapsedMs(4000).build(), "ws-r2");
        LiveAnswerFeedbackResponse r2Done = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder().participantId(p2.getParticipantId()).cardId(boardCardIds.get(2)).matched(true).elapsedMs(5500).build(), "ws-r2");

        assertThat(r2Done.isFinished()).isTrue();
        assertThat(r2Done.getEffectiveTimeMs()).isEqualTo(6500);
        assertThat(r2Done.getLeaderboard().get(0).getNickname()).isEqualTo("Racer 1");
        assertThat(roomManager.requireRoom(created.getPinCode()).getStatus()).isEqualTo(LiveRoomStatus.FINISHED);
    }

    @Test
    void updateRoomOptions_switchingBetweenClassicAndTeam_shouldPreserveRoomPinAndPlayers() {
        stubCommonCreationMocks(504L, LiveGameMode.CLASSIC_LIVE);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.CLASSIC_LIVE)
                .targetCorrectCount(12)
                .resetOnWrong(true)
                .build());

        liveGameService.joinRoom(created.getPinCode(), hostPrincipal, new JoinLiveRoomRequest("Host", null), "ws-h");
        liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Alice", null), "ws-a");
        liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Bob", null), "ws-b");

        // Switch CLASSIC_LIVE -> TEAM_LIVE in-place
        LiveRoomStateResponse updatedToTeam = liveGameService.updateRoomOptions(
                created.getPinCode(),
                hostPrincipal,
                UpdateLiveRoomOptionsRequest.builder()
                        .gameMode(LiveGameMode.TEAM_LIVE)
                        .resetOnWrong(false)
                        .targetCorrectCount(8)
                        .build()
        );

        assertThat(updatedToTeam.getRoomId()).isEqualTo(created.getRoomId());
        assertThat(updatedToTeam.getPinCode()).isEqualTo(created.getPinCode());
        assertThat(updatedToTeam.getGameMode()).isEqualTo(LiveGameMode.TEAM_LIVE);
        assertThat(updatedToTeam.isResetOnWrong()).isFalse();
        assertThat(updatedToTeam.getTargetCorrectCount()).isEqualTo(8);
        assertThat(updatedToTeam.getParticipantCount()).isEqualTo(3);

        // Open Team Lobby via shuffleTeams (Random mode) -> Host must be row 1 of Team 1
        LiveRoomStateResponse randomTeams = liveGameService.shuffleTeams(created.getPinCode(), hostPrincipal);
        assertThat(randomTeams.getTeamStandings()).isNotEmpty();
        assertThat(randomTeams.getTeamStandings().get(0).getMemberNicknames().get(0)).isEqualTo("Host");

        // Switch back to CLASSIC_LIVE -> clears team lobby & keeps players
        LiveRoomStateResponse switchedBack = liveGameService.updateRoomOptions(
                created.getPinCode(),
                hostPrincipal,
                UpdateLiveRoomOptionsRequest.builder()
                        .gameMode(LiveGameMode.CLASSIC_LIVE)
                        .build()
        );

        assertThat(switchedBack.getPinCode()).isEqualTo(created.getPinCode());
        assertThat(switchedBack.getGameMode()).isEqualTo(LiveGameMode.CLASSIC_LIVE);
        assertThat(switchedBack.isTeamLobbyOpen()).isFalse();
        assertThat(switchedBack.getParticipantCount()).isEqualTo(3);
    }

    @Test
    void customTeams_hostIsAlwaysLockedInFirstTeam_onlyOtherPlayersChoose() {
        stubCommonCreationMocks(505L, LiveGameMode.TEAM_LIVE);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.TEAM_LIVE)
                .mascotTheme("SPACE")
                .build());

        JoinLiveRoomResponse hostJoin = liveGameService.joinRoom(created.getPinCode(), hostPrincipal, new JoinLiveRoomRequest("Host", null), "ws-h");
        JoinLiveRoomResponse aliceJoin = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Alice", null), "ws-a");
        JoinLiveRoomResponse bobJoin = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Bob", null), "ws-b");
        JoinLiveRoomResponse charlieJoin = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Charlie", null), "ws-c");

        LiveRoomStateResponse customState = liveGameService.setTeamAssignmentMode(created.getPinCode(), hostPrincipal, "CUSTOM");
        assertThat(customState.getMascotTheme()).isEqualTo("SPACE");
        assertThat(customState.getTeamStandings()).hasSize(2);

        String firstTeamName = customState.getTeamStandings().get(0).getTeamName();
        String secondTeamName = customState.getTeamStandings().get(1).getTeamName();

        // Host must be placed in the first team automatically
        assertThat(customState.getTeamStandings().get(0).getMemberNicknames()).containsExactly("Host");
        assertThat(customState.getTeamStandings().get(1).getMemberNicknames()).isEmpty();

        // Non-host players remain unassigned
        assertThat(customState.getParticipants().stream()
                .filter(p -> !p.getParticipantId().equals(hostJoin.getParticipantId()))
                .allMatch(p -> p.getTeamName() == null)).isTrue();

        // Host cannot leave or switch teams in CUSTOM mode
        assertThatThrownBy(() -> liveGameService.selectTeam(created.getPinCode(), hostPrincipal, hostJoin.getParticipantId(), secondTeamName))
                .isInstanceOf(AppException.class);

        // Other players can freely pick teams
        LiveRoomStateResponse afterAlice = liveGameService.selectTeam(created.getPinCode(), null, aliceJoin.getParticipantId(), firstTeamName);
        assertThat(afterAlice.getTeamStandings().get(0).getMemberCount()).isEqualTo(2);

        liveGameService.selectTeam(created.getPinCode(), null, bobJoin.getParticipantId(), secondTeamName);
        LiveRoomStateResponse afterCharlie = liveGameService.selectTeam(created.getPinCode(), null, charlieJoin.getParticipantId(), secondTeamName);
        assertThat(afterCharlie.getTeamStandings().get(1).getMemberCount()).isEqualTo(2);

        // Start game then Host resets room -> everyone returns to WAITING lobby with same PIN
        LiveRoomStateResponse started = liveGameService.startRoom(created.getPinCode(), hostPrincipal);
        assertThat(started.getStatus()).isEqualTo(LiveRoomStatus.IN_PROGRESS);

        LiveRoomStateResponse resetLobby = liveGameService.resetRoomToLobby(created.getPinCode(), hostPrincipal);
        assertThat(resetLobby.getPinCode()).isEqualTo(created.getPinCode());
        assertThat(resetLobby.getStatus()).isEqualTo(LiveRoomStatus.WAITING);
        assertThat(resetLobby.getParticipantCount()).isEqualTo(4);
        assertThat(resetLobby.isTeamLobbyOpen()).isFalse();
    }

    @Test
    void blastLive_twoPlayers_wrongAndCorrectShotSyncsScoreAndNextQuestion() {
        stubCommonCreationMocks(512L, LiveGameMode.BLAST_LIVE);

        LiveRoomStateResponse created = liveGameService.createRoom(hostPrincipal, CreateLiveRoomRequest.builder()
                .setId(100L)
                .gameMode(LiveGameMode.BLAST_LIVE)
                .numberOfAnswers(4)
                .gameDurationSec(60)
                .build());

        JoinLiveRoomResponse p1 = liveGameService.joinRoom(created.getPinCode(), hostPrincipal, new JoinLiveRoomRequest("Host", null), "ws-1");
        JoinLiveRoomResponse p2 = liveGameService.joinRoom(created.getPinCode(), null, new JoinLiveRoomRequest("Guest", null), "ws-2");

        LiveRoomStateResponse started = liveGameService.startRoom(created.getPinCode(), hostPrincipal);
        assertThat(started.getStatus()).isEqualTo(LiveRoomStatus.IN_PROGRESS);
        assertThat(started.getTeamStandings()).hasSize(1);
        assertThat(started.getTeamStandings().get(0).getTeamName()).isEqualTo("Group 1");

        // Both players get the EXACT same prompt & options
        LiveCurrentQuestionResponse q1 = liveGameService.getCurrentQuestion(created.getPinCode(), p1.getParticipantId(), hostPrincipal);
        LiveCurrentQuestionResponse q2 = liveGameService.getCurrentQuestion(created.getPinCode(), p2.getParticipantId(), null);
        assertThat(q1.getPrompt()).isEqualTo(q2.getPrompt());
        assertThat(q1.getOptions()).isEqualTo(q2.getOptions());
        assertThat(q1.getRoundNumber()).isEqualTo(1);

        LiveRoomState roomState = roomManager.requireRoom(created.getPinCode());
        LiveTeamState group = roomState.getTeams().get("Group 1");
        String correctAns = group.getCurrentQuestion().getCorrectAnswer();
        int correctIdx = q1.getOptions().indexOf(correctAns);
        int wrongIdx = (correctIdx + 1) % q1.getOptions().size();

        // Wrong shot by p1 -> -1 score, round stays 1, selectedOptionIndex is populated
        LiveAnswerFeedbackResponse wrongRes = liveGameService.submitAnswer(created.getPinCode(), hostPrincipal,
                SubmitLiveAnswerRequest.builder()
                        .participantId(p1.getParticipantId())
                        .roundNumber(1)
                        .selectedOptionIndex(wrongIdx)
                        .selectedAnswer(q1.getOptions().get(wrongIdx))
                        .responseTimeMs(1000)
                        .build(), null);

        assertThat(wrongRes.isCorrect()).isFalse();
        assertThat(wrongRes.getPointsEarned()).isEqualTo(-1);
        assertThat(wrongRes.getTotalScore()).isEqualTo(-1);
        assertThat(wrongRes.getSelectedOptionIndex()).isEqualTo(wrongIdx);
        assertThat(wrongRes.getNextQuestion()).isNull();
        assertThat(group.getRoundNumber()).isEqualTo(1);

        // Correct shot by p2 -> +1 score, advances group to round 2, nextQuestion populated for all
        LiveAnswerFeedbackResponse rightRes = liveGameService.submitAnswer(created.getPinCode(), null,
                SubmitLiveAnswerRequest.builder()
                        .participantId(p2.getParticipantId())
                        .roundNumber(1)
                        .selectedOptionIndex(correctIdx)
                        .selectedAnswer(q1.getOptions().get(correctIdx))
                        .responseTimeMs(1100)
                        .build(), null);

        assertThat(rightRes.isCorrect()).isTrue();
        assertThat(rightRes.getPointsEarned()).isEqualTo(1);
        assertThat(rightRes.getTotalScore()).isEqualTo(1);
        assertThat(rightRes.getSelectedOptionIndex()).isEqualTo(correctIdx);
        assertThat(rightRes.getNextQuestion()).isNotNull();
        assertThat(rightRes.getNextQuestion().getRoundNumber()).isEqualTo(2);

        // Surviving asteroids stay untouched at their exact slot indices; ONLY correctIdx is replaced
        List<String> nextOpts = rightRes.getNextQuestion().getOptions();
        assertThat(nextOpts).hasSize(q1.getOptions().size());
        for (int i = 0; i < nextOpts.size(); i++) {
            if (i != correctIdx) {
                assertThat(nextOpts.get(i)).isEqualTo(q1.getOptions().get(i));
            }
        }
    }

    private void stubCommonCreationMocks(Long roomId, LiveGameMode mode) {
        when(userRepository.findById(10L)).thenReturn(Optional.of(hostUser));
        when(flashcardSetRepository.findByIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(sampleSet));
        when(flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(100L)).thenReturn(sampleCards);
        when(liveGameRoomRepository.existsByPinCodeAndStatusIn(anyString(), anyList())).thenReturn(false);

        LiveGameRoom savedEntity = LiveGameRoom.builder()
                .id(roomId)
                .host(hostUser)
                .flashcardSet(sampleSet)
                .gameMode(mode)
                .status(LiveRoomStatus.WAITING)
                .build();
        when(liveGameRoomRepository.save(any(LiveGameRoom.class))).thenAnswer(inv -> {
            LiveGameRoom r = inv.getArgument(0);
            if (r.getId() == null) {
                r.setId(roomId);
            }
            return r;
        });
        lenient().when(liveGameRoomRepository.findById(roomId)).thenReturn(Optional.of(savedEntity));
    }
}
