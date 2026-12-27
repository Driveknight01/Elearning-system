package com.elearning.module.games.service;

import com.elearning.common.exception.AppException;
import com.elearning.common.exception.ErrorCode;
import com.elearning.module.flashcard.entity.Flashcard;
import com.elearning.module.flashcard.entity.FlashcardSet;
import com.elearning.module.flashcard.entity.Visibility;
import com.elearning.module.flashcard.repository.FlashcardRepository;
import com.elearning.module.flashcard.repository.FlashcardSetRepository;
import com.elearning.module.games.dto.LeaderboardResponse;
import com.elearning.module.games.dto.SubmitGameScoreRequest;
import com.elearning.module.games.dto.SubmitGameScoreResponse;
import com.elearning.module.games.entity.GameScore;
import com.elearning.module.games.entity.GameType;
import com.elearning.module.games.repository.GameScoreRepository;
import com.elearning.module.study.entity.LearningLog;
import com.elearning.module.study.repository.LearningLogRepository;
import com.elearning.module.study.service.AsyncDktService;
import com.elearning.module.user.entity.Role;
import com.elearning.module.user.entity.User;
import com.elearning.module.user.repository.UserRepository;
import com.elearning.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GameServiceTest {

    @Mock
    private GameScoreRepository gameScoreRepository;
    @Mock
    private FlashcardSetRepository flashcardSetRepository;
    @Mock
    private FlashcardRepository flashcardRepository;
    @Mock
    private LearningLogRepository learningLogRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AsyncDktService asyncDktService;

    @InjectMocks
    private GameService gameService;

    private User player;
    private UserPrincipal principal;
    private FlashcardSet publicSet;
    private Flashcard card1;
    private Flashcard card2;

    @BeforeEach
    void setUp() {
        player = User.builder()
                .id(10L)
                .username("alice")
                .fullName("Alice")
                .role(Role.USER)
                .build();
        principal = UserPrincipal.from(player);

        User owner = User.builder()
                .id(1L)
                .username("owner")
                .role(Role.USER)
                .build();

        publicSet = FlashcardSet.builder()
                .id(100L)
                .owner(owner)
                .title("IELTS Core")
                .visibility(Visibility.PUBLIC)
                .build();

        card1 = Flashcard.builder().id(1001L).flashcardSet(publicSet).term("Ability").definition("Khả năng").build();
        card2 = Flashcard.builder().id(1002L).flashcardSet(publicSet).term("Consume").definition("Tiêu thụ").build();
    }

    @Test
    void submitScore_MatchPersonalBestAndLogsMistakes() {
        GameScore previous = GameScore.builder()
                .id(5L)
                .user(player)
                .flashcardSet(publicSet)
                .gameType(GameType.MATCH)
                .score(0)
                .timeMs(12400)
                .mistakesCount(1)
                .playedAt(Instant.now().minusSeconds(60))
                .build();

        when(userRepository.findById(10L)).thenReturn(Optional.of(player));
        when(flashcardSetRepository.findByIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(publicSet));
        when(gameScoreRepository.findByUserIdAndFlashcardSetIdAndGameType(10L, 100L, GameType.MATCH))
                .thenReturn(List.of(previous));
        when(gameScoreRepository.save(any(GameScore.class))).thenAnswer(inv -> {
            GameScore gs = inv.getArgument(0);
            gs.setId(99L);
            return gs;
        });
        when(flashcardRepository.findAllByFlashcardSetIdOrderByOrderIndexAsc(100L))
                .thenReturn(List.of(card1, card2));

        SubmitGameScoreRequest req = SubmitGameScoreRequest.builder()
                .setId(100L)
                .gameType(GameType.MATCH)
                .score(0)
                .timeMs(8400)
                .wrongCardIds(List.of(1002L))
                .build();

        SubmitGameScoreResponse res = gameService.submitScore(principal, req);

        assertThat(res.getScoreId()).isEqualTo(99L);
        assertThat(res.isPersonalBest()).isTrue();
        assertThat(res.getMistakesCount()).isEqualTo(1);
        assertThat(res.getLoggedMistakesCount()).isEqualTo(1);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<LearningLog>> logsCaptor = ArgumentCaptor.forClass(List.class);
        verify(learningLogRepository).saveAll(logsCaptor.capture());
        assertThat(logsCaptor.getValue()).hasSize(1);
        LearningLog savedLog = logsCaptor.getValue().get(0);
        assertThat(savedLog.getStudyMode()).isEqualTo("GAME_MATCH");
        assertThat(savedLog.isCorrect()).isFalse();
        assertThat(savedLog.getCard().getId()).isEqualTo(1002L);
        verify(asyncDktService).refreshKnowledgeStateAsync(10L, 100L);
    }

    @Test
    void submitScore_BlastNotPersonalBestWhenLowerScore() {
        GameScore previousBest = GameScore.builder()
                .id(6L)
                .user(player)
                .flashcardSet(publicSet)
                .gameType(GameType.BLAST)
                .score(2500)
                .timeMs(45000)
                .mistakesCount(0)
                .playedAt(Instant.now().minusSeconds(120))
                .build();

        when(userRepository.findById(10L)).thenReturn(Optional.of(player));
        when(flashcardSetRepository.findByIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(publicSet));
        when(gameScoreRepository.findByUserIdAndFlashcardSetIdAndGameType(10L, 100L, GameType.BLAST))
                .thenReturn(List.of(previousBest));
        when(gameScoreRepository.save(any(GameScore.class))).thenAnswer(inv -> {
            GameScore gs = inv.getArgument(0);
            gs.setId(100L);
            return gs;
        });

        SubmitGameScoreRequest req = SubmitGameScoreRequest.builder()
                .setId(100L)
                .gameType(GameType.BLAST)
                .score(1800)
                .timeMs(40000)
                .mistakesCount(2)
                .build();

        SubmitGameScoreResponse res = gameService.submitScore(principal, req);

        assertThat(res.isPersonalBest()).isFalse();
        assertThat(res.getLoggedMistakesCount()).isZero();
    }

    @Test
    void getLeaderboard_DeduplicatesPlayersKeepingBestEntry() {
        User bob = User.builder().id(20L).username("bob").fullName("Bob").role(Role.USER).build();

        GameScore bobBest = GameScore.builder()
                .id(1L).user(bob).flashcardSet(publicSet).gameType(GameType.GEMS)
                .score(3200).timeMs(52000).mistakesCount(1).playedAt(Instant.now()).build();
        GameScore aliceBest = GameScore.builder()
                .id(2L).user(player).flashcardSet(publicSet).gameType(GameType.GEMS)
                .score(2900).timeMs(48000).mistakesCount(0).playedAt(Instant.now()).build();
        GameScore bobSecond = GameScore.builder()
                .id(3L).user(bob).flashcardSet(publicSet).gameType(GameType.GEMS)
                .score(2100).timeMs(60000).mistakesCount(2).playedAt(Instant.now()).build();

        when(flashcardSetRepository.findByIdAndDeletedAtIsNull(100L)).thenReturn(Optional.of(publicSet));
        when(gameScoreRepository.findTopByScore(eq(100L), eq(GameType.GEMS), any()))
                .thenReturn(List.of(bobBest, aliceBest, bobSecond));

        LeaderboardResponse leaderboard = gameService.getLeaderboard(principal, 100L, GameType.GEMS, 10, null);

        assertThat(leaderboard.getEntries()).hasSize(2);
        assertThat(leaderboard.getEntries().get(0).getUsername()).isEqualTo("bob");
        assertThat(leaderboard.getEntries().get(0).getRank()).isEqualTo(1);
        assertThat(leaderboard.getEntries().get(1).getUsername()).isEqualTo("alice");
        assertThat(leaderboard.getEntries().get(1).isCurrentUser()).isTrue();
        assertThat(leaderboard.getPersonalBest()).isNotNull();
        assertThat(leaderboard.getPersonalBest().getRank()).isEqualTo(2);
    }

    @Test
    void getLeaderboard_PrivateSetDeniedForGuest() {
        FlashcardSet privateSet = FlashcardSet.builder()
                .id(101L)
                .owner(player)
                .title("Private")
                .visibility(Visibility.PRIVATE)
                .build();
        when(flashcardSetRepository.findByIdAndDeletedAtIsNull(101L)).thenReturn(Optional.of(privateSet));

        assertThatThrownBy(() -> gameService.getLeaderboard(null, 101L, GameType.BLOCKS, 10, null))
                .isInstanceOf(AppException.class)
                .extracting(ex -> ((AppException) ex).getErrorCode())
                .isEqualTo(ErrorCode.FORBIDDEN);
    }
}
